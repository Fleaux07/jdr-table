import type { Spell } from '../shared/types';

/** « niveau 1 - évocation », « sort mineur - transmutation (Barde, Magicien) » (+ rituel) */
export function spellLevelLine(sp: Spell): string {
  const lvl = sp.level === 0 ? 'sort mineur' : `niveau ${sp.level}`;
  return [lvl, sp.school].filter(Boolean).join(' - ') + (sp.ritual ? ' (rituel)' : '') + (sp.classes ? ` (${sp.classes})` : '');
}

/** « Emplacement de niveau supérieur. Vous pouvez… » → l'intitulé du texte ; sinon « Aux niveaux supérieurs. » */
function splitHigherLevels(text: string): { label: string; body: string } {
  const m = /^(Emplacement de niveau supérieur|Emplacements de niveau supérieur|Aux niveaux supérieurs|Amélioration de sort mineur)\.\s*/i.exec(text);
  return m ? { label: m[1] + '.', body: text.slice(m[0].length) } : { label: 'Aux niveaux supérieurs.', body: text };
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
        <b>Durée :</b> {spell.concentration ? 'Concentration, ' : ''}
        {spell.duration || '—'}
      </p>
      <hr />
      {spell.description ? (
        spell.description.split('\n').map((para, i) => {
          // « Approche. La cible… » : un intitulé court (1 à 4 mots) en début de paragraphe → en gras italique.
          const m = /^([A-ZÀ-ÖØ-Ý][^.\s]*(?:\s[^.\s]+){0,3})\.\s+/.exec(para);
          return (
            <p key={i} className="spell-text">
              {m && m[1].length <= 30 ? (
                <>
                  <b>
                    <i>{m[1]}.</i>
                  </b>{' '}
                  {para.slice(m[0].length)}
                </>
              ) : (
                para
              )}
            </p>
          );
        })
      ) : (
        <p className="muted">Description à venir.</p>
      )}
      {spell.higherLevels && (
        <p className="spell-text">
          <b>
            <i>{splitHigherLevels(spell.higherLevels).label}</i>
          </b>{' '}
          {splitHigherLevels(spell.higherLevels).body}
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
