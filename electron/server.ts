import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, type WebSocket } from 'ws';
import type {
  Ability,
  AssetKind,
  Character,
  ClientMessage,
  CombatAlert,
  PhoneTurn,
  SpellInput,
  QrInfo,
  LinkedTokenField,
  ScreenSize,
  Ruler,
  ServerMessage,
  TokenTemplate,
  Token,
  TouchTarget,
} from '../src/shared/types.js';
import type { Db } from './db.js';
import { CastManager } from './cast.js';
import { classActions } from '../src/shared/classActions.js';
import { armorOfItem } from '../src/shared/armor.js';
import { trickeryPlan } from '../src/shared/warlock.js';
import { normalizeCreature } from '../src/shared/creatures.js';
import { beastAllowed, beastByName } from '../src/shared/beasts.js';
import { inspectCampaign, stagePendingImport } from './campaignFile.js';
import { abilityMod, isDead, SLOT_CREATION, SPELL_FX, wildShapeEndingState, type AreaShape } from '../src/shared/types.js';
import { concentrationDc, type CombatEventMap } from './combat.js';
import { SceneStore, toPlayerView } from './state.js';
import { pointVisibleThroughFog, tokenDistanceCells } from '../src/shared/geometry.js';

export interface ServerOptions {
  db: Db; // la base de données (scènes, images, bestiaire)
  webDir: string; // le site compilé (dist-web)
  dev: boolean; // en dev : Vite sert le site avec rechargement à chaud
  port: number;
  openDataFolder: () => void; // ouvre le dossier des données dans l'Explorateur
  relaunch: () => void; // redémarre l'appli (après un import de campagne)
  openFile: (file: string) => Promise<string>; // ouvre un fichier avec son appli (PDF) ; renvoie '' ou l'erreur
  pickFolder: (title: string) => Promise<string | null>; // fenêtre « choisir un dossier » ; null = annulé
}

interface Client {
  role: 'gm' | 'player' | 'sheet'; // sheet = téléphone d'un joueur (sa fiche seulement)
  screen?: ScreenSize;
  characterId?: string; // téléphone : le personnage dont il affiche la fiche
}

const IMAGE_TYPES: Record<string, string> = {
  'image/png': '.png',
  'image/jpeg': '.jpg',
  'image/webp': '.webp',
  'image/gif': '.gif',
  // Cartes animées
  'video/mp4': '.mp4',
  'video/webm': '.webm',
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
  // Fiches de monstres fournies avec l'appli, avec l'image de leur pion (public/ en développement, dist-web sinon).
  try {
    db.seedCreatures(opts.dev ? path.resolve(opts.webDir, '..', 'public') : opts.webDir);
  } catch (e) {
    console.error('Fiches de monstres fournies : versement impossible', e);
  }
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
  app.post('/api/upload', gmOnly, express.raw({ type: ['image/*', 'video/mp4', 'video/webm'], limit: '500mb' }), (req, res) => {
    const ext = IMAGE_TYPES[req.headers['content-type'] ?? ''];
    if (!ext || !Buffer.isBuffer(req.body)) {
      res.status(400).send('Format non supporté (png, jpg, webp, gif, mp4, webm)');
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

  // --- Bibliothèque « Mes décors » (flaques de sang, brûlures…) ---
  app.get('/api/decals', gmOnly, (_req, res) => res.json(db.listDecalImages()));
  app.post('/api/decals', gmOnly, express.json(), (req, res) => {
    const url = typeof req.body?.url === 'string' ? req.body.url : '';
    const name = typeof req.body?.name === 'string' ? req.body.name : '';
    const img = db.addDecalImage(url, name);
    if (!img) res.status(400).send('Image introuvable');
    else res.json(img);
  });
  app.delete('/api/decals/:id', gmOnly, (req, res) => {
    db.deleteDecalImage(String(req.params.id));
    res.json({ ok: true });
  });

  app.post('/api/open-data-folder', gmOnly, (_req, res) => {
    opts.openDataFolder();
    res.json({ ok: true });
  });

  // --- Campagne entière (base + images + sons) en un fichier .jdr : changer de PC, sauvegarde ailleurs ---
  app.get('/api/campaign/export', gmOnly, (_req, res) => {
    store.saveNow(); // la scène en cours aussi
    const d = new Date();
    const p2 = (n: number) => String(n).padStart(2, '0');
    const name = `JDR-campagne-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.jdr`;
    const tmp = path.join(os.tmpdir(), `jdr-export-${process.pid}-${Date.now()}.jdr`);
    try {
      db.exportCampaign(tmp);
    } catch (e) {
      fs.rmSync(tmp, { force: true });
      res.status(500).send('Export impossible : ' + (e as Error).message);
      return;
    }
    res.download(tmp, name, () => fs.rmSync(tmp, { force: true }));
  });

  // Import en deux temps : 1) on reçoit et vérifie le fichier, le MJ voit ce qu'il contient ;
  // 2) il confirme : le fichier est mis en attente et l'appli redémarre pour l'appliquer.
  const candidate = path.join(os.tmpdir(), `jdr-import-${process.pid}.jdr`);
  app.post('/api/campaign/import', gmOnly, (req, res) => {
    fs.rmSync(candidate, { force: true });
    const out = fs.createWriteStream(candidate);
    req.pipe(out); // en flux : pas de limite de taille en mémoire (sons, grandes cartes)
    out.on('error', (e) => res.status(500).send('Fichier illisible : ' + e.message));
    out.on('finish', () => {
      try {
        res.json(inspectCampaign(candidate, db.schemaVersion));
      } catch (e) {
        fs.rmSync(candidate, { force: true });
        res.status(400).send((e as Error).message);
      }
    });
  });
  app.post('/api/campaign/import/confirm', gmOnly, (_req, res) => {
    if (!fs.existsSync(candidate)) {
      res.status(400).send("Aucun fichier reçu : choisis d'abord le fichier .jdr.");
      return;
    }
    try {
      inspectCampaign(candidate, db.schemaVersion); // encore une fois, au cas où
      stagePendingImport(db.dataDir, candidate);
      fs.rmSync(candidate, { force: true });
    } catch (e) {
      res.status(400).send((e as Error).message);
      return;
    }
    res.json({ ok: true });
    setTimeout(() => opts.relaunch(), 300); // laisse partir la réponse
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

  // --- Compendium des monstres : toutes les fiches, création, modification, suppression, import ---
  app.get('/api/creatures', gmOnly, (_req, res) => res.json(db.listCreaturesWithUsage()));
  const saveCreatureFrom = (id: string | null, body: unknown, res: express.Response) => {
    const input = body && typeof body === 'object' ? normalizeCreature(body as Record<string, unknown>) : null;
    if (!input) return void res.status(400).send('Il faut au moins un nom.');
    if (db.creatureNameTaken(input.name, id)) return void res.status(409).send(`Une fiche « ${input.name} » existe déjà.`);
    const cur = id ? db.getCreature(id) : null;
    if (id && !cur) return void res.status(404).send('Fiche introuvable');
    const saved = db.saveCreature({ ...input, id: id ?? undefined, tokenAssetId: cur?.tokenAssetId ?? null });
    // Les pions posés reprennent les PV max de la fiche s'ils n'en ont pas de propres : la carte est renvoyée.
    broadcastState();
    res.json(saved);
  };
  app.post('/api/creatures', gmOnly, express.json({ limit: '5mb' }), (req, res) => saveCreatureFrom(null, req.body, res));
  app.put('/api/creatures/:id', gmOnly, express.json({ limit: '5mb' }), (req, res) => saveCreatureFrom(String(req.params.id), req.body, res));
  app.delete('/api/creatures/:id', gmOnly, (req, res) => {
    const id = String(req.params.id);
    const uses = db.creatureUsage(id);
    if (uses > 0) {
      res.status(409).send(`Fiche utilisée par ${uses} pion(s) (posés ou dans « Mes pions ») : retire-les d'abord.`);
      return;
    }
    db.deleteCreature(id);
    res.json({ ok: true });
  });
  app.post('/api/creatures/import', gmOnly, express.json({ limit: '50mb' }), (req, res) => {
    const list = Array.isArray(req.body?.creatures) ? (req.body.creatures as unknown[]) : null;
    if (!list) return void res.status(400).send('Import : il faut une liste de fiches.');
    const clean = list
      .map((x) => (x && typeof x === 'object' ? normalizeCreature(x as Record<string, unknown>) : null))
      .filter((x): x is NonNullable<typeof x> => !!x);
    res.json(db.importCreatures(clean, req.body?.mode === 'remplacer' ? 'remplacer' : 'remplir'));
  });
  /** Pion de « Mes pions » relié à la fiche (créé au besoin) : le compendium le pose ensuite sur la carte. */
  app.post('/api/creatures/:id/template', gmOnly, (req, res) => {
    const tpl = db.templateForCreature(String(req.params.id));
    if (!tpl) return void res.status(404).send('Fiche introuvable');
    broadcastTemplates();
    res.json(tpl);
  });

  /**
   * Défenses d'un pion de la carte affichée, pour l'attaque d'un monstre : CA, Résistances / Vulnérabilités /
   * Immunités (texte), bonus de sauvegarde. Personnage : sa fiche (Résistances des traits, Rage sur le pion).
   */
  app.get('/api/tokens/:id/defense', gmOnly, (req, res) => {
    const t = store.scene.tokens.find((x) => x.id === String(req.params.id));
    if (!t) return void res.status(404).send('Pion introuvable');
    const out = {
      ac: null as number | null,
      resistances: '',
      vulnerabilities: '',
      immunities: '',
      saves: null as Record<Ability, number> | null,
      isCharacter: !!t.characterId,
      deathFailures: null as number | null,
      conditional: '', // Résistances sous condition (rappel seulement)
    };
    if (t.characterId) {
      const c = db.getCharacter(t.characterId);
      if (c) {
        out.ac = c.ac;
        // Résistances sans condition : comptées. Celles « pendant la Rage » : seulement si le pion est en Rage
        // (MdJ 2024 p. 51 : contondants, perforants, tranchants). Les autres conditions : rappelées, au MJ de voir.
        const raging = (t.conditions ?? []).includes('rage');
        const res2: string[] = [];
        const cond: string[] = [];
        for (const r of c.derived.resistances) {
          if (!r.condition) res2.push(r.damage);
          else if (/rage/i.test(r.condition)) {
            if (raging) res2.push(`${r.damage} (Rage)`);
          } else cond.push(`${r.damage} (${r.condition})`);
        }
        if (raging && !c.derived.resistances.some((r) => /rage/i.test(r.condition))) res2.push('contondant, perforant, tranchant (Rage)');
        out.resistances = res2.join(', ');
        out.conditional = cond.join(', ');
        out.saves = c.derived.saves;
        out.deathFailures = c.deathFailures;
      }
    } else if (t.creatureId) {
      const c = db.getCreature(t.creatureId);
      if (c) {
        out.ac = c.ac;
        out.resistances = c.damageResistances;
        out.vulnerabilities = c.damageVulnerabilities;
        out.immunities = c.damageImmunities;
        const saves = {} as Record<Ability, number>;
        for (const a of ['str', 'dex', 'con', 'int', 'wis', 'cha'] as Ability[]) saves[a] = c.saves[a] ?? abilityMod(c.abilities[a]);
        out.saves = saves;
      }
    }
    res.json(out);
  });

  /**
   * Coup d'un monstre (ou d'un PNJ) sur un pion, depuis la fiche du MJ. Les dégâts arrivent déjà réduits
   * (Résistance…) ; ici : PV temporaires d'abord (MdJ 2024 p. 29), puis PV, sans descendre sous 0 (p. 27).
   * Personnage déjà à 0 PV : un échec au jet de sauvegarde contre la mort, deux sur un Coup critique, et la mort
   * si les dégâts atteignent son maximum de PV (p. 29). Tomber à 0 avec un excédent au moins égal au maximum de
   * PV : mort sur le coup (Dégâts massifs, p. 28). Renvoie de quoi annuler.
   */
  app.post('/api/monster-hit', gmOnly, express.json(), (req, res) => {
    const t = store.scene.tokens.find((x) => x.id === String(req.body?.tokenId));
    const damage = Math.max(0, Math.floor(Number(req.body?.damage) || 0));
    const crit = req.body?.crit === true;
    if (!t || t.hpMax == null) return void res.status(400).send("Ce pion n'a pas de PV.");
    const cur = Math.max(0, t.hpCurrent ?? t.hpMax);
    const temp = t.hpTemp ?? 0;
    const undo = { tokenId: t.id, hpCurrent: t.hpCurrent ?? null, hpTemp: temp, deathFailures: null as number | null };
    const notes: string[] = [];
    const character = t.characterId ? db.getCharacter(t.characterId) : null;
    const absorbed = Math.min(temp, damage);
    const rest = damage - absorbed;
    const after = Math.max(0, cur - rest);
    if (damage > 0) store.apply({ type: 'token/update', id: t.id, patch: { hpTemp: temp - absorbed, hpCurrent: after } });
    if (character && damage > 0) {
      if (cur === 0 && rest > 0) {
        undo.deathFailures = character.deathFailures;
        const fails = Math.min(3, character.deathFailures + (crit ? 2 : 1));
        db.setDeathFailures(character.id, fails);
        notes.push(`Dégâts à 0 PV : ${crit ? '2 échecs (Coup critique)' : '1 échec'} au JS contre la mort (${fails}/3, MdJ 2024 p. 29).`);
        if (fails >= 3) notes.push('3 échecs : le personnage meurt (p. 29).');
        if (rest >= t.hpMax) notes.push(`Dégâts (${rest}) ≥ PV max (${t.hpMax}) : le personnage meurt (p. 29).`);
      } else if (after === 0 && rest - cur >= t.hpMax) {
        notes.push(`Dégâts massifs : excédent de ${rest - cur} ≥ PV max (${t.hpMax}), mort sur le coup (MdJ 2024 p. 28).`);
      } else if (after === 0) {
        notes.push('À 0 PV : Inconscient, jets de sauvegarde contre la mort (MdJ 2024 p. 28-29).');
      }
      characterChanged(character.id);
    } else if (!character && after === 0 && cur > 0) {
      notes.push('À 0 PV : un monstre meurt, sauf si le MJ le traite comme un personnage (MdJ 2024 p. 28).');
    }
    broadcastState();
    res.json({ undo, hpBefore: cur, hpAfter: after, tempAbsorbed: absorbed, notes });
  });
  app.post('/api/monster-hit/undo', gmOnly, express.json(), (req, res) => {
    const u = req.body ?? {};
    const t = store.scene.tokens.find((x) => x.id === String(u.tokenId));
    if (!t) return void res.status(404).send('Pion introuvable');
    store.apply({
      type: 'token/update',
      id: t.id,
      patch: { hpCurrent: u.hpCurrent == null ? null : Math.max(0, Number(u.hpCurrent)), hpTemp: Math.max(0, Number(u.hpTemp) || 0) },
    });
    if (t.characterId) {
      if (u.deathFailures != null) db.setDeathFailures(t.characterId, Number(u.deathFailures));
      characterChanged(t.characterId);
    }
    broadcastState();
    res.json({ ok: true });
  });

  // --- Personnages joueurs (gestion réservée au MJ ; le téléphone reçoit sa fiche par la connexion temps réel) ---
  app.get('/api/characters', gmOnly, (_req, res) => res.json(db.listCharacters()));
  // Catalogue des classes et sous-classes : listes de choix de la fiche
  app.get('/api/classes', gmOnly, (_req, res) => res.json(db.listClasses()));
  // Catalogue des espèces (variantes et traits) : choix de la fiche et du futur builder
  app.get('/api/races', gmOnly, (_req, res) => res.json(db.listRaces()));
  app.get('/api/backgrounds', gmOnly, (_req, res) => res.json(db.listBackgrounds()));
  // Catalogue des dons (MdJ 2024 chapitre 5) : section Dons de la fiche
  app.get('/api/feats', gmOnly, (_req, res) => res.json(db.listFeats()));
  app.get('/api/characters/:id', gmOnly, (req, res) => {
    const c = db.getCharacter(String(req.params.id));
    if (!c) return res.status(404).send('Personnage introuvable');
    res.json(c);
  });
  // Nouveau personnage : fiche vierge + son pion dans « Mes pions »
  app.post('/api/characters', gmOnly, express.json(), (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.slice(0, 80) : '';
    const id = db.createBlankCharacter(name);
    const c = db.getCharacter(id)!;
    const tpl = db.createTemplate({ name: c.name, color: '#8e44ad', size: 1 });
    db.linkTemplateToCharacter(tpl.id, id);
    broadcastTemplates();
    characterChanged(id);
    res.json({ id });
  });
  app.put('/api/characters/:id', gmOnly, express.json({ limit: '2mb' }), (req, res) => {
    const id = String(req.params.id);
    const before = db.getCharacter(id);
    const c = before && db.updateCharacter(id, req.body as Character);
    if (!before || !c) return res.status(404).send('Personnage introuvable');
    // Nouveau portrait : les pions du personnage le prennent aussi.
    if (c.portraitUrl && c.portraitUrl !== before.portraitUrl) {
      for (const tpl of db.listTemplates().filter((t) => t.characterId === id)) {
        const updated = db.updateTemplate(tpl.id, { imageUrl: c.portraitUrl });
        if (updated) store.applyTemplate(updated);
      }
    }
    store.applyCharacter(c, id);
    broadcastState();
    characterChanged(id);
    res.json(c);
  });
  // Équipement de départ de la classe ou de l'historique ajouté à l'inventaire (MdJ 2024 p. 36, 41)
  app.post('/api/characters/:id/starting-gear', gmOnly, express.json(), (req, res) => {
    const id = String(req.params.id);
    const kind = req.body?.sourceKind;
    if (kind !== 'classe' && kind !== 'historique') return res.status(400).send('Source inconnue');
    const c = db.applyStartingGear(id, kind, String(req.body?.sourceId ?? ''));
    if (typeof c === 'string') return res.status(404).send(c);
    store.applyCharacter(c, id);
    broadcastState();
    characterChanged(id);
    res.json(c);
  });
  // Attaques d'après les armes de l'inventaire (MdJ 2024 p. 213-215)
  app.post('/api/characters/:id/weapon-attacks', gmOnly, (req, res) => {
    const id = String(req.params.id);
    const c = db.refreshWeaponAttacks(id);
    if (!c) return res.status(404).send('Personnage introuvable');
    store.applyCharacter(c, id);
    broadcastState();
    characterChanged(id);
    res.json(c);
  });
  app.delete('/api/characters/:id', gmOnly, (req, res) => {
    const id = String(req.params.id);
    db.deleteCharacter(id);
    store.applyCharacter(null, id);
    if (qr?.characterId === id) setQr(null);
    broadcastState();
    broadcastTemplates();
    characterChanged(id);
    res.json({ ok: true });
  });
  // Nouveau code : l'ancien QR code / lien ne fonctionne plus (téléphones déconnectés).
  app.post('/api/characters/:id/new-code', gmOnly, (req, res) => {
    const id = String(req.params.id);
    if (!db.getCharacter(id)) return res.status(404).send('Personnage introuvable');
    const code = db.regenerateAccessCode(id);
    for (const [ws, c] of clients) {
      if (c.role === 'sheet' && c.characterId === id) {
        send(ws, { type: 'error', message: "Ce lien n'est plus valide. Demande au MJ d'afficher ton QR code." });
        ws.close();
      }
    }
    if (qr?.characterId === id) setQr(id);
    characterChanged(id);
    res.json({ code });
  });

  // Téléphone d'un joueur : le texte d'un sort de son personnage (le code du QR fait office de clé).
  app.get('/api/sheet/:code/spells/:spellId', (req, res) => {
    const character = db.getCharacterByCode(String(req.params.code));
    const spellId = String(req.params.spellId);
    if (!character || !character.spells.some((s) => s.spellId === spellId)) return res.status(404).send('Sort introuvable');
    const sp = db.getSpell(spellId);
    if (!sp) return res.status(404).send('Sort introuvable');
    res.json(sp);
  });

  // Compendium : tous les sorts, et création d'un sort vide
  app.get('/api/spells', gmOnly, (_req, res) => res.json(db.listSpells()));
  // Éditeur de sorts : créer, modifier, supprimer (et prévenir les téléphones des personnages concernés)
  const saveSpell = (id: string | null, body: SpellInput, res: express.Response) => {
    try {
      const sp = db.upsertSpell(id, body);
      for (const cid of db.spellUsage(sp.id).characterIds) characterChanged(cid);
      res.json(sp);
    } catch (e) {
      const m = (e as Error).message;
      if (m === 'NOM_PRIS') res.status(409).send('Un autre sort porte déjà ce nom.');
      else if (m === 'NOM_VIDE') res.status(400).send('Le sort doit avoir un nom.');
      else res.status(500).send(m);
    }
  };
  app.post('/api/spells', gmOnly, express.json({ limit: '1mb' }), (req, res) => {
    const b = req.body ?? {};
    // Création rapide (nom + niveau) ou complète (éditeur)
    if (Object.keys(b).every((k) => k === 'name' || k === 'level')) {
      const name = typeof b.name === 'string' ? b.name.trim().slice(0, 120) : '';
      if (!name) return res.status(400).send('Nom du sort manquant');
      return res.json(db.createSpell(name, Number(b.level) || 0));
    }
    saveSpell(null, b as SpellInput, res);
  });
  app.put('/api/spells/:id', gmOnly, express.json({ limit: '1mb' }), (req, res) => {
    const id = String(req.params.id);
    if (!db.getSpell(id)) return res.status(404).send('Sort introuvable');
    saveSpell(id, req.body as SpellInput, res);
  });
  app.get('/api/spells/:id/usage', gmOnly, (req, res) => {
    const { characters, creatures } = db.spellUsage(String(req.params.id));
    res.json({ characters, creatures });
  });
  // --- Compendium des objets ---
  app.get('/api/items', gmOnly, (_req, res) => res.json(db.listItems()));
  app.post('/api/items', gmOnly, express.json({ limit: '1mb' }), (req, res) => {
    const r = db.saveItem(null, req.body ?? {});
    if (typeof r === 'string') res.status(400).send(r);
    else res.json(r);
  });
  app.put('/api/items/:id', gmOnly, express.json({ limit: '1mb' }), (req, res) => {
    const id = String(req.params.id);
    const r = db.saveItem(id, req.body ?? {});
    if (typeof r === 'string') {
      res.status(400).send(r);
      return;
    }
    for (const cid of db.itemCharacterIds(id)) characterChanged(cid); // nom ou poids changé dans leur inventaire
    res.json(r);
  });
  app.delete('/api/items/:id', gmOnly, (req, res) => {
    const r = db.deleteItem(String(req.params.id));
    if (typeof r === 'string') res.status(409).send(r);
    else res.json({ ok: true });
  });
  // Import en masse : { items: ItemInput[], mode: 'remplir' | 'remplacer' }
  app.post('/api/items/import', gmOnly, express.json({ limit: '50mb' }), (req, res) => {
    const list = Array.isArray(req.body?.items) ? req.body.items : null;
    if (!list) {
      res.status(400).send("Import : il faut une liste d'objets.");
      return;
    }
    const report = db.importItems(list, req.body?.mode === 'remplacer' ? 'remplacer' : 'remplir');
    res.json(report);
  });

  app.delete('/api/spells/:id', gmOnly, (req, res) => {
    const id = String(req.params.id);
    const { characterIds } = db.spellUsage(id);
    db.deleteSpell(id);
    for (const cid of characterIds) characterChanged(cid);
    res.json({ ok: true });
  });

  app.get('/api/spells/:id', gmOnly, (req, res) => {
    const sp = db.getSpell(String(req.params.id));
    if (sp) res.json(sp);
    else res.status(404).send('Sort introuvable');
  });
  // Effet visuel + son d'un sort au lancement
  app.put('/api/spells/:id/fx', gmOnly, express.json(), (req, res) => {
    const b = req.body ?? {};
    const fx = (SPELL_FX as readonly string[]).includes(b.fx) ? b.fx : '';
    const fxColor = typeof b.fxColor === 'string' && /^#[0-9a-f]{6}$/i.test(b.fxColor) ? b.fxColor : '';
    const soundId = typeof b.soundId === 'string' ? b.soundId : null;
    const soundImpactId = typeof b.soundImpactId === 'string' ? b.soundImpactId : null;
    const sp = db.setSpellFx(String(req.params.id), { fx, fxColor, soundId, soundImpactId });
    if (sp) res.json(sp);
    else res.status(404).send('Sort introuvable');
  });

  // --- Réglages du MJ (persistés) ---
  app.get('/api/gm-settings', gmOnly, (_req, res) => res.json(db.getGmSettings()));
  app.put('/api/gm-settings', gmOnly, express.json(), (req, res) => {
    const settings = db.setGmSettings(req.body ?? {});
    for (const [ws, c] of clients) if (c.role === 'gm') send(ws, { type: 'gm-settings', settings });
    // Barres de vie : la télé reçoit tout de suite la carte avec (ou sans) les PV.
    for (const [ws, c] of clients) if (c.role === 'player') sendState(ws, c);
    res.json(settings);
  });

  // --- Manuel des joueurs : ouvrir la page citée (un PDF par page, pNNN.pdf), pour vérifier un texte ---
  app.post('/api/rules/open', gmOnly, express.json(), async (req, res) => {
    const page = Math.round(Number(req.body?.page));
    const dir = db.getGmSettings().rulesPdfDir;
    if (!dir) return void res.status(400).send('Choisis le dossier des pages du Manuel dans ⚙️ Paramètres.');
    if (!Number.isFinite(page) || page < 1 || page > 999) return void res.status(400).send('Numéro de page invalide');
    const file = path.join(dir, `p${String(page).padStart(3, '0')}.pdf`);
    if (!fs.existsSync(file)) return void res.status(404).send(`Page introuvable : ${file}`);
    const err = await opts.openFile(file);
    if (err) res.status(500).send(err);
    else res.status(204).end();
  });
  app.post('/api/rules/pick-folder', gmOnly, async (_req, res) => {
    const dir = await opts.pickFolder('Dossier des pages du Manuel des joueurs (p001.pdf, p002.pdf…)');
    const settings = dir ? db.setGmSettings({ rulesPdfDir: dir }) : db.getGmSettings();
    if (dir) for (const [ws, c] of clients) if (c.role === 'gm') send(ws, { type: 'gm-settings', settings });
    res.json(settings);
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
    // Une connexion coupée brutalement ne doit jamais arrêter le serveur (erreur « ECONNRESET » non gérée).
    socket.on('error', () => socket.destroy());
    if (req.url !== '/ws') {
      // Les autres (ex. rechargement Vite en développement) sont gérés ailleurs ; sans autre gestionnaire, on ferme.
      if (server.listenerCount('upgrade') <= 1) socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  const send = (ws: WebSocket, msg: ServerMessage) => ws.send(JSON.stringify(msg));
  /** Ce que le MJ accepte de montrer à la télé (barres de vie). */
  const tvOptions = () => {
    const s = db.getGmSettings();
    return { hpBars: s.tvHpBars, hpNumbers: s.tvHpNumbers };
  };

  // Les téléphones (rôle « sheet ») ne reçoivent jamais la carte : seulement leur fiche.
  const sendState = (ws: WebSocket, client: Client) => {
    if (client.role === 'sheet') {
      // Le téléphone ne reçoit du combat que ce qui concerne son personnage.
      if (client.characterId) send(ws, { type: 'combat-turn', turn: phoneTurn(client.characterId) });
      return;
    }
    send(ws, {
      type: 'state',
      scene: client.role === 'gm' ? store.scene : toPlayerView(store.scene, tvOptions()),
    });
  };

  // QR code d'accès à une fiche, affiché sur la télé (et signalé au MJ).
  let qr: QrInfo | null = null;
  const sendQr = (ws: WebSocket, c: Client) => {
    if (c.role !== 'sheet') send(ws, { type: 'qr', qr });
  };
  function setQr(characterId: string | null) {
    const c = characterId ? db.getCharacter(characterId) : null;
    const ip = lanAddresses()[0];
    qr = c ? { characterId: c.id, name: c.name, code: c.accessCode, lanBase: ip ? `http://${ip}:${opts.port}` : null } : null;
    for (const [ws, client] of clients) sendQr(ws, client);
  }

  /**
   * Fiche envoyée au téléphone du joueur : un objet non identifié (MdJ 2024 p. 232) ne montre que ce que le MJ a écrit,
   * ni son nom, ni sa fiche, ni ses charges.
   */
  function forPhone(c: Character): Character {
    return {
      ...c,
      items: c.items.map((it) =>
        it.identified === false
          ? { ...it, name: (it.unidentifiedText ?? "").split(/\r?\n/)[0] || 'Objet non identifié', info: null, charges: null, attuned: false, notes: '' }
          : it,
      ),
    };
  }

  /** Une fiche a changé : le MJ la recharge, le téléphone du joueur reçoit la nouvelle version. */
  function characterChanged(id: string) {
    const c = db.getCharacter(id);
    if (qr?.characterId === id && (!c || c.name !== qr.name)) setQr(c ? id : null);
    for (const [ws, client] of clients) {
      if (client.role === 'gm') send(ws, { type: 'character-changed', id });
      else if (client.role === 'sheet' && client.characterId === id) {
        if (c) send(ws, { type: 'character', character: forPhone(c) });
        else {
          send(ws, { type: 'error', message: 'Cette fiche a été supprimée par le MJ.' });
          ws.close();
        }
      }
    }
  }
  store.onCharacterChanged = characterChanged;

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
  const sendRuler = (ws: WebSocket, c: Client) => {
    if (c.role !== 'sheet') send(ws, { type: 'ruler', ruler: c.role === 'gm' || ruler.shared ? ruler.ruler : null });
  };
  const broadcastRuler = () => {
    for (const [ws, c] of clients) sendRuler(ws, c);
  };

  let lastSceneId = store.scene.id;
  function broadcastState() {
    if (store.scene.id !== lastSceneId) {
      // Changement de carte : la règle et les sorts en cours n'ont plus de sens.
      lastSceneId = store.scene.id;
      ruler = { ruler: null, shared: ruler.shared };
      broadcastRuler();
      casts.cancelAll();
      setAlerts([]);
    }
    for (const [ws, c] of clients) sendState(ws, c);
    if (castsActive) broadcastCasts(); // les pions ont pu bouger : cibles et visées à jour
  }

  // --- Sorts lancés depuis les téléphones ---
  const casts = new CastManager(db, store);
  let castsActive = false;
  /** Envoie à chacun sa vue : le téléphone son sort, le MJ tous les sorts, la télé ce qui se voit sur la carte. */
  function sendCasts(ws: WebSocket, c: Client) {
    if (c.role === 'sheet' && c.characterId) send(ws, { type: 'cast', cast: casts.phoneView(c.characterId) });
    else if (c.role === 'gm') {
      send(ws, { type: 'casts', casts: casts.gmViews() });
      send(ws, { type: 'cast-visuals', visuals: casts.visuals(false) });
    } else if (c.role === 'player') send(ws, { type: 'cast-visuals', visuals: casts.visuals(true) });
  }
  function broadcastCasts() {
    castsActive = casts.gmViews().length > 0;
    for (const [ws, c] of clients) sendCasts(ws, c);
  }
  casts.onChange = broadcastCasts;
  casts.onStateChanged = () => broadcastState();
  casts.onNotice = (characterId, message) => {
    for (const [ws, c] of clients) if (c.role === 'sheet' && c.characterId === characterId) send(ws, { type: 'cast-notice', message });
  };
  casts.onFx = (fx, kind) => {
    // MJ : toujours. Télé : si la cible (et le lanceur) y sont visibles ; les dégâts seulement si le MJ l'a choisi.
    const visible = new Set(toPlayerView(store.scene).tokens.map((t) => t.id));
    const tvOk =
      visible.has(fx.tokenId) && (!fx.fromTokenId || visible.has(fx.fromTokenId)) &&
      (kind !== 'damage' || db.getGmSettings().showDamageOnTv);
    for (const [ws, c] of clients) {
      if (c.role === 'gm' || (c.role === 'player' && tvOk)) send(ws, { type: 'fx', fx });
    }
  };

  /**
   * Second souffle du Guerrier, depuis le téléphone (MdJ 2024 p. 105) : une utilisation dépensée, le personnage
   * récupère 1d10 + son niveau de Guerrier points de vie. Le joueur lance son d10 physique ; le serveur ajoute le niveau.
   * Les soins ne dépassent pas les PV max (MdJ 2024 p. 28) ; les PV temporaires ne changent pas.
   */
  function secondWind(characterId: string, d10: number) {
    const c = db.getCharacter(characterId);
    const fighter = c?.classes.find((k) => k.name === 'Guerrier');
    const r = fighter && c?.resources.find((x) => x.key === `${fighter.classId}/second_souffle`);
    if (!c || !fighter || !r || !Number.isInteger(d10) || d10 < 1 || d10 > 10) return;
    if (!db.useCharacterResource(characterId, r.key, 1)) return; // plus d'utilisation
    const heal = d10 + fighter.level;
    const before = c.hpCurrent ?? c.hpMax;
    const after = Math.min(c.hpMax, before + heal);
    const tokens = store.scene.tokens.filter((t) => t.characterId === characterId);
    if (tokens.length) {
      // Le pion écrit les PV dans la fiche et ses autres pions suivent (state.ts, syncCharacterHp).
      store.apply({ type: 'token/update', id: tokens[0].id, patch: { hpCurrent: after } });
      broadcastState();
      for (const t of tokens) casts.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#5be37d', tokenId: t.id, label: `+${after - before}` }, 'damage');
    } else {
      db.setCharacterHp(characterId, { hpCurrent: after, hpMax: c.hpMax, hpTemp: c.hpTemp });
    }
    characterChanged(characterId);
    const lost = before + heal - after; // excédent perdu (MdJ 2024 p. 28)
    casts.onNotice?.(
      characterId,
      `Second souffle : ${d10} + ${fighter.level} = ${heal} PV${lost ? ` (${lost} perdus : PV max atteints)` : ''}. PV : ${before} → ${after} / ${c.hpMax}.`,
    );
  }

  /**
   * Rage du Barbare, depuis le téléphone (MdJ 2024 p. 51). Entrer en Rage dépense une utilisation (action Bonus,
   * pas d'armure lourde : le joueur le sait, l'appli ne connaît pas l'armure portée). Pendant la Rage : Résistance
   * aux dégâts contondants, perforants et tranchants, bonus de Dégâts de Rage, Avantage en Force, ni sorts ni
   * Concentration (une Concentration en cours est brisée). Le joueur peut y mettre fin quand il veut.
   */
  /**
   * Ensorceleur (MdJ 2024 p. 92-94), depuis le téléphone :
   * - innate : Sorcellerie innée (action Bonus, 1 minute) ; sans utilisation, 2 points au niveau 7 (Sorcellerie incarnée, p. 93) ;
   * - convert : un emplacement de sort dépensé → autant de points que son niveau, sans dépasser le maximum (p. 92-93) ;
   * - create : points → emplacement (action Bonus, table Création d'emplacements, p. 93), disparaît au Repos long ;
   * - restore : Restauration ensorcelée (niveau 5, p. 93), après un Repos court ;
   * - metamagic : une option connue, son coût en points ; le MJ applique l'effet.
   */
  /**
   * Rouerie magique de l'Occultiste, depuis le téléphone (MdJ 2024 p. 136) : rite d'1 minute, puis des emplacements
   * de Magie de pacte dépensés sont regagnés, jusqu'à la moitié du maximum (arrondie au supérieur) ; une fois par
   * Repos long. Maître de l'occulte (niveau 20, p. 137) : tous. Calcul : src/shared/warlock.ts.
   */
  function trickery(characterId: string) {
    const c = db.getCharacter(characterId);
    if (!c) return;
    const plan = trickeryPlan(c);
    if (typeof plan === 'string') return casts.onNotice?.(characterId, plan);
    for (const g of plan.regain) db.useSpellSlot(characterId, g.level, 'pacte', -g.count);
    db.useCharacterResource(characterId, plan.resourceKey, 1);
    const text = `🌀 Rouerie magique (rite d'1 minute) : ${plan.total} emplacement${plan.total > 1 ? 's' : ''} de pacte regagné${plan.total > 1 ? 's' : ''}${plan.master ? " (Maître de l'occulte : tous)" : ` (au plus ${Math.ceil(plan.max / 2)})`}.`;
    casts.onNotice?.(characterId, text);
    const t = store.scene.tokens.find((x) => x.characterId === characterId);
    if (t) pushAlert({ kind: 'aptitude', tokenId: t.id, name: t.name, round: store.scene.combat?.round ?? 0, text });
    characterChanged(characterId);
    broadcastState();
  }

  function sorcery(characterId: string, op: string, level: number, kind: 'normal' | 'pacte', name: string) {
    const c = db.getCharacter(characterId);
    const so = c?.derived.sorcery;
    if (!c || !so) return;
    const notice = (m: string) => casts.onNotice?.(characterId, m);
    const pts = c.resources.find((r) => r.key === so.pointsKey);
    const left = pts ? pts.max - pts.used : 0;
    const t = store.scene.tokens.find((x) => x.characterId === characterId);
    const alert = (text: string) => t && pushAlert({ kind: 'aptitude', tokenId: t.id, name: t.name, round: store.scene.combat?.round ?? 0, text });
    const done = () => {
      characterChanged(characterId);
      broadcastState();
    };
    if (op === 'innate') {
      if (c.innateSorcery) return notice('Ta Sorcellerie innée est déjà active.');
      const innate = c.resources.find((r) => r.key === so.innateKey);
      let how = '';
      if (innate && innate.used < innate.max) db.useCharacterResource(characterId, innate.key, 1);
      else if (so.level >= 7 && left >= 2) {
        db.useCharacterResource(characterId, so.pointsKey, 2);
        how = ' (Sorcellerie incarnée : 2 points)';
      } else return notice(so.level >= 7 ? "Plus d'utilisation de Sorcellerie innée, et il faut 2 points de Sorcellerie." : "Plus d'utilisation de Sorcellerie innée : il faut un Repos long.");
      db.setInnateSorcery(characterId, true);
      const extra = so.level >= 20 ? ' ; une Métamagie gratuite à chacun de tes tours (Apothéose arcanique)' : so.level >= 7 ? " ; jusqu'à deux Métamagies par sort" : '';
      notice(`✨ Sorcellerie innée${how} pendant 1 minute : DD de tes sorts d'Ensorceleur +1 (${db.getCharacter(characterId)?.derived.spellSaveDc}), Avantage à leurs jets d'attaque${extra}.`);
      alert(`✨ Sorcellerie innée${how} : 1 minute, DD des sorts +1, Avantage aux jets d'attaque de sort${extra}.`);
      return done();
    }
    if (op === 'innate-end') {
      if (!c.innateSorcery) return;
      db.setInnateSorcery(characterId, false);
      notice('Ta Sorcellerie innée prend fin.');
      alert('✨ Sorcellerie innée terminée.');
      return done();
    }
    if (op === 'convert') {
      // MdJ 2024 p. 92-93 : « Vous ne pouvez pas avoir plus de points de Sorcellerie que ce qui est indiqué sur la table »
      if (!pts || pts.used === 0) return notice('Tes points de Sorcellerie sont déjà au maximum.');
      if (!Number.isInteger(level) || !db.useSpellSlot(characterId, level, kind, 1)) return notice("Il ne te reste pas d'emplacement de ce niveau.");
      const gain = Math.min(level, pts.used);
      db.useCharacterResource(characterId, so.pointsKey, -gain);
      notice(`🔮 Emplacement du ${level}${level === 1 ? 'er' : 'e'} niveau dépensé : +${gain} point(s) de Sorcellerie${gain < level ? ' (maximum atteint)' : ''}.`);
      return done();
    }
    if (op === 'create') {
      const row = SLOT_CREATION[level];
      if (!row) return notice("On ne crée pas d'emplacement au-dessus du 5e niveau (MdJ 2024 p. 93).");
      if (so.level < row.minLevel) return notice(`Il faut être Ensorceleur de niveau ${row.minLevel} pour créer un emplacement du ${level}e niveau.`);
      if (left < row.cost) return notice(`Il faut ${row.cost} points de Sorcellerie (il t'en reste ${left}).`);
      db.useCharacterResource(characterId, so.pointsKey, row.cost);
      db.createSpellSlot(characterId, level);
      notice(`🔮 Emplacement du ${level}${level === 1 ? 'er' : 'e'} niveau créé (${row.cost} points, action Bonus). Il disparaît au Repos long.`);
      alert(`🔮 Crée un emplacement de sort du niveau ${level} (${row.cost} points de Sorcellerie, action Bonus).`);
      return done();
    }
    if (op === 'restore') {
      const r = c.resources.find((x) => x.key === so.restoreKey);
      if (!r || r.used >= r.max) return notice("Restauration ensorcelée déjà utilisée : il faut un Repos long.");
      if (!pts || pts.used === 0) return notice('Tes points de Sorcellerie sont déjà au maximum.');
      const gain = Math.min(pts.used, Math.floor(so.level / 2));
      db.useCharacterResource(characterId, r.key, 1);
      db.useCharacterResource(characterId, so.pointsKey, -gain);
      notice(`🔮 Restauration ensorcelée : +${gain} point(s) de Sorcellerie.`);
      alert(`🔮 Restauration ensorcelée (fin de Repos court) : +${gain} point(s) de Sorcellerie.`);
      return done();
    }
    if (op === 'metamagic') {
      const m = so.metamagic.find((x) => x.name === name);
      if (!m) return notice("Tu ne connais pas cette option de Métamagie : choisis-la sur ta fiche.");
      if (left < m.cost) return notice(`Il faut ${m.cost} point(s) de Sorcellerie (il t'en reste ${left}).`);
      db.useCharacterResource(characterId, so.pointsKey, m.cost);
      notice(`🔮 ${m.name} (${m.cost} point${m.cost > 1 ? 's' : ''}) : dis-le au MJ en lançant ton sort.`);
      alert(`🔮 ${m.name} (${m.cost} pt, MdJ 2024 p. ${m.page}) : ${m.text}`);
      return done();
    }
  }

  function rage(characterId: string, on: boolean) {
    const c = db.getCharacter(characterId);
    const barb = c?.classes.find((k) => k.name === 'Barbare');
    if (!c || !barb || on === c.rageActive) return;
    if (on) {
      const r = c.resources.find((x) => x.key === `${barb.classId}/rage`);
      if (!r || !db.useCharacterResource(characterId, r.key, 1)) {
        casts.onNotice?.(characterId, "Plus d'utilisation de Rage : il faut un Repos (court : 1 ; long : toutes).");
        return;
      }
      casts.cancel(characterId); // un sort en cours de lancement s'arrête
    }
    store.setCharacterRage(characterId, on);
    const tokens = store.scene.tokens.filter((t) => t.characterId === characterId);
    const combat = store.scene.combat;
    if (on && combat) {
      for (const k of combat.combatants) {
        if (k.concentration && tokens.some((t) => t.id === k.tokenId)) {
          store.apply({ type: 'combat/update', tokenId: k.tokenId, patch: { concentration: '' } });
          pushAlert({ kind: 'rage', tokenId: k.tokenId, name: tokenName(k.tokenId), round: combat.round, text: `Concentration brisée par la Rage : « ${k.concentration} » prend fin (MdJ 2024 p. 51).` });
        }
      }
    }
    broadcastState();
    for (const t of tokens) casts.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#e74c3c', tokenId: t.id, label: on ? 'Rage !' : 'Fin de la Rage' }, 'visual');
    characterChanged(characterId);
  }

  /**
   * Aptitude de classe lancée comme un sort (Conduit divin du Clerc, MdJ 2024 p. 70-71, 74) : une utilisation est
   * dépensée quand le cercle de portée apparaît, et rendue si le joueur annule avant tout résultat.
   */
  function classAction(characterId: string, actionId: string, rolls: number[] = []) {
    const c = db.getCharacter(characterId);
    const a = c && classActions(c).find((x) => x.id === actionId);
    if (!c || !a) return casts.onNotice?.(characterId, "Cet effet n'est pas disponible : rouvre ta fiche.");
    const cost = a.cost ?? 1;
    const r = c.resources.find((x) => x.key === a.resourceKey);
    if (!r || r.max - r.used < cost) {
      return casts.onNotice?.(characterId, cost > 1 ? `Il faut ${cost} ${r?.label ?? 'points'} (il t'en reste ${r ? r.max - r.used : 0}).` : `Plus d'utilisation de ${r?.label ?? 'cette aptitude'} : il faut un Repos.`);
    }
    const t = store.scene.tokens.find((x) => x.characterId === characterId);
    const icon = a.icon ?? '✝️';
    if (a.announce) {
      // Dés lancés par le joueur (PV temporaires de Patience défensive, soins de Métabolisme surnaturel…)
      let extra = '';
      if (a.selfRoll) {
        const sr = a.selfRoll;
        if (rolls.length !== sr.count || rolls.some((x) => !Number.isInteger(x) || x < 1 || x > sr.sides)) {
          return casts.onNotice?.(characterId, `Il faut ${sr.count} résultat(s) de d${sr.sides}.`);
        }
        const total = Math.max(sr.min ?? 0, rolls.reduce((n, x) => n + x, 0) + sr.bonus);
        const cur = c.hpCurrent ?? c.hpMax;
        if (sr.kind === 'temp') {
          // MdJ 2024 p. 29 : non cumulables. Interprétation : l'appli garde les plus élevés.
          const temp = Math.max(c.hpTemp, total);
          if (t) store.apply({ type: 'token/update', id: t.id, patch: { hpTemp: temp } });
          else db.setCharacterHp(characterId, { hpCurrent: c.hpCurrent, hpMax: c.hpMax, hpTemp: temp });
          extra = ` ${total} PV temporaires${temp > total ? ` (tu gardes tes ${temp})` : ''}.`;
        } else {
          const hp = Math.min(c.hpMax, cur + total);
          if (t) store.apply({ type: 'token/update', id: t.id, patch: { hpCurrent: hp } });
          else db.setCharacterHp(characterId, { hpCurrent: hp >= c.hpMax ? null : hp, hpMax: c.hpMax, hpTemp: c.hpTemp });
          extra = ` +${hp - cur} PV (${hp}/${c.hpMax}).`;
          if (t) casts.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#5be37d', tokenId: t.id, label: `+${hp - cur}` }, 'visual');
        }
      }
      // Effet sans carte : on décompte et on prévient le MJ (c'est lui qui en tient compte).
      db.useCharacterResource(characterId, a.resourceKey, cost);
      if (a.restore) {
        const rr = db.getCharacter(characterId)?.resources.find((x) => x.key === a.restore);
        if (rr) db.useCharacterResource(characterId, rr.key, -rr.used);
      }
      broadcastState();
      const costText = cost > 1 ? ` (${cost} points)` : '';
      if (t) pushAlert({ kind: 'aptitude', tokenId: t.id, name: t.name, round: store.scene.combat?.round ?? 0, text: `${icon} ${a.name}${costText} (MdJ 2024 p. ${a.page}) : ${a.announce}${extra}` });
      casts.onNotice?.(characterId, `${icon} ${a.name} : ${a.announce}${extra}`);
      characterChanged(characterId);
      return;
    }
    if (!casts.startClassAction(c, a)) return;
    db.useCharacterResource(characterId, a.resourceKey, cost);
    characterChanged(characterId);
  }
  /**
   * Inspiration bardique (MdJ 2024 p. 59) : la cible reçoit le dé. Un personnage joueur le voit sur son téléphone
   * (un seul à la fois : le nouveau remplace l'ancien) ; pour un monstre, le MJ est prévenu.
   */
  casts.onBardic = (fromId, fromName, tokenId, die) => {
    const t = store.scene.tokens.find((x) => x.id === tokenId);
    if (!t) return;
    if (t.characterId && t.characterId !== fromId) {
      db.setBardicDie(t.characterId, { die, from: fromName });
      characterChanged(t.characterId);
      casts.onNotice?.(t.characterId, `🎵 ${fromName} t'inspire : tu as un ${die} d'Inspiration bardique pendant 1 heure. Si tu rates un Test d20, lance-le et ajoute-le.`);
    }
    pushAlert({ kind: 'aptitude', tokenId, name: t.name, round: store.scene.combat?.round ?? 0, text: `🎵 Reçoit un ${die} d'Inspiration bardique de ${fromName} (1 heure, à ajouter à un Test d20 raté).` });
  };

  /**
   * Imposition des mains (MdJ 2024 p. 147) : par une action Bonus, toucher une créature (soi compris) et puiser dans la
   * réserve (5 × niveau de Paladin) pour lui rendre des PV ; 5 points pour retirer l'état Empoisonné. Toucher
   * réparateur (niveau 14, p. 149) : 5 points par état retiré parmi Assourdi, Aveuglé, Charmé, Effrayé, Étourdi, Paralysé.
   * Contact : interprétation (pas dans le livre), soi-même ou un pion visible dans une case adjacente.
   */
  const curableStates = (level: number) =>
    level >= 14 ? ['empoisonné', 'assourdi', 'aveuglé', 'charmé', 'effrayé', 'étourdi', 'paralysé'] : ['empoisonné'];
  function touchTargets(characterId: string): TouchTarget[] {
    const c = db.getCharacter(characterId);
    const pal = c?.classes.find((k) => k.name === 'Paladin');
    const me = store.scene.tokens.find((t) => t.characterId === characterId);
    if (!c || !pal || !me) return [];
    const visible = new Set(toPlayerView(store.scene).tokens.map((t) => t.id));
    const cure = curableStates(pal.level);
    return store.scene.tokens
      .filter((t) => t.id === me.id || (visible.has(t.id) && !isDead(t) && tokenDistanceCells(store.scene.grid, me, t) <= 1))
      .map((t) => ({
        tokenId: t.id,
        name: t.name,
        self: t.id === me.id,
        hp: t.characterId && t.hpMax != null ? `${t.hpCurrent ?? t.hpMax}/${t.hpMax}` : null,
        curable: (t.conditions ?? []).filter((x) => cure.includes(x)),
      }))
      .sort((a, b) => Number(b.self) - Number(a.self));
  }
  function layOnHands(characterId: string, tokenId: string, hp: number, cure: string[]) {
    const c = db.getCharacter(characterId);
    const pal = c?.classes.find((k) => k.name === 'Paladin');
    const r = pal && c?.resources.find((x) => x.key === `${pal.classId}/imposition`);
    const target = touchTargets(characterId).find((x) => x.tokenId === tokenId);
    const t = store.scene.tokens.find((x) => x.id === tokenId);
    if (!c || !r || !target || !t || !Number.isInteger(hp) || hp < 0) return;
    const states = [...new Set(cure)].filter((x) => target.curable.includes(x));
    // Interprétation (pas dans le livre) : on ne puise que les PV qui manquent (pas de réserve perdue au-delà du maximum).
    const cur = t.hpMax != null ? (t.hpCurrent ?? t.hpMax) : 0;
    const healed = t.hpMax != null ? Math.min(hp, Math.max(0, t.hpMax - cur)) : 0;
    const cost = healed + 5 * states.length;
    if (cost === 0) return casts.onNotice?.(characterId, hp ? `${t.name} a déjà tous ses PV : rien n'est dépensé.` : 'Rien à faire.');
    if (cost > r.max - r.used) return casts.onNotice?.(characterId, `Il ne reste que ${r.max - r.used} points dans ta réserve.`);
    db.useCharacterResource(characterId, r.key, cost);
    const patch: Partial<Token> = {};
    if (healed) patch.hpCurrent = cur + healed; // pas au-delà du maximum (p. 28)
    if (states.length) patch.conditions = (t.conditions ?? []).filter((x) => !states.includes(x));
    store.apply({ type: 'token/update', id: t.id, patch });
    broadcastState();
    if (healed) casts.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#5be37d', tokenId: t.id, label: `+${healed}` }, 'damage');
    casts.onFx?.({ id: crypto.randomUUID(), kind: 'soin', color: '#ffd23f', tokenId: t.id, label: 'Imposition des mains' }, 'visual');
    const what = [healed ? `+${healed} PV${healed < hp ? ` (au lieu de ${hp} : PV max atteints)` : ''}` : '', states.length ? `fin de : ${states.join(', ')}` : '']
      .filter(Boolean).join(' ; ');
    pushAlert({ kind: 'aptitude', tokenId: t.id, name: t.name, round: store.scene.combat?.round ?? 0, text: `🙌 Imposition des mains de ${c.name} : ${what}.` });
    casts.onNotice?.(characterId, `🙌 Imposition des mains sur ${target.self ? 'toi' : t.name} : ${what}. Réserve : ${r.max - r.used - cost}/${r.max}.`);
    characterChanged(characterId);
    if (t.characterId && t.characterId !== characterId) characterChanged(t.characterId);
  }

  /** Sorts permis sous Forme sauvage : tous au niveau 18 (Incantation animale, p. 81), ceux du Cercle de la Lune (p. 86). */
  function canCastWild(c: Character, spellId: unknown): boolean {
    const w = c.derived.wildShape;
    if (!w) return true;
    // Incantation animale : sauf les sorts dont la composante matérielle a un coût ou est détruite — le MJ y veille.
    if (w.level >= 18) return true;
    if (!w.moon) return false;
    const name = c.spells.find((s) => s.spellId === spellId)?.name.toLowerCase() ?? '';
    const moonSpells: [number, string][] = [[3, "poussière d'étoile"], [3, 'rayon de lune'], [3, 'soins'], [5, "invocation d'animaux"], [7, 'fontaine de lune'], [9, 'soins de groupe']];
    return moonSpells.some(([lvl, n]) => w.level >= lvl && n === name.replace(/’/g, "'"));
  }

  /** Formes de Bête connues, choisies sur le téléphone (MdJ 2024 p. 80-81). */
  function wildForms(characterId: string, forms: string[]) {
    const c = db.getCharacter(characterId);
    const w = c?.derived.wildShape;
    if (!c || !w) return;
    const ok = [...new Set(forms)].map((f) => beastByName(f)).filter((b): b is NonNullable<typeof b> => !!b && beastAllowed(b, w));
    if (ok.length > w.known) return casts.onNotice?.(characterId, `Tu ne connais que ${w.known} formes à ton niveau (MdJ 2024 p. 81).`);
    db.setWildForms(characterId, ok.map((b) => b.name));
    characterChanged(characterId);
  }

  /**
   * Forme sauvage (MdJ 2024 p. 80-81) : par une action Bonus, le Druide prend une forme connue (une utilisation
   * dépensée, PV temporaires = niveau de Druide, le triple au Cercle de la Lune p. 86), ou la quitte (form = null).
   * Reprendre une Forme sauvage remplace la forme en cours. La Concentration n'est pas rompue (p. 81).
   */
  function wildShape(characterId: string, form: string | null) {
    const c = db.getCharacter(characterId);
    const w = c?.derived.wildShape;
    const druid = c?.classes.find((k) => k.name === 'Druide');
    if (!c || !w || !druid) return;
    const tokens = store.scene.tokens.filter((t) => t.characterId === characterId);
    const round = store.scene.combat?.round ?? 0;
    if (form === null) {
      if (!c.wildShape) return;
      store.setCharacterWildShape(characterId, null);
      broadcastState();
      characterChanged(characterId);
      casts.onNotice?.(characterId, 'Tu reprends ta forme normale (action Bonus).');
      if (tokens[0]) pushAlert({ kind: 'aptitude', tokenId: tokens[0].id, name: tokens[0].name, round, text: '🐾 Reprend sa forme normale (action Bonus).' });
      return;
    }
    const beast = beastByName(form);
    if (!beast || !c.wildForms.includes(beast.name) || !beastAllowed(beast, w)) {
      return casts.onNotice?.(characterId, "Cette forme n'est pas une de tes formes connues : choisis-la d'abord.");
    }
    // Neutralisé (ou un état qui l'impose), ou à 0 PV (Inconscient) : pas d'action Bonus possible (MdJ 2024 p. 28, 370)
    const blocked = tokens.map((t) => wildShapeEndingState(t.conditions ?? []) ?? ((t.hpCurrent ?? 1) <= 0 ? 'inconscient (0 PV)' : null)).find(Boolean);
    if (blocked) return casts.onNotice?.(characterId, `Tu ne peux pas te transformer : état « ${blocked} ».`);
    const key = `${druid.classId}/forme_sauvage`;
    if (!db.useCharacterResource(characterId, key, 1)) {
      return casts.onNotice?.(characterId, "Plus d'utilisation de Forme sauvage : il faut un Repos (court : 1 ; long : toutes).");
    }
    casts.cancel(characterId); // pas de sorts sous cette forme : un sort en cours de lancement s'arrête
    store.setCharacterWildShape(characterId, { form: beast.name });
    // PV temporaires : ils ne se cumulent pas (MdJ 2024 p. 29). Interprétation : l'appli garde les plus élevés.
    const after = db.getCharacter(characterId)!;
    const temp = Math.max(after.hpTemp, w.tempHp);
    if (tokens[0]) store.apply({ type: 'token/update', id: tokens[0].id, patch: { hpTemp: temp } });
    else db.setCharacterHp(characterId, { hpCurrent: after.hpCurrent, hpMax: after.hpMax, hpTemp: temp });
    broadcastState();
    characterChanged(characterId);
    const size = { tiny: 'TP', small: 'P', medium: 'M', large: 'G', huge: 'TG', gargantuan: 'Gig' }[beast.size];
    const final = db.getCharacter(characterId)!;
    casts.onNotice?.(characterId, `🐾 Tu prends la forme : ${beast.name}. CA ${final.ac}, Vitesse ${String(final.speedM).replace('.', ',')} m, ${temp} PV temporaires. Pendant ${w.hours} h au plus.`);
    for (const t of tokens) {
      casts.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#7cb342', tokenId: t.id, label: `🐾 ${beast.name}` }, 'visual');
      pushAlert({
        kind: 'aptitude', tokenId: t.id, name: t.name, round,
        text: `🐾 Forme sauvage : ${beast.name} (taille ${size}, CA ${final.ac}, ${temp} PV temporaires)${beast.size === 'large' || beast.size === 'huge' ? ' : agrandis le pion si besoin' : ''}.`,
      });
    }
  }

  /**
   * Le joueur enfile ou retire une armure ou un bouclier de son équipement. Une seule armure et un seul bouclier à la fois
   * (MdJ 2024 p. 219) : en enfiler un retire l'autre. Le temps nécessaire est rappelé, et le MJ est prévenu pendant un combat.
   */
  function equipArmor(characterId: string, rowId: string, on: boolean) {
    const c = db.getCharacter(characterId);
    const item = c?.items.find((i) => i.id === rowId);
    const a = item ? armorOfItem(item.name) : null;
    if (!c || !item || !a || item.equipped === on) return;
    const shield = a.armor.category === 'bouclier';
    if (on) {
      for (const o of c.items) {
        const oa = o.equipped && o.id !== rowId ? armorOfItem(o.name) : null;
        if (oa && (oa.armor.category === 'bouclier') === shield) db.setItemEquipped(characterId, o.id, false);
      }
    }
    db.setItemEquipped(characterId, rowId, on);
    const after = db.getCharacter(characterId);
    characterChanged(characterId);
    // MdJ 2024 p. 219 : temps pour enfiler / retirer
    const time = shield
      ? "l'action Utilisation"
      : ({ legere: '1 minute', intermediaire: on ? '5 minutes' : '1 minute', lourde: on ? '10 minutes' : '5 minutes' } as const)[a.armor.category as 'legere'];
    const verb = on ? (shield ? 'prend' : 'enfile') : shield ? 'pose' : 'retire';
    casts.onNotice?.(characterId, `${on ? '🛡️' : '👕'} « ${item.name} » ${on ? 'équipé' : 'retiré'} : CA ${after?.derived.armor.ac ?? '?'}. Cela prend ${time} (MdJ 2024 p. 219).`);
    const t = store.scene.tokens.find((x) => x.characterId === characterId);
    if (t && store.scene.combat) {
      pushAlert({ kind: 'aptitude', tokenId: t.id, name: t.name, round: store.scene.combat.round, text: `🛡️ ${verb} « ${item.name} » (${time}) : CA ${after?.derived.armor.ac ?? '?'}${after && !after.acAuto ? ' calculée (la fiche garde la CA saisie)' : ''}.` });
    }
  }

  /** Le joueur lance son dé d'Inspiration bardique (son dé physique) : le dé est dépensé, le MJ voit le bonus. */
  function useBardicDie(characterId: string, roll: number) {
    const c = db.getCharacter(characterId);
    const sides = Number(c?.bardicDie?.die.slice(1));
    if (!c?.bardicDie || !Number.isInteger(roll) || roll < 1 || roll > sides) return;
    db.setBardicDie(characterId, null);
    characterChanged(characterId);
    const t = store.scene.tokens.find((x) => x.characterId === characterId);
    if (t) pushAlert({ kind: 'aptitude', tokenId: t.id, name: t.name, round: store.scene.combat?.round ?? 0, text: `🎵 Ajoute +${roll} (${c.bardicDie.die} d'Inspiration bardique de ${c.bardicDie.from}) à son Test d20.` });
    casts.onNotice?.(characterId, `🎵 +${roll} à ton Test d20 : dis-le au MJ.`);
  }

  casts.onRefund = (characterId, key, amount) => {
    if (db.useCharacterResource(characterId, key, -amount)) characterChanged(characterId);
  };

  /** La Rage s'est arrêtée à cause d'un état posé sur le pion (Neutralisé…) : on prévient le joueur et le MJ. */
  store.onWildShapeEnded = (characterId, tokenId, state) => {
    const why = state ? `état « ${state} »` : 'effet 🐾 retiré par le MJ';
    casts.onNotice?.(characterId, `Tu reprends ta forme normale : ${why} (MdJ 2024 p. 80).`);
    pushAlert({ kind: 'aptitude', tokenId, name: tokenName(tokenId), round: store.scene.combat?.round ?? 0, text: `🐾 Forme sauvage terminée : ${why}.` });
  };

  store.onRageEnded = (characterId, tokenId, state) => {
    casts.onNotice?.(characterId, `Ta Rage se termine : état « ${state} » (MdJ 2024 p. 51).`);
    pushAlert({ kind: 'rage', tokenId, name: tokenName(tokenId), round: store.scene.combat?.round ?? 0, text: `Rage terminée : état « ${state} ».` });
  };

  // --- Combat : alertes au MJ (rappels de début / fin de tour, Concentration) ---
  let alerts: CombatAlert[] = [];
  const sendAlerts = (ws: WebSocket, c: Client) => {
    if (c.role === 'gm') send(ws, { type: 'combat-alerts', alerts });
  };
  function setAlerts(next: CombatAlert[]) {
    if (next.length === 0 && alerts.length === 0) return;
    alerts = next.slice(-30);
    for (const [ws, c] of clients) sendAlerts(ws, c);
  }
  const pushAlert = (a: Omit<CombatAlert, 'id'>) => setAlerts([...alerts, { ...a, id: crypto.randomUUID() }]);
  const tokenName = (id: string) => store.scene.tokens.find((t) => t.id === id)?.name ?? '?';

  // Accroche « début / fin du tour de X » : les rappels écrits par le MJ. Les futurs effets de sorts
  // (ex. Boule de feu à retardement, MdJ 2024 p. 250) s'abonneront ici de la même façon.
  const remind = (when: 'debut' | 'fin') => ({ combatant, combat }: CombatEventMap['turnStart']) => {
    for (const r of combatant.reminders ?? []) {
      if (r.when === when) pushAlert({ kind: when, tokenId: combatant.tokenId, name: tokenName(combatant.tokenId), round: combat.round, text: r.text });
    }
  };
  store.combatEvents.on('turnStart', remind('debut'));
  // Rage (MdJ 2024 p. 51) : au début de son tour, le Barbare doit la prolonger, sinon elle finit à la fin de ce tour.
  // Rage persistante (niveau 15, p. 53) : 10 minutes sans la prolonger.
  store.combatEvents.on('turnStart', ({ combatant, combat }) => {
    const t = store.scene.tokens.find((x) => x.id === combatant.tokenId);
    const c = t?.characterId ? db.getCharacter(t.characterId) : null;
    if (!c?.rageActive || (c.classes.find((k) => k.name === 'Barbare')?.level ?? 0) >= 15) return;
    const text = "Pour la garder, ce tour : un jet d'attaque contre un ennemi, imposer un jet de sauvegarde à un ennemi, ou une action Bonus. Sinon elle se termine à la fin du tour (10 minutes au plus).";
    pushAlert({ kind: 'rage', tokenId: combatant.tokenId, name: tokenName(combatant.tokenId), round: combat.round, text });
    casts.onNotice?.(c.id, `😡 Ta Rage : ${text}`);
  });
  store.combatEvents.on('turnEnd', remind('fin'));

  // Concentration : un combattant qui se concentre perd des PV → rappel du jet de sauvegarde (MdJ 2024 p. 364).
  store.onDamage = (tokenId, amount) => {
    rageAtZero(tokenId);
    wildShapeAtZero(tokenId);
    const combat = store.scene.combat;
    const c = combat?.combatants.find((x) => x.tokenId === tokenId);
    if (!combat || !c?.concentration) return;
    pushAlert({
      kind: 'concentration',
      tokenId,
      name: tokenName(tokenId),
      round: combat.round,
      text: `${amount} dégât(s) : jet de sauvegarde de Constitution DD ${concentrationDc(amount)} pour garder « ${c.concentration} »`,
    });
  };

  /**
   * Barbare en Rage tombé à 0 PV : il perd connaissance (état Inconscient, MdJ 2024 p. 28), ce qui met fin à la Rage
   * (p. 51, et p. 53 pour la Rage persistante). Rage implacable (niveau 11, p. 53) : il peut d'abord tenter un JS de
   * Constitution DD 10 (+5 à chaque réutilisation, retombe à 10 après un Repos court ou long) ; réussi, ses PV
   * passent au double de son niveau de Barbare. Le MJ tranche : l'appli ne fait que le rappeler.
   */
  /** Druide sous Forme sauvage tombé à 0 PV : il perd connaissance (Inconscient → Neutralisé), la forme prend fin (p. 80). */
  function wildShapeAtZero(tokenId: string) {
    const t = store.scene.tokens.find((x) => x.id === tokenId);
    if (!t?.characterId || (t.hpCurrent ?? 1) > 0) return;
    const c = db.getCharacter(t.characterId);
    if (!c?.wildShape) return;
    store.setCharacterWildShape(c.id, null);
    broadcastState();
    characterChanged(c.id);
    pushAlert({ kind: 'aptitude', tokenId, name: tokenName(tokenId), round: store.scene.combat?.round ?? 0, text: `🐾 Forme sauvage terminée : 0 PV, état Inconscient (MdJ 2024 p. 28 et 80).` });
    casts.onNotice?.(c.id, 'Tu tombes à 0 PV : tu perds connaissance et reprends ta forme normale.');
  }

  function rageAtZero(tokenId: string) {
    const t = store.scene.tokens.find((x) => x.id === tokenId);
    if (!t?.characterId || (t.hpCurrent ?? 1) > 0) return;
    const c = db.getCharacter(t.characterId);
    const level = c?.classes.find((k) => k.name === 'Barbare')?.level ?? 0;
    if (!c?.rageActive) return;
    const round = store.scene.combat?.round ?? 0;
    if (level >= 11) {
      pushAlert({
        kind: 'rage', tokenId, name: tokenName(tokenId), round,
        text: `0 PV en Rage → Rage implacable : JS de Constitution DD 10 (+5 par réutilisation depuis le dernier repos). Réussi : ${2 * level} PV. Raté : Inconscient, retire l'effet 😡.`,
      });
      casts.onNotice?.(c.id, `0 PV ! Rage implacable : JS de Constitution DD 10 (+5 par réutilisation depuis ton dernier repos). Réussi : tu remontes à ${2 * level} PV.`);
      return;
    }
    store.setCharacterRage(c.id, false);
    broadcastState();
    characterChanged(c.id);
    pushAlert({ kind: 'rage', tokenId, name: tokenName(tokenId), round, text: 'Rage terminée : 0 PV, état Inconscient (MdJ 2024 p. 28 et 51).' });
    casts.onNotice?.(c.id, 'Tu tombes à 0 PV : tu perds connaissance et ta Rage se termine.');
  }

  /**
   * Téléphone : où en est le combat pour son personnage. « Encore N tours » ne compte que les combattants
   * que la télé montre : un monstre caché ne se trahit pas par un tour de plus.
   */
  function phoneTurn(characterId: string): PhoneTurn | null {
    const scene = store.scene;
    const combat = scene.combat;
    if (!combat) return null;
    const tokenOf = (id: string) => scene.tokens.find((t) => t.id === id);
    const mine = combat.combatants.find((c) => tokenOf(c.tokenId)?.characterId === characterId);
    if (!mine) return null;
    const myTurn = combat.phase === 'combat' && tokenOf(combat.currentId ?? '')?.characterId === characterId;
    let turnsUntil: number | null = null;
    if (combat.phase === 'combat' && !myTurn) {
      const visible = new Set(toPlayerView(scene).tokens.map((t) => t.id));
      const list = combat.combatants;
      const start = list.findIndex((c) => c.tokenId === combat.currentId);
      let n = 0;
      for (let step = 1; step <= list.length; step++) {
        const c = list[(start + step + list.length) % list.length];
        if (c.tokenId === mine.tokenId) {
          turnsUntil = n;
          break;
        }
        const t = tokenOf(c.tokenId);
        if (t && !isDead(t) && visible.has(c.tokenId)) n++;
      }
    }
    return {
      phase: combat.phase,
      round: combat.round,
      needsInitiative: mine.initiative == null,
      surprised: mine.surprised,
      bonus: mine.bonus,
      initiative: mine.initiative,
      myTurn,
      turnsUntil,
    };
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

      if (msg.type === 'hello' && msg.role === 'sheet') {
        // Téléphone d'un joueur : le code du QR donne accès à UNE fiche, rien d'autre.
        const character = typeof msg.code === 'string' ? db.getCharacterByCode(msg.code) : null;
        send(ws, { type: 'version', build: buildId });
        if (!character) {
          send(ws, { type: 'error', message: "Ce lien n'est plus valide. Demande au MJ d'afficher ton QR code." });
          return;
        }
        const c: Client = { role: 'sheet', characterId: character.id };
        clients.set(ws, c);
        send(ws, { type: 'character', character: forPhone(character) });
        sendState(ws, c); // son tour de combat
        sendCasts(ws, c); // un sort était peut-être en cours (téléphone rechargé)
      } else if (msg.type === 'hello') {
        const role = msg.role === 'gm' && local ? 'gm' : 'player';
        if (msg.role === 'gm' && !local) {
          send(ws, { type: 'error', message: "L'écran MJ ne s'ouvre que sur le PC du MJ." });
        }
        const c: Client = { role, screen: msg.screen };
        clients.set(ws, c);
        sendState(ws, c);
        if (role === 'gm') send(ws, { type: 'templates', templates: db.listTemplates() });
        if (ruler.ruler) sendRuler(ws, c);
        if (qr) sendQr(ws, c);
        if (role === 'gm') send(ws, { type: 'gm-settings', settings: db.getGmSettings() });
        sendAlerts(ws, c);
        sendCasts(ws, c);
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
        // Effet posé à un endroit (explosion) : visible à la télé seulement si l'endroit est révélé.
        const target = store.scene.tokens.find((t) => t.id === msg.fx.tokenId);
        const at = msg.fx.at;
        const visible = at
          ? Number.isFinite(at.x) && Number.isFinite(at.y) && pointVisibleThroughFog(store.scene, at.x, at.y)
          : !!target && toPlayerView(store.scene).tokens.some((t) => t.id === target.id);
        for (const [other, c] of clients) {
          if (other === ws) continue;
          if (c.role === 'gm' || (c.role === 'player' && msg.shared && visible)) send(other, { type: 'fx', fx: msg.fx });
        }
      } else if (msg.type === 'alert/dismiss' && client?.role === 'gm') {
        setAlerts(msg.id == null ? [] : alerts.filter((a) => a.id !== msg.id));
      } else if (msg.type === 'initiative/roll' && client?.role === 'sheet' && client.characterId) {
        // Téléphone : seulement SON personnage, et seulement si son jet est attendu.
        if (store.phoneInitiative(client.characterId, Number(msg.d20))) broadcastState();
      } else if (msg.type === 'qr' && client?.role === 'gm') {
        setQr(typeof msg.characterId === 'string' ? msg.characterId : null);
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'resource/use') {
        // Téléphone : seulement une ressource de SON personnage ; le serveur borne entre 0 et le maximum.
        if (typeof msg.key === 'string' && db.useCharacterResource(client.characterId, msg.key, Number(msg.amount))) {
          characterChanged(client.characterId);
        }
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/touch-targets') {
        send(ws, { type: 'touch-targets', targets: touchTargets(client.characterId) });
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/sorcery') {
        sorcery(client.characterId, String(msg.op), Number(msg.level), msg.kind === 'pacte' ? 'pacte' : 'normal', typeof msg.name === 'string' ? msg.name : '');
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/wild-shape') {
        wildShape(client.characterId, typeof msg.form === 'string' ? msg.form : null);
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/wild-forms') {
        if (Array.isArray(msg.forms)) wildForms(client.characterId, msg.forms.map(String));
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'item/charge') {
        // Téléphone : charges d'un objet de SON inventaire, identifié ; bornées entre 0 et le maximum.
        if (typeof msg.itemId === 'string' && db.useItemCharge(client.characterId, msg.itemId, Number(msg.amount))) {
          characterChanged(client.characterId);
        }
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'item/equip') {
        if (typeof msg.itemId === 'string') equipArmor(client.characterId, msg.itemId, msg.equipped === true);
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/lay-on-hands') {
        if (typeof msg.tokenId === 'string' && Array.isArray(msg.cure)) layOnHands(client.characterId, msg.tokenId, Number(msg.hp), msg.cure.map(String));
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/bardic-use') {
        useBardicDie(client.characterId, Number(msg.roll));
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/class') {
        if (typeof msg.actionId === 'string') classAction(client.characterId, msg.actionId, Array.isArray(msg.rolls) ? msg.rolls.map(Number) : []);
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/rage') {
        rage(client.characterId, msg.on === true);
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/trickery') {
        trickery(client.characterId);
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'ability/second-wind') {
        secondWind(client.characterId, Number(msg.d10));
      } else if (client?.role === 'sheet' && client.characterId && msg.type === 'race/start') {
        // Téléphone : trait d'espèce à zone de SON personnage (Souffle) ; la forme doit être une de celles du trait.
        const character = db.getCharacter(client.characterId);
        if (character && typeof msg.traitId === 'string' && typeof msg.shape === 'string') {
          casts.startRaceAction(character, msg.traitId, msg.shape as AreaShape);
        }
      } else if (client?.role === 'sheet' && client.characterId && (msg.type.startsWith('cast/') || msg.type === 'attack/start')) {
        // Téléphone : seulement SON personnage, et le serveur vérifie chaque valeur.
        const id = client.characterId;
        if (msg.type === 'cast/start') {
          const character = db.getCharacter(id);
          // MdJ 2024 p. 51 : pendant la Rage, on ne peut pas lancer de sorts.
          if (character?.rageActive) casts.onNotice?.(id, "Tu es en Rage : tu ne peux pas lancer de sorts (MdJ 2024 p. 51). Mets fin à ta Rage d'abord.");
          // MdJ 2024 p. 80 : pas de sorts sous Forme sauvage, sauf Incantation animale (niveau 18, p. 81) et les sorts du
          // Cercle de la Lune (p. 86)
          else if (character?.wildShape && !canCastWild(character, msg.spellId)) {
            casts.onNotice?.(id, `Sous forme de ${character.wildShape.form}, tu ne peux pas lancer de sorts (MdJ 2024 p. 80).`);
          }
          // MdJ 2024 p. 219 : en armure sans formation, on ne peut pas lancer de sorts
          else if (character?.derived.armor.untrained) {
            casts.onNotice?.(id, `Tu portes « ${character.derived.armor.untrained} » sans y être formé : tu ne peux pas lancer de sorts (MdJ 2024 p. 219).`);
          }
          else if (character && typeof msg.spellId === 'string') casts.start(character, msg.spellId);
        } else if (msg.type === 'attack/start') {
          const character = db.getCharacter(id);
          if (character && typeof msg.attackId === 'string') casts.startAttack(character, msg.attackId);
        } else if (msg.type === 'cast/target' && typeof msg.letter === 'string') casts.target(id, msg.letter);
        else if (msg.type === 'cast/slot') casts.slot(id, Number(msg.level));
        else if (msg.type === 'cast/attack') casts.attack(id, Number(msg.d20), Number(msg.bonus) || 0);
        else if (msg.type === 'cast/damage') casts.damage(id, Number(msg.total));
        else if (msg.type === 'cast/cancel') casts.cancel(id);
      } else if (client?.role === 'gm' && msg.type.startsWith('cast/')) {
        if (msg.type === 'cast/resolve') casts.resolve(String(msg.castId), msg.hit === true);
        else if (msg.type === 'cast/save') casts.resolveSave(String(msg.castId), String(msg.tokenId), msg.success === true);
        else if (msg.type === 'cast/save-remove') casts.removeSaveTarget(String(msg.castId), String(msg.tokenId));
        else if (msg.type === 'cast/save-roll') casts.rollSave(String(msg.castId));
        else if (msg.type === 'cast/undo') casts.undo(String(msg.castId));
        else if (msg.type === 'cast/dismiss') casts.dismiss(String(msg.castId));
        else if (msg.type === 'cast/cancel' && msg.castId) casts.cancel(null, String(msg.castId));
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
