import { useEffect, useRef } from 'react';
import { ItemDetailsText, itemDetailsLine } from '../character/ItemCard';
import { CHARGE_RECHARGE_LABELS, type CharacterItem, type ClientMessage } from '../shared/types';

/**
 * Fiche d'un objet de l'inventaire sur le téléphone. Objet non identifié (MdJ 2024 p. 232) : le serveur n'envoie que ce
 * que le MJ a écrit. Charges : le joueur les dépense ici (le serveur borne entre 0 et le maximum).
 */
export function PhoneItemCard({ it, send, onClose }: { it: CharacterItem; send: (m: ClientMessage) => void; onClose: () => void }) {
  // Bouton « retour » du téléphone : ferme la fiche au lieu de quitter la page.
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  useEffect(() => {
    history.pushState({ item: it.id }, '');
    const onBack = () => closeRef.current();
    window.addEventListener('popstate', onBack);
    return () => window.removeEventListener('popstate', onBack);
  }, [it.id]);
  const close = () => history.back();
  const unknown = it.identified === false;
  const ch = it.charges;
  const left = ch ? ch.max - ch.used : 0;
  const line = it.info ? itemDetailsLine(it.info) : '';

  return (
    <div className="ph-spell-sheet" onClick={(e) => e.target === e.currentTarget && close()}>
      <article className="ph-spell-card">
        <header className="sb-header">
          <div>
            <h2>
              {it.quantity !== 1 && `${it.quantity}× `}
              {unknown ? 'Objet non identifié' : it.name}
            </h2>
            {line && <p className="sb-sub">{line}</p>}
          </div>
          <button className="ghost" onClick={close} aria-label="Fermer">
            ✕
          </button>
        </header>
        {unknown ? (
          <>
            {(it.unidentifiedText ?? it.name).split(/\r?\n/).map((l, i) => (l.trim() ? <p key={i}>{l}</p> : null))}
            <p className="muted small">Tu ne connais pas encore ses propriétés : le MJ te le dira (sort Identification, ou un Repos court à l'étudier).</p>
          </>
        ) : (
          <>
            {it.attuned && <p className="ph-pill">✨ harmonisé</p>}
            {it.equipped && <p className="ph-pill">équipé</p>}
            {ch && (
              <div className="ph-item-charges">
                <b>
                  ⚡ Charges : {left}/{ch.max}
                </b>{' '}
                <small>· {CHARGE_RECHARGE_LABELS[ch.recharge]}</small>
                <div className="ph-res-btns">
                  <button className="ph-res-undo" disabled={ch.used === 0} onClick={() => send({ type: 'item/charge', itemId: it.id, amount: -1 })} title="Rendre 1 (erreur)">
                    ↩
                  </button>
                  <button className="ph-cast-btn ph-res-use" disabled={left === 0} onClick={() => send({ type: 'item/charge', itemId: it.id, amount: 1 })}>
                    {left === 0 ? 'Épuisé' : 'Dépenser 1 charge'}
                  </button>
                </div>
              </div>
            )}
            {it.info ? <ItemDetailsText info={it.info} weightKg={it.weightKg} /> : <p className="muted">Pas de fiche pour cet objet.</p>}
            {it.notes && <p className="muted small">Note : {it.notes}</p>}
          </>
        )}
      </article>
    </div>
  );
}
