// PV max niveau par niveau (MdJ 2024 p. 40, 42, 44) : niveau 1 de la première classe, puis dé de vie lancé ou valeur
// fixe à chaque niveau, + modificateur de Constitution ; plus les bonus (Robustesse…). Le calcul est fait par le serveur
// (derived.hp) ; ici on choisit, niveau par niveau, entre la valeur fixe et un jet.

import { signed } from '../character/common';
import type { Character } from '../shared/types';

export function HpPanel({ c, update }: { c: Character; update: (patch: Partial<Character>) => void }) {
  const hp = c.derived.hp;
  if (!hp) return <p className="muted small">Choisissez une classe pour calculer les PV.</p>;
  const con = c.derived.mods.con;
  const setRoll = (key: string, v: number | null) => {
    const hpRolls = { ...c.hpRolls };
    if (v == null) delete hpRolls[key];
    else hpRolls[key] = v;
    update({ hpRolls });
  };
  const rollAll = () => {
    const hpRolls = { ...c.hpRolls };
    for (const l of hp.lines) if (l.key && hpRolls[l.key] == null) hpRolls[l.key] = 1 + Math.floor(Math.random() * l.die);
    update({ hpRolls });
  };
  const stored = c.hpAuto ? null : c.hpMax;
  return (
    <details className="cs-progression small" open={!c.hpAuto && stored !== hp.max}>
      <summary>
        <b>PV max calculés : {hp.max}</b>
        {stored != null && stored !== hp.max && <span className="warn"> · PV max saisi : {stored}</span>}
        <span className="muted"> · MdJ 2024 p. 40, 42, 44</span>
      </summary>
      <p className="muted">
        Niveau 1 : valeur de la classe + mod. de Constitution. Ensuite, à chaque niveau : le dé de vie lancé ou la valeur fixe de la classe, + mod. de Constitution
        (minimum 1). Le modificateur de Constitution actuel ({signed(con)}) compte pour tous les niveaux.
      </p>
      <table className="cs-hp-table">
        <tbody>
          {hp.lines.map((l, i) => {
            const key = l.key;
            const fixed = l.fixed;
            return (
              <tr key={i}>
                <td>{l.label}</td>
                <td>d{l.die}</td>
                <td>
                  {key ? (
                    <span className="row">
                      <select value={l.how === 'jet' ? String(l.base) : ''} onChange={(e) => setRoll(key, e.target.value === '' ? null : Number(e.target.value))} title="Valeur fixe, ou résultat du dé de vie">
                        <option value="">fixe ({fixed})</option>
                        {Array.from({ length: l.die }, (_, j) => (
                          <option key={j} value={j + 1}>
                            jet : {j + 1}
                          </option>
                        ))}
                      </select>
                      {l.how === 'fixe' && (
                        <button className="ghost small" onClick={() => setRoll(key, 1 + Math.floor(Math.random() * l.die))} title={`Lancer 1d${l.die}`}>
                          🎲
                        </button>
                      )}
                    </span>
                  ) : (
                    <span title="Table Points de vie au niveau 1 par classe (MdJ 2024 p. 40)">niveau 1 : {l.base}</span>
                  )}
                </td>
                <td>{signed(con)}</td>
                <td>
                  <b>{l.total}</b>
                </td>
              </tr>
            );
          })}
          {c.derived.hpBonus.map((b) => (
            <tr key={b.from}>
              <td colSpan={4}>{b.from}</td>
              <td>
                <b>+{b.n}</b>
              </td>
            </tr>
          ))}
          <tr>
            <td colSpan={4}>Total</td>
            <td>
              <b>{hp.max}</b>
            </td>
          </tr>
        </tbody>
      </table>
      <div className="row">
        {hp.lines.some((l) => l.how === 'fixe') && (
          <button className="ghost small" onClick={rollAll} title="Lance le dé de vie des niveaux encore en valeur fixe">
            🎲 Lancer les niveaux restants
          </button>
        )}
        {!c.hpAuto && stored !== hp.max && (
          <button className="ghost small" onClick={() => update({ hpAuto: true, hpMax: hp.max })}>
            Utiliser le calcul ({hp.max} PV)
          </button>
        )}
      </div>
    </details>
  );
}
