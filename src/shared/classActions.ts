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
  cost?: number; // points dépensés (1 par défaut)
  attackBonus?: number; // jet d'attaque d'arme (attaques à mains nues du Moine)
  icon?: string;
  // Dés lancés par le joueur sur son téléphone pour un effet sur lui-même (announce) : PV temporaires ou soins
  selfRoll?: { count: number; sides: number; bonus: number; min?: number; kind: 'temp' | 'heal' };
  restore?: string; // ressource rendue entièrement (Métabolisme surnaturel : tous les points de Credo)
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
  monkActions(c, out);
  return out;
}

/** Dé d'Arts martiaux (MdJ 2024 p. 128, colonne Arts martiaux). */
export const martialDie = (level: number) => (level >= 17 ? 12 : level >= 11 ? 10 : level >= 5 ? 8 : 6);

/** Points de Credo du Moine (MdJ 2024 p. 128-133) et Métabolisme surnaturel. */
function monkActions(c: Character, out: ClassAction[]) {
  const monk = c.classes.find((k) => k.name === 'Moine');
  if (!monk || monk.level < 2) return;
  const lvl = monk.level;
  const resourceKey = `${monk.classId}/credo`;
  const meta = metabolismAction(c);
  if (meta) out.push(meta);
  const d = c.derived;
  const die = martialDie(lvl);
  const wis = d.mods.wis;
  const dex = d.mods.dex;
  const dc = 8 + wis + d.proficiencyBonus; // p. 128 : DD des aptitudes de Credo
  // Attaques lestes (p. 127) : Dextérité au lieu de Force pour les attaques à mains nues
  const strike = Math.max(d.mods.str, dex);
  const base = {
    resourceKey, rangeM: 0, damage: '', extraBonus: 0, heals: false, auto: true, noSelf: false, save: null,
    onlyUndead: false, failStates: [] as string[], fx: 'halo' as FxKind, color: '#f0a030', icon: '☯️',
  };
  const announce = (id: string, name: string, page: number, detail: string, extra: Partial<ClassAction> = {}): ClassAction => ({
    ...base, id, name, page, detail, announce: detail, ...extra,
  });
  const sub = monk.subclass;
  const palm = sub === 'Credo de la Paume' && lvl >= 3;
  // Déluge de coups (p. 128) : deux attaques à mains nues par une action Bonus ; trois au niveau 10 (Credo accru, p. 129)
  const n = lvl >= 10 ? 3 : 2;
  out.push({
    ...base,
    id: 'deluge',
    name: 'Déluge de coups',
    page: 128,
    detail:
      `Action Bonus : ${n} attaques à mains nues (+${d.proficiencyBonus + strike}, 1d${die} ${signed(strike)} contondants${lvl >= 6 ? ' ou de force' : ''})` +
      (palm ? ' ; à chaque coup, Technique de la Paume : Bourrade (JS For, repoussé de 4,50 m), Hésitation (pas d\'attaque d\'Opportunité) ou Renversement (JS Dex, À terre), DD ' + dc : ''),
    rangeM: 1.5,
    damage: `1d${die} contondants`,
    extraBonus: strike,
    auto: false,
    noSelf: true,
    attackBonus: d.proficiencyBonus + strike,
    rays: n,
    fx: 'epee',
    color: '#f0a030',
  });
  out.push(
    lvl >= 10
      ? announce('patience', 'Patience défensive', 128,
          `Action Bonus : actions Désengagement et Esquive, et 2d${die} PV temporaires (Credo accru).`,
          { selfRoll: { count: 2, sides: die, bonus: 0, kind: 'temp' } })
      : announce('patience', 'Patience défensive', 128, 'Action Bonus : actions Désengagement et Esquive.'),
    announce('vent', 'Porté par le vent', 128,
      "Action Bonus : actions Désengagement et Pointe, distance de saut doublée ce tour" +
        (lvl >= 10 ? " ; tu peux emmener une créature consentante de taille G ou moins à 1,50 m (pas d'attaque d'Opportunité contre elle)." : '.') +
        (sub === 'Credo des Éléments' && lvl >= 17 ? ` Foulée destructrice : Vitesse +6 m, 1d${die} dégâts (acide, feu, foudre, froid ou tonnerre) aux créatures de ton choix dont tu t'approches à 1,50 m (une fois par créature).` : '')),
  );
  if (lvl >= 3) {
    // Déviation d'assaut (p. 128-129) : dégâts réduits à 0, 1 point pour renvoyer l'impact
    out.push({
      ...base,
      id: 'deviation',
      name: "Déviation d'assaut (renvoi)",
      page: 129,
      detail: `Après avoir réduit les dégâts d'une attaque à 0 : une créature à 1,50 m (corps à corps) ou 18 m (distance), JS de Dextérité DD ${dc} ; raté, 2d${die} ${signed(dex)} dégâts du type de l'attaque`,
      rangeM: 18,
      damage: `2d${die} (type de l'attaque)`,
      extraBonus: dex,
      auto: false,
      noSelf: true,
      save: { ability: 'dex', dc, onSuccess: 'aucun', areaRadiusM: null, areaShape: 'sphere' },
      fx: 'epee',
    });
  }
  if (lvl >= 5) {
    // Frappe étourdissante (p. 129) : une fois par tour, sur une créature touchée
    out.push({
      ...base,
      id: 'frappe-etourdissante',
      name: 'Frappe étourdissante',
      page: 129,
      detail: `Une fois par tour, la créature que tu viens de toucher : JS de Constitution DD ${dc} ; raté, Étourdi jusqu'au début de ton prochain tour ; réussi, Vitesse réduite de moitié et prochaine attaque contre elle avec l'Avantage (le MJ l'applique)`,
      rangeM: 1.5,
      auto: false,
      noSelf: true,
      save: { ability: 'con', dc, onSuccess: 'aucun', areaRadiusM: null, areaShape: 'sphere' },
      failStates: ['étourdi'],
      fx: 'halo',
      color: '#f1c40f',
    });
  }
  if (lvl >= 14) out.push(announce('survivant', 'Survivant discipliné', 129, 'Tu rejoues un jet de sauvegarde raté ; le nouveau jet compte.'));
  if (lvl >= 18) {
    out.push(announce('defense-superieure', 'Défense supérieure', 129,
      "Au début de ton tour, pendant 1 minute (ou jusqu'à l'état Neutralisé) : Résistance à tous les dégâts sauf de force.", { cost: 3 }));
  }

  if (sub === 'Credo des Éléments' && lvl >= 3) {
    out.push(announce('harmonisation', 'Harmonisation élémentaire', 130,
      "Au début de ton tour, 10 minutes (fin si Neutralisé) : allonge +3 m à mains nues ; tes coups peuvent infliger acide, feu, foudre, froid ou tonnerre et imposer un JS de Force (DD " + dc + ") pour déplacer la cible de 3 m" +
        (lvl >= 11 ? ' ; Vitesse de vol et de nage égales à ta Vitesse' : '') +
        (lvl >= 17 ? ` ; une fois par tour, +1d${die} dégâts sur un coup à mains nues ; Résistance à acide, feu, foudre, froid ou tonnerre (au choix à chaque tour)` : '') + '.'));
    if (lvl >= 6) {
      // Décharge élémentaire (p. 130) : Sphère de 6 m à 36 m, JS Dex, 3 dés d'Arts martiaux, moitié si réussi
      for (const [type, color, fx] of [['acide', '#8bc34a', 'acide'], ['feu', '#ff6b2c', 'explosion'], ['foudre', '#7fd3ff', 'foudre'], ['froid', '#9fd8ff', 'explosion'], ['tonnerre', '#b39ddb', 'explosion']] as const) {
        out.push({
          ...base,
          id: `decharge-${type}`,
          name: `Décharge élémentaire (${type})`,
          page: 130,
          detail: `Action Magie, 2 points : Sphère de 6 m de rayon à 36 m ou moins, JS de Dextérité DD ${dc}, 3d${die} dégâts de ${type}, moitié si réussi`,
          cost: 2,
          rangeM: 36,
          damage: `3d${die} ${type}`,
          auto: false,
          save: { ability: 'dex', dc, onSuccess: 'moitie', areaRadiusM: 6, areaShape: 'sphere' },
          fx: fx as FxKind,
          color,
        });
      }
    }
  }
  if (sub === 'Credo de la Miséricorde' && lvl >= 3) {
    // Main guérisseuse (p. 131) : toucher une créature, 1 dé d'Arts martiaux + Sagesse PV
    out.push({
      ...base,
      id: 'main-guerisseuse',
      name: 'Main guérisseuse',
      page: 131,
      detail: `Action Magie : une créature touchée regagne 1d${die} ${signed(wis)} PV` + (lvl >= 6 ? " ; tu peux aussi mettre fin à Aveuglé, Assourdi, Empoisonné, Étourdi ou Paralysé (le MJ retire l'état)" : ''),
      rangeM: 1.5,
      damage: `1d${die} PV`,
      extraBonus: wis,
      heals: true,
      fx: 'soin',
      color: '#5be37d',
    });
    // Main meurtrissante (p. 131) : une fois par tour, sur une créature touchée et blessée à mains nues
    out.push({
      ...base,
      id: 'main-meurtrissante',
      name: 'Main meurtrissante',
      page: 131,
      detail: `Une fois par tour, la créature que tu viens de blesser à mains nues : 1d${die} ${signed(wis)} dégâts nécrotiques en plus` + (lvl >= 6 ? ", et l'état Empoisonné jusqu'à la fin de ton prochain tour (le MJ le pose)" : ''),
      rangeM: 1.5,
      damage: `1d${die} nécrotiques`,
      extraBonus: wis,
      noSelf: true,
      fx: 'halo',
      color: '#8e44ad',
    });
    if (lvl >= 17) {
      out.push(announce('ultime-misericorde', "Main de l'ultime miséricorde", 132,
        "Action Magie, 5 points : un cadavre mort depuis 24 h au plus revient à la vie avec 4d10 " + signed(wis) + " PV, débarrassé d'Aveuglé, Assourdi, Empoisonné, Étourdi et Paralysé. Une fois par Repos long.", { cost: 5 }));
    }
  }
  if (sub === "Credo de l'Ombre" && lvl >= 3) {
    out.push(announce('tenebres', 'Ténèbres', 132,
      "Tu lances le sort ténèbres sans composante ; tu vois dans sa zone, et tu peux la déplacer de 18 m au plus au début de chacun de tes tours."));
    if (lvl >= 11) {
      out.push(announce('foulee-ombre', "Foulée d'ombre améliorée", 132,
        "Foulée d'ombre sans condition de lumière ; tu peux faire une attaque à mains nues juste après la téléportation."));
    }
    if (lvl >= 17) {
      out.push(announce('linceul', "Linceul d'ombre", 133,
        "Action Magie, 3 points (dans la Lumière faible ou les Ténèbres) : 1 minute, Déluge de coups sans point de Credo, traverser les créatures (Terrain difficile), état Invisible.", { cost: 3 }));
    }
  }
  if (palm && lvl >= 17) {
    out.push(announce('paume-vibratoire', 'Paume vibratoire', 133,
      `Sur une créature touchée à mains nues, 4 points : vibrations pendant ${lvl} jours. Pour y mettre fin (action, ou une attaque de l'action Attaque) : JS de Constitution DD ${dc}, 10d12 dégâts de force, moitié si réussi.`, { cost: 4 }));
  }
}

/** Métabolisme surnaturel (MdJ 2024 p. 128) : sa propre ressource, une fois par Repos long. */
export function metabolismAction(c: Character): ClassAction | null {
  const monk = c.classes.find((k) => k.name === 'Moine');
  if (!monk || monk.level < 2) return null;
  const die = martialDie(monk.level);
  const detail = `En jouant l'Initiative : tu récupères tous tes points de Credo et 1d${die} + ${monk.level} PV.`;
  return {
    id: 'metabolisme', resourceKey: `${monk.classId}/metabolisme`, name: 'Métabolisme surnaturel', detail, announce: detail, page: 128,
    rangeM: 0, damage: '', extraBonus: 0, heals: false, auto: true, noSelf: false, save: null, onlyUndead: false, failStates: [],
    fx: 'soin', color: '#5be37d', icon: '☯️',
    selfRoll: { count: 1, sides: die, bonus: monk.level, kind: 'heal' },
    restore: `${monk.classId}/credo`,
  };
}
