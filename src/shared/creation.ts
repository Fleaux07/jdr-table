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

// MdJ 2024 p. 42, table Points de vie fixes par classe : à chaque niveau après le premier, au lieu de lancer le dé de vie
export const FIXED_HP: Record<string, number> = {
  Barbare: 7,
  Guerrier: 6, Paladin: 6, Rôdeur: 6,
  Barde: 5, Clerc: 5, Druide: 5, Moine: 5, Occultiste: 5, Roublard: 5,
  Ensorceleur: 4, Magicien: 4,
};

/** Faces du dé de vie (« d10 » → 10), 0 si illisible. */
export const dieFaces = (hitDie: string) => Number(/d(\d+)/.exec(hitDie)?.[1] ?? 0);

/** Clé d'un niveau de classe dans les jets de PV : « classId:niveau de classe ». */
export const hpRollKey = (classId: string, classLevel: number) => `${classId}:${classLevel}`;

export interface HpLine {
  label: string; // « Paladin 3 »
  die: number; // faces du dé de vie
  base: number; // valeur du dé : maximum (niveau 1), jet, ou valeur fixe
  how: 'niveau 1' | 'jet' | 'fixe';
  key: string | null; // clé du jet (hpRollKey) ; null au niveau 1
  fixed: number; // valeur fixe de la classe
  total: number; // base + modificateur de Constitution (minimum 1 après le niveau 1)
}

/**
 * Maximum de points de vie d'après les classes (MdJ 2024 p. 40, 42, 44) :
 * - niveau 1 de la PREMIÈRE classe (« lorsque votre niveau total de personnage est de 1 », p. 44) : valeur de la table
 *   Points de vie au niveau 1 + modificateur de Constitution ;
 * - chaque autre niveau, dans toutes les classes : le dé de vie lancé (jet enregistré) ou la valeur fixe, + modificateur
 *   de Constitution, minimum 1 (p. 42) ;
 * - le modificateur de Constitution ACTUEL s'applique à tous les niveaux : quand il augmente de 1, le maximum augmente de
 *   1 par niveau (p. 42) ;
 * - plus les bonus (Robustesse, Ténacité naine, Résistance draconique…).
 * Interprétation (pas dans le livre) : une classe hors livre prend la moitié de son dé + 1 comme valeur fixe et son dé
 * entier au niveau 1 (c'est ce que donnent les tables pour les classes du livre).
 */
export function hitPointsOf(
  classes: { classId: string; name: string; level: number; hitDie: string }[],
  conMod: number,
  rolls: Record<string, number>,
  bonuses: { n: number; from: string }[],
): { max: number; lines: HpLine[]; bonus: number } | null {
  const lines: HpLine[] = [];
  classes.forEach((k, i) => {
    const die = dieFaces(k.hitDie);
    if (!die) return;
    for (let lvl = 1; lvl <= k.level; lvl++) {
      const label = `${k.name} ${lvl}`;
      if (i === 0 && lvl === 1) {
        const base = LEVEL1_HP[k.name] ?? die;
        lines.push({ label, die, base, how: 'niveau 1', key: null, fixed: base, total: base + conMod });
        continue;
      }
      const key = hpRollKey(k.classId, lvl);
      const roll = rolls[key];
      const ok = Number.isInteger(roll) && roll >= 1 && roll <= die;
      const fixed = FIXED_HP[k.name] ?? die / 2 + 1;
      const base = ok ? roll : fixed;
      lines.push({ label, die, base, how: ok ? 'jet' : 'fixe', key, fixed, total: Math.max(1, base + conMod) });
    }
  });
  if (!lines.length) return null;
  const bonus = bonuses.reduce((n, b) => n + b.n, 0);
  return { max: Math.max(1, lines.reduce((n, l) => n + l.total, 0) + bonus), lines, bonus };
}

// MdJ 2024 p. 44, Multiclassage, Prérequis : 13 ou plus dans la caractéristique principale de la nouvelle classe et de
// vos classes existantes. Caractéristique principale : table Aperçu des classes (p. 33) ; « Force ou Dextérité » = l'une
// des deux suffit (any), « Dextérité et Sagesse » = les deux (all).
export const MULTICLASS_REQ: Record<string, { all?: Ability[]; any?: Ability[] }> = {
  Barbare: { all: ['str'] },
  Barde: { all: ['cha'] },
  Clerc: { all: ['wis'] },
  Druide: { all: ['wis'] },
  Ensorceleur: { all: ['cha'] },
  Guerrier: { any: ['str', 'dex'] },
  Magicien: { all: ['int'] },
  Moine: { all: ['dex', 'wis'] },
  Occultiste: { all: ['cha'] },
  Paladin: { all: ['str', 'cha'] },
  Rôdeur: { all: ['dex', 'wis'] },
  Roublard: { all: ['dex'] },
};

/** Le prérequis de multiclassage d'une classe est-il rempli ? null = classe hors livre (pas de prérequis connu). */
export function meetsMulticlass(className: string, abilities: Record<Ability, number>): boolean | null {
  const r = MULTICLASS_REQ[className];
  if (!r) return null;
  return (r.all ?? []).every((a) => abilities[a] >= 13) && (!r.any || r.any.some((a) => abilities[a] >= 13));
}

// MdJ 2024 p. 41, table Progression des personnages : PX requis et bonus de maîtrise par niveau
export const XP_BY_LEVEL = [0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000];
export const proficiencyForLevel = (level: number) => 2 + Math.floor((Math.max(1, Math.min(20, level)) - 1) / 4);
