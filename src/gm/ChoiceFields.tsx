// Les choix déclarés par le catalogue (traits d'espèce, historique, dons) : un champ par choix. La réponse est
// enregistrée dans Character.choices ; le serveur la vérifie (checkChoice) et ignore ce qui ne convient pas.

import { useEffect, useState } from 'react';
import { ABILITY_LIST } from '../character/common';
import {
  SKILLS,
  type Ability,
  type Character,
  type CharacterChoice,
  type FeatInfo,
  type SkillKey,
  type SpellSummary,
  type TraitEffect,
} from '../shared/types';

export type Choice = Extract<TraitEffect, { type: 'choix' }>;
type Source = Pick<CharacterChoice, 'sourceKind' | 'sourceId'>;

const abilityName = (k: string) => ABILITY_LIST.find((a) => a.key === k)?.name ?? k;

/** Réponse enregistrée d'une source à un choix. */
export function answerOf(c: Character, src: Source, key: string): unknown {
  return c.choices.find((x) => x.sourceKind === src.sourceKind && x.sourceId === src.sourceId && x.key === key)?.value;
}

/** Les choix d'une source qui n'ont pas encore de réponse. */
export function missingChoices(c: Character, src: Source, effects: TraitEffect[]): boolean {
  return effects.some((e) => e.type === 'choix' && answerOf(c, src, e.key) == null);
}

/**
 * Les champs des choix d'une source. `locked` : réponses imposées par la source (liste de sorts de l'Initié à la
 * magie d'un Acolyte) : affichées, pas modifiables.
 */
export function ChoiceFields({ c, src, effects, update, featCatalog, spells, locked = {} }: {
  c: Character;
  src: Source;
  effects: TraitEffect[];
  update: (patch: Partial<Character>) => void;
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
  locked?: Record<string, unknown>;
}) {
  const choices = effects.filter((e): e is Choice => e.type === 'choix');
  if (!choices.length) return null;

  const answer = (key: string) => (key in locked ? locked[key] : answerOf(c, src, key));
  const setAnswer = (key: string, value: unknown) => {
    const rest = c.choices.filter((x) => !(x.sourceKind === src.sourceKind && x.sourceId === src.sourceId && x.key === key));
    const empty = value === '' || (Array.isArray(value) && value.every((v) => !v));
    update({ choices: empty ? rest : [...rest, { ...src, key, value }] });
  };

  /** Les valeurs possibles : [valeur, libellé] ; null = saisie libre. */
  const optionsOf = (e: Choice): [string, string][] | null => {
    switch (e.kind) {
      case 'caracteristique':
        return (e.options.length ? e.options : ABILITY_LIST.map((a) => a.key)).map((k) => [k, abilityName(k as Ability)]);
      case 'competence':
        return (e.options.length ? e.options : Object.keys(SKILLS)).map((k) => [k, SKILLS[k as SkillKey]?.label ?? k]);
      case 'don':
        return featCatalog.filter((f) => !e.featCategory || f.category === e.featCategory).map((f) => [f.id, f.name]);
      case 'sort': {
        // Sorts du niveau demandé, de la liste choisie dans le même don (Initié à la magie, MdJ 2024 p. 201)
        const list = e.spellList ?? (e.spellListFrom ? answer(e.spellListFrom) : null);
        if (e.spellListFrom && typeof list !== 'string') return [];
        return spells
          .filter((s) => (e.spellLevel == null || s.level === e.spellLevel) && (!list || s.classes.toLowerCase().split(/\s*,\s*/).includes(String(list).toLowerCase())))
          .map((s) => [s.name, s.name]);
      }
      default:
        return e.options.length ? e.options.map((o, i) => [o, e.optionLabels?.[i] ?? o]) : null;
    }
  };

  const field = (e: Choice) => {
    const raw = answer(e.key);
    const values = Array.isArray(raw) ? raw.map(String) : raw != null ? [String(raw)] : [];
    const isLocked = e.key in locked;
    if (e.kind === 'bonus_caracteristiques') return <AbilityBonus key={e.key} e={e} values={values} onChange={(v) => setAnswer(e.key, v)} />;
    const opts = optionsOf(e);
    const set = (i: number, v: string) => {
      if (e.count === 1) return setAnswer(e.key, v);
      setAnswer(e.key, Array.from({ length: e.count }, (_, j) => (j === i ? v : values[j] ?? '')).filter(Boolean));
    };
    return (
      <label key={e.key} className={`cs-field${e.optionLabels ? ' wide' : ''}`}>
        <span>{e.label}</span>
        {e.kind === 'sort' && opts?.length === 0 && <small className="muted">choisis d'abord la liste de sorts</small>}
        {Array.from({ length: e.count }, (_, i) =>
          opts ? (
            <select
              key={i}
              value={values[i] ?? ''}
              disabled={isLocked}
              title={isLocked ? 'Imposé par la source (historique)' : undefined}
              onChange={(ev) => set(i, ev.target.value)}
              className={values[i] ? '' : 'warn'}
            >
              <option value="">— à choisir —</option>
              {values[i] && !opts.some(([v]) => v === values[i]) && <option value={values[i]}>{values[i]}</option>}
              {opts.map(([v, l]) => (
                <option key={v} value={v} disabled={values.includes(v) && values[i] !== v}>
                  {l}
                </option>
              ))}
            </select>
          ) : (
            <input
              key={`${i}-${values[i] ?? ''}`}
              defaultValue={values[i] ?? ''}
              className={values[i] ? '' : 'warn'}
              placeholder="à écrire"
              onBlur={(ev) => ev.target.value.trim() !== (values[i] ?? '') && set(i, ev.target.value.trim())}
            />
          ),
        )}
      </label>
    );
  };

  return <div className="cs-grid">{choices.map(field)}</div>;
}

/**
 * Valeurs de caractéristique d'un historique (MdJ 2024 p. 177) : +2 à l'une et +1 à une autre, ou +1 aux trois.
 * Réponse : ["wis:2", "cha:1"] ou ["int:1", "wis:1", "cha:1"].
 */
function AbilityBonus({ e, values, onChange }: { e: Choice; values: string[]; onChange: (v: string[] | '') => void }) {
  const parts = values.map((v) => v.split(':') as [string, string]);
  const mode = parts.length === 3 ? 'trois' : parts.length ? 'deux' : '';
  // Brouillon : le choix n'est enregistré qu'une fois les deux caractéristiques choisies
  const saved2 = mode === 'deux' ? parts.find(([, n]) => n === '2')?.[0] ?? '' : '';
  const saved1 = mode === 'deux' ? parts.find(([, n]) => n === '1')?.[0] ?? '' : '';
  const [plus2, setPlus2] = useState(saved2);
  const [plus1, setPlus1] = useState(saved1);
  useEffect(() => {
    setPlus2(saved2);
    setPlus1(saved1);
  }, [saved2, saved1]);
  const setTwo = (a2: string, a1: string) => {
    setPlus2(a2);
    setPlus1(a1);
    if (a2 && a1 && a2 !== a1) onChange([`${a2}:2`, `${a1}:1`]);
    else if (mode) onChange('');
  };
  const opts = (except: string) =>
    e.options.map((k) => (
      <option key={k} value={k} disabled={k === except}>
        {abilityName(k)}
      </option>
    ));
  return (
    <label className="cs-field wide">
      <span>{e.label}</span>
      <select
        value={mode}
        className={mode ? '' : 'warn'}
        onChange={(ev) => (ev.target.value === 'trois' ? onChange(e.options.map((k) => `${k}:1`)) : onChange(''))}
      >
        <option value="">— à choisir —</option>
        <option value="deux">+2 à l'une, +1 à une autre</option>
        <option value="trois">+1 aux trois ({e.options.map(abilityName).join(', ')})</option>
      </select>
      {mode !== 'trois' && (
        <>
          <select value={plus2} onChange={(ev) => setTwo(ev.target.value, plus1)} className={plus2 ? '' : 'warn'} title="+2">
            <option value="">+2 : …</option>
            {opts(plus1)}
          </select>
          <select value={plus1} onChange={(ev) => setTwo(plus2, ev.target.value)} className={plus1 ? '' : 'warn'} title="+1">
            <option value="">+1 : …</option>
            {opts(plus2)}
          </select>
        </>
      )}
      <small className="muted">Ajouté aux valeurs de la fiche · aucune valeur au-dessus de 20</small>
    </label>
  );
}
