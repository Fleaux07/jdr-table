import type { Creature, Spell } from '../src/shared/types.js';

/**
 * Exemples ajoutés à la création de la base.
 * Contenu issu du System Reference Document 5.1 (Wizards of the Coast), licence CC-BY-4.0.
 */
const SOURCE = 'SRD 5.1 (CC-BY-4.0)';

const base = {
  kind: 'monster',
  saves: {},
  skills: {},
  damageVulnerabilities: '',
  damageResistances: '',
  damageImmunities: '',
  conditionImmunities: '',
  classLevel: '',
  bonusActions: [],
  reactions: [],
  legendaryActions: [],
  notes: '',
  tokenAssetId: null,
  source: SOURCE,
  spellcasting: null,
} satisfies Partial<Creature>;

export const SRD_CREATURES: Omit<Creature, 'id'>[] = [
  {
    ...base,
    name: 'Gobelin',
    size: 'small',
    creatureType: 'humanoïde (gobelinoïde)',
    alignment: 'neutre mauvais',
    ac: 15,
    acNote: 'armure de cuir, bouclier',
    hpMax: 7,
    hitDice: '2d6',
    speed: { walk: 9 },
    abilities: { str: 8, dex: 14, con: 10, int: 10, wis: 8, cha: 8 },
    skills: { Discrétion: 6 },
    senses: 'vision dans le noir 18 m',
    passivePerception: 9,
    languages: 'commun, gobelin',
    cr: '1/4',
    xp: 50,
    proficiencyBonus: 2,
    traits: [
      {
        name: 'Fuite agile',
        desc: "Le gobelin peut effectuer l'action Se désengager ou Se cacher par une action bonus à chacun de ses tours.",
      },
    ],
    actions: [
      {
        name: 'Cimeterre',
        desc: 'Attaque au corps à corps avec une arme : +4 pour toucher, allonge 1,50 m, une cible. Touché : 5 (1d6 + 2) dégâts tranchants.',
      },
      {
        name: 'Arc court',
        desc: 'Attaque à distance avec une arme : +4 pour toucher, portée 24/96 m, une cible. Touché : 5 (1d6 + 2) dégâts perforants.',
      },
    ],
  },
  {
    ...base,
    name: 'Loup',
    size: 'medium',
    creatureType: 'bête',
    alignment: 'sans alignement',
    ac: 13,
    acNote: 'armure naturelle',
    hpMax: 11,
    hitDice: '2d8 + 2',
    speed: { walk: 12 },
    abilities: { str: 12, dex: 15, con: 12, int: 3, wis: 12, cha: 6 },
    skills: { Discrétion: 4, Perception: 3 },
    senses: '',
    passivePerception: 13,
    languages: '—',
    cr: '1/4',
    xp: 50,
    proficiencyBonus: 2,
    traits: [
      {
        name: 'Odorat et ouïe aiguisés',
        desc: "Le loup a un avantage aux jets de Sagesse (Perception) qui reposent sur l'ouïe ou l'odorat.",
      },
      {
        name: 'Tactique de groupe',
        desc: "Le loup a un avantage aux jets d'attaque contre une créature si au moins un de ses alliés se trouve à 1,50 m ou moins de la créature et n'est pas incapable d'agir.",
      },
    ],
    actions: [
      {
        name: 'Morsure',
        desc: 'Attaque au corps à corps avec une arme : +4 pour toucher, allonge 1,50 m, une cible. Touché : 7 (2d4 + 2) dégâts perforants. Si la cible est une créature, elle doit réussir un jet de sauvegarde de Force DD 11 pour ne pas tomber à terre.',
      },
    ],
  },
  {
    ...base,
    name: 'Ogre',
    size: 'large',
    creatureType: 'géant',
    alignment: 'chaotique mauvais',
    ac: 11,
    acNote: 'armure de peau',
    hpMax: 59,
    hitDice: '7d10 + 21',
    speed: { walk: 12 },
    abilities: { str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7 },
    senses: 'vision dans le noir 18 m',
    passivePerception: 8,
    languages: 'commun, géant',
    cr: '2',
    xp: 450,
    proficiencyBonus: 2,
    traits: [],
    actions: [
      {
        name: 'Massue',
        desc: 'Attaque au corps à corps avec une arme : +6 pour toucher, allonge 1,50 m, une cible. Touché : 13 (2d8 + 4) dégâts contondants.',
      },
      {
        name: 'Javeline',
        desc: 'Attaque au corps à corps ou à distance avec une arme : +6 pour toucher, allonge 1,50 m ou portée 9/36 m, une cible. Touché : 11 (2d6 + 4) dégâts perforants.',
      },
    ],
  },
];

/**
 * PNJ ajoutés après coup : chacun n'est ajouté qu'une fois (clé enregistrée dans settings).
 * Traduction du SRD 5.1 ; distances converties en mètres (5 ft = 1,50 m, 30 ft = 9 m).
 */
export const SRD_NPCS: { key: string; creature: Omit<Creature, 'id'> }[] = [
  {
    key: 'npc:acolyte',
    creature: {
      ...base,
      kind: 'npc',
      name: 'Acolyte',
      size: 'medium',
      creatureType: 'humanoïde (toutes races)',
      alignment: 'tout alignement',
      ac: 10,
      acNote: '',
      hpMax: 9,
      hitDice: '2d8',
      speed: { walk: 9 },
      abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 14, cha: 11 },
      skills: { Médecine: 4, Religion: 2 },
      senses: '',
      passivePerception: 12,
      languages: 'une langue au choix (généralement le commun)',
      cr: '1/4',
      xp: 50,
      proficiencyBonus: 2,
      traits: [],
      actions: [
        {
          name: 'Gourdin',
          desc: 'Attaque au corps à corps avec une arme : +2 pour toucher, allonge 1,50 m, une cible. Touché : 2 (1d4) dégâts contondants.',
        },
      ],
      notes:
        "Les acolytes sont des membres subalternes du clergé, qui répondent généralement à un prêtre. Ils remplissent diverses fonctions au temple et reçoivent de leur divinité un modeste pouvoir d'incantation.",
      source: `${SOURCE}, traduit`,
      // « The acolyte is a 1st-level spellcaster… has the following cleric spells prepared »
      spellcasting: {
        ability: 'wis',
        saveDc: 12,
        attackBonus: 4,
        casterLevel: 1,
        spellList: 'clerc',
        slots: { 1: 3 },
        spells: [
          { name: 'lumière', nameEn: 'light', level: 0, uses: 'à volonté' },
          { name: 'flamme sacrée', nameEn: 'sacred flame', level: 0, uses: 'à volonté' },
          { name: 'thaumaturgie', nameEn: 'thaumaturgy', level: 0, uses: 'à volonté' },
          { name: 'bénédiction', nameEn: 'bless', level: 1, uses: '' },
          { name: 'soins', nameEn: 'cure wounds', level: 1, uses: '' },
          { name: 'sanctuaire', nameEn: 'sanctuary', level: 1, uses: '' },
        ],
      },
    },
  },
];

/**
 * Sorts remplis à la main par le MJ : chacun n'est appliqué qu'une fois (clé dans settings).
 * Si le sort existe déjà (ex. créé vide avec une fiche de monstre), on remplit SA ligne :
 * les liens avec les créatures sont conservés.
 */
export const SPELLS: { key: string; spell: Omit<Spell, 'id'> }[] = [
  {
    key: 'spell:soins',
    spell: {
      name: 'Soins',
      nameEn: 'cure wounds',
      level: 1,
      school: 'évocation',
      castingTime: '1 action',
      range: 'contact',
      components: 'V, S',
      duration: 'instantanée',
      concentration: false,
      ritual: false,
      description:
        "Une créature que vous touchez récupère un nombre de points de vie égal à 1d8 + le modificateur de votre caractéristique d'incantation. Ce sort n'a pas d'effet sur les morts-vivants et les artificiels.",
      higherLevels:
        "Lorsque vous lancez ce sort en utilisant un emplacement de sort de niveau 2 ou supérieur, la quantité de points de vie récupérés est augmentée de 1d8 pour chaque niveau d'emplacement au-delà du niveau 1.",
      source: '',
    },
  },
];
