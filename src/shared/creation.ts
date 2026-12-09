// Tables de la création de personnage (MdJ 2024 chapitre 2, p. 33-40), pour l'assistant de création.

import type { Ability } from './types';

// MdJ 2024 p. 33, table Aperçu des classes
export const CLASS_OVERVIEW: Record<string, { predilection: string; main: string; complexity: string }> = {
  Barbare: { predilection: 'Combat', main: 'Force', complexity: 'Moyenne' },
  Barde: { predilection: 'Représentation', main: 'Charisme', complexity: 'Élevée' },
  Clerc: { predilection: 'Dieux', main: 'Sagesse', complexity: 'Moyenne' },
  Druide: { predilection: 'Nature', main: 'Sagesse', complexity: 'Élevée' },
  Ensorceleur: { predilection: 'Pouvoirs', main: 'Charisme', complexity: 'Élevée' },
  Guerrier: { predilection: 'Armes', main: 'Force ou Dextérité', complexity: 'Basse' },
  Magicien: { predilection: 'Grimoires', main: 'Intelligence', complexity: 'Moyenne' },
  Moine: { predilection: 'Combat à mains nues', main: 'Dextérité et Sagesse', complexity: 'Élevée' },
  Occultiste: { predilection: 'Ésotérisme', main: 'Charisme', complexity: 'Élevée' },
  Paladin: { predilection: 'Défense', main: 'Force et Charisme', complexity: 'Moyenne' },
  Rôdeur: { predilection: 'Survie', main: 'Dextérité et Sagesse', complexity: 'Moyenne' },
  Roublard: { predilection: 'Discrétion', main: 'Dextérité', complexity: 'Basse' },
};

// MdJ 2024 p. 38 : valeurs standard, et leur répartition suggérée par classe (table Valeurs standard par classe)
export const STANDARD_ARRAY = [15, 14, 13, 12, 10, 8];
const ORDER: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];
const row = (...v: number[]) => Object.fromEntries(ORDER.map((k, i) => [k, v[i]])) as Record<Ability, number>;
export const STANDARD_BY_CLASS: Record<string, Record<Ability, number>> = {
  Barbare: row(15, 13, 14, 10, 12, 8),
  Barde: row(8, 14, 12, 13, 10, 15),
  Clerc: row(14, 8, 13, 10, 15, 12),
  Druide: row(8, 12, 14, 13, 15, 10),
  Ensorceleur: row(10, 13, 14, 8, 12, 15),
  Guerrier: row(15, 14, 13, 8, 10, 12),
  Magicien: row(8, 12, 13, 15, 14, 10),
  Moine: row(12, 15, 13, 10, 14, 8),
  Occultiste: row(8, 14, 13, 12, 10, 15),
  Paladin: row(15, 10, 13, 8, 12, 14),
  Rôdeur: row(12, 15, 13, 8, 14, 10),
  Roublard: row(12, 15, 13, 14, 10, 8),
};

// MdJ 2024 p. 38 : acquisition par points, 27 points ; table Coût des valeurs de caractéristique (8 à 15)
export const POINT_BUY_BUDGET = 27;
export const POINT_BUY_COST: Record<number, number> = { 8: 0, 9: 1, 10: 2, 11: 3, 12: 4, 13: 5, 14: 7, 15: 9 };

// MdJ 2024 p. 37 : le Commun, plus deux langues (tables Langues courantes, 1d12, et Langues rares)
export const COMMON_LANGUAGES: { d12: string; name: string; origin: string }[] = [
  { d12: '1', name: 'Draconique', origin: 'Dragons' },
  { d12: '2-3', name: 'Elfique', origin: 'Elfes' },
  { d12: '4', name: 'Gigant', origin: 'Géants' },
  { d12: '5', name: 'Gnome', origin: 'Gnomes' },
  { d12: '6', name: 'Gobelin', origin: 'Gobelinoïdes' },
  { d12: '7-8', name: 'Halfelin', origin: 'Halfelins' },
  { d12: '9', name: 'Langue multiverselle des signes', origin: 'Sigil' },
  { d12: '10-11', name: 'Nain', origin: 'Nains' },
  { d12: '12', name: 'Orc', origin: 'Orcs' },
];
export const RARE_LANGUAGES = [
  'Abyssal', 'Argot des voleurs', 'Céleste', 'Commun des profondeurs', 'Druidique', 'Infernal', 'Primordial', 'Profond', 'Sylvestre',
];
/** Langue courante tirée au d12 (table Langues courantes, p. 37). */
export function languageForD12(n: number): string | null {
  return COMMON_LANGUAGES.find((l) => {
    const [a, b] = l.d12.split('-').map(Number);
    return n >= a && n <= (b ?? a);
  })?.name ?? null;
}

// MdJ 2024 p. 40, table Points de vie au niveau 1 par classe : maximum = valeur + modificateur de Constitution
export const LEVEL1_HP: Record<string, number> = {
  Barbare: 12,
  Guerrier: 10, Paladin: 10, Rôdeur: 10,
  Barde: 8, Clerc: 8, Druide: 8, Moine: 8, Occultiste: 8, Roublard: 8,
  Ensorceleur: 6, Magicien: 6,
};
