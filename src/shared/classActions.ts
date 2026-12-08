// Effets d'aptitudes de classe lancés depuis le téléphone, comme un sort : cible ou zone sur la carte, jets de
// sauvegarde, dés. Le téléphone en tire la liste des choix ; le serveur, ce qu'il lance (mêmes valeurs des deux côtés).
// Pour l'instant : le Conduit divin du Clerc (MdJ 2024 p. 70-71) et la Radiance de l'Aube (Domaine de la Lumière, p. 74).

import type { Ability, AreaShape, Character, FxKind } from './types';

export interface ClassAction {
  id: string; // « etincelle-soins »
  resourceKey: string; // ressource dépensée (« classId/conduit »)
  name: string; // « Étincelle divine »
  detail: string; // ce que fait ce choix, en une ligne
  page: number;
  rangeM: number;
  damage: string; // dés (« 2d8 radiants », « 1d8 PV ») ; vide = pas de dés
  extraBonus: number; // ajouté au total des dés
  heals: boolean;
  auto: boolean; // pas de jet d'attaque
  noSelf: boolean; // « une autre créature »
  save: { ability: Ability; dc: number; onSuccess: 'moitie' | 'aucun'; areaRadiusM: number | null; areaShape: AreaShape } | null;
  onlyUndead: boolean; // seuls les Morts-vivants de la zone (Renvoi des morts-vivants)
  failStates: string[]; // états posés sur une cible qui rate son jet de sauvegarde
  fx: FxKind;
  color: string;
}

const signed = (n: number) => (n >= 0 ? `+ ${n}` : `− ${-n}`);

/** Effets lançables du personnage, d'après ses classes, sous-classes et niveaux (vide s'il n'en a pas). */
export function classActions(c: Character): ClassAction[] {
  const out: ClassAction[] = [];
  const cleric = c.classes.find((k) => k.name === 'Clerc');
  // Conduit divin du Clerc : à partir du niveau 2 (MdJ 2024 p. 70)
  if (cleric && cleric.level >= 2) {
    const resourceKey = `${cleric.classId}/conduit`;
    const wis = c.derived.mods.wis;
    // « Si un effet de Conduit divin entraîne un jet de sauvegarde, le DD est celui des sorts de cette classe » (p. 70) :
    // 8 + bonus de maîtrise + Sagesse (caractéristique d'incantation du Clerc).
    const dc = 8 + c.derived.proficiencyBonus + wis;
    const lvl = cleric.level;
    // Étincelle divine : 1d8, 2d8 au niveau 7, 3d8 au niveau 13, 4d8 au niveau 18 (p. 70)
    const n = lvl >= 18 ? 4 : lvl >= 13 ? 3 : lvl >= 7 ? 2 : 1;
    const base = { resourceKey, page: 70, rangeM: 9, extraBonus: wis, auto: true, noSelf: true, onlyUndead: false, failStates: [] };
    out.push({
      ...base,
      id: 'etincelle-soins',
      name: 'Étincelle divine (soins)',
      detail: `Une autre créature à 9 m ou moins regagne ${n}d8 ${signed(wis)} PV`,
      damage: `${n}d8 PV`,
      heals: true,
      save: null,
      fx: 'soin',
      color: '#5be37d',
    });
    for (const [type, color] of [['radiants', '#ffe27a'], ['nécrotiques', '#8e44ad']] as const) {
      out.push({
        ...base,
        id: `etincelle-${type === 'radiants' ? 'radiant' : 'necrotique'}`,
        name: `Étincelle divine (${type})`,
        detail: `Une autre créature à 9 m ou moins : JS de Constitution DD ${dc}, ${n}d8 ${signed(wis)} dégâts ${type}, moitié si réussi`,
        damage: `${n}d8 ${type}`,
        heals: false,
        auto: false,
        save: { ability: 'con', dc, onSuccess: 'moitie', areaRadiusM: null, areaShape: 'sphere' },
        fx: 'halo',
        color,
      });
    }
    // Renvoi des morts-vivants (p. 70) ; Calcination de Mort-vivant au niveau 5 (p. 71) : autant de d8 que le
    // modificateur de Sagesse (1d8 au minimum), dégâts radiants à chaque Mort-vivant qui rate son jet.
    const burn = lvl >= 5 ? Math.max(1, wis) : 0;
    out.push({
      ...base,
      id: 'renvoi',
      name: 'Renvoi des morts-vivants',
      detail:
        `Chaque Mort-vivant de ton choix à 9 m ou moins : JS de Sagesse DD ${dc} ; raté, Effrayé et Neutralisé 1 minute` +
        (burn ? ` et ${burn}d8 dégâts radiants (Calcination)` : ''),
      damage: burn ? `${burn}d8 radiants` : '',
      extraBonus: 0,
      heals: false,
      auto: false,
      noSelf: false,
      save: { ability: 'wis', dc, onSuccess: 'aucun', areaRadiusM: 9, areaShape: 'emanation' },
      onlyUndead: true,
      failStates: ['effrayé', 'neutralisé'],
      fx: 'halo',
      color: '#ffe27a',
    });
    // Radiance de l'Aube, Domaine de la Lumière niveau 3 (p. 74)
    if (cleric.subclass === 'Domaine de la Lumière' && lvl >= 3) {
      out.push({
        ...base,
        id: 'radiance-aube',
        name: "Radiance de l'Aube",
        detail: `Émanation de 9 m : chaque créature de ton choix, JS de Constitution DD ${dc}, 2d10 + ${lvl} dégâts radiants, moitié si réussi`,
        page: 74,
        damage: '2d10 radiants',
        extraBonus: lvl,
        heals: false,
        auto: false,
        noSelf: false,
        save: { ability: 'con', dc, onSuccess: 'moitie', areaRadiusM: 9, areaShape: 'emanation' },
        fx: 'explosion',
        color: '#ffd23f',
      });
    }
  }
  return out;
}
