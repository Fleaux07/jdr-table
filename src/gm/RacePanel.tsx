// Espèce du personnage (MdJ 2024 p. 177, 186-197) : taille, variante (héritage, lignage…), traits par niveau et
// choix demandés par les traits. Les traits viennent du catalogue (seed.ts) ; la fiche enregistre seulement les choix.

import { ABILITY_LIST } from '../character/common';
import { BookRef } from './BookRef';
import { ChoiceFields, missingChoices } from './ChoiceFields';
import {
  SIZE_LABELS,
  SKILLS,
  type Ability,
  type Character,
  type CreatureSize,
  type FeatInfo,
  type RaceInfo,
  type SkillKey,
  type SpellSummary,
  type TraitEffect,
} from '../shared/types';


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
      return [`Sort : ${e.spell}`, e.alwaysPrepared && 'toujours préparé', e.freeCast === 'rituel' ? 'uniquement comme rituel' : e.freeCast && `1 fois sans emplacement / ${RECHARGE[e.freeCast]}`]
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

export function RacePanel({ c, race, featCatalog, spells, update }: {
  c: Character;
  race: RaceInfo;
  featCatalog: FeatInfo[];
  spells: SpellSummary[];
  update: (patch: Partial<Character>) => void;
}) {
  const level = c.derived.level;
  const variant = race.variants.find((v) => v.id === c.raceVariantId);
  const traits = race.traits.filter((t) => !t.variantId || t.variantId === c.raceVariantId);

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
        const missing = !locked && missingChoices(c, { sourceKind: 'race_trait', sourceId: t.id }, t.effects);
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
            <ChoiceFields c={c} src={{ sourceKind: 'race_trait', sourceId: t.id }} effects={t.effects} update={update} featCatalog={featCatalog} spells={spells} />
            <p><BookRef source={t.source} /></p>
          </details>
        );
      })}
    </div>
  );
}
