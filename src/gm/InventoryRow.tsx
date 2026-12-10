// Ligne de l'inventaire sur la fiche du MJ : quantité, nom, équipé ; ▸ déplie la fiche de l'objet et ses réglages
// d'objet magique (identifié, harmonisé, charges).

import { useState } from 'react';
import { ItemBadges, ItemDetailsText, itemDetailsLine } from '../character/ItemCard';
import { CHARGE_RECHARGE_LABELS, MAX_ATTUNED, type CharacterItem, type ItemCharges } from '../shared/types';

export function InventoryRow({
  it,
  set,
  attunedCount,
  nameInput,
}: {
  it: CharacterItem;
  set: (patch: Partial<CharacterItem>) => void;
  attunedCount: number; // objets harmonisés sur la fiche (celui-ci compris)
  nameInput: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const toNum = (v: string) => Math.max(0, Math.round(Number(v) || 0));
  const charges = it.charges ?? null;
  const setCharges = (patch: Partial<ItemCharges>) => set({ charges: { ...(charges ?? { max: 1, used: 0, recharge: 'aube' }), ...patch } });
  const needsAttunement = !!it.info?.attunement;
  return (
    <>
      <button className="ghost cs-fold" onClick={() => setOpen(!open)} title={open ? 'Replier' : "Fiche de l'objet et réglages d'objet magique"}>
        {open ? '▾' : '▸'}
      </button>
      <input type="number" className="tiny" min={0} value={it.quantity} onChange={(e) => set({ quantity: toNum(e.target.value) })} title="Quantité" />
      {nameInput}
      <ItemBadges it={it} />
      <label className="inline" title="Équipé / porté">
        <input type="checkbox" checked={it.equipped} onChange={(e) => set({ equipped: e.target.checked })} />
        équipé
      </label>
      {open && (
        <div className="full inv-detail">
          {it.info && (itemDetailsLine(it.info) ? <p className="sb-sub">{itemDetailsLine(it.info)}</p> : null)}
          {it.info ? <ItemDetailsText info={it.info} weightKg={it.weightKg} /> : <p className="muted small">Enregistre la fiche pour lire la fiche du compendium.</p>}
          <div className="inv-magic">
            <label className="inline" title="MdJ 2024 p. 232 : sans identification, le joueur ne connaît pas les propriétés de l'objet">
              <input type="checkbox" checked={it.identified !== false} onChange={(e) => set({ identified: e.target.checked })} /> identifié
            </label>
            {it.identified === false && (
              <input
                className="grow"
                placeholder="Ce que voit le joueur (ex. Une épée qui luit faiblement)"
                value={it.unidentifiedText ?? ''}
                onChange={(e) => set({ unidentifiedText: e.target.value })}
              />
            )}
            <label
              className="inline"
              title={`Harmonisation (MdJ 2024 p. 232) : un Repos court concentré sur l'objet ; ${MAX_ATTUNED} objets au maximum`}
            >
              <input type="checkbox" checked={!!it.attuned} onChange={(e) => set({ attuned: e.target.checked })} /> harmonisé
              {needsAttunement && !it.attuned && <span className="muted"> (requis)</span>}
            </label>
            {it.attuned && attunedCount > MAX_ATTUNED && (
              <span className="error small">Plus de {MAX_ATTUNED} objets harmonisés (MdJ 2024 p. 232)</span>
            )}
            <label className="inline" title="Baguettes, bâtons… : le joueur dépense les charges depuis son téléphone">
              <input type="checkbox" checked={!!charges} onChange={(e) => set({ charges: e.target.checked ? { max: 1, used: 0, recharge: 'aube' } : null })} />{' '}
              charges
            </label>
            {charges && (
              <>
                <label className="inline">
                  restantes
                  <input
                    type="number"
                    className="tiny"
                    min={0}
                    max={charges.max}
                    value={charges.max - charges.used}
                    onChange={(e) => setCharges({ used: Math.max(0, charges.max - toNum(e.target.value)) })}
                  />
                </label>
                <label className="inline">
                  sur
                  <input
                    type="number"
                    className="tiny"
                    min={0}
                    value={charges.max}
                    onChange={(e) => {
                      const max = toNum(e.target.value);
                      setCharges({ max, used: Math.min(charges.used, max) });
                    }}
                  />
                </label>
                <select value={charges.recharge} onChange={(e) => setCharges({ recharge: e.target.value as ItemCharges['recharge'] })} title="Quand les charges reviennent">
                  {(Object.keys(CHARGE_RECHARGE_LABELS) as ItemCharges['recharge'][]).map((k) => (
                    <option key={k} value={k}>
                      {CHARGE_RECHARGE_LABELS[k]}
                    </option>
                  ))}
                </select>
              </>
            )}
          </div>
          {it.notes && <p className="muted small">Note : {it.notes}</p>}
        </div>
      )}
    </>
  );
}
