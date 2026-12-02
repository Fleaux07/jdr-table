import { useEffect, useState } from 'react';
import { signed } from '../character/common';
import type { ClientMessage, PhoneTurn } from '../shared/types';
import { NumberGrid } from './CastFlow';

/**
 * Téléphone pendant un combat :
 * - jet d'Initiative attendu → le joueur touche le chiffre de son d20 physique (le bonus est ajouté par le serveur) ;
 * - ensuite : « C'est ton tour ! » ou combien de tours avant le sien.
 * Règles : MdJ 2024 p. 23 (Initiative = test de Dextérité ; surpris → Désavantage) et p. 365 (Désavantage).
 */
export function PhoneTurnBanner({ turn, send }: { turn: PhoneTurn; send: (m: ClientMessage) => void }) {
  const [d20, setD20] = useState<number | null>(null);
  useEffect(() => {
    if (!turn.needsInitiative) setD20(null);
  }, [turn.needsInitiative]);
  // Petite vibration quand son tour arrive (si le téléphone le permet).
  useEffect(() => {
    if (turn.myTurn) navigator.vibrate?.(200);
  }, [turn.myTurn, turn.round]);

  if (turn.needsInitiative) {
    return (
      <div className="ph-cast" style={{ ['--spell' as string]: '#ff7a2f' }}>
        <header className="ph-cast-head">
          <h2>⚔️ Combat !</h2>
          <span>Jet d'initiative</span>
        </header>
        <p className="ph-cast-big">🎲 Lance ton d20</p>
        <p className="ph-cast-hint">
          {turn.surprised
            ? 'Tu es surpris : lance deux d20 et garde le plus faible (Désavantage). '
            : ''}
          Touche le chiffre du dé : ton bonus d'initiative de {signed(turn.bonus)} est ajouté tout seul.
        </p>
        <NumberGrid min={1} max={20} value={d20} onPick={setD20} cols={5} />
        <button className="ph-validate" disabled={d20 == null} onClick={() => d20 != null && send({ type: 'initiative/roll', d20 })}>
          {d20 == null ? 'Choisis ton résultat' : `Valider : ${d20} ${signed(turn.bonus)} = ${d20 + turn.bonus}`}
        </button>
        <p className="ph-cast-hint">Le MJ peut aussi le saisir pour toi.</p>
      </div>
    );
  }

  if (turn.phase === 'initiative') {
    return (
      <div className="ph-turn">
        ⚔️ Initiative : <b>{turn.initiative}</b> · en attente des autres…
      </div>
    );
  }
  if (turn.myTurn) {
    return (
      <div className="ph-turn mine">
        🔥 Round {turn.round} · <b>C'est ton tour !</b>
      </div>
    );
  }
  return (
    <div className="ph-turn">
      ⚔️ Round {turn.round} ·{' '}
      {turn.turnsUntil === 0 ? <b>Tu es le prochain</b> : turn.turnsUntil != null ? <>Encore <b>{turn.turnsUntil}</b> tour{turn.turnsUntil > 1 ? 's' : ''} avant le tien</> : 'en attente'}
    </div>
  );
}
