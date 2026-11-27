import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import type { ClientMessage, ScreenSize, ServerMessage } from '../src/shared/types.js';
import { SceneStore, toPlayerView } from './state.js';

export interface ServerOptions {
  dataDir: string; // où sauvegarder la partie et les images
  webDir: string; // le site compilé (dist-web)
  dev: boolean; // en dev : Vite sert le site avec rechargement à chaud
  port: number;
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
  const uploadsDir = path.join(opts.dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });
  const store = new SceneStore(path.join(opts.dataDir, 'scene.json'));

  const app = express();
  const server = http.createServer(app);

  // --- Images (cartes, pions) ---
  app.use('/uploads', express.static(uploadsDir, { maxAge: '1d' }));
  app.post('/api/upload', express.raw({ type: 'image/*', limit: '100mb' }), (req, res) => {
    if (!isLocal(req.socket.remoteAddress)) {
      res.status(403).send('Réservé au MJ');
      return;
    }
    const ext = IMAGE_TYPES[req.headers['content-type'] ?? ''];
    if (!ext || !Buffer.isBuffer(req.body)) {
      res.status(400).send('Format non supporté (png, jpg, webp, gif)');
      return;
    }
    const name = crypto.randomBytes(8).toString('hex') + ext;
    fs.writeFileSync(path.join(uploadsDir, name), req.body);
    res.json({ url: `/uploads/${name}` });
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
    app.use(express.static(opts.webDir));
    app.get('/{*splat}', (_req, res) => res.sendFile(path.join(opts.webDir, 'index.html')));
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
        broadcastInfo();
      } else if (msg.type === 'screen' && client) {
        client.screen = msg.screen;
        broadcastInfo();
      } else if (msg.type === 'action' && client?.role === 'gm') {
        store.apply(msg.action);
        for (const [other, c] of clients) sendState(other, c);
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
