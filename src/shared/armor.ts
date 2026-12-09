// Table « Armures » (MdJ 2024 p. 219) : de quoi calculer la CA et la Vitesse d'après l'armure équipée.
// Partagé par le serveur (calcul de la fiche) et l'écran MJ (liste des noms proposés).

export type ArmorCategory = 'legere' | 'intermediaire' | 'lourde' | 'bouclier';

export interface ArmorInfo {
  name: string;
  category: ArmorCategory;
  ac: number; // CA de base (bouclier : bonus)
  dexMax: number | null; // modificateur de Dex ajouté : null = sans limite, 2 = max 2, 0 = aucun
  str: number | null; // valeur de Force requise (sinon Vitesse −3 m)
  stealth: boolean; // Désavantage aux tests de Dextérité (Discrétion)
  weightKg: number;
  cost: string;
}

// MdJ 2024 p. 219, table Armures
export const ARMORS: ArmorInfo[] = [
  { name: 'Armure matelassée', category: 'legere', ac: 11, dexMax: null, str: null, stealth: true, weightKg: 4, cost: '5 po' },
  { name: 'Armure de cuir', category: 'legere', ac: 11, dexMax: null, str: null, stealth: false, weightKg: 5, cost: '10 po' },
  { name: 'Armure de cuir clouté', category: 'legere', ac: 12, dexMax: null, str: null, stealth: false, weightKg: 6.5, cost: '45 po' },
  { name: 'Armure de peaux', category: 'intermediaire', ac: 12, dexMax: 2, str: null, stealth: false, weightKg: 6, cost: '10 po' },
  { name: 'Chemise de mailles', category: 'intermediaire', ac: 13, dexMax: 2, str: null, stealth: false, weightKg: 10, cost: '50 po' },
  { name: "Armure d'écailles", category: 'intermediaire', ac: 14, dexMax: 2, str: null, stealth: true, weightKg: 22.5, cost: '50 po' },
  { name: 'Cuirasse', category: 'intermediaire', ac: 14, dexMax: 2, str: null, stealth: false, weightKg: 10, cost: '400 po' },
  { name: 'Demi-plate', category: 'intermediaire', ac: 15, dexMax: 2, str: null, stealth: true, weightKg: 20, cost: '750 po' },
  { name: 'Broigne', category: 'lourde', ac: 14, dexMax: 0, str: null, stealth: true, weightKg: 20, cost: '30 po' },
  { name: 'Cotte de mailles', category: 'lourde', ac: 16, dexMax: 0, str: 13, stealth: true, weightKg: 27.5, cost: '75 po' },
  { name: 'Clibanion', category: 'lourde', ac: 17, dexMax: 0, str: 15, stealth: true, weightKg: 30, cost: '200 po' },
  { name: 'Harnois', category: 'lourde', ac: 18, dexMax: 0, str: 15, stealth: true, weightKg: 32.5, cost: '1 500 po' },
  { name: 'Bouclier', category: 'bouclier', ac: 2, dexMax: null, str: null, stealth: false, weightKg: 3, cost: '10 po' },
];

export const ARMOR_CATEGORY_LABELS: Record<ArmorCategory, string> = {
  legere: 'armure légère',
  intermediaire: 'armure intermédiaire',
  lourde: 'armure lourde',
  bouclier: 'bouclier',
};

const norm = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[’']/g, "'")
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

/**
 * L'armure d'un objet d'après son nom : « Cotte de mailles », « Bouclier +1 » (bonus magique écrit à la fin).
 * Interprétation (pas dans le livre) : « +N » à la fin du nom = bonus à la CA d'une armure ou d'un bouclier magique.
 */
export function armorOfItem(name: string): { armor: ArmorInfo; magic: number } | null {
  const m = /\s*\+\s*(\d)\s*$/.exec(name);
  const magic = m ? Number(m[1]) : 0;
  const base = norm(m ? name.slice(0, m.index) : name);
  const armor = ARMORS.find((a) => norm(a.name) === base);
  return armor ? { armor, magic } : null;
}

/** Formation à une catégorie d'armure, d'après les textes de formation (« Armures légères et intermédiaires, et boucliers »). */
export function trainedFor(category: ArmorCategory, texts: string[]): boolean {
  const t = norm(texts.join(' · '));
  const key = { legere: 'legere', intermediaire: 'intermediaire', lourde: 'lourde', bouclier: 'bouclier' }[category];
  return t.includes(key);
}
