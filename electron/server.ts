import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import type {
  AssetKind,
  ClientMessage,
  LinkedTokenField,
  ScreenSize,
  Ruler,
  ServerMessage,
  TokenTemplate,
} from '../src/shared/types.js';
import type { Db } from './db.js';
import { SceneStore, toPlayerView } from './state.js';

export interface ServerOptions {
  db: Db; // la base de données (scènes, images, bestiaire)
  webDir: string; // le site compilé (dist-web)
  dev: boolean; // en dev : Vite sert le site avec rechargement à chaud
  port: number;
  openDataFolder: () => void; // ouvre le dossier des données dans l'Explorateur
}

interface Client {
  role: 'gm' | 'player';
  screen?: ScreenSize;
}

const IMAGE_TYPES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const SOUND_TYPES: Record<string, string> = {
  'audio/mpeg': '.mp3',
  'audio/mp3': '.mp3',
  'audio/ogg': '.ogg',
  'audio/wav': '.wav',
  'audio/x-wav': '.wav',
  'audio/wave': '.wav',
  'audio/webm': '.webm',
  'audio/mp4': '.m4a',
  'audio/x-m4a': '.m4a',
};

/** Le MJ doit être sur le PC lui-même : un joueur sur le Wi-Fi ne peut pas se faire passer pour lui. */
function isLocal(address: string | undefined): boolean {
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

/** Adresses IPv4 du PC sur le réseau local (à taper sur la télé). */
export function lanAddresses(): string[] {
  const result: string[] = [];
  for (const list of Object.values(os.networkInterfaces())) {
    for (const net of list ?? []) {
      if (net.family === 'IPv4' && !net.internal) result.push(net.address);
    }
  }
  return result;
}

export async function startServer(opts: ServerOptions) {
  const { db } = opts;
  const store = new SceneStore(db);

  const app = express();
  const server = http.createServer(app);

  /** Bloque les routes réservées au MJ quand la requête vient d'un autre appareil. */
  const gmOnly: express.RequestHandler = (req, res, next) => {
    if (isLocal(req.socket.remoteAddress)) next();
    else res.status(403).send('Réservé au MJ');
  };

  // --- Images (cartes, pions) ---
  app.use('/uploads', express.static(db.uploadsDir, { maxAge: '1d' }));
  app.post('/api/upload', gmOnly, express.raw({ type: 'image/*', limit: '100mb' }), (req, res) => {
    const ext = IMAGE_TYPES[req.headers['content-type'] ?? ''];
    if (!ext || !Buffer.isBuffer(req.body)) {
      res.status(400).send('Format non supporté (png, jpg, webp, gif)');
      return;
    }
    const kind = (['map', 'token', 'handout'] as const).find((k) => k === req.query.kind) ?? 'map';
    let name = '';
    try {
      name = decodeURIComponent(String(req.headers['x-file-name'] ?? ''));
    } catch {}
    const asset = db.registerAsset(req.body, ext, name, kind as AssetKind);
    res.json(asset);
  });

  app.post('/api/open-data-folder', gmOnly, (_req, res) => {
    opts.openDataFolder();
    res.json({ ok: true });
  });

  // --- Cartes enregistrées (réservé au MJ) ---
  app.get('/api/scenes', gmOnly, (_req, res) => {
    store.saveNow(); // la liste doit refléter les toutes dernières modifications
    res.json(db.listScenes());
  });
  app.post('/api/scenes', gmOnly, express.json(), (req, res) => {
    const scene = store.createNew(typeof req.body?.name === 'string' ? req.body.name : undefined);
    broadcastState();
    res.json({ id: scene.id });
  });
  app.post('/api/scenes/:id/load', gmOnly, (req, res) => {
    if (!store.switchTo(String(req.params.id))) {
      res.status(404).send('Carte introuvable');
      return;
    }
    broadcastState();
    res.json({ ok: true });
  });
  app.delete('/api/scenes/:id', gmOnly, (req, res) => {
    store.delete(String(req.params.id));
    broadcastState();
    res.json({ ok: true });
  });

  // --- Fiches (bestiaire, réservé au MJ) ---
  app.get('/api/creatures/:id', gmOnly, (req, res) => {
    const c = db.getCreature(String(req.params.id));
    if (c) res.json(c);
    else res.status(404).send('Fiche introuvable');
  });

  // Fiches des personnages joueurs (MJ seulement pour l'instant)
  app.get('/api/characters', gmOnly, (_req, res) => res.json(db.listCharacters()));
  app.get('/api/characters/:id', gmOnly, (req, res) => {
    const c = db.getCharacter(String(req.params.id));
    if (!c) return res.status(404).send('Personnage introuvable');
    res.json(c);
  });

  app.get('/api/spells/:id', gmOnly, (req, res) => {
    const sp = db.getSpell(String(req.params.id));
    if (sp) res.json(sp);
    else res.status(404).send('Sort introuvable');
  });
  // Effet visuel + son d'un sort au lancement
  app.put('/api/spells/:id/fx', gmOnly, express.json(), (req, res) => {
    const b = req.body ?? {};
    const fx = b.fx === 'halo' ? 'halo' : '';
    const fxColor = typeof b.fxColor === 'string' && /^#[0-9a-f]{6}$/i.test(b.fxColor) ? b.fxColor : '';
    const soundId = typeof b.soundId === 'string' ? b.soundId : null;
    const sp = db.setSpellFx(String(req.params.id), { fx, fxColor, soundId });
    if (sp) res.json(sp);
    else res.status(404).send('Sort introuvable');
  });

  // --- Sons (réservé au MJ) ---
  app.get('/api/sounds', gmOnly, (_req, res) => res.json(db.listSounds()));
  app.post('/api/sounds', gmOnly, express.raw({ type: 'audio/*', limit: '50mb' }), (req, res) => {
    const ext = SOUND_TYPES[(req.headers['content-type'] ?? '').split(';')[0]];
    if (!ext || !Buffer.isBuffer(req.body)) {
      res.status(400).send('Format de son non supporté (mp3, ogg, wav, m4a, webm)');
      return;
    }
    let name = '';
    try {
      name = decodeURIComponent(String(req.headers['x-file-name'] ?? ''));
    } catch {}
    res.json(db.registerSound(req.body, ext, name.replace(/.[^.]+$/, '')));
  });

  // --- Bibliothèque « Mes pions » (réservé au MJ) ---
  app.get('/api/templates', gmOnly, (_req, res) => res.json(db.listTemplates()));
  app.put('/api/templates/:id', gmOnly, express.json(), (req, res) => {
    const b = req.body ?? {};
    const patch: Partial<Pick<TokenTemplate, LinkedTokenField>> = {};
    if (typeof b.name === 'string') patch.name = b.name;
    if (typeof b.color === 'string') patch.color = b.color;
    if (Number.isInteger(b.size) && b.size >= 1 && b.size <= 6) patch.size = b.size;
    if (typeof b.imageUrl === 'string') patch.imageUrl = b.imageUrl;
    const tpl = db.updateTemplate(String(req.params.id), patch);
    if (!tpl) {
      res.status(404).send('Pion introuvable');
      return;
    }
    store.applyTemplate(tpl);
    broadcastState();
    res.json(tpl);
  });
  app.delete('/api/templates/:id', gmOnly, (req, res) => {
    const id = String(req.params.id);
    db.deleteTemplate(id);
    store.unlinkTemplate(id);
    broadcastState();
    res.json({ ok: true });
  });

  // --- Le site (écran MJ + écran joueurs) ---
  if (opts.dev) {
    const { createServer } = await import('vite');
    const vite = await createServer({
      root: path.resolve(opts.webDir, '..'),
      server: { middlewareMode: true, hmr: { server } },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // index.html : toujours redemandé au serveur (les fichiers assets/, eux, changent de nom à chaque version).
    const noCache: express.RequestHandler = (_req, res, next) => {
      res.setHeader('Cache-Control', 'no-cache');
      next();
    };
    app.get(['/', '/index.html'], noCache);
    app.use(express.static(opts.webDir));
    app.get('/{*splat}', noCache, (_req, res) => res.sendFile(path.join(opts.webDir, 'index.html')));
  }

  // Version du code servi aux écrans (écrite par vite.config.mts). Absente en développement.
  let buildId: string | null = null;
  if (!opts.dev) {
    try {
      buildId = fs.readFileSync(path.join(opts.webDir, 'build-id.txt'), 'utf8').trim();
    } catch {}
  }

  // --- Synchronisation temps réel ---
  const wss = new WebSocketServer({ noServer: true });
  const clients = new Map<WebSocket, Client>();

  server.on('upgrade', (req, socket, head) => {
    if (req.url !== '/ws') return; // les autres (ex. rechargement Vite) sont gérés ailleurs
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  const send = (ws: WebSocket, msg: ServerMessage) => ws.send(JSON.stringify(msg));

  const sendState = (ws: WebSocket, client: Client) =>
    send(ws, {
      type: 'state',
      scene: client.role === 'gm' ? store.scene : toPlayerView(store.scene),
    });

  const gmInfo = () => ({
    playerUrls: lanAddresses().map((ip) => `http://${ip}:${opts.port}/player`),
    playerScreens: [...clients.values()]
      .filter((c) => c.role === 'player' && c.screen)
      .map((c) => c.screen!),
  });

  const broadcastInfo = () => {
    const info = gmInfo();
    for (const [ws, c] of clients) if (c.role === 'gm') send(ws, { type: 'info', info });
  };

  /** Envoie la carte active à tous les écrans (chacun reçoit ce qu'il a le droit de voir). */
  // Règle du MJ : relayée en direct à tous les écrans, jamais enregistrée.
  let ruler: { ruler: Ruler | null; shared: boolean } = { ruler: null, shared: true };
  const sendRuler = (ws: WebSocket, c: Client) =>
    send(ws, { type: 'ruler', ruler: c.role === 'gm' || ruler.shared ? ruler.ruler : null });
  const broadcastRuler = () => {
    for (const [ws, c] of clients) sendRuler(ws, c);
  };

  let lastSceneId = store.scene.id;
  function broadcastState() {
    if (store.scene.id !== lastSceneId) {
      // Changement de carte : la règle en cours n'a plus de sens.
      lastSceneId = store.scene.id;
      ruler = { ruler: null, shared: ruler.shared };
      broadcastRuler();
    }
    for (const [ws, c] of clients) sendState(ws, c);
  }

  /** Envoie la bibliothèque « Mes pions » aux écrans MJ (regroupé : au plus une fois par tour de boucle). */
  let templatesQueued = false;
  const broadcastTemplates = () => {
    if (templatesQueued) return;
    templatesQueued = true;
    setImmediate(() => {
      templatesQueued = false;
      const templates = db.listTemplates();
      for (const [ws, c] of clients) if (c.role === 'gm') send(ws, { type: 'templates', templates });
    });
  };
  store.onTemplatesChanged = broadcastTemplates;

  store.onSaved = () => {
    const at = new Date().toISOString();
    for (const [ws, c] of clients) if (c.role === 'gm') send(ws, { type: 'saved', at });
    broadcastTemplates(); // le nombre d'exemplaires posés a pu changer
  };

  wss.on('connection', (ws: WebSocket, req: http.IncomingMessage) => {
    const local = isLocal(req.socket.remoteAddress);

    ws.on('message', (raw) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(raw.toString());
      } catch {
        return;
      }
      const client = clients.get(ws);

      if (msg.type === 'hello') {
        const role = msg.role === 'gm' && local ? 'gm' : 'player';
        if (msg.role === 'gm' && !local) {
          send(ws, { type: 'error', message: "L'écran MJ ne s'ouvre que sur le PC du MJ." });
        }
        const c: Client = { role, screen: msg.screen };
        clients.set(ws, c);
        sendState(ws, c);
        if (role === 'gm') send(ws, { type: 'templates', templates: db.listTemplates() });
        if (ruler.ruler) sendRuler(ws, c);
        send(ws, { type: 'version', build: buildId });
        broadcastInfo();
      } else if (msg.type === 'screen' && client) {
        client.screen = msg.screen;
        broadcastInfo();
      } else if (msg.type === 'action' && client?.role === 'gm') {
        store.apply(msg.action);
        broadcastState();
      } else if (msg.type === 'save' && client?.role === 'gm') {
        store.saveNow(true);
      } else if (msg.type === 'ruler' && client?.role === 'gm') {
        ruler = { ruler: msg.ruler, shared: msg.shared };
        // Les autres écrans seulement (le MJ qui mesure a déjà sa règle).
        for (const [other, c] of clients) if (other !== ws) sendRuler(other, c);
      } else if (msg.type === 'fx' && client?.role === 'gm') {
        // Effet lancé par le MJ : relayé aux autres écrans. Une cible invisible pour les joueurs
        // (cachée ou dans le brouillard) n'est jamais montrée à la télé.
        const target = store.scene.tokens.find((t) => t.id === msg.fx.tokenId);
        const visible = !!target && toPlayerView(store.scene).tokens.some((t) => t.id === target.id);
        for (const [other, c] of clients) {
          if (other === ws) continue;
          if (c.role === 'gm' || (msg.shared && visible)) send(other, { type: 'fx', fx: msg.fx });
        }
      }
    });

    ws.on('close', () => {
      clients.delete(ws);
      broadcastInfo();
    });
  });

  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(opts.port, '0.0.0.0', () => resolve());
  });

  return {
    close: () => {
      store.saveNow();
      server.close();
    },
  };
}
