import { useEffect, useRef, useState } from 'react';
import { SpellText, spellLevelLine } from '../character/SpellText';
import type { Spell } from '../shared/types';

/** Fiche d'un sort sur le téléphone (même mise en page que pour le MJ), avec « Lancer » si possible. */
export function PhoneSpellCard({
  code,
  spellId,
  onClose,
  onCast,
}: {
  code: string;
  spellId: string;
  onClose: () => void;
  onCast?: () => void;
}) {
  const [spell, setSpell] = useState<Spell | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSpell(null);
    setError(null);
    fetch(`/api/sheet/${encodeURIComponent(code)}/spells/${encodeURIComponent(spellId)}`)
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then(setSpell)
      .catch((e: Error) => setError(e.message));
  }, [code, spellId]);

  // Bouton « retour » du téléphone : ferme la fiche au lieu de quitter la page.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    history.pushState({ spell: spellId }, '');
    const onBack = () => closeRef.current();
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [spellId]);
  const close = () => history.back();

  return (
    <div className="ph-spell-sheet" onClick={(e) => e.target === e.currentTarget && close()}>
      <article className="ph-spell-card">
        <header className="sb-header">
          <div>
            <h2>{spell?.name ?? '…'}</h2>
            {spell && <p className="sb-sub">{spellLevelLine(spell)}</p>}
          </div>
          <button className="ghost" onClick={close} aria-label="Fermer">
            ✕
          </button>
        </header>
        {error && <p className="error">{error}</p>}
        {!spell && !error && <p className="muted">Chargement…</p>}
        {spell && <SpellText spell={spell} />}
        {onCast && (
          <button
            className="ph-validate"
            onClick={() => {
              history.back(); // retire l'entrée « fiche du sort » de l'historique
              onCast();
            }}
          >
            ✨ Lancer {spell?.name ?? ''}
          </button>
        )}
      </article>
    </div>
  );
}
