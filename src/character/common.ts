import type { Ability } from '../shared/types';

/** Les 6 caractéristiques, dans l'ordre de la fiche. */
export const ABILITY_LIST: { key: Ability; short: string; name: string }[] = [
  { key: 'str', short: 'FOR', name: 'Force' },
  { key: 'dex', short: 'DEX', name: 'Dextérité' },
  { key: 'con', short: 'CON', name: 'Constitution' },
  { key: 'int', short: 'INT', name: 'Intelligence' },
  { key: 'wis', short: 'SAG', name: 'Sagesse' },
  { key: 'cha', short: 'CHA', name: 'Charisme' },
];

export const abilityShort = (a: Ability | null) => ABILITY_LIST.find((x) => x.key === a)?.short ?? '';

/** +2, -1, +0 */
export const signed = (n: number) => (n >= 0 ? `+${n}` : `${n}`);

export const meters = (n: number) => `${n.toLocaleString('fr-FR')} m`;

export const COIN_LABELS = { cp: 'PC', sp: 'PA', ep: 'PE', gp: 'PO', pp: 'PP' } as const;
export const COIN_NAMES = { cp: 'cuivre', sp: 'argent', ep: 'électrum', gp: 'or', pp: 'platine' } as const;

export const FEATURE_SOURCE_LABELS = {
  classe: 'Classe',
  race: 'Race',
  historique: 'Historique',
  don: 'Don',
  autre: 'Autre',
} as const;

/** « Sorts mineurs », « Niveau 1 »… */
export const spellLevelLabel = (lvl: number) => (lvl === 0 ? 'Sorts mineurs' : `Niveau ${lvl}`);
