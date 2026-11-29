import { useEffect, useState } from 'react';
import type { Spell } from '../shared/types';

/** « niveau 1 - évocation », « sort mineur - évocation » (+ rituel) */
function levelLine(sp: Spell): string {
  const lvl = sp.level === 0 ? 'sort mineur' : `niveau ${sp.level}`;
  return [lvl, sp.school].filter(Boolean).join(' - ') + (sp.ritual ? ' (rituel)' : '');
}

/** Fiche d'un sort, à côté de la fiche de la créature (écran MJ). */
export function SpellCard({ spellId, onClose }: { spellId: string; onClose: () => void }) {
  const [spell, setSpell] = useState<Spell | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSpell(null);
    setError(null);
    fetch(`/api/spells/${encodeURIComponent(spellId)}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then(setSpell)
      .catch((e: Error) => setError(e.message));
  }, [spellId]);

  return (
    <aside className="spell-card">
      <header className="sb-header">
        <div>
          <h2>{spell?.name ?? '…'}</h2>
          {spell && <p className="sb-sub">{levelLine(spell)}</p>}
        </div>
        <button className="ghost" onClick={onClose} aria-label="Fermer le sort">
          ✕
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      {spell && (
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
          <p className="spell-text">{spell.description}</p>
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
      )}
    </aside>
  );
}
