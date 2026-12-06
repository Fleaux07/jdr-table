// Espèce du personnage (MdJ 2024 p. 177, 186-197) : taille, variante (héritage, lignage…), traits par niveau et
// choix demandés par les traits. Les traits viennent du catalogue (seed.ts) ; la fiche enregistre seulement les choix.

import { ABILITY_LIST } from '../character/common';
import { BookRef } from './BookRef';
import {
  SIZE_LABELS,
  SKILLS,
  type Ability,
  type Character,
  type CharacterChoice,
  type CreatureSize,
  type FeatInfo,
  type RaceInfo,
  type RaceTrait,
  type SkillKey,
  type TraitEffect,
} from '../shared/types';

type Choice = Extract<TraitEffect, { type: 'choix' }>;

const abilityName = (k: string) => ABILITY_LIST.find((a) => a.key === k)?.name ?? k;
const RECHARGE: Record<'repos_court' | 'repos_long', string> = { repos_court: 'Repos court ou long', repos_long: 'Repos long' };

/** Ce qu'un effet apporte, en une ligne (les choix sont affichés à part, comme des champs). */
function effectText(e: TraitEffect): string | null {
  switch (e.type) {
    case 'vision_noir':
      return `Vision dans le noir : ${e.m} m`;
    case 'resistance':
      return `Résistance : dégâts ${e.damage}`;
    case 'vitesse':
      return `Vitesse : ${String(e.m).replace('.', ',')} m`;
    case 'vol':
      return 'Vitesse de vol = Vitesse';
    case 'maitrise':
      return `Maîtrise : ${e.kind === 'competence' ? SKILLS[e.key as SkillKey]?.label ?? e.key : e.key}`;
    case 'sort':
      return [`Sort : ${e.spell}`, e.alwaysPrepared && 'toujours préparé', e.freeCast && `1 fois sans emplacement / ${RECHARGE[e.freeCast]}`]
        .filter(Boolean)
        .join(' · ');
    case 'utilisations':
      return `${e.uses === 'maitrise' ? 'Bonus de maîtrise' : e.uses} utilisation(s) / ${RECHARGE[e.recharge]}`;
    case 'avantage_sauvegarde':
      return `Avantage aux sauvegardes : ${ABILITY_LIST.some((a) => a.key === e.against) ? abilityName(e.against) : `état ${e.against}`}`;
    case 'initiative':
      return `Initiative + ${e.bonus === 'maitrise' ? 'bonus de maîtrise' : e.bonus}`;
    case 'zone_sauvegarde':
      return `Lançable du téléphone : ${e.shapes.map((s) => `${s.shape === 'cone' ? 'Cône' : s.shape === 'ligne' ? 'Ligne' : s.shape} ${String(s.m).replace('.', ',')} m`).join(' ou ')} · JS ${abilityName(e.save)} · dégâts de ${e.damageType}`;
    case 'pv_max_par_niveau':
      return `PV max + ${e.n} par niveau`;
    default:
      return null;
  }
}

export function RacePanel({ c, race, featCatalog, update }: {
  c: Character;
  race: RaceInfo;
  featCatalog: FeatInfo[];
  update: (patch: Partial<Character>) => void;
}) {
  const level = c.derived.level;
  const variant = race.variants.find((v) => v.id === c.raceVariantId);
  const traits = race.traits.filter((t) => !t.variantId || t.variantId === c.raceVariantId);

  const answer = (t: RaceTrait, key: string) => c.choices.find((x) => x.sourceKind === 'race_trait' && x.sourceId === t.id && x.key === key)?.value;
  const setAnswer = (t: RaceTrait, key: string, value: unknown) => {
    const rest = c.choices.filter((x) => !(x.sourceKind === 'race_trait' && x.sourceId === t.id && x.key === key));
    const empty = value === '' || (Array.isArray(value) && value.every((v) => !v));
    update({ choices: empty ? rest : [...rest, { sourceKind: 'race_trait', sourceId: t.id, key, value } satisfies CharacterChoice] });
  };

  /** Les valeurs possibles d'un choix : [valeur, libellé] ; null = saisie libre. */
  const optionsOf = (e: Choice): [string, string][] | null => {
    switch (e.kind) {
      case 'caracteristique':
        return (e.options.length ? e.options : ABILITY_LIST.map((a) => a.key)).map((k) => [k, abilityName(k as Ability)]);
      case 'competence':
        return (e.options.length ? e.options : Object.keys(SKILLS)).map((k) => [k, SKILLS[k as SkillKey]?.label ?? k]);
      case 'don':
        return featCatalog.filter((f) => !e.featCategory || f.category === e.featCategory).map((f) => [f.id, f.name]);
      default:
        return null;
    }
  };

  const choiceField = (t: RaceTrait, e: Choice) => {
    const raw = answer(t, e.key);
    const values = Array.isArray(raw) ? raw.map(String) : raw != null ? [String(raw)] : [];
    const opts = optionsOf(e);
    const set = (i: number, v: string) => {
      if (e.count === 1) return setAnswer(t, e.key, v);
      const next = Array.from({ length: e.count }, (_, j) => (j === i ? v : values[j] ?? '')).filter(Boolean);
      setAnswer(t, e.key, next);
    };
    return (
      <label key={e.key} className="cs-field">
        <span>{e.label}</span>
        {Array.from({ length: e.count }, (_, i) =>
          opts ? (
            <select key={i} value={values[i] ?? ''} onChange={(ev) => set(i, ev.target.value)} className={values[i] ? '' : 'warn'}>
              <option value="">— à choisir —</option>
              {opts.map(([v, l]) => (
                <option key={v} value={v} disabled={values.includes(v) && values[i] !== v}>
                  {l}
                </option>
              ))}
            </select>
          ) : (
            <input key={i} defaultValue={values[i] ?? ''} onBlur={(ev) => ev.target.value !== (values[i] ?? '') && set(i, ev.target.value)} />
          ),
        )}
      </label>
    );
  };

  return (
    <div className="cs-race">
      <p className="muted small">
        {race.creatureType} · Vitesse {String(race.speedM).replace('.', ',')} m · <BookRef source={race.source} />
      </p>
      <div className="cs-grid">
        {race.sizes.length > 1 && (
          <label className="cs-field">
            <span>Taille</span>
            <select value={c.size ?? race.sizes[0]} onChange={(e) => update({ size: e.target.value as CreatureSize })}>
              {race.sizes.map((s) => (
                <option key={s} value={s}>
                  {SIZE_LABELS[s]}
                </option>
              ))}
            </select>
          </label>
        )}
        {race.variants.length > 0 && (
          <label className="cs-field">
            <span>{race.variantLabel || 'Variante'}</span>
            <select value={c.raceVariantId ?? ''} onChange={(e) => update({ raceVariantId: e.target.value || null })} className={variant ? '' : 'warn'}>
              <option value="">— à choisir —</option>
              {race.variants.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.name}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {variant?.description && <p className="muted small">{variant.description}</p>}
      {traits.map((t) => {
        const locked = t.minLevel > level;
        const choices = t.effects.filter((e): e is Choice => e.type === 'choix');
        const missing = !locked && choices.some((e) => answer(t, e.key) == null);
        const lines = t.effects.map(effectText).filter((x): x is string => !!x);
        return (
          <details key={t.id} className={`cs-feat${locked ? ' locked' : ''}`} open={missing}>
            <summary>
              <b>{t.name}</b>
              {t.minLevel > 1 && <span className="muted small"> · niveau {t.minLevel}{locked ? ' (pas encore)' : ''}</span>}
              {missing && <span className="warn small"> · choix à faire</span>}
            </summary>
            {t.description.split('\n').map((line, k) => {
              // « Intitulé. texte » (options d'un trait) : intitulé en gras, comme dans le livre
              const m = k > 0 ? /^([^.]{2,40}?)\. (.*)$/.exec(line) : null;
              return <p key={k} className="small">{m ? <><b>{m[1]}.</b> {m[2]}</> : line}</p>;
            })}
            {lines.length > 0 && (
              <ul className="small cs-effects">
                {lines.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
            {choices.length > 0 && <div className="cs-grid">{choices.map((e) => choiceField(t, e))}</div>}
            <p><BookRef source={t.source} /></p>
          </details>
        );
      })}
    </div>
  );
}
