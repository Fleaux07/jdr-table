// Armes du livre (MdJ 2024 p. 215, table Armes) : dégâts, propriétés, botte d'arme, poids, prix.
// Propriétés p. 213-214 ; bottes d'arme p. 214.

import type { Ability } from './types';

export type WeaponCategory = 'courante' | 'guerre';

export interface WeaponInfo {
  name: string;
  category: WeaponCategory;
  ranged: boolean; // arme à distance (sinon de corps à corps)
  damage: string; // « 1d8 perforants » ; « 1 perforant » (sarbacane)
  properties: string; // tel qu'écrit dans la table
  mastery: string; // botte d'arme
  weightKg: number | null;
  cost: string;
}

const W = (category: WeaponCategory, ranged: boolean, name: string, damage: string, properties: string, mastery: string, weightKg: number | null, cost: string): WeaponInfo =>
  ({ name, category, ranged, damage, properties, mastery, weightKg, cost });

export const WEAPONS: WeaponInfo[] = [
  // Armes courantes de corps à corps
  W('courante', false, 'Bâton de combat', '1d6 contondants', 'Polyvalente (1d8)', 'Renversement', 2, '2 pa'),
  W('courante', false, 'Dague', '1d4 perforants', 'Finesse, Lancer (portée 6/18), Légère', 'Coup double', 0.5, '2 po'),
  W('courante', false, 'Gourdin', '1d4 contondants', 'Légère', 'Ralentissement', 1, '1 pa'),
  W('courante', false, 'Hachette', '1d6 tranchants', 'Lancer (portée 6/18), Légère', 'Ouverture', 1, '5 po'),
  W('courante', false, 'Javeline', '1d6 perforants', 'Lancer (portée 9/36)', 'Ralentissement', 1, '5 pa'),
  W('courante', false, 'Lance', '1d6 perforants', 'Lancer (portée 6/18), Polyvalente (1d8)', 'Sape', 1.5, '1 po'),
  W('courante', false, 'Marteau léger', '1d4 contondants', 'Lancer (portée 6/18), Légère', 'Coup double', 1, '2 po'),
  W('courante', false, "Masse d'armes", '1d6 contondants', '', 'Sape', 2, '5 po'),
  W('courante', false, 'Massue', '1d8 contondants', 'Deux mains', 'Poussée', 5, '2 pa'),
  W('courante', false, 'Serpe', '1d4 tranchants', 'Légère', 'Coup double', 1, '1 po'),
  // Armes courantes à distance
  W('courante', true, 'Arbalète légère', '1d8 perforants', 'Chargement, Deux mains, Munitions (portée 24/96 ; carreaux)', 'Ralentissement', 2.5, '25 po'),
  W('courante', true, 'Arc court', '1d6 perforants', 'Deux mains, Munitions (portée 24/96 ; flèches)', 'Ouverture', 1, '25 po'),
  W('courante', true, 'Fléchette', '1d4 perforants', 'Finesse, Lancer (portée 6/18)', 'Ouverture', 0.125, '5 pc'),
  W('courante', true, 'Fronde', '1d4 contondants', 'Munitions (portée 9/36 ; billes)', 'Ralentissement', null, '1 pa'),
  // Armes de guerre de corps à corps
  W('guerre', false, 'Cimeterre', '1d6 tranchants', 'Finesse, Légère', 'Coup double', 1.5, '25 po'),
  W('guerre', false, 'Coutille', '1d10 tranchants', 'Allonge, Deux mains, Lourde', 'Écorchure', 3, '20 po'),
  W('guerre', false, 'Épée à deux mains', '2d6 tranchants', 'Deux mains, Lourde', 'Écorchure', 3, '50 po'),
  W('guerre', false, 'Épée courte', '1d6 perforants', 'Finesse, Légère', 'Ouverture', 1, '10 po'),
  W('guerre', false, 'Épée longue', '1d8 tranchants', 'Polyvalente (1d10)', 'Sape', 1.5, '15 po'),
  W('guerre', false, "Fléau d'armes", '1d8 contondants', '', 'Sape', 1, '10 po'),
  W('guerre', false, 'Fouet', '1d4 tranchants', 'Allonge, Finesse', 'Ralentissement', 1.5, '2 po'),
  W('guerre', false, 'Hache à deux mains', '1d12 tranchants', 'Deux mains, Lourde', 'Enchaînement', 3.5, '30 po'),
  W('guerre', false, "Hache d'armes", '1d8 tranchants', 'Polyvalente (1d10)', 'Renversement', 2, '10 po'),
  W('guerre', false, 'Hallebarde', '1d10 tranchants', 'Allonge, Deux mains, Lourde', 'Enchaînement', 3, '20 po'),
  W('guerre', false, "Lance d'arçon", '1d10 perforants', 'Allonge, Deux mains (sauf à cheval), Lourde', 'Renversement', 3, '10 po'),
  W('guerre', false, "Maillet d'armes", '2d6 contondants', 'Deux mains, Lourde', 'Renversement', 5, '10 po'),
  W('guerre', false, 'Marteau de guerre', '1d8 contondants', 'Polyvalente (1d10)', 'Poussée', 2.5, '15 po'),
  W('guerre', false, 'Morgenstern', '1d8 perforants', '', 'Sape', 2, '15 po'),
  W('guerre', false, 'Pic de guerre', '1d8 perforants', 'Polyvalente (1d10)', 'Sape', 1, '5 po'),
  W('guerre', false, 'Pique', '1d10 perforants', 'Allonge, Deux mains, Lourde', 'Poussée', 9, '5 po'),
  W('guerre', false, 'Rapière', '1d8 perforants', 'Finesse', 'Ouverture', 1, '25 po'),
  W('guerre', false, 'Trident', '1d8 perforants', 'Lancer (portée 6/18), Polyvalente (1d10)', 'Renversement', 2, '5 po'),
  // Armes de guerre à distance
  W('guerre', true, 'Arbalète de poing', '1d6 perforants', 'Chargement, Légère, Munitions (portée 9/36 ; carreaux)', 'Ouverture', 1.5, '75 po'),
  W('guerre', true, 'Arbalète lourde', '1d10 perforants', 'Chargement, Deux mains, Lourde, Munitions (portée 30/120 ; carreaux)', 'Poussée', 9, '50 po'),
  W('guerre', true, 'Arc long', '1d8 perforants', 'Deux mains, Lourde, Munitions (portée 45/180 ; flèches)', 'Ralentissement', 1, '50 po'),
  W('guerre', true, 'Mousquet', '1d12 perforants', 'Chargement, Deux mains, Munitions (portée 12/36 ; balles)', 'Ralentissement', 5, '500 po'),
  W('guerre', true, 'Pistolet', '1d10 perforants', 'Chargement, Munitions (portée 9/27 ; balles)', 'Ouverture', 1.5, '250 po'),
  W('guerre', true, 'Sarbacane', '1 perforant', 'Chargement, Munitions (portée 7,50/30 ; dards)', 'Ouverture', 0.5, '10 po'),
];

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’]/g, "'").toLowerCase().trim();

/** L'arme du livre d'un objet (« Épée longue +1 » compris), ou null. */
export function weaponOfItem(name: string): WeaponInfo | null {
  const base = norm(name).replace(/\s*\+\d+$/, '');
  return WEAPONS.find((w) => norm(w.name) === base) ?? null;
}

/**
 * Le personnage maîtrise-t-il l'arme ? D'après les textes de ses maîtrises d'arme (classe, espèce, dons, saisie libre) :
 * « Armes courantes », « Armes de guerre », « armes de guerre dotées de la propriété Légère » (Moine, MdJ 2024 p. 128),
 * « … présentant la propriété Finesse ou Légère » (Roublard, p. 167), ou le nom de l'arme (MdJ 2024 p. 213).
 */
export function proficientWith(w: WeaponInfo, texts: string[]): boolean {
  const props = norm(w.properties);
  for (const raw of texts) {
    const t = norm(raw);
    if (t.includes(norm(w.name))) return true;
    if (w.category === 'courante' && t.includes('armes courantes')) return true;
    if (w.category === 'guerre') {
      const i = t.indexOf('armes de guerre');
      if (i < 0) continue;
      const rest = t.slice(i, t.indexOf(';', i) >= 0 ? t.indexOf(';', i) : undefined);
      if (!rest.includes('propriete')) return true;
      if ((rest.includes('finesse') && props.includes('finesse')) || (rest.includes('legere') && props.includes('legere'))) return true;
    }
  }
  return false;
}

/**
 * Caractéristique de l'attaque (MdJ 2024 p. 213) : Dextérité pour une arme à distance, Force au corps à corps ;
 * Finesse : la meilleure des deux. Une arme de corps à corps lancée garde le modificateur du corps à corps.
 */
export function weaponAbility(w: WeaponInfo, mods: Record<Ability, number>): Ability {
  if (norm(w.properties).includes('finesse')) return mods.dex > mods.str ? 'dex' : 'str';
  return w.ranged ? 'dex' : 'str';
}

/** Ligne d'attaque d'une arme : bonus d'attaque, dégâts (dé + modificateur), propriétés et botte. */
export function weaponAttack(w: WeaponInfo, mods: Record<Ability, number>, proficiencyBonus: number, proficient: boolean, magic = 0) {
  const ab = weaponAbility(w, mods);
  const mod = mods[ab];
  const bonus = mod + (proficient ? proficiencyBonus : 0) + magic;
  const dmgMod = mod + magic;
  const [dice, ...type] = w.damage.split(' ');
  const damage = /d/.test(dice) ? `${dice}${dmgMod ? (dmgMod > 0 ? `+${dmgMod}` : `${dmgMod}`) : ''} ${type.join(' ')}` : w.damage;
  const notes = [w.properties, `botte : ${w.mastery}`, proficient ? '' : 'non maîtrisée (pas de bonus de maîtrise)'].filter(Boolean).join(' · ');
  return { attackBonus: bonus >= 0 ? `+${bonus}` : `${bonus}`, damage, notes };
}

// ------------------------------------------------------------------ équipement de départ (texte des choix A / B)

export interface GearLine {
  name: string;
  quantity: number;
}

/** Singulier d'un nom au pluriel (« dagues » → « dague », « carreaux » → « carreau »), mot par mot jusqu'au complément. */
function singular(s: string): string {
  const words = s.split(' ');
  const stop = words.findIndex((w, i) => i > 0 && /^(de|d'|du|des|en|à)/.test(w));
  const end = stop < 0 ? words.length : stop;
  return words
    .map((w, i) => (i < end ? w.replace(/eaux$/, 'eau').replace(/ieux$/, 'ieu').replace(/([^s])s$/, '$1') : w))
    .join(' ');
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/**
 * Lit le texte d'une option d'équipement de départ (« Lance, 2 dagues, paquetage d'explorateur et 11 po ») :
 * les objets (quantité en tête, mis au singulier) et les pièces d'or.
 */
export function parseGear(text: string): { items: GearLine[]; gp: number; sp: number } {
  let gp = 0;
  let sp = 0;
  const items: GearLine[] = [];
  const parts = text
    .split(/,\s*|\s+\+\s+|\s+et\s+(?=\d+\s*p[oa]\b)/)
    .map((p) => p.trim())
    .filter(Boolean);
  for (const p of parts) {
    const coins = /^(\d+)\s*(po|pa)$/i.exec(p);
    if (coins) {
      if (coins[2].toLowerCase() === 'po') gp += Number(coins[1]);
      else sp += Number(coins[1]);
      continue;
    }
    const q = /^(\d+)\s+(.+)$/.exec(p);
    const qty = q ? Number(q[1]) : 1;
    let name = q ? singular(q[2]) : p;
    // Nom du catalogue pour les armes et armures (casse du livre)
    const w = WEAPONS.find((x) => norm(x.name) === norm(name));
    if (w) name = w.name;
    items.push({ name: cap(name), quantity: qty });
  }
  return { items, gp, sp };
}
