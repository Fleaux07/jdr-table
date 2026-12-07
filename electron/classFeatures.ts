// Aptitudes de classe (Manuel des joueurs 2024, chapitre 3), par niveau de classe, et les options qu'elles font
// choisir (Manifestations occultes…). Textes reformulés d'après le livre, page citée à chaque entrée.
// Ajoutées classe par classe (lot 3) ; une classe absente d'ici n'a encore que ses traits de base.

import type { TraitEffect } from '../src/shared/types.js';

export interface FeatureSeed {
  level: number;
  name: string;
  page: number;
  description: string;
  effects?: TraitEffect[];
}

export interface OptionSeed {
  group: string;
  name: string;
  page: number;
  minLevel: number; // niveau de classe requis (1 = aucun)
  prerequisite: string; // prérequis tel qu'écrit dans le livre ('' = aucun)
  description: string;
}

export interface ClassFeatureSet {
  version: number; // augmente quand les aptitudes de la classe changent ici
  features: FeatureSeed[];
  options: OptionSeed[];
}

// Repris tels quels par toutes les classes (le texte est le même partout)
// MdJ 2024 p. 137 (Occultiste ; même texte dans chaque classe)
const ASI = (ofCls: string, levels: number[], page: number): FeatureSeed[] =>
  levels.map((level, i) => ({
    level,
    name: 'Amélioration de caractéristique',
    page,
    description:
      i === 0
        ? `Vous recevez le don Amélioration de caractéristique (chapitre 5) ou un autre don de votre choix dont vous remplissez les conditions. Vous recevez de nouveau cette aptitude aux niveaux ${ofCls} ${levels.slice(1).join(', ').replace(/, (\d+)$/, ' et $1')}.`
        : `Comme au niveau ${levels[0]} : le don Amélioration de caractéristique ou un autre don dont vous remplissez les conditions (chapitre 5).`,
    effects: [featChoice(level, 'Don (Amélioration de caractéristique ou autre)')],
  }));

/** Choix d'un don par une aptitude : il rejoint les dons du personnage (ses propres choix s'y font). */
const featChoice = (level: number, label: string): TraitEffect => ({
  type: 'choix',
  key: `don_${level}`,
  label,
  kind: 'don',
  options: [],
  count: 1,
  grants: 'don',
  minLevel: level,
});

const EPIC = (page: number, recommended: string): FeatureSeed => ({
  level: 19,
  name: 'Faveur épique',
  page,
  description: `Vous recevez un don de Faveur épique (chapitre 5) ou un autre don de votre choix dont vous remplissez les conditions. ${recommended} est recommandée.`,
  effects: [featChoice(19, 'Don (Faveur épique ou autre)')],
});

// ------------------------------------------------------------------ Occultiste (MdJ 2024 p. 135-139)

// Manifestations occultes reçues par niveau d'Occultiste : colonne Manifestations occultes (MdJ 2024 p. 136) :
// 1 au niveau 1, 3 au 2, 5 au 5, 6 au 7, 7 au 9, 8 au 12, 9 au 15, 10 au 18.
const MANIFESTATIONS_BY_LEVEL: [number, number][] = [[1, 1], [2, 2], [5, 2], [7, 1], [9, 1], [12, 1], [15, 1], [18, 1]];

const manifestationChoices: TraitEffect[] = MANIFESTATIONS_BY_LEVEL.map(([level, count]) => ({
  type: 'choix',
  key: `manifestations_${level}`,
  label: level === 1 ? 'Manifestation occulte' : `Manifestations du niveau ${level}`,
  kind: 'option',
  optionGroup: 'manifestation',
  options: [], // rempli avec les noms des options (seedClasses)
  count,
  minLevel: level,
}));

// Arcanum mystique : un sort d'Occultiste du 6e niveau au niveau 11, puis du 7e au 13, du 8e au 15, du 9e au 17 (p. 137)
const arcanumChoices: TraitEffect[] = [[11, 6], [13, 7], [15, 8], [17, 9]].map(([level, spellLevel]) => ({
  type: 'choix',
  key: `arcanum_${spellLevel}`,
  label: `Arcanum (sort du ${spellLevel}e niveau)`,
  kind: 'sort',
  options: [],
  count: 1,
  spellLevel,
  spellList: 'Occultiste',
  grants: 'sort',
  minLevel: level,
}));

const OCCULTISTE: ClassFeatureSet = {
  version: 3,
  features: [
    {
      level: 1,
      name: 'Magie de pacte',
      page: 135,
      description: [
        "Un pacte scellé avec une mystérieuse entité vous permet de lancer des sorts (règles d'incantation au chapitre 7), pris dans la liste Sorts d'Occultiste.",
        "Sorts mineurs. Vous connaissez deux sorts mineurs d'Occultiste de votre choix (décharge occulte et prestidigitation sont recommandés). À chaque niveau d'Occultiste, vous pouvez en remplacer un par un autre sort mineur d'Occultiste. Vous en apprenez un de plus aux niveaux 4 et 10 (colonne Sorts mineurs).",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts d'Occultiste du 1er au 5e niveau, et leur niveau : ils sont tous du même niveau. Vous récupérez tous les emplacements de Magie de pacte dépensés en terminant un Repos court ou long. Exemple : au niveau 5, vous avez deux emplacements du 3e niveau ; trait ensorcelé lancé avec l'un d'eux l'est comme un sort du 3e niveau.",
        "Sorts préparés du 1er niveau et plus. Au départ, deux sorts du 1er niveau d'Occultiste (charme-personne et maléfice sont recommandés). Le nombre suit la colonne Sorts préparés ; les sorts choisis ne doivent pas dépasser la colonne Niveau des emplacements (au niveau 6, par exemple, un nouveau sort du 1er au 3e niveau).",
        "Les sorts toujours préparés que donne une autre aptitude d'Occultiste ne comptent pas dans ce nombre, mais sont des sorts d'Occultiste pour vous.",
        "Modification des sorts préparés. À chaque niveau d'Occultiste, vous pouvez remplacer un sort de votre liste par un autre sort d'Occultiste de niveau conforme.",
        "Caractéristique d'incantation. Charisme.",
        "Focaliseur d'incantation. Un focaliseur arcanique.",
      ].join('\n'),
    },
    {
      level: 1,
      name: 'Manifestations occultes',
      page: 136,
      description: [
        "Vous recevez une Manifestation occulte de votre choix (par exemple Pacte du grimoire), parmi les options de Manifestation occulte.",
        "Prérequis. Il faut remplir le prérequis d'une manifestation pour la choisir (niveau d'Occultiste 5+, par exemple).",
        "Remplacer et recevoir des manifestations. À chaque niveau d'Occultiste, vous pouvez remplacer une manifestation par une autre dont vous remplissez les conditions, sauf si elle est le prérequis d'une autre de vos manifestations. Vous en recevez d'autres à plus haut niveau (colonne Manifestations occultes).",
        "Une même manifestation ne se choisit qu'une fois, sauf si sa description dit le contraire (Répétable).",
      ].join('\n'),
      effects: manifestationChoices,
    },
    {
      level: 2,
      name: 'Rouerie magique',
      page: 136,
      description:
        "Vous accomplissez un rite ésotérique d'une minute. À la fin, vous regagnez des emplacements de Magie de pacte dépensés, jusqu'à la moitié de votre maximum (arrondie au supérieur). Il faut ensuite terminer un Repos long pour recommencer.",
    },
    {
      level: 3,
      name: "Sous-classe d'Occultiste",
      page: 136,
      description:
        "Vous choisissez une sous-classe d'Occultiste : Protecteur Archifée, Protecteur Céleste, Protecteur Fiélon ou Protecteur Grand Ancien. Elle vous donne des aptitudes à certains niveaux d'Occultiste, jusqu'à votre niveau actuel.",
    },
    ...ASI("d'Occultiste", [4, 8, 12, 16], 137),
    {
      level: 9,
      name: 'Communication avec le protecteur',
      page: 137,
      description:
        "Vous pouvez communiquer directement avec votre protecteur : contact avec les plans est toujours préparé pour vous. Vous pouvez le lancer sans dépenser d'emplacement pour contacter votre protecteur, et vous réussissez alors automatiquement le jet de sauvegarde du sort. Il faut ensuite terminer un Repos long pour le relancer ainsi.",
    },
    {
      level: 11,
      name: 'Arcanum mystique',
      page: 137,
      description: [
        "Votre protecteur vous confie un arcanum : un sort d'Occultiste du 6e niveau de votre choix. Vous pouvez le lancer sans dépenser d'emplacement ; il faut ensuite terminer un Repos long pour le relancer ainsi.",
        "Vous recevez un autre sort d'Occultiste lançable de cette manière aux niveaux 13 (sort du 7e niveau), 15 (8e niveau) et 17 (9e niveau). Vous récupérez toutes les utilisations d'Arcanum mystique en terminant un Repos long.",
        "À chaque niveau d'Occultiste, vous pouvez remplacer un de vos sorts d'arcanum par un autre sort d'Occultiste du même niveau.",
      ].join('\n'),
      effects: arcanumChoices,
    },
    EPIC(137, 'Faveur du destin'),
    {
      level: 20,
      name: "Maître de l'occulte",
      page: 137,
      description: "Quand vous utilisez Rouerie magique, vous récupérez tous les emplacements de Magie de pacte dépensés.",
    },
  ],
  // Options de Manifestation occulte (MdJ 2024 p. 137-139), dans l'ordre alphabétique du livre
  options: (
    [
      ["Armure d'ombres", 137, 1, '', "Vous pouvez lancer armure du mage sur vous-même sans dépenser d'emplacement de sort."],
      ['Buveuse de vie', 137, 9, "niveau d'Occultiste 9+, manifestation Pacte de la lame",
        "Une fois par tour, quand vous touchez une créature avec votre arme de pacte, vous pouvez lui infliger 1d6 dégâts supplémentaires nécrotiques, psychiques ou radiants (au choix), et vous pouvez dépenser un de vos dés de vie : lancez-le et regagnez autant de points de vie + votre modificateur de Constitution (minimum 1)."],
      ['Décharge déchirante', 137, 2, "niveau d'Occultiste 2+, un sort mineur d'Occultiste infligeant des dégâts",
        "Choisissez un de vos sorts mineurs d'Occultiste connus qui inflige des dégâts : vous ajoutez votre modificateur de Charisme à ses jets de dégâts.\nRépétable. Un sort mineur conforme différent à chaque fois."],
      ['Décharge répulsive', 137, 2, "niveau d'Occultiste 2+, un sort mineur d'Occultiste infligeant des dégâts via un jet d'attaque",
        "Choisissez un de vos sorts mineurs d'Occultiste connus qui demande un jet d'attaque. Quand vous touchez avec lui une créature de taille G ou inférieure, vous pouvez la repousser de 3 m au plus en ligne droite.\nRépétable. Un sort mineur conforme différent à chaque fois."],
      ['Engagement du maître des chaînes', 137, 5, "niveau d'Occultiste 5+, manifestation Pacte de la chaîne",
        "Quand vous lancez appel de familier, le familier convoqué reçoit :\nAérien ou aquatique. Une Vitesse de vol ou de nage (au choix) de 12 m.\nAttaque rapide. Par une action Bonus, vous pouvez lui ordonner de prendre l'action Attaquer.\nDégâts nécrotiques ou radiants. Ses dégâts contondants, perforants ou tranchants peuvent devenir nécrotiques ou radiants (au choix).\nVotre DD de sauvegarde. Quand il impose un jet de sauvegarde, c'est avec votre DD de sauvegarde des sorts.\nRésistance. Quand il subit des dégâts, vous pouvez jouer votre Réaction pour lui donner la Résistance contre ces dégâts."],
      ['Enseignement des Premiers-Nés', 137, 2, "niveau d'Occultiste 2+",
        "Vous recevez un don d'origines de votre choix (chapitre 5).\nRépétable. Un don d'origines différent à chaque fois."],
      ['Esprit occulte', 137, 1, '', "Vous avez l'Avantage aux jets de sauvegarde de Constitution pour maintenir la Concentration."],
      ['Frappe occulte', 138, 5, "niveau d'Occultiste 5+, manifestation Pacte de la lame",
        "Une fois par tour, quand vous touchez une créature avec votre arme de pacte, vous pouvez dépenser un emplacement de Magie de pacte pour lui infliger 1d8 dégâts de force supplémentaires, plus 1d8 par niveau de l'emplacement, et la faire tomber À terre si elle est de taille TG ou inférieure."],
      ['Lame assoiffée', 138, 5, "niveau d'Occultiste 5+, manifestation Pacte de la lame",
        "Vous recevez l'aptitude Attaque supplémentaire, pour votre arme de pacte uniquement : vous attaquez deux fois au lieu d'une quand vous prenez l'action Attaquer à votre tour."],
      ['Lame dévorante', 138, 12, "niveau d'Occultiste 12+, manifestation Lame assoiffée",
        "L'attaque supplémentaire de Lame assoiffée devient deux attaques supplémentaires."],
      ['Lance occulte', 138, 2, "niveau d'Occultiste 2+, un sort mineur d'Occultiste infligeant des dégâts",
        "Choisissez un de vos sorts mineurs d'Occultiste connus qui inflige des dégâts et a une portée de 3 m ou plus : quand vous le lancez, sa portée augmente de 9 m par niveau d'Occultiste.\nRépétable. Un sort mineur conforme différent à chaque fois."],
      ['Maître des formes', 138, 5, "niveau d'Occultiste 5+", "Vous pouvez lancer modification d'apparence sans dépenser d'emplacement de sort."],
      ['Maître des ombres', 138, 5, "niveau d'Occultiste 5+",
        "Quand vous êtes dans une zone de Lumière faible ou de Ténèbres, vous pouvez lancer invisibilité sur vous-même sans dépenser d'emplacement de sort."],
      ['Mille visages', 138, 2, "niveau d'Occultiste 2+", "Vous pouvez lancer déguisement sans dépenser d'emplacement de sort."],
      ['Murmures de la tombe', 138, 7, "niveau d'Occultiste 7+", "Vous pouvez lancer communication avec les morts sans dépenser d'emplacement de sort."],
      ['Pacte de la chaîne', 138, 1, '',
        "Vous apprenez le sort appel de familier et pouvez le lancer par l'action Magie sans dépenser d'emplacement.\nEn le lançant, vous pouvez choisir une forme normale ou l'une des formes spéciales : diablotin, esprit follet, pseudodragon, quasit, serpent venimeux, sphinx merveilleux, squelette ou têtard slaad (profils en annexe B).\nQuand vous prenez l'action Attaquer, vous pouvez renoncer à l'une de vos attaques pour que votre familier fasse l'une des siennes, en jouant sa Réaction."],
      ['Pacte du grimoire', 138, 1, '',
        "Vous faites apparaître dans votre main, à la fin d'un Repos court ou long, un grimoire : le Codex des Ombres (vous en choisissez l'apparence).\nSorts mineurs et rituels. Quand il apparaît, choisissez trois sorts mineurs et deux sorts du 1er niveau portant la mention rituel, de n'importe quelle liste de classe, que vous n'avez pas déjà préparés. Tant que vous avez le grimoire sur vous, ils sont préparés et sont des sorts d'Occultiste pour vous.\nFocaliseur d'incantation. Le grimoire peut vous servir de focaliseur.\nLe grimoire disparaît si vous en invoquez un autre ou si vous mourez."],
      ['Pacte de la lame', 138, 1, '',
        "Par une action Bonus, vous invoquez une arme de pacte dans votre main (une arme de corps à corps courante ou de guerre, au choix), ou vous créez un lien avec une arme magique que vous touchez (impossible si une autre créature y est harmonisée ou si un autre Occultiste y est lié).\nTant que le lien dure, vous avez la maîtrise de l'arme et pouvez vous en servir comme focaliseur. Vos jets d'attaque et de dégâts avec elle peuvent utiliser votre modificateur de Charisme au lieu de Force ou Dextérité, et ses dégâts peuvent être nécrotiques, psychiques ou radiants au lieu de leur type normal.\nLe lien prend fin si vous utilisez de nouveau cette action Bonus, si l'arme reste à plus de 1,50 m de vous pendant 1 minute ou plus, ou si vous mourez. Une arme invoquée disparaît quand le lien prend fin."],
      ['Pas aérien', 138, 5, "niveau d'Occultiste 5+", "Vous pouvez lancer lévitation sur vous-même sans dépenser d'emplacement de sort."],
      ['Perception transférée', 138, 5, "niveau d'Occultiste 5+",
        "Par une action Bonus, vous touchez une créature consentante et percevez par ses sens jusqu'à la fin de votre prochain tour. Aux tours suivants, tant qu'elle est sur le même plan d'existence que vous, une action Bonus prolonge la connexion jusqu'à la fin de votre tour suivant ; elle prend fin si vous ne la maintenez pas.\nTant que vous percevez par ses sens, vous bénéficiez de ses sens spéciaux, et vous pouvez lancer des sorts comme si vous étiez dans votre espace ou dans le sien, si 18 m ou moins vous séparent."],
      ['Présent des profondeurs', 139, 5, "niveau d'Occultiste 5+",
        "Vous avez une Vitesse de nage égale à votre Vitesse et pouvez respirer sous l'eau.\nVous pouvez aussi lancer respiration aquatique une fois sans dépenser d'emplacement ; il faut ensuite terminer un Repos long pour le relancer ainsi."],
      ['Présent des sauveurs', 139, 9, "niveau d'Occultiste 9+, manifestation Pacte du grimoire",
        "Une nouvelle page apparaît dans votre Codex des Ombres. Avec votre permission, une créature peut prendre une action pour y écrire son nom ; la page peut contenir autant de noms que votre modificateur de Charisme (au moins un).\nQuand une créature inscrite tombe à 0 point de vie sans être tuée sur le coup, elle tombe à 1 point de vie à la place. Ensuite, plus aucune créature ne peut en profiter avant que vous ayez terminé un Repos long.\nPar l'action Magie, vous pouvez effacer un nom de la page d'un simple contact."],
      ['Royaumes lointains', 139, 9, "niveau d'Occultiste 9+", "Vous pouvez lancer œil du mage sans dépenser d'emplacement de sort."],
      ["Saut d'outre-monde", 139, 2, "niveau d'Occultiste 2+", "Vous pouvez lancer saut sur vous-même sans dépenser d'emplacement de sort."],
      ['Vigueur fiélonne', 139, 2, "niveau d'Occultiste 2+",
        "Vous pouvez lancer simulacre de vie sur vous-même sans dépenser d'emplacement de sort. Vous ne lancez alors pas le dé des points de vie temporaires : vous obtenez automatiquement le plus haut résultat du dé."],
      ['Vision du diable', 139, 2, "niveau d'Occultiste 2+",
        "Vous voyez normalement en Lumière faible et dans les Ténèbres, magiques ou non, dans un rayon de 36 m."],
      ['Vision sorcière', 139, 15, "niveau d'Occultiste 15+", 'Vous avez la Vision lucide sur 9 m.'],
      ['Visions embrumées', 139, 2, "niveau d'Occultiste 2+", "Vous pouvez lancer image silencieuse sans dépenser d'emplacement de sort."],
    ] as [string, number, number, string, string][]
  ).map(([name, page, minLevel, prerequisite, description]) => ({ group: 'manifestation', name, page, minLevel, prerequisite, description })),
};

// ------------------------------------------------------------------ Barbare (MdJ 2024 p. 51-53)

/** Colonne de table : valeurs aux niveaux 1 à 20, données en paliers [niveau de départ, valeur]. */
const scale = (label: string, steps: [number, string][]): TraitEffect => ({
  type: 'echelle',
  label,
  values: Array.from({ length: 20 }, (_, i) => [...steps].reverse().find(([lvl]) => lvl <= i + 1)?.[1] ?? ''),
});

const BARBARE: ClassFeatureSet = {
  version: 1,
  features: [
    {
      level: 1,
      name: 'Rage',
      page: 51,
      description: [
        "Vous pouvez vous animer d'une force primitive, la Rage, qui vous donne une puissance et une résistance accrues. Vous entrez en Rage par une action Bonus, si vous ne portez pas d'armure lourde.",
        "Vous pouvez entrer en Rage autant de fois que l'indique la colonne Rages de la table Aptitudes du Barbare pour votre niveau. Vous regagnez une utilisation en terminant un Repos court, et toutes en terminant un Repos long.",
        'Tant que la Rage est active :',
        'Résistance aux dégâts. Vous avez la Résistance aux dégâts contondants, perforants et tranchants.',
        "Dégâts de Rage. Quand vous faites une attaque basée sur la Force, avec une arme ou à mains nues, et infligez des dégâts à la cible, vous ajoutez à ces dégâts le bonus de la colonne Dégâts de Rage.",
        "Avantage en Force. Vous avez l'Avantage aux tests de Force et aux jets de sauvegarde de Force.",
        'Ni Concentration ni sorts. Vous ne pouvez pas maintenir de Concentration ni lancer de sorts.',
        "Durée. La Rage dure jusqu'à la fin de votre tour suivant. Elle se termine plus tôt si vous enfilez une armure lourde ou subissez l'état Neutralisé. Si elle est encore active au début de votre tour suivant, vous pouvez la prolonger d'un round en faisant l'une de ces choses : un jet d'attaque contre un ennemi, imposer un jet de sauvegarde à un ennemi, ou prendre une action Bonus pour la prolonger. Chaque prolongation la fait durer jusqu'à la fin de votre tour suivant, pour 10 minutes au plus.",
      ].join('\n'),
      effects: [
        // MdJ 2024 p. 52 : colonnes Rages et Dégâts de Rage
        scale('Rages', [[1, '2'], [3, '3'], [6, '4'], [12, '5'], [17, '6']]),
        scale('Dégâts de Rage', [[1, '+2'], [9, '+3'], [16, '+4']]),
      ],
    },
    {
      level: 1,
      name: "Bottes d'arme",
      page: 51,
      description:
        "Votre entraînement martial vous permet d'utiliser la botte de deux types d'arme de corps à corps courante ou de guerre de votre choix (par exemple la hache à deux mains et la hachette). À la fin de chaque Repos long, des exercices martiaux vous permettent de changer l'un de ces choix.\nÀ certains niveaux de Barbare, vous pouvez utiliser la botte d'autres types d'arme (colonne Bottes d'arme).",
      // MdJ 2024 p. 52 : colonne Bottes d'arme
      effects: [scale("Bottes d'arme", [[1, '2'], [4, '3'], [10, '4']])],
    },
    {
      level: 1,
      name: 'Défense sans armure',
      page: 51,
      description:
        "Tant que vous ne portez pas d'armure, votre classe d'armure de base est égale à 10 + vos modificateurs de Dextérité et de Constitution. Vous gardez ce bénéfice si vous vous servez d'un bouclier.",
    },
    {
      level: 2,
      name: 'Sens du danger',
      page: 52,
      description: "Vous avez l'Avantage aux jets de sauvegarde de Dextérité, sauf si vous subissez l'état Neutralisé.",
    },
    {
      level: 2,
      name: 'Témérité',
      page: 52,
      description:
        "Vous pouvez renoncer à vous défendre pour plus de férocité. Lors du premier jet d'attaque de votre tour, vous pouvez décider d'attaquer avec témérité : vous avez alors l'Avantage aux jets d'attaque basés sur la Force jusqu'au début de votre tour suivant, mais les jets d'attaque contre vous ont l'Avantage pendant le même temps.",
    },
    {
      level: 3,
      name: 'Savoir primal',
      page: 52,
      description: [
        "Vous recevez la maîtrise d'une autre compétence de votre choix parmi celles proposées aux Barbares au niveau 1.",
        "De plus, tant que votre Rage est active, chaque fois que vous faites un test de caractéristique avec Acrobaties, Discrétion, Intimidation, Perception ou Survie, vous pouvez le faire comme un test de Force, même s'il utilise normalement une autre caractéristique.",
      ].join('\n'),
      effects: [
        {
          type: 'choix', key: 'savoir_primal', label: 'Savoir primal : compétence', kind: 'competence',
          // MdJ 2024 p. 51 : compétences proposées aux Barbares
          options: ['athletics', 'animalHandling', 'intimidation', 'nature', 'perception', 'survival'],
          count: 1, grants: 'maitrise', minLevel: 3,
        },
      ],
    },
    {
      level: 3,
      name: 'Sous-classe de Barbare',
      page: 52,
      description:
        "Vous choisissez une sous-classe de Barbare : Voie de l'Arbre-Monde, Voie du Berserker, Voie du Cœur sauvage ou Voie du Zélateur. Elle vous donne des aptitudes à certains niveaux de Barbare, jusqu'à votre niveau actuel.",
    },
    ...ASI('de Barbare', [4, 8, 12, 16], 52),
    {
      level: 5,
      name: 'Attaque supplémentaire',
      page: 52,
      description: "Vous attaquez deux fois au lieu d'une quand vous prenez l'action Attaque à votre tour.",
    },
    {
      level: 5,
      name: 'Déplacement rapide',
      page: 52,
      description: "Votre Vitesse augmente de 3 m tant que vous ne portez pas d'armure lourde.",
    },
    {
      level: 7,
      // Le titre de l'aptitude (p. 52) dit « Bond instinctif » ; la table (p. 52) dit « Bond agressif »
      name: 'Bond instinctif',
      page: 52,
      description: "Pendant l'action Bonus qui vous fait entrer en Rage, vous pouvez vous déplacer de la moitié de votre Vitesse.",
    },
    {
      level: 7,
      name: 'Instinct sauvage',
      page: 53,
      description: "Votre instinct est si aiguisé que vous avez l'Avantage aux jets d'Initiative.",
    },
    {
      level: 9,
      name: 'Coup brutal',
      page: 53,
      description: [
        "Quand vous utilisez Témérité, vous pouvez renoncer à l'Avantage pour un jet d'attaque basé sur la Force de votre choix, à votre tour. Ce jet ne doit pas avoir le Désavantage. S'il touche, la cible subit 1d10 dégâts supplémentaires du même type que ceux de l'arme ou de l'attaque à mains nues, et vous pouvez lui appliquer un effet de Coup brutal au choix :",
        "Coup appuyé. La cible est repoussée de 4,50 m en ligne droite. Vous pouvez ensuite vous déplacer de la moitié de votre Vitesse vers elle sans provoquer d'attaques d'Opportunité.",
        "Coup au jarret. La Vitesse de la cible baisse de 4,50 m jusqu'au début de votre tour suivant. Une cible ne subit qu'un Coup au jarret à la fois : le plus récent.",
      ].join('\n'),
    },
    {
      level: 11,
      name: 'Rage implacable',
      page: 53,
      description:
        "Si vous tombez à 0 point de vie pendant votre Rage sans mourir sur le coup, vous pouvez faire un jet de sauvegarde de Constitution DD 10. En cas de réussite, vos points de vie passent à deux fois votre niveau de Barbare.\nChaque nouvelle utilisation augmente le DD de 5. Il retombe à 10 quand vous terminez un Repos court ou long.",
    },
    {
      level: 13,
      name: 'Coup brutal amélioré',
      page: 53,
      description: [
        'Vos options de Coup brutal comprennent désormais :',
        "Coup déchirant. Le prochain jet d'attaque fait par une autre créature contre la cible avant le début de votre tour suivant a un bonus de +5. Un jet d'attaque ne profite que d'un seul Coup déchirant.",
        "Coup stupéfiant. La cible a le Désavantage à son prochain jet de sauvegarde et ne peut pas faire d'attaque d'Opportunité jusqu'au début de votre tour suivant.",
      ].join('\n'),
    },
    {
      level: 15,
      name: 'Rage persistante',
      page: 53,
      description:
        "Quand vous jouez l'Initiative, vous pouvez récupérer toutes vos utilisations de Rage ; il faut ensuite terminer un Repos long pour recommencer.\nDe plus, votre Rage dure désormais 10 minutes sans qu'il soit nécessaire de la prolonger chaque round. Elle se termine plus tôt si vous subissez l'état Inconscient (l'état Neutralisé seul ne l'arrête plus) ou si vous enfilez une armure lourde.",
    },
    {
      level: 17,
      name: 'Coup brutal amélioré',
      page: 53,
      description: 'Les dégâts supplémentaires de Coup brutal passent à 2d10. Vous pouvez aussi appliquer deux effets de Coup brutal différents à la fois.',
    },
    {
      level: 18,
      name: 'Puissance indomptable',
      page: 53,
      description: 'Si le total de votre test de Force ou de votre jet de sauvegarde de Force est inférieur à votre valeur de Force, vous pouvez utiliser cette valeur à la place du total.',
    },
    EPIC(53, "Faveur d'attaque irrésistible"),
    {
      level: 20,
      name: 'Champion primitif',
      page: 53,
      description: "Vous incarnez la puissance primitive. Vos valeurs de Force et de Constitution augmentent de 4, jusqu'à un maximum de 25.",
    },
  ],
  options: [],
};

// ------------------------------------------------------------------ Barde (MdJ 2024 p. 59-61)

const expertiseChoice = (level: number): TraitEffect => ({
  type: 'choix',
  key: `expertise_${level}`,
  label: `Expertise (niveau ${level}) : 2 compétences maîtrisées`,
  kind: 'competence',
  options: [],
  count: 2,
  grants: 'expertise',
  minLevel: level,
});

const BARDE: ClassFeatureSet = {
  version: 1,
  features: [
    {
      level: 1,
      name: 'Inspiration bardique',
      page: 59,
      description: [
        "Vous pouvez inspirer les autres, surnaturellement, par vos paroles, votre musique ou vos danses. Cette inspiration est représentée par votre dé d'Inspiration bardique, un d6.",
        "Utilisation de l'Inspiration bardique. Par une action Bonus, vous inspirez une autre créature à 18 m ou moins qui vous voit ou vous entend : elle reçoit l'un de vos dés d'Inspiration bardique. Une créature ne peut avoir qu'un seul de ces dés à la fois.",
        "Pendant l'heure qui suit, quand cette créature rate un Test d20, elle peut lancer le dé et ajouter le résultat au d20, ce qui peut transformer l'échec en réussite. Le dé est dépensé dès qu'il est lancé.",
        "Nombre d'utilisations. Vous pouvez donner l'Inspiration bardique autant de fois que votre modificateur de Charisme (une fois au minimum). Vous récupérez toutes les utilisations en terminant un Repos long.",
        "À plus haut niveau. Votre dé d'Inspiration bardique change à certains niveaux de Barde (colonne Dé bardique) : d8 au niveau 5, d10 au niveau 10 et d12 au niveau 15.",
      ].join('\n'),
      // MdJ 2024 p. 60 : colonne Dé bardique
      effects: [scale('Dé bardique', [[1, 'd6'], [5, 'd8'], [10, 'd10'], [15, 'd12']])],
    },
    {
      level: 1,
      name: 'Sorts',
      page: 59,
      description: [
        "Vous avez appris à lancer des sorts par votre expression artistique (règles d'incantation au chapitre 7), pris dans la liste Sorts de Barde.",
        "Sorts mineurs. Vous connaissez deux sorts mineurs de Barde de votre choix (lumières dansantes et moquerie cruelle sont recommandés). À chaque niveau de Barde, vous pouvez en remplacer un par un autre sort mineur de Barde. Vous en apprenez un de plus aux niveaux 4 et 10 (colonne Sorts mineurs).",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
        "Sorts préparés du 1er niveau et plus. Au départ, quatre sorts du 1er niveau de Barde (charme-personne, couleurs dansantes, mot de guérison et murmures dissonants sont recommandés). Le nombre suit la colonne Sorts préparés : à chaque augmentation, ajoutez des sorts de Barde d'un niveau pour lequel vous avez des emplacements. Un Barde de niveau 3, par exemple, a six sorts du 1er ou du 2e niveau, répartis à son gré.",
        "Les sorts toujours préparés que donne une autre aptitude de Barde ne comptent pas dans ce nombre, mais sont des sorts de Barde pour vous.",
        "Modification des sorts préparés. À chaque niveau de Barde, vous pouvez remplacer un sort de votre liste par un autre sort de Barde pour lequel vous avez au moins un emplacement.",
        "Caractéristique d'incantation. Charisme.",
        "Focaliseur d'incantation. Un instrument de musique.",
      ].join('\n'),
    },
    {
      level: 2,
      name: 'Expertise',
      page: 60,
      description:
        "Vous recevez l'Expertise (glossaire de règles) dans deux de vos maîtrises de compétence, au choix. Persuasion et Représentation sont recommandées si vous les maîtrisez.\nAu niveau 9 de Barde, vous recevez l'Expertise dans deux autres de vos maîtrises de compétence, au choix.",
      effects: [expertiseChoice(2), expertiseChoice(9)],
    },
    {
      level: 2,
      name: 'Touche-à-tout',
      page: 60,
      description:
        "Vous pouvez ajouter la moitié de votre bonus de maîtrise (arrondie à l'inférieur) à tout test de caractéristique fait avec une compétence que vous ne maîtrisez pas, si votre bonus de maîtrise ne s'y applique pas déjà.\nExemple : pour un test de Force (Athlétisme) sans la maîtrise d'Athlétisme, vous ajoutez la moitié de votre bonus de maîtrise.",
    },
    {
      level: 3,
      name: 'Sous-classe de Barde',
      page: 60,
      description:
        "Vous choisissez une sous-classe de Barde : Collège de la Danse, Collège du Savoir, Collège de la Séduction ou Collège de la Vaillance. Elle vous donne des aptitudes à certains niveaux de Barde, jusqu'à votre niveau actuel.",
    },
    ...ASI('de Barde', [4, 8, 12, 16], 61),
    {
      level: 5,
      name: "Source d'inspiration",
      page: 61,
      description:
        "Vous récupérez désormais toutes vos utilisations d'Inspiration bardique en terminant un Repos court ou long.\nDe plus, vous pouvez dépenser un emplacement de sort (sans action) pour récupérer une utilisation d'Inspiration bardique.",
    },
    {
      level: 7,
      name: 'Contre-charme',
      page: 61,
      description:
        "Vous pouvez utiliser des notes de musique ou des mots de pouvoir pour contrer les effets sur l'esprit. Si vous, ou une créature à 9 m ou moins, ratez un jet de sauvegarde contre un effet qui impose l'état Charmé ou Effrayé, vous pouvez jouer votre Réaction pour faire rejouer ce jet, avec l'Avantage.",
    },
    {
      level: 10,
      name: 'Secrets magiques',
      page: 61,
      description:
        "Vous avez appris les secrets de plusieurs traditions magiques. À chaque niveau de Barde (celui-ci compris) où le nombre de la colonne Sorts préparés augmente, vous pouvez prendre chacun de vos nouveaux sorts préparés dans la liste du Barde, du Clerc, du Druide ou du Magicien : ils sont des sorts de Barde pour vous (listes dans la section de chaque classe). De plus, chaque fois que vous remplacez un sort préparé de cette classe, vous pouvez le remplacer par un sort de l'une de ces listes.",
    },
    {
      level: 18,
      name: 'Inspiration supérieure',
      page: 61,
      description: "Quand vous jouez l'Initiative, vous récupérez des utilisations d'Inspiration bardique si vous en avez une ou moins, jusqu'à en avoir deux.",
    },
    EPIC(61, 'Faveur de mémoire magique'),
    {
      level: 20,
      name: 'Verbe de la création',
      page: 61,
      description:
        "Vous maîtrisez deux paroles du Verbe de la création : celles de la vie et de la mort. Les sorts mot de pouvoir guérisseur et mot de pouvoir mortel sont toujours préparés pour vous. Quand vous lancez l'un d'eux, vous pouvez cibler une seconde créature à 3 m ou moins de la première.",
      effects: ['Mot de pouvoir guérisseur', 'Mot de pouvoir mortel'].map(
        (spell): TraitEffect => ({ type: 'sort', spell, alwaysPrepared: true, freeCast: null, abilityChoice: null, ability: null }),
      ),
    },
  ],
  options: [],
};

/** Aptitudes par classe (clé de CLASSES). */
export const CLASS_FEATURES: Record<string, ClassFeatureSet> = {
  'class:barbare': BARBARE,
  'class:barde': BARDE,
  'class:occultiste': OCCULTISTE,
};
