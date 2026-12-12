import { useCallback, useEffect, useRef, useState } from 'react';
import type { Ability, Action, Creature, Asset, BackgroundInfo, AssetKind, CastVisual, Character, ClassInfo, FeatInfo, RaceInfo, CombatAlert, PhoneTurn, CharacterSummary, ClientMessage, GmCast, GmSettings, PhoneCast, QrInfo, SpellInput, SpellSummary, SpellUsage, GmInfo, Scene, SceneSummary, ScreenSize, Ruler, ServerMessage, Sound, Spell, TokenTemplate, TouchTarget, FxEvent } from '../shared/types';
import { FX_DURATION, preloadSprite, type ActiveFx } from '../board/FxLayer';
import { EXPLOSION_SPRITE } from '../shared/types';
import type { CatalogItem, ItemInput } from '../shared/items';
import type { CreatureInput } from '../shared/creatures';

// L'explosion est chargée dès l'ouverture de l'écran : la première ne doit pas partir à vide.
if (typeof window !== 'undefined') preloadSprite(EXPLOSION_SPRITE.url);

/**
 * L'appli a été mise à jour pendant que cet écran restait ouvert (ex. la télé) :
 * on recharge la page pour prendre le nouveau code. Une seule tentative par version.
 */
function reloadIfOutdated(serverBuild: string | null) {
  if (!serverBuild || serverBuild === __BUILD_ID__) return;
  try {
    if (sessionStorage.getItem('jdr-reloaded-for') === serverBuild) return;
    sessionStorage.setItem('jdr-reloaded-for', serverBuild);
  } catch {}
  location.reload();
}

/**
 * Connexion temps réel au serveur.
 * - reçoit la scène (filtrée pour les joueurs)
 * - envoie les actions du MJ
 * - se reconnecte tout seul si le Wi-Fi coupe
 */
export function useSync(role: 'gm' | 'player', screenSize?: ScreenSize) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [info, setInfo] = useState<GmInfo | null>(null);
  const [templates, setTemplates] = useState<TokenTemplate[]>([]);
  const [ruler, setRuler] = useState<Ruler | null>(null); // règle reçue du MJ
  const [effects, setEffects] = useState<ActiveFx[]>([]); // effets en cours d'affichage
  /** Affiche un effet, puis le retire une fois l'animation terminée. */
  const showFx = useCallback((fx: FxEvent) => {
    const active: ActiveFx = { ...fx, startedAt: performance.now() };
    setEffects((list) => [...list.filter((e) => e.id !== fx.id), active]);
    // Une animation image par image peut durer plus longtemps que les effets dessinés.
    const sheet = fx.kind === 'explosion' ? EXPLOSION_SPRITE : fx.sprite;
    const duration = sheet ? Math.max(FX_DURATION, (sheet.frames / sheet.fps) * 1000 + 300) : FX_DURATION;
    setTimeout(() => setEffects((list) => list.filter((e) => e.id !== fx.id)), duration + 100);
  }, []);
  const [casts, setCasts] = useState<GmCast[]>([]); // MJ : sorts lancés par les joueurs
  const [castVisuals, setCastVisuals] = useState<CastVisual[]>([]); // cercle de portée, lettres, visée
  const [gmSettings, setGmSettings] = useState<GmSettings | null>(null);
  const [combatAlerts, setCombatAlerts] = useState<CombatAlert[]>([]); // MJ : rappels de tour, Concentration
  const [qr, setQr] = useState<QrInfo | null>(null); // QR code d'une fiche affiché sur la télé
  // MJ : une fiche de personnage a changé (n augmente à chaque fois, pour recharger).
  const [characterEvent, setCharacterEvent] = useState<{ id: string; n: number } | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Enregistrement : « pending » dès qu'on modifie, « saved » quand le serveur a écrit dans la base.
  const [saveState, setSaveState] = useState<{ pending: boolean; at: string | null }>({ pending: false, at: null });
  const wsRef = useRef<WebSocket | null>(null);
  const screenRef = useRef(screenSize);
  screenRef.current = screenSize;

  useEffect(() => {
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;
    let delay = 500;

    const connect = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const ws = new WebSocket(`${proto}://${location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        delay = 500;
        setConnected(true);
        const hello: ClientMessage = { type: 'hello', role, screen: screenRef.current };
        ws.send(JSON.stringify(hello));
      };
      ws.onmessage = (e) => {
        const msg = JSON.parse(e.data) as ServerMessage;
        if (msg.type === 'state') setScene(msg.scene);
        else if (msg.type === 'info') setInfo(msg.info);
        else if (msg.type === 'templates') setTemplates(msg.templates);
        else if (msg.type === 'ruler') setRuler(msg.ruler);
        else if (msg.type === 'fx') showFx(msg.fx);
        else if (msg.type === 'version') reloadIfOutdated(msg.build);
        else if (msg.type === 'qr') setQr(msg.qr);
        else if (msg.type === 'casts') setCasts(msg.casts);
        else if (msg.type === 'cast-visuals') setCastVisuals(msg.visuals);
        else if (msg.type === 'gm-settings') setGmSettings(msg.settings);
        else if (msg.type === 'combat-alerts') setCombatAlerts(msg.alerts);
        else if (msg.type === 'character-changed') setCharacterEvent((ev) => ({ id: msg.id, n: (ev?.n ?? 0) + 1 }));
        else if (msg.type === 'saved') setSaveState({ pending: false, at: msg.at });
        else if (msg.type === 'error') setError(msg.message);
      };
      ws.onclose = () => {
        setConnected(false);
        if (stopped) return;
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 5000);
      };
    };

    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      wsRef.current?.close();
    };
  }, [role]);

  // Prévenir le serveur quand la taille de l'écran change (pour le cadre TV côté MJ).
  useEffect(() => {
    const ws = wsRef.current;
    if (screenSize && ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'screen', screen: screenSize } satisfies ClientMessage));
    }
  }, [screenSize?.w, screenSize?.h]);

  const dispatch = useCallback((action: Action) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'action', action } satisfies ClientMessage));
      setSaveState((s) => (s.pending ? s : { ...s, pending: true }));
    }
  }, []);

  /** Demande au serveur d'enregistrer tout de suite (bouton 💾 / Ctrl+S). */
  const saveNow = useCallback(() => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'save' } satisfies ClientMessage));
  }, []);

  // Envoi de la règle : au plus ~30 fois par seconde, la dernière position est toujours envoyée.
  const rulerOut = useRef<{ last: number; timer: ReturnType<typeof setTimeout> | null; pending: ClientMessage | null }>({
    last: 0,
    timer: null,
    pending: null,
  });
  const sendRuler = useCallback((r: Ruler | null, shared: boolean) => {
    const out = rulerOut.current;
    out.pending = { type: 'ruler', ruler: r, shared };
    const flush = () => {
      out.timer = null;
      out.last = performance.now();
      const ws = wsRef.current;
      if (out.pending && ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(out.pending));
      out.pending = null;
    };
    const wait = 33 - (performance.now() - out.last);
    if (r === null || wait <= 0) {
      if (out.timer) clearTimeout(out.timer);
      flush();
    } else if (!out.timer) out.timer = setTimeout(flush, wait);
  }, []);

  /** MJ : lance un effet (affiché ici tout de suite, et envoyé aux autres écrans). */
  const castFx = useCallback(
    (fx: FxEvent, shared: boolean) => {
      showFx(fx);
      const ws = wsRef.current;
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'fx', fx, shared } satisfies ClientMessage));
    },
    [showFx],
  );

  /** MJ : affiche le QR code d'un personnage sur la télé (null = le retirer). */
  const showQr = useCallback((characterId: string | null) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'qr', characterId } satisfies ClientMessage));
  }, []);

  /** Envoie un message au serveur (ex. MJ : valider une attaque). */
  const send = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify(msg));
  }, []);

  return {
    scene, info, templates, ruler, effects, qr, characterEvent, casts, castVisuals, gmSettings, setGmSettings,
    combatAlerts, connected, error, dispatch, saveState, saveNow, sendRuler, castFx, showQr, send,
  };
}

/** Taille de la fenêtre, mise à jour au redimensionnement. */
export function useWindowSize(): ScreenSize {
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useEffect(() => {
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return size;
}

/** Envoie une image au serveur (elle est enregistrée dans la bibliothèque). */
/** Carte animée (vidéo) plutôt qu'image fixe. */
export const isVideoUrl = (url: string | null | undefined) => !!url && /\.(mp4|webm)(\?|$)/i.test(url);

export async function uploadImage(file: File, kind: AssetKind): Promise<Asset> {
  const res = await fetch(`/api/upload?kind=${kind}`, {
    method: 'POST',
    headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) },
    body: file,
  });
  if (!res.ok) throw new Error(await res.text());
  const asset = (await res.json()) as Asset;
  if (!asset.width || !asset.height) {
    // Format dont le serveur n'a pas su lire la taille : on la mesure dans le navigateur.
    if (isVideoUrl(asset.url)) {
      const v = document.createElement('video');
      v.preload = 'metadata';
      v.muted = true;
      await new Promise<void>((ok, ko) => {
        v.onloadedmetadata = () => ok();
        v.onerror = () => ko(new Error('Vidéo illisible (codec non pris en charge ?)'));
        v.src = asset.url;
      });
      return { ...asset, width: v.videoWidth, height: v.videoHeight };
    }
    const img = new Image();
    img.src = asset.url;
    await img.decode();
    return { ...asset, width: img.naturalWidth, height: img.naturalHeight };
  }
  return asset;
}

/** Ce que contient un fichier de campagne (.jdr) avant import. */
export interface CampaignInfo {
  exportedAt: string;
  dbVersion: number;
  files: number;
  characters: number;
  creatures: number;
  spells: number;
  scenes: number;
}

/** Campagne entière (base + images + sons) en un fichier .jdr. */
export const campaignApi = {
  exportUrl: '/api/campaign/export',
  inspect: async (file: File) => {
    const res = await fetch('/api/campaign/import', { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
    if (!res.ok) throw new Error(await res.text());
    return (await res.json()) as CampaignInfo;
  },
  /** Met le fichier en attente : l'appli redémarre et l'applique. */
  confirm: async () => {
    const res = await fetch('/api/campaign/import/confirm', { method: 'POST' });
    if (!res.ok) throw new Error(await res.text());
  },
};

/** Ouvre le dossier des données (base + images) dans l'Explorateur Windows. */
export function openDataFolder() {
  return fetch('/api/open-data-folder', { method: 'POST' });
}

// ---------------------------------------------------------------- cartes enregistrées

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as T;
}

export const scenesApi = {
  list: () => api<SceneSummary[]>('/api/scenes'),
  create: (name: string) =>
    api<{ id: string }>('/api/scenes', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
  load: (id: string) => api<{ ok: true }>(`/api/scenes/${encodeURIComponent(id)}/load`, { method: 'POST' }),
  remove: (id: string) => api<{ ok: true }>(`/api/scenes/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

// ---------------------------------------------------------------- bibliothèque « Mes pions »

export const templatesApi = {
  update: (id: string, patch: Partial<Pick<TokenTemplate, 'name' | 'color' | 'size' | 'imageUrl'>>) =>
    api<TokenTemplate>(`/api/templates/${encodeURIComponent(id)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),
  remove: (id: string) => api<{ ok: true }>(`/api/templates/${encodeURIComponent(id)}`, { method: 'DELETE' }),
};

// ---------------------------------------------------------------- sons et effets des sorts

export const soundsApi = {
  list: () => api<Sound[]>('/api/sounds'),
  upload: (file: File) =>
    api<Sound>('/api/sounds', {
      method: 'POST',
      headers: { 'Content-Type': file.type || 'audio/mpeg', 'X-File-Name': encodeURIComponent(file.name) },
      body: file,
    }),
};

const postJson = (body: unknown): RequestInit => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

/** Défenses d'un pion (attaque d'un monstre) : voir /api/tokens/:id/defense. */
export interface TokenDefense {
  ac: number | null;
  resistances: string;
  vulnerabilities: string;
  immunities: string;
  saves: Record<Ability, number> | null;
  isCharacter: boolean;
  deathFailures: number | null;
  conditional: string; // Résistances sous condition : rappelées, non comptées
}
export interface MonsterHitUndo {
  tokenId: string;
  hpCurrent: number | null;
  hpTemp: number;
  deathFailures: number | null;
}

/** Compendium des monstres (bestiaire) et coups des monstres. */
export const creaturesApi = {
  list: () => api<(Creature & { uses: number })[]>('/api/creatures'),
  save: (id: string | null, c: CreatureInput) =>
    api<Creature>(id ? `/api/creatures/${encodeURIComponent(id)}` : '/api/creatures', {
      ...postJson(c),
      method: id ? 'PUT' : 'POST',
    }),
  remove: (id: string) => api<{ ok: true }>(`/api/creatures/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  importMany: (creatures: CreatureInput[], mode: 'remplir' | 'remplacer') =>
    api<{ created: number; updated: number; unchanged: number }>('/api/creatures/import', postJson({ creatures, mode })),
  template: (id: string) => api<TokenTemplate>(`/api/creatures/${encodeURIComponent(id)}/template`, { method: 'POST' }),
  defense: (tokenId: string) => api<TokenDefense>(`/api/tokens/${encodeURIComponent(tokenId)}/defense`),
  hit: (tokenId: string, damage: number, crit: boolean) =>
    api<{ undo: MonsterHitUndo; hpBefore: number; hpAfter: number; tempAbsorbed: number; notes: string[] }>(
      '/api/monster-hit',
      postJson({ tokenId, damage, crit }),
    ),
  undoHit: (undo: MonsterHitUndo) => api<{ ok: true }>('/api/monster-hit/undo', postJson(undo)),
};

export const itemsApi = {
  list: () => api<CatalogItem[]>('/api/items'),
  save: (id: string | null, it: ItemInput) =>
    api<CatalogItem>(id ? `/api/items/${encodeURIComponent(id)}` : '/api/items', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(it),
    }),
  remove: (id: string) => api<{ ok: true }>(`/api/items/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  importMany: (items: ItemInput[], mode: 'remplir' | 'remplacer') =>
    api<{ created: number; updated: number; unchanged: number }>('/api/items/import', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items, mode }),
    }),
};

export const spellsApi = {
  list: () => api<SpellSummary[]>('/api/spells'),
  create: (name: string, level: number) =>
    api<Spell>('/api/spells', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, level }),
    }),
  get: (id: string) => api<Spell>(`/api/spells/${encodeURIComponent(id)}`),
  /** Éditeur : création (id null) ou modification complète. */
  save: (id: string | null, sp: SpellInput) =>
    api<Spell>(id ? `/api/spells/${encodeURIComponent(id)}` : '/api/spells', {
      method: id ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(sp),
    }),
  usage: (id: string) => api<SpellUsage>(`/api/spells/${encodeURIComponent(id)}/usage`),
  remove: (id: string) => api<{ ok: true }>(`/api/spells/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  setFx: (id: string, fx: { fx: Spell['fx']; fxColor: string; soundId: string | null; soundImpactId?: string | null }) =>
    api<Spell>(`/api/spells/${encodeURIComponent(id)}/fx`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fx),
    }),
};

// ---------------------------------------------------------------- personnages joueurs

const charUrl = (id: string) => `/api/characters/${encodeURIComponent(id)}`;

/** Catalogue des classes (et sous-classes) : choix de la fiche. */
export const classesApi = {
  list: () => api<ClassInfo[]>('/api/classes'),
};

/** Catalogue des espèces (variantes, traits par niveau) : choix de la fiche. */
export const racesApi = {
  list: () => api<RaceInfo[]>('/api/races'),
};

/** Catalogue des historiques (MdJ 2024 p. 177-185). */
export const backgroundsApi = {
  list: () => api<BackgroundInfo[]>('/api/backgrounds'),
};

/** Catalogue des dons (MdJ 2024 chapitre 5). */
export const featsApi = {
  list: () => api<FeatInfo[]>('/api/feats'),
};

export const charactersApi = {
  list: () => api<CharacterSummary[]>('/api/characters'),
  get: (id: string) => api<Character>(charUrl(id)),
  create: (name: string) =>
    api<{ id: string }>('/api/characters', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name }),
    }),
  update: (c: Character) =>
    api<Character>(charUrl(c.id), {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(c),
    }),
  remove: (id: string) => api<{ ok: true }>(charUrl(id), { method: 'DELETE' }),
  newCode: (id: string) => api<{ code: string }>(`${charUrl(id)}/new-code`, { method: 'POST' }),
  startingGear: (id: string, sourceKind: 'classe' | 'historique', sourceId: string) =>
    api<Character>(`${charUrl(id)}/starting-gear`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sourceKind, sourceId }),
    }),
  weaponAttacks: (id: string) => api<Character>(`${charUrl(id)}/weapon-attacks`, { method: 'POST' }),
};

/** Téléphone d'un joueur : sa fiche, reçue et mise à jour en direct (lecture seule). */
export function useCharacterSheet(code: string) {
  const [character, setCharacter] = useState<Character | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [cast, setCast] = useState<PhoneCast | null>(null); // sort en cours
  const [notice, setNotice] = useState<string | null>(null); // « ton pion n'est pas sur la carte »…
  const [turn, setTurn] = useState<PhoneTurn | null>(null); // combat : son tour, son jet d'initiative
  const [touchTargets, setTouchTargets] = useState<TouchTarget[] | null>(null); // Imposition des mains
  const wsRef = useRef<WebSocket | null>(null);
  useEffect(() => {
    let stopped = false;
    let retry: ReturnType<typeof setTimeout>;
    let delay = 500;
    let ws: WebSocket | null = null;
    const connect = () => {
      const proto = location.protocol === 'https:' ? 'wss' : 'ws';
      const sock = new WebSocket(`${proto}://${location.host}/ws`);
      ws = sock;
      wsRef.current = sock;
      sock.onopen = () => {
        delay = 500;
        setConnected(true);
        sock.send(JSON.stringify({ type: 'hello', role: 'sheet', code } satisfies ClientMessage));
      };
      sock.onmessage = (e) => {
        const msg = JSON.parse(e.data) as ServerMessage;
        if (msg.type === 'character') {
          setCharacter(msg.character);
          setError(null);
        } else if (msg.type === 'error') {
          setError(msg.message);
          stopped = true; // lien plus valide : inutile de réessayer
        } else if (msg.type === 'cast') setCast(msg.cast);
        else if (msg.type === 'cast-notice') setNotice(msg.message);
        else if (msg.type === 'combat-turn') setTurn(msg.turn);
        else if (msg.type === 'touch-targets') setTouchTargets(msg.targets);
        else if (msg.type === 'version') reloadIfOutdated(msg.build);
      };
      sock.onclose = () => {
        setConnected(false);
        if (stopped) return;
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 5000);
      };
    };
    connect();
    return () => {
      stopped = true;
      clearTimeout(retry);
      ws?.close();
    };
  }, [code]);
  const send = useCallback((msg: ClientMessage) => {
    const sock = wsRef.current;
    if (sock?.readyState === WebSocket.OPEN) sock.send(JSON.stringify(msg));
  }, []);
  const clearNotice = useCallback(() => setNotice(null), []);
  return { character, error, connected, cast, notice, clearNotice, turn, send, touchTargets };
}

/** Réglages du MJ (persistés dans la base). */
/** Manuel des joueurs : ouvrir une page (PDF) sur le PC du MJ ; choisir le dossier des pages. */
export const rulesApi = {
  open: async (page: number) => {
    const res = await fetch('/api/rules/open', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ page }) });
    if (!res.ok) throw new Error(await res.text()); // réponse vide (204) quand la page est ouverte
  },
  pickFolder: () => api<GmSettings>('/api/rules/pick-folder', { method: 'POST' }),
};

export const gmSettingsApi = {
  update: (patch: Partial<GmSettings>) =>
    api<GmSettings>('/api/gm-settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    }),
};
