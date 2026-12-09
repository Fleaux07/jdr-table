// Assistant de création de personnage (MdJ 2024 chapitre 2, p. 33-40) : les cinq étapes du livre, dans l'ordre.
// Il travaille sur la même fiche que la vue complète (mêmes choix, même enregistrement automatique) : on peut le
// quitter et le reprendre à tout moment. Rien n'est bloquant : chaque étape signale ce qui manque.

import { useState } from 'react';
import { ABILITY_LIST, signed } from '../character/common';
import {
  CLASS_OVERVIEW,
  COMMON_LANGUAGES,
  LEVEL1_HP,
  POINT_BUY_BUDGET,
  POINT_BUY_COST,
  RARE_LANGUAGES,
  STANDARD_ARRAY,
  STANDARD_BY_CLASS,
  languageForD12,
} from '../shared/creation';
import {
  ALIGNMENTS,
  abilityMod,
  type Ability,
  type BackgroundInfo,
  type Character,
  type ClassInfo,
  type FeatInfo,
  type RaceInfo,
  type SpellSummary,
} from '../shared/types';
import { BackgroundPanel } from './BackgroundPanel';
import { BookRef } from './BookRef';
import { ChoiceFields, missingChoices } from './ChoiceFields';
import { ClassFeaturesPanel } from './ClassFeaturesPanel';
import { RacePanel } from './RacePanel';
import { SpellProgression } from './SpellProgression';

const STEPS = ['Classe', 'Origines', 'Caractéristiques', 'Alignement', 'Finaliser'] as const;
const KEYS: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

const d6 = () => 1 + Math.floor(Math.random() * 6);
const d12 = () => 1 + Math.floor(Math.random() * 12);

export function CreationWizard({ c, update, catalog, raceCatalog, bgCatalog, featCatalog, spells, onDone }: {
  c: Character;
  update: (patch: Partial<Character>) => void;
  catalog: ClassInfo[];
  raceCatalog: RaceInfo[];
  bgCatalog: BackgroundInfo[];
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
  onDone: () => void;
}) {
  const [step, setStep] = useState(0);
  const k = c.classes[0] ?? null;
  const info = catalog.find((x) => x.id === k?.classId) ?? null;
  const race = raceCatalog.find((r) => r.name === c.raceName) ?? null;
  const bg = bgCatalog.find((b) => b.name === c.backgroundName) ?? null;

  const todo: string[][] = [
    [
      ...(!info ? ['choisir une classe'] : []),
      ...(info && missingChoices(c, { sourceKind: 'classe', sourceId: info.id }, info.effects) ? ['choix des traits de base de la classe'] : []),
    ],
    [
      ...(!bg ? ['choisir un historique'] : []),
      ...(bg && missingChoices(c, { sourceKind: 'historique', sourceId: bg.id }, bg.effects.filter((e) => !(e.type === 'choix' && e.kind === 'bonus_caracteristiques'))) ? ["choix de l'historique"] : []),
      ...(!race ? ['choisir une espèce'] : []),
      ...(race && race.traits.some((t) => missingChoices(c, { sourceKind: 'race_trait', sourceId: t.id }, t.effects)) ? ["choix des traits d'espèce"] : []),
      ...(languagesOf(c).length < 3 ? ['deux langues'] : []),
    ],
    [...(!bg ? ["ajustement de l'historique (choisir d'abord un historique)"] : []), ...(bg && missingChoices(c, { sourceKind: 'historique', sourceId: bg.id }, bg.effects.filter((e) => e.type === 'choix' && e.kind === 'bonus_caracteristiques')) ? ["ajustement de l'historique"] : [])],
    [...(!c.alignment ? ['choisir un alignement'] : [])],
    [],
  ];

  return (
    <div className="wizard">
      <nav className="wizard-steps">
        {STEPS.map((s, i) => (
          <button key={s} className={i === step ? 'on' : todo[i].length ? 'todo' : 'ok'} onClick={() => setStep(i)} title={todo[i].length ? `À faire : ${todo[i].join(', ')}` : 'Fait'}>
            <b>{i + 1}</b> {s} {i !== step && (todo[i].length ? '•' : '✓')}
          </button>
        ))}
      </nav>
      <p className="muted small">
        Étapes de la création de personnage (MdJ 2024 p. 33). Tout s'enregistre au fur et à mesure ; la fiche complète reste disponible.
      </p>

      {step === 0 && <ClassStep c={c} update={update} catalog={catalog} featCatalog={featCatalog} spells={spells} />}
      {step === 1 && (
        <>
          <h3>Historique</h3>
          <p className="muted small">L'historique donne trois caractéristiques à augmenter (étape 3), un don, deux compétences et un outil (MdJ 2024 p. 36).</p>
          <select value={c.backgroundName} onChange={(e) => update({ backgroundName: e.target.value })}>
            <option value="">— choisir un historique —</option>
            {bgCatalog.map((b) => (
              <option key={b.id} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
          {bg && <BackgroundPanel c={c} bg={bg} featCatalog={featCatalog} spells={spells} update={update} />}
          <h3>Espèce</h3>
          <select value={c.raceName} onChange={(e) => update({ raceName: e.target.value })}>
            <option value="">— choisir une espèce —</option>
            {[...raceCatalog]
              .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
              .map((r) => (
                <option key={r.id} value={r.name}>
                  {r.name}
                </option>
              ))}
          </select>
          {race && <RacePanel c={c} race={race} featCatalog={featCatalog} spells={spells} update={update} />}
          <Languages c={c} update={update} />
        </>
      )}
      {step === 2 && <AbilityStep c={c} update={update} className={k?.name ?? ''} bg={bg} featCatalog={featCatalog} spells={spells} />}
      {step === 3 && (
        <>
          <h3>Alignement</h3>
          <p className="muted small">D&amp;D part du principe que les personnages joueurs ne sont pas d'alignement mauvais : demandez au MJ (MdJ 2024 p. 39).</p>
          <div className="wizard-grid3">
            {ALIGNMENTS.map((a) => (
              <button key={a} className={c.alignment === a ? 'on' : ''} onClick={() => update({ alignment: a })}>
                {a}
              </button>
            ))}
          </div>
        </>
      )}
      {step === 4 && <FinalStep c={c} update={update} info={info} />}

      <div className="row wizard-nav">
        <button className="ghost" disabled={step === 0} onClick={() => setStep(step - 1)}>
          ← Précédent
        </button>
        {todo[step].length > 0 && <span className="warn small">À faire : {todo[step].join(', ')}</span>}
        {step < STEPS.length - 1 ? (
          <button onClick={() => setStep(step + 1)}>Suivant →</button>
        ) : (
          <button onClick={onDone}>Terminer : voir la fiche complète</button>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ étape 1 : classe

function ClassStep({ c, update, catalog, featCatalog, spells }: {
  c: Character;
  update: (patch: Partial<Character>) => void;
  catalog: ClassInfo[];
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
}) {
  const k = c.classes[0] ?? null;
  const info = catalog.find((x) => x.id === k?.classId) ?? null;
  const choose = (x: ClassInfo) =>
    update({
      classes: [{ classId: x.id, name: x.name, subclassId: null, subclass: '', level: k?.level ?? 1, hitDie: x.hitDie, spellAbility: x.spellAbility }, ...c.classes.slice(1)],
    });
  const setLevel = (level: number) => k && update({ classes: [{ ...k, level, ...(info?.subclassLevel && level < info.subclassLevel ? { subclassId: null, subclass: '' } : {}) }, ...c.classes.slice(1)] });
  return (
    <>
      <h3>Choisissez une classe</h3>
      <p className="muted small">Table Aperçu des classes (MdJ 2024 p. 33). La classe se détaille au chapitre 3.</p>
      <div className="wizard-cards">
        {catalog.map((x) => {
          const o = CLASS_OVERVIEW[x.name];
          return (
            <button key={x.id} className={x.id === k?.classId ? 'on' : ''} onClick={() => choose(x)}>
              <b>{x.name}</b>
              {o && (
                <small>
                  {o.predilection} · {o.main} · complexité {o.complexity.toLowerCase()}
                </small>
              )}
            </button>
          );
        })}
      </div>
      {c.classes.length > 1 && <p className="muted small">Multiclassage : l'assistant gère la première classe ; les autres restent sur la fiche complète.</p>}
      {k && info && (
        <>
          <div className="row">
            <label className="inline" title="En général, un personnage débute au niveau 1 ; le MJ peut le faire débuter plus haut (MdJ 2024 p. 36)">
              Niveau{' '}
              <input type="number" className="tiny" min={1} max={20} value={k.level} onChange={(e) => setLevel(Math.max(1, Math.min(20, Number(e.target.value) || 1)))} />
            </label>
            {info.subclassLevel != null && k.level >= info.subclassLevel && (
              <select
                value={k.subclassId ?? ''}
                onChange={(e) => {
                  const sc = info.subclasses.find((s) => s.id === e.target.value);
                  update({ classes: [{ ...k, subclassId: sc?.id ?? null, subclass: sc?.name ?? '' }, ...c.classes.slice(1)] });
                }}
              >
                <option value="">— sous-classe —</option>
                {info.subclasses.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          <details className="cs-feat cs-race" open>
            <summary>
              <b>Traits de base · {info.name}</b>
            </summary>
            {info.description.split('\n').map((line, j) => (
              <p key={j} className="small">
                {line}
              </p>
            ))}
            <ChoiceFields c={c} src={{ sourceKind: 'classe', sourceId: info.id }} effects={info.effects} update={update} featCatalog={featCatalog} spells={spells} />
            <p>
              <BookRef source={info.source} />
            </p>
          </details>
          <ClassFeaturesPanel c={c} k={k} info={info} update={update} featCatalog={featCatalog} spells={spells} />
        </>
      )}
    </>
  );
}

// ------------------------------------------------------------------ étape 2 : langues

/** Langues de la fiche (texte libre « Commun, Elfique, Nain »). */
function languagesOf(c: Character): string[] {
  return c.languages.split(/\s*[,;]\s*/).map((s) => s.trim()).filter(Boolean);
}

/** MdJ 2024 p. 37 : le Commun, plus deux langues courantes au choix ou tirées au d12 ; les langues rares, par certaines aptitudes. */
function Languages({ c, update }: { c: Character; update: (patch: Partial<Character>) => void }) {
  const langs = languagesOf(c);
  const set = (list: string[]) => update({ languages: ['Commun', ...list.filter((l) => l !== 'Commun')].join(', ') });
  const chosen = langs.filter((l) => l !== 'Commun');
  const toggle = (name: string) => set(chosen.includes(name) ? chosen.filter((x) => x !== name) : [...chosen, name]);
  const roll = () => {
    const out = [...chosen];
    for (let i = 0; i < 50 && out.length < 2; i++) {
      const l = languageForD12(d12());
      if (l && !out.includes(l)) out.push(l);
    }
    set(out);
  };
  return (
    <>
      <h3>Langues</h3>
      <p className="muted small">
        Le Commun, plus deux langues de la table Langues courantes, au choix ou tirées au d12 (MdJ 2024 p. 37). Certaines classes et aptitudes en donnent d'autres.
      </p>
      <div className="wizard-langs">
        <label>
          <input type="checkbox" checked disabled /> Commun
        </label>
        {COMMON_LANGUAGES.map((l) => (
          <label key={l.name} title={`${l.origin} · d12 : ${l.d12}`}>
            <input type="checkbox" checked={chosen.includes(l.name)} onChange={() => toggle(l.name)} /> {l.name}
          </label>
        ))}
      </div>
      <details className="small">
        <summary>Langues rares (par une aptitude)</summary>
        <div className="wizard-langs">
          {RARE_LANGUAGES.map((n) => (
            <label key={n}>
              <input type="checkbox" checked={chosen.includes(n)} onChange={() => toggle(n)} /> {n}
            </label>
          ))}
        </div>
      </details>
      <div className="row">
        <button className="ghost small" onClick={roll} disabled={chosen.length >= 2}>
          🎲 Tirer au d12
        </button>
        <span className="muted small">
          {chosen.length} langue(s) en plus du Commun{chosen.length > 2 ? ' (plus de deux : vérifiez que des aptitudes les donnent)' : ''}
        </span>
      </div>
    </>
  );
}

// ------------------------------------------------------------------ étape 3 : caractéristiques

type Method = 'standard' | 'points' | 'des';

function AbilityStep({ c, update, className, bg, featCatalog, spells }: {
  c: Character;
  update: (patch: Partial<Character>) => void;
  className: string;
  bg: BackgroundInfo | null;
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
}) {
  const values = KEYS.map((k) => c.abilities[k]);
  const isStandard = [...values].sort((a, b) => b - a).join() === STANDARD_ARRAY.join();
  const inBuy = values.every((v) => v in POINT_BUY_COST);
  const [method, setMethod] = useState<Method>(isStandard ? 'standard' : inBuy ? 'points' : 'des');
  // Valeurs à répartir : tableau standard ou six tirages ; chaque caractéristique prend une valeur (par son indice)
  const [rolls, setRolls] = useState<{ dice: number[]; total: number }[]>([]);
  const pool = method === 'standard' ? STANDARD_ARRAY : rolls.map((r) => r.total);
  const [assign, setAssign] = useState<Partial<Record<Ability, number>>>(() => {
    // Reprend une répartition déjà faite (valeurs de la fiche dans le tableau standard)
    if (!isStandard) return {};
    const used = new Set<number>();
    return Object.fromEntries(
      KEYS.map((k) => {
        const i = STANDARD_ARRAY.findIndex((v, j) => v === c.abilities[k] && !used.has(j));
        used.add(i);
        return [k, i];
      }),
    );
  });
  const assignTo = (k: Ability, idx: number | undefined) => {
    const next = { ...assign };
    for (const x of KEYS) if (next[x] === idx) delete next[x];
    if (idx != null) next[k] = idx;
    setAssign(next);
    if (KEYS.every((x) => next[x] != null)) update({ abilities: Object.fromEntries(KEYS.map((x) => [x, pool[next[x]!]])) as Character['abilities'] });
  };
  const suggest = () => {
    const s = STANDARD_BY_CLASS[className];
    if (!s) return;
    const used = new Set<number>();
    const next = Object.fromEntries(
      KEYS.map((k) => {
        const i = STANDARD_ARRAY.findIndex((v, j) => v === s[k] && !used.has(j));
        used.add(i);
        return [k, i];
      }),
    ) as Record<Ability, number>;
    setAssign(next);
    update({ abilities: { ...s } });
  };
  // MdJ 2024 p. 38 : génération aléatoire, 4d6 en gardant les trois plus hauts, six fois
  const rollAll = () => {
    setRolls(
      Array.from({ length: 6 }, () => {
        const dice = [d6(), d6(), d6(), d6()];
        const total = dice.reduce((a, b) => a + b, 0) - Math.min(...dice);
        return { dice, total };
      }),
    );
    setAssign({});
  };
  const spent = KEYS.reduce((n, k) => n + (POINT_BUY_COST[c.abilities[k]] ?? 0), 0);
  const bump = (k: Ability, delta: number) => {
    const v = c.abilities[k] + delta;
    if (!(v in POINT_BUY_COST)) return;
    const cost = spent - POINT_BUY_COST[c.abilities[k]] + POINT_BUY_COST[v];
    if (cost > POINT_BUY_BUDGET) return;
    update({ abilities: { ...c.abilities, [k]: v } });
  };
  const switchTo = (m: Method) => {
    setMethod(m);
    setAssign({});
    if (m === 'points' && !inBuy) update({ abilities: { str: 8, dex: 8, con: 8, int: 8, wis: 8, cha: 8 } });
  };
  const bgBonus = bg?.effects.filter((e) => e.type === 'choix' && e.kind === 'bonus_caracteristiques') ?? [];

  return (
    <>
      <h3>Générez vos valeurs</h3>
      <p className="muted small">Trois méthodes (MdJ 2024 p. 38) ; le MJ peut en préférer une.</p>
      <div className="wizard-grid3">
        <button className={method === 'standard' ? 'on' : ''} onClick={() => switchTo('standard')}>
          Valeurs standard
          <small>15, 14, 13, 12, 10, 8</small>
        </button>
        <button className={method === 'points' ? 'on' : ''} onClick={() => switchTo('points')}>
          Acquisition par points
          <small>{POINT_BUY_BUDGET} points, valeurs de 8 à 15</small>
        </button>
        <button className={method === 'des' ? 'on' : ''} onClick={() => switchTo('des')}>
          Génération aléatoire
          <small>4d6, on garde les 3 plus hauts, six fois</small>
        </button>
      </div>

      {method === 'des' && (
        <div className="row">
          <button onClick={rollAll}>🎲 Lancer les dés</button>
          {rolls.length > 0 && (
            <span className="small">
              {rolls.map((r, i) => (
                <span key={i} className="wizard-roll" title={`Dés : ${r.dice.join(', ')} (le plus bas est retiré)`}>
                  {r.total}
                </span>
              ))}
            </span>
          )}
          <span className="muted small">Ou tapez vos valeurs directement sur la fiche complète, si vous lancez de vrais dés.</span>
        </div>
      )}
      {method === 'standard' && STANDARD_BY_CLASS[className] && (
        <button className="ghost small" onClick={suggest} title="Table Valeurs standard par classe (MdJ 2024 p. 38)">
          Répartition suggérée pour {className}
        </button>
      )}
      {method === 'points' && (
        <p className={spent > POINT_BUY_BUDGET ? 'warn small' : 'small'}>
          Points dépensés : <b>{spent}</b> / {POINT_BUY_BUDGET} (coûts : 8 = 0, 9 = 1, 10 = 2, 11 = 3, 12 = 4, 13 = 5, 14 = 7, 15 = 9)
        </p>
      )}

      <table className="wizard-abilities">
        <thead>
          <tr>
            <th>Caractéristique</th>
            <th>Valeur</th>
            <th>Historique</th>
            <th>Finale</th>
            <th>Mod.</th>
          </tr>
        </thead>
        <tbody>
          {ABILITY_LIST.map((a) => {
            const bonus = c.derived.abilityBonus[a.key] ?? 0;
            const final = c.derived.abilities[a.key];
            return (
              <tr key={a.key}>
                <td>{a.name}</td>
                <td>
                  {method === 'points' ? (
                    <span className="wizard-step">
                      <button className="ghost small" onClick={() => bump(a.key, -1)} disabled={c.abilities[a.key] <= 8}>
                        −
                      </button>
                      <b>{c.abilities[a.key]}</b>
                      <button className="ghost small" onClick={() => bump(a.key, 1)} disabled={c.abilities[a.key] >= 15}>
                        +
                      </button>
                    </span>
                  ) : (
                    <select value={assign[a.key] ?? ''} disabled={!pool.length} onChange={(e) => assignTo(a.key, e.target.value === '' ? undefined : Number(e.target.value))}>
                      <option value="">{assign[a.key] == null && pool.length ? '—' : c.abilities[a.key]}</option>
                      {pool.map((v, i) => (
                        <option key={i} value={i} disabled={Object.values(assign).includes(i) && assign[a.key] !== i}>
                          {v}
                        </option>
                      ))}
                    </select>
                  )}
                </td>
                <td>{bonus ? `+${bonus}` : ''}</td>
                <td>
                  <b>{final}</b>
                </td>
                <td>{signed(abilityMod(final))}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {method !== 'points' && pool.length > 0 && KEYS.some((k) => assign[k] == null) && (
        <p className="muted small">Attribuez chaque valeur à une caractéristique : la fiche change quand les six sont attribuées.</p>
      )}

      <h3>Ajustez les valeurs</h3>
      <p className="muted small">
        Selon l'historique : +2 à l'une de ses trois caractéristiques et +1 à une autre, ou +1 aux trois ; jamais au-dessus de 20 (MdJ 2024 p. 38).
      </p>
      {bg ? (
        <ChoiceFields c={c} src={{ sourceKind: 'historique', sourceId: bg.id }} effects={bgBonus} update={update} featCatalog={featCatalog} spells={spells} />
      ) : (
        <p className="warn small">Choisissez d'abord un historique (étape 2).</p>
      )}
    </>
  );
}

// ------------------------------------------------------------------ étape 5 : finaliser

function FinalStep({ c, update, info }: { c: Character; update: (patch: Partial<Character>) => void; info: ClassInfo | null }) {
  const base = info ? LEVEL1_HP[info.name] : undefined;
  const con = c.derived.mods.con;
  const hp1 = base != null ? Math.max(1, base + con) : null;
  const level = c.classes[0]?.level ?? 1;
  return (
    <>
      <h3>Nom et joueur</h3>
      <div className="row">
        <input value={c.name} onChange={(e) => update({ name: e.target.value })} placeholder="Nom du personnage" />
        <input value={c.playerName} onChange={(e) => update({ playerName: e.target.value })} placeholder="Joueur" />
      </div>
      <h3>Points de vie</h3>
      {hp1 != null ? (
        <p className="small">
          Niveau 1 : {base} + modificateur de Constitution ({signed(con)}) = <b>{hp1} PV</b> (MdJ 2024 p. 40).{' '}
          {level === 1 ? (
            c.hpMax !== hp1 && (
              <button className="ghost small" onClick={() => update({ hpMax: hp1, hpCurrent: null })}>
                Appliquer ({hp1} PV)
              </button>
            )
          ) : (
            <span className="muted">Personnage de niveau {level} : les PV des niveaux suivants se saisissent sur la fiche (PV max actuel : {c.hpMax}).</span>
          )}
        </p>
      ) : (
        <p className="warn small">Choisissez une classe (étape 1).</p>
      )}
      <h3>Valeurs calculées</h3>
      <p className="small">
        Jets de sauvegarde, compétences, Perception passive ({c.derived.passivePerception}), Initiative ({signed(c.derived.initiative)}), CA ({c.ac}) et Vitesse (
        {String(c.speedM).replace('.', ',')} m) se calculent seuls (MdJ 2024 p. 40).
      </p>
      <SpellProgression c={c} update={update} />
      <p className="muted small">
        Équipement de départ : le choix A ou B est noté, mais les objets et les pièces se saisissent encore à la main dans la fiche (section Équipement).
      </p>
    </>
  );
}
