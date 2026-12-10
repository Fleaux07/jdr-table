import { SKILLS, type Ability, type CreatureSize, type FeatInfo, type SkillKey, type SpellData, type SpellMechanics, type TraitEffect } from '../src/shared/types.js';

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
 * Catalogue des classes et de leurs sous-classes (Manuel des joueurs 2024, chapitre 3). Une classe déjà en base (même
 * nom) est complétée, pas recréée ; `version` : à augmenter quand une classe change (elle est alors réappliquée).
 * `aliases` : anciens noms de la sous-classe écrits sur les fiches, renommés au nom du livre.
 * Lot 1 : encadrés « Traits de base » et « En tant que personnage multiclassé » (page citée pour chaque classe).
 * Noms des sous-classes : d'après l'index du livre (leurs pages seront lues au lot 4).
 */
interface ClassSeed {
  key: string;
  name: string;
  page: number; // page de l'encadré Traits de base
  primary: string; // caractéristique principale, telle qu'écrite
  hitDie: string;
  spellAbility: Ability | null; // caractéristique d'incantation de la classe (null = pas de sorts)
  spellPage?: number;
  saveProfs: [Ability, Ability];
  skills: { count: number; options: SkillKey[] }; // options [] = au choix (toutes)
  weapons: string;
  tools?: string; // outil fixe
  toolChoice?: { label: string; count: number };
  armor: string; // '' = aucune
  equipment: string[]; // A, B (C pour le Guerrier)
  multi: { skill?: boolean; tools?: string; toolChoice?: { label: string; count: number }; weapons?: string; armor?: string; text: string };
  subclassLevel: number | null; // niveau de sous-classe lu dans la page ; null = pas encore lu (lot 2)
  subclasses: { name: string; page: number; aliases?: string[] }[];
}

const SK = (...k: SkillKey[]) => k;
const CLASS_SEEDS: ClassSeed[] = [
  {
    key: 'class:barbare', name: 'Barbare', page: 51, primary: 'Force', hitDie: 'd12', spellAbility: null, saveProfs: ['str', 'con'],
    skills: { count: 2, options: SK('athletics', 'animalHandling', 'intimidation', 'nature', 'perception', 'survival') },
    weapons: 'Armes courantes et armes de guerre', armor: 'Armures légères et intermédiaires, et boucliers',
    equipment: ['Hache à deux mains, 4 hachettes, paquetage d\'explorateur et 15 po', '75 po'],
    multi: { weapons: 'Armes de guerre', armor: 'Boucliers', text: 'Dé de vie, maîtrise des armes de guerre et port des boucliers.' },
    subclassLevel: 3, // MdJ 2024 p. 52 : « Niveau 3 : Sous-classe de Barbare »
    subclasses: [
      { name: "Voie de l'Arbre-Monde", page: 54 }, { name: 'Voie du Berserker', page: 55 },
      { name: 'Voie du Cœur sauvage', page: 56 }, { name: 'Voie du Zélateur', page: 57 },
    ],
  },
  {
    key: 'class:barde', name: 'Barde', page: 59, primary: 'Charisme', hitDie: 'd8', spellAbility: 'cha', spellPage: 60, saveProfs: ['dex', 'cha'],
    skills: { count: 3, options: [] }, weapons: 'Armes courantes', toolChoice: { label: 'Instruments de musique', count: 3 },
    armor: 'Armures légères',
    equipment: ["Armure de cuir, 2 dagues, instrument de musique de votre choix, paquetage d'artiste et 19 po", '90 po'],
    multi: { skill: true, toolChoice: { label: 'Instrument de musique', count: 1 }, armor: 'Armures légères', text: "Dé de vie, maîtrise d'une compétence au choix, maîtrise d'un instrument de musique au choix et formation aux armures légères." },
    subclassLevel: 3,
    subclasses: [
      { name: 'Collège de la Danse', page: 64 }, { name: 'Collège du Savoir', page: 65 },
      { name: 'Collège de la Séduction', page: 66 }, { name: 'Collège de la Vaillance', page: 67 },
    ],
  },
  {
    key: 'class:clerc', name: 'Clerc', page: 69, primary: 'Sagesse', hitDie: 'd8', spellAbility: 'wis', spellPage: 69, saveProfs: ['wis', 'cha'],
    skills: { count: 2, options: SK('history', 'insight', 'medicine', 'persuasion', 'religion') },
    weapons: 'Armes courantes', armor: 'Armures légères et intermédiaires, et boucliers',
    equipment: ["Chemise de mailles, bouclier, masse d'armes, symbole sacré, paquetage d'ecclésiastique et 7 po", '110 po'],
    multi: { armor: 'Armures légères et intermédiaires, et boucliers', text: 'Dé de vie, formation aux armures légères et intermédiaires, et port des boucliers.' },
    subclassLevel: 3, // MdJ 2024 p. 70 : « Niveau 3 : Sous-classe de Clerc »
    subclasses: [
      { name: 'Domaine de la Guerre', page: 73 }, { name: 'Domaine de la Lumière', page: 74 },
      { name: 'Domaine de la Ruse', page: 75 }, { name: 'Domaine de la Vie', page: 77 },
    ],
  },
  {
    key: 'class:druide', name: 'Druide', page: 79, primary: 'Sagesse', hitDie: 'd8', spellAbility: 'wis', spellPage: 79, saveProfs: ['int', 'wis'],
    skills: { count: 2, options: SK('arcana', 'animalHandling', 'insight', 'medicine', 'nature', 'perception', 'religion', 'survival') },
    weapons: 'Armes courantes', tools: "Matériel d'herboriste", armor: 'Armures légères et boucliers',
    equipment: ["Armure de cuir, bouclier, serpe, focaliseur druidique (bâton de combat), paquetage d'explorateur, matériel d'herboriste et 9 po", '50 po'],
    multi: { armor: 'Armures légères et boucliers', text: 'Dé de vie, formation aux armures légères et port des boucliers.' },
    subclassLevel: 3, // MdJ 2024 p. 81 : « Niveau 3 : Sous-classe de Druide »
    subclasses: [
      { name: 'Cercle des Astres', page: 84 }, { name: 'Cercle de la Lune', page: 86 },
      { name: 'Cercle des Mers', page: 87 }, { name: 'Cercle de la Terre', page: 88 },
    ],
  },
  {
    key: 'class:ensorceleur', name: 'Ensorceleur', page: 91, primary: 'Charisme', hitDie: 'd6', spellAbility: 'cha', spellPage: 92, saveProfs: ['con', 'cha'],
    skills: { count: 2, options: SK('arcana', 'intimidation', 'insight', 'persuasion', 'religion', 'deception') },
    weapons: 'Armes courantes', armor: '',
    equipment: ["Lance, 2 dagues, focaliseur arcanique (cristal), paquetage d'exploration souterraine et 28 po", '50 po'],
    multi: { text: 'Dé de vie.' },
    subclassLevel: 3,
    subclasses: [
      { name: 'Sorcellerie aberrante', page: 97 }, { name: 'Sorcellerie draconique', page: 98 },
      { name: 'Sorcellerie mécanique', page: 99 }, { name: 'Sorcellerie sauvage', page: 101 },
    ],
  },
  {
    key: 'class:guerrier', name: 'Guerrier', page: 105, primary: 'Force ou Dextérité', hitDie: 'd10', spellAbility: null, saveProfs: ['str', 'con'],
    skills: { count: 2, options: SK('acrobatics', 'athletics', 'animalHandling', 'history', 'insight', 'intimidation', 'perception', 'persuasion', 'survival') },
    weapons: 'Armes courantes et armes de guerre', armor: 'Armures légères, intermédiaires et lourdes, boucliers',
    equipment: [
      "Cotte de mailles, épée à deux mains, fléau d'armes, 8 javelines, paquetage d'exploration souterraine et 4 po",
      "Armure de cuir clouté, cimeterre, épée courte, arc long, 20 flèches, carquois, paquetage d'exploration souterraine et 11 po",
      '155 po',
    ],
    multi: { weapons: 'Armes de guerre', armor: 'Armures légères, intermédiaires et boucliers', text: 'Dé de vie, maîtrise des armes de guerre, formation aux armures légères, intermédiaires et aux boucliers.' },
    subclassLevel: 3, // MdJ 2024 p. 106 : « Niveau 3 : Sous-classe de Guerrier »
    subclasses: [
      { name: 'Champion', page: 107 }, { name: 'Chevalier occulte', page: 108 },
      { name: 'Maître de guerre', page: 110 }, { name: 'Soldat psi', page: 112 },
    ],
  },
  {
    key: 'class:magicien', name: 'Magicien', page: 115, primary: 'Intelligence', hitDie: 'd6', spellAbility: 'int', spellPage: 116, saveProfs: ['int', 'wis'],
    skills: { count: 2, options: SK('arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion') },
    weapons: 'Armes courantes', armor: '',
    equipment: ["2 dagues, focaliseur arcanique (bâton de combat), robe, grimoire, paquetage d'érudit et 5 po", '55 po'],
    multi: { text: 'Dé de vie.' },
    subclassLevel: 3,
    subclasses: [
      { name: 'Abjurateur', page: 122 }, { name: 'Devin', page: 123 }, { name: 'Évocateur', page: 124 }, { name: 'Illusionniste', page: 125 },
    ],
  },
  {
    key: 'class:moine', name: 'Moine', page: 127, primary: 'Dextérité et Sagesse', hitDie: 'd8', spellAbility: null, saveProfs: ['str', 'dex'],
    skills: { count: 2, options: SK('acrobatics', 'athletics', 'stealth', 'history', 'insight', 'religion') },
    weapons: 'Armes courantes ; et armes de guerre dotées de la propriété Légère',
    toolChoice: { label: "Outils d'artisan ou instrument de musique", count: 1 }, armor: '',
    equipment: ["Lance, 5 dagues, outils d'artisan ou instrument de musique choisis pour la maîtrise d'outils ci-dessus, paquetage d'explorateur et 11 po", '50 po'],
    multi: { text: 'Dé de vie.' },
    subclassLevel: 3, // MdJ 2024 p. 129 : « Niveau 3 : Sous-classe de Moine »
    subclasses: [
      { name: 'Credo des Éléments', page: 130 }, { name: 'Credo de la Miséricorde', page: 131 },
      { name: "Credo de l'Ombre", page: 132 }, { name: 'Credo de la Paume', page: 133 },
    ],
  },
  {
    key: 'class:occultiste', name: 'Occultiste', page: 135, primary: 'Charisme', hitDie: 'd8', spellAbility: 'cha', spellPage: 136, saveProfs: ['wis', 'cha'],
    skills: { count: 2, options: SK('arcana', 'history', 'intimidation', 'investigation', 'nature', 'religion', 'deception') },
    weapons: 'Armes courantes', armor: 'Armures légères',
    equipment: ["Armure de cuir, serpe, 2 dagues, focaliseur arcanique (orbe), livre (savoir occulte), paquetage d'érudit et 15 po", '100 po'],
    multi: { armor: 'Armures légères', text: 'Dé de vie et formation aux armures légères.' },
    subclassLevel: 3, // MdJ 2024 p. 136 : « Niveau 3 : Sous-classe d'Occultiste »
    subclasses: [
      { name: 'Protecteur Archifée', page: 141 }, { name: 'Protecteur Céleste', page: 142 },
      { name: 'Protecteur Fiélon', page: 143, aliases: ['Fiélon'] }, { name: 'Protecteur Grand Ancien', page: 144 },
    ],
  },
  {
    key: 'class:paladin', name: 'Paladin', page: 147, primary: 'Force et Charisme', hitDie: 'd10', spellAbility: 'cha', spellPage: 148, saveProfs: ['wis', 'cha'],
    skills: { count: 2, options: SK('athletics', 'intimidation', 'insight', 'medicine', 'persuasion', 'religion') },
    weapons: 'Armes courantes et armes de guerre', armor: 'Armures légères, intermédiaires et lourdes, boucliers',
    equipment: ["Cotte de mailles, bouclier, épée longue, 6 javelines, symbole sacré, paquetage d'ecclésiastique et 9 po", '150 po'],
    multi: { weapons: 'Armes de guerre', armor: 'Armures légères, intermédiaires et boucliers', text: 'Dé de vie, maîtrise des armes de guerre, formation aux armures légères, intermédiaires et aux boucliers.' },
    subclassLevel: 3,
    subclasses: [
      { name: 'Serment des Anciens', page: 151 }, { name: 'Serment de Dévotion', page: 152 },
      { name: 'Serment de Gloire', page: 153 }, { name: 'Serment de Vengeance', page: 154 },
    ],
  },
  {
    key: 'class:rodeur', name: 'Rôdeur', page: 157, primary: 'Dextérité et Sagesse', hitDie: 'd10', spellAbility: 'wis', spellPage: 157, saveProfs: ['str', 'dex'],
    skills: { count: 3, options: SK('athletics', 'stealth', 'animalHandling', 'insight', 'investigation', 'nature', 'perception', 'survival') },
    weapons: 'Armes courantes et armes de guerre', armor: 'Armures légères, intermédiaires et boucliers',
    equipment: ["Armure de cuir clouté, cimeterre, épée courte, arc long, 20 flèches, carquois, focaliseur druidique (branche de gui), paquetage d'explorateur et 7 po", '150 po'],
    multi: {
      skill: true, weapons: 'Armes de guerre', armor: 'Armures légères, intermédiaires et boucliers',
      text: "Dé de vie, maîtrise des armes de guerre, maîtrise d'une compétence de votre choix dans la liste des compétences de Rôdeur, formation aux armures légères, intermédiaires et port des boucliers.",
    },
    subclassLevel: 3, // MdJ 2024 p. 158 : « Niveau 3 : Sous-classe de Rôdeur »
    subclasses: [
      { name: 'Belluaire', page: 160 }, { name: 'Chasseur', page: 162 },
      { name: 'Traqueur des ténèbres', page: 163 }, { name: 'Vagabond féerique', page: 164 },
    ],
  },
  {
    key: 'class:roublard', name: 'Roublard', page: 167, primary: 'Dextérité', hitDie: 'd8', spellAbility: null, saveProfs: ['dex', 'int'],
    skills: { count: 4, options: SK('acrobatics', 'athletics', 'stealth', 'sleightOfHand', 'intimidation', 'insight', 'investigation', 'perception', 'persuasion', 'deception') },
    weapons: 'Armes courantes et armes de guerre présentant la propriété Finesse ou Légère', tools: 'Outils de voleur', armor: 'Armures légères',
    equipment: ["Armure de cuir, 2 dagues, épée courte, arc court, 20 flèches, carquois, outils de voleur, paquetage de cambrioleur et 8 po", '100 po'],
    multi: {
      skill: true, tools: 'Outils de voleur', armor: 'Armures légères',
      text: "Dé de vie, maîtrise d'une compétence de votre choix dans la liste des compétences du Roublard, maîtrise des outils de voleur et formation aux armures légères.",
    },
    subclassLevel: 3, // MdJ 2024 p. 168 : « Niveau 3 : Sous-classe de Roublard »
    subclasses: [
      { name: 'Âme acérée', page: 170 }, { name: 'Arnaqueur arcanique', page: 172 }, { name: 'Assassin', page: 174 }, { name: 'Voleur', page: 175 },
    ],
  },
];

const ABILITY_NAMES_FR: Record<Ability, string> = { str: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme' };
const LETTERS_AB = ['A', 'B', 'C'];

/** Ce qu'une classe apporte, en effets : compétences et outils au choix, armes, armures, outils fixes, équipement. */
function classEffects(k: ClassSeed): { effects: TraitEffect[]; multiclassEffects: TraitEffect[] } {
  const skillChoice = (count: number): TraitEffect => ({
    type: 'choix', key: 'competences', label: `Compétences (${count} au choix)`, kind: 'competence', options: [...k.skills.options], count, grants: 'maitrise',
  });
  const toolChoice = (t: { label: string; count: number }): TraitEffect => ({
    type: 'choix', key: 'outils', label: t.count > 1 ? `${t.label} (${t.count} au choix)` : t.label, kind: 'outil', options: [], count: t.count, grants: 'maitrise',
  });
  const gear = (kind: 'arme' | 'armure', text?: string): TraitEffect[] => (text ? [{ type: 'maitrise', kind, key: text }] : []);
  const effects: TraitEffect[] = [
    skillChoice(k.skills.count),
    ...gear('arme', k.weapons),
    ...gear('armure', k.armor),
    ...(k.tools ? [{ type: 'maitrise', kind: 'outil', key: k.tools } as TraitEffect] : []),
    ...(k.toolChoice ? [toolChoice(k.toolChoice)] : []),
    {
      type: 'choix', key: 'equipement', label: 'Équipement de départ', kind: 'texte', options: LETTERS_AB.slice(0, k.equipment.length), count: 1,
      optionLabels: k.equipment.map((e, i) => `${LETTERS_AB[i]} : ${e}`),
    },
  ];
  const multiclassEffects: TraitEffect[] = [
    ...(k.multi.skill ? [skillChoice(1)] : []),
    ...gear('arme', k.multi.weapons),
    ...gear('armure', k.multi.armor),
    ...(k.multi.tools ? [{ type: 'maitrise', kind: 'outil', key: k.multi.tools } as TraitEffect] : []),
    ...(k.multi.toolChoice ? [toolChoice(k.multi.toolChoice)] : []),
  ];
  return { effects, multiclassEffects };
}

export const CLASSES = CLASS_SEEDS.map((k) => {
  const skillsText = k.skills.options.length
    ? `${k.skills.count} au choix parmi : ${k.skills.options.map((s) => SKILLS[s].label).join(', ')}`
    : `${k.skills.count} compétences au choix`;
  return {
    key: k.key,
    version: 2, // v2 : traits de base complets (lot 1)
    name: k.name,
    hitDie: k.hitDie,
    spellAbility: k.spellAbility,
    saveProfs: k.saveProfs as Ability[],
    subclassLevel: k.subclassLevel,
    source: `Manuel des joueurs 2024, p. ${k.page}`,
    description: [
      `Caractéristique principale. ${k.primary}`,
      `Dé de vie. ${k.hitDie} par niveau de ${k.name}`,
      `Maîtrise des jets de sauvegarde. ${k.saveProfs.map((a) => ABILITY_NAMES_FR[a]).join(' et ')}`,
      `Maîtrises de compétence. ${skillsText}`,
      `Maîtrises d'arme. ${k.weapons}`,
      ...(k.tools ? [`Maîtrises d'outils. ${k.tools}`] : k.toolChoice ? [`Maîtrises d'outils. ${k.toolChoice.count} au choix : ${k.toolChoice.label.toLowerCase()}`] : []),
      `Formation aux armures. ${k.armor || 'Aucune'}`,
      `Équipement de départ. ${k.equipment.map((e, i) => `(${LETTERS_AB[i]}) ${e}`).join(' ; ou ')}`,
      ...(k.spellAbility ? [`Caractéristique d'incantation. ${ABILITY_NAMES_FR[k.spellAbility]} (p. ${k.spellPage})`] : []),
      `En tant que personnage multiclassé. ${k.multi.text}`,
    ].join('\n'),
    ...classEffects(k),
    subclasses: k.subclasses.map((s) => ({ name: s.name, aliases: s.aliases, source: `Manuel des joueurs 2024, p. ${s.page}` })),
  };
});

/**
 * Catalogue des dons (Manuel des joueurs 2024, chapitre 5). Ids stables (« feat:… ») : les dons des personnages y
 * sont liés. Pour l'instant : les 10 dons d'origines (p. 200-202). Un don ne se prend qu'une fois, sauf « Répétable »
 * (p. 199). Les effets que l'appli ne sait pas calculer restent dans le texte.
 */
import { MORE_FEATS } from './featsMore.js';

const MDJ_FEAT = (p: number) => `Manuel des joueurs 2024, p. ${p}`;
export const FEATS: FeatInfo[] = [
  // Dons généraux, de Style de combat et de faveur épique (MdJ 2024 p. 202-211) : electron/featsMore.ts
  ...MORE_FEATS,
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
 * Lot 2 : Tieffelin, Elfe, Gnome (lignages magiques). Lots 3-4 : à remplir espèce par espèce, page lue.
 */
const MDJ = MDJ_FEAT;

// Sorts des traits d'espèce. Leur caractéristique d'incantation : Int, Sag ou Cha, choisie avec la variante
// (choix « spell_ability », MdJ 2024 p. 189, 190, 197).
const SPELL_ABILITY_CHOICE: TraitEffect = {
  type: 'choix', key: 'spell_ability', label: "Caractéristique d'incantation", kind: 'caracteristique', options: ['int', 'wis', 'cha'], count: 1,
};
/** Sort mineur connu grâce au trait. */
const cantrip = (spell: string): TraitEffect => ({ type: 'sort', spell, alwaysPrepared: false, freeCast: null, abilityChoice: 'spell_ability', ability: null });
/**
 * Sort de niveau 1+ des lignages / héritages (MdJ 2024 p. 189, 197) : toujours préparé, lançable une fois sans emplacement
 * (récupéré au Repos long), et avec les emplacements de sort qu'on a.
 */
const lineageSpell = (spell: string): TraitEffect => ({ type: 'sort', spell, alwaysPrepared: true, freeCast: 'repos_long', abilityChoice: 'spell_ability', ability: null });
const LINEAGE_SPELL_TEXT = (spell: string, level: number) =>
  `Au niveau de personnage ${level}, vous apprenez le sort ${spell}. Il est toujours considéré comme préparé pour vous. Vous pouvez le lancer une fois sans dépenser d'emplacement de sort et récupérez cette aptitude en terminant un Repos long. Vous pouvez également le lancer avec vos éventuels emplacements de sort de niveau adéquat.`;

/** MdJ 2024 p. 187, table Ancêtres draconiques : dragon → type de dégâts (Souffle, Résistance aux dégâts). */
const DRAGONS: [string, string][] = [
  ['Airain', 'feu'],
  ['Argent', 'froid'],
  ['Blanc', 'froid'],
  ['Bleu', 'foudre'],
  ['Bronze', 'foudre'],
  ['Cuivre', 'acide'],
  ['Noir', 'acide'],
  ['Or', 'feu'],
  ['Rouge', 'feu'],
  ['Vert', 'poison'],
];

/** MdJ 2024 p. 191, Ascendance gigante : géants → faveur, texte du livre. */
const GIANT_BOONS: [string, string, string][] = [
  ['Géants du feu', 'Brûlure ignée', "Lorsque vous touchez une cible avec un jet d'attaque et lui infligez des dégâts, vous pouvez infliger 1d10 dégâts de feu supplémentaires à cette cible."],
  ['Géants des pierres', 'Endurance de la pierre', 'Lorsque vous subissez des dégâts, vous pouvez jouer votre Réaction pour lancer 1d12. Ajoutez votre modificateur de Constitution au résultat du dé et réduisez les dégâts de la somme obtenue.'],
  ['Géants du givre', 'Froid mordant', "Lorsque vous touchez une cible avec un jet d'attaque et lui infligez des dégâts, vous pouvez infliger 1d6 dégâts de froid supplémentaires à cette cible et réduire sa Vitesse de 3 m jusqu'au début de votre tour suivant."],
  ['Géants des collines', 'Renversement des coteaux', "Lorsque vous touchez une créature de taille G ou inférieure avec un jet d'attaque et lui infligez des dégâts, vous pouvez faire subir à cette cible l'état À terre."],
  ['Géants des nuages', 'Saut des nuées', "Par une action Bonus, vous pouvez vous téléporter magiquement d'un maximum de 9 m dans un espace inoccupé que vous voyez."],
  ['Géants des tempêtes', 'Tonnerre des cieux', "Lorsque vous subissez des dégâts de la part d'une créature dans un rayon de 18 m, vous pouvez jouer votre Réaction pour lui infliger 1d8 dégâts de tonnerre."],
];

export const RACES: {
  key: string;
  version?: number; // à augmenter quand l'espèce change : elle est alors réappliquée au démarrage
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

  {
    // MdJ 2024 p. 196-197 : Tieffelin, Traits des tieffelins, table Héritages fiélons
    key: 'race:tieffelin',
    name: 'Tieffelin',
    creatureType: 'Humanoïde',
    // « M (moyenne, entre 1,20 m et 2,15 m) ou P (petite, de 90 cm à 1,20 m), à choisir lors de la sélection de l'espèce »
    sizes: ['medium', 'small'],
    speedM: 9,
    variantLabel: 'Héritage fiélon',
    source: MDJ(197),
    variants: [
      {
        name: 'Abyssal',
        description:
          "L'entropie des Abysses, le chaos du Pandémonium et le désespoir des Carcères « parlent » à ces tieffelins. Cornes, fourrure, défenses et odeur corporelle distinctive ; la plupart ont du sang de démon.",
        source: MDJ(196),
      },
      {
        name: 'Chtonien',
        description:
          "Ces tieffelins ressentent l'attraction des Carcères, l'avidité de la Géhenne et la noirceur de l'Hadès. Certains ont un aspect cadavérique, d'autres la beauté surnaturelle d'une succube, ou un air de famille avec la guenaude nocturne, le yugoloth ou un autre ancêtre fiélon Neutre Mauvais.",
        source: MDJ(196),
      },
      {
        name: 'Infernal',
        description:
          "Cet héritage relie ces tieffelins à la Géhenne, aux Neuf Enfers et aux champs de bataille de l'Achéron. Cornes, épines, queue fourchue, yeux mordorés et vague relent de soufre ou de fumée.",
        source: MDJ(196),
      },
    ],
    traits: [
      {
        name: 'Héritage fiélon',
        minLevel: 1,
        description:
          "Votre héritage vous octroie des aptitudes surnaturelles : choisissez-en un dans la table Héritages fiélons ; vous recevez le bénéfice de niveau 1 de l'héritage choisi. Aux niveaux de personnage 3 et 5, vous apprenez un sort de niveau supérieur, comme indiqué sur la table. L'Intelligence, la Sagesse ou le Charisme est votre caractéristique d'incantation pour les sorts que vous lancez avec ce trait (décidez-en lors de la sélection de l'héritage).",
        effects: [SPELL_ABILITY_CHOICE],
        source: MDJ(197),
      },
      {
        name: 'Héritage abyssal',
        variant: 'Abyssal',
        minLevel: 1,
        description: 'Vous bénéficiez de la Résistance aux dégâts de poison. Vous connaissez en outre le sort mineur bouffée de poison.',
        effects: [{ type: 'resistance', damage: 'poison' }, cantrip('Bouffée de poison')],
        source: MDJ(197),
      },
      { name: 'Rayon empoisonné', variant: 'Abyssal', minLevel: 3, description: LINEAGE_SPELL_TEXT('rayon empoisonné', 3), effects: [lineageSpell('Rayon empoisonné')], source: MDJ(197) },
      { name: 'Immobilisation de personne', variant: 'Abyssal', minLevel: 5, description: LINEAGE_SPELL_TEXT('immobilisation de personne', 5), effects: [lineageSpell('Immobilisation de personne')], source: MDJ(197) },
      {
        name: 'Héritage chtonien',
        variant: 'Chtonien',
        minLevel: 1,
        description: 'Vous bénéficiez de la Résistance aux dégâts nécrotiques. Vous connaissez en outre le sort mineur contact glacial.',
        effects: [{ type: 'resistance', damage: 'nécrotiques' }, cantrip('Contact glacial')],
        source: MDJ(197),
      },
      { name: 'Simulacre de vie', variant: 'Chtonien', minLevel: 3, description: LINEAGE_SPELL_TEXT('simulacre de vie', 3), effects: [lineageSpell('Simulacre de vie')], source: MDJ(197) },
      { name: 'Rayon affaiblissant', variant: 'Chtonien', minLevel: 5, description: LINEAGE_SPELL_TEXT('rayon affaiblissant', 5), effects: [lineageSpell('Rayon affaiblissant')], source: MDJ(197) },
      {
        name: 'Héritage infernal',
        variant: 'Infernal',
        minLevel: 1,
        description: 'Vous bénéficiez de la Résistance aux dégâts de feu. Vous connaissez en outre le sort mineur trait de feu.',
        effects: [{ type: 'resistance', damage: 'feu' }, cantrip('Trait de feu')],
        source: MDJ(197),
      },
      { name: 'Représailles infernales', variant: 'Infernal', minLevel: 3, description: LINEAGE_SPELL_TEXT('représailles infernales', 3), effects: [lineageSpell('Représailles infernales')], source: MDJ(197) },
      { name: 'Ténèbres', variant: 'Infernal', minLevel: 5, description: LINEAGE_SPELL_TEXT('ténèbres', 5), effects: [lineageSpell('Ténèbres')], source: MDJ(197) },
      {
        name: "Présence d'outre-monde",
        minLevel: 1,
        description:
          "Vous connaissez le sort mineur thaumaturgie. Lorsque vous le lancez avec ce trait, le sort utilise la même caractéristique d'incantation que celle du trait Héritage fiélon.",
        effects: [cantrip('Thaumaturgie')],
        source: MDJ(197),
      },
      { name: 'Vision dans le noir', minLevel: 1, description: 'Vous disposez de la Vision dans le noir sur 18 m.', effects: [{ type: 'vision_noir', m: 18 }], source: MDJ(197) },
    ],
  },

  {
    // MdJ 2024 p. 188-189 : Elfe, Traits des elfes, table Lignages elfiques
    key: 'race:elfe',
    name: 'Elfe',
    creatureType: 'Humanoïde',
    sizes: ['medium'], // « M (moyenne, entre 1,50 m et 1,85 m) »
    speedM: 9,
    variantLabel: 'Lignage elfique',
    source: MDJ(189),
    variants: [
      {
        name: 'Drow',
        description:
          "Les drows, qui habitent le plus souvent en Outreterre, ont été façonnés par ce monde souterrain. Certains, bien qu'ayant renoncé à l'Outreterre, en conservent la magie.",
        source: MDJ(188),
      },
      {
        name: 'Elfe sylvestre',
        description:
          'Les elfes sylvestres portent en eux la magie des forêts vierges. On les appelle aussi elfes sauvages, elfes verts ou elfes forestiers.',
        source: MDJ(188),
      },
      {
        name: 'Haut-elfe',
        description: 'Les hauts-elfes ont été imprégnés de la magie des passages successifs entre Féerie et Plan Matériel.',
        source: MDJ(188),
      },
    ],
    traits: [
      {
        name: 'Ascendance féerique',
        minLevel: 1,
        description: "Vous avez l'Avantage aux jets de sauvegarde visant à éviter l'état Charmé ou à y mettre un terme.",
        effects: [{ type: 'avantage_sauvegarde', against: 'Charmé' }],
        source: MDJ(189),
      },
      {
        name: 'Lignage elfique',
        minLevel: 1,
        description:
          "Vous appartenez à un lignage qui vous octroie des aptitudes surnaturelles : choisissez-en un dans la table Lignages elfiques ; vous recevez le bénéfice de niveau 1 de ce lignage. Aux niveaux de personnage 3 et 5, vous apprenez un sort de niveau supérieur, comme indiqué sur la table. L'Intelligence, la Sagesse ou le Charisme est votre caractéristique d'incantation pour les sorts que vous lancez avec ce trait (décidez-en lors de la sélection du lignage).",
        effects: [SPELL_ABILITY_CHOICE],
        source: MDJ(189),
      },
      {
        name: 'Lignage drow',
        variant: 'Drow',
        minLevel: 1,
        description: 'La portée de votre Vision dans le noir passe à 36 m. Vous connaissez également le sort mineur lumières dansantes.',
        effects: [{ type: 'vision_noir', m: 36 }, cantrip('Lumières dansantes')],
        source: MDJ(189),
      },
      { name: 'Lueurs féeriques', variant: 'Drow', minLevel: 3, description: LINEAGE_SPELL_TEXT('lueurs féeriques', 3), effects: [lineageSpell('Lueurs féeriques')], source: MDJ(189) },
      { name: 'Ténèbres', variant: 'Drow', minLevel: 5, description: LINEAGE_SPELL_TEXT('ténèbres', 5), effects: [lineageSpell('Ténèbres')], source: MDJ(189) },
      {
        name: 'Lignage sylvestre',
        variant: 'Elfe sylvestre',
        minLevel: 1,
        description: 'Votre Vitesse passe à 10,50 m. Vous connaissez également le sort mineur druidisme.',
        effects: [{ type: 'vitesse', m: 10.5 }, cantrip('Druidisme')],
        source: MDJ(189),
      },
      { name: 'Grande foulée', variant: 'Elfe sylvestre', minLevel: 3, description: LINEAGE_SPELL_TEXT('grande foulée', 3), effects: [lineageSpell('Grande foulée')], source: MDJ(189) },
      { name: 'Passage sans trace', variant: 'Elfe sylvestre', minLevel: 5, description: LINEAGE_SPELL_TEXT('passage sans trace', 5), effects: [lineageSpell('Passage sans trace')], source: MDJ(189) },
      {
        // Le remplacement après un Repos long n'est pas suivi par l'appli : le MJ change le sort de la fiche à la main.
        name: 'Lignage haut-elfe',
        variant: 'Haut-elfe',
        minLevel: 1,
        description:
          'Vous connaissez le sort mineur prestidigitation. Chaque fois que vous terminez un Repos long, vous pouvez remplacer ce sort mineur par un autre sort mineur de la liste de sorts du Magicien.',
        effects: [cantrip('Prestidigitation')],
        source: MDJ(189),
      },
      { name: 'Détection de la magie', variant: 'Haut-elfe', minLevel: 3, description: LINEAGE_SPELL_TEXT('détection de la magie', 3), effects: [lineageSpell('Détection de la magie')], source: MDJ(189) },
      { name: 'Foulée brumeuse', variant: 'Haut-elfe', minLevel: 5, description: LINEAGE_SPELL_TEXT('foulée brumeuse', 5), effects: [lineageSpell('Foulée brumeuse')], source: MDJ(189) },
      {
        name: 'Sens aiguisés',
        minLevel: 1,
        description: 'Vous bénéficiez de la maîtrise de la compétence Intuition, Perception ou Survie au choix.',
        effects: [
          { type: 'choix', key: 'competence', label: 'Compétence maîtrisée', kind: 'competence', options: ['insight', 'perception', 'survival'], count: 1, grants: 'maitrise' },
        ],
        source: MDJ(189),
      },
      {
        name: 'Transe',
        minLevel: 1,
        description:
          'Vous vous passez de sommeil et la magie ne peut pas vous endormir. Vous pouvez terminer un Repos long en 4 heures si vous les passez en transe méditative durant laquelle vous restez en éveil.',
        effects: [],
        source: MDJ(189),
      },
      { name: 'Vision dans le noir', minLevel: 1, description: 'Vous disposez de la Vision dans le noir sur 18 m.', effects: [{ type: 'vision_noir', m: 18 }], source: MDJ(189) },
    ],
  },

  {
    // MdJ 2024 p. 190 : Gnome, Traits des gnomes
    key: 'race:gnome',
    name: 'Gnome',
    creatureType: 'Humanoïde',
    sizes: ['small'], // « P (petite, entre 90 cm et 1,20 m) »
    speedM: 9,
    variantLabel: 'Lignage gnome',
    source: MDJ(190),
    variants: [
      // Le livre ne décrit les lignages gnomes que par leurs traits (p. 190)
      { name: 'Gnome des forêts', description: '', source: MDJ(190) },
      { name: 'Gnome des roches', description: '', source: MDJ(190) },
    ],
    traits: [
      {
        name: 'Lignage gnome',
        minLevel: 1,
        description:
          "Vous appartenez à un lignage qui vous octroie des aptitudes surnaturelles. Choisissez l'une des options ; quelle que soit celle que vous choisissez, l'Intelligence, la Sagesse ou le Charisme est votre caractéristique d'incantation pour les sorts que vous lancez avec ce trait (décidez-en lors de la sélection du lignage).",
        effects: [SPELL_ABILITY_CHOICE],
        source: MDJ(190),
      },
      {
        name: 'Gnome des forêts',
        variant: 'Gnome des forêts',
        minLevel: 1,
        description:
          "Vous connaissez le sort mineur illusion mineure. Le sort communication avec les animaux est en outre considéré pour vous comme toujours préparé. Vous pouvez le lancer sans emplacement de sort autant de fois que votre bonus de maîtrise, et récupérez ce quota en terminant un Repos long. Vous pouvez en outre dépenser les emplacements de sort adaptés dont vous disposez pour lancer ce sort.",
        effects: [
          cantrip('Illusion mineure'),
          { type: 'sort', spell: 'Communication avec les animaux', alwaysPrepared: true, freeCast: null, abilityChoice: 'spell_ability', ability: null },
          { type: 'utilisations', uses: 'maitrise', recharge: 'repos_long' },
        ],
        source: MDJ(190),
      },
      {
        name: 'Gnome des roches',
        variant: 'Gnome des roches',
        minLevel: 1,
        description:
          "Vous connaissez les sorts mineurs prestidigitation et réparation. Vous pouvez en outre consacrer 10 minutes à lancer prestidigitation pour créer un appareil mécanique de taille TP (CA 5, 1 pv) tel qu'un jouet, un allume-feu ou une boîte à musique. À sa création, vous déterminez sa fonction en choisissant un effet parmi ceux de prestidigitation ; l'appareil produit cet effet chaque fois que vous-même ou une autre créature entreprenez une action Bonus pour l'activer par simple contact. Si l'effet choisi comporte des options, vous devez en choisir une pour l'appareil à sa création (par exemple, pour « allumage-extinction », l'appareil allume ou éteint le feu, pas les deux). Vous pouvez avoir trois appareils actifs de ce type à la fois ; chacun tombe en morceaux 8 heures après sa création ou lorsque vous le démantelez par simple contact en entreprenant l'action Utilisation.",
        effects: [cantrip('Prestidigitation'), cantrip('Réparation')],
        source: MDJ(190),
      },
      {
        name: 'Ruse gnome',
        minLevel: 1,
        description: "Vous avez l'Avantage aux jets de sauvegarde d'Intelligence, de Sagesse et de Charisme.",
        effects: [
          { type: 'avantage_sauvegarde', against: 'int' },
          { type: 'avantage_sauvegarde', against: 'wis' },
          { type: 'avantage_sauvegarde', against: 'cha' },
        ],
        source: MDJ(190),
      },
      { name: 'Vision dans le noir', minLevel: 1, description: 'Vous disposez de la Vision dans le noir sur 18 m.', effects: [{ type: 'vision_noir', m: 18 }], source: MDJ(190) },
    ],
  },

  // ---------------------------------------------------------------- Lot 3 : espèces sans variante

  {
    // MdJ 2024 p. 192 : Halfelin, Traits des halfelins
    key: 'race:halfelin',
    name: 'Halfelin',
    creatureType: 'Humanoïde',
    sizes: ['small'], // « P (petite, entre 60 cm et 90 cm) »
    speedM: 9,
    variantLabel: '',
    source: MDJ(192),
    variants: [],
    traits: [
      {
        name: 'Agilité halfeline',
        minLevel: 1,
        description:
          "Vous pouvez vous déplacer dans l'espace de toute créature d'une catégorie de taille supérieure à la vôtre, mais ne pouvez pas vous arrêter dans le même espace que celle-ci.",
        effects: [],
        source: MDJ(192),
      },
      {
        name: 'Brave',
        minLevel: 1,
        description: "Vous avez l'Avantage aux jets de sauvegarde visant à éviter l'état Effrayé ou à y mettre un terme.",
        effects: [{ type: 'avantage_sauvegarde', against: 'Effrayé' }],
        source: MDJ(192),
      },
      {
        name: 'Chance',
        minLevel: 1,
        description: "Lorsque vous obtenez un 1 au d20 d'un Test d20, vous pouvez relancer le dé, mais devez utiliser le nouveau résultat.",
        effects: [],
        source: MDJ(192),
      },
      {
        name: 'Discrétion naturelle',
        minLevel: 1,
        description:
          "Il vous suffit d'être dans l'ombre d'une créature dont la catégorie de taille est d'au moins un cran supérieure à la vôtre pour pouvoir entreprendre l'action Furtivité.",
        effects: [],
        source: MDJ(192),
      },
    ],
  },

  {
    // MdJ 2024 p. 194 : Nain, Traits des nains
    key: 'race:nain',
    name: 'Nain',
    creatureType: 'Humanoïde',
    sizes: ['medium'], // « M (moyenne, entre 1,20 m et 1,50 m) »
    speedM: 9,
    variantLabel: '',
    source: MDJ(194),
    variants: [],
    traits: [
      {
        name: 'Connaissance de la pierre',
        minLevel: 1,
        description:
          "Par une action Bonus, vous recevez la Perception des vibrations à 18 m pendant 10 minutes. Cette Perception des vibrations nécessite que vous soyez sur une surface en pierre ou en contact physique avec une telle surface. Cette pierre peut être naturelle ou façonnée. Vous pouvez recourir à cette action Bonus autant de fois que votre bonus de maîtrise, et récupérez ce quota en terminant un Repos long.",
        effects: [{ type: 'utilisations', uses: 'maitrise', recharge: 'repos_long' }],
        source: MDJ(194),
      },
      {
        name: 'Résistance naine',
        minLevel: 1,
        description:
          "Vous bénéficiez de la Résistance aux dégâts de poison. Vous avez en outre l'Avantage aux jets de sauvegarde visant à éviter l'état Empoisonné ou à y mettre un terme sur vous-même.",
        effects: [{ type: 'resistance', damage: 'poison' }, { type: 'avantage_sauvegarde', against: 'Empoisonné' }],
        source: MDJ(194),
      },
      {
        name: 'Ténacité naine',
        minLevel: 1,
        description: 'Votre maximum de points de vie augmente de 1, et augmente encore de 1 chaque fois que vous gagnez un niveau.',
        effects: [{ type: 'pv_max_par_niveau', n: 1 }],
        source: MDJ(194),
      },
      { name: 'Vision dans le noir', minLevel: 1, description: 'Vous disposez de la Vision dans le noir sur 36 m.', effects: [{ type: 'vision_noir', m: 36 }], source: MDJ(194) },
    ],
  },

  {
    // MdJ 2024 p. 195 : Orc, Traits des orcs
    key: 'race:orc',
    name: 'Orc',
    creatureType: 'Humanoïde',
    sizes: ['medium'], // « M (moyenne, entre 1,80 m et 2,15 m) »
    speedM: 9,
    variantLabel: '',
    source: MDJ(195),
    variants: [],
    traits: [
      {
        name: 'Acharnement',
        minLevel: 1,
        description:
          'Si vous tombez à 0 point de vie sans être tué sur le coup, vous pouvez en fait vous retrouver à 1 point de vie. Une fois ce trait utilisé, vous devez terminer un Repos long pour pouvoir y recourir de nouveau.',
        effects: [{ type: 'utilisations', uses: 1, recharge: 'repos_long' }],
        source: MDJ(195),
      },
      {
        // « récupérez ce quota en terminant un Repos court ou long » : 'repos_court' = court ou long
        name: "Poussée d'adrénaline",
        minLevel: 1,
        description:
          "Vous pouvez entreprendre l'action Pointe par une action Bonus. Quand vous faites ainsi, vous recevez un nombre de points de vie temporaires égal à votre bonus de maîtrise. Vous pouvez recourir à ce trait autant de fois que votre bonus de maîtrise, et récupérez ce quota en terminant un Repos court ou long.",
        effects: [{ type: 'utilisations', uses: 'maitrise', recharge: 'repos_court' }],
        source: MDJ(195),
      },
      { name: 'Vision dans le noir', minLevel: 1, description: 'Vous disposez de la Vision dans le noir sur 36 m.', effects: [{ type: 'vision_noir', m: 36 }], source: MDJ(195) },
    ],
  },

  // ---------------------------------------------------------------- Lot 4 : espèces à capacités actives

  {
    // MdJ 2024 p. 186 : Aasimar, Traits des aasimars. Les 3 transformations de Révélation céleste se choisissent
    // à chaque transformation (pas une variante de l'espèce).
    key: 'race:aasimar',
    name: 'Aasimar',
    creatureType: 'Humanoïde',
    // « M (moyenne, entre 1,20 m et 2,15 m) ou P (petite, de 60 cm à 1,20 m), à choisir lors de la sélection de l'espèce »
    sizes: ['medium', 'small'],
    speedM: 9,
    variantLabel: '',
    source: MDJ(186),
    variants: [],
    traits: [
      {
        name: 'Mains guérisseuses',
        minLevel: 1,
        description:
          "Au prix de l'action Magie, vous touchez physiquement une créature et jetez autant de d4 que votre bonus de maîtrise. La créature récupère autant de points de vie que le total obtenu. Une fois que vous avez utilisé ce trait, vous devez terminer un Repos long pour pouvoir y recourir de nouveau.",
        effects: [{ type: 'utilisations', uses: 1, recharge: 'repos_long' }],
        source: MDJ(186),
      },
      {
        name: 'Porte-lumière',
        minLevel: 1,
        description: "Vous connaissez le sort mineur lumière. Le Charisme est la caractéristique d'incantation associée.",
        effects: [{ type: 'sort', spell: 'Lumière', alwaysPrepared: false, freeCast: null, abilityChoice: null, ability: 'cha' }],
        source: MDJ(186),
      },
      {
        name: 'Résistance céleste',
        minLevel: 1,
        description: 'Vous bénéficiez de la Résistance aux dégâts nécrotiques et radiants.',
        effects: [{ type: 'resistance', damage: 'nécrotiques' }, { type: 'resistance', damage: 'radiants' }],
        source: MDJ(186),
      },
      { name: 'Vision dans le noir', minLevel: 1, description: 'Vous disposez de la Vision dans le noir sur 18 m.', effects: [{ type: 'vision_noir', m: 18 }], source: MDJ(186) },
      {
        name: 'Révélation céleste',
        minLevel: 3,
        description: [
          "Lorsque vous atteignez le niveau de personnage 3, vous pouvez vous transformer par une action Bonus en utilisant l'une des options ci-dessous (choisissez l'option à chaque transformation). La transformation dure 1 minute ou jusqu'à ce que vous y mettiez un terme (pas d'action requise). Vous devez terminer un Repos long avant de pouvoir vous retransformer ainsi.",
          "Une fois à chacun de vos tours tant que persiste cette transformation, vous pouvez infliger des dégâts supplémentaires à une cible lorsque vous lui infligez des dégâts par une attaque ou un sort. Le montant de ces dégâts supplémentaires est égal à votre bonus de maîtrise, et ils sont de type nécrotiques pour Linceul nécrotique, ou radiants pour Ailes célestes et Radiance intérieure.",
          'Ailes célestes. Deux ailes intangibles se déploient dans votre dos. Jusqu\'à la fin de la transformation, vous disposez d\'une Vitesse de vol égale à votre Vitesse.',
          "Linceul nécrotique. Vos yeux se muent en puits de ténèbres et deux ailes spectrales se déploient dans votre dos. Les créatures autres que vos alliés dans un rayon de 3 m doivent réussir un jet de sauvegarde de Charisme (DD égal à 8 + votre modificateur de Charisme et votre bonus de maîtrise) sous peine de subir l'état Effrayé jusqu'à la fin de votre tour suivant.",
          'Radiance intérieure. Une lumière intense émane de vos yeux et de votre bouche. Pour toute la durée, vous produisez une Lumière vive sur un rayon de 3 m et une Lumière faible sur 3 m de plus ; à la fin de chacun de vos tours, toute créature dans un rayon de 3 m subit autant de dégâts radiants que votre bonus de maîtrise.',
        ].join('\n'),
        effects: [{ type: 'utilisations', uses: 1, recharge: 'repos_long' }],
        source: MDJ(186),
      },
    ],
  },

  {
    // MdJ 2024 p. 187 : Drakéide, Traits des drakéides, table Ancêtres draconiques
    key: 'race:drakeide',
    version: 2, // v2 : Souffle par ancêtre, lançable depuis le téléphone
    name: 'Drakéide',
    creatureType: 'Humanoïde',
    sizes: ['medium'], // « M (moyenne, entre 1,50 m et 2,15 m) »
    speedM: 9,
    variantLabel: 'Ancêtre draconique',
    source: MDJ(187),
    variants: DRAGONS.map(([name, damage]) => ({ name, description: `Dégâts de ${damage} (Souffle et Résistance aux dégâts).`, source: MDJ(187) })),
    traits: [
      {
        name: 'Ascendance draconique',
        minLevel: 1,
        description:
          'Votre lignée remonte à un géniteur dragon. Choisissez le type de dragon dans la table Ancêtres draconiques. Ce choix affecte vos traits Souffle et Résistance aux dégâts, ainsi que votre apparence.',
        effects: [],
        source: MDJ(187),
      },
      // Résistance aux dégâts : le type de l'ancêtre choisi (une ligne par ancêtre)
      ...DRAGONS.map(([dragon, damage]) => ({
        name: 'Résistance aux dégâts',
        variant: dragon,
        minLevel: 1,
        description: `Vous bénéficiez de la Résistance aux dégâts de ${damage} (type déterminé par votre trait Ascendance draconique).`,
        effects: [{ type: 'resistance', damage } as TraitEffect],
        source: MDJ(187),
      })),
      // Souffle : une ligne par ancêtre (le type de dégâts en dépend), lançable depuis le téléphone
      ...DRAGONS.map(([dragon, damage]) => ({
        name: 'Souffle',
        variant: dragon,
        minLevel: 1,
        description: [
          "Lorsque vous entreprenez l'action Attaque à votre tour, vous pouvez remplacer l'une de vos attaques par une expiration d'énergie magique sous la forme d'un Cône de 4,50 m ou d'une Ligne de 9 m de long et 1,50 m de large (choisissez la forme à chaque fois). Chaque créature prise dans la zone effectue un jet de sauvegarde de Dextérité (DD 8 + votre modificateur de Constitution + votre bonus de maîtrise). En cas d'échec, la créature subit 1d10 dégâts du type déterminé par votre trait Ascendance draconique. En cas de réussite, elle ne subit que la moitié de ces dégâts. Les dégâts augmentent de 1d10 lorsque vous atteignez les niveaux de personnage 5 (2d10), 11 (3d10) et 17 (4d10).",
          'Vous pouvez recourir à ce Souffle autant de fois que votre bonus de maîtrise, et récupérez ce quota en terminant un Repos long.',
          `Type de dégâts de votre ancêtre : ${damage}.`,
        ].join('\n'),
        effects: [
          {
            // DD 8 + mod. de Con + bonus de maîtrise ; 1d10, puis 2d10 (niv. 5), 3d10 (niv. 11), 4d10 (niv. 17) ;
            // moitié en cas de réussite ; Cône de 4,50 m ou Ligne de 9 m sur 1,50 m (MdJ 2024 p. 187)
            type: 'zone_sauvegarde', save: 'dex', dcAbility: 'con', damageType: damage,
            dice: { '1': '1d10', '5': '2d10', '11': '3d10', '17': '4d10' },
            shapes: [{ shape: 'cone', m: 4.5 }, { shape: 'ligne', m: 9 }],
            onSuccess: 'moitie',
          },
          { type: 'utilisations', uses: 'maitrise', recharge: 'repos_long' },
        ] as TraitEffect[],
        source: MDJ(187),
      })),
      { name: 'Vision dans le noir', minLevel: 1, description: 'Vous disposez de la Vision dans le noir sur 18 m.', effects: [{ type: 'vision_noir', m: 18 }], source: MDJ(187) },
      {
        name: 'Vol draconique',
        minLevel: 5,
        description:
          "Lorsque vous atteignez le niveau de personnage 5, vous pouvez canaliser la magie draconique pour vous octroyer le vol de façon temporaire. Par une action Bonus, il vous pousse des ailes spectrales dans le dos qui persistent 10 minutes ou jusqu'à ce que vous rétractiez ces ailes (pas d'action requise) ou subissiez l'état Neutralisé. Pour toute la durée, vous disposez d'une Vitesse de vol égale à votre Vitesse. Vos ailes semblent être faites de la même énergie que votre souffle. Une fois ce trait utilisé, vous devez terminer un Repos long pour pouvoir y recourir de nouveau.",
        effects: [{ type: 'utilisations', uses: 1, recharge: 'repos_long' }],
        source: MDJ(187),
      },
    ],
  },

  {
    // MdJ 2024 p. 191 : Goliath, Traits des goliaths
    key: 'race:goliath',
    name: 'Goliath',
    creatureType: 'Humanoïde',
    sizes: ['medium'], // « M (moyenne, entre 2,15 m et 2,45 m) »
    speedM: 10.5,
    variantLabel: 'Ascendance gigante',
    source: MDJ(191),
    variants: GIANT_BOONS.map(([giant, boon]) => ({ name: giant, description: `Faveur : ${boon}.`, source: MDJ(191) })),
    traits: [
      {
        name: 'Ascendance gigante',
        minLevel: 1,
        description:
          "Vous êtes un lointain descendant des géants. Choisissez l'un des bénéfices ci-après, une faveur surnaturelle liée à vos ancêtres ; vous pouvez recourir à ce bénéfice autant de fois que votre bonus de maîtrise et récupérez ce quota en terminant un Repos long.",
        effects: [{ type: 'utilisations', uses: 'maitrise', recharge: 'repos_long' }],
        source: MDJ(191),
      },
      ...GIANT_BOONS.map(([giant, boon, text]) => ({ name: boon, variant: giant, minLevel: 1, description: text, effects: [] as TraitEffect[], source: MDJ(191) })),
      {
        name: 'Forme de géant',
        minLevel: 5,
        description:
          "À partir du niveau de personnage 5, vous pouvez changer de catégorie de taille et devenir de taille G par une action Bonus, à condition que l'espace que vous occupez soit suffisamment vaste. Cette transformation dure 10 minutes ou jusqu'à ce que vous y mettiez un terme (pas d'action requise). Pour toute la durée, vous avez l'Avantage aux tests de Force et votre Vitesse augmente de 3 m. Une fois ce trait utilisé, vous devez terminer un Repos long pour pouvoir y recourir de nouveau.",
        effects: [{ type: 'utilisations', uses: 1, recharge: 'repos_long' }],
        source: MDJ(191),
      },
      {
        // La capacité de charge n'est pas suivie par l'appli : trait à lire
        name: 'Forte carrure',
        minLevel: 1,
        description:
          "Vous avez l'Avantage à tous les tests de caractéristique que vous effectuez pour mettre un terme à l'état Agrippé. Votre catégorie de taille est en outre considérée comme du cran immédiatement supérieur pour ce qui est de définir votre capacité de charge.",
        effects: [],
        source: MDJ(191),
      },
    ],
  },
];

// ---------------------------------------------------------------- Historiques — MdJ 2024 p. 177-185

/**
 * Un historique du livre (MdJ 2024 p. 177) : 3 caractéristiques (+2/+1 ou +1/+1/+1, sans dépasser 20), un don d'origines,
 * deux maîtrises de compétence, un outil (fixe, ou au choix dans une catégorie), et l'équipement A ou 50 po (B).
 */
interface BackgroundSeed {
  key: string;
  version?: number; // à augmenter quand l'historique change : il est alors réappliqué au démarrage
  name: string;
  page: number;
  abilities: [Ability, Ability, Ability];
  featId: string;
  featPreset?: Record<string, unknown>; // ex. Initié à la magie (Clerc) : { liste: 'Clerc' }
  featLabel: string; // tel qu'écrit dans le livre : « Initié à la magie (Clerc) »
  skills: [SkillKey, SkillKey];
  tool: string; // outil fixe ; '' = au choix (toolChoice)
  toolChoice?: string; // « un type parmi les outils d'artisan »
  equipmentA: string;
  description: string;
}

const ABILITY_FR: Record<Ability, string> = { str: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme' };

const BACKGROUND_SEEDS: BackgroundSeed[] = [
  {
    key: 'bg:acolyte', name: 'Acolyte', page: 178, abilities: ['int', 'wis', 'cha'],
    featId: 'feat:initie-a-la-magie', featPreset: { liste: 'Clerc' }, featLabel: 'Initié à la magie (Clerc)',
    skills: ['insight', 'religion'], tool: 'Matériel de calligraphe',
    equipmentA: 'Matériel de calligraphe, livre (de prières), symbole sacré, parchemin (10 feuilles), robe, 8 po',
    description: "Vous étiez au service d'un temple, en ville ou dans un bosquet sacré, sous la tutelle d'un prêtre. Vous y avez étudié la religion et appris à canaliser un minimum de puissance divine.",
  },
  {
    key: 'bg:artisan', name: 'Artisan', page: 178, abilities: ['str', 'dex', 'int'],
    featId: 'feat:faconneur', featLabel: 'Façonneur',
    skills: ['investigation', 'persuasion'], tool: '', toolChoice: "un type parmi les outils d'artisan",
    equipmentA: "Outils d'artisan (identiques à ci-dessus), 2 sacoches, tenue de voyage, 32 po",
    description: "Apprenti dans l'atelier d'un artisan, vous avez appris à créer des objets artisanaux de base et à amadouer les clients difficiles. Votre métier vous a donné un sens aigu du détail.",
  },
  {
    key: 'bg:artiste', name: 'Artiste', page: 179, abilities: ['str', 'dex', 'cha'],
    featId: 'feat:musicien', featLabel: 'Musicien',
    skills: ['acrobatics', 'performance'], tool: '', toolChoice: 'un instrument de musique',
    equipmentA: 'Instrument de musique (identique à ci-dessus), 2 costumes, miroir, parfum, tenue de voyage, 11 po',
    description: "Vous avez passé votre jeunesse à suivre les foires et carnavals itinérants, en échange de leçons des musiciens et acrobates. Vous aimez être applaudi et rêvez de remonter sur scène.",
  },
  {
    key: 'bg:charlatan', name: 'Charlatan', page: 179, abilities: ['dex', 'con', 'cha'],
    featId: 'feat:doue', featLabel: 'Doué',
    skills: ['sleightOfHand', 'deception'], tool: 'Matériel de contrefaçon',
    equipmentA: 'Matériel de contrefaçon, beaux habits, costume, 15 po',
    description: "Habitué des tavernes de votre région, vous y avez appris l'art de vendre du rêve aux malheureux : potion prétendument miraculeuse ou titre de naissance contrefait.",
  },
  {
    key: 'bg:criminel', name: 'Criminel', page: 180, abilities: ['dex', 'con', 'int'],
    featId: 'feat:vigilant', featLabel: 'Vigilant',
    skills: ['stealth', 'sleightOfHand'], tool: 'Outils de voleur',
    equipmentA: '2 dagues, outils de voleur, 2 sacoches, pied-de-biche, tenue de voyage, 16 po',
    description: "Vous gagniez votre pain dans les ruelles sombres, en coupant des bourses ou en cambriolant des échoppes, seul ou au sein d'une petite bande de malfrats.",
  },
  {
    key: 'bg:ermite', name: 'Ermite', page: 180, abilities: ['con', 'wis', 'cha'],
    featId: 'feat:guerisseur', featLabel: 'Guérisseur',
    skills: ['medicine', 'religion'], tool: "Matériel d'herboriste",
    equipmentA: "Bâton de combat, matériel d'herboriste, huile (3 flasques), lampe, livre (philosophie), sac de couchage, tenue de voyage, 16 po",
    description: "Vous avez passé vos jeunes années isolé dans une hutte ou un monastère loin de tout. Cette solitude vous a permis de longuement réfléchir aux mystères de la création.",
  },
  {
    key: 'bg:fermier', name: 'Fermier', page: 181, abilities: ['str', 'con', 'wis'],
    featId: 'feat:robuste', featLabel: 'Robuste',
    skills: ['animalHandling', 'nature'], tool: 'Outils de charpentier',
    equipmentA: 'Serpe, outils de charpentier, trousse de soins, pelle, pot en fer, tenue de voyage, 30 po',
    description: "Vous avez grandi près de la terre, à vous occuper des bêtes et des cultures. Vous y avez gagné patience et robustesse, et un profond respect pour la nature.",
  },
  {
    key: 'bg:garde', name: 'Garde', page: 181, abilities: ['str', 'int', 'wis'],
    featId: 'feat:vigilant', featLabel: 'Vigilant',
    skills: ['athletics', 'perception'], tool: '', toolChoice: 'un type de boîte de jeux',
    equipmentA: 'Arbalète légère + 20 carreaux, carquois, lance, boîte de jeux (identique à ci-dessus), lanterne à capote, menottes, tenue de voyage, 12 po',
    description: "Vous avez passé de longues heures à monter la garde dans la tour, un œil sur les maraudeurs au-delà du rempart et l'autre sur les coupe-jarrets de la rue.",
  },
  {
    key: 'bg:guide', name: 'Guide', page: 182, abilities: ['dex', 'con', 'wis'],
    featId: 'feat:initie-a-la-magie', featPreset: { liste: 'Druide' }, featLabel: 'Initié à la magie (Druide)',
    skills: ['stealth', 'survival'], tool: 'Outils de cartographe',
    equipmentA: 'Arc court + 20 flèches, carquois, outils de cartographe, sac de couchage, tente, tenue de voyage, 3 po',
    description: "Vous avez grandi en plein air, loin des terres habitées, à explorer seul les merveilles de la nature sauvage. Des prêtres de la nature vous ont appris à en canaliser la magie.",
  },
  {
    key: 'bg:marchand', name: 'Marchand', page: 182, abilities: ['con', 'int', 'cha'],
    featId: 'feat:chanceux', featLabel: 'Chanceux',
    skills: ['animalHandling', 'persuasion'], tool: 'Instruments de navigateur',
    equipmentA: 'Instruments de navigateur, 2 sacoches, tenue de voyage, 22 po',
    description: "Apprenti auprès d'un négociant, d'un chef caravanier ou d'un commerçant, vous avez appris les bases du commerce en achetant et vendant matières premières et produits finis.",
  },
  {
    key: 'bg:marin', name: 'Marin', page: 183, abilities: ['str', 'dex', 'wis'],
    featId: 'feat:bagarreur-de-tavernes', featLabel: 'Bagarreur de tavernes',
    skills: ['acrobatics', 'perception'], tool: 'Instruments de navigateur',
    equipmentA: 'Dague, instruments de navigateur, corde, tenue de voyage, 20 po',
    description: "Vous avez vécu l'existence du grand large, essuyé de puissantes tempêtes et échangé maints récits avec le peuple de la mer dans les tavernes des ports.",
  },
  {
    key: 'bg:noble', name: 'Noble', page: 183, abilities: ['str', 'int', 'cha'],
    featId: 'feat:doue', featLabel: 'Doué',
    skills: ['history', 'persuasion'], tool: '', toolChoice: 'un type de boîte de jeux',
    equipmentA: 'Boîte de jeux (du même type que ci-dessus), beaux habits, parfum, 29 po',
    description: "Vous avez grandi dans un château, au milieu de l'opulence et des privilèges, et reçu une éducation de premier ordre. La vie de cour vous a beaucoup appris sur l'autorité.",
  },
  {
    key: 'bg:sage', name: 'Sage', page: 184, abilities: ['con', 'int', 'wis'],
    featId: 'feat:initie-a-la-magie', featPreset: { liste: 'Magicien' }, featLabel: 'Initié à la magie (Magicien)',
    skills: ['arcana', 'history'], tool: 'Matériel de calligraphe',
    equipmentA: "Bâton de combat, matériel de calligraphe, livre (d'histoire), parchemin (8 feuilles), robe, 8 po",
    description: "Vous avez voyagé de manoir en monastère, rendant des services en échange de l'accès aux bibliothèques, où vous avez engrangé le savoir du multivers et quelques rudiments de magie.",
  },
  {
    key: 'bg:scribe', name: 'Scribe', page: 184, abilities: ['dex', 'int', 'wis'],
    featId: 'feat:doue', featLabel: 'Doué',
    skills: ['investigation', 'perception'], tool: 'Matériel de calligraphe',
    equipmentA: 'Matériel de calligraphe, beaux habits, lampe, huile (3 flasques), parchemin (12 feuilles), 23 po',
    description: "Formé dans un scriptorium ou une administration, vous avez appris à écrire lisiblement et à produire des textes impeccables. Vous avez un grand souci du détail.",
  },
  {
    key: 'bg:soldat', name: 'Soldat', page: 185, abilities: ['str', 'dex', 'con'],
    featId: 'feat:sauvagerie-martiale', featLabel: 'Sauvagerie martiale',
    skills: ['athletics', 'intimidation'], tool: '', toolChoice: 'un type de boîte de jeux',
    equipmentA: 'Arc court + 20 flèches, carquois, lance, boîte de jeux (du même type que ci-dessus), trousse de soins, tenue de voyage, 14 po',
    description: "Formé aux rudiments de la guerre sitôt adulte, vous avez la bataille dans le sang et avez mis cet entraînement à profit en faisant la guerre pour protéger le royaume.",
  },
  {
    key: 'bg:voyageur', name: 'Voyageur', page: 185, abilities: ['dex', 'wis', 'cha'],
    featId: 'feat:chanceux', featLabel: 'Chanceux',
    skills: ['stealth', 'insight'], tool: 'Outils de voleur',
    equipmentA: '2 dagues, outils de voleur, boîte de jeux (tout type), sac de couchage, 2 sacoches, tenue de voyage, 16 po',
    description: "Vous avez grandi dans la rue parmi les marginaux, dormant où vous pouviez et vivant de petits boulots. Vous n'avez jamais perdu votre fierté ni renoncé à l'espoir.",
  },
];

/** Les historiques du livre, prêts pour la base : la description reprend la fiche (MdJ 2024 p. 178-185). */
export const BACKGROUNDS = BACKGROUND_SEEDS.map((b) => {
  const toolText = b.tool || `Choisissez ${b.toolChoice}`;
  const effects: TraitEffect[] = [
    // MdJ 2024 p. 177 : +2 / +1, ou +1 / +1 / +1, parmi les 3 ; jamais au-dessus de 20
    { type: 'choix', key: 'caracteristiques', label: 'Valeurs de caractéristique', kind: 'bonus_caracteristiques', options: [...b.abilities], count: 3 },
    { type: 'maitrise', kind: 'competence', key: b.skills[0] },
    { type: 'maitrise', kind: 'competence', key: b.skills[1] },
    b.tool
      ? { type: 'maitrise', kind: 'outil', key: b.tool }
      : { type: 'choix', key: 'outil', label: `Outil (${b.toolChoice})`, kind: 'outil', options: [], count: 1, grants: 'maitrise' },
    {
      type: 'choix', key: 'equipement', label: 'Équipement', kind: 'texte', options: ['A', 'B'], count: 1,
      optionLabels: [`A : ${b.equipmentA}`, 'B : 50 po'],
    },
  ];
  return {
    key: b.key,
    version: b.version,
    name: b.name,
    featId: b.featId,
    featPreset: b.featPreset ?? {},
    effects,
    source: `Manuel des joueurs 2024, p. ${b.page}`,
    description: [
      b.description,
      `Valeurs de caractéristique. ${b.abilities.map((a) => ABILITY_FR[a]).join(', ')}`,
      `Don. ${b.featLabel} (cf. chapitre 5)`,
      `Maîtrises de compétence. ${b.skills.map((s) => SKILLS[s].label).join(' et ')}`,
      `Maîtrise d'outils. ${toolText}`,
      `Équipement. Choisissez A ou B : (A) ${b.equipmentA} ; ou (B) 50 po`,
    ].join('\n'),
  };
});

// Historique hors Manuel des joueurs 2024, ajouté à la demande du MJ : « Hanté », du scénario Curse of Strahd (2016),
// règles de 2014 (pas de valeurs de caractéristique ni de don d'origine). Sans les tables de hasard (événement,
// personnalité, babioles). Texte reformulé d'après la fiche fournie par le MJ.
const HAUNTED_GEAR =
  "Coffre, pied-de-biche, marteau, 3 pieux de bois, symbole sacré, flasque d'eau bénite, menottes, miroir d'acier, flasque d'huile, boîte d'allume-feu, 3 torches, vêtements communs, babiole, 1 pa";
BACKGROUNDS.push({
  key: 'bg:hante',
  version: 1,
  name: 'Hanté',
  featId: null as unknown as string,
  featPreset: {},
  effects: [
    {
      type: 'choix', key: 'competences', label: 'Compétences (2 au choix)', kind: 'competence',
      options: [...SK('arcana', 'investigation', 'religion', 'survival')], count: 2, grants: 'maitrise',
    },
    {
      type: 'choix', key: 'langue_exotique', label: 'Langue exotique', kind: 'langue', count: 1,
      options: ['Abyssal', 'Céleste', 'Commun des profondeurs', 'Draconique', 'Infernal', 'Primordial', 'Profond', 'Sylvestre'],
    },
    { type: 'choix', key: 'langue', label: 'Autre langue', kind: 'langue', options: [], count: 1 },
    {
      type: 'choix', key: 'equipement', label: 'Équipement', kind: 'texte', options: ['A'], count: 1,
      optionLabels: [`A : ${HAUNTED_GEAR}`],
    },
  ],
  source: 'Curse of Strahd (2016), règles de 2014 : hors Manuel des joueurs 2024',
  description: [
    "Une chose terrible vous hante, dont vous n'osez pas parler et qu'aucune arme ni aucun sort ne peut chasser : une ombre, un cauchemar, un souvenir, un murmure dans le noir. Elle vous isole et vous fait douter de votre raison ; vous devez la surmonter avant qu'elle ne vous détruise.",
    "Maîtrises de compétence. Deux au choix parmi Arcanes, Investigation, Religion et Survie",
    'Langues. Deux au choix, dont une exotique : abyssal, céleste, commun des profondeurs, draconique, infernal, primordial, profond ou sylvestre',
    "Équipement. Un sac de chasseur de monstres (coffre, pied-de-biche, marteau, 3 pieux de bois, symbole sacré, flasque d'eau bénite, menottes, miroir d'acier, flasque d'huile, boîte d'allume-feu et 3 torches), des vêtements communs, une babiole qui compte pour vous et 1 pa",
    "Événement effroyable. Avant l'aventure, un sombre moment, une décision fatale ou une tragédie a décidé de votre vie, et une obscurité menace de vous consumer. Choisissez cet événement avec le MJ.",
    "Cœur des ténèbres. On lit dans votre regard que vous avez affronté une horreur inimaginable. Même si certains vous craignent, les gens du peuple vous reçoivent avec courtoisie et font de leur mieux pour vous aider ; à moins que vous ne soyez un danger pour eux, ils peuvent même prendre les armes à vos côtés si vous affrontez seul un ennemi.",
  ].join('\n'),
});
