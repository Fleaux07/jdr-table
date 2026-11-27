import { useCallback, useEffect, useRef, useState } from 'react';
import type { Action, ClientMessage, GmInfo, Scene, ScreenSize, ServerMessage } from '../shared/types';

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

/** Envoie une image au serveur, renvoie son URL et ses dimensions. */
export async function uploadImage(file: File): Promise<{ url: string; width: number; height: number }> {
  const res = await fetch('/api/upload', {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!res.ok) throw new Error(await res.text());
  const { url } = (await res.json()) as { url: string };
  const img = new Image();
  img.src = url;
  await img.decode();
  return { url, width: img.naturalWidth, height: img.naturalHeight };
}
