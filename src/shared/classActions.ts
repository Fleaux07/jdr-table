// Effets d'aptitudes de classe lancés depuis le téléphone, comme un sort : cible ou zone sur la carte, jets de
// sauvegarde, dés. Le téléphone en tire la liste des choix ; le serveur, ce qu'il lance (mêmes valeurs des deux côtés).
// Conduit divin du Clerc (MdJ 2024 p. 70-71, 74) et du Paladin (p. 148-149, 151, 153, 155).
// Un effet sans cible ni dés sur la carte (announce) dépense seulement l'utilisation et prévient le MJ.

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
  rays?: number; // plusieurs cibles choisies une à une (Abjuration d'ennemis : autant que le modificateur de Charisme)
  announce?: string; // effet sans carte : texte envoyé au MJ et au joueur
  bardicDie?: string; // la cible reçoit ce dé d'Inspiration bardique (« d8 »)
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
  const bard = c.classes.find((k) => k.name === 'Barde');
  if (bard) {
    // Inspiration bardique (MdJ 2024 p. 59) : action Bonus, une autre créature à 18 m qui te voit ou t'entend reçoit
    // ton dé : d6, d8 au niveau 5, d10 au niveau 10, d12 au niveau 15 (colonne Dé bardique).
    const die = bard.level >= 15 ? 'd12' : bard.level >= 10 ? 'd10' : bard.level >= 5 ? 'd8' : 'd6';
    out.push({
      id: 'inspiration',
      resourceKey: `${bard.classId}/inspiration`,
      name: 'Inspiration bardique',
      detail: `Une autre créature à 18 m ou moins qui te voit ou t'entend reçoit ton ${die} pendant 1 heure (un seul à la fois)`,
      page: 59,
      rangeM: 18,
      damage: '',
      extraBonus: 0,
      heals: false,
      auto: true,
      noSelf: true,
      save: null,
      onlyUndead: false,
      failStates: [],
      fx: 'halo',
      color: '#ff8fd8',
      bardicDie: die,
    });
  }
  const paladin = c.classes.find((k) => k.name === 'Paladin');
  // Conduit divin du Paladin : à partir du niveau 3 (MdJ 2024 p. 148-149)
  if (paladin && paladin.level >= 3) {
    const resourceKey = `${paladin.classId}/conduit`;
    const cha = c.derived.mods.cha;
    const dc = 8 + c.derived.proficiencyBonus + cha; // DD des sorts du Paladin (Charisme), p. 149
    const lvl = paladin.level;
    const sub = paladin.subclass;
    const base = {
      resourceKey, rangeM: 0, damage: '', extraBonus: 0, heals: false, auto: true, noSelf: false, save: null,
      onlyUndead: false, failStates: [] as string[], fx: 'halo' as FxKind, color: '#ffd23f',
    };
    const announce = (id: string, name: string, page: number, detail: string): ClassAction => ({ ...base, id, name, page, detail, announce: detail });
    out.push(
      announce('perception-divine', 'Perception divine', 149,
        "Action Bonus : pendant 10 minutes (ou jusqu'à l'état Neutralisé), tu sais où sont les Célestes, Fiélons et Morts-vivants à 18 m ou moins, et leur type ; tu détectes aussi les lieux et objets consacrés ou profanés."),
    );
    if (lvl >= 9) {
      // Abjuration d'ennemis (p. 149) : autant de cibles que le modificateur de Charisme (1 au minimum), à 18 m
      const n = Math.max(1, cha);
      out.push({
        ...base,
        id: 'abjuration',
        name: "Abjuration d'ennemis",
        page: 149,
        detail: `Jusqu'à ${n} créature(s) à 18 m ou moins : JS de Sagesse DD ${dc} ; raté, Effrayé 1 minute ou jusqu'à subir des dégâts (une seule chose par tour : se déplacer, action ou action Bonus)`,
        rangeM: 18,
        auto: false,
        noSelf: true,
        save: { ability: 'wis', dc, onSuccess: 'aucun', areaRadiusM: null, areaShape: 'sphere' },
        failStates: ['effrayé'],
        rays: n,
        color: '#c0392b',
      });
    }
    if (sub === 'Serment des Anciens') {
      // Courroux de la nature (p. 151) : chaque créature de ton choix à 4,50 m ; le MJ retire les alliés de la zone
      out.push({
        ...base,
        id: 'courroux-nature',
        name: 'Courroux de la nature',
        page: 151,
        detail: `Créatures de ton choix à 4,50 m ou moins : JS de Force DD ${dc} ; raté, Entravé 1 minute (nouveau JS à la fin de chacun de ses tours)`,
        auto: false,
        save: { ability: 'str', dc, onSuccess: 'aucun', areaRadiusM: 4.5, areaShape: 'emanation' },
        failStates: ['entravé'],
        fx: 'acide',
        color: '#4caf50',
      });
    }
    if (sub === 'Serment de Dévotion') {
      out.push(announce('arme-sacree', 'Arme sacrée', 153,
        `Pendant l'action Attaque : pendant 10 minutes, +${Math.max(1, cha)} aux jets d'attaque avec ton arme de corps à corps, dégâts normaux ou radiants au choix ; Lumière vive sur 6 m et faible sur 6 m de plus.`));
    }
    if (sub === 'Serment de Gloire') {
      out.push(
        announce('athlete', "Athlète d'exception", 153,
          "Action Bonus : pendant 1 heure, Avantage aux tests de Force (Athlétisme) et de Dextérité (Acrobaties), sauts en longueur et en hauteur + 3 m."),
        announce('chatiment-exaltation', "Châtiment d'exaltation", 153,
          `Juste après châtiment divin : répartis 2d8 + ${lvl} PV temporaires entre des créatures de ton choix à 9 m ou moins, toi compris (le MJ les ajoute).`),
      );
    }
    if (sub === 'Serment de Vengeance') {
      out.push(announce('voeu-hostilite', "Vœu d'hostilité", 155,
        "Pendant l'action Attaque : une créature que tu vois à 9 m ou moins ; Avantage à tes jets d'attaque contre elle pendant 1 minute (transférable si elle tombe à 0 PV)."));
    }
  }
  return out;
}
