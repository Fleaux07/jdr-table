// Rouerie magique de l'Occultiste (MdJ 2024 p. 136) et Maître de l'occulte (p. 137).

import type { Character } from './types';

export interface TrickeryPlan {
  resourceKey: string;
  /** Emplacements de pacte rendus, par niveau d'emplacement. */
  regain: { level: number; count: number }[];
  total: number; // emplacements rendus
  spent: number; // emplacements de pacte dépensés avant le rite
  max: number; // emplacements de pacte au maximum
  master: boolean; // Maître de l'occulte : tout est rendu
}

/**
 * Ce que rendrait la Rouerie magique maintenant, ou la raison pour laquelle on ne peut pas l'utiliser.
 * MdJ 2024 p. 136 : rite d'1 minute ; à la fin, on regagne des emplacements de Magie de pacte dépensés, jusqu'à la
 * moitié du maximum (arrondie au supérieur) ; puis il faut terminer un Repos long pour recommencer.
 * MdJ 2024 p. 137 : Maître de l'occulte (Occultiste niveau 20) : tous les emplacements de pacte dépensés.
 */
export function trickeryPlan(c: Character): TrickeryPlan | string {
  const warlock = c.classes.find((k) => k.name === 'Occultiste');
  const r = warlock && c.resources.find((x) => x.key === `${warlock.classId}/rouerie`);
  if (!warlock || !r) return "Pas de Rouerie magique (Occultiste de niveau 2 au moins).";
  if (r.used >= r.max) return 'Rouerie magique déjà utilisée : il faut terminer un Repos long.';
  const pact = c.spellSlots.filter((s) => s.kind === 'pacte' && s.max > 0);
  const max = pact.reduce((n, s) => n + s.max, 0);
  const spent = pact.reduce((n, s) => n + Math.min(s.used, s.max), 0);
  if (spent === 0) return 'Aucun emplacement de Magie de pacte dépensé : rien à regagner.';
  const master = warlock.level >= 20;
  let left = master ? spent : Math.min(spent, Math.ceil(max / 2));
  const regain: TrickeryPlan['regain'] = [];
  for (const s of [...pact].sort((a, b) => b.level - a.level)) {
    const count = Math.min(left, Math.min(s.used, s.max));
    if (count > 0) regain.push({ level: s.level, count });
    left -= count;
  }
  const total = regain.reduce((n, x) => n + x.count, 0);
  return { resourceKey: r.key, regain, total, spent, max, master };
}
