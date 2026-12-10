// Fiche d'un objet de l'inventaire (MJ et téléphone) : caractéristiques du compendium, puis description.
// Objets magiques : harmonisation et identification (MdJ 2024 p. 232) ; charges réglées par le MJ.

import { CHARGE_RECHARGE_LABELS, type CharacterItem, type ItemDetails } from '../shared/types';

const cap = (s: string) => (s ? s[0].toUpperCase() + s.slice(1) : '');

/** « Objet merveilleux · Rare · harmonisation requise » */
export function itemDetailsLine(info: Pick<ItemDetails, 'category' | 'rarity' | 'attunement'>) {
  const att = info.attunement ? (/^oui$/i.test(info.attunement) ? 'harmonisation requise' : `harmonisation (${info.attunement})`) : '';
  return [cap(info.category), info.rarity, att].filter(Boolean).join(' · ');
}

/** L'objet a-t-il quelque chose à montrer quand on le déplie ? */
export const hasItemDetails = (it: CharacterItem) =>
  !!(it.info && (it.info.description || it.info.properties || it.info.damage || it.info.rarity)) || !!it.charges || it.identified === false;

/** Petites pastilles à côté du nom : non identifié, harmonisé, charges, magique. */
export function ItemBadges({ it }: { it: CharacterItem }) {
  return (
    <>
      {it.identified === false && <span className="item-badge unknown" title="Non identifié : le joueur ne voit que la description d'apparence">❔</span>}
      {it.attuned && <span className="item-badge attuned" title="Harmonisé (MdJ 2024 p. 232)">✨</span>}
      {it.charges && (
        <span className="item-badge charges" title={`Charges (${CHARGE_RECHARGE_LABELS[it.charges.recharge]})`}>
          ⚡{it.charges.max - it.charges.used}/{it.charges.max}
        </span>
      )}
      {!it.attuned && it.identified !== false && it.info?.rarity && <span className="item-badge magic" title={it.info.rarity}>✦</span>}
    </>
  );
}

/** Texte de la fiche : prix, poids, dégâts, propriétés, description (« Intitulé. texte » : intitulé en gras). */
export function ItemDetailsText({ info, weightKg }: { info: ItemDetails; weightKg: number | null }) {
  const facts: [string, string][] = [
    ['Prix', info.cost],
    ['Poids', weightKg == null ? '' : `${String(weightKg).replace('.', ',')} kg`],
    ['Dégâts', info.damage],
    ['Propriétés', info.properties],
  ];
  return (
    <div className="item-text">
      {facts.some(([, v]) => v) && (
        <p className="small">
          {facts
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <span key={k} className="item-fact">
                <b>{k} :</b> {v}
              </span>
            ))}
        </p>
      )}
      {info.description.split(/\r?\n/).map((line, i) => {
        if (!line.trim()) return null;
        const m = /^([^.]{2,60}?)\. (.*)$/.exec(line);
        return <p key={i}>{m ? <><b><i>{m[1]}.</i></b> {m[2]}</> : line}</p>;
      })}
      {!info.description && <p className="muted small">Pas de description dans le compendium.</p>}
      {info.source && <p className="muted small">Source : {info.source}</p>}
    </div>
  );
}
