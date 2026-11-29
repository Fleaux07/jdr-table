import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, Asset, AssetKind, ClientMessage, GmInfo, Scene, SceneSummary, ScreenSize, Ruler, ServerMessage, Sound, Spell, TokenTemplate, FxEvent } from '../shared/types';
import { FX_DURATION, type ActiveFx } from '../board/FxLayer';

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
    setTimeout(() => setEffects((list) => list.filter((e) => e.id !== fx.id)), FX_DURATION + 100);
  }, []);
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

  return { scene, info, templates, ruler, effects, connected, error, dispatch, saveState, saveNow, sendRuler, castFx };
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
    const img = new Image();
    img.src = asset.url;
    await img.decode();
    return { ...asset, width: img.naturalWidth, height: img.naturalHeight };
  }
  return asset;
}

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

export const spellsApi = {
  get: (id: string) => api<Spell>(`/api/spells/${encodeURIComponent(id)}`),
  setFx: (id: string, fx: { fx: Spell['fx']; fxColor: string; soundId: string | null }) =>
    api<Spell>(`/api/spells/${encodeURIComponent(id)}/fx`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(fx),
    }),
};
