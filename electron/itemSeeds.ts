// Objets fournis avec l'appli, par lots. Chaque lot est versé une fois dans le compendium des objets (réglage
// `items:<clé>@v<version>`) : augmenter `version` pour le reverser après une correction.
//
// Règles du versement (electron/db.ts, seedItems) :
// - un objet est retrouvé par son nom (sans tenir compte de la casse), sinon il est créé ;
// - seuls les champs encore vides sont remplis : ce que le MJ a modifié dans le compendium est gardé ;
// - rien n'est jamais supprimé.
//
// Chaque objet cite sa page (« MdJ 2024 p. 226 ») ; le texte est reformulé d'après le livre (skill regles-dd2024).
//
// Exemple de lot :
//   {
//     key: 'mdj2024-equipement-aventurier',
//     version: 1,
//     items: [
//       { name: 'Corde', category: "Équipement d'aventurier", cost: '1 po', weightKg: 2.5, source: 'MdJ 2024 p. 2xx',
//         description: '…' },
//     ],
//   },

import type { ItemInput } from '../src/shared/items.js';

export interface ItemBatch {
  key: string; // unique : « mdj2024-equipement-aventurier »
  version: number;
  items: (Partial<ItemInput> & { name: string })[];
}

export const ITEM_BATCHES: ItemBatch[] = [];
