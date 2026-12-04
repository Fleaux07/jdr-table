import type { Ability, CreatureSize, FeatInfo, SpellData, SpellMechanics, TraitEffect } from '../src/shared/types.js';

// Catalogues de RÈGLES uniquement (sorts de départ, classes, espèces, dons), appliqués une fois chacun.
// Les données de CAMPAGNE (bestiaire, PNJ, personnages joueurs) ne sont pas dans le code : elles vivent dans la base
// et passent d'un PC à l'autre par ⚙️ Paramètres → Exporter / Importer la campagne (.jdr).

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
 * Catalogue des classes et de leurs sous-classes (Manuel des joueurs 2024). Chacune n'est appliquée qu'une fois
 * (clé dans settings) : une classe déjà en base (même nom) est complétée, pas recréée.
 * `aliases` : anciens noms de la sous-classe écrits sur les fiches, renommés au nom du livre.
 */
export const CLASSES: {
  key: string;
  name: string;
  hitDie: string;
  spellAbility: Ability | null;
  saveProfs: Ability[];
  subclassLevel: number;
  source: string;
  subclasses: { name: string; aliases?: string[]; source: string }[];
}[] = [
  {
    key: 'class:occultiste',
    name: 'Occultiste',
    // MdJ 2024 p. 135 (Traits de base) : d8 par niveau, Sagesse et Charisme ; p. 136 : Charisme, caractéristique d'incantation
    hitDie: 'd8',
    spellAbility: 'cha',
    saveProfs: ['wis', 'cha'],
    // MdJ 2024 p. 136 : « Niveau 3 : Sous-classe d'Occultiste »
    subclassLevel: 3,
    source: 'Manuel des joueurs 2024, p. 134',
    // MdJ 2024 p. 143 : Protecteur Fiélon
    subclasses: [{ name: 'Protecteur Fiélon', aliases: ['Fiélon'], source: 'Manuel des joueurs 2024, p. 143' }],
  },
];

/**
 * Catalogue des dons (Manuel des joueurs 2024, chapitre 5). Ids stables (« feat:… ») : les dons des personnages y
 * sont liés. Pour l'instant : les 10 dons d'origines (p. 200-202). Un don ne se prend qu'une fois, sauf « Répétable »
 * (p. 199). Les effets que l'appli ne sait pas calculer restent dans le texte.
 */
const MDJ_FEAT = (p: number) => `Manuel des joueurs 2024, p. ${p}`;
export const FEATS: FeatInfo[] = [
  {
    id: 'feat:bagarreur-de-tavernes',
    name: 'Bagarreur de tavernes',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description: [
      'Vous recevez les bénéfices suivants.',
      "Attaque à mains nues améliorée. Lorsque vous touchez avec votre attaque à mains nues et infligez des dégâts, vous pouvez infliger un total de dégâts contondants égal à 1d4 + votre modificateur de Force à la place des dégâts normaux d'attaque à mains nues.",
      "Relancer des dégâts. Chaque fois que vous jouez un dé de dégâts pour votre attaque à mains nues, vous pouvez relancer le dé si le résultat est un 1, le nouveau jet s'appliquant alors.",
      'Armement improvisé. Vous avez la maîtrise des armes improvisées.',
      "Bourrade. Lorsque vous touchez une créature avec une attaque à mains nues dans le cadre de votre action Attaque à votre tour, vous pouvez infliger les dégâts de l'attaque à la cible et la repousser de 1,50 m. Vous ne pouvez recourir à ce bénéfice qu'une seule fois par tour.",
    ].join('\n'),
    // MdJ 2024 p. 200 : Armement improvisé
    effects: [{ type: 'maitrise', kind: 'arme', key: 'armes improvisées' }],
    source: MDJ_FEAT(200),
  },
  {
    id: 'feat:chanceux',
    name: 'Chanceux',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description: [
      'Vous recevez les bénéfices suivants.',
      'Points de chance. Vous disposez d\'un nombre de points de chance égal à votre bonus de maîtrise et pouvez les dépenser pour obtenir les bénéfices suivants. Vous récupérez les points de chance dépensés en terminant un Repos long.',
      "Avantage. Lorsque vous jouez un d20 dans le cadre d'un Test d20, vous pouvez dépenser 1 point de chance pour vous octroyer l'Avantage à ce jet.",
      "Désavantage. Lorsqu'une créature joue un d20 dans le cadre d'un jet d'attaque contre vous, vous pouvez dépenser 1 point de chance pour lui imposer le Désavantage à ce jet.",
    ].join('\n'),
    // MdJ 2024 p. 200 : points de chance = bonus de maîtrise, récupérés par un Repos long
    effects: [{ type: 'utilisations', uses: 'maitrise', recharge: 'repos_long' }],
    source: MDJ_FEAT(200),
  },
  {
    id: 'feat:doue',
    name: 'Doué',
    category: 'origines',
    prerequisite: '',
    repeatable: true,
    description: [
      "Vous recevez la maîtrise d'une combinaison au choix de trois compétences ou outils.",
      "Répétable. Vous pouvez sélectionner ce don plus d'une fois.",
    ].join('\n'),
    // MdJ 2024 p. 201 : trois compétences ou outils au choix
    effects: [
      { type: 'choix', key: 'maitrises', label: 'Compétences ou outils maîtrisés', kind: 'competence_ou_outil', options: [], count: 3, grants: 'maitrise' },
    ],
    source: MDJ_FEAT(201),
  },
  {
    id: 'feat:faconneur',
    name: 'Façonneur',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description: [
      'Vous recevez les bénéfices suivants.',
      "Maîtrise d'outils. Vous recevez la maîtrise de trois outils d'artisan choisis dans la table Façonnage rapide.",
      "Ristourne. Chaque fois que vous achetez un objet non magique, vous bénéficiez d'une réduction de 20 %.",
      "Façonnage rapide. Lorsque vous terminez un Repos long, vous pouvez fabriquer une pièce d'équipement de la table Façonnage rapide, à condition de disposer des outils d'artisan associés à cet objet et d'en avoir la maîtrise. L'objet dure jusqu'à ce que vous terminiez un autre Repos long, après quoi il se désagrège.",
      'Façonnage rapide (outils d\'artisan : équipement fabriqué)',
      'Outils de bricoleur : boîte à amadou, cloche, pelle',
      'Outils de charpentier : échelle, torche',
      'Outils de forgeron : billes, chausse-trappes, grappin, pot en fer, seau',
      'Outils de maçon : palan',
      'Outils de menuisier : gourdin, massue, bâton de combat',
      'Outils de potier : cruche, lampe',
      'Outils de tanneur : étui, sacoche',
      'Outils de tisserand : corde, filet, panier, tente',
    ].join('\n'),
    // MdJ 2024 p. 201 : trois outils parmi ceux de la table Façonnage rapide
    effects: [
      {
        type: 'choix', key: 'outils', label: "Outils d'artisan maîtrisés", kind: 'outil', count: 3, grants: 'maitrise',
        options: [
          'Outils de bricoleur', 'Outils de charpentier', 'Outils de forgeron', 'Outils de maçon',
          'Outils de menuisier', 'Outils de potier', 'Outils de tanneur', 'Outils de tisserand',
        ],
      },
    ],
    source: MDJ_FEAT(201),
  },
  {
    id: 'feat:guerisseur',
    name: 'Guérisseur',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description: [
      'Vous recevez les bénéfices suivants.',
      "Soigneur de bataille. Si vous disposez d'une trousse de soins, vous pouvez en dépenser une utilisation pour soigner une créature dans un rayon de 1,50 m par une action Utilisation. La créature soignée peut dépenser l'un de ses dés de vie, et c'est vous qui lancez ce dé. La créature récupère autant de points de vie que le total obtenu + votre bonus de maîtrise.",
      "Relance des soins. Chaque fois que vous lancez un dé pour déterminer le nombre de points de vie que vous faites récupérer avec un sort ou le bénéfice Soigneur de bataille de ce don, vous pouvez relancer le dé si le résultat est un 1, le nouveau jet s'appliquant alors.",
    ].join('\n'),
    effects: [],
    source: MDJ_FEAT(201),
  },
  {
    id: 'feat:initie-a-la-magie',
    name: 'Initié à la magie',
    category: 'origines',
    prerequisite: '',
    repeatable: true,
    description: [
      'Vous recevez les bénéfices suivants.',
      "Deux sorts mineurs. Vous apprenez deux sorts mineurs de votre choix issus de la liste de sorts du Clerc, du Druide ou du Magicien. L'Intelligence, la Sagesse ou le Charisme est votre caractéristique d'incantation pour les sorts de ce don (décidez laquelle à l'acquisition du don).",
      "Sort du 1er niveau. Choisissez un sort du 1er niveau dans la même liste de sorts où vous avez choisi les sorts mineurs de ce don. Ce sort est toujours considéré comme préparé pour vous. Vous pouvez le lancer une fois sans dépenser d'emplacement de sort et récupérez cette aptitude en terminant un Repos long. Vous pouvez aussi lancer ce même sort avec vos éventuels emplacements de sort.",
      "Changement de sort. Chaque fois que vous gagnez un niveau, vous pouvez remplacer l'un des sorts choisis dans le cadre de ce don par un autre sort du même niveau figurant dans la liste de sorts choisie.",
      "Répétable. Vous pouvez sélectionner ce don plus d'une fois, mais devez choisir une liste de sorts différente à chaque fois.",
    ].join('\n'),
    // MdJ 2024 p. 201 : liste (Clerc, Druide, Magicien), caractéristique (Int, Sag, Cha), 2 sorts mineurs, 1 sort du 1er niveau
    effects: [
      { type: 'choix', key: 'liste', label: 'Liste de sorts', kind: 'liste_sorts', options: ['Clerc', 'Druide', 'Magicien'], count: 1 },
      { type: 'choix', key: 'spell_ability', label: "Caractéristique d'incantation", kind: 'caracteristique', options: ['int', 'wis', 'cha'], count: 1 },
      { type: 'choix', key: 'sorts_mineurs', label: 'Sorts mineurs', kind: 'sort', options: [], count: 2, grants: 'sort', spellLevel: 0, spellListFrom: 'liste' },
      { type: 'choix', key: 'sort_niveau_1', label: 'Sort du 1er niveau', kind: 'sort', options: [], count: 1, grants: 'sort', spellLevel: 1, spellListFrom: 'liste' },
    ],
    source: MDJ_FEAT(201),
  },
  {
    id: 'feat:musicien',
    name: 'Musicien',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description: [
      'Vous recevez les bénéfices suivants.',
      'Formation aux instruments. Vous recevez la maîtrise de trois instruments de musique de votre choix.',
      "Chant d'encouragement. À la fin d'un Repos court ou long, vous pouvez jouer un morceau sur l'un des instruments de musique dont vous avez la maîtrise et octroyer l'Inspiration héroïque aux alliés qui l'entendent. Vous pouvez affecter de cette manière un nombre d'alliés égal à votre bonus de maîtrise.",
    ].join('\n'),
    // MdJ 2024 p. 201 : trois instruments au choix (pas encore de catalogue des outils : nom libre)
    effects: [{ type: 'choix', key: 'instruments', label: 'Instruments de musique maîtrisés', kind: 'outil', options: [], count: 3, grants: 'maitrise' }],
    source: MDJ_FEAT(201),
  },
  {
    id: 'feat:robuste',
    name: 'Robuste',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description:
      'Votre maximum de points de vie augmente d\'un montant égal au double de votre niveau de personnage quand vous recevez ce don. Chaque fois que vous gagnez un niveau de personnage par la suite, votre maximum de points de vie augmente de 2 pv supplémentaires.',
    // MdJ 2024 p. 202 : + 2 × niveau de personnage
    effects: [{ type: 'pv_max_par_niveau', n: 2 }],
    source: MDJ_FEAT(202),
  },
  {
    id: 'feat:sauvagerie-martiale',
    name: 'Sauvagerie martiale',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description:
      "Vous êtes formé à porter des coups dévastateurs. Une fois par tour, lorsque vous touchez une cible avec une arme, vous pouvez lancer deux fois les dés de dégâts de l'arme et utiliser l'un ou l'autre résultat contre la cible.",
    effects: [],
    source: MDJ_FEAT(202),
  },
  {
    id: 'feat:vigilant',
    name: 'Vigilant',
    category: 'origines',
    prerequisite: '',
    repeatable: false,
    description: [
      'Vous recevez les bénéfices suivants.',
      "Maîtrise de l'Initiative. Lorsque vous jouez l'Initiative, ajoutez votre bonus de maîtrise au jet.",
      "Échange d'Initiative. Aussitôt après avoir joué l'Initiative, vous pouvez échanger votre Initiative avec celle d'un allié volontaire pour le combat à venir. Un tel échange est impossible si vous-même ou l'allié désigné subissez l'état Neutralisé.",
    ].join('\n'),
    // MdJ 2024 p. 202 : + bonus de maîtrise à l'Initiative
    effects: [{ type: 'initiative', bonus: 'maitrise' }],
    source: MDJ_FEAT(202),
  },
];

/**
 * Catalogue des espèces (Manuel des joueurs 2024, p. 177 et 186-197). Chacune n'est appliquée qu'une fois (clé dans
 * settings). Une espèce comprend un type de créature, une taille (parfois au choix), une Vitesse et des traits spéciaux
 * (p. 177) ; elle ne donne PAS de bonus de caractéristique (ils viennent de l'historique, p. 177).
 * Chaque trait cite sa page ; `variant` = nom de la variante qui seule le reçoit ; `minLevel` = niveau de personnage.
 * Lot 2 : à remplir espèce par espèce, page lue.
 */
export const RACES: {
  key: string;
  name: string;
  creatureType: string;
  sizes: CreatureSize[]; // la première est la taille par défaut
  speedM: number;
  variantLabel: string;
  source: string;
  variants: { name: string; description: string; source: string }[];
  traits: { name: string; variant?: string; minLevel: number; description: string; effects: TraitEffect[]; source: string }[];
}[] = [
  {
    // MdJ 2024 p. 193 : Traits des humains
    key: 'race:humain',
    name: 'Humain',
    creatureType: 'Humanoïde',
    // « M (moyenne, entre 1,20 m et 2,15 m) ou P (petite, de 60 cm à 1,20 m), à choisir lors de la sélection de l'espèce »
    sizes: ['medium', 'small'],
    speedM: 9,
    variantLabel: '', // pas de variante
    source: 'Manuel des joueurs 2024, p. 193',
    variants: [],
    traits: [
      {
        name: 'Compétent',
        minLevel: 1,
        description: "Vous recevez la maîtrise d'une compétence de votre choix.",
        effects: [
          { type: 'choix', key: 'competence', label: 'Compétence maîtrisée', kind: 'competence', options: [], count: 1, grants: 'maitrise' },
        ],
        source: 'Manuel des joueurs 2024, p. 193',
      },
      {
        // Inspiration héroïque (case de la fiche, MdJ 2024 p. 368) : à cocher par le MJ après un Repos long (pas encore de repos dans l'appli)
        name: 'Ingénieux',
        minLevel: 1,
        description: "Vous recevez l'Inspiration héroïque chaque fois que vous terminez un Repos long.",
        effects: [],
        source: 'Manuel des joueurs 2024, p. 193',
      },
      {
        // Choix dans le catalogue des dons (FEATS), catégorie Origines ; la réponse est l'id du don
        name: 'Polyvalent',
        minLevel: 1,
        description: "Vous recevez le don d'origines de votre choix (cf. chapitre 5). Doué est recommandé.",
        effects: [{ type: 'choix', key: 'don', label: "Don d'origines", kind: 'don', options: [], count: 1, grants: 'don', featCategory: 'origines' }],
        source: 'Manuel des joueurs 2024, p. 193',
      },
    ],
  },
];
