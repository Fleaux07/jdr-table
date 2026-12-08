// Ce que les aptitudes, traits d'espèce et dons apportent aux valeurs de combat (lot 5). La CA et la Vitesse restent
// celles saisies : l'armure portée n'est pas suivie, le MJ applique la valeur qui convient d'un clic.

import type { Character } from '../shared/types';

const m = (x: number) => `${String(x).replace('.', ',')} m`;
const KIND = { escalade: "Vitesse d'escalade", nage: 'Vitesse de nage', vol: 'Vitesse de vol' } as const;

export function ComputedPanel({ c, baseSpeed, update }: { c: Character; baseSpeed: number | null; update: (patch: Partial<Character>) => void }) {
  const d = c.derived;
  const base = baseSpeed;
  const lines: React.ReactNode[] = [];

  for (const u of d.unarmoredAc) {
    lines.push(
      <li key={`ac-${u.from}`} title={u.from}>
        <b>CA sans armure {u.ac}</b> ({u.formula}
        {u.shield ? ', + bouclier éventuel' : ', ni armure ni bouclier'}) · <span className="muted">{u.from}</span>{' '}
        {c.ac !== u.ac && (
          <button className="ghost small" onClick={() => update({ ac: u.ac })} title="Mettre cette valeur dans Classe d'armure">
            Appliquer
          </button>
        )}
      </li>,
    );
  }
  if (d.speedBonuses.length) {
    const total = d.speedBonuses.reduce((n, b) => n + b.m, 0);
    lines.push(
      <li key="speed">
        <b>Vitesse +{m(total)}</b>{' '}
        <span className="muted">
          {d.speedBonuses.map((b) => `${b.from} : +${m(b.m)}${b.condition ? ` (${b.condition})` : ''}`).join(' · ')}
        </span>{' '}
        {base != null && c.speedM !== base + total && (
          <button className="ghost small" onClick={() => update({ speedM: base + total })} title={`Vitesse de l'espèce (${m(base)}) + bonus`}>
            Appliquer ({m(base + total)})
          </button>
        )}
      </li>,
    );
  }
  for (const s of d.speeds) {
    lines.push(
      <li key={`sp-${s.kind}-${s.from}`}>
        <b>{KIND[s.kind]}</b> = Vitesse{s.condition ? ` (${s.condition})` : ''} · <span className="muted">{s.from}</span>
      </li>,
    );
  }
  if (d.darkvisionM) {
    lines.push(
      <li key="dv">
        <b>Vision dans le noir {m(d.darkvisionM)}</b> · <span className="muted">{d.darkvisionFrom.join(' · ')}</span>
      </li>,
    );
  }
  if (d.resistances.length) {
    lines.push(
      <li key="res">
        <b>Résistances</b> :{' '}
        {d.resistances.map((r, i) => (
          <span key={i} title={r.from}>
            {i > 0 && ', '}
            {r.damage}
            {r.condition && <span className="muted"> ({r.condition})</span>}
          </span>
        ))}
      </li>,
    );
  }
  if (d.immunities.length) {
    lines.push(
      <li key="imm">
        <b>Immunités</b> :{' '}
        {d.immunities.map((r, i) => (
          <span key={i} title={r.from}>
            {i > 0 && ', '}
            {r.state}
            {r.condition && <span className="muted"> ({r.condition})</span>}
          </span>
        ))}
      </li>,
    );
  }
  if (d.saveAdvantages.length) {
    lines.push(
      <li key="adv">
        <b>Avantage aux sauvegardes</b> contre :{' '}
        {d.saveAdvantages.map((a, i) => (
          <span key={i} title={a.from}>
            {i > 0 && ', '}
            {a.against}
          </span>
        ))}
      </li>,
    );
  }
  if (d.saveBonus) {
    lines.push(
      <li key="aura">
        <b>Sauvegardes +{d.saveBonus.bonus}</b> ({d.saveBonus.condition}) · <span className="muted">{d.saveBonus.from} · déjà compté dans les JS</span>
      </li>,
    );
  }
  if (d.halfProficiencyFrom) {
    lines.push(
      <li key="half">
        <b>Compétences non maîtrisées +{Math.floor(d.proficiencyBonus / 2)}</b> · <span className="muted">{d.halfProficiencyFrom} · déjà compté</span>
      </li>,
    );
  }
  for (const h of d.hpBonus) {
    lines.push(
      <li key={`hp-${h.from}`}>
        <b>PV max +{h.n}</b> · <span className="muted">{h.from} (à ajouter au PV max saisi s'il ne l'est pas déjà)</span>
      </li>,
    );
  }
  if (!lines.length) return null;
  return (
    <div className="cs-progression small">
      <h4>Selon les aptitudes</h4>
      <ul className="cs-effects">{lines}</ul>
    </div>
  );
}
