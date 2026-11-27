import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, Asset, AssetKind, ClientMessage, GmInfo, Scene, ScreenSize, ServerMessage } from '../shared/types';

/**
 * Connexion temps réel au serveur.
 * - reçoit la scène (filtrée pour les joueurs)
 * - envoie les actions du MJ
 * - se reconnecte tout seul si le Wi-Fi coupe
 */
export function useSync(role: 'gm' | 'player', screenSize?: ScreenSize) {
  const [scene, setScene] = useState<Scene | null>(null);
  const [info, setInfo] = useState<GmInfo | null>(null);
  const [connected, setConnected] = useState(false);
  const [error, setError] = useState<string | null>(null);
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
    }
  }, []);

  return { scene, info, connected, error, dispatch };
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
