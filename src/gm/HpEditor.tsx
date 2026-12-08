import { useState } from 'react';
import type { Action, Token } from '../shared/types';

/** Couleur de la barre de vie selon les PV restants. */
export function hpColor(ratio: number): string {
  if (ratio > 0.5) return '#4caf6a';
  if (ratio > 0.25) return '#e0a43c';
  return '#d9534f';
}

/**
 * PV d'un pion (visibles du MJ seulement) : dégâts, soins, PV temporaires, PV max.
 * Règle 5e : les PV temporaires absorbent les dégâts en premier ; les soins ne dépassent pas le maximum.
 */
export function HpEditor({ token, dispatch }: { token: Token; dispatch: (a: Action) => void }) {
  const [amount, setAmount] = useState('');
  const max = token.hpMax ?? null;
  const cur = token.hpCurrent ?? max ?? 0;
  const temp = token.hpTemp ?? 0;
  const update = (patch: Partial<Token>) => dispatch({ type: 'token/update', id: token.id, patch });

  const n = Math.max(0, Math.floor(Number(amount) || 0));

  const damage = (half = false) => {
    // Résistance : dégâts réduits de moitié, arrondis à l'inférieur (MdJ 2024 p. 28, exemple 23 → 11 ; p. 373)
    const dmg = half ? Math.floor(n / 2) : n;
    if (!n) return;
    const absorbed = Math.min(temp, dmg);
    update({ hpTemp: temp - absorbed, hpCurrent: Math.max(0, cur - (dmg - absorbed)) });
    setAmount('');
  };
  const raging = (token.conditions ?? []).includes('rage');
  const heal = () => {
    if (!n) return;
    update({ hpCurrent: max == null ? cur + n : Math.min(max, cur + n) });
    setAmount('');
  };

  if (max == null) {
    return (
      <div className="hp-editor">
        <span className="muted small">Pas de PV.</span>
        <button onClick={() => update({ hpMax: 10, hpCurrent: 10 })}>❤️ Donner des PV</button>
      </div>
    );
  }

  const ratio = max > 0 ? cur / max : 0;
  return (
    <div className="hp-editor">
      <div className="hp-head">
        <strong style={{ color: hpColor(ratio) }}>
          ❤️ {cur} / {max}
        </strong>
        {temp > 0 && <span className="hp-temp">+{temp} temp.</span>}
        {cur === 0 && <span className="hp-down">À terre</span>}
      </div>
      {raging && (
        <p className="small hp-rage">😡 En Rage : Résistance aux dégâts contondants, perforants et tranchants (− ½)</p>
      )}
      <div className="hp-bar-ui">
        <div style={{ width: `${Math.min(100, ratio * 100)}%`, background: hpColor(ratio) }} />
      </div>
      <div className="row hp-actions">
        <input
          type="number"
          min={0}
          placeholder="Valeur"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.shiftKey ? heal() : damage());
          }}
          title="Entrée = dégâts, Maj+Entrée = soins"
        />
        <button className="danger" onClick={() => damage()} title="Les PV temporaires absorbent les dégâts en premier">
          − Dégâts
        </button>
        <button className="danger" onClick={() => damage(true)} title="Résistance : dégâts réduits de moitié, arrondis à l'inférieur (MdJ 2024 p. 28)">
          − ½
        </button>
        <button className="heal" onClick={heal}>
          + Soins
        </button>
      </div>
      <div className="row hp-fields">
        <label>
          PV
          <input type="number" min={0} value={cur} onChange={(e) => update({ hpCurrent: Math.max(0, +e.target.value || 0) })} />
        </label>
        <label>
          Max
          <input type="number" min={1} value={max} onChange={(e) => +e.target.value > 0 && update({ hpMax: +e.target.value })} />
        </label>
        <label>
          Temp.
          <input type="number" min={0} value={temp} onChange={(e) => update({ hpTemp: Math.max(0, +e.target.value || 0) })} />
        </label>
      </div>
    </div>
  );
}
