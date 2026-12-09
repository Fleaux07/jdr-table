// Ce que les aptitudes, traits d'espèce et dons apportent aux valeurs de combat (lot 5), et la CA d'après l'armure
// équipée (MdJ 2024 p. 219). Avec « CA calculée » / « Vitesse calculée » décochés, le MJ applique la valeur d'un clic.

import type { Character } from '../shared/types';

const m = (x: number) => `${String(x).replace('.', ',')} m`;
const KIND = { escalade: "Vitesse d'escalade", nage: 'Vitesse de nage', vol: 'Vitesse de vol' } as const;

export function ComputedPanel({ c, baseSpeed, update }: { c: Character; baseSpeed: number | null; update: (patch: Partial<Character>) => void }) {
  const d = c.derived;
  const base = baseSpeed;
  const lines: React.ReactNode[] = [];

  const a = d.armor;
  lines.push(
    <li key="armor">
      <b>CA {a.ac}</b> d'après l'équipement : {a.formula}
      {!a.worn && !a.shield && <span className="muted"> (ni armure ni bouclier équipés)</span>}{' '}
      {!c.acAuto && c.ac !== a.ac && (
        <button className="ghost small" onClick={() => update({ ac: a.ac })} title="Mettre cette valeur dans Classe d'armure">
          Appliquer
        </button>
      )}
    </li>,
  );
  for (const w of a.warnings) {
    lines.push(
      <li key={`w-${w}`} className="cs-warn">
        ⚠️ {w}
      </li>,
    );
  }
  if (a.strPenalty) lines.push(<li key="str" className="cs-warn">⚠️ {a.strPenalty}</li>);
  if (a.stealthDisadvantage) {
    lines.push(
      <li key="stealth">
        <b>Discrétion : Désavantage</b> · <span className="muted">{a.stealthDisadvantage} (MdJ 2024 p. 219)</span>
      </li>,
    );
  }
  for (const u of c.acAuto ? [] : d.unarmoredAc) {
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
  if (c.speedAuto) {
    lines.push(
      <li key="speed-auto">
        <b>Vitesse {d.autoSpeed.m != null ? m(d.autoSpeed.m) : '(saisie)'}</b> · <span className="muted">{d.autoSpeed.formula}</span>
        {d.autoSpeed.notApplied.length > 0 && <span className="muted"> · non compté : {d.autoSpeed.notApplied.join(', ')}</span>}
      </li>,
    );
  } else if (d.speedBonuses.length) {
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
        <b>PV max +{h.n}</b> · <span className="muted">{h.from} {c.hpAuto ? '· déjà compté dans les PV calculés' : "(à ajouter au PV max saisi s'il ne l'est pas déjà)"}</span>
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
