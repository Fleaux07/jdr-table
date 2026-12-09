// Montée de niveau, déclenchée par le MJ (MdJ 2024 p. 42, Acquisition d'un niveau ; p. 44, Multiclassage) :
// 1. choisir la classe (prérequis de multiclassage) ; 2. points de vie (dé de vie lancé ou valeur fixe) ;
// puis, une fois le niveau appliqué : 3. nouvelles aptitudes et leurs choix (sous-classe, don…), 4. bonus de maîtrise,
// 5. modificateurs (calculés par la fiche), et les sorts.

import { useState } from 'react';
import { ABILITY_LIST, signed } from '../character/common';
import { FIXED_HP, LEVEL1_HP, MULTICLASS_REQ, XP_BY_LEVEL, dieFaces, hitPointsOf, hpRollKey, meetsMulticlass, proficiencyForLevel } from '../shared/creation';
import type { Character, CharacterClass, ClassInfo, FeatInfo, SpellSummary } from '../shared/types';
import { ChoiceFields } from './ChoiceFields';
import { ClassFeaturesPanel } from './ClassFeaturesPanel';
import { SpellProgression } from './SpellProgression';

const abilityNames = (list: string[]) => list.map((a) => ABILITY_LIST.find((x) => x.key === a)?.name ?? a);
const reqText = (name: string) => {
  const r = MULTICLASS_REQ[name];
  if (!r) return 'prérequis inconnu (classe hors livre)';
  return [r.all && abilityNames(r.all).join(' et '), r.any && abilityNames(r.any).join(' ou ')].filter(Boolean).join(' ; ') + ' 13+';
};

type Snapshot = Pick<Character, 'classes' | 'hpRolls' | 'hpMax' | 'hpAuto' | 'choices' | 'feats'>;

export function LevelUp({ c, update, catalog, featCatalog, spells, onClose }: {
  c: Character;
  update: (patch: Partial<Character>) => void;
  catalog: ClassInfo[];
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
  onClose: () => void;
}) {
  const total = c.classes.reduce((n, k) => n + k.level, 0);
  const [classId, setClassId] = useState(c.classes[0]?.classId ?? '');
  const [hpMode, setHpMode] = useState<'fixe' | 'jet'>('fixe');
  const [roll, setRoll] = useState<number | null>(null);
  const [override, setOverride] = useState(false);
  // Après application : le niveau gagné (classe, niveau de classe) et l'état d'avant, pour annuler
  const [done, setDone] = useState<{ classId: string; level: number; isNew: boolean; snapshot: Snapshot } | null>(null);

  if (done) return <AfterLevel c={c} update={update} catalog={catalog} featCatalog={featCatalog} spells={spells} done={done} onClose={onClose} onUndo={() => { update(done.snapshot); setDone(null); }} />;

  if (!c.classes.length) return <p className="warn">Choisissez d'abord une classe (assistant de création 🧭 ou fiche complète).</p>;
  if (total >= 20) return (
    <div className="wizard">
      <p className="warn">Niveau 20 atteint : c'est le dernier niveau de la table Progression des personnages (MdJ 2024 p. 41).</p>
      <button onClick={onClose}>Fermer</button>
    </div>
  );

  const existing = c.classes.find((k) => k.classId === classId) ?? null;
  const info = catalog.find((x) => x.id === classId) ?? null;
  const isNew = !existing;
  const newClassLevel = (existing?.level ?? 0) + 1;
  const abilities = c.derived.abilities;
  // MdJ 2024 p. 44 : 13 dans la caractéristique principale de la nouvelle classe ET des classes existantes
  const prereq = isNew && info
    ? [info.name, ...c.classes.map((k) => k.name)].map((n) => ({ name: n, ok: meetsMulticlass(n, abilities) }))
    : [];
  const blocked = prereq.some((p) => p.ok === false) && !override;

  const die = info ? dieFaces(info.hitDie) : 0;
  const fixed = info ? (FIXED_HP[info.name] ?? die / 2 + 1) : 0;
  const con = c.derived.mods.con;
  const gain = Math.max(1, (hpMode === 'jet' && roll != null ? roll : fixed) + con);
  const pbBefore = proficiencyForLevel(total);
  const pbAfter = proficiencyForLevel(total + 1);
  const xpNeeded = XP_BY_LEVEL[total];

  const apply = () => {
    if (!info) return;
    const snapshot: Snapshot = { classes: c.classes, hpRolls: c.hpRolls, hpMax: c.hpMax, hpAuto: c.hpAuto, choices: c.choices, feats: c.feats };
    const classes: CharacterClass[] = isNew
      ? [...c.classes, { classId: info.id, name: info.name, subclassId: null, subclass: '', level: 1, hitDie: info.hitDie, spellAbility: info.spellAbility }]
      : c.classes.map((k) => (k.classId === info.id ? { ...k, level: k.level + 1 } : k));
    const key = hpRollKey(info.id, newClassLevel);
    const hpRolls = { ...c.hpRolls };
    if (hpMode === 'jet' && roll != null) hpRolls[key] = roll;
    else delete hpRolls[key];
    // PV saisis (case « PV calculés » décochée) : on ajoute le gain des dés au PV max saisi.
    // Les bonus par niveau (Robuste…) sont dans le calcul, pas dans ce gain : ils restent à ajouter à la main.
    const patch: Partial<Character> = { classes, hpRolls };
    if (!c.hpAuto) {
      const before = hitPointsOf(c.classes, con, c.hpRolls, [])?.max ?? 0;
      const after = hitPointsOf(classes, con, hpRolls, [])?.max ?? 0;
      patch.hpMax = c.hpMax + Math.max(0, after - before);
    }
    update(patch);
    setDone({ classId: info.id, level: newClassLevel, isNew, snapshot });
  };

  return (
    <div className="wizard">
      <h3>
        Monter de niveau : niveau {total} → {total + 1}
      </h3>
      <p className="muted small">Acquisition d'un niveau (MdJ 2024 p. 42). Rien ne change sur la fiche avant « Appliquer ».</p>
      <p className="small">
        PX : {c.xp.toLocaleString('fr-FR')} · le niveau {total + 1} demande {xpNeeded.toLocaleString('fr-FR')} PX (MdJ 2024 p. 41)
        {c.xp < xpNeeded && (
          <>
            {' '}
            <button className="ghost small" onClick={() => update({ xp: xpNeeded })}>
              Mettre les PX à {xpNeeded.toLocaleString('fr-FR')}
            </button>
          </>
        )}
      </p>

      <h4>1. Choisissez une classe</h4>
      <div className="wizard-cards">
        {c.classes.map((k) => (
          <button key={k.classId} className={k.classId === classId ? 'on' : ''} onClick={() => { setClassId(k.classId); setRoll(null); }}>
            <b>
              {k.name} {k.level} → {k.level + 1}
            </b>
            <small>{k.subclass || 'classe actuelle'}</small>
          </button>
        ))}
      </div>
      <label className="small">
        Ou une nouvelle classe (multiclassage, MdJ 2024 p. 44) :{' '}
        <select value={isNew ? classId : ''} onChange={(e) => { if (e.target.value) { setClassId(e.target.value); setRoll(null); setOverride(false); } }}>
          <option value="">—</option>
          {catalog
            .filter((x) => !c.classes.some((k) => k.classId === x.id))
            .map((x) => (
              <option key={x.id} value={x.id}>
                {x.name} ({reqText(x.name)})
              </option>
            ))}
        </select>
      </label>
      {isNew && info && (
        <div className="small">
          <p>Prérequis : 13 ou plus dans la caractéristique principale de la nouvelle classe et de chacune de vos classes.</p>
          <ul className="cs-effects">
            {prereq.map((p) => (
              <li key={p.name} className={p.ok === false ? 'warn' : ''}>
                {p.ok === false ? '✗' : p.ok ? '✓' : '?'} {p.name} : {reqText(p.name)}
              </li>
            ))}
          </ul>
          {prereq.some((p) => p.ok === false) && (
            <label className="check">
              <input type="checkbox" checked={override} onChange={(e) => setOverride(e.target.checked)} /> Le MJ passe outre le prérequis
            </label>
          )}
          <p className="muted">
            En multiclassage, la nouvelle classe ne donne que certaines maîtrises (« En tant que personnage multiclassé ») et pas les PV du niveau 1 (p. 44).
          </p>
        </div>
      )}

      {info && (
        <>
          <h4>2. Points de vie et dés de vie</h4>
          <p className="small">
            Un dé de vie de plus (d{die}). Ajoutez au maximum de PV le dé lancé ou la valeur fixe ({fixed}), + mod. de Constitution ({signed(con)}),
            minimum 1 (MdJ 2024 p. 42).
          </p>
          <div className="row">
            <label className="check">
              <input type="radio" checked={hpMode === 'fixe'} onChange={() => setHpMode('fixe')} /> Valeur fixe : {fixed}
            </label>
            <label className="check">
              <input type="radio" checked={hpMode === 'jet'} onChange={() => setHpMode('jet')} /> Jet du d{die} :
            </label>
            <select value={roll ?? ''} onChange={(e) => { setHpMode('jet'); setRoll(e.target.value ? Number(e.target.value) : null); }}>
              <option value="">—</option>
              {Array.from({ length: die }, (_, j) => (
                <option key={j} value={j + 1}>
                  {j + 1}
                </option>
              ))}
            </select>
            <button className="ghost small" onClick={() => { setHpMode('jet'); setRoll(1 + Math.floor(Math.random() * die)); }}>
              🎲 Lancer
            </button>
          </div>
          <p className="small">
            <b>+{hpMode === 'jet' && roll == null ? '?' : gain} PV max</b>
            {c.derived.hpBonus.length > 0 && <span className="muted"> (+ bonus par niveau : {c.derived.hpBonus.map((b) => b.from).join(', ')}{c.hpAuto ? ', comptés par le calcul' : ', à ajouter à la main'})</span>}
            {!c.hpAuto && <span className="muted"> · PV max saisi : {c.hpMax} → {c.hpMax + (hpMode === 'jet' && roll == null ? 0 : gain)}</span>}
          </p>
          {LEVEL1_HP[info.name] == null && <p className="muted small">Classe hors livre : valeur fixe = moitié du dé + 1 (interprétation, pas dans le livre).</p>}

          <h4>Bonus de maîtrise</h4>
          <p className="small">
            {pbAfter > pbBefore ? (
              <>
                <b>
                  {signed(pbBefore)} → {signed(pbAfter)}
                </b>{' '}
                : tous les nombres qui l'intègrent se recalculent (MdJ 2024 p. 41-42).
              </>
            ) : (
              <>Inchangé ({signed(pbAfter)}).</>
            )}
          </p>
        </>
      )}

      <div className="row wizard-nav">
        <button className="ghost" onClick={onClose}>
          Annuler
        </button>
        {blocked && <span className="warn small">Prérequis de multiclassage non rempli.</span>}
        <button disabled={!info || blocked || (hpMode === 'jet' && roll == null)} onClick={apply}>
          Appliquer : {info?.name ?? '…'} {newClassLevel}
        </button>
      </div>
    </div>
  );
}

/** Après application : aptitudes du nouveau niveau et leurs choix, sous-classe, maîtrises de multiclassage, sorts. */
function AfterLevel({ c, update, catalog, featCatalog, spells, done, onClose, onUndo }: {
  c: Character;
  update: (patch: Partial<Character>) => void;
  catalog: ClassInfo[];
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
  done: { classId: string; level: number; isNew: boolean; snapshot: Snapshot };
  onClose: () => void;
  onUndo: () => void;
}) {
  const k = c.classes.find((x) => x.classId === done.classId);
  const info = catalog.find((x) => x.id === done.classId);
  if (!k || !info) return <p className="muted">Enregistrement…</p>;
  const total = c.classes.reduce((n, x) => n + x.level, 0);
  const needSubclass = info.subclassLevel != null && k.level >= info.subclassLevel && !k.subclassId;
  return (
    <div className="wizard">
      <h3>
        Niveau {total} : {info.name} {k.level}
      </h3>
      <p className="small">
        PV max : <b>{c.hpMax}</b>
        {c.derived.hp && <span className="muted"> · dés de vie : {c.derived.hitDice}</span>} · bonus de maîtrise {signed(c.derived.proficiencyBonus)}
      </p>

      {info.subclassLevel != null && k.level >= info.subclassLevel && (
        <>
          <h4>Sous-classe{needSubclass && <span className="warn small"> · à choisir</span>}</h4>
          <select
            value={k.subclassId ?? ''}
            onChange={(e) => {
              const sc = info.subclasses.find((s) => s.id === e.target.value);
              update({ classes: c.classes.map((x) => (x.classId === k.classId ? { ...x, subclassId: sc?.id ?? null, subclass: sc?.name ?? '' } : x)) });
            }}
          >
            <option value="">— sous-classe —</option>
            {info.subclasses.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </>
      )}

      {done.isNew && info.multiclassEffects.length > 0 && (
        <>
          <h4>Maîtrises de multiclassage</h4>
          <ChoiceFields c={c} src={{ sourceKind: 'classe', sourceId: info.id }} effects={info.multiclassEffects} update={update} featCatalog={featCatalog} spells={spells} />
          <p className="muted small">Ce que donne la classe « en tant que personnage multiclassé » : voir les Traits de base sur la fiche complète.</p>
        </>
      )}

      <h4>Nouvelles aptitudes (niveau {k.level} de {info.name})</h4>
      <p className="muted small">Notez les aptitudes du nouveau niveau et faites leurs choix (MdJ 2024 p. 42) ; un don choisi rejoint les dons de la fiche.</p>
      <ClassFeaturesPanel c={c} k={k} info={info} update={update} featCatalog={featCatalog} spells={spells} onlyLevel={k.level} />

      {(() => {
        // Dons reçus à ce niveau (Amélioration de caractéristique…) : leurs propres choix
        const before = new Set(done.snapshot.feats.map((f) => f.id));
        const gained = c.feats.filter((f) => f.id && !before.has(f.id));
        return gained.map((f) => {
          const fi = featCatalog.find((x) => x.id === f.featId);
          if (!fi) return null;
          return (
            <div key={f.id} className="cs-feat">
              <h4>Don : {f.name}</h4>
              {fi.description.split('\n').map((line, j) => (
                <p key={j} className="small">
                  {line}
                </p>
              ))}
              <ChoiceFields c={c} src={{ sourceKind: 'don', sourceId: f.id }} effects={fi.effects} update={update} featCatalog={featCatalog} spells={spells} />
            </div>
          );
        });
      })()}

      <SpellProgression c={c} update={update} />

      <div className="row wizard-nav">
        <button className="ghost" onClick={onUndo} title="Remet la fiche comme avant ce niveau (classes, PV, choix et dons)">
          ↩ Annuler ce niveau
        </button>
        <button onClick={onClose}>Terminer</button>
      </div>
    </div>
  );
}
