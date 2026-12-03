import type { CharacterData, Creature, SpellData, SpellMechanics } from '../src/shared/types.js';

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
export const SPELLS: { key: string; spell: SpellData; mechanics?: SpellMechanics }[] = [
  {
    key: 'spell:decharge-occulte',
    spell: {
      name: 'Décharge occulte',
      nameEn: 'Eldritch Blast',
      level: 0,
      school: 'évocation',
      castingTime: 'action',
      range: '36 m',
      components: 'V, S',
      duration: 'instantanée',
      concentration: false,
      ritual: false,
      // MdJ 2024 p. 273
      description:
        "Vous projetez un rayon d'énergie crépitante. Effectuez une attaque de sort à distance contre une créature ou un objet à portée. Si l'attaque touche, la cible subit 1d10 dégâts de force.",
      higherLevels:
        "Amélioration de sort mineur. Le sort produit deux rayons au niveau 5, trois au niveau 11 et quatre au niveau 17. Vous pouvez viser la même cible avec ces rayons ou les répartir entre plusieurs cibles. Effectuez un jet d'attaque séparé pour chaque rayon.",
      classes: 'Occultiste',
      source: 'Manuel des joueurs 2024',
    },
    // MdJ 2024 p. 273 : attaque de sort à distance, 1d10 force, 36 m, 1/2/3/4 rayons aux niveaux 1/5/11/17.
    mechanics: {
      resolution: 'attaque_distance',
      saveAbility: '',
      damage: '1d10 force',
      rangeM: 36,
      rays: { '1': 1, '5': 2, '11': 3, '17': 4 },
    },
  },
  {
    key: 'spell:soins',
    spell: {
      name: "Soins",
      nameEn: "Cure Wounds",
      level: 1,
      school: "abjuration",
      castingTime: 'action',
      range: "contact",
      components: "V, S",
      duration: "instantanée",
      concentration: false,
      ritual: false,
      // MdJ 2024 p. 330
      description: [
        "La créature que vous touchez physiquement récupère un nombre de points de vie égal à 2d8 + votre modificateur de caractéristique d'incantation.",
      ].join('\n'),
      higherLevels: "Emplacement de niveau supérieur. Les soins augmentent de 2d8 par niveau d'emplacement au-delà du 1er.",
      classes: "Barde, Clerc, Druide, Paladin, Rôdeur",
      source: 'Manuel des joueurs 2024',
    },
    mechanics: { resolution: 'automatique', saveAbility: '', damage: '2d8', rangeM: 1.5, rays: null, rollEffect: 'soins', addAbilityMod: true },
  },

  {
    key: 'spell:prestidigitation',
    spell: {
      name: "Prestidigitation",
      nameEn: "Prestidigitation",
      level: 0,
      school: "transmutation",
      castingTime: 'action',
      range: "3 m",
      components: "V, S",
      duration: "jusqu'à 1 heure",
      concentration: false,
      ritual: false,
      // MdJ 2024 p. 320
      description: [
        "Vous produisez un effet magique à portée. Choisissez l'effet parmi les options ci-après. Si vous lancez ce sort plusieurs fois, vous pouvez faire coexister jusqu'à trois de ces effets non instantanés.",
        "Effet sensoriel. Vous produisez un effet sensoriel instantané et inoffensif, comme une pluie d'étincelles, une petite rafale, quelques notes de musique ou une odeur étrange.",
        "Jeu avec le feu. Vous allumez ou éteignez une bougie, une torche ou un petit feu de camp, en un instant.",
        "Nettoyage ou maculage. Vous nettoyez ou souillez en un instant un objet dont le volume ne dépasse pas 30 litres (ou 0,03 m3).",
        "Sensation mineure. Vous refroidissez, réchauffez ou parfumez de la matière inerte pendant 1 heure, à condition que son volume ne dépasse pas 30 litres (ou 0,03 m3).",
        "Marque magique. Vous faites apparaître pendant 1 heure, sur un objet ou une surface, une couleur, une petite marque ou un symbole.",
        "Création mineure. Vous créez une babiole non magique ou une image illusoire qui tient dans votre main. Elle persiste jusqu'à la fin de votre tour suivant. Une telle babiole ne peut pas infliger de dégâts et n'a aucune valeur monétaire.",
      ].join('\n'),
      higherLevels: "",
      classes: "Barde, Ensorceleur, Magicien, Occultiste",
      source: 'Manuel des joueurs 2024',
    },
    mechanics: { resolution: '', saveAbility: '', damage: '', rangeM: 3, rays: null },
  },

  {
    key: 'spell:injonction',
    spell: {
      name: 'Injonction',
      nameEn: 'Command',
      level: 1,
      school: 'enchantement',
      castingTime: 'action',
      range: '18 m',
      components: 'V',
      duration: 'instantanée',
      concentration: false,
      ritual: false,
      // MdJ 2024 p. 296
      description: [
        "Vous adressez un simple mot de commande à une créature que vous voyez à portée. La cible doit réussir un jet de sauvegarde de Sagesse sous peine de devoir s'y soumettre à son tour suivant. Choisissez votre ordre parmi les options suivantes :",
        "Approche. La cible se déplace dans votre direction par le chemin le plus court et direct, et termine son tour si elle se retrouve dans un rayon de 1,50 m de vous.",
        "Halte. À son tour, la cible ne se déplace pas, et n'entreprend ni action ni action Bonus.",
        "Lâche. La cible lâche ce qu'elle tient et termine son tour.",
        "Fuis. La cible consacre son tour à s'éloigner de vous par le moyen le plus rapide.",
        "Rampe. La cible subit l'état À terre et termine son tour.",
      ].join('\n'),
      higherLevels:
        "Emplacement de niveau supérieur. Vous pouvez affecter une créature supplémentaire par niveau d'emplacement au-delà du 1er.",
      classes: 'Barde, Clerc, Paladin',
      source: 'Manuel des joueurs 2024',
    },
    // MdJ 2024 p. 296 : jet de sauvegarde de Sagesse, 18 m
    mechanics: { resolution: 'sauvegarde', saveAbility: 'wis', damage: '', rangeM: 18, rays: null },
  },
  {
    key: 'spell:trait-ensorcele',
    spell: {
      name: "Trait ensorcelé",
      nameEn: "Witch Bolt",
      level: 1,
      school: "évocation",
      castingTime: 'action',
      range: "18 m",
      components: "V, S, M (une petite branche frappée par la foudre)",
      duration: "jusqu'à 1 minute",
      concentration: true,
      ritual: false,
      // MdJ 2024 p. 340
      description: [
        "Un rayon d'énergie crépitante file vers une créature à portée en formant un arc de foudre entre elle et vous. Effectuez contre elle une attaque de sort à distance. Si l'attaque touche, la cible subit 2d12 dégâts de foudre.",
        "À chacun de vos tours suivants, vous pouvez par une action Bonus lui infliger automatiquement 1d12 dégâts de foudre, même si la première attaque est ratée.",
        "Le sort se termine si la cible se retrouve hors de portée ou encore si elle bénéficie d'un Abri total vis-à-vis de vous.",
      ].join('\n'),
      higherLevels: "Emplacement de niveau supérieur. Les dégâts initiaux augmentent de 1d12 par niveau d'emplacement au-delà du 1er.",
      classes: "Ensorceleur, Magicien, Occultiste",
      source: 'Manuel des joueurs 2024',
    },
    // Attaque de sort à distance, 2d12 foudre, 18 m
    mechanics: { resolution: 'attaque_distance', saveAbility: '', damage: '2d12 foudre', rangeM: 18, rays: null },
  },

];

/**
 * Personnages joueurs, recopiés depuis leur fiche papier (seulement ce qui y est écrit).
 * Chacun n'est importé qu'une fois (clé dans settings).
 */
export const PLAYER_CHARACTERS: CharacterData[] = [
  {
    key: 'pc:nalna',
    name: 'Nalna',
    playerName: '',
    race: { name: 'Tieffelin', size: 'medium', speedM: 9 },
    background: { name: 'Hanté' },
    alignment: 'Loyal neutre',
    xp: 0,
    abilities: { str: 12, dex: 12, con: 14, int: 14, wis: 11, cha: 14 },
    saveProfs: ['wis', 'cha'],
    skillProfs: { arcana: 1, intimidation: 1, investigation: 1, survival: 1 },
    ac: 12,
    speedM: 9,
    hpMax: 10,
    profWeapons: 'armes courantes',
    profArmor: 'armures légères',
    profTools: '',
    languages: 'commun, céleste, commun des profondeurs, infernal',
    coins: { cp: 0, sp: 0, ep: 0, gp: 90, pp: 0 },
    personality: '...',
    ideals: '',
    bonds: '',
    flaws: 'aucun',
    age: '20',
    height: '1,65 m',
    weight: '60 kg',
    eyes: 'marron',
    skin: 'rouge',
    hair: 'roux',
    appearance: 'belle',
    backstory: 'Hanté\n...',
    notes:
      'Race sur la fiche : « Tieffelin (f) ». « Liste de sorts étendue » porte un astérisque sur la fiche. ' +
      "Équipement (total indiqué sur la fiche) : 60,75 kg, coût 177,4 po.",
    classes: [{ name: 'Occultiste', subclass: 'Fiélon', level: 1, hitDie: 'd8', spellAbility: 'cha', saveProfs: ['wis', 'cha'] }],
    spells: [
      { name: 'Décharge occulte', level: 0 },
      { name: 'Prestidigitation', level: 0 },
      { name: 'Trait ensorcelé', level: 1 },
      { name: 'Injonction', level: 1 },
    ],
    spellSlots: [{ level: 1, kind: 'pacte', max: 1 }],
    items: [
      { name: 'Dague', quantity: 2, category: 'arme', properties: 'finesse, légère, lancer (portée 6 m/18 m)' },
      { name: 'Hachette', quantity: 1, category: 'arme', properties: 'légère, lancer (portée 6 m/18 m)' },
      { name: 'Armure de cuir', quantity: 1, category: 'armure' },
      { name: 'Focaliseur arcanique/sceptre', quantity: 1 },
      { name: 'Sac à dos', quantity: 1 },
      { name: 'Pied-de-biche', quantity: 2 },
      { name: 'Marteau', quantity: 2 },
      { name: 'Piton', quantity: 10 },
      { name: 'Torche', quantity: 13 },
      { name: "Boîte d'allume-feu", quantity: 2 },
      { name: 'Rations/1 jour', quantity: 10 },
      { name: 'Gourde', quantity: 1 },
      { name: 'Corde en chanvre de 15 m', quantity: 1 },
      { name: 'Coffre', quantity: 1 },
      { name: 'Symbole sacré/amulette', quantity: 1 },
      { name: 'Eau bénite/flasque', quantity: 1 },
      { name: 'Menottes', quantity: 1 },
      { name: 'Miroir en acier', quantity: 1 },
      { name: 'Huile/flasque', quantity: 1 },
      { name: 'Vêtements communs', quantity: 1 },
      { name: 'Pieu en bois', quantity: 3 },
      { name: 'Babiole spéciale', quantity: 1 },
    ],
    attacks: [
      { name: 'Dague', attackBonus: '+3', damage: '1d4+1 perforant', notes: 'finesse, légère, lancer (portée 6 m/18 m)', item: 'Dague' },
      { name: 'Hachette', attackBonus: '+3', damage: '1d6+1 tranchant', notes: 'légère, lancer (portée 6 m/18 m)', item: 'Hachette' },
    ],
    features: [
      { name: 'Liste de sorts étendue', sourceType: 'classe', source: 'Occultiste', level: 1 },
      { name: 'Bénédiction du ténébreux', sourceType: 'classe', source: 'Occultiste', level: 1 },
      { name: 'Magie de pacte', sourceType: 'classe', source: 'Occultiste', level: 1 },
      { name: 'Vision dans le noir (18 m)', sourceType: 'race', source: 'Tieffelin' },
      { name: 'Résistance infernale (feu)', sourceType: 'race', source: 'Tieffelin' },
      { name: 'Ascendance infernale (thaumaturgie à volonté)', sourceType: 'race', source: 'Tieffelin' },
      { name: 'Coeur des ténèbres', sourceType: 'historique', source: 'Hanté' },
    ],
  },
];
