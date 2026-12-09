// Aptitudes de classe d'un personnage (MdJ 2024 ch. 3) : celles de son niveau de classe, leurs choix (Manifestations
// occultes, sorts d'arcanum…) et le texte des options choisies. Calculé d'après le catalogue, rien n'est recopié.

import type { Character, CharacterClass, ClassFeature, ClassInfo, FeatInfo, SpellSummary, TraitEffect } from '../shared/types';
import { BookRef } from './BookRef';
import { ChoiceFields, answerOf, missingChoices, type Choice } from './ChoiceFields';

const paragraphs = (text: string) =>
  text.split('\n').map((line, j) => {
    const m = /^([^.]{2,45}?)\. (.*)$/.exec(line);
    return (
      <p key={j} className="small">
        {m && j > 0 ? (
          <>
            <b>{m[1]}.</b> {m[2]}
          </>
        ) : (
          line
        )}
      </p>
    );
  });

export function ClassFeaturesPanel({ c, k, info, update, featCatalog, spells, onlyLevel }: {
  c: Character;
  k: CharacterClass;
  info: ClassInfo;
  update: (patch: Partial<Character>) => void;
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
  onlyLevel?: number; // montée de niveau : seulement les aptitudes obtenues à ce niveau de classe
}) {
  const own = info.features.filter((f) => !f.subclassId || f.subclassId === k.subclassId);
  const aptitudes = own.filter((f) => f.kind === 'aptitude');
  if (!aptitudes.length) return null;
  const options = own.filter((f) => f.kind === 'option').sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const src = { sourceKind: 'classe', sourceId: info.id } as const;
  const got = aptitudes.filter((f) => (onlyLevel != null ? f.level === onlyLevel : f.level <= k.level));
  if (onlyLevel != null && !got.length) return <p className="muted small">Pas de nouvelle aptitude de {info.name} au niveau {onlyLevel}.</p>;
  const next = aptitudes.find((f) => f.level > k.level);

  /** Choix de l'aptitude ouverts à ce niveau ; options limitées à celles dont le niveau requis est atteint. */
  const openChoices = (f: ClassFeature): TraitEffect[] =>
    f.effects
      .filter((e) => e.type !== 'choix' || ((e.minLevel ?? 1) <= k.level && (!e.onlyIf || answerOf(c, src, e.onlyIf.key) === e.onlyIf.value)))
      .map((e) => {
        if (e.type !== 'choix' || e.kind !== 'option') return e;
        const chosen = [answerOf(c, src, e.key)].flat().map(String);
        const ok = options.filter((o) => o.group === e.optionGroup && (o.level <= k.level || chosen.includes(o.name)));
        return {
          ...e,
          options: ok.map((o) => o.name),
          optionLabels: ok.map((o) => (o.prerequisite ? `${o.name} (${o.prerequisite})` : o.name)),
        };
      });
  const missing = got.some((f) => missingChoices(c, src, openChoices(f)));

  /** Options choisies dans un groupe (toutes les clés de l'aptitude). */
  const chosenOptions = (f: ClassFeature) =>
    openChoices(f)
      .filter((e): e is Choice => e.type === 'choix' && e.kind === 'option')
      .flatMap((e) => [answerOf(c, src, e.key)].flat().filter((v): v is string => typeof v === 'string'))
      .map((name) => options.find((o) => o.name === name))
      .filter((o): o is ClassFeature => !!o);

  return (
    <details className="cs-feat cs-race" open={missing || onlyLevel != null}>
      <summary>
        <b>
          Aptitudes · {info.name} {k.level}
        </b>
        <span className="muted small">
          {' '}
          · {got.length} aptitude{got.length > 1 ? 's' : ''}
          {got
            .flatMap((f) => f.effects)
            .map((e) => (e.type === 'echelle' ? ` · ${e.label} ${e.values[Math.min(20, Math.max(1, k.level)) - 1]}` : ''))
            .join('')}
        </span>
        {missing && <span className="warn small"> · choix à faire</span>}
      </summary>
      {got.map((f) => {
        const effects = openChoices(f);
        const picked = chosenOptions(f);
        const todo = missingChoices(c, src, effects);
        return (
          <details key={f.id} className="cs-feat" open={todo}>
            <summary>
              <b>{f.name}</b> <span className="muted small">· niv. {f.level}{f.subclassId ? ` · ${k.subclass}` : ''}</span>
              {todo && <span className="warn small"> · choix à faire</span>}
            </summary>
            {paragraphs(f.description)}
            {f.effects.some((e) => e.type === 'echelle') && (
              <ul className="small cs-effects">
                {f.effects.map((e, j) =>
                  e.type === 'echelle' ? (
                    <li key={j}>
                      {e.label} au niveau {k.level} : <b>{e.values[Math.min(20, Math.max(1, k.level)) - 1]}</b>
                    </li>
                  ) : null,
                )}
              </ul>
            )}
            <ChoiceFields c={c} src={src} effects={effects} update={update} featCatalog={featCatalog} spells={spells} />
            {picked.map((o) => (
              <div key={o.id} className="cs-option">
                <p className="small">
                  <b>{o.name}</b>
                  {o.prerequisite && <span className="muted"> · prérequis : {o.prerequisite}</span>}
                  {o.level > k.level && <span className="warn"> · niveau {o.level} requis</span>}
                </p>
                {paragraphs(o.description)}
                <p>
                  <BookRef source={o.source} />
                </p>
              </div>
            ))}
            <p>
              <BookRef source={f.source} />
            </p>
          </details>
        );
      })}
      {next && (
        <p className="muted small">
          Prochaine aptitude : {next.name} (niveau {next.level} de {info.name})
        </p>
      )}
    </details>
  );
}
