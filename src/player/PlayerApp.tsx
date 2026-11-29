import { useEffect, useState } from 'react';
import { Board } from '../board/Board';
import { useSync, useWindowSize } from '../net/useSync';

/** Écran joueurs (la télé) : plein écran, aucune interface, cadrage piloté par le MJ. */
export function PlayerApp() {
  const size = useWindowSize();
  const { scene, connected, ruler } = useSync('player', size);
  const [hint, setHint] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(t);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.();
    else document.documentElement.requestFullscreen?.().catch(() => {});
    setHint(false);
  };

  if (!scene) {
    return <div className="player-message">Connexion à l'écran du MJ…</div>;
  }

  const { cx, cy, zoom } = scene.view;
  const transform = { scale: zoom, x: size.w / 2 - cx * zoom, y: size.h / 2 - cy * zoom };

  return (
    <div className="player-root" onDoubleClick={toggleFullscreen} onClick={() => setHint(false)}>
      <Board scene={scene} width={size.w} height={size.h} transform={transform} ruler={ruler} />
      {!connected && <div className="player-banner">Connexion perdue… reconnexion en cours</div>}
      {hint && (
        <button className="player-hint" onClick={toggleFullscreen}>
          Plein écran (ou double-clic)
        </button>
      )}
    </div>
  );
}
