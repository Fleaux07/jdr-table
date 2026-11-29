import type { Spell } from '../shared/types';

/** « niveau 1 - évocation », « sort mineur - évocation » (+ rituel) */
export function spellLevelLine(sp: Spell): string {
  const lvl = sp.level === 0 ? 'sort mineur' : `niveau ${sp.level}`;
  return [lvl, sp.school].filter(Boolean).join(' - ') + (sp.ritual ? ' (rituel)' : '');
}

/** Le texte d'un sort, comme sur une fiche de sort (écran MJ et téléphone des joueurs). */
export function SpellText({ spell }: { spell: Spell }) {
  return (
    <div className="statblock">
      <hr />
      <p className="sb-line">
        <b>Temps d'incantation :</b> {spell.castingTime || '—'}
      </p>
      <p className="sb-line">
        <b>Portée :</b> {spell.range || '—'}
      </p>
      <p className="sb-line">
        <b>Composantes :</b> {spell.components || '—'}
      </p>
      <p className="sb-line">
        <b>Durée :</b> {spell.concentration ? 'concentration, ' : ''}
        {spell.duration || '—'}
      </p>
      <hr />
      {spell.description ? <p className="spell-text">{spell.description}</p> : <p className="muted">Description à venir.</p>}
      {spell.higherLevels && (
        <p className="spell-text">
          <b>
            <i>Aux niveaux supérieurs.</i>
          </b>{' '}
          {spell.higherLevels}
        </p>
      )}
      {(spell.nameEn || spell.source) && (
        <p className="muted small">
          {spell.nameEn && `VO : ${spell.nameEn}`}
          {spell.nameEn && spell.source && ' · '}
          {spell.source && `Source : ${spell.source}`}
        </p>
      )}
    </div>
  );
}
