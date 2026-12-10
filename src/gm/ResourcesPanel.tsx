// Ressources des aptitudes de classe (Rage, Inspiration bardique, points de Credo…) et repos (MdJ 2024 p. 373).
// Le maximum se calcule d'après la classe et le niveau ; la fiche n'enregistre que ce qui est dépensé.

import type { Character, CharacterResource, ItemCharges } from '../shared/types';
import { BEASTS, beastAllowed } from '../shared/beasts';
import { trickeryPlan } from '../shared/warlock';

const RECHARGE = (r: CharacterResource) =>
  r.recharge === 'repos_court'
    ? 'Repos court ou long'
    : r.shortRegain
      ? `${r.shortRegain} rendu(s) par un Repos court, tout par un Repos long`
      : 'Repos long';

/**
 * Charges des objets magiques rendues (interprétation, pas dans le Manuel des joueurs : le MJ règle la recharge de
 * chaque objet ; ici on rend toutes les charges, à ajuster à la main si l'objet n'en récupère qu'une partie).
 */
const rechargeItems = (c: Character, when: ItemCharges['recharge'][]) =>
  c.items.map((it) => (it.charges && when.includes(it.charges.recharge) ? { ...it, charges: { ...it.charges, used: 0 } } : it));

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
      items: rechargeItems(c, ['repos_court']),
      // Magie de pacte : emplacements rendus par un Repos court ou long (MdJ 2024 p. 135)
      spellSlots: c.spellSlots.map((s) => (s.kind === 'pacte' ? { ...s, used: 0 } : s)),
      rageActive: false, // un repos dure au moins 1 heure, la Rage 10 minutes au plus (MdJ 2024 p. 51, 373)
      bardicDie: null, // le dé d'Inspiration bardique ne dure qu'1 heure (p. 59)
      innateSorcery: false, // Sorcellerie innée : 1 minute (p. 92)
    });
  };

  // Rouerie magique (MdJ 2024 p. 136-137) : emplacements de pacte regagnés, une utilisation dépensée
  const isTrickery = (key: string) => c.classes.some((k) => k.name === 'Occultiste' && `${k.classId}/rouerie` === key);
  const trick = trickeryPlan(c);
  const useTrickery = () => {
    if (typeof trick === 'string') return alert(trick);
    update({
      resources: c.resources.map((r) => (r.key === trick.resourceKey ? { ...r, used: r.used + 1 } : r)),
      spellSlots: c.spellSlots.map((s) => {
        const g = s.kind === 'pacte' && trick.regain.find((x) => x.level === s.level);
        return g ? { ...s, used: s.used - g.count } : s;
      }),
    });
  };

  // MdJ 2024 p. 373 : Repos long : tous les PV et tous les dés de vie dépensés ; aptitudes selon leur description
  const longRest = () => {
    if (!confirm('Repos long : PV au maximum, dés de vie rendus, toutes les ressources et tous les emplacements de sort rendus ?')) return;
    update({
      resources: c.resources.map((r) => ({ ...r, used: 0 })),
      items: rechargeItems(c, ['repos_court', 'repos_long']),
      // Les emplacements créés avec des points de Sorcellerie disparaissent (MdJ 2024 p. 93)
      spellSlots: c.spellSlots.map((s) => ({ ...s, used: 0, created: 0 })).filter((s) => s.max > 0),
      hpCurrent: null,
      hitDiceUsed: 0,
      rageActive: false,
      bardicDie: null,
      // Interprétation (pas dans le livre) : la Forme sauvage (niveau / 2 heures au plus, MdJ 2024 p. 80) ne passe pas un Repos long
      wildShape: null,
      innateSorcery: false,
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
                {isTrickery(r.key) && (
                  <>
                    {' '}
                    <button
                      className="ghost small"
                      onClick={useTrickery}
                      disabled={typeof trick === 'string'}
                      title={typeof trick === 'string' ? trick : "Rite d'1 minute (MdJ 2024 p. 136) : rend les emplacements de pacte et dépense l'utilisation"}
                    >
                      🌀 Rite{typeof trick === 'string' ? '' : ` : +${trick.total} emplacement${trick.total > 1 ? 's' : ''} de pacte`}
                    </button>
                  </>
                )}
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
      {c.derived.wildShape && <WildShapeGm c={c} update={update} />}
      {c.derived.sorcery && (
        <p className="small">
          <label title="Sorcellerie innée (MdJ 2024 p. 92) : 1 minute, DD des sorts d'Ensorceleur +1, Avantage aux jets d'attaque de sort. Cocher ne dépense rien.">
            <input type="checkbox" checked={c.innateSorcery} onChange={(e) => update({ innateSorcery: e.target.checked })} /> ✨ Sorcellerie innée active
          </label>
          {c.derived.sorcery.metamagic.length > 0 && (
            <span className="muted"> · Métamagie : {c.derived.sorcery.metamagic.map((m) => `${m.name} (${m.cost})`).join(', ')}</span>
          )}
        </p>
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
        {c.items.some((it) => it.charges?.recharge === 'aube' && it.charges.used > 0) && (
          <button
            className="ghost small"
            onClick={() => update({ items: rechargeItems(c, ['aube']) })}
            title="Rend toutes les charges des objets qui se rechargent à l'aube (à ajuster si l'objet n'en récupère qu'une partie)"
          >
            🌅 Aube : charges des objets
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Forme sauvage du Druide (MdJ 2024 p. 80-81) : forme en cours et formes connues. Le livre permet de remplacer une forme
 * connue à chaque Repos long ; l'appli laisse le MJ les changer quand il veut.
 */
function WildShapeGm({ c, update }: { c: Character; update: (patch: Partial<Character>) => void }) {
  const w = c.derived.wildShape!;
  const allowed = BEASTS.filter((b) => beastAllowed(b, w));
  const toggle = (name: string, on: boolean) =>
    update({ wildForms: on ? [...c.wildForms, name].slice(0, w.known) : c.wildForms.filter((f) => f !== name) });
  const fr = (n: number) => (n === 0.25 ? '1/4' : n === 0.5 ? '1/2' : String(n));
  return (
    <details className="small cs-wild" open={!!c.wildShape}>
      <summary>
        🐾 Forme sauvage : {c.wildShape ? <b>{c.wildShape.form}</b> : 'forme normale'} · formes connues {c.wildForms.length}/{w.known} (FP {fr(w.crMax)} max
        {w.fly ? '' : ', sans vol'}) · {w.tempHp} PV temporaires · {w.hours} h
        {c.wildShape && (
          <>
            {' '}
            <button className="ghost small" onClick={() => update({ wildShape: null })} title="Fin de la forme (action Bonus, Neutralisé, durée écoulée…)">
              Forme normale
            </button>
          </>
        )}
      </summary>
      <div className="cs-wild-forms">
        {allowed.map((b) => {
          const on = c.wildForms.includes(b.name);
          return (
            <label key={b.name} className={on ? 'on' : ''} title={`${b.source} · CA ${b.ac}, ${b.hpMax} PV`}>
              <input type="checkbox" checked={on} disabled={!on && c.wildForms.length >= w.known} onChange={(e) => toggle(b.name, e.target.checked)} />
              {b.name} <span className="muted">FP {b.cr}</span>
            </label>
          );
        })}
      </div>
    </details>
  );
}
