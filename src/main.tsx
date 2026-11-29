import { createRoot } from 'react-dom/client';
import { GmApp } from './gm/GmApp';
import { PhoneApp } from './phone/PhoneApp';
import { PlayerApp } from './player/PlayerApp';
import './styles.css';

declare global {
  interface Window {
    __appStarted?: boolean;
  }
}

// Une seule appli web, trois écrans :
//   /player       → la télé
//   /perso/<code> → le téléphone d'un joueur (sa fiche, ouverte par le QR code)
//   le reste      → l'écran du MJ
const path = location.pathname;
const phoneCode = /^\/perso\/([\w-]+)/.exec(path)?.[1];
const isPlayer = path.startsWith('/player');
document.body.classList.add(phoneCode ? 'phone' : isPlayer ? 'player' : 'gm');

createRoot(document.getElementById('root')!).render(
  phoneCode ? <PhoneApp code={phoneCode} /> : isPlayer ? <PlayerApp /> : <GmApp />,
);

// L'appli a démarré : on retire l'écran de chargement.
window.__appStarted = true;
document.getElementById('boot')?.remove();
