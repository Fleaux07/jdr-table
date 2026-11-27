import { createRoot } from 'react-dom/client';
import { GmApp } from './gm/GmApp';
import { PlayerApp } from './player/PlayerApp';
import './styles.css';

// Une seule appli web, deux écrans : /player pour la télé, le reste pour le MJ.
const isPlayer = location.pathname.startsWith('/player');
document.body.classList.add(isPlayer ? 'player' : 'gm');

createRoot(document.getElementById('root')!).render(isPlayer ? <PlayerApp /> : <GmApp />);
