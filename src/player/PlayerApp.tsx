import { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Board } from '../board/Board';
import { InitiativeBar } from './InitiativeBar';
import { useSync, useWindowSize } from '../net/useSync';
import type { QrInfo } from '../shared/types';

/**
 * QR code d'une fiche, affiché par le MJ. Le lien utilise l'adresse par laquelle la télé joint le PC :
 * c'est forcément une adresse que les téléphones du même Wi-Fi peuvent joindre aussi.
 */
function QrOverlay({ qr }: { qr: QrInfo }) {
  // Télé branchée en HDMI (page ouverte en « localhost ») : on prend l'adresse Wi-Fi du PC.
  const local = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  const base = local && qr.lanBase ? qr.lanBase : location.origin;
  const url = `${base}/perso/${qr.code}`;
  const [img, setImg] = useState<string | null>(null);
  useEffect(() => {
    QRCode.toDataURL(url, { margin: 2, width: 720, errorCorrectionLevel: 'M' }).then(setImg);
  }, [url]);
  return (
    <div className="qr-overlay">
      <div className="qr-card">
        <h2>📱 {qr.name}</h2>
        {img && <img src={img} alt="" />}
        <p>Scanne ce code avec ton téléphone pour ouvrir ta fiche</p>
        <small>Le téléphone doit être sur le même Wi-Fi que l'ordinateur.</small>
      </div>
    </div>
  );
}

/** Écran joueurs (la télé) : plein écran, aucune interface, cadrage piloté par le MJ. */
export function PlayerApp() {
  const size = useWindowSize();
  const { scene, connected, ruler, effects, qr, castVisuals } = useSync('player', size);
  const [hint, setHint] = useState(true);
  // Son bloqué par le navigateur (aucun clic sur la page) : on demande de toucher l'écran, puis on rejoue.
  const [blockedSound, setBlockedSound] = useState<string | null>(null);
  const played = useRef(new Set<string>());

  useEffect(() => {
    const t = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(t);
  }, []);

  // Chaque nouvel effet avec un son : on le joue (une seule fois).
  useEffect(() => {
    for (const fx of effects) {
      if (played.current.has(fx.id) || !fx.soundUrl) continue;
      played.current.add(fx.id);
      const url = fx.soundUrl;
      new Audio(url).play().catch(() => setBlockedSound(url));
    }
  }, [effects]);

  const unlockSound = () => {
    if (!blockedSound) return;
    new Audio(blockedSound).play().catch(() => {});
    setBlockedSound(null);
  };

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
    <div
      className="player-root"
      onDoubleClick={toggleFullscreen}
      onClick={() => {
        setHint(false);
        unlockSound();
      }}
    >
      <Board scene={scene} width={size.w} height={size.h} transform={transform} ruler={ruler} effects={effects} castVisuals={castVisuals} />
      <InitiativeBar scene={scene} />
      {castVisuals.map((v) => v.banner && (
        <div key={v.id} className="cast-tv-banner" style={{ borderColor: v.color }}>{v.banner}</div>
      ))}
      {!connected && <div className="player-banner">Connexion perdue… reconnexion en cours</div>}
      {blockedSound && <div className="player-banner sound">🔊 Touchez l'écran pour activer le son</div>}
      {qr && <QrOverlay qr={qr} />}
      {hint && (
        <button className="player-hint" onClick={toggleFullscreen}>
          Plein écran (ou double-clic)
        </button>
      )}
    </div>
  );
}
