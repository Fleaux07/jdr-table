// Ressources des aptitudes de classe (Rage, Inspiration bardique, points de Credo…) et repos (MdJ 2024 p. 373).
// Le maximum se calcule d'après la classe et le niveau ; la fiche n'enregistre que ce qui est dépensé.

import type { Character, CharacterResource } from '../shared/types';

const RECHARGE = (r: CharacterResource) =>
  r.recharge === 'repos_court'
    ? 'Repos court ou long'
    : r.shortRegain
      ? `${r.shortRegain} rendu(s) par un Repos court, tout par un Repos long`
      : 'Repos long';

export function ResourcesPanel({ c, update }: { c: Character; update: (patch: Partial<Character>) => void }) {
  const setUsed = (key: string, used: number) =>
    update({ resources: c.resources.map((r) => (r.key === key ? { ...r, used: Math.max(0, Math.min(r.max, used)) } : r)) });

  // MdJ 2024 p. 373 : Repos court : les aptitudes se rechargent comme le dit leur description (dés de vie : à la main)
  const shortRest = () => {
    if (!confirm('Repos court : rendre les ressources qui se rechargent ainsi et les emplacements de Magie de pacte ?\nLes dés de vie se dépensent à la main.')) return;
    update({
      resources: c.resources.map((r) =>
        r.recharge === 'repos_court' ? { ...r, used: 0 } : r.shortRegain ? { ...r, used: Math.max(0, r.used - r.shortRegain) } : r,
      ),
      // Magie de pacte : emplacements rendus par un Repos court ou long (MdJ 2024 p. 135)
      spellSlots: c.spellSlots.map((s) => (s.kind === 'pacte' ? { ...s, used: 0 } : s)),
      rageActive: false, // un repos dure au moins 1 heure, la Rage 10 minutes au plus (MdJ 2024 p. 51, 373)
      bardicDie: null, // le dé d'Inspiration bardique ne dure qu'1 heure (p. 59)
    });
  };

  // MdJ 2024 p. 373 : Repos long : tous les PV et tous les dés de vie dépensés ; aptitudes selon leur description
  const longRest = () => {
    if (!confirm('Repos long : PV au maximum, dés de vie rendus, toutes les ressources et tous les emplacements de sort rendus ?')) return;
    update({
      resources: c.resources.map((r) => ({ ...r, used: 0 })),
      spellSlots: c.spellSlots.map((s) => ({ ...s, used: 0 })),
      hpCurrent: null,
      hitDiceUsed: 0,
      rageActive: false,
      bardicDie: null,
    });
  };

  return (
    <div className="cs-resources">
      {c.resources.length > 0 && (
        <ul className="cs-effects">
          {c.resources.map((r) => {
            const left = r.max - r.used;
            return (
              <li key={r.key} title={`${r.source} · ${RECHARGE(r)}`}>
                <b>{r.label}</b>{' '}
                {r.max <= 12 && !r.unit ? (
                  <span className="cs-pips">
                    {Array.from({ length: r.max }, (_, i) => (
                      <button
                        key={i}
                        className="ghost cs-pip"
                        onClick={() => setUsed(r.key, i < left ? r.max - i : r.max - i - 1)}
                        title={i < left ? 'Disponible (clic : dépenser)' : 'Dépensé (clic : rendre)'}
                      >
                        {i < left ? '◆' : '◇'}
                      </button>
                    ))}
                  </span>
                ) : (
                  <span>
                    <button className="ghost small" onClick={() => setUsed(r.key, r.used + 1)} disabled={left <= 0} title="Dépenser 1">
                      −
                    </button>
                    <input
                      type="number"
                      className="cs-res-num"
                      min={0}
                      max={r.max}
                      value={left}
                      onChange={(e) => setUsed(r.key, r.max - (Number(e.target.value) || 0))}
                      title="Restant"
                    />
                    <button className="ghost small" onClick={() => setUsed(r.key, r.used - 1)} disabled={r.used <= 0} title="Rendre 1">
                      +
                    </button>
                  </span>
                )}{' '}
                <span className="muted small">
                  {left}/{r.max}
                  {r.unit ? ` ${r.unit}` : ''} · {RECHARGE(r)}
                </span>
                {r.rageDamage != null && (
                  <label className="small" title="Rage en cours (MdJ 2024 p. 51) : effet 😡 sur ses pions. Cocher ne dépense pas d'utilisation.">
                    {' '}
                    <input type="checkbox" checked={c.rageActive} onChange={(e) => update({ rageActive: e.target.checked })} /> 😡 En Rage
                    {c.rageActive && <span className="muted"> (Dégâts de Rage +{r.rageDamage})</span>}
                  </label>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {c.bardicDie && (
        <p className="small">
          🎵 Dé d'Inspiration bardique reçu : <b>{c.bardicDie.die}</b> (de {c.bardicDie.from}, 1 heure, MdJ 2024 p. 59){' '}
          <button className="ghost small" onClick={() => update({ bardicDie: null })} title="Dé dépensé ou heure écoulée">
            Retirer
          </button>
        </p>
      )}
      <div className="row">
        <button className="ghost small" onClick={shortRest} title="MdJ 2024 p. 373">
          Repos court
        </button>
        <button className="ghost small" onClick={longRest} title="MdJ 2024 p. 373">
          Repos long
        </button>
      </div>
    </div>
  );
}
