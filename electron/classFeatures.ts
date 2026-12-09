// Aptitudes de classe (Manuel des joueurs 2024, chapitre 3), par niveau de classe, et les options qu'elles font
// choisir (Manifestations occultes…). Textes reformulés d'après le livre, page citée à chaque entrée.
// Ajoutées classe par classe (lot 3) ; une classe absente d'ici n'a encore que ses traits de base.

import type { Ability, TraitEffect } from '../src/shared/types.js';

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
  effects?: TraitEffect[]; // ce que l'option apporte une fois choisie (Protecteur : armes de guerre, armures lourdes)
}

export interface ClassFeatureSet {
  version: number; // augmente quand les aptitudes de la classe changent ici
  features: FeatureSeed[];
  options: OptionSeed[];
  // Sous-classes (lot 4), par nom exact du catalogue : présentation et aptitudes par niveau de classe
  subclasses?: Record<string, { description: string; features: FeatureSeed[] }>;
}

/** Table « Sorts du … » d'une sous-classe : sorts toujours préparés à partir du niveau de classe indiqué. */
const subclassSpells = (table: [number, string[]][], onlyIf?: { key: string; value: string }): TraitEffect[] =>
  table.flatMap(([minLevel, spells]) =>
    spells.map((spell): TraitEffect => ({ type: 'sort', spell, alwaysPrepared: true, freeCast: null, abilityChoice: null, ability: null, minLevel, ...(onlyIf ? { onlyIf } : {}) })),
  );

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
  version: 5,
  subclasses: {
    // MdJ 2024 p. 141-142
    'Protecteur Archifée': {
      description:
        "Négociez avec une Fée capricieuse. Ce pacte vous permet de puiser dans le pouvoir de la Féerie : vous avez conclu un accord avec une archifée, par exemple le Prince du Gel, la Reine de l'Air et des Ténèbres (souveraine de la cour du Crépuscule), Titania de la cour du Soleil, ou encore une guenaude ancienne. Ou bien vous avez fait appel à un large éventail de fées, en nouant tout un réseau de faveurs et de dettes. Quel qu'il soit, votre protecteur est aussi imprévisible que capricieux.",
      features: [
        {
          level: 3,
          name: 'Foulée des fées',
          page: 141,
          description: [
            "Votre protecteur vous permet de passer d'un plan à l'autre. Vous pouvez lancer foulée brumeuse sans dépenser d'emplacement de sort, autant de fois que votre modificateur de Charisme (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
            "Chaque fois que vous lancez ce sort, vous pouvez aussi choisir un des effets suivants.",
            "Foulée provocatrice. Les créatures à 1,50 m ou moins de l'espace que vous venez de quitter doivent réussir un jet de sauvegarde de Sagesse contre votre DD de sauvegarde des sorts, sinon elles ont le Désavantage à leurs jets d'attaque contre toute créature autre que vous jusqu'au début de votre tour suivant.",
            "Foulée revigorante. Juste après votre téléportation, vous-même ou une créature que vous voyez à 3 m ou moins recevez 1d10 points de vie temporaires.",
          ].join('\n'),
        },
        {
          level: 3,
          name: "Sorts de l'Archifée",
          page: 141,
          description: [
            "La magie de votre protecteur vous donne des sorts toujours disponibles : quand vous atteignez un niveau d'Occultiste de la table Sorts de l'Archifée, les sorts indiqués sont toujours préparés pour vous.",
            'Niveau 3. apaisement des émotions, force fantasmagorique, foulée brumeuse, lueurs féeriques, sommeil',
            'Niveau 5. clignotement, croissance végétale',
            'Niveau 7. domination de bête, invisibilité suprême',
            'Niveau 9. apparence trompeuse, domination de personne',
          ].join('\n'),
          // MdJ 2024 p. 142 (table Sorts de l'Archifée)
          effects: subclassSpells([
            [3, ['Apaisement des émotions', 'Force fantasmagorique', 'Foulée brumeuse', 'Lueurs féeriques', 'Sommeil']],
            [5, ['Clignotement', 'Croissance végétale']],
            [7, ['Domination de bête', 'Invisibilité suprême']],
            [9, ['Apparence trompeuse', 'Domination de personne']],
          ]),
        },
        {
          level: 6,
          name: 'Échappatoire brumeuse',
          page: 142,
          description: [
            "Vous pouvez lancer foulée brumeuse avec votre Réaction quand vous subissez des dégâts.",
            "Ces effets s'ajoutent aussi à vos options de Foulée des fées.",
            "Foulée de disparition. Vous avez l'état Invisible jusqu'au début de votre tour suivant, ou jusqu'à ce que vous fassiez un jet d'attaque, infligiez des dégâts ou lanciez un sort.",
            "Foulée effroyable. Les créatures à 1,50 m ou moins de l'espace que vous venez de quitter ou de celui où vous apparaissez (au choix) doivent réussir un jet de sauvegarde de Sagesse contre votre DD de sauvegarde des sorts, sinon elles subissent 2d10 dégâts psychiques.",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Charmantes défenses',
          page: 142,
          description: [
            "Votre protecteur vous apprend à protéger votre corps et votre esprit. Vous êtes immunisé contre l'état Charmé.",
            "De plus, juste après qu'une créature que vous voyez vous touche avec un jet d'attaque, vous pouvez utiliser votre Réaction pour réduire de moitié les dégâts que vous subissez (arrondi à l'inférieur) et forcer l'assaillant à faire un jet de sauvegarde de Sagesse contre votre DD de sauvegarde des sorts. En cas d'échec, il subit autant de dégâts psychiques que les dégâts qu'il vous a infligés.",
            "Il faut ensuite terminer un Repos long, ou dépenser un emplacement de Magie de pacte (sans action), pour réutiliser cette Réaction.",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Magie envoûtante',
          page: 142,
          description:
            "Votre protecteur vous permet de mêler votre magie et la téléportation. Juste après avoir lancé un sort d'Enchantement ou d'Illusion avec votre action et un emplacement de sort, vous pouvez lancer foulée brumeuse dans le cadre de la même action, sans dépenser d'emplacement.",
        },
      ],
    },
    // MdJ 2024 p. 142-143
    'Protecteur Céleste': {
      description:
        "Faites appel à la puissance des cieux. Ce pacte vous permet de puiser dans les Plans Supérieurs, royaumes de la félicité éternelle : vous avez conclu un accord avec un empyréen, un couatl, un sphinx, une licorne ou une autre entité céleste. Ou bien vous faites appel à de nombreux êtres de ce type, tout en poursuivant des objectifs en phase avec les leurs. Ce pacte vous fait goûter un peu de la lumière sacrée qui illumine le multivers.",
      features: [
        {
          level: 3,
          name: 'Lumière guérisseuse',
          page: 143,
          description: [
            "Vous pouvez canaliser l'énergie céleste pour soigner les blessures. Vous avez une réserve de d6 pour cette guérison, dont le total est égal à 1 + votre niveau d'Occultiste.",
            "Par une action Bonus, vous pouvez soigner vous-même ou une créature que vous voyez à 18 m ou moins en dépensant des dés de la réserve. Vous pouvez en dépenser au plus autant que votre modificateur de Charisme (un dé au minimum) en une fois. Lancez les dés dépensés : la cible récupère autant de points de vie que le total. Votre réserve se reconstitue entièrement quand vous terminez un Repos long.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts du Céleste',
          page: 143,
          description: [
            "La magie de votre protecteur vous donne des sorts toujours disponibles : quand vous atteignez un niveau d'Occultiste de la table Sorts du Céleste, les sorts indiqués sont toujours préparés pour vous.",
            'Niveau 3. aide, flamme sacrée, lumière, rayon traçant, restauration partielle, soins',
            'Niveau 5. lumière du jour, retour à la vie',
            'Niveau 7. gardien de la foi, mur de feu',
            'Niveau 9. convocation de céleste, restauration suprême',
          ].join('\n'),
          // MdJ 2024 p. 143 (table Sorts du Céleste)
          effects: subclassSpells([
            [3, ['Aide', 'Flamme sacrée', 'Lumière', 'Rayon traçant', 'Restauration partielle', 'Soins']],
            [5, ['Lumière du jour', 'Retour à la vie']],
            [7, ['Gardien de la foi', 'Mur de feu']],
            [9, ['Convocation de céleste', 'Restauration suprême']],
          ]),
        },
        {
          level: 6,
          name: 'Âme radiante',
          page: 143,
          description:
            "Votre lien avec votre protecteur fait de vous un vecteur d'énergie radiante. Vous avez la Résistance aux dégâts radiants. Une fois par tour, quand un sort que vous lancez inflige des dégâts radiants ou de feu, vous pouvez ajouter votre modificateur de Charisme aux dégâts de ce sort contre une de ses cibles.",
        },
        {
          level: 10,
          name: 'Résilience céleste',
          page: 143,
          description:
            "Vous recevez des points de vie temporaires chaque fois que vous utilisez Rouerie magique ou que vous terminez un Repos court ou long : votre niveau d'Occultiste + votre modificateur de Charisme. De plus, choisissez jusqu'à cinq créatures que vous voyez quand vous les recevez : chacune reçoit des points de vie temporaires égaux à la moitié de votre niveau d'Occultiste + votre modificateur de Charisme.",
        },
        {
          level: 14,
          name: 'Vengeance aveuglante',
          page: 143,
          description: [
            "Quand vous-même ou un allié à 18 m ou moins êtes sur le point de faire un jet de sauvegarde contre la mort, vous pouvez libérer de l'énergie radiante pour sauver cette créature. Elle récupère la moitié de son maximum de points de vie et peut mettre fin à l'état À terre sur elle-même. Chaque créature de votre choix à 9 m ou moins d'elle subit 2d8 + votre modificateur de Charisme dégâts radiants et a l'état Aveuglé jusqu'à la fin du tour en cours.",
            "Il faut ensuite terminer un Repos long pour réutiliser cette aptitude.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 143-144
    'Protecteur Fiélon': {
      description:
        "Concluez un accord avec les Plans Inférieurs. Ce pacte vous permet de puiser dans les Plans Inférieurs, les royaumes de la perdition : un marché conclu avec un seigneur démon comme Démogorgon ou Orcus, un archidiable comme Asmodée, ou encore un diantrefosse, un balor, un yugoloth ou une guenaude nocturne particulièrement puissante. Les visées de ce protecteur sont maléfiques : corruption ou destruction de toute chose, vous compris, et votre destin personnel peut s'opposer à ces objectifs.",
      features: [
        {
          level: 3,
          name: 'Bénédiction du ténébreux',
          page: 143,
          description:
            "Quand vous réduisez un adversaire à 0 point de vie, vous recevez autant de points de vie temporaires que votre modificateur de Charisme + votre niveau d'Occultiste (1 au minimum). Vous en profitez aussi quand quelqu'un d'autre réduit à 0 point de vie un adversaire à 3 m ou moins de vous.",
        },
        {
          level: 3,
          name: 'Sorts du Fiélon',
          page: 143,
          description: [
            "La magie de votre protecteur vous donne des sorts toujours disponibles : quand vous atteignez un niveau d'Occultiste de la table Sorts du Fiélon, les sorts indiqués sont toujours préparés pour vous.",
            'Niveau 3. injonction, mains brûlantes, rayon ardent, suggestion',
            'Niveau 5. boule de feu, nuage nauséabond',
            'Niveau 7. bouclier de feu, mur de feu',
            "Niveau 9. fléau d'insectes, quête",
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Injonction', 'Mains brûlantes', 'Rayon ardent', 'Suggestion']],
            [5, ['Boule de feu', 'Nuage nauséabond']],
            [7, ['Bouclier de feu', 'Mur de feu']],
            [9, ["Fléau d'insectes", 'Quête']],
          ]),
        },
        {
          level: 6,
          name: 'Chance du ténébreux',
          page: 143,
          description:
            "Vous pouvez demander à votre protecteur de modifier le destin en votre faveur. Quand vous faites un test de caractéristique ou un jet de sauvegarde, vous pouvez ajouter 1d10 au jet. Vous pouvez le décider après avoir vu le jet, mais avant que ses effets ne s'appliquent.\nVous pouvez utiliser cette aptitude autant de fois que votre modificateur de Charisme (une fois au minimum), mais pas plus d'une fois par jet. Vous récupérez les utilisations en terminant un Repos long.",
        },
        {
          level: 10,
          name: 'Résistance fiélonne',
          page: 144,
          description:
            "Choisissez un type de dégâts autre que force chaque fois que vous terminez un Repos court ou long. Vous avez la Résistance à ce type de dégâts jusqu'à ce que vous en choisissiez un autre avec cette aptitude.",
          effects: [{ type: 'choix', key: 'resistance_fielonne', label: 'Résistance fiélonne : type de dégâts (sauf force)', kind: 'texte', options: [], count: 1, minLevel: 10 }],
        },
        {
          level: 14,
          name: 'Traversée des enfers',
          page: 144,
          description:
            "Une fois par tour, quand vous touchez une créature avec un jet d'attaque, vous pouvez tenter de la projeter instantanément dans les Plans Inférieurs. Elle doit réussir un jet de sauvegarde de Charisme contre votre DD de sauvegarde des sorts, sinon elle disparaît, précipitée dans un paysage de cauchemar. Si elle n'est pas un Fiélon, elle subit 8d10 dégâts psychiques. Elle a l'état Neutralisé jusqu'à la fin de votre tour suivant, puis revient dans l'espace qu'elle occupait ou dans l'espace inoccupé le plus proche.\nIl faut ensuite terminer un Repos long, ou dépenser un emplacement de Magie de pacte (sans action), pour réutiliser cette aptitude.",
        },
      ],
    },
    // MdJ 2024 p. 144-145
    'Protecteur Grand Ancien': {
      description:
        "Exploitez le savoir interdit d'entités ineffables. Avec cette sous-classe, vous êtes lié à un être indicible du Royaume Lointain ou à un dieu des temps anciens : une entité comme Tharizdun le dieu enchaîné, Zargon le Ressurgi, Hadar le Dévoreur sombre ou le Grand Cthulhu. Vous pouvez aussi invoquer plusieurs entités sans vous lier à l'une d'elles. Les motivations de ces êtres restent obscures, et le Grand Ancien peut se montrer parfaitement indifférent envers vous. Mais les secrets glanés vous permettent d'user d'une magie étrange.",
      features: [
        {
          level: 3,
          name: 'Esprit éveillé',
          page: 144,
          description: [
            "Vous pouvez créer un lien télépathique entre votre esprit et celui d'autrui. Par une action Bonus, choisissez une créature que vous voyez à 9 m ou moins. Vous et elle pouvez communiquer par télépathie tant que la distance entre vous ne dépasse pas votre modificateur de Charisme multiplié par 1,5, en kilomètres (1,5 km au minimum). Pour se comprendre, chacun doit s'exprimer mentalement dans une langue que l'autre comprend.",
            "Le lien dure un nombre de minutes égal à votre niveau d'Occultiste. Il prend fin plus tôt si vous utilisez cette aptitude pour créer un lien avec une autre créature.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts du Grand Ancien',
          page: 144,
          description: [
            "La magie de votre protecteur vous donne des sorts toujours disponibles : quand vous atteignez un niveau d'Occultiste de la table Sorts du Grand Ancien, les sorts indiqués sont toujours préparés pour vous.",
            'Niveau 3. détection des pensées, force fantasmagorique, fou rire de Tasha, murmures dissonants',
            'Niveau 5. clairvoyance, voracité de Hadar',
            "Niveau 7. confusion, convocation d'aberration",
            'Niveau 9. modification de mémoire, télékinésie',
          ].join('\n'),
          // MdJ 2024 p. 145 (table Sorts du Grand Ancien)
          effects: subclassSpells([
            [3, ['Détection des pensées', 'Force fantasmagorique', 'Fou rire de Tasha', 'Murmures dissonants']],
            [5, ['Clairvoyance', 'Voracité de Hadar']],
            [7, ['Confusion', "Convocation d'aberration"]],
            [9, ['Modification de mémoire', 'Télékinésie']],
          ]),
        },
        {
          level: 3,
          name: 'Sorts psychiques',
          page: 145,
          description:
            "Quand vous lancez un sort d'Occultiste qui inflige des dégâts, vous pouvez changer leur type en dégâts psychiques. Quand vous lancez un sort d'Occultiste d'Enchantement ou d'Illusion, vous pouvez aussi le lancer sans composante verbale ni somatique.",
        },
        {
          level: 6,
          name: 'Combattant clairvoyant',
          page: 145,
          description: [
            "Quand vous créez un lien télépathique avec une créature grâce à Esprit éveillé, vous pouvez la forcer à faire un jet de sauvegarde de Sagesse contre votre DD de sauvegarde des sorts. En cas d'échec, pendant toute la durée du lien, elle a le Désavantage à ses jets d'attaque contre vous et vous avez l'Avantage à vos jets d'attaque contre elle.",
            "Il faut ensuite terminer un Repos court ou long, ou dépenser un emplacement de Magie de pacte (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Bouclier mental',
          page: 145,
          description:
            "Vos pensées ne peuvent pas être lues par télépathie ni par aucun autre moyen, sauf si vous le permettez. Vous avez aussi la Résistance aux dégâts psychiques, et chaque fois qu'une créature vous inflige des dégâts psychiques, elle subit le même montant de dégâts que vous.",
        },
        {
          level: 10,
          name: 'Maléfice occulte',
          page: 145,
          description:
            "Votre protecteur venu d'ailleurs vous donne une puissante malédiction : maléfice est toujours préparé pour vous. Quand vous lancez maléfice et choisissez une caractéristique, la cible a aussi le Désavantage à ses jets de sauvegarde de cette caractéristique pendant toute la durée du sort.",
          effects: subclassSpells([[10, ['Maléfice']]]),
        },
        {
          level: 14,
          name: 'Asservissement',
          page: 145,
          description: [
            "Quand vous lancez convocation d'aberration, vous pouvez modifier le sort pour qu'il ne demande pas de Concentration. Sa durée devient alors 1 minute pour cette incantation, et l'Aberration convoquée reçoit des points de vie temporaires égaux à votre niveau d'Occultiste + votre modificateur de Charisme.",
            "De plus, la première fois à chaque tour que l'Aberration touche une créature affectée par votre maléfice, elle inflige à la cible des dégâts psychiques supplémentaires égaux au bonus de dégâts de ce sort.",
          ].join('\n'),
        },
      ],
    },
  },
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

// Sort d'une sous-classe sans emplacement : lancé uniquement comme rituel, Sagesse (Orateur animal, MdJ 2024 p. 56)
const ritualSpell = (spell: string, minLevel: number): TraitEffect => ({
  type: 'sort', spell, alwaysPrepared: true, freeCast: 'rituel', abilityChoice: null, ability: 'wis', minLevel,
});

const BARBARE: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 54
    "Voie de l'Arbre-Monde": {
      description:
        "Retracez les racines et les branches du multivers. Les Barbares de la Voie de l'Arbre-Monde entrent en relation avec l'arbre cosmique Yggdrasil par leur Rage. Cet arbre pousse parmi les Plans Extérieurs, qu'il relie les uns aux autres ainsi qu'au Plan Matériel. Ces Barbares puisent leur vitalité dans la magie de l'arbre et en tirent leur faculté de voyage dimensionnel.",
      features: [
        {
          level: 3,
          name: "Vitalité de l'arbre",
          page: 54,
          description: [
            "Votre Rage puise dans la force vitale de l'Arbre-Monde. Vous recevez les bénéfices suivants.",
            "Sève cosmique. Quand vous activez votre Rage, vous recevez autant de points de vie temporaires que votre niveau de Barbare.",
            "Force vivifiante. Au début de chacun de vos tours, tant que votre Rage est active, vous pouvez choisir une autre créature à 3 m ou moins pour lui donner des points de vie temporaires : lancez autant de d6 que votre bonus de Rage aux dégâts et additionnez-les. S'il lui reste de ces points de vie temporaires à la fin de votre Rage, ils disparaissent.",
          ].join('\n'),
        },
        {
          level: 6,
          name: "Branches de l'arbre",
          page: 54,
          description:
            "Chaque fois qu'une créature que vous voyez commence son tour à 9 m ou moins de vous alors que votre Rage est active, vous pouvez utiliser votre Réaction pour convoquer autour d'elle des branches spectrales de l'Arbre-Monde. Elle doit réussir un jet de sauvegarde de Force (DD 8 + votre modificateur de Force + votre bonus de maîtrise), sinon elle est téléportée dans un espace inoccupé que vous voyez à 1,50 m ou moins de vous, ou dans l'espace inoccupé le plus proche que vous voyez. Une fois la cible téléportée, vous pouvez réduire sa Vitesse à 0 jusqu'à la fin du tour en cours.",
        },
        {
          level: 10,
          name: 'Rossée de racines',
          page: 54,
          description:
            "À votre tour, votre allonge augmente de 3 m quand vous utilisez une arme de corps à corps ayant la propriété lourde ou polyvalente : des vrilles de l'Arbre-Monde émanent de vous. Quand vous touchez avec une telle arme à votre tour, vous pouvez activer la botte Poussée ou Renversement, en plus d'une éventuelle autre botte déjà utilisée avec cette arme.",
        },
        {
          level: 14,
          name: "Voyage au gré de l'arbre",
          page: 54,
          description: [
            "Quand vous activez votre Rage, puis par une action Bonus tant que votre Rage est active, vous pouvez vous téléporter dans un espace inoccupé que vous voyez à 18 m ou moins.",
            "De plus, une fois par Rage, vous pouvez porter la portée de cette téléportation à 45 m. Vous pouvez alors emmener jusqu'à six créatures consentantes à 3 m ou moins de vous. Chacune se téléporte dans un espace inoccupé de votre choix à 3 m ou moins de votre espace de destination.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 55
    'Voie du Berserker': {
      description:
        "Convertissez la Rage en déchaînement de violence. Les Barbares de la Voie du Berserker transforment l'essentiel de leur Rage en violence. C'est la voie de la fureur débridée : on se laisse dominer et porter par la Rage pour s'abandonner au chaos des batailles.",
      features: [
        {
          level: 3,
          name: 'Frénésie',
          page: 55,
          description:
            "Si vous utilisez Témérité alors que votre Rage est active, vous infligez des dégâts supplémentaires à la première cible que vous touchez à votre tour avec une attaque basée sur la Force : lancez autant de d6 que votre bonus de Rage aux dégâts et additionnez-les. Ces dégâts sont du même type que ceux de l'arme ou de l'attaque à mains nues utilisée.",
        },
        {
          level: 6,
          name: 'Rage aveugle',
          page: 55,
          description:
            "Vous êtes immunisé contre les états Charmé et Effrayé tant que votre Rage est active. Si vous avez déjà l'état Charmé ou Effrayé quand vous entrez en Rage, cet état prend fin pour vous.",
        },
        {
          level: 10,
          name: 'Représailles',
          page: 55,
          description:
            "Quand une créature à 1,50 m ou moins vous inflige des dégâts, vous pouvez utiliser votre Réaction pour faire contre elle une attaque de corps à corps avec une arme ou à mains nues.",
        },
        {
          level: 14,
          name: 'Présence intimidante',
          page: 55,
          description: [
            "Par une action Bonus, vous pouvez semer la terreur grâce à votre présence et à votre puissance primale. Chaque créature de votre choix dans une Émanation de 9 m centrée sur vous fait un jet de sauvegarde de Sagesse (DD 8 + votre modificateur de Force + votre bonus de maîtrise). En cas d'échec, elle a l'état Effrayé pendant 1 minute. À la fin de chacun de ses tours, une créature Effrayée refait le jet de sauvegarde et met fin à l'effet sur elle-même en cas de réussite.",
            "Il faut ensuite terminer un Repos long, ou dépenser une utilisation de Rage (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 56
    'Voie du Cœur sauvage': {
      description:
        "Foulez le monde en communion avec le règne animal. Les Barbares de la Voie du Cœur sauvage voient les animaux comme leur famille. Ils apprennent des moyens magiques de communiquer avec la faune, et leur Rage aiguise leur affinité avec les bêtes en leur insufflant une puissance surnaturelle.",
      features: [
        {
          level: 3,
          name: 'Orateur animal',
          page: 56,
          description:
            "Vous pouvez lancer les sorts communication avec les animaux et perception bestiale, mais uniquement comme rituels. Votre caractéristique d'incantation pour ces sorts est la Sagesse.",
          // Interprétation (pas dans le livre) : marqués « toujours préparés » pour apparaître sur la fiche
          effects: [ritualSpell('Communication avec les animaux', 3), ritualSpell('Perception bestiale', 3)],
        },
        {
          level: 3,
          name: 'Rage du prédateur',
          page: 56,
          description: [
            "Votre Rage puise dans les énergies primales des bêtes. Chaque fois que vous activez votre Rage, vous recevez au choix l'une des options suivantes.",
            "Aigle. Quand vous activez votre Rage, vous pouvez faire les actions Désengagement et Pointe dans le cadre de cette action Bonus. Tant que votre Rage est active, vous pouvez faire chacune de ces actions par une action Bonus.",
            "Loup. Tant que votre Rage est active, vos alliés ont l'Avantage à leurs jets d'attaque contre vos ennemis à 1,50 m ou moins de vous.",
            "Ours. Tant que votre Rage est active, vous avez la Résistance à tous les types de dégâts sauf force, nécrotiques, psychiques et radiants.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Aspect de faune',
          page: 56,
          description: [
            "Vous recevez au choix l'une des options suivantes. Chaque fois que vous terminez un Repos long, vous pouvez changer d'option.",
            "Chouette. Vous avez la Vision dans le noir sur 18 m. Si vous l'avez déjà, sa portée augmente de 18 m.",
            "Panthère. Vous avez une Vitesse d'escalade égale à votre Vitesse.",
            "Saumon. Vous avez une Vitesse de nage égale à votre Vitesse.",
          ].join('\n'),
          effects: [{ type: 'choix', key: 'aspect_faune', label: 'Aspect de faune (change après un Repos long)', kind: 'texte', options: ['Chouette', 'Panthère', 'Saumon'], count: 1, minLevel: 6 }],
        },
        {
          level: 10,
          name: 'Orateur de la nature',
          page: 56,
          description:
            "Vous pouvez lancer le sort communion avec la nature, mais uniquement comme rituel. Votre caractéristique d'incantation pour ce sort est la Sagesse.",
          effects: [ritualSpell('Communion avec la nature', 10)],
        },
        {
          level: 14,
          name: 'Puissance de la faune',
          page: 56,
          description: [
            "Chaque fois que vous activez votre Rage, vous recevez au choix l'une des options suivantes.",
            "Coup de bélier. Tant que votre Rage est active, vous pouvez donner l'état À terre à toute créature de taille G ou inférieure que vous touchez avec une attaque de corps à corps.",
            "Faucon. Tant que votre Rage est active, vous avez une Vitesse de vol égale à votre Vitesse, à condition de ne pas porter d'armure.",
            "Lion. Tant que votre Rage est active, tous vos ennemis à 1,50 m ou moins de vous ont le Désavantage à leurs jets d'attaque contre les cibles autres que vous ou qu'un autre Barbare qui utilise actuellement cette option.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 57
    'Voie du Zélateur': {
      description:
        "Entrez en Rage dans l'extase fusionnelle avec une divinité. Les Barbares de la Voie du Zélateur jouissent des faveurs d'un dieu ou d'un panthéon. Ils vivent leur Rage comme une expérience extatique d'union divine qui leur insuffle une grande puissance. Ils sont souvent les alliés des prêtres et autres fidèles de leur culte.",
      features: [
        {
          level: 3,
          name: 'Fureur divine',
          page: 57,
          description:
            "Vous pouvez charger vos coups de puissance divine. À chacun de vos tours, tant que votre Rage est active, la première créature que vous touchez avec une arme ou à mains nues subit des dégâts supplémentaires : 1d6 + la moitié de votre niveau de Barbare (arrondie à l'inférieur). Ils sont nécrotiques ou radiants, au choix chaque fois que vous les infligez.",
        },
        {
          level: 3,
          name: 'Soldat des dieux',
          page: 57,
          description: [
            "Une entité divine veille à ce que vous puissiez continuer le combat. Vous avez une réserve de quatre d12 que vous pouvez dépenser pour vous soigner. Par une action Bonus, vous pouvez dépenser des dés de cette réserve et les lancer : vous récupérez autant de points de vie que le total.",
            "Votre réserve se reconstitue entièrement quand vous terminez un Repos long.",
            "Le nombre maximal de dés de votre réserve augmente de un aux niveaux de Barbare 6 (5 dés), 12 (6 dés) et 17 (7 dés).",
          ].join('\n'),
          effects: [scale('Soldat des dieux (d12)', [[3, '4'], [6, '5'], [12, '6'], [17, '7']])],
        },
        {
          level: 6,
          name: 'Détermination fanatique',
          page: 57,
          description:
            "Une fois par Rage active, si vous ratez un jet de sauvegarde, vous pouvez le relancer avec un bonus égal à votre bonus de Rage aux dégâts, et vous devez garder le nouveau jet.",
        },
        {
          level: 10,
          name: 'Présence zélée',
          page: 57,
          description: [
            "Par une action Bonus, vous poussez un cri de guerre chargé d'énergie divine. Jusqu'à dix créatures de votre choix à 18 m ou moins ont l'Avantage à leurs jets d'attaque et de sauvegarde jusqu'au début de votre tour suivant.",
            "Il faut ensuite terminer un Repos long, ou dépenser une utilisation de Rage (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Rage des dieux',
          page: 57,
          description: [
            "Quand vous activez votre Rage, vous pouvez prendre la forme d'un combattant divin. Cette forme dure 1 minute, mais prend fin plus tôt si vous tombez à 0 point de vie. Il faut ensuite terminer un Repos long pour réutiliser cette aptitude.",
            "Tant que vous avez cette forme, vous recevez les bénéfices suivants.",
            "Résistance. Vous avez la Résistance aux dégâts nécrotiques, psychiques et radiants.",
            "Revitalisation. Quand une créature à 9 m ou moins tombe à 0 point de vie, vous pouvez utiliser votre Réaction pour dépenser une utilisation de Rage : elle se retrouve à la place avec un nombre de points de vie égal à votre niveau de Barbare.",
            "Vol. Vous avez une Vitesse de vol égale à votre Vitesse, et vous pouvez faire du vol stationnaire.",
          ].join('\n'),
        },
      ],
    },
  },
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
  version: 2,
  subclasses: {
    // MdJ 2024 p. 64-65
    'Collège de la Danse': {
      description:
        "Bougez en harmonie avec le cosmos. Les Bardes du Collège de la Danse savent que le Verbe de la création ne se traduit pas seulement par la parole ou les chansons : ses mots, murmurés par les mouvements des corps célestes, glissent aussi au gré des mouvements fluides des créatures plus modestes. Ces Bardes cherchent à vivre en harmonie avec le cosmos tourbillonnant, source d'agilité, de vitesse et de grâce.",
      features: [
        {
          level: 3,
          name: 'Pirouettes éblouissantes',
          page: 64,
          description: [
            "Tant que vous ne portez ni armure ni bouclier, vous recevez les bénéfices suivants.",
            "Étoile du ballet. Vous avez l'Avantage aux tests de Charisme (Représentation) qui font intervenir la danse.",
            "Défense sans armure. Votre classe d'armure de base est égale à 10 + vos modificateurs de Dextérité et de Charisme.",
            "Frappes agiles. Quand vous dépensez une utilisation d'Inspiration bardique dans le cadre d'une action, d'une action Bonus ou d'une Réaction, vous pouvez faire une attaque à mains nues dans le cadre de cette même action.",
            "Dégâts bardiques. Vous pouvez utiliser la Dextérité au lieu de la Force pour les jets d'attaque de vos attaques à mains nues. Quand vous infligez des dégâts avec une attaque à mains nues, vous pouvez infliger des dégâts contondants égaux à un jet de votre dé d'Inspiration bardique + votre modificateur de Dextérité, au lieu des dégâts normaux de cette attaque. Ce jet ne dépense pas de dé d'Inspiration bardique.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Déplacement exaltant',
          page: 64,
          description: [
            "Quand un ennemi que vous voyez termine son tour à 1,50 m ou moins de vous, vous pouvez utiliser votre Réaction pour dépenser une utilisation d'Inspiration bardique et vous déplacer d'au plus la moitié de votre Vitesse. Ensuite, un allié de votre choix à 9 m ou moins de vous peut aussi se déplacer d'au plus la moitié de sa Vitesse en utilisant sa Réaction.",
            "Les déplacements donnés par cette aptitude ne provoquent pas d'attaques d'opportunité.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Pirouettes coordonnées',
          page: 64,
          description:
            "Quand vous jouez l'Initiative et que vous n'avez pas l'état Neutralisé, vous pouvez dépenser une utilisation d'Inspiration bardique. Lancez alors votre dé d'Inspiration bardique : vous et chaque allié qui vous voit ou vous entend à 9 m ou moins recevez un bonus à l'Initiative égal au résultat.",
        },
        {
          level: 14,
          name: 'Esquive cavalière',
          page: 65,
          description: [
            "Quand vous êtes soumis à un effet qui vous permet de faire un jet de sauvegarde de Dextérité pour ne subir que la moitié des dégâts, vous ne subissez aucun dégât si vous réussissez, et seulement la moitié si vous échouez. Vous pouvez partager ce bénéfice avec toute créature à 1,50 m ou moins de vous qui fait le même jet de sauvegarde de Dextérité.",
            "Vous ne pouvez pas utiliser cette aptitude si vous avez l'état Neutralisé.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 65
    'Collège du Savoir': {
      description:
        "Sondez les profondeurs du savoir magique. Les Bardes du Collège du Savoir rassemblent leurs sorts et leurs secrets à des sources aussi diverses que les tomes savants, les rites mystiques et les contes paysans. Les membres du collège se réunissent dans des bibliothèques et des universités pour échanger leurs trésors de connaissance. Ils se retrouvent aussi lors de festivals ou de réunions de gens de pouvoir, où ils peuvent dénoncer la corruption, démêler les mensonges et railler les figures d'autorité imbues d'elles-mêmes.",
      features: [
        {
          level: 3,
          name: 'Maîtrises supplémentaires',
          page: 65,
          description: 'Vous recevez la maîtrise de trois compétences de votre choix.',
          effects: [{ type: 'choix', key: 'savoir_competences', label: 'Maîtrises supplémentaires : 3 compétences', kind: 'competence', options: [], count: 3, grants: 'maitrise', minLevel: 3 }],
        },
        {
          level: 3,
          name: 'Mots cinglants',
          page: 65,
          description:
            "Vous apprenez à distraire, troubler et décourager autrui par votre sens surnaturel de la repartie. Quand une créature que vous voyez à 18 m ou moins fait un jet de dégâts, ou réussit un test de caractéristique ou un jet d'attaque, vous pouvez utiliser votre Réaction pour dépenser une utilisation d'Inspiration bardique : lancez votre dé d'Inspiration bardique et soustrayez le résultat du jet de la créature. Cela réduit les dégâts, ou peut transformer la réussite en échec.",
        },
        {
          level: 6,
          name: 'Découvertes magiques',
          page: 65,
          description: [
            "Vous apprenez deux sorts de votre choix. Chacun peut venir de la liste du Clerc, du Druide ou du Magicien (listes dans la section de chaque classe). Chaque sort choisi doit être un sort mineur ou un sort d'un niveau pour lequel vous avez au moins un emplacement, d'après la table Aptitudes du Barde.",
            "Ces sorts sont toujours préparés pour vous. Chaque fois que vous gagnez un niveau de Barde, vous pouvez remplacer l'un d'eux par un autre sort qui remplit ces conditions.",
          ].join('\n'),
          // Interprétation (pas dans le livre) : le niveau maximal du sort (emplacement disponible) n'est pas vérifié par l'appli
          effects: [{
            type: 'choix', key: 'decouvertes_magiques', label: 'Découvertes magiques : 2 sorts (Clerc, Druide ou Magicien)', kind: 'sort', options: [], count: 2,
            grants: 'sort', spellList: 'Clerc, Druide, Magicien', spellFreeCast: 'aucun', minLevel: 6,
          }],
        },
        {
          level: 14,
          name: 'Compétence hors pair',
          page: 65,
          description:
            "Quand vous faites un test de caractéristique ou un jet d'attaque et que vous le ratez, vous pouvez dépenser une utilisation d'Inspiration bardique : lancez le dé d'Inspiration bardique et ajoutez le résultat au Test d20, ce qui peut transformer l'échec en réussite. Si c'est quand même un échec, l'Inspiration bardique n'est pas dépensée.",
        },
      ],
    },
    // MdJ 2024 p. 66-67
    'Collège de la Séduction': {
      description:
        "Tissez l'envoûtante magie des Fées. Le Collège de la Séduction trouve son origine dans la magie envoûtante de Féerie. Les Bardes qui étudient cet art ajoutent à leurs mélodies et à leurs contes des touches de splendeur et d'effroi ; les plus grands d'entre eux peuvent se parer d'une majesté d'outre-monde. Leurs représentations éveillent la nostalgie de l'innocence perdue, évoquent des souvenirs inconscients de terreurs refoulées et suscitent des émotions même chez les auditeurs les plus endurcis.",
      features: [
        {
          level: 3,
          name: 'Magie envoûtante',
          page: 66,
          description: [
            "Les sorts charme-personne et image miroir sont toujours préparés pour vous.",
            "De plus, juste après avoir lancé un sort d'Enchantement ou d'Illusion avec un emplacement de sort, vous pouvez forcer une créature que vous voyez à 18 m ou moins à faire un jet de sauvegarde de Sagesse contre votre DD de sauvegarde des sorts. En cas d'échec, elle a l'état Charmé ou Effrayé (au choix) pendant 1 minute. Elle refait le jet de sauvegarde à la fin de chacun de ses tours et met fin à l'effet sur elle-même en cas de réussite.",
            "Il faut ensuite terminer un Repos long pour réutiliser ce bénéfice. Vous pouvez aussi récupérer cette utilisation en dépensant une utilisation d'Inspiration bardique (sans action).",
          ].join('\n'),
          effects: subclassSpells([[3, ['Charme-personne', 'Image miroir']]]),
        },
        {
          level: 3,
          name: "Manteau d'inspiration",
          page: 66,
          description:
            "Vous pouvez imprégner vos chants ou vos danses de magie féerique pour revigorer autrui. Par une action Bonus, vous pouvez dépenser une utilisation d'Inspiration bardique et lancer le dé d'Inspiration bardique. Choisissez alors des créatures autres que vous à 18 m ou moins, au plus autant que votre modificateur de Charisme (une au minimum). Chacune reçoit autant de points de vie temporaires que le double du résultat du dé, puis peut utiliser sa Réaction pour se déplacer d'au plus sa Vitesse sans provoquer d'attaques d'opportunité.",
        },
        {
          level: 6,
          name: 'Manteau de majesté',
          page: 66,
          description: [
            "Le sort injonction est toujours préparé pour vous.",
            "Par une action Bonus, vous pouvez lancer injonction sans dépenser d'emplacement, et vous prenez un aspect d'outre-monde pendant 1 minute, ou jusqu'à ce que votre Concentration prenne fin. Pendant ce temps, vous pouvez lancer injonction par une action Bonus sans dépenser d'emplacement.",
            "Une créature Charmée par vous rate automatiquement son jet de sauvegarde contre une injonction lancée grâce à cette aptitude.",
            "Il faut ensuite terminer un Repos long pour réutiliser cette aptitude. Vous pouvez aussi en récupérer l'usage en dépensant un emplacement de sort du 3e niveau ou plus (sans action).",
          ].join('\n'),
          effects: subclassSpells([[6, ['Injonction']]]),
        },
        {
          level: 14,
          name: 'Majesté souveraine',
          page: 67,
          description: [
            "Par une action Bonus, vous pouvez prendre une présence magiquement majestueuse pendant 1 minute, ou jusqu'à ce que vous ayez l'état Neutralisé. Pendant cette durée, chaque fois qu'une créature vous touche avec un jet d'attaque pour la première fois lors d'un tour, l'assaillant doit réussir un jet de sauvegarde de Charisme contre votre DD de sauvegarde des sorts, sinon l'attaque rate : la créature recule devant votre majesté.",
            "Il faut ensuite terminer un Repos court ou long pour réutiliser cette aptitude.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 67
    'Collège de la Vaillance': {
      description:
        "Chantez les louanges des héros d'antan. Les Bardes du Collège de la Vaillance sont d'audacieux conteurs qui se donnent pour mission de perpétuer la mémoire des grands héros d'autrefois. Ils chantent les hauts faits des grands de ce monde dans des salles grandioses ou devant de petits groupes blottis autour du feu. Leurs voyages font d'eux des témoins directs des grands événements, pour que ceux-ci ne tombent pas dans l'oubli. Leurs chansons inspirent les générations suivantes à atteindre l'excellence des héros du passé.",
      features: [
        {
          level: 3,
          name: 'Formation martiale',
          page: 67,
          description: [
            "Vous recevez la maîtrise des armes de guerre, ainsi que la formation aux armures intermédiaires et le port des boucliers.",
            "De plus, vous pouvez utiliser une arme courante ou de guerre comme focaliseur d'incantation pour vos sorts de Barde (ou ceux qui comptent comme tels).",
          ].join('\n'),
          effects: [
            { type: 'maitrise', kind: 'arme', key: 'Armes de guerre' },
            { type: 'maitrise', kind: 'armure', key: 'Armures intermédiaires' },
            { type: 'maitrise', kind: 'armure', key: 'Boucliers' },
          ],
        },
        {
          level: 3,
          name: 'Inspiration martiale',
          page: 67,
          description: [
            "Votre sagacité peut changer le cours des batailles. Une créature qui a un de vos dés d'Inspiration bardique peut l'utiliser pour l'un des effets suivants.",
            "Attaque. Juste après avoir touché une cible avec un jet d'attaque, la créature peut lancer le dé d'Inspiration bardique et ajouter le résultat aux dégâts de l'attaque contre cette cible.",
            "Défense. Quand la créature est touchée par un jet d'attaque, elle peut utiliser sa Réaction pour lancer le dé d'Inspiration bardique et ajouter le résultat à sa CA, ce qui peut faire rater l'attaque.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Attaque supplémentaire',
          page: 67,
          description: [
            "Vous pouvez attaquer deux fois au lieu d'une quand vous faites l'action Attaque à votre tour.",
            "De plus, à la place de l'une de ces attaques, vous pouvez lancer l'un de vos sorts mineurs dont le temps d'incantation est d'une action.",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Magie de guerre',
          page: 67,
          description: "Après avoir lancé un sort dont le temps d'incantation est d'une action, vous pouvez faire une attaque avec une arme par une action Bonus.",
        },
      ],
    },
  },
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

// ------------------------------------------------------------------ Clerc (MdJ 2024 p. 69-71)

const optionChoice = (key: string, label: string, group: string, level: number): TraitEffect => ({
  type: 'choix', key, label, kind: 'option', optionGroup: group, options: [], count: 1, minLevel: level,
});

const domainSpellsText = (domain: string) =>
  `Votre lien avec le domaine divin veille à ce que certains de vos sorts soient toujours préparés : quand vous atteignez un niveau de Clerc de la table Sorts du Domaine de ${domain}, les sorts indiqués sont toujours préparés pour vous.`;

const CLERC: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 73-74
    'Domaine de la Guerre': {
      description:
        "Inspirez la bravoure et châtiez l'ennemi. La guerre prend bien des formes : elle peut faire des héros de gens ordinaires, ou se montrer désespérée et horrible, la cruauté et la lâcheté y éclipsant l'excellence et la bravoure. Les Clercs du Domaine de la Guerre excellent au combat : ils poussent autrui à mener le noble combat ou font de la violence une prière. Les dieux de ce domaine veillent sur les combattants et récompensent leurs prouesses : dieux de l'honneur et de la chevalerie, mais aussi de la destruction et du pillage, ou dieux plus neutres qui soutiennent la guerre sous toutes ses formes.",
      features: [
        {
          level: 3,
          name: 'Frappe guidée',
          page: 73,
          description:
            "Quand vous-même ou une créature à 9 m ou moins de vous ratez un jet d'attaque, vous pouvez dépenser une utilisation de Conduit divin pour donner un bonus de +10 à ce jet, ce qui peut le faire toucher. Utiliser cette aptitude au profit d'une autre créature demande votre Réaction.",
        },
        {
          level: 3,
          name: 'Prêtre de guerre',
          page: 73,
          description:
            "Par une action Bonus, vous pouvez faire une attaque avec une arme ou à mains nues. Vous pouvez utiliser cette action Bonus autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos court ou long.",
        },
        {
          level: 3,
          name: 'Sorts du Domaine de la Guerre',
          page: 73,
          description: [
            domainSpellsText('la Guerre'),
            'Niveau 3. arme magique, arme spirituelle, bouclier de la foi, rayon traçant',
            'Niveau 5. aura du croisé, esprits gardiens',
            'Niveau 7. bouclier de feu, liberté de mouvement',
            "Niveau 9. immobilisation de monstre, frappe du vent d'acier",
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Arme magique', 'Arme spirituelle', 'Bouclier de la foi', 'Rayon traçant']],
            [5, ['Aura du croisé', 'Esprits gardiens']],
            [7, ['Bouclier de feu', 'Liberté de mouvement']],
            [9, ['Immobilisation de monstre', "Frappe du vent d'acier"]],
          ]),
        },
        {
          level: 6,
          name: 'Bénédiction du dieu de la guerre',
          page: 74,
          description:
            "Vous pouvez dépenser une utilisation de Conduit divin pour lancer arme spirituelle ou bouclier de la foi au lieu de dépenser un emplacement de sort. Lancé ainsi, le sort ne demande pas de Concentration : il dure 1 minute, mais prend fin plus tôt si vous le relancez, si vous avez l'état Neutralisé ou si vous mourez.",
        },
        {
          level: 17,
          name: 'Avatar de la bataille',
          page: 74,
          description: 'Vous avez la Résistance aux dégâts contondants, perforants et tranchants.',
        },
      ],
    },
    // MdJ 2024 p. 74-75
    'Domaine de la Lumière': {
      description:
        "Apportez la lumière pour bannir les ténèbres. Le Domaine de la Lumière met en avant la puissance divine qui porte le flambeau de la révélation. Les Clercs qui en sont investis ont connu l'illumination : animés par la radiance et la clairvoyance de leurs dieux, ils ont pour mission de chasser les ténèbres par les flammes. Ce domaine est associé aux dieux de la vérité, de la vigilance, de la beauté, de la sagesse et du renouveau : dieux du soleil ou de ceux qui le guident dans le ciel, sentinelles qui percent les mensonges, ou divinités de la beauté qui enseignent que les arts guident vers l'élévation spirituelle.",
      features: [
        {
          level: 3,
          name: 'Éclat protecteur',
          page: 74,
          description: [
            "Quand une créature que vous voyez à 9 m ou moins fait un jet d'attaque, vous pouvez utiliser votre Réaction pour lui imposer le Désavantage à ce jet : une vive lumière fugace apparaît avant qu'elle ne touche ou ne rate.",
            "Vous pouvez utiliser cette aptitude autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
          ].join('\n'),
        },
        {
          level: 3,
          name: "Radiance de l'Aube",
          page: 74,
          description:
            "Par l'action Magie, vous présentez votre symbole sacré et dépensez une utilisation de Conduit divin pour émettre un éclat de lumière : une Émanation de 9 m centrée sur vous. Toutes les Ténèbres magiques de la zone, comme celles du sort ténèbres, sont dissipées. De plus, chaque créature de votre choix dans la zone fait un jet de sauvegarde de Constitution : elle subit 2d10 + votre niveau de Clerc dégâts radiants en cas d'échec, la moitié en cas de réussite.",
        },
        {
          level: 3,
          name: 'Sorts du Domaine de la Lumière',
          page: 74,
          description: [
            domainSpellsText('la Lumière'),
            "Niveau 3. détection de l'invisibilité, lueurs féeriques, mains brûlantes, rayon ardent",
            'Niveau 5. boule de feu, lumière du jour',
            'Niveau 7. mur de feu, œil du mage',
            'Niveau 9. colonne de flamme, scrutation',
          ].join('\n'),
          // MdJ 2024 p. 75 (table Sorts du Domaine de la Lumière)
          effects: subclassSpells([
            [3, ["Détection de l'invisibilité", 'Lueurs féeriques', 'Mains brûlantes', 'Rayon ardent']],
            [5, ['Boule de feu', 'Lumière du jour']],
            [7, ['Mur de feu', 'Œil du mage']],
            [9, ['Colonne de flamme', 'Scrutation']],
          ]),
        },
        {
          level: 6,
          name: 'Éclat protecteur amélioré',
          page: 75,
          description: [
            "Vous récupérez vos utilisations d'Éclat protecteur en terminant un Repos court ou long.",
            "De plus, chaque fois que vous utilisez Éclat protecteur, vous pouvez donner à la cible de l'attaque qui l'a déclenché des points de vie temporaires : 2d6 + votre modificateur de Sagesse.",
          ].join('\n'),
        },
        {
          level: 17,
          name: 'Auréole',
          page: 75,
          description: [
            "Par l'action Magie, vous produisez une aura de lumière solaire qui dure 1 minute, ou jusqu'à ce que vous y mettiez fin (sans action). Vous émettez une Lumière vive sur 18 m et une Lumière faible sur 9 m de plus. Vos ennemis dans la Lumière vive ont le Désavantage à leurs jets de sauvegarde contre votre Radiance de l'Aube et contre tout sort qui inflige des dégâts de feu ou radiants.",
            "Vous pouvez utiliser cette aptitude autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 75-76
    'Domaine de la Ruse': {
      description:
        "Défiez l'autorité avec espièglerie. Le Domaine de la Ruse offre une magie trompeuse, illusoire et furtive. Les Clercs qui l'emploient sont des trouble-fêtes qui froissent les ego, raillent les tyrans, libèrent les captifs et bafouent les traditions creuses ; ils préfèrent le subterfuge et les farces aux conflits ouverts. Les dieux de la ruse sèment la zizanie, défient dieux et mortels qui perpétuent l'ordre établi, incarnent le changement et le bouleversement social, et veillent sur les voleurs, les canailles, les joueurs, les rebelles et les libérateurs. Les ordres religieux secrets, notamment ceux qui sapent les régimes répressifs et les hiérarchies rigides, profitent aussi de l'influence de ce domaine.",
      features: [
        {
          level: 3,
          name: 'Faveur du filou',
          page: 75,
          description:
            "Par l'action Magie, choisissez vous-même ou une créature consentante à 9 m ou moins : elle a l'Avantage aux tests de Dextérité (Discrétion). Cette faveur dure jusqu'à ce que vous terminiez un Repos long, ou jusqu'à ce que vous utilisiez de nouveau cette aptitude.",
        },
        {
          level: 3,
          name: 'Invocation de réplique',
          page: 76,
          description: [
            "Par une action Bonus, vous pouvez dépenser une utilisation de Conduit divin pour créer une illusion parfaite de vous-même dans un espace inoccupé que vous voyez à 9 m ou moins. Cette illusion est intangible et n'occupe pas son espace. Elle dure 1 minute, mais prend fin plus tôt si vous la révoquez (sans action) ou si vous avez l'état Neutralisé. L'illusion est animée et imite vos expressions et vos gestes. Tant qu'elle dure, vous recevez les bénéfices suivants.",
            "Déplacement. Par une action Bonus, vous pouvez déplacer l'illusion d'au plus 9 m, vers un espace inoccupé que vous voyez et qui est à 36 m ou moins de vous.",
            "Distraction. Quand vous et votre illusion êtes à 1,50 m ou moins d'une créature qui voit l'illusion, vous avez l'Avantage à vos jets d'attaque contre cette créature, que l'illusion distrait.",
            "Incantation. Vous pouvez lancer des sorts comme si vous étiez dans l'espace de l'illusion, mais vous devez utiliser vos propres sens.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts du Domaine de la Ruse',
          page: 76,
          description: [
            domainSpellsText('la Ruse'),
            'Niveau 3. charme-personne, déguisement, invisibilité, passage sans trace',
            'Niveau 5. antidétection, motif hypnotique',
            'Niveau 7. confusion, porte dimensionnelle',
            'Niveau 9. domination de personne, modification de mémoire',
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Charme-personne', 'Déguisement', 'Invisibilité', 'Passage sans trace']],
            [5, ['Antidétection', 'Motif hypnotique']],
            [7, ['Confusion', 'Porte dimensionnelle']],
            [9, ['Domination de personne', 'Modification de mémoire']],
          ]),
        },
        {
          level: 6,
          name: 'Troc du filou',
          page: 76,
          description:
            "Chaque fois que vous utilisez l'action Bonus qui crée ou déplace l'illusion de votre Invocation de réplique, vous pouvez vous téléporter pour échanger votre place avec celle de l'illusion.",
        },
        {
          level: 17,
          name: 'Réplique améliorée',
          page: 76,
          description: [
            "L'illusion de votre Invocation de réplique est renforcée de la façon suivante.",
            "Distraction partagée. Quand vous et vos alliés faites des jets d'attaque contre une créature à 1,50 m ou moins de l'illusion, ces jets ont l'Avantage.",
            "Illusion guérisseuse. Quand l'illusion prend fin, vous-même ou une créature de votre choix à 1,50 m ou moins d'elle récupérez autant de points de vie que votre niveau de Clerc.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 77
    'Domaine de la Vie': {
      description:
        "Apaisez les peines de ce monde. Le Domaine de la Vie se concentre sur l'énergie positive qui entretient toute vie dans le multivers. Les Clercs qui y puisent excellent dans la guérison et utilisent cette force vitale pour soigner de nombreuses blessures. L'existence même dépend de cette énergie positive : tout Clerc peut choisir ce domaine, quelle que soit sa religion. Il est surtout associé aux dieux de l'agriculture, de la guérison, de l'endurance, du foyer et de la communauté ; les ordres religieux voués à la guérison prisent aussi sa magie.",
      features: [
        {
          level: 3,
          name: 'Disciple de la vie',
          page: 77,
          description:
            "Quand un sort que vous lancez avec un emplacement de sort rend des points de vie à une créature, celle-ci récupère des points de vie supplémentaires lors du tour où vous lancez le sort : 2 + le niveau de l'emplacement.",
        },
        {
          level: 3,
          name: 'Sorts du Domaine de la Vie',
          page: 77,
          description: [
            domainSpellsText('la Vie'),
            'Niveau 3. aide, bénédiction, restauration partielle, soins',
            'Niveau 5. mot de guérison de groupe, retour à la vie',
            'Niveau 7. aura de vie, protection contre la mort',
            'Niveau 9. restauration suprême, soins de groupe',
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Aide', 'Bénédiction', 'Restauration partielle', 'Soins']],
            [5, ['Mot de guérison de groupe', 'Retour à la vie']],
            [7, ['Aura de vie', 'Protection contre la mort']],
            [9, ['Restauration suprême', 'Soins de groupe']],
          ]),
        },
        {
          level: 3,
          name: 'Survivance',
          page: 77,
          description:
            "Par l'action Magie, vous présentez votre symbole sacré et dépensez une utilisation de Conduit divin pour libérer une énergie de guérison qui rend un nombre de points de vie égal à cinq fois votre niveau de Clerc. Choisissez des créatures En péril à 9 m ou moins (vous pouvez en faire partie) et répartissez ces points de vie entre elles. Cette aptitude ne peut pas rendre à une créature plus de la moitié de son maximum de points de vie.",
        },
        {
          level: 6,
          name: 'Guérisseur béni',
          page: 77,
          description:
            "Les sorts de guérison que vous lancez sur autrui vous soignent aussi : juste après avoir lancé avec un emplacement de sort un sort qui rend des points de vie à une ou plusieurs créatures autres que vous, vous récupérez 2 + le niveau de l'emplacement en points de vie.",
        },
        {
          level: 17,
          name: 'Guérison suprême',
          page: 77,
          description:
            "Quand vous devriez lancer un ou plusieurs dés pour rendre des points de vie avec un sort ou un Conduit divin, ne les lancez pas : prenez la valeur maximale de chaque dé. Par exemple, au lieu de rendre 2d6 points de vie à une créature, vous lui en rendez 12.",
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: 'Sorts',
      page: 69,
      description: [
        "Vous avez appris à lancer des sorts par la prière et la méditation (règles d'incantation au chapitre 7), pris dans la liste Sorts de Clerc.",
        "Sorts mineurs. Vous connaissez trois sorts mineurs de Clerc de votre choix (assistance, flamme sacrée et thaumaturgie sont recommandés). À chaque niveau de Clerc, vous pouvez en remplacer un par un autre sort mineur de Clerc. Vous en apprenez un de plus aux niveaux 4 et 10 (colonne Sorts mineurs).",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
        "Sorts préparés du 1er niveau et plus. Au départ, quatre sorts du 1er niveau de Clerc (bénédiction, bouclier de la foi, rayon traçant et soins sont recommandés). Le nombre suit la colonne Sorts préparés : à chaque augmentation, ajoutez des sorts de Clerc d'un niveau pour lequel vous avez des emplacements. Un Clerc de niveau 3, par exemple, a six sorts du 1er ou du 2e niveau, répartis à son gré.",
        "Les sorts toujours préparés que donne une autre aptitude de Clerc ne comptent pas dans ce nombre, mais sont des sorts de Clerc pour vous.",
        "Modification des sorts préparés. En terminant un Repos long, vous pouvez changer votre liste de sorts préparés : remplacer des sorts par d'autres sorts de Clerc pour lesquels vous avez des emplacements.",
        "Caractéristique d'incantation. Sagesse.",
        "Focaliseur d'incantation. Un symbole sacré.",
      ].join('\n'),
    },
    {
      level: 1,
      name: 'Ordre divin',
      page: 70,
      description: "Vous consacrez votre existence à l'un de ces rôles sacrés, au choix : Protecteur ou Thaumaturge (texte de l'option choisie ci-dessous).",
      effects: [optionChoice('ordre_divin', 'Ordre divin', 'ordre_divin', 1)],
    },
    {
      level: 2,
      name: 'Conduit divin',
      page: 70,
      description: [
        "Vous pouvez canaliser l'énergie divine des Plans Extérieurs pour produire des effets magiques. Vous commencez avec deux effets : Étincelle divine et Renvoi des morts-vivants. À chaque utilisation du Conduit divin, vous choisissez l'effet. D'autres options viennent à plus haut niveau de Clerc.",
        "Vous pouvez utiliser le Conduit divin de cette classe deux fois. Vous regagnez une utilisation en terminant un Repos court, et toutes en terminant un Repos long. Vous en recevez davantage à certains niveaux de Clerc (colonne Conduit divin).",
        "Si un effet de Conduit divin demande un jet de sauvegarde, le DD est celui des sorts de l'aptitude Sorts de cette classe.",
        "Étincelle divine. Par l'action Magie, vous pointez votre symbole sacré vers une autre créature que vous voyez à 9 m ou moins et lancez 1d8 + votre modificateur de Sagesse. Au choix, elle regagne autant de points de vie, ou elle fait un jet de sauvegarde de Constitution : en cas d'échec, elle subit autant de dégâts nécrotiques ou radiants (au choix), et la moitié en cas de réussite. Le dé passe à 2d8 au niveau 7, 3d8 au niveau 13 et 4d8 au niveau 18 de Clerc.",
        "Renvoi des morts-vivants. Par l'action Magie, vous brandissez votre symbole sacré. Chaque Mort-vivant de votre choix à 9 m ou moins fait un jet de sauvegarde de Sagesse. En cas d'échec, il a les états Effrayé et Neutralisé pendant 1 minute ; pendant ce temps, il s'éloigne de vous autant qu'il le peut à chacun de ses tours. L'effet prend fin plus tôt s'il subit des dégâts, si vous avez l'état Neutralisé ou si vous mourez.",
      ].join('\n'),
      effects: [
        // MdJ 2024 p. 70 : colonne Conduit divin ; dés d'Étincelle divine
        scale('Conduit divin', [[1, '—'], [2, '2'], [6, '3'], [18, '4']]),
        scale('Étincelle divine', [[1, '—'], [2, '1d8'], [7, '2d8'], [13, '3d8'], [18, '4d8']]),
      ],
    },
    {
      level: 3,
      name: 'Sous-classe de Clerc',
      page: 70,
      description:
        "Vous choisissez une sous-classe de Clerc : Domaine de la Guerre, Domaine de la Lumière, Domaine de la Ruse ou Domaine de la Vie. Elle vous donne des aptitudes à certains niveaux de Clerc, jusqu'à votre niveau actuel.",
    },
    ...ASI('de Clerc', [4, 8, 12, 16], 71),
    {
      level: 5,
      name: 'Calcination de mort-vivant',
      page: 71,
      description:
        "Quand vous utilisez Renvoi des morts-vivants, vous pouvez lancer autant de d8 que votre modificateur de Sagesse (au moins 1d8) et les additionner. Chaque Mort-vivant qui rate son jet de sauvegarde contre ce Renvoi subit autant de dégâts radiants. Ces dégâts ne mettent pas fin à l'effet du renvoi.",
    },
    {
      level: 7,
      name: 'Impacts bénis',
      page: 71,
      description:
        "La puissance divine vous anime au combat. Vous recevez l'une de ces options au choix : Impact divin ou Incantation puissante. Si une sous-classe de Clerc d'un ouvrage plus ancien vous donne l'une d'elles, ne gardez que celle choisie ici.",
      effects: [optionChoice('impacts_benis', 'Impacts bénis', 'impacts_benis', 7)],
    },
    {
      level: 10,
      name: 'Intervention divine',
      page: 71,
      description:
        "Vous pouvez demander à votre divinité ou à votre panthéon d'intervenir en votre faveur. Par l'action Magie, choisissez un sort de Clerc du 5e niveau ou moins qui ne demande pas de Réaction : vous le lancez dans cette même action, sans dépenser d'emplacement ni de composantes matérielles. Il faut ensuite terminer un Repos long pour réutiliser cette aptitude.",
    },
    {
      level: 14,
      name: 'Impacts bénis améliorés',
      page: 71,
      description: [
        "L'option choisie pour Impacts bénis se renforce :",
        "Impact divin. Les dégâts supplémentaires de votre Impact divin passent à 2d8.",
        "Incantation puissante. Quand vous lancez un sort mineur de Clerc et infligez des dégâts à une créature avec lui, vous pouvez donner à une créature à 18 m ou moins, ou à vous-même, des points de vie temporaires égaux au double de votre modificateur de Sagesse.",
      ].join('\n'),
    },
    EPIC(71, 'Faveur du destin'),
    {
      level: 20,
      name: 'Intervention divine suprême',
      page: 71,
      description:
        "Vous pouvez faire appel à une intervention divine plus radicale encore. Quand vous utilisez Intervention divine, vous pouvez choisir le sort souhait. Dans ce cas, il faut terminer 2d4 Repos longs avant de pouvoir réutiliser Intervention divine.",
    },
  ],
  options: [
    {
      group: 'ordre_divin', name: 'Protecteur', page: 70, minLevel: 1, prerequisite: '',
      description: 'Combattant chevronné, vous recevez la maîtrise des armes de guerre et la formation aux armures lourdes.',
      effects: [{ type: 'maitrise', kind: 'arme', key: 'Armes de guerre' }, { type: 'maitrise', kind: 'armure', key: 'Armures lourdes' }],
    },
    {
      group: 'ordre_divin', name: 'Thaumaturge', page: 70, minLevel: 1, prerequisite: '',
      description:
        "Vous connaissez un sort mineur supplémentaire de la liste du Clerc. De plus, votre lien mystique vous donne un bonus aux tests d'Intelligence (Arcanes ou Religion) égal à votre modificateur de Sagesse (minimum +1).",
    },
    {
      group: 'impacts_benis', name: 'Impact divin', page: 71, minLevel: 7, prerequisite: '',
      description: "Une fois à chacun de vos tours, quand vous touchez une créature avec un jet d'attaque fait avec une arme, vous pouvez lui infliger 1d8 dégâts supplémentaires, nécrotiques ou radiants (au choix).",
    },
    {
      group: 'impacts_benis', name: 'Incantation puissante', page: 71, minLevel: 7, prerequisite: '',
      description: 'Vous ajoutez votre modificateur de Sagesse aux dégâts de tout sort mineur de Clerc.',
    },
  ],
};

// ------------------------------------------------------------------ Druide (MdJ 2024 p. 79-82)

// Cercle de la Terre : sorts de cercle selon l'environnement choisi (MdJ 2024 p. 88-89)
const LAND_SPELLS: [string, [number, string[]][]][] = [
  ['Aride', [[3, ['Flou', 'Mains brûlantes', 'Trait de feu']], [5, ['Boule de feu']], [7, ['Flétrissement']], [9, ['Mur de pierre']]]],
  ['Polaire', [[3, ['Immobilisation de personne', 'Nappe de brouillard', 'Rayon de givre']], [5, ['Tempête de neige']], [7, ['Tempête de grêle']], [9, ['Cône de froid']]]],
  ['Tempéré', [[3, ['Foulée brumeuse', 'Poigne électrique', 'Sommeil']], [5, ['Éclair']], [7, ['Liberté de mouvement']], [9, ['Passage par les arbres']]]],
  ['Tropical', [[3, ['Aspersion acide', 'Rayon empoisonné', "Toile d'araignée"]], [5, ['Nuage nauséabond']], [7, ['Métamorphose']], [9, ["Fléau d'insectes"]]]],
];

const DRUIDE: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 84-85
    'Cercle des Astres': {
      description:
        "Exploitez les secrets cachés parmi les constellations. Le Cercle des Astres observe les cieux depuis des temps immémoriaux pour percer les secrets des constellations. Grâce à cette compréhension, les Druides de ce cercle cherchent à maîtriser les pouvoirs du cosmos.",
      features: [
        {
          level: 3,
          name: 'Carte stellaire',
          page: 84,
          description: [
            "Vous avez créé une carte des étoiles en observant le ciel. C'est un objet de taille TP que vous pouvez utiliser comme focaliseur d'incantation pour vos sorts de Druide. Vous en déterminez la forme, ou lancez 1d6 sur la table Carte stellaire : 1 parchemin de représentations de constellations ; 2 tablette de pierre percée de trous minuscules ; 3 peau de hibou ornée de symboles stellaires ; 4 liasse de petites cartes reliées d'ébène ; 5 cristal ciselé de motifs astraux ; 6 disques de verre gravés de constellations.",
            "Tant que vous tenez la carte, assistance et rayon traçant sont préparés pour vous, et vous pouvez lancer rayon traçant sans dépenser d'emplacement de sort. Vous pouvez le faire autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
            "Si vous perdez la carte, vous pouvez en recréer une par un rite d'une heure, qui peut se faire pendant un Repos court ou long et qui détruit l'ancienne carte.",
          ].join('\n'),
          // Interprétation (pas dans le livre) : la condition « tant que vous tenez la carte » n'est pas suivie par l'appli
          effects: subclassSpells([[3, ['Assistance', 'Rayon traçant']]]),
        },
        {
          level: 3,
          name: 'Forme stellaire',
          page: 84,
          description: [
            "Par une action Bonus, vous pouvez dépenser une utilisation de Forme sauvage pour prendre une forme stellaire au lieu de vous transformer en Bête.",
            "Sous forme stellaire, vous gardez votre profil de jeu, mais votre corps devient lumineux : vos articulations scintillent comme des étoiles et des lignes lumineuses les relient comme sur une carte du ciel. Cette forme émet une Lumière vive sur 3 m et une Lumière faible sur 3 m de plus. Elle dure 10 minutes, mais prend fin plus tôt si vous la révoquez (sans action), si vous avez l'état Neutralisé, si vous mourez ou si vous réutilisez cette aptitude.",
            "Chaque fois que vous prenez votre forme stellaire, choisissez l'une des constellations suivantes : elle scintille sur vous et vous donne certains bénéfices.",
            "Archer. Une constellation d'archer apparaît sur vous. Quand vous activez cette forme, puis par une action Bonus à vos tours suivants tant qu'elle dure, vous pouvez faire une attaque de sort à distance en tirant une flèche lumineuse sur une créature à 18 m ou moins. Si l'attaque touche, elle inflige 1d8 + votre modificateur de Sagesse dégâts radiants.",
            "Calice. Une constellation de coupe de vie apparaît sur vous. Chaque fois que vous lancez avec un emplacement de sort un sort qui rend des points de vie à une créature, vous-même ou une autre créature à 9 m ou moins de vous récupérez 1d8 + votre modificateur de Sagesse points de vie.",
            "Dragon. Une constellation de dragon sage apparaît sur vous. Quand vous faites un test d'Intelligence ou de Sagesse, ou un jet de sauvegarde de Constitution pour maintenir votre Concentration, vous pouvez considérer un résultat de 9 ou moins au d20 comme un 10.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Présage cosmique',
          page: 85,
          description: [
            "Quand vous terminez un Repos long, vous pouvez consulter votre Carte stellaire pour y lire des présages et lancer un dé. Jusqu'à la fin de votre Repos long suivant, vous avez accès à une Réaction spéciale selon que le résultat est pair ou impair.",
            "Fortune (pair). Quand une créature que vous voyez à 9 m ou moins est sur le point de faire un Test d20, vous pouvez utiliser votre Réaction pour lancer 1d6 et ajouter le résultat au total.",
            "Péril (impair). Quand une créature que vous voyez à 9 m ou moins est sur le point de faire un Test d20, vous pouvez utiliser votre Réaction pour lancer 1d6 et soustraire le résultat du total.",
            "Vous pouvez utiliser cette Réaction autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Constellations scintillantes',
          page: 85,
          description: [
            "Les constellations de votre Forme stellaire gagnent en puissance. Le 1d8 de l'Archer et du Calice devient 2d8 ; tant que le Dragon est actif, vous avez une Vitesse de vol de 6 m et pouvez faire du vol stationnaire.",
            "De plus, au début de chacun de vos tours sous forme stellaire, vous pouvez changer la constellation qui scintille sur vous.",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Plénitude stellaire',
          page: 85,
          description: 'Sous forme stellaire, vous devenez en partie incorporel : vous avez la Résistance aux dégâts contondants, perforants et tranchants.',
        },
      ],
    },
    // MdJ 2024 p. 86-87
    'Cercle de la Lune': {
      description:
        "Prenez des formes animales pour veiller sur la nature. Les Druides du Cercle de la Lune puisent dans la magie lunaire pour se transformer. Leur ordre se réunit sous la lune pour échanger des nouvelles et accomplir des rituels. Changeant comme la lune, un Druide de ce cercle peut rôder la nuit sous la forme d'un grand félin, survoler la cime des arbres en aigle le lendemain, puis se frayer un chemin dans les sous-bois en ours pour chasser un monstre importun. La nature sauvage coule dans ses veines.",
      features: [
        {
          level: 3,
          name: 'Formes du cercle',
          page: 86,
          description: [
            "Vous pouvez canaliser la magie de la lune quand vous prenez une Forme sauvage, ce qui vous donne les bénéfices suivants.",
            "Facteur de puissance. Le facteur de puissance maximal de la forme est égal à votre niveau de Druide divisé par 3 (arrondi à l'inférieur).",
            "Classe d'armure. Tant que vous gardez cette forme, votre CA est égale à 13 + votre modificateur de Sagesse, si ce total est supérieur à la CA de la Bête.",
            "Points de vie temporaires. Vous recevez autant de points de vie temporaires que trois fois votre niveau de Druide.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts du Cercle de la Lune',
          page: 86,
          description: [
            "Quand vous atteignez un niveau de Druide de la table Sorts du Cercle de la Lune, les sorts indiqués sont toujours préparés pour vous.",
            "De plus, vous pouvez lancer les sorts de cette aptitude sous Forme sauvage.",
            "Niveau 3. poussière d'étoile, rayon de lune, soins",
            "Niveau 5. invocation d'animaux",
            'Niveau 7. fontaine de lune',
            'Niveau 9. soins de groupe',
          ].join('\n'),
          effects: subclassSpells([
            [3, ["Poussière d'étoile", 'Rayon de lune', 'Soins']],
            [5, ["Invocation d'animaux"]],
            [7, ['Fontaine de lune']],
            [9, ['Soins de groupe']],
          ]),
        },
        {
          level: 6,
          name: 'Formes du cercle améliorées',
          page: 86,
          description: [
            "Sous Forme sauvage, vous recevez les bénéfices suivants.",
            "Radiance lunaire. Chacune de vos attaques sous Forme sauvage peut infliger son type de dégâts normal ou des dégâts radiants, au choix chaque fois que vous touchez.",
            "Robustesse accrue. Vous pouvez ajouter votre modificateur de Sagesse à vos jets de sauvegarde de Constitution.",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Foulée sélène',
          page: 87,
          description: [
            "Vous vous téléportez dans un éclat de lumière lunaire. Par une action Bonus, vous vous téléportez dans un espace inoccupé que vous voyez à 9 m ou moins, et vous avez l'Avantage au prochain jet d'attaque que vous faites avant la fin de ce tour.",
            "Vous pouvez utiliser cette aptitude autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long. Vous pouvez aussi récupérer des utilisations en dépensant un emplacement de sort du 2e niveau ou plus par utilisation (sans action).",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Forme lunaire',
          page: 87,
          description: [
            "La puissance de la lune vous habite et vous donne les bénéfices suivants.",
            "Partage sélène. Quand vous utilisez Foulée sélène, vous pouvez aussi téléporter une créature consentante à 3 m ou moins de vous, dans un espace inoccupé que vous voyez à 3 m ou moins de votre espace d'arrivée.",
            "Radiance lunaire améliorée. Une fois par tour, vous pouvez infliger 2d10 dégâts radiants supplémentaires à une cible que vous touchez avec une attaque sous Forme sauvage.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 87-88
    'Cercle des Mers': {
      description:
        "Fusionnez avec les tempêtes et les marées. Les Druides du Cercle des Mers puisent dans les forces tumultueuses des océans et des tempêtes. Certains se voient comme l'incarnation de la fureur de la nature et se vengent de ceux qui la souillent. D'autres cherchent l'union mystique avec la nature en se mettant au diapason des marées : ils se laissent porter par les courants et les vagues, et écoutent les murmures et les rugissements insondables des vents.",
      features: [
        {
          level: 3,
          name: 'Courroux des mers',
          page: 87,
          description: [
            "Par une action Bonus, vous pouvez dépenser une utilisation de Forme sauvage pour faire apparaître une Émanation de 1,50 m faite d'embruns, qui vous entoure pendant 10 minutes. Elle prend fin plus tôt si vous la révoquez (sans action), si vous la manifestez de nouveau ou si vous avez l'état Neutralisé.",
            "Quand vous manifestez l'Émanation, puis par une action Bonus à vos tours suivants, vous pouvez choisir une autre créature que vous voyez dans l'Émanation. La cible doit réussir un jet de sauvegarde de Constitution contre votre DD de sauvegarde des sorts, sinon elle subit des dégâts de froid et, si elle est de taille G ou inférieure, est repoussée d'au plus 4,50 m loin de vous. Pour les dégâts, lancez autant de d6 que votre modificateur de Sagesse (un dé au minimum).",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts du Cercle des Mers',
          page: 87,
          description: [
            "Quand vous atteignez un niveau de Druide de la table Sorts du Cercle des Mers, les sorts indiqués sont toujours préparés pour vous.",
            'Niveau 3. bourrasque, fracassement, rayon de givre, nappe de brouillard, vague tonnante',
            'Niveau 5. éclair, respiration aquatique',
            "Niveau 7. contrôle de l'eau, tempête de grêle",
            "Niveau 9. immobilisation de monstre, invocation d'élémentaire",
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Bourrasque', 'Fracassement', 'Rayon de givre', 'Nappe de brouillard', 'Vague tonnante']],
            [5, ['Éclair', 'Respiration aquatique']],
            [7, ["Contrôle de l'eau", 'Tempête de grêle']],
            [9, ['Immobilisation de monstre', "Invocation d'élémentaire"]],
          ]),
        },
        {
          level: 6,
          name: 'Affinité aquatique',
          page: 87,
          description: [
            "La taille de l'Émanation de votre Courroux des mers passe à 3 m.",
            "De plus, vous avez une Vitesse de nage égale à votre Vitesse.",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Enfant de la tempête',
          page: 87,
          description: [
            "Tant que votre Courroux des mers est actif, il vous donne aussi les bénéfices suivants.",
            "Résistance. Vous avez la Résistance aux dégâts de foudre, de froid et de tonnerre.",
            "Vol. Vous avez une Vitesse de vol égale à votre Vitesse.",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Offrande océanique',
          page: 88,
          description: [
            "Au lieu de manifester l'Émanation du Courroux des mers autour de vous, vous pouvez la manifester autour d'une créature consentante à 18 m ou moins de vous. Elle reçoit tous les bénéfices de l'Émanation et utilise votre DD de sauvegarde des sorts et votre modificateur de Sagesse pour celle-ci.",
            "De plus, vous pouvez manifester l'Émanation à la fois autour de l'autre créature et autour de vous si vous dépensez deux utilisations de Forme sauvage au lieu d'une.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 88-89
    'Cercle de la Terre': {
      description:
        "Célébrez le lien avec le monde naturel. Le Cercle de la Terre rassemble des mystiques et des sages qui gardent des savoirs et des rites anciens. Ces Druides se réunissent dans des cercles sacrés d'arbres ou de menhirs pour se murmurer des secrets primitifs en druidique. Les plus sages du cercle sont les grands prêtres de leur communauté.",
      features: [
        {
          level: 3,
          name: 'Aval de la terre',
          page: 88,
          description: [
            "Par l'action Magie, vous pouvez dépenser une utilisation de Forme sauvage et choisir un point à 18 m ou moins de vous. Des fleurs vivifiantes et des ronces assoiffées de sang apparaissent un instant dans une Sphère de 3 m de rayon centrée sur ce point. Chaque créature de votre choix dans la Sphère fait un jet de sauvegarde de Constitution contre votre DD de sauvegarde des sorts : elle subit 2d6 dégâts nécrotiques en cas d'échec, la moitié en cas de réussite. Une créature de votre choix dans la zone récupère 2d6 points de vie.",
            "Les dégâts et les soins augmentent de 1d6 aux niveaux de Druide 10 (3d6) et 14 (4d6).",
          ].join('\n'),
          effects: [scale('Aval de la terre', [[3, '2d6'], [10, '3d6'], [14, '4d6']])],
        },
        {
          level: 3,
          name: 'Sorts du Cercle de la Terre',
          page: 88,
          description: [
            "Quand vous terminez un Repos long, choisissez un type d'environnement : aride, polaire, tempéré ou tropical. Consultez la table correspondante : vous avez toujours préparés les sorts indiqués pour votre niveau de Druide et les niveaux inférieurs.",
            'Terres arides. 3 : flou, mains brûlantes, trait de feu ; 5 : boule de feu ; 7 : flétrissement ; 9 : mur de pierre',
            'Terres polaires. 3 : immobilisation de personne, nappe de brouillard, rayon de givre ; 5 : tempête de neige ; 7 : tempête de grêle ; 9 : cône de froid',
            'Terres tempérées. 3 : foulée brumeuse, poigne électrique, sommeil ; 5 : éclair ; 7 : liberté de mouvement ; 9 : passage par les arbres',
            "Terres tropicales. 3 : aspersion acide, rayon empoisonné, toile d'araignée ; 5 : nuage nauséabond ; 7 : métamorphose ; 9 : fléau d'insectes",
          ].join('\n'),
          // Le choix change à chaque Repos long : le MJ met à jour la réponse sur la fiche
          effects: [
            { type: 'choix', key: 'environnement_terre', label: "Environnement (change après un Repos long)", kind: 'texte', options: LAND_SPELLS.map(([env]) => env), count: 1, minLevel: 3 },
            ...LAND_SPELLS.flatMap(([env, table]) => subclassSpells(table, { key: 'environnement_terre', value: env })),
          ],
        },
        {
          level: 6,
          name: 'Ressourcement',
          page: 89,
          description: [
            "Vous pouvez lancer un des sorts du 1er niveau ou plus que vous avez préparés grâce à vos Sorts du Cercle de la Terre sans dépenser d'emplacement de sort. Il faut ensuite terminer un Repos long pour recommencer.",
            "De plus, quand vous terminez un Repos court, vous pouvez choisir des emplacements de sort dépensés à récupérer. Le total de leurs niveaux ne peut pas dépasser la moitié de votre niveau de Druide (arrondie au supérieur), et aucun ne peut être du 6e niveau ou plus. Par exemple, un Druide de niveau 6 peut récupérer jusqu'à trois niveaux d'emplacements : un du 3e niveau, ou un du 2e et un du 1er, ou trois du 1er. Il faut ensuite terminer un Repos long pour recommencer.",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Protégé de dame Nature',
          page: 89,
          description:
            "Vous êtes immunisé contre l'état Empoisonné, et vous avez la Résistance au type de dégâts associé à l'environnement choisi pour vos Sorts du Cercle de la Terre : aride, feu ; polaire, froid ; tempéré, foudre ; tropical, poison.",
        },
        {
          level: 14,
          name: 'Sanctuaire de dame Nature',
          page: 89,
          description: [
            "Par l'action Magie, vous pouvez dépenser une utilisation de Forme sauvage pour faire apparaître sur le sol, à 36 m ou moins de vous, des arbres et des lianes spectraux dans un Cube de 4,50 m. Ils durent 1 minute, mais disparaissent plus tôt si vous avez l'état Neutralisé ou si vous mourez. Vous et vos alliés avez un Abri partiel dans cette zone, et vos alliés y reçoivent la Résistance que vous donne actuellement Protégé de dame Nature.",
            "Par une action Bonus, vous pouvez déplacer le Cube d'au plus 18 m sur le sol, à condition qu'il reste à 36 m ou moins de vous.",
          ].join('\n'),
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: 'Sorts',
      page: 79,
      description: [
        "Vous avez appris à lancer des sorts en étudiant les forces mystiques de la nature (règles d'incantation au chapitre 7), pris dans la liste Sorts de Druide.",
        "Sorts mineurs. Vous connaissez deux sorts mineurs de Druide de votre choix (druidisme et flammes sont recommandés). À chaque niveau de Druide, vous pouvez en remplacer un par un autre sort mineur de Druide. Vous en apprenez un de plus aux niveaux 4 et 10 (colonne Sorts mineurs).",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
        "Sorts préparés du 1er niveau et plus. Au départ, quatre sorts du 1er niveau de Druide (amitié avec les animaux, lueurs féeriques, soins et vague tonnante sont recommandés). Le nombre suit la colonne Sorts préparés : à chaque augmentation, ajoutez des sorts de Druide d'un niveau pour lequel vous avez des emplacements. Un Druide de niveau 3, par exemple, a six sorts du 1er ou du 2e niveau, répartis à son gré.",
        "Les sorts toujours préparés que donne une autre aptitude de Druide ne comptent pas dans ce nombre, mais sont des sorts de Druide pour vous.",
        "Modification des sorts préparés. En terminant un Repos long, vous pouvez changer votre liste de sorts préparés : remplacer des sorts par d'autres sorts de Druide pour lesquels vous avez des emplacements.",
        "Caractéristique d'incantation. Sagesse.",
        "Focaliseur d'incantation. Un focaliseur druidique.",
      ].join('\n'),
    },
    {
      level: 1,
      name: 'Druidique',
      page: 80,
      description: [
        "Vous connaissez le druidique, la langue secrète des Druides. En l'apprenant, vous avez aussi percé les mystères de la conversation animale : le sort communication avec les animaux est toujours préparé pour vous.",
        "Vous pouvez utiliser le druidique pour laisser des messages cachés. Vous et ceux qui connaissent cette langue repérez automatiquement ces messages. Les autres peuvent détecter leur présence en réussissant un test d'Intelligence (Investigation) DD 15, mais ne peuvent pas les déchiffrer sans magie.",
      ].join('\n'),
      effects: [{ type: 'sort', spell: 'Communication avec les animaux', alwaysPrepared: true, freeCast: null, abilityChoice: null, ability: null }],
    },
    {
      level: 1,
      name: 'Ordre primitif',
      page: 80,
      description: "Vous consacrez votre existence à l'un de ces rôles sacrés, au choix : Gardien ou Mage (texte de l'option choisie ci-dessous).",
      effects: [optionChoice('ordre_primitif', 'Ordre primitif', 'ordre_primitif', 1)],
    },
    {
      level: 2,
      name: 'Compagnon sauvage',
      page: 80,
      description:
        "Vous pouvez convoquer un esprit de la nature qui prend une forme animale pour vous aider. Par l'action Magie, vous pouvez dépenser un emplacement de sort ou une utilisation de Forme sauvage pour lancer le sort appel de familier sans composantes matérielles.\nLancé ainsi, le familier est une Fée, et il disparaît quand vous terminez un Repos long.",
    },
    {
      level: 2,
      name: 'Forme sauvage',
      page: 80,
      description: [
        "Le pouvoir de la nature vous permet de prendre la forme d'un animal. Par une action Bonus, vous vous métamorphosez en une Bête dont vous connaissez la forme grâce à cette aptitude (Formes connues, plus bas). Vous gardez cette forme pendant un nombre d'heures égal à la moitié de votre niveau de Druide, ou jusqu'à ce que vous utilisiez de nouveau Forme sauvage, ayez l'état Neutralisé ou mouriez. Vous pouvez aussi quitter la forme plus tôt par une action Bonus.",
        "Nombre d'utilisations. Vous pouvez utiliser Forme sauvage deux fois. Vous regagnez une utilisation en terminant un Repos court, et toutes en terminant un Repos long. Vous en recevez davantage à certains niveaux de Druide (colonne Forme sauvage).",
        "Formes connues. Vous connaissez quatre formes de Bête, choisies parmi les profils de Bête d'un facteur de puissance de 1/4 au plus et sans Vitesse de vol (l'annexe B en propose ; araignée, cheval de selle, loup et rat sont recommandés). En terminant un Repos long, vous pouvez remplacer une forme connue par une autre forme autorisée.",
        "À certains niveaux de Druide, le nombre de formes connues et le facteur de puissance maximal augmentent (table Formes de bête). À partir du niveau 8, vous pouvez prendre une forme qui a une Vitesse de vol. Si le MJ l'autorise, vous pouvez choisir vos formes dans le Manuel des monstres ou d'autres sources.",
        "Règles sous métamorphose. Sous forme de bête, vous gardez votre personnalité, vos souvenirs et la parole, et :",
        "Points de vie temporaires. En prenant une Forme sauvage, vous recevez autant de points de vie temporaires que votre niveau de Druide.",
        "Profil de jeu. Votre profil est remplacé par celui de la Bête, mais vous gardez votre type de créature, vos points de vie, vos dés de vie, vos valeurs d'Intelligence, de Sagesse et de Charisme, vos aptitudes de classe, vos langues et vos dons. Vous gardez aussi vos maîtrises de compétence et de jet de sauvegarde, avec votre bonus de maîtrise, et vous recevez celles de la créature. Si un modificateur de compétence ou de jet de sauvegarde de la Bête est supérieur au vôtre, c'est celui de la Bête qui s'applique.",
        "Pas d'incantation. Vous ne pouvez pas lancer de sorts, mais la métamorphose ne rompt pas votre Concentration et n'interrompt pas les sorts déjà lancés.",
        "Objets. Ce que vous pouvez manipuler dépend des membres et appendices de la forme, pas des vôtres. Vous décidez si votre équipement tombe dans votre espace, fusionne avec la nouvelle forme ou est porté par elle. L'équipement porté fonctionne normalement, mais le MJ décide si une pièce d'équipement peut être portée par la créature, selon sa forme et sa taille. L'équipement ne change ni de taille ni de forme : ce que la forme ne peut pas porter tombe au sol ou fusionne avec elle. L'équipement fusionné est sans effet tant que vous restez sous cette forme.",
      ].join('\n'),
      effects: [
        // MdJ 2024 p. 80 : colonne Forme sauvage ; p. 81 : table Formes de bête
        scale('Forme sauvage', [[1, '—'], [2, '2'], [6, '3'], [17, '4']]),
        scale('Formes connues', [[1, '—'], [2, '4'], [4, '6'], [8, '8']]),
        scale('FP max.', [[1, '—'], [2, '1/4'], [4, '1/2'], [8, '1']]),
        scale('Vitesse de vol', [[1, '—'], [2, 'non'], [8, 'oui']]),
      ],
    },
    {
      level: 3,
      name: 'Sous-classe de Druide',
      page: 81,
      description:
        "Vous choisissez une sous-classe de Druide : Cercle des Astres, Cercle de la Lune, Cercle des Mers ou Cercle de la Terre. Elle vous donne des aptitudes à certains niveaux de Druide, jusqu'à votre niveau actuel.",
    },
    ...ASI('de Druide', [4, 8, 12, 16], 81),
    {
      level: 5,
      name: 'Regain sauvage',
      page: 81,
      description:
        "Une fois à chacun de vos tours, s'il ne vous reste aucune utilisation de Forme sauvage, vous pouvez en récupérer une en dépensant un emplacement de sort (sans action).\nDe plus, vous pouvez dépenser une utilisation de Forme sauvage (sans action) pour récupérer un emplacement du 1er niveau ; il faut ensuite terminer un Repos long pour recommencer.",
    },
    {
      level: 7,
      name: 'Fureur élémentaire',
      page: 81,
      description: "La puissance des éléments coule en vous. Vous recevez l'une de ces options au choix : Attaques primitives ou Incantation puissante.",
      effects: [optionChoice('fureur_elementaire', 'Fureur élémentaire', 'fureur_elementaire', 7)],
    },
    {
      level: 15,
      name: 'Fureur élémentaire améliorée',
      page: 81,
      description: [
        "L'option choisie pour Fureur élémentaire se renforce :",
        'Attaques primitives. Les dégâts supplémentaires de vos Attaques primitives passent à 2d8.',
        'Incantation puissante. Quand vous lancez un sort mineur de Druide qui a une portée de 3 m ou plus, sa portée augmente de 90 m.',
      ].join('\n'),
    },
    {
      level: 18,
      name: 'Incantation animale',
      page: 81,
      description:
        "Sous Forme sauvage, vous pouvez lancer des sorts comme sous votre forme normale, sauf ceux dont la composante matérielle a un coût indiqué ou est consumée par le sort.",
    },
    EPIC(81, 'Faveur de déplacement dimensionnel'),
    {
      level: 20,
      name: 'Archidruide',
      page: 82,
      description: [
        'La vitalité de la nature fleurit en vous et vous donne les bénéfices suivants.',
        "Forme sauvage immarcescible. Quand vous jouez l'Initiative sans plus avoir d'utilisation de Forme sauvage, vous en récupérez une.",
        "Mage de dame Nature. Vous pouvez convertir des utilisations de Forme sauvage en un emplacement de sort (sans action) : chaque utilisation non dépensée compte pour 2 niveaux d'emplacement. Par exemple, deux utilisations donnent un emplacement du 4e niveau. Il faut ensuite terminer un Repos long pour recommencer.",
        "Longévité. La magie primitive que vous pratiquez ralentit votre vieillissement : votre corps ne vieillit que d'un an par décennie.",
      ].join('\n'),
    },
  ],
  options: [
    {
      group: 'ordre_primitif', name: 'Gardien', page: 80, minLevel: 1, prerequisite: '',
      description: 'Combattant chevronné, vous recevez la maîtrise des armes de guerre et la formation aux armures intermédiaires.',
      effects: [{ type: 'maitrise', kind: 'arme', key: 'Armes de guerre' }, { type: 'maitrise', kind: 'armure', key: 'Armures intermédiaires' }],
    },
    {
      group: 'ordre_primitif', name: 'Mage', page: 80, minLevel: 1, prerequisite: '',
      description:
        "Vous connaissez un sort mineur supplémentaire de la liste du Druide. De plus, votre lien mystique vous donne un bonus aux tests d'Intelligence (Arcanes ou Nature) égal à votre modificateur de Sagesse (minimum +1).",
    },
    {
      group: 'fureur_elementaire', name: 'Attaques primitives', page: 81, minLevel: 7, prerequisite: '',
      description:
        "Une fois à chacun de vos tours, quand vous touchez une créature avec un jet d'attaque fait avec une arme ou une attaque de Bête sous Forme sauvage, vous pouvez lui infliger 1d8 dégâts supplémentaires de feu, de foudre, de froid ou de tonnerre (au choix au moment de toucher).",
    },
    {
      group: 'fureur_elementaire', name: 'Incantation puissante', page: 81, minLevel: 7, prerequisite: '',
      description: 'Vous ajoutez votre modificateur de Sagesse aux dégâts de tout sort mineur de Druide.',
    },
  ],
};

// ------------------------------------------------------------------ Ensorceleur (MdJ 2024 p. 91-94)

// Options de Métamagie reçues : 2 au niveau 2, 2 de plus au niveau 10 et au niveau 17 (p. 92)
const metamagicChoices: TraitEffect[] = [[2, 2], [10, 2], [17, 2]].map(([level, count]) => ({
  type: 'choix',
  key: `metamagie_${level}`,
  label: `Options de Métamagie (niveau ${level})`,
  kind: 'option',
  optionGroup: 'metamagie',
  options: [],
  count,
  minLevel: level,
}));

const sorcererSpellsText = (table: string) =>
  `Quand vous atteignez un niveau d'Ensorceleur de la table ${table}, les sorts indiqués sont toujours préparés pour vous.`;

const ENSORCELEUR: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 97-98
    'Sorcellerie aberrante': {
      description:
        "Maniez des pouvoirs psioniques surnaturels. Une influence étrangère a enserré votre esprit de ses tentacules et vous a donné des pouvoirs psioniques, qui vous permettent de toucher l'esprit d'autrui et de modifier le monde autour de vous. Ferez-vous briller ce pouvoir comme un flambeau d'espoir, ou serez-vous la terreur de ceux qui ressentent vos coups de poignard mentaux ? L'énergie psionique peut vous venir d'un vent psychique du Plan Astral, ou d'une exposition à l'influence corruptrice du Royaume Lointain. Peut-être aussi vous a-t-on implanté un têtard de flagelleur mental dont la transformation en illithid a échoué, et qui vous a laissé ses pouvoirs psioniques. Quelle qu'en soit l'origine, ce pouvoir a embrasé votre esprit.",
      features: [
        {
          level: 3,
          name: 'Sorts psioniques',
          page: 97,
          description: [
            sorcererSpellsText('Sorts psioniques'),
            'Niveau 3. apaisement des émotions, détection des pensées, murmures dissonants, piqûre mentale, tentacules de Hadar',
            'Niveau 5. communication à distance, voracité de Hadar',
            "Niveau 7. convocation d'aberration, tentacules noirs d'Evard",
            'Niveau 9. lien télépathique de Rary, télékinésie',
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Apaisement des émotions', 'Détection des pensées', 'Murmures dissonants', 'Piqûre mentale', 'Tentacules de Hadar']],
            [5, ['Communication à distance', 'Voracité de Hadar']],
            [7, ["Convocation d'aberration", "Tentacules noirs d'Evard"]],
            [9, ['Lien télépathique de Rary', 'Télékinésie']],
          ]),
        },
        {
          level: 3,
          name: 'Discours télépathique',
          page: 97,
          description: [
            "Vous pouvez créer un lien télépathique entre votre esprit et celui d'autrui. Par une action Bonus, choisissez une créature que vous voyez à 9 m ou moins. Vous et elle pouvez communiquer par télépathie tant que la distance entre vous ne dépasse pas votre modificateur de Charisme multiplié par 1,5, en kilomètres (1,5 km au minimum). Pour se comprendre, chacun doit s'exprimer mentalement dans une langue que l'autre comprend.",
            "Le lien dure un nombre de minutes égal à votre niveau d'Ensorceleur. Il prend fin plus tôt si vous utilisez cette aptitude pour créer un lien avec une autre créature.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Défenses psychiques',
          page: 98,
          description: "Vous avez la Résistance aux dégâts psychiques, et l'Avantage aux jets de sauvegarde pour éviter les états Charmé et Effrayé ou y mettre fin.",
          effects: [
            { type: 'resistance', damage: 'psychiques' },
            { type: 'avantage_sauvegarde', against: 'Charmé' },
            { type: 'avantage_sauvegarde', against: 'Effrayé' },
          ],
        },
        {
          level: 6,
          name: 'Sorcellerie psionique',
          page: 98,
          description:
            "Quand vous lancez un sort du 1er niveau ou plus de vos Sorts psioniques, vous pouvez le lancer en dépensant un emplacement de sort comme d'habitude, ou en dépensant autant de points de Sorcellerie que le niveau du sort. Lancé avec des points de Sorcellerie, le sort ne demande aucune composante verbale ni somatique, ni aucune composante matérielle, sauf celles que le sort consume ou qui ont un coût indiqué.",
        },
        {
          level: 14,
          name: 'Révélation incarnée',
          page: 98,
          description: [
            "Vous pouvez libérer la vérité aberrante cachée en vous. Par une action Bonus, vous pouvez dépenser 1 point de Sorcellerie ou plus pour modifier magiquement votre corps pendant 10 minutes. Pour chaque point dépensé, vous recevez l'un des bénéfices suivants (au choix), jusqu'à la fin de la transformation.",
            "Adaptation aquatique. Vous avez une Vitesse de nage égale au double de votre Vitesse, et vous pouvez respirer sous l'eau. Des branchies vous poussent dans le cou ou derrière les oreilles, vos doigts deviennent palmés, ou il vous pousse une propulsion caudale.",
            "Déplacement sinueux. Votre corps et tout votre équipement deviennent souples et visqueux. Vous pouvez passer par un espace large d'à peine 2,5 cm, et vous pouvez dépenser 1,50 m de déplacement pour vous libérer de liens non magiques ou de l'état Agrippé.",
            "Perception de l'invisible. Vous voyez les créatures qui ont l'état Invisible à 18 m ou moins, sauf celles qui ont un Abri total. Vos yeux deviennent entièrement noirs ou se changent en vrilles sensorielles.",
            "Vol scintillant. Vous avez une Vitesse de vol égale à votre Vitesse, et vous pouvez faire du vol stationnaire. Quand vous volez, votre peau luit de mucus ou d'une lumière d'outre-monde.",
          ].join('\n'),
        },
        {
          level: 18,
          name: 'Distorsion implosive',
          page: 98,
          description: [
            "Vous pouvez créer une anomalie spatiale. Par l'action Magie, vous vous téléportez dans un espace inoccupé que vous voyez à 36 m ou moins. Juste après votre disparition, chaque créature à 9 m ou moins de l'espace que vous avez quitté fait un jet de sauvegarde de Force contre votre DD de sauvegarde des sorts. En cas d'échec, elle subit 3d10 dégâts de force et est attirée vers cet espace, jusqu'à l'espace inoccupé le plus proche. En cas de réussite, elle subit seulement la moitié des dégâts.",
            "Il faut ensuite terminer un Repos long, ou dépenser 5 points de Sorcellerie (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 98-99
    'Sorcellerie draconique': {
      description:
        "Respirez la magie des dragons. Votre magie innée est un don des dragons. Un ancien dragon proche de la mort vous a peut-être légué, à vous ou à un ancêtre, une partie de son pouvoir magique. Ou vous avez absorbé de la magie dans un lieu imprégné de puissance draconique. Peut-être avez-vous manipulé un trésor issu de l'antre d'un dragon et chargé de sa puissance. Ou bien vous avez un dragon pour ancêtre.",
      features: [
        {
          level: 3,
          name: 'Résistance draconique',
          page: 98,
          description: [
            "La magie qui vous habite se manifeste par des traits physiques venus de votre don draconique. Votre maximum de points de vie augmente de 3, puis de 1 de plus chaque fois que vous gagnez un autre niveau d'Ensorceleur.",
            "Certaines parties de votre corps sont aussi couvertes d'écailles de dragon. Tant que vous ne portez pas d'armure, votre classe d'armure de base est égale à 10 + vos modificateurs de Dextérité et de Charisme.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts draconiques',
          page: 98,
          description: [
            sorcererSpellsText('Sorts draconiques'),
            "Niveau 3. injonction, modification d'apparence, orbe chromatique, souffle du dragon",
            'Niveau 5. terreur, vol',
            'Niveau 7. charme-monstre, œil du mage',
            'Niveau 9. convocation de dragon, mythes et légendes',
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Injonction', "Modification d'apparence", 'Orbe chromatique', 'Souffle du dragon']],
            [5, ['Terreur', 'Vol']],
            [7, ['Charme-monstre', 'Œil du mage']],
            [9, ['Convocation de dragon', 'Mythes et légendes']],
          ]),
        },
        {
          level: 6,
          name: 'Affinité élémentaire',
          page: 98,
          description: [
            "Votre magie draconique a une affinité avec un type de dégâts associé aux dragons. Choisissez l'un de ces types : acide, feu, foudre, froid ou poison.",
            "Vous avez la Résistance à ce type de dégâts, et quand vous lancez un sort qui inflige des dégâts de ce type, vous pouvez ajouter votre modificateur de Charisme à un jet de dégâts de ce sort.",
          ].join('\n'),
          effects: [{ type: 'choix', key: 'affinite_elementaire', label: 'Affinité élémentaire : type de dégâts', kind: 'texte', options: ['acide', 'feu', 'foudre', 'froid', 'poison'], count: 1, minLevel: 6 }],
        },
        {
          level: 14,
          name: 'Ailes draconiques',
          page: 98,
          description: [
            "Par une action Bonus, vous pouvez faire pousser des ailes de dragon dans votre dos. Elles durent 1 heure, ou jusqu'à ce que vous les révoquiez (sans action). Pendant cette durée, vous avez une Vitesse de vol de 18 m.",
            "Il faut ensuite terminer un Repos long, ou dépenser 3 points de Sorcellerie (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
        {
          level: 18,
          name: 'Compagnon draconique',
          page: 99,
          description: [
            "Vous pouvez lancer convocation de dragon sans composante matérielle. Vous pouvez aussi le lancer une fois sans dépenser d'emplacement de sort, et vous récupérez cette possibilité en terminant un Repos long.",
            "Chaque fois que vous commencez à lancer ce sort, vous pouvez le modifier pour qu'il ne demande pas de Concentration. Sa durée devient alors 1 minute pour cette incantation.",
          ].join('\n'),
          effects: [{ type: 'sort', spell: 'Convocation de dragon', alwaysPrepared: true, freeCast: 'repos_long', abilityChoice: null, ability: null, minLevel: 18 }],
        },
      ],
    },
    // MdJ 2024 p. 99-100
    'Sorcellerie mécanique': {
      description:
        "Canalisez les forces cosmiques de l'ordre. La force cosmique de l'ordre vous a investi de magie. Ce pouvoir vient de Méchanus ou d'un royaume semblable : un plan d'existence entièrement régi par l'efficacité mécanique. Vous ou un de vos ancêtres avez pu être mêlé aux machinations des modrons, les habitants ordonnés de Méchanus. Peut-être votre ancêtre a-t-il même participé à la Grande marche des modrons. Quelle que soit son origine, ce pouvoir de l'ordre peut sembler étrange aux autres, mais pour vous, il fait partie d'un vaste et glorieux système.",
      features: [
        {
          level: 3,
          name: 'Équilibre restauré',
          page: 99,
          description: [
            "Votre lien avec le plan de l'ordre absolu vous permet de corriger les moments chaotiques. Quand une créature que vous voyez à 18 m ou moins est sur le point de lancer un d20 avec l'Avantage ou le Désavantage, vous pouvez utiliser votre Réaction pour que ce jet n'ait ni l'Avantage ni le Désavantage.",
            "Vous pouvez utiliser cette aptitude autant de fois que votre modificateur de Charisme (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts mécaniques',
          page: 99,
          description: [
            sorcererSpellsText('Sorts mécaniques'),
            'Niveau 3. aide, alarme, protection contre le mal et le bien, restauration partielle',
            "Niveau 5. dissipation de la magie, protection contre l'énergie",
            "Niveau 7. convocation d'artificiel, liberté de mouvement",
            'Niveau 9. mur de force, restauration suprême',
            "Vous pouvez aussi consulter la table Manifestations de l'ordre pour choisir (ou tirer au hasard) la façon dont votre lien avec l'ordre se manifeste quand vous lancez un sort d'Ensorceleur (1d6) : 1 des rouages spectraux flottent dans votre dos ; 2 les aiguilles d'une horloge tournent dans vos yeux ; 3 votre peau émet un éclat cuivré ; 4 des équations et des formes géométriques parcourent votre corps ; 5 votre focaliseur d'incantation prend un instant la forme d'un mécanisme complexe de taille TP ; 6 vous-même et les créatures affectées par votre magie entendez un cliquetis de rouages ou le tintement d'une horloge.",
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Aide', 'Alarme', 'Protection contre le mal et le bien', 'Restauration partielle']],
            [5, ['Dissipation de la magie', "Protection contre l'énergie"]],
            [7, ["Convocation d'artificiel", 'Liberté de mouvement']],
            [9, ['Mur de force', 'Restauration suprême']],
          ]),
        },
        {
          level: 6,
          name: 'Bastion de loi',
          page: 100,
          description: [
            "Vous pouvez puiser dans la grande équation de l'existence pour donner à une créature un bouclier chatoyant d'ordre. Par l'action Magie, vous pouvez dépenser de 1 à 5 points de Sorcellerie pour créer une protection magique autour de vous ou d'une autre créature que vous voyez à 9 m ou moins. Cette protection est représentée par autant de d8 que de points de Sorcellerie dépensés. Quand la créature protégée subit des dégâts, elle peut dépenser un ou plusieurs de ces dés, les lancer et réduire les dégâts du total.",
            "La protection dure jusqu'à ce que vous terminiez un Repos long, ou jusqu'à ce que vous réutilisiez cette aptitude.",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Transe harmonique',
          page: 100,
          description: [
            "Vous pouvez accorder votre conscience aux calculs infinis de Méchanus. Par une action Bonus, vous entrez dans cet état pendant 1 minute. Pendant cette durée, les jets d'attaque contre vous ne peuvent pas avoir l'Avantage, et quand vous faites un Test d20, vous pouvez considérer un résultat de 9 ou moins au d20 comme un 10.",
            "Il faut ensuite terminer un Repos long, ou dépenser 5 points de Sorcellerie (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
        {
          level: 18,
          name: 'Chevauchée mécanique',
          page: 100,
          description: [
            "Vous convoquez un instant les esprits de l'ordre pour corriger le désordre autour de vous. Par l'action Magie, vous convoquez ces esprits dans un Cube de 9 m qui émane de vous. Ils ressemblent à des modrons ou à d'autres Artificiels de votre choix. Ils sont intangibles et invulnérables, et produisent les effets suivants dans le Cube avant de disparaître. Il faut ensuite terminer un Repos long, ou dépenser 7 points de Sorcellerie (sans action), pour réutiliser cette aptitude.",
            "Guérison. Les esprits rendent au plus 100 points de vie, répartis comme vous le voulez entre les créatures de votre choix dans le Cube.",
            "Réparation. Tous les objets endommagés entièrement dans le Cube sont instantanément réparés.",
            "Dissipation. Tout sort du 6e niveau ou moins prend fin sur les créatures et les objets de votre choix dans le Cube.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 101-103
    'Sorcellerie sauvage': {
      description:
        "Libérez la magie du chaos. Votre magie innée vient des forces du chaos qui sous-tendent l'ordre de la création. Vous ou un de vos ancêtres avez pu être exposé à de la magie brute, peut-être par un portail planaire vers les Limbes ou les Plans Élémentaires. Ou vous avez reçu la bénédiction d'une fée ou d'un démon. Ou bien votre magie est un coup du sort, sans cause apparente. Quelle qu'en soit l'origine, cette magie bouillonne en vous, prête à s'échapper.",
      features: [
        {
          level: 3,
          name: 'Bouffée de Sorcellerie sauvage',
          page: 101,
          description: [
            "Vos incantations peuvent libérer des vagues de magie indomptée. Une fois par tour, juste après avoir lancé un sort d'Ensorceleur avec un emplacement de sort, vous pouvez lancer 1d20. Sur un 20, lancez un dé sur la table Bouffée de Sorcellerie sauvage pour créer un effet magique.",
            "Si cet effet magique est un sort, il est trop sauvage pour être modifié par votre Métamagie.",
            "Table Bouffée de Sorcellerie sauvage (1d100, MdJ 2024 p. 102-103) : 01-04 relancez sur cette table au début de chacun de vos tours pendant 1 minute (en ignorant ce résultat) ; 05-08 une créature Amicale envers vous apparaît dans un espace inoccupé au hasard à 18 m ou moins, sous le contrôle du MJ, et disparaît au bout d'1 minute (1d4 : 1 modron duodrone, 2 flumph, 3 modron monodrone, 4 licorne) ; 09-12 pendant 1 minute, vous récupérez 5 points de vie au début de chacun de vos tours ; 13-16 les créatures ont le Désavantage au jet de sauvegarde contre le prochain sort à jet de sauvegarde que vous lancez dans la minute ; 17-20 un effet dure 1 minute sauf indication contraire (1d8 : 1 une douce musique éthérée que vous et les créatures à 1,50 m ou moins entendez ; 2 votre taille augmente d'une catégorie ; 3 une longue barbe de plumes vous pousse jusqu'à ce que vous éternuiez, puis les plumes explosent ; 4 vous criez quand vous parlez ; 5 des papillons illusoires voltigent dans un rayon de 3 m ; 6 un œil apparaît sur votre front et vous donne l'Avantage aux tests de Sagesse (Perception) ; 7 des bulles roses sortent de votre bouche quand vous parlez ; 8 votre peau devient bleu vif pendant 24 heures ou jusqu'à délivrance des malédictions) ; 21-24 pendant 1 minute, vos sorts au temps d'incantation d'une action se lancent par une action Bonus ; 25-28 vous êtes transporté sur le Plan Astral jusqu'à la fin de votre tour suivant, puis revenez dans votre espace ou l'espace inoccupé le plus proche ; 29-32 la prochaine fois que vous lancez un sort à dégâts dans la minute, chaque dé de dégâts donne son maximum ; 33-36 vous avez la Résistance à tous les dégâts pendant 1 minute ; 37-40 vous devenez une plante en pot jusqu'au début de votre tour suivant (Neutralisé, Vulnérabilité à tous les dégâts ; à 0 point de vie, le pot se brise et vous reprenez votre forme) ; 41-44 pendant 1 minute, vous pouvez vous téléporter d'au plus 6 m par une action Bonus à chacun de vos tours ; 45-48 vous et jusqu'à trois créatures de votre choix à 9 m ou moins avez l'état Invisible pendant 1 minute (fin pour une créature juste après qu'elle attaque, inflige des dégâts ou lance un sort) ; 49-52 un bouclier spectral flotte près de vous pendant 1 minute : +2 à la CA et immunité contre projectile magique ; 53-56 vous pouvez faire une action de plus à ce tour ; 57-60 vous lancez un sort au hasard, sans Concentration, pour toute sa durée (1d10 : 1 confusion ; 2 boule de feu ; 3 nappe de brouillard ; 4 vol sur une créature au hasard à 18 m ou moins ; 5 graisse ; 6 lévitation sur vous ; 7 projectile magique du 5e niveau ; 8 image miroir ; 9 métamorphose sur vous, en chèvre si vous ratez le jet de sauvegarde ; 10 détection de l'invisibilité) ; 61-64 pendant 1 minute, tout objet inflammable non magique que vous touchez et que personne ne porte prend feu, subit 1d4 dégâts de feu et brûle ; 65-68 si vous mourez dans l'heure, vous revenez aussitôt à la vie comme par réincarnation ; 69-72 vous avez l'état Effrayé jusqu'à la fin de votre tour suivant (le MJ choisit la source) ; 73-76 vous vous téléportez d'au plus 18 m dans un espace inoccupé que vous voyez ; 77-80 une créature au hasard à 18 m ou moins a l'état Empoisonné pendant 1d4 heures ; 81-84 vous émettez une Lumière vive sur 9 m pendant 1 minute, et toute créature qui termine son tour à 1,50 m ou moins de vous a l'état Aveuglé jusqu'à la fin de son tour suivant ; 85-88 jusqu'à trois créatures de votre choix que vous voyez à 9 m ou moins subissent 1d10 dégâts nécrotiques, et vous récupérez autant de points de vie que le total ; 89-92 jusqu'à trois créatures de votre choix que vous voyez à 9 m ou moins subissent 4d10 dégâts de foudre ; 93-96 vous et toutes les créatures à 9 m ou moins avez la Vulnérabilité aux dégâts perforants pendant 1 minute ; 97-00 lancez 1d6 : 1 vous récupérez 2d10 points de vie ; 2 un allié de votre choix à 90 m ou moins récupère 2d10 points de vie ; 3 vous récupérez votre emplacement de sort dépensé du plus bas niveau ; 4 un allié de votre choix à 90 m ou moins récupère son emplacement de sort dépensé du plus bas niveau ; 5 vous récupérez tous vos points de Sorcellerie dépensés ; 6 tous les effets du résultat 17-20 vous affectent en même temps.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Marée du chaos',
          page: 101,
          description: [
            "Vous pouvez manipuler le chaos pour vous donner l'Avantage à un Test d20, avant de lancer le d20. Il faut ensuite lancer un sort d'Ensorceleur avec un emplacement de sort, ou terminer un Repos long, pour réutiliser cette aptitude.",
            "Si vous lancez un sort d'Ensorceleur avec un emplacement de sort avant d'avoir terminé un Repos long, vous lancez automatiquement un dé sur la table Bouffée de Sorcellerie sauvage.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Comme par hasard',
          page: 101,
          description:
            "Vous pouvez infléchir le destin grâce à votre magie sauvage. Juste après qu'une autre créature que vous voyez a lancé le d20 d'un Test d20, vous pouvez utiliser votre Réaction et dépenser 1 point de Sorcellerie pour lancer 1d4 et appliquer le résultat comme bonus ou comme malus (au choix) au jet de d20.",
        },
        {
          level: 14,
          name: 'Chaos contrôlé',
          page: 101,
          description:
            "Vous maîtrisez un peu les bouffées de votre magie sauvage. Chaque fois que vous lancez un dé sur la table Bouffée de Sorcellerie sauvage, vous pouvez en lancer deux et utiliser l'un ou l'autre résultat.",
        },
        {
          level: 18,
          name: 'Bouffée domptée',
          page: 101,
          description: [
            "Juste après avoir lancé un sort d'Ensorceleur avec un emplacement de sort, vous pouvez créer un effet de votre choix de la table Bouffée de Sorcellerie sauvage au lieu de lancer le dé. Vous pouvez choisir n'importe quel effet de la table sauf la dernière ligne ; si l'effet choisi demande un jet, vous devez le faire.",
            "Il faut ensuite terminer un Repos long pour réutiliser cette aptitude.",
          ].join('\n'),
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: 'Sorts',
      page: 91,
      description: [
        "Vous lancez vos sorts en puisant dans votre magie innée (règles d'incantation au chapitre 7), pris dans la liste Sorts d'Ensorceleur.",
        "Sorts mineurs. Vous connaissez quatre sorts mineurs d'Ensorceleur de votre choix (éruption ensorcelée, lumière, poigne électrique et prestidigitation sont recommandés). À chaque niveau d'Ensorceleur, vous pouvez remplacer un sort mineur de cette aptitude par un autre sort mineur d'Ensorceleur. Vous en apprenez un de plus aux niveaux 4 et 10 (colonne Sorts mineurs).",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
        "Sorts préparés du 1er niveau et plus. Au départ, deux sorts du 1er niveau d'Ensorceleur (détection de la magie et mains brûlantes sont recommandés). Le nombre suit la colonne Sorts préparés : à chaque augmentation, ajoutez des sorts d'Ensorceleur d'un niveau pour lequel vous avez des emplacements. Un Ensorceleur de niveau 3, par exemple, a six sorts du 1er ou du 2e niveau, répartis à son gré.",
        "Les sorts toujours préparés que donne une autre aptitude d'Ensorceleur ne comptent pas dans ce nombre, mais sont des sorts d'Ensorceleur pour vous.",
        "Modification des sorts préparés. À chaque niveau d'Ensorceleur, vous pouvez remplacer un sort de votre liste par un autre sort d'Ensorceleur pour lequel vous avez au moins un emplacement.",
        "Caractéristique d'incantation. Charisme.",
        "Focaliseur d'incantation. Un focaliseur arcanique.",
      ].join('\n'),
    },
    {
      level: 1,
      name: 'Sorcellerie innée',
      page: 92,
      description: [
        "Un événement de votre passé vous a laissé une marque indélébile et fait éclore une magie bouillonnante. Par une action Bonus, vous pouvez libérer cette magie pendant 1 minute ; pendant ce temps :",
        "Le DD de sauvegarde de vos sorts d'Ensorceleur augmente de 1.",
        "Vous avez l'Avantage aux jets d'attaque des sorts d'Ensorceleur que vous lancez.",
        "Vous pouvez utiliser cette aptitude deux fois, et vous récupérez les utilisations en terminant un Repos long.",
      ].join('\n'),
    },
    {
      level: 2,
      name: 'Métamagie',
      page: 92,
      description: [
        "La magie qui bouillonne en vous vous permet de modifier vos sorts selon les besoins : vous recevez deux options de Métamagie au choix, parmi les Options de Métamagie. Elles vous permettent de modifier un sort au moment de le lancer, en dépensant leur coût en points de Sorcellerie.",
        "Vous ne pouvez appliquer qu'une option de Métamagie à un même sort, sauf si l'option dit le contraire.",
        "À chaque niveau d'Ensorceleur, vous pouvez remplacer une de vos options de Métamagie par une autre que vous ne connaissez pas. Vous recevez deux options de plus au niveau 10 d'Ensorceleur, et deux de plus au niveau 17.",
      ].join('\n'),
      effects: metamagicChoices,
    },
    {
      level: 2,
      name: 'Réserve arcanique',
      page: 92,
      description: [
        "Vous pouvez puiser dans la réserve de magie qui sommeille en vous. Elle se mesure en points de Sorcellerie, qui servent à créer divers effets magiques.",
        "Vous avez 2 points de Sorcellerie, et davantage à plus haut niveau (colonne Points de Sorcellerie). Vous ne pouvez pas avoir plus de points que ce qu'indique la table pour votre niveau. Vous récupérez tous les points dépensés en terminant un Repos long.",
        "Vos points de Sorcellerie servent aux options ci-dessous et à d'autres aptitudes, comme la Métamagie.",
        "Conversion d'emplacements de sort en points de Sorcellerie. Vous pouvez dépenser un emplacement de sort pour recevoir autant de points de Sorcellerie que son niveau (sans action).",
        "Création d'emplacements de sort. Par une action Bonus, vous pouvez transformer des points de Sorcellerie non dépensés en un emplacement de sort. La table Création d'emplacements de sort donne le coût selon le niveau de l'emplacement, et le niveau d'Ensorceleur minimum pour le créer : niveau 1 pour 2 points (Ensorceleur 2), niveau 2 pour 3 points (Ensorceleur 3), niveau 3 pour 5 points (Ensorceleur 5), niveau 4 pour 6 points (Ensorceleur 7), niveau 5 pour 7 points (Ensorceleur 9). Vous ne pouvez pas créer d'emplacement au-dessus du 5e niveau.",
        "Tout emplacement créé ainsi disparaît quand vous terminez un Repos long.",
      ].join('\n'),
      // MdJ 2024 p. 92 : colonne Points de Sorcellerie (2 au niveau 2, puis le niveau d'Ensorceleur)
      effects: [scale('Points de Sorcellerie', [[1, '—'], ...Array.from({ length: 19 }, (_, i): [number, string] => [i + 2, String(i + 2)])])],
    },
    {
      level: 3,
      name: "Sous-classe d'Ensorceleur",
      page: 93,
      description:
        "Vous choisissez une sous-classe d'Ensorceleur : Sorcellerie aberrante, Sorcellerie draconique, Sorcellerie mécanique ou Sorcellerie sauvage. Elle vous donne des aptitudes à certains niveaux d'Ensorceleur, jusqu'à votre niveau actuel.",
    },
    ...ASI("d'Ensorceleur", [4, 8, 12, 16], 93),
    {
      level: 5,
      name: 'Restauration ensorcelée',
      page: 93,
      description:
        "En terminant un Repos court, vous récupérez des points de Sorcellerie dépensés, jusqu'à la moitié de votre niveau d'Ensorceleur (arrondie à l'inférieur). Il faut ensuite terminer un Repos long pour recommencer.",
    },
    {
      level: 7,
      name: 'Sorcellerie incarnée',
      page: 93,
      description:
        "S'il ne vous reste aucune utilisation de Sorcellerie innée, vous pouvez dépenser 2 points de Sorcellerie pour l'activer par une action Bonus.\nDe plus, tant que Sorcellerie innée est active, vous pouvez utiliser jusqu'à deux de vos options de Métamagie sur chaque sort que vous lancez.",
    },
    EPIC(93, 'Faveur de déplacement dimensionnel'),
    {
      level: 20,
      name: 'Apothéose arcanique',
      page: 93,
      description: 'Tant que Sorcellerie innée est active, vous pouvez utiliser une option de Métamagie à chacun de vos tours sans dépenser de points de Sorcellerie.',
    },
  ],
  // Options de Métamagie (MdJ 2024 p. 93-94), dans l'ordre du livre
  options: (
    [
      ['Sort accéléré', 93, 'Coût : 2 points de Sorcellerie.\nQuand vous lancez un sort dont le temps d\'incantation est 1 action, vous pouvez dépenser 2 points de Sorcellerie pour que ce temps devienne 1 action Bonus pour cette incantation. Impossible si vous avez déjà lancé un sort du 1er niveau ou plus pendant ce tour ; et après avoir modifié un sort ainsi, vous ne pouvez plus lancer de sort du 1er niveau ou plus pendant ce tour.'],
      ['Sort ample', 93, "Coût : 1 point de Sorcellerie.\nQuand vous lancez un sort d'une portée de 1,50 m ou plus, vous pouvez dépenser 1 point de Sorcellerie pour doubler sa portée. Pour un sort de portée « contact », 1 point de Sorcellerie fait passer sa portée à 9 m."],
      ['Sort chercheur', 93, "Coût : 1 point de Sorcellerie.\nSi vous ratez un jet d'attaque de sort, vous pouvez dépenser 1 point de Sorcellerie pour relancer le d20 ; le nouveau résultat s'applique.\nVous pouvez utiliser Sort chercheur même si vous avez déjà utilisé une autre option de Métamagie pour ce sort."],
      ['Sort étendu', 94, "Coût : 1 point de Sorcellerie.\nQuand vous lancez un sort d'une durée de 1 minute ou plus, vous pouvez dépenser 1 point de Sorcellerie pour doubler sa durée, jusqu'à 24 heures au plus.\nSi le sort demande la Concentration, vous avez l'Avantage à tous vos jets de sauvegarde pour la maintenir."],
      ['Sort intensifié', 94, "Coût : 2 points de Sorcellerie.\nQuand vous lancez un sort qui impose un jet de sauvegarde à une créature, vous pouvez dépenser 2 points de Sorcellerie pour qu'une cible du sort ait le Désavantage à ses jets de sauvegarde contre ce sort."],
      ['Sort jumeau', 94, "Coût : 1 point de Sorcellerie.\nQuand vous lancez un sort qui peut, avec un emplacement de niveau supérieur, cibler une créature de plus (comme charme-personne), vous pouvez dépenser 1 point de Sorcellerie pour augmenter de 1 le niveau effectif du sort."],
      ['Sort prévenant', 94, "Coût : 1 point de Sorcellerie.\nQuand vous lancez un sort qui impose un jet de sauvegarde à d'autres créatures, vous pouvez dépenser 1 point de Sorcellerie et désigner jusqu'à autant de ces créatures que votre modificateur de Charisme (une au minimum). Elles réussissent automatiquement leur jet de sauvegarde contre le sort, et ne subissent aucun dégât s'il en infligeait la moitié en cas de réussite."],
      ['Sort renforcé', 94, "Coût : 1 point de Sorcellerie.\nQuand vous lancez les dégâts d'un sort, vous pouvez dépenser 1 point de Sorcellerie pour relancer autant de dés de dégâts que votre modificateur de Charisme (un au minimum) ; les nouveaux résultats s'appliquent.\nVous pouvez utiliser Sort renforcé même si vous avez déjà utilisé une autre option de Métamagie pour ce sort."],
      ['Sort subtil', 94, "Coût : 1 point de Sorcellerie.\nQuand vous lancez un sort, vous pouvez dépenser 1 point de Sorcellerie pour le lancer sans ses composantes verbale, somatique ou matérielle, sauf les composantes matérielles consumées par le sort ou dont le coût est indiqué."],
      ['Sort transmuté', 94, "Coût : 1 point de Sorcellerie.\nQuand vous lancez un sort qui inflige des dégâts d'un type de cette liste, vous pouvez dépenser 1 point de Sorcellerie pour les changer en un autre type de la liste : acide, feu, foudre, froid, poison, tonnerre."],
    ] as [string, number, string][]
  ).map(([name, page, description]) => ({ group: 'metamagie', name, page, minLevel: 2, prerequisite: '', description })),
};

// ------------------------------------------------------------------ Guerrier (MdJ 2024 p. 105-106)

const GUERRIER: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 107-108
    Champion: {
      description:
        "Visez l'excellence physique au combat. Un Champion cherche à tirer le meilleur parti de ses qualités martiales au service obstiné de la victoire. Les Champions conjuguent entraînement draconien et condition physique d'exception pour asséner des coups dévastateurs et endurer les périls, et enfin en récolter les lauriers. Qu'ils s'engagent dans une épreuve purement physique ou une bataille sanguinaire, ils n'ont qu'un objectif : le triomphe.",
      features: [
        {
          level: 3,
          name: 'Athlète accompli',
          page: 107,
          description: [
            "Grâce à vos qualités athlétiques, vous avez l'Avantage aux jets d'Initiative et aux tests de Force (Athlétisme).",
            "De plus, juste après avoir obtenu un Coup critique, vous pouvez vous déplacer d'au plus la moitié de votre Vitesse sans provoquer d'attaques d'opportunité.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Critique amélioré',
          page: 107,
          description: "Vos jets d'attaque avec des armes et à mains nues obtiennent un Coup critique sur un résultat de 19 ou 20 au d20.",
        },
        {
          level: 7,
          name: 'Style de combat supplémentaire',
          page: 107,
          description: 'Vous recevez un autre don de Style de combat de votre choix.',
          effects: [{ type: 'choix', key: 'style_combat_champion', label: 'Autre don de Style de combat', kind: 'don', options: [], count: 1, grants: 'don', featCategory: 'style_combat', minLevel: 7 }],
        },
        {
          level: 10,
          name: "Héros du champ d'honneur",
          page: 107,
          description: "Le frisson des batailles vous porte vers la victoire. En combat, vous recevez l'Inspiration héroïque chaque fois que vous commencez votre tour sans l'avoir.",
        },
        {
          level: 15,
          name: 'Critique supérieur',
          page: 107,
          description: "Vos jets d'attaque avec des armes et à mains nues obtiennent un Coup critique sur un résultat de 18, 19 ou 20 au d20.",
        },
        {
          level: 18,
          name: 'Survivant',
          page: 107,
          description: [
            "Vous atteignez le summum de l'endurance martiale, ce qui vous donne les bénéfices suivants.",
            "Résilience héroïque. Au début de chacun de vos tours, si vous êtes En péril et avez au moins 1 point de vie, vous récupérez 5 + votre modificateur de Constitution points de vie.",
            "Trompe-la-mort. Vous avez l'Avantage aux jets de sauvegarde contre la mort. De plus, quand vous obtenez 18 ou 19 à un jet de sauvegarde contre la mort, vous en tirez les mêmes bénéfices que sur un 20.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 108-110
    'Chevalier occulte': {
      description:
        "Étayez vos aptitudes martiales de magie arcanique. Le Chevalier occulte conjugue l'étude de la magie aux talents martiaux propres à tous les Guerriers. Ses sorts complètent et élargissent sa palette martiale, en renforçant son armure et en lui permettant d'affronter explosivement et de front de nombreux ennemis.",
      features: [
        {
          level: 3,
          name: 'Arme occulte',
          page: 108,
          description: [
            "Vous apprenez un rituel qui forge un lien magique entre une arme et vous. Ce rituel dure 1 heure et peut se faire pendant un Repos court. L'arme doit rester à portée de main pendant tout le rituel, à la fin duquel vous touchez l'arme pour forger le lien. Le rituel échoue si un autre Guerrier est déjà lié à l'arme, ou si l'arme est un objet magique avec lequel quelqu'un est harmonisé.",
            "Une fois lié à une arme, vous ne pouvez plus être désarmé de celle-ci, sauf si vous avez l'état Neutralisé. Si elle est sur le même plan d'existence que vous, vous pouvez la convoquer par une action Bonus : elle se téléporte aussitôt dans votre main.",
            "Vous pouvez être lié ainsi à deux armes à la fois, mais vous ne pouvez en convoquer qu'une par action Bonus. Si vous tentez de vous lier à une troisième arme, vous devez rompre le lien avec l'une des deux autres.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts',
          page: 108,
          description: [
            "Vous avez appris à lancer des sorts (règles d'incantation au chapitre 7), pris dans la liste des sorts du Magicien.",
            "Sorts mineurs. Vous connaissez deux sorts mineurs de Magicien de votre choix (poigne électrique et rayon de givre sont recommandés). À chaque niveau de Guerrier, vous pouvez remplacer l'un d'eux par un autre sort mineur de Magicien. Au niveau 10 de Guerrier, vous apprenez un autre sort mineur de Magicien de votre choix.",
            "Emplacements de sort. La table Sorts du Chevalier occulte indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
            "Sorts préparés du 1er niveau et plus. Au départ, trois sorts du 1er niveau de la liste du Magicien (bouclier, mains brûlantes et saut sont recommandés). Le nombre suit la colonne Sorts préparés de la table ; chaque sort doit être d'un niveau pour lequel vous avez des emplacements (au niveau 7, par exemple, cinq sorts de Magicien du 1er ou du 2e niveau).",
            "Modification des sorts préparés. À chaque niveau de Guerrier, vous pouvez remplacer un sort de votre liste par un autre sort de Magicien pour lequel vous avez au moins un emplacement.",
            "Caractéristique d'incantation. L'Intelligence.",
            "Focaliseur d'incantation. Un focaliseur arcanique.",
            "Table Sorts du Chevalier occulte (MdJ 2024 p. 109), voir « Selon le livre » dans les sorts de la fiche.",
          ].join('\n'),
        },
        {
          level: 7,
          name: 'Magie de guerre',
          page: 110,
          description: "Quand vous faites l'action Attaque à votre tour, vous pouvez remplacer l'une des attaques par l'incantation d'un de vos sorts mineurs de Magicien dont le temps d'incantation est d'une action.",
        },
        {
          level: 10,
          name: 'Fragilisation occulte',
          page: 110,
          description: "Vous apprenez à frapper l'ennemi de façon à l'exposer à vos sorts. Quand vous touchez une créature avec une attaque d'arme, elle a le Désavantage au prochain jet de sauvegarde qu'elle fait contre un sort que vous lancez avant la fin de votre tour suivant.",
        },
        {
          level: 15,
          name: 'Charge arcanique',
          page: 110,
          description: "Quand vous utilisez Fougue, vous pouvez vous téléporter dans un espace inoccupé que vous voyez à 9 m ou moins. Vous pouvez vous téléporter avant ou après l'action supplémentaire.",
        },
        {
          level: 18,
          name: 'Magie de guerre améliorée',
          page: 110,
          description: "Quand vous faites l'action Attaque à votre tour, vous pouvez remplacer deux des attaques par l'incantation d'un de vos sorts de Magicien du 1er ou du 2e niveau dont le temps d'incantation est d'une action.",
        },
      ],
    },
    // MdJ 2024 p. 110-112
    'Maître de guerre': {
      description:
        "Maîtrisez des manœuvres de combat élaborées. Les Maîtres de guerre étudient l'art de la bataille en s'inspirant des techniques martiales transmises au fil des générations. Les plus accomplis d'entre eux conjuguent des compétences martiales de pointe et une connaissance académique de l'histoire, de la théorie et des arts.",
      features: [
        {
          level: 3,
          name: 'Disciple martial',
          page: 110,
          description: "Vous recevez la maîtrise d'un type d'outils d'artisan de votre choix, et celle d'une compétence de votre choix parmi celles proposées aux Guerriers au niveau 1.",
          effects: [
            { type: 'choix', key: 'disciple_outil', label: "Disciple martial : outils d'artisan", kind: 'outil', options: [], count: 1, grants: 'maitrise', minLevel: 3 },
            {
              type: 'choix', key: 'disciple_competence', label: 'Disciple martial : compétence', kind: 'competence',
              // MdJ 2024 p. 105 : compétences proposées aux Guerriers
              options: ['acrobatics', 'athletics', 'animalHandling', 'history', 'insight', 'intimidation', 'perception', 'persuasion', 'survival'],
              count: 1, grants: 'maitrise', minLevel: 3,
            },
          ],
        },
        {
          level: 3,
          name: 'Supériorité martiale',
          page: 110,
          description: [
            "Votre expérience du champ de bataille a affiné vos techniques de combat. Vous apprenez des manœuvres alimentées par des dés spéciaux, les dés de Supériorité.",
            "Manœuvres. Vous apprenez trois manœuvres de votre choix parmi les Options de manœuvre ci-dessous. Beaucoup d'entre elles améliorent vos attaques. Vous ne pouvez pas utiliser plus d'une manœuvre par attaque. Vous apprenez deux autres manœuvres de votre choix aux niveaux 7, 10 et 15 de Guerrier. À chacun de ces niveaux, vous pouvez aussi remplacer une manœuvre connue par une autre.",
            "Dés de Supériorité. Vous avez quatre dés de Supériorité, des d8. Un dé de Supériorité est dépensé quand vous l'utilisez. Vous récupérez tous vos dés de Supériorité dépensés en terminant un Repos court ou long. Vous en recevez un de plus au niveau 7 de Guerrier (cinq au total), puis un autre au niveau 15 (six).",
            "Jets de sauvegarde. Si une manœuvre demande un jet de sauvegarde, le DD est égal à 8 + votre modificateur de Force ou de Dextérité (au choix) + votre bonus de maîtrise.",
          ].join('\n'),
          effects: [
            scale('Dés de Supériorité', [[3, '4d8'], [7, '5d8'], [10, '5d10'], [15, '6d10'], [18, '6d12']]),
            ...[[3, 3], [7, 2], [10, 2], [15, 2]].map(([level, count]): TraitEffect => ({
              type: 'choix', key: `manoeuvres_${level}`, label: level === 3 ? 'Manœuvres (3)' : `Manœuvres du niveau ${level} (2)`,
              kind: 'option', optionGroup: 'manoeuvre', options: [], count, minLevel: level,
            })),
          ],
        },
        {
          level: 7,
          name: "Observation de l'ennemi",
          page: 111,
          description: [
            "Par une action Bonus, vous pouvez discerner les forces et faiblesses d'une créature que vous voyez à 9 m ou moins : vous savez si elle a des Immunités, des Résistances ou des Vulnérabilités, et à quoi elles s'appliquent.",
            "Il faut ensuite terminer un Repos long pour réutiliser cette aptitude. Vous pouvez aussi en récupérer l'usage en dépensant un dé de Supériorité (sans action).",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Supériorité martiale améliorée',
          page: 111,
          description: 'Vos dés de Supériorité deviennent des d10.',
        },
        {
          level: 15,
          name: 'Implacable',
          page: 111,
          description: "Une fois par tour, quand vous utilisez une manœuvre, vous pouvez lancer 1d8 et utiliser le résultat au lieu de dépenser un dé de Supériorité.",
        },
        {
          level: 18,
          name: 'Supériorité martiale ultime',
          page: 111,
          description: 'Vos dés de Supériorité deviennent des d12.',
        },
      ],
    },
    // MdJ 2024 p. 112-113
    'Soldat psi': {
      description:
        "Renforcez votre puissance physique de pouvoirs psioniques. Le Soldat psi éveille les pouvoirs insoupçonnés de son esprit pour renforcer ses aptitudes physiques. Il insuffle ce pouvoir psionique à ses coups, et en tire de redoutables énergies télékinétiques et des barrières de force mentale.",
      features: [
        {
          level: 3,
          name: 'Pouvoir psionique',
          page: 112,
          description: [
            "Vous avez en vous une source d'énergie psionique, représentée par vos dés d'Énergie psionique, qui alimentent les pouvoirs de cette sous-classe. La table Dés d'Énergie psionique du Soldat psi indique la taille et le nombre de ces dés selon votre niveau de Guerrier : d6 ×4 au niveau 3, d8 ×6 au 5, d8 ×8 au 9, d10 ×8 au 11, d10 ×10 au 13, d12 ×12 au 17.",
            "Les aptitudes de cette sous-classe qui utilisent des dés d'Énergie psionique n'utilisent que ceux de cette sous-classe. Certains pouvoirs dépensent un dé d'Énergie psionique, comme indiqué dans leur description : vous ne pouvez pas les utiliser si tous vos dés sont dépensés.",
            "Vous récupérez un dé d'Énergie psionique dépensé quand vous terminez un Repos court, et tous quand vous terminez un Repos long.",
            "Champ protecteur. Quand vous-même ou une créature que vous voyez à 9 m ou moins subissez des dégâts, vous pouvez utiliser votre Réaction pour dépenser un dé d'Énergie psionique, le lancer et réduire les dégâts du résultat + votre modificateur d'Intelligence (réduction minimale de 1) : un écran fugace de force télékinétique apparaît.",
            "Frappe psionique. Vous pouvez charger vos armes de force psionique. Une fois à chacun de vos tours, juste après avoir touché une cible à 9 m ou moins avec une attaque et lui avoir infligé des dégâts avec une arme, vous pouvez dépenser un dé d'Énergie psionique, le lancer et infliger à la cible autant de dégâts de force que le résultat + votre modificateur d'Intelligence.",
            "Déplacement télékinétique. Vous pouvez déplacer un objet ou une créature par l'esprit. Par l'action Magie, choisissez une cible que vous voyez à 9 m ou moins : un objet non porté de taille G ou inférieure, ou une créature consentante autre que vous. Vous téléportez la cible dans un espace inoccupé que vous voyez à 9 m ou moins de sa position. Si c'est un objet de taille TP, vous pouvez aussi le téléporter dans votre main ou depuis celle-ci. Il faut ensuite terminer un Repos court ou long, ou dépenser un dé d'Énergie psionique (sans action), pour réutiliser ce pouvoir.",
          ].join('\n'),
          effects: [scale("Dés d'Énergie psionique", [[3, '4d6'], [5, '6d8'], [9, '8d8'], [11, '8d10'], [13, '10d10'], [17, '12d12']])],
        },
        {
          level: 7,
          name: 'Adepte télékinétique',
          page: 113,
          description: [
            "Vous maîtrisez de nouvelles façons d'utiliser vos facultés télékinétiques.",
            "Bond psi. Par une action Bonus, vous avez une Vitesse de vol égale au double de votre Vitesse jusqu'à la fin du tour en cours. Il faut ensuite terminer un Repos court ou long, ou dépenser un dé d'Énergie psionique (sans action), pour réutiliser ce pouvoir.",
            "Poussée télékinétique. Quand vous infligez des dégâts à une cible avec votre Frappe psionique, vous pouvez la forcer à faire un jet de sauvegarde de Force (DD 8 + votre bonus de maîtrise + votre modificateur d'Intelligence). En cas d'échec, vous pouvez lui donner l'état À terre ou la déplacer horizontalement d'au plus 3 m.",
          ].join('\n'),
        },
        {
          level: 10,
          name: 'Esprit blindé',
          page: 113,
          description: "Vous avez la Résistance aux dégâts psychiques. De plus, si vous commencez votre tour avec l'état Charmé ou Effrayé, vous pouvez dépenser un dé d'Énergie psionique (sans action) pour mettre fin sur vous-même à tout effet qui vous impose ces états.",
          effects: [{ type: 'resistance', damage: 'psychiques' }],
        },
        {
          level: 15,
          name: 'Rempart de force',
          page: 113,
          description: [
            "Vous pouvez vous protéger, ainsi que d'autres, derrière un écran télékinétique. Par une action Bonus, choisissez des créatures à 9 m ou moins (vous pouvez en faire partie), au plus autant que votre modificateur d'Intelligence (une au minimum). Chacune a un Abri partiel pendant 1 minute, ou jusqu'à ce que vous ayez l'état Neutralisé.",
            "Il faut ensuite terminer un Repos long, ou dépenser un dé d'Énergie psionique (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
        {
          level: 18,
          name: 'Maître télékinétique',
          page: 113,
          description: [
            "Télékinésie est toujours préparé pour vous. Grâce à cette aptitude, vous pouvez le lancer sans emplacement de sort ni composantes, avec l'Intelligence comme caractéristique d'incantation. À chacun de vos tours tant que vous maintenez la Concentration sur ce sort, y compris au tour où vous le lancez, vous pouvez faire une attaque avec une arme par une action Bonus.",
            "Il faut ensuite terminer un Repos long, ou dépenser un dé d'Énergie psionique (sans action), pour relancer le sort ainsi.",
          ].join('\n'),
          effects: [{ type: 'sort', spell: 'Télékinésie', alwaysPrepared: true, freeCast: 'repos_long', abilityChoice: null, ability: 'int', minLevel: 18 }],
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: "Bottes d'arme",
      page: 105,
      description:
        "Votre entraînement martial vous permet d'utiliser la botte de trois types d'arme courante ou de guerre de votre choix. En terminant un Repos long, vous pouvez faire des exercices martiaux pour changer l'un de ces choix.\nÀ certains niveaux de Guerrier, vous pouvez utiliser la botte d'autres types d'arme (colonne Bottes d'arme).",
      // MdJ 2024 p. 106 : colonne Bottes d'arme
      effects: [scale("Bottes d'arme", [[1, '3'], [4, '4'], [10, '5'], [16, '6']])],
    },
    {
      level: 1,
      name: 'Second souffle',
      page: 105,
      description:
        "Vous avez une réserve limitée d'endurance physique et mentale. Par une action Bonus, vous pouvez y puiser pour regagner 1d10 + votre niveau de Guerrier points de vie.\nVous pouvez utiliser cette aptitude deux fois. Vous regagnez une utilisation en terminant un Repos court, et toutes en terminant un Repos long.\nÀ certains niveaux de Guerrier, vous recevez des utilisations supplémentaires (colonne Second souffle).",
      // MdJ 2024 p. 106 : colonne Second souffle
      effects: [scale('Second souffle', [[1, '2'], [4, '3'], [10, '4']])],
    },
    {
      level: 1,
      name: 'Style de combat',
      page: 105,
      description:
        "Vous avez affûté vos techniques martiales : vous recevez un don de Style de combat de votre choix (chapitre 5). Défense est recommandé.\nÀ chaque niveau de Guerrier, vous pouvez remplacer ce don par un autre don de Style de combat.",
      effects: [
        { type: 'choix', key: 'style_combat', label: 'Don de Style de combat', kind: 'don', options: [], count: 1, grants: 'don', featCategory: 'style_combat', minLevel: 1 },
      ],
    },
    {
      level: 2,
      name: 'Fougue',
      page: 105,
      description:
        "Vous pouvez vous surpasser pendant quelques instants. À votre tour, vous pouvez prendre une action supplémentaire, sauf l'action Magie.\nIl faut ensuite terminer un Repos court ou long pour recommencer. À partir du niveau 17, vous pouvez l'utiliser deux fois avant un repos, mais une seule fois par tour.",
      // MdJ 2024 p. 106 : « Fougue (une utilisation) » au niveau 2, « (deux utilisations) » au niveau 17
      effects: [scale('Fougue', [[1, '—'], [2, '1'], [17, '2']])],
    },
    {
      level: 2,
      name: 'Sens tactique',
      page: 105,
      description:
        "Vous avez le sens de la tactique, sur le champ de bataille comme ailleurs. Quand vous ratez un test de caractéristique, vous pouvez dépenser une utilisation de Second souffle pour forcer le destin : au lieu de regagner des points de vie, lancez 1d10 et ajoutez le résultat au test, ce qui peut le transformer en réussite. Si le test échoue malgré tout, l'utilisation de Second souffle n'est pas dépensée.",
    },
    {
      level: 3,
      name: 'Sous-classe de Guerrier',
      page: 106,
      description:
        "Vous choisissez une sous-classe de Guerrier : Champion, Chevalier occulte, Maître de guerre ou Soldat psi. Elle vous donne des aptitudes à certains niveaux de Guerrier, jusqu'à votre niveau actuel.",
    },
    // MdJ 2024 p. 106 : niveaux 4, 6, 8, 12, 14 et 16
    ...ASI('de Guerrier', [4, 6, 8, 12, 14, 16], 106),
    {
      level: 5,
      name: 'Attaque supplémentaire',
      page: 106,
      description: "Vous attaquez deux fois au lieu d'une quand vous prenez l'action Attaque à votre tour.",
    },
    {
      level: 5,
      name: 'Décalage tactique',
      page: 106,
      description:
        "Chaque fois que vous utilisez Second souffle par une action Bonus, vous pouvez vous déplacer de la moitié de votre Vitesse au plus, sans provoquer d'attaques d'Opportunité.",
    },
    {
      level: 9,
      name: 'Botte tactique',
      page: 106,
      description: "Quand vous attaquez avec une arme dont vous utilisez la botte, vous pouvez remplacer cette botte par Poussée, Ralentissement ou Sape pour cette attaque.",
    },
    {
      level: 9,
      name: 'Inflexible',
      page: 106,
      description:
        "Si vous ratez un jet de sauvegarde, vous pouvez le rejouer avec un bonus égal à votre niveau de Guerrier. Le nouveau jet s'applique obligatoirement, et il faut ensuite terminer un Repos long pour recommencer.\nVous pouvez l'utiliser deux fois avant un Repos long à partir du niveau 13, et trois fois à partir du niveau 17.",
      effects: [scale('Inflexible', [[1, '—'], [9, '1'], [13, '2'], [17, '3']])],
    },
    {
      level: 11,
      name: 'Double attaque supplémentaire',
      page: 106,
      description: "Vous attaquez trois fois au lieu d'une quand vous prenez l'action Attaque à votre tour.",
    },
    {
      level: 13,
      name: 'Attaques avisées',
      page: 106,
      description:
        "Vous savez étudier la défense de l'adversaire au fil de vos attaques. Si vous ratez un jet d'attaque contre une créature, vous avez l'Avantage à votre prochain jet d'attaque contre elle avant la fin de votre tour suivant.",
    },
    EPIC(106, 'Faveur de prouesse martiale'),
    {
      level: 20,
      name: 'Triple attaque supplémentaire',
      page: 106,
      description: "Vous attaquez quatre fois au lieu d'une quand vous prenez l'action Attaque à votre tour.",
    },
  ],
  // Options de manœuvre du Maître de guerre (MdJ 2024 p. 111-112), dans l'ordre alphabétique du livre
  options: (
    [
      ['Attaque menaçante', 111, "Quand vous touchez une créature avec un jet d'attaque, vous pouvez dépenser un dé de Supériorité pour tenter de l'effrayer. Ajoutez le dé de Supériorité au jet de dégâts de l'attaque. La cible doit réussir un jet de sauvegarde de Sagesse, sinon elle a l'état Effrayé jusqu'à la fin de votre tour suivant."],
      ['Attaque précise', 111, "Quand vous ratez un jet d'attaque, vous pouvez dépenser un dé de Supériorité, le lancer et ajouter le résultat au jet d'attaque, ce qui peut le faire toucher."],
      ['Autorité naturelle', 111, "Quand vous faites un test de Charisme (Intimidation, Représentation ou Persuasion), vous pouvez dépenser un dé de Supériorité pour l'ajouter au test."],
      ['Balayage', 111, "Quand vous touchez une créature avec un jet d'attaque de corps à corps avec une arme ou à mains nues, vous pouvez dépenser un dé de Supériorité pour tenter d'infliger des dégâts à une autre créature. Choisissez une autre créature à 1,50 m ou moins de la première et à votre allonge. Si le jet de l'attaque initiale aurait touché cette seconde créature, elle subit autant de dégâts que le résultat du dé de Supériorité, du même type que ceux de l'attaque initiale."],
      ['Bélier', 111, "Quand vous touchez une créature avec un jet d'attaque avec une arme ou à mains nues, vous pouvez dépenser un dé de Supériorité pour tenter de la repousser. Ajoutez le dé au jet de dégâts de l'attaque. Si la cible est de taille G ou inférieure, elle doit réussir un jet de sauvegarde de Force, sinon vous l'éloignez de vous en ligne droite d'au plus 4,50 m."],
      ['Chassé-croisé', 111, "Quand vous êtes à 1,50 m ou moins d'une créature à votre tour, vous pouvez dépenser un dé de Supériorité pour échanger vos places, à condition de dépenser au moins 1,50 m de déplacement et que la créature soit consentante et n'ait pas l'état Neutralisé. Ce déplacement ne provoque pas d'attaques d'opportunité.\nLancez le dé de Supériorité : jusqu'au début de votre tour suivant, vous-même ou l'autre créature (au choix) recevez un bonus à la CA égal au résultat."],
      ['Croc-en-jambe', 111, "Quand vous touchez une créature avec un jet d'attaque avec une arme ou à mains nues, vous pouvez dépenser un dé de Supériorité et l'ajouter au jet de dégâts de l'attaque. Si la cible est de taille G ou inférieure, elle doit réussir un jet de sauvegarde de Force, sinon elle a l'état À terre."],
      ['Désarmement', 111, "Quand vous touchez une créature avec un jet d'attaque, vous pouvez dépenser un dé de Supériorité pour tenter de la désarmer. Ajoutez le dé au jet de dégâts de l'attaque. La cible doit réussir un jet de sauvegarde de Force, sinon elle lâche un objet qu'elle tient, de votre choix, qui tombe dans son espace."],
      ['Diversion', 111, "Quand vous touchez une créature avec un jet d'attaque, vous pouvez dépenser un dé de Supériorité pour la distraire. Ajoutez le dé au jet de dégâts de l'attaque. Le prochain jet d'attaque contre la cible fait par une créature autre que vous a l'Avantage s'il a lieu avant le début de votre tour suivant."],
      ['Embuscade', 111, "Quand vous faites un test de Dextérité (Discrétion) ou un jet d'Initiative, vous pouvez dépenser un dé de Supériorité et ajouter le résultat au jet, à condition de ne pas avoir l'état Neutralisé."],
      ['Évaluation tactique', 111, "Quand vous faites un test d'Intelligence (Histoire ou Investigation) ou de Sagesse (Intuition), vous pouvez dépenser un dé de Supériorité et l'ajouter au test."],
      ['Feinte', 111, "Par une action Bonus, vous pouvez dépenser un dé de Supériorité pour feinter, en ciblant une créature à 1,50 m ou moins. Vous avez l'Avantage à votre prochain jet d'attaque contre cette cible à ce tour. Si l'attaque touche, ajoutez le dé de Supériorité au jet de dégâts."],
      ['Fente', 112, "Par une action Bonus, vous pouvez dépenser un dé de Supériorité pour faire l'action Pointe. Si vous vous déplacez d'au moins 1,50 m en ligne droite juste avant de toucher avec une attaque de corps à corps dans le cadre de l'action Attaque de ce tour, vous pouvez ajouter le dé de Supériorité au jet de dégâts."],
      ['Instruction', 112, "Quand vous faites l'action Attaque à votre tour, vous pouvez renoncer à l'une de vos attaques pour ordonner à un compagnon de frapper. Choisissez une créature consentante qui vous voit ou vous entend, et dépensez un dé de Supériorité. Elle peut aussitôt utiliser sa Réaction pour faire une attaque avec une arme ou à mains nues, en ajoutant le dé de Supériorité au jet de dégâts si l'attaque touche."],
      ['Jeu de jambes défensif', 112, "Par une action Bonus, vous pouvez dépenser un dé de Supériorité pour faire l'action Désengagement. Lancez aussi le dé et ajoutez le résultat à votre CA jusqu'au début de votre tour suivant."],
      ['Manœuvre tactique', 112, "Quand vous touchez une créature avec un jet d'attaque, vous pouvez dépenser un dé de Supériorité pour donner une position avantageuse à un compagnon d'armes. Ajoutez le dé au jet de dégâts, puis choisissez une créature consentante qui vous voit ou vous entend. Elle peut utiliser sa Réaction pour se déplacer d'au plus la moitié de sa Vitesse sans provoquer d'attaque d'opportunité de la cible de votre attaque."],
      ['Parade', 112, "Quand une autre créature vous inflige des dégâts avec un jet d'attaque de corps à corps, vous pouvez utiliser votre Réaction et dépenser un dé de Supériorité pour réduire ces dégâts du résultat du dé + votre modificateur de Force ou de Dextérité (au choix)."],
      ['Provocation', 112, "Quand vous touchez une créature avec un jet d'attaque, vous pouvez dépenser un dé de Supériorité pour tenter de la pousser à vous attaquer. Ajoutez le dé au jet de dégâts. La cible doit réussir un jet de sauvegarde de Sagesse, sinon elle a le Désavantage à ses jets d'attaque contre les cibles autres que vous jusqu'à la fin de votre tour suivant."],
      ['Regain', 112, "Par une action Bonus, vous pouvez dépenser un dé de Supériorité pour raffermir la détermination de vos compagnons. Choisissez un allié qui vous voit ou vous entend à 9 m ou moins : il reçoit autant de points de vie temporaires que le résultat du dé de Supériorité + la moitié de votre niveau de Guerrier (arrondie à l'inférieur)."],
      ['Riposte', 112, "Quand une créature vous rate avec un jet d'attaque de corps à corps, vous pouvez utiliser votre Réaction et dépenser un dé de Supériorité pour faire contre elle une attaque de corps à corps avec une arme ou à mains nues. Si l'attaque touche, ajoutez le dé de Supériorité au jet de dégâts."],
    ] as [string, number, string][]
  ).map(([name, page, description]) => ({ group: 'manoeuvre', name, page, minLevel: 3, prerequisite: '', description })),
};


// ------------------------------------------------------------------ Magicien (MdJ 2024 p. 115-117)

const wizardSpell = (key: string, label: string, spellLevel: number, minLevel: number, spellFreeCast: 'repos_court' | 'volonte', count = 1): TraitEffect => ({
  type: 'choix', key, label, kind: 'sort', options: [], count, spellLevel, spellList: 'Magicien', grants: 'sort', spellFreeCast, minLevel,
});

// Érudit de chaque sous-classe de Magicien (MdJ 2024 p. 122-125 : même texte, école différente)
const scholar = (name: string, school: string, page: number): FeatureSeed => ({
  level: 3,
  name,
  page,
  description: [
    `Choisissez deux sorts de Magicien de l'école ${school}, chacun du 2e niveau au maximum, et ajoutez-les gratuitement à votre grimoire.`,
    `De plus, chaque fois que vous accédez à un nouveau niveau d'emplacements de sort dans cette classe, vous pouvez ajouter gratuitement à votre grimoire un sort de Magicien de l'école ${school}. Ce sort doit être d'un niveau pour lequel vous avez des emplacements de sort.`,
  ].join('\n'),
});

const MAGICIEN: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 122-123
    Abjurateur: {
      description:
        "Protégez vos compagnons et bannissez les ennemis. Votre étude de la magie se concentre sur les sorts qui bloquent, bannissent ou protègent : qui mettent fin aux effets néfastes, bannissent les influences maléfiques et veillent sur les faibles. On fait appel aux abjurateurs pour exorciser un esprit malin, protéger un lieu contre l'espionnage magique ou refermer un portail vers d'autres plans d'existence. Les groupes d'aventuriers apprécient leur protection contre les attaques hostiles, magiques ou non.",
      features: [
        scholar('Abjurateur érudit', "de l'Abjuration", 122),
        {
          level: 3,
          name: 'Égide arcanique',
          page: 122,
          description: [
            "Vous tissez autour de vous un voile de magie protectrice. Quand vous lancez un sort d'Abjuration avec un emplacement de sort, vous pouvez en même temps utiliser un fil de la magie du sort pour créer sur vous une égide magique, qui dure jusqu'à ce que vous terminiez un Repos long. L'égide a un maximum de points de vie égal à deux fois votre niveau de Magicien + votre modificateur d'Intelligence. Chaque fois que vous subissez des dégâts, l'égide les subit à votre place ; si vous avez des Résistances ou des Vulnérabilités, appliquez-les avant de réduire les points de vie de l'égide. Si ces dégâts réduisent l'égide à 0 point de vie, vous subissez les dégâts restants. À 0 point de vie, l'égide ne peut plus absorber de dégâts, mais sa magie demeure.",
            "Chaque fois que vous lancez un sort d'Abjuration avec un emplacement de sort, l'égide récupère autant de points de vie que deux fois le niveau de l'emplacement dépensé. Par une action Bonus, vous pouvez aussi dépenser un emplacement de sort : l'égide récupère autant de points de vie que deux fois le niveau de cet emplacement.",
            "Une fois l'égide créée, vous ne pouvez pas en recréer une avant d'avoir terminé un Repos long.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Égide projetée',
          page: 122,
          description:
            "Quand une créature que vous voyez à 9 m ou moins subit des dégâts, vous pouvez utiliser votre Réaction pour que votre Égide arcanique absorbe ces dégâts. Si ces dégâts réduisent l'égide à 0 point de vie, la créature protégée subit les dégâts restants. Si cette créature a des Résistances ou des Vulnérabilités, appliquez-les avant de réduire les points de vie de l'égide.",
        },
        {
          level: 10,
          name: 'Briseur de sorts',
          page: 123,
          description: [
            "Les sorts contresort et dissipation de la magie sont toujours préparés pour vous. Vous pouvez aussi lancer dissipation de la magie par une action Bonus, et ajouter votre bonus de maîtrise à son test de caractéristique.",
            "Quand vous lancez l'un ou l'autre de ces sorts avec un emplacement de sort, cet emplacement n'est pas dépensé si le sort ne parvient pas à contrer un sort.",
          ].join('\n'),
          effects: subclassSpells([[10, ['Contresort', 'Dissipation de la magie']]]),
        },
        {
          level: 14,
          name: 'Résistance aux sorts',
          page: 123,
          description: "Vous avez l'Avantage aux jets de sauvegarde contre les sorts, et la Résistance aux dégâts des sorts.",
        },
      ],
    },
    // MdJ 2024 p. 123
    Devin: {
      description:
        "Apprenez les secrets du multivers. Les conseils d'un devin sont recherchés par ceux qui veulent mieux comprendre le passé, le présent et l'avenir. En tant que devin, vous êtes expert dans l'art de déchirer le voile de l'espace, du temps et de la conscience. Vous travaillez à maîtriser les sorts de discernement, de vision à distance, de savoir surnaturel et de prémonition.",
      features: [
        scholar('Devin érudit', 'de la Divination', 123),
        {
          level: 3,
          name: 'Présage',
          page: 123,
          description: [
            "Des bribes d'avenir s'imposent à votre conscience. Chaque fois que vous terminez un Repos long, lancez deux d20 et notez les résultats. Vous pouvez remplacer le résultat de tout Test d20 fait par vous-même ou par une créature que vous voyez par l'un de ces jets prophétiques. Vous devez choisir de le faire avant le jet, et vous ne pouvez remplacer ainsi un jet qu'une fois par tour.",
            "Chaque jet prophétique ne peut servir qu'une fois. Quand vous terminez un Repos long, vous perdez les jets prophétiques non utilisés.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Divination experte',
          page: 123,
          description:
            "Lancer des sorts de Divination vous demande si peu d'effort qu'il vous en coûte à peine. Quand vous lancez un sort de Divination avec un emplacement de sort du 2e niveau ou plus, vous récupérez un emplacement de sort dépensé. Il doit être d'un niveau inférieur à celui de l'emplacement que vous venez de dépenser, et ne peut pas dépasser le 5e niveau.",
        },
        {
          level: 10,
          name: 'Troisième œil',
          page: 123,
          description: [
            "Vous pouvez accroître vos facultés de perception. Par une action Bonus, choisissez l'un des bénéfices suivants, qui dure jusqu'au début d'un Repos court ou long. Vous ne pouvez plus utiliser cette aptitude avant d'avoir terminé un Repos court ou long.",
            "Compréhension supérieure. Vous savez lire toutes les langues.",
            "Détection de l'invisibilité. Vous pouvez lancer détection de l'invisibilité sans dépenser d'emplacement de sort.",
            "Vision dans le noir. Vous avez la Vision dans le noir sur 36 m.",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Présage renforcé',
          page: 123,
          description: "Vos visions oniriques s'intensifient et dessinent dans votre esprit une image plus précise de l'avenir. Lancez trois d20 au lieu de deux pour votre aptitude Présage.",
        },
      ],
    },
    // MdJ 2024 p. 124
    Évocateur: {
      description:
        "Créez des effets élémentaires détonants. Vos études magiques ont surtout porté sur les effets élémentaires les plus puissants : gel intense, flammes ardentes, roulements de tonnerre, crépitements de la foudre et corrosion de l'acide. Certains évocateurs servent dans les armées comme artilleurs spécialisés ; d'autres utilisent leur pouvoir pour protéger autrui, et d'autres encore cherchent avant tout à briller.",
      features: [
        scholar('Évocateur érudit', "de l'Évocation", 124),
        {
          level: 3,
          name: 'Sort mineur appuyé',
          page: 124,
          description:
            "Vos sorts mineurs restent redoutables même pour les créatures qui croient les éviter. Quand vous lancez un sort mineur sur une créature et que vous ratez votre jet d'attaque, ou que la cible réussit son jet de sauvegarde, elle subit la moitié des dégâts éventuels du sort mineur, mais aucun de ses autres effets.",
        },
        {
          level: 6,
          name: 'Façonneur de sorts',
          page: 124,
          description:
            "Vous pouvez créer des zones protégées au sein des effets de vos sorts d'Évocation. Quand vous lancez un sort d'Évocation qui affecte d'autres créatures que vous voyez, vous pouvez en choisir au plus 1 + le niveau du sort. Les créatures choisies réussissent automatiquement leur jet de sauvegarde contre le sort, et ne subissent aucun dégât si elles devaient en subir la moitié en cas de réussite.",
        },
        {
          level: 10,
          name: 'Évocation améliorée',
          page: 124,
          description: "Chaque fois que vous lancez un sort de Magicien de l'école de l'Évocation, vous pouvez ajouter votre modificateur d'Intelligence à un jet de dégâts de ce sort.",
        },
        {
          level: 14,
          name: 'Surcharge magique',
          page: 124,
          description: [
            "Vous pouvez augmenter la puissance de vos sorts. Quand vous lancez un sort de Magicien qui inflige des dégâts avec un emplacement de sort du 1er au 5e niveau, vous pouvez infliger les dégâts maximaux avec ce sort au tour où vous le lancez.",
            "La première fois que vous le faites, vous ne subissez aucun effet néfaste. Si vous réutilisez cette aptitude avant d'avoir terminé un Repos long, vous subissez 2d12 dégâts nécrotiques par niveau de l'emplacement de sort, juste après l'avoir lancé. Ces dégâts ignorent la Résistance et l'Immunité.",
            "Chaque fois que vous réutilisez cette aptitude avant de terminer un Repos long, les dégâts nécrotiques par niveau de sort augmentent de 1d12.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 125
    Illusionniste: {
      description:
        "Tissez des sorts subtils de tromperie. Spécialiste de la magie qui éblouit les sens et trompe l'esprit, vous créez des illusions qui font paraître réel l'impossible.",
      features: [
        scholar('Illusionniste érudit', "de l'Illusion", 125),
        {
          level: 3,
          name: 'Illusions améliorées',
          page: 125,
          description: [
            "Vous pouvez lancer des sorts d'Illusion sans composante verbale, et la portée d'un sort d'Illusion que vous lancez augmente de 18 m si elle est de 3 m ou plus.",
            "Vous connaissez aussi le sort mineur illusion mineure. Si vous le connaissez déjà, vous apprenez un autre sort mineur de Magicien de votre choix. Ce sort mineur ne compte pas dans votre nombre de sorts mineurs connus. Vous pouvez créer à la fois un son et une image avec une seule incantation d'illusion mineure, et vous pouvez le lancer par une action Bonus.",
          ].join('\n'),
          // Interprétation (pas dans le livre) : si illusion mineure est déjà connu, l'autre sort mineur s'ajoute à la main
          effects: [{ type: 'sort', spell: 'Illusion mineure', alwaysPrepared: true, freeCast: null, abilityChoice: null, ability: null, minLevel: 3 }],
        },
        {
          level: 6,
          name: 'Créatures fantasmagoriques',
          page: 125,
          description: [
            "Les sorts convocation de bête et convocation de fée sont toujours préparés pour vous. Chaque fois que vous lancez l'un d'eux, vous pouvez changer son école en Illusion : la créature convoquée a alors une apparence spectrale.",
            "Vous pouvez lancer la version Illusion de chacun de ces sorts sans dépenser d'emplacement, mais la créature n'a alors que la moitié de ses points de vie. Une fois que vous avez lancé l'un ou l'autre sort sans emplacement, il faut terminer un Repos long pour le relancer ainsi.",
          ].join('\n'),
          // Interprétation (pas dans le livre) : le lancer sans emplacement n'est pas compté par l'appli (texte ci-dessus)
          effects: subclassSpells([[6, ['Convocation de bête', 'Convocation de fée']]]),
        },
        {
          level: 10,
          name: 'Calque illusoire',
          page: 125,
          description: [
            "Quand une créature vous touche avec un jet d'attaque, vous pouvez utiliser votre Réaction pour interposer une réplique illusoire de vous-même entre l'assaillant et vous. L'attaque vous rate automatiquement, puis l'illusion se dissipe.",
            "Il faut ensuite terminer un Repos court ou long pour réutiliser cette aptitude. Vous pouvez aussi en récupérer l'usage en dépensant un emplacement de sort du 2e niveau ou plus (sans action).",
          ].join('\n'),
        },
        {
          level: 14,
          name: 'Réalité chimérique',
          page: 125,
          description:
            "Vous avez appris à mêler la magie de l'ombre à vos illusions pour leur donner un semblant de réalité. Quand vous lancez un sort d'Illusion avec un emplacement de sort, vous pouvez choisir un objet inanimé et non magique qui fait partie de l'illusion et le rendre réel. Vous pouvez le faire à votre tour par une action Bonus tant que le sort dure. L'objet reste réel pendant 1 minute, pendant laquelle il ne peut ni infliger de dégâts ni imposer d'état. Vous pourriez par exemple créer l'illusion d'un pont au-dessus d'un gouffre, puis le rendre réel et le traverser.",
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: 'Sorts',
      page: 115,
      description: [
        "Étudiant de la magie profane, vous avez appris à lancer des sorts (règles d'incantation au chapitre 7), pris dans la liste Sorts de Magicien.",
        "Sorts mineurs. Vous connaissez trois sorts mineurs de Magicien de votre choix (lumière, main du mage et rayon de givre sont recommandés). En terminant un Repos long, vous pouvez remplacer un sort mineur de cette aptitude par un autre sort mineur de Magicien. Vous en apprenez un de plus aux niveaux 4 et 10 (colonne Sorts mineurs).",
        "Grimoire. Votre apprentissage s'est conclu par la création d'un livre unique : votre grimoire. Objet de taille TP, 1,5 kg, 100 pages, lisible seulement par vous ou par quelqu'un qui lance identification. Vous en choisissez l'apparence et les matériaux.",
        "Le grimoire contient les sorts du 1er niveau et plus que vous connaissez. Il commence avec six sorts de Magicien du 1er niveau de votre choix (armure du mage, détection de la magie, feuille morte, projectile magique, sommeil et vague tonnante sont recommandés).",
        "À chaque niveau de Magicien après le premier, ajoutez à votre grimoire deux sorts de Magicien de votre choix, d'un niveau pour lequel vous avez des emplacements : c'est le fruit de vos recherches.",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
        "Sorts préparés du 1er niveau et plus. Vous préparez la liste des sorts que vous pouvez lancer : au départ, quatre sorts de votre grimoire, d'un niveau pour lequel vous avez des emplacements. Le nombre suit la colonne Sorts préparés : à chaque augmentation, ajoutez des sorts de Magicien. Un Magicien de niveau 3, par exemple, a six sorts du 1er ou du 2e niveau choisis dans son grimoire, répartis à son gré.",
        "Les sorts toujours préparés que donne une autre aptitude de Magicien ne comptent pas dans ce nombre, mais sont des sorts de Magicien pour vous.",
        "Modification des sorts préparés. En terminant un Repos long, vous pouvez changer votre liste de sorts préparés : remplacer des sorts par d'autres sorts de Magicien de votre grimoire.",
        "Caractéristique d'incantation. Intelligence.",
        "Focaliseur d'incantation. Un focaliseur arcanique ou votre grimoire.",
        "Étoffer et remplacer son grimoire (p. 117). Recopier un sort de Magicien du 1er niveau ou plus trouvé en chemin (un parchemin de sort, par exemple), d'un niveau que vous pouvez préparer, prend 2 heures et 50 po par niveau du sort ; vous pouvez ensuite le préparer. Copier un sort de votre grimoire dans un autre prend 1 heure et 10 po par niveau du sort ; si vous perdez votre grimoire, vous pouvez ainsi retranscrire vos sorts préparés dans un nouveau.",
      ].join('\n'),
    },
    {
      level: 1,
      name: 'Savoir rituel',
      page: 116,
      description:
        "Vous pouvez lancer comme rituel un sort portant la mention rituel s'il figure dans votre grimoire. Il n'a pas besoin d'être préparé, mais vous devez le lire dans votre grimoire pour le lancer ainsi.",
    },
    {
      level: 1,
      name: 'Restauration magique',
      page: 116,
      description:
        "Vous pouvez récupérer une partie de votre énergie magique en étudiant votre grimoire. En terminant un Repos court, choisissez des emplacements de sort dépensés à récupérer : la somme de leurs niveaux ne peut pas dépasser la moitié de votre niveau de Magicien (arrondie au supérieur), et aucun ne peut être du 6e niveau ou plus. Par exemple, au niveau 4, vous récupérez jusqu'à deux niveaux d'emplacements : un emplacement du 2e niveau ou deux du 1er.\nIl faut ensuite terminer un Repos long pour recommencer.",
    },
    {
      level: 2,
      name: 'Érudition',
      page: 116,
      description:
        "En étudiant la magie, vous vous êtes spécialisé dans un autre domaine. Choisissez une compétence que vous maîtrisez parmi Arcanes, Histoire, Intuition, Investigation, Médecine, Nature ou Religion : vous en avez l'Expertise.",
      effects: [
        {
          type: 'choix', key: 'erudition', label: 'Érudition : compétence maîtrisée', kind: 'competence',
          options: ['arcana', 'history', 'insight', 'investigation', 'medicine', 'nature', 'religion'], count: 1, grants: 'expertise', minLevel: 2,
        },
      ],
    },
    {
      level: 3,
      name: 'Sous-classe de Magicien',
      page: 117,
      description:
        "Vous choisissez une sous-classe de Magicien : Abjurateur, Devin, Évocateur ou Illusionniste. Elle vous donne des aptitudes à certains niveaux de Magicien, jusqu'à votre niveau actuel.",
    },
    ...ASI('de Magicien', [4, 8, 12, 16], 117),
    {
      level: 5,
      name: 'Mémorisation de sort',
      page: 117,
      description:
        "En terminant un Repos court, vous pouvez étudier votre grimoire et remplacer un sort de Magicien du 1er niveau ou plus préparé par l'aptitude Sorts par un autre sort du 1er niveau ou plus de votre grimoire.",
    },
    {
      level: 18,
      name: 'Maîtrise des sorts',
      page: 117,
      description:
        "Vous maîtrisez si bien certains sorts que vous pouvez les lancer à volonté. Choisissez dans votre grimoire un sort du 1er niveau et un sort du 2e niveau dont le temps d'incantation est une action. Ils sont toujours préparés, et vous pouvez les lancer à leur plus bas niveau sans dépenser d'emplacement. Pour les lancer à un niveau supérieur, il faut dépenser un emplacement.\nEn terminant un Repos long, vous pouvez étudier votre grimoire et remplacer l'un de ces sorts par un sort conforme du même niveau tiré du grimoire.",
      effects: [
        wizardSpell('maitrise_1', 'Maîtrise des sorts (1er niveau)', 1, 18, 'volonte'),
        wizardSpell('maitrise_2', 'Maîtrise des sorts (2e niveau)', 2, 18, 'volonte'),
      ],
    },
    EPIC(117, 'Faveur de mémoire magique'),
    {
      level: 20,
      name: 'Sorts de prédilection',
      page: 117,
      description:
        "Choisissez dans votre grimoire deux sorts de Magicien du 3e niveau comme sorts de prédilection. Ils sont toujours préparés, et vous pouvez lancer chacun d'eux une fois au 3e niveau sans dépenser d'emplacement. Il faut ensuite terminer un Repos court ou long pour les relancer ainsi. Pour les lancer à un niveau supérieur, il faut dépenser un emplacement.",
      effects: [wizardSpell('predilection', 'Sorts de prédilection (3e niveau)', 3, 20, 'repos_court', 2)],
    },
  ],
  options: [],
};

// ------------------------------------------------------------------ Moine (MdJ 2024 p. 127-129)

// Sort d'une aptitude de Moine : Sagesse (Manipulation des éléments, Artiste des ombres, MdJ 2024 p. 130 et 132)
const monkSpell = (spell: string): TraitEffect => ({
  type: 'sort', spell, alwaysPrepared: true, freeCast: null, abilityChoice: null, ability: 'wis', minLevel: 3,
});

const MOINE: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 130-131
    'Credo des Éléments': {
      description:
        "Assénez des frappes et des décharges d'énergie élémentaire. Les Moines du Credo des Éléments puisent dans le pouvoir des Plans Élémentaires. Ils exploitent leur intensité surnaturelle pour dompter un instant les énergies du Chaos élémentaire au service de leur efficacité, au combat comme en dehors.",
      features: [
        {
          level: 3,
          name: 'Harmonisation élémentaire',
          page: 130,
          description: [
            "Au début de votre tour, vous pouvez dépenser 1 point de Credo pour vous imprégner d'énergie élémentaire. Cette énergie dure 10 minutes, mais prend fin plus tôt si vous avez l'état Neutralisé. Tant que cette aptitude est active, vous recevez les bénéfices suivants.",
            "Allonge. Quand vous faites une attaque à mains nues, votre allonge augmente de 3 m : l'énergie élémentaire se déploie autour de vous.",
            "Frappes élémentaires. Chaque fois que vous touchez avec une attaque à mains nues, vous pouvez lui faire infliger des dégâts d'acide, de feu, de foudre, de froid ou de tonnerre au lieu de ses dégâts normaux. Quand vous infligez ainsi l'un de ces types de dégâts, vous pouvez aussi forcer la cible à faire un jet de sauvegarde de Force. En cas d'échec, vous pouvez la déplacer d'au plus 3 m vers vous ou loin de vous : l'énergie élémentaire tourbillonne autour d'elle.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Manipulation des éléments',
          page: 130,
          description: "Vous connaissez le sort élémentalisme. Votre caractéristique d'incantation pour ce sort est la Sagesse.",
          effects: [monkSpell('Élémentalisme')],
        },
        {
          level: 6,
          name: 'Décharge élémentaire',
          page: 130,
          description: [
            "Par l'action Magie, vous pouvez dépenser 2 points de Credo pour faire surgir une décharge élémentaire : une Sphère de 6 m de rayon centrée sur un point à 36 m ou moins. Choisissez un type de dégâts : acide, feu, foudre, froid ou tonnerre.",
            "Chaque créature dans la Sphère fait un jet de sauvegarde de Dextérité. En cas d'échec, elle subit des dégâts du type choisi égaux au total de trois jets de votre dé d'Arts martiaux ; en cas de réussite, la moitié de ces dégâts.",
          ].join('\n'),
        },
        {
          level: 11,
          name: 'Excursion élémentaire',
          page: 130,
          description: 'Tant que votre Harmonisation élémentaire est active, vous avez aussi une Vitesse de vol et une Vitesse de nage égales à votre Vitesse.',
        },
        {
          level: 17,
          name: 'Incarnation élémentaire',
          page: 130,
          description: [
            "Tant que votre Harmonisation élémentaire est active, vous recevez aussi les bénéfices suivants.",
            "Foulée destructrice. Quand vous utilisez Porté par le vent, votre Vitesse augmente de 6 m jusqu'à la fin du tour. Pendant cette durée, les créatures de votre choix subissent des dégâts égaux à un jet de votre dé d'Arts martiaux quand vous entrez dans un espace à 1,50 m ou moins d'elles. Le type de dégâts est au choix : acide, feu, foudre, froid ou tonnerre. Une même créature ne peut subir ces dégâts qu'une fois par tour.",
            "Frappes renforcées. Une fois à chacun de vos tours, quand vous touchez une cible avec une attaque à mains nues, vous pouvez lui infliger des dégâts supplémentaires égaux à un jet de votre dé d'Arts martiaux. Ils sont du même type que ceux de l'attaque à mains nues.",
            "Résistance aux dégâts. Vous avez la Résistance à l'un des types de dégâts suivants, au choix : acide, feu, foudre, froid ou tonnerre. Au début de chacun de vos tours, vous pouvez en choisir un autre.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 131-132
    'Credo de la Miséricorde': {
      description:
        "Manipulez les forces de la vie et de la mort. Les Moines du Credo de la Miséricorde manipulent la force vitale d'autrui. Ce sont des sortes de médecins errants, qui donnent aussi une mort rapide à leurs ennemis. Ils portent souvent des masques pour paraître tels les messagers sans visage de la vie et de la mort.",
      features: [
        {
          level: 3,
          name: 'Instruments de charité',
          page: 131,
          description: "Vous recevez la maîtrise des compétences Intuition et Médecine, ainsi que celle du matériel d'herboriste.",
          effects: [
            { type: 'maitrise', kind: 'competence', key: 'insight' },
            { type: 'maitrise', kind: 'competence', key: 'medicine' },
            { type: 'maitrise', kind: 'outil', key: "Matériel d'herboriste" },
          ],
        },
        {
          level: 3,
          name: 'Main guérisseuse',
          page: 131,
          description: [
            "Par l'action Magie, vous pouvez dépenser 1 point de Credo pour toucher une créature et lui rendre autant de points de vie que le résultat d'un dé d'Arts martiaux + votre modificateur de Sagesse.",
            "Quand vous utilisez votre Déluge de coups, vous pouvez remplacer l'une des attaques à mains nues par une utilisation de cette aptitude, sans dépenser de point de Credo pour les soins.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Main meurtrissante',
          page: 131,
          description:
            "Une fois par tour, quand vous touchez une créature avec une attaque à mains nues et lui infligez des dégâts, vous pouvez dépenser 1 point de Credo pour lui infliger des dégâts nécrotiques supplémentaires égaux au résultat d'un dé d'Arts martiaux + votre modificateur de Sagesse.",
        },
        {
          level: 6,
          name: 'Caresse médicale',
          page: 131,
          description: [
            "Main guérisseuse et Main meurtrissante s'améliorent.",
            "Main guérisseuse. Quand vous utilisez Main guérisseuse, vous pouvez aussi mettre fin à l'un des états suivants sur la créature soignée : Assourdi, Aveuglé, Empoisonné, Étourdi ou Paralysé.",
            "Main meurtrissante. Quand vous utilisez Main meurtrissante sur une créature, vous pouvez aussi lui donner l'état Empoisonné jusqu'à la fin de votre tour suivant.",
          ].join('\n'),
        },
        {
          level: 11,
          name: 'Déluge de soins et de meurtrissures',
          page: 132,
          description: [
            "Quand vous utilisez Déluge de coups, vous pouvez désormais remplacer chacune des attaques à mains nues par une utilisation de Main guérisseuse, sans dépenser de points de Credo pour les soins.",
            "De plus, quand vous faites une attaque à mains nues dans le cadre d'un Déluge de coups et infligez des dégâts, vous pouvez utiliser Main meurtrissante pour cette attaque sans dépenser le point de Credo. Vous ne pouvez toujours utiliser Main meurtrissante qu'une fois par tour.",
            "Vous pouvez profiter de ces bénéfices autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
          ].join('\n'),
        },
        {
          level: 17,
          name: "Main de l'ultime miséricorde",
          page: 132,
          description: [
            "Votre maîtrise de l'énergie vitale ouvre la porte de l'ultime miséricorde. Par l'action Magie, vous pouvez toucher le cadavre d'une créature morte depuis 24 heures au plus et dépenser 5 points de Credo. La créature revient à la vie avec autant de points de vie que 4d10 + votre modificateur de Sagesse. Si elle est morte en ayant l'un des états suivants, elle revit débarrassée de ces états : Assourdi, Aveuglé, Empoisonné, Étourdi et Paralysé.",
            "Il faut ensuite terminer un Repos long pour réutiliser cette aptitude.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 132-133
    "Credo de l'Ombre": {
      description:
        "Agrémentez votre furtivité et vos subterfuges du pouvoir de l'ombre. Les Moines du Credo de l'Ombre pratiquent le subterfuge et la ruse en exploitant le pouvoir de la Gisombre. Ils sont chez eux dans les ténèbres : ils peuvent se draper de pénombre, bondir d'ombre en ombre et prendre un aspect spectral.",
      features: [
        {
          level: 3,
          name: 'Artiste des ombres',
          page: 132,
          description: [
            "Vous avez appris à puiser dans le pouvoir de la Gisombre, ce qui vous donne les bénéfices suivants.",
            "Fantaisies des ombres. Vous connaissez le sort illusion mineure. Votre caractéristique d'incantation pour ce sort est la Sagesse.",
            "Ténèbres. Vous pouvez dépenser 1 point de Credo pour lancer le sort ténèbres sans aucune composante. Vous voyez dans la zone du sort quand vous le lancez ainsi. Tant que le sort dure, vous pouvez déplacer sa zone de Ténèbres dans un espace à 18 m ou moins de vous, au début de chacun de vos tours.",
            "Vision dans le noir. Vous avez la Vision dans le noir sur 18 m. Si vous l'avez déjà, sa portée augmente de 18 m.",
          ].join('\n'),
          // Interprétation (pas dans le livre) : ténèbres est mis sur la fiche ; le point de Credo se compte à la main
          effects: [monkSpell('Illusion mineure'), monkSpell('Ténèbres')],
        },
        {
          level: 6,
          name: "Foulée d'ombre",
          page: 132,
          description:
            "Tant que vous êtes dans une zone de Lumière faible ou de Ténèbres, vous pouvez, par une action Bonus, vous téléporter dans un espace inoccupé que vous voyez à 18 m ou moins, lui aussi dans une Lumière faible ou des Ténèbres. Vous avez alors l'Avantage à la prochaine attaque de corps à corps que vous faites avant la fin du tour.",
        },
        {
          level: 11,
          name: "Foulée d'ombre améliorée",
          page: 132,
          description:
            "Vous pouvez puiser dans votre lien avec la Gisombre pour renforcer votre téléportation. Quand vous utilisez Foulée d'ombre, vous pouvez dépenser 1 point de Credo pour ignorer ses conditions de luminosité. Dans le cadre de cette action Bonus, vous pouvez faire une attaque à mains nues juste après vous être téléporté.",
        },
        {
          level: 17,
          name: "Linceul d'ombre",
          page: 133,
          description: [
            "Quand vous êtes entièrement dans une zone de Lumière faible ou de Ténèbres, vous pouvez, par l'action Magie, dépenser 3 points de Credo pour vous draper d'ombres pendant 1 minute, jusqu'à ce que vous ayez l'état Neutralisé, ou jusqu'à ce que vous finissiez votre tour dans une Lumière vive. Drapé d'ombres, vous recevez les bénéfices suivants.",
            "Déluge ombreux. Vous pouvez utiliser Déluge de coups sans dépenser de point de Credo.",
            "Intangibilité partielle. Vous pouvez traverser les espaces occupés comme s'ils étaient un Terrain difficile. Si vous finissez votre tour dans un tel espace, vous êtes renvoyé dans le dernier espace inoccupé que vous avez traversé.",
            "Invisibilité. Vous avez l'état Invisible.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 133
    'Credo de la Paume': {
      description:
        "Maîtrisez les techniques du combat à mains nues. Les Moines du Credo de la Paume excellent au combat à mains nues. Ils apprennent à bousculer et faire tomber leurs adversaires, et à manipuler leur propre énergie pour consolider leur corps.",
      features: [
        {
          level: 3,
          name: 'Technique de la paume',
          page: 133,
          description: [
            "Chaque fois que vous touchez une créature avec l'une des attaques de votre Déluge de coups, vous pouvez lui imposer l'un des effets suivants.",
            "Bourrade. La cible doit réussir un jet de sauvegarde de Force, sinon elle est repoussée d'au plus 4,50 m loin de vous.",
            "Hésitation. La cible ne peut pas faire d'attaque d'opportunité jusqu'au début de son tour suivant.",
            "Renversement. La cible doit réussir un jet de sauvegarde de Dextérité, sinon elle a l'état À terre.",
          ].join('\n'),
        },
        {
          level: 6,
          name: 'Plénitude physique',
          page: 133,
          description: [
            "Vous pouvez vous soigner. Par une action Bonus, vous pouvez lancer votre dé d'Arts martiaux : vous récupérez autant de points de vie que le résultat + votre modificateur de Sagesse (1 point de vie au minimum).",
            "Vous pouvez utiliser cette aptitude autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
          ].join('\n'),
        },
        {
          level: 11,
          name: 'Foulée preste',
          page: 133,
          description: "Quand vous faites une action Bonus autre que Porté par le vent, vous pouvez aussi utiliser Porté par le vent juste après cette action Bonus.",
        },
        {
          level: 17,
          name: 'Paume vibratoire',
          page: 133,
          description: [
            "Vous apprenez à créer des vibrations potentiellement mortelles dans le corps d'autrui. Quand vous touchez une créature avec une attaque à mains nues, vous pouvez dépenser 4 points de Credo pour déclencher ces vibrations imperceptibles, qui durent autant de jours que votre niveau de Moine. Elles sont inoffensives jusqu'à ce que vous utilisiez une action pour y mettre fin. Vous pouvez aussi, quand vous faites l'action Attaque à votre tour, renoncer à l'une des attaques pour y mettre fin. Pour cela, vous et la cible devez être sur le même plan d'existence. Quand vous mettez fin aux vibrations, la cible fait un jet de sauvegarde de Constitution : elle subit 10d12 dégâts de force en cas d'échec, la moitié en cas de réussite.",
            "Une seule créature à la fois peut subir l'effet de cette aptitude. Vous pouvez aussi mettre fin aux vibrations sans leur faire de mal (sans action).",
          ].join('\n'),
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: 'Arts martiaux',
      page: 127,
      description: [
        "Votre pratique des arts martiaux vous fait maîtriser des styles de combat fondés sur vos attaques à mains nues et vos armes de Moine : les armes courantes de corps à corps, et les armes de guerre ayant la propriété Légère.",
        "Tant que vous êtes à mains nues ou maniez des armes de Moine, sans porter d'armure ni de bouclier, vous recevez les bénéfices suivants.",
        "Attaque à mains nues supplémentaire. Vous pouvez faire une attaque à mains nues par une action Bonus.",
        "Dé d'Arts martiaux. Vous pouvez lancer 1d6 à la place des dégâts normaux de votre attaque à mains nues et de vos armes de Moine. Ce dé change à certains niveaux de Moine (colonne Arts martiaux).",
        "Attaques lestes. Vous pouvez utiliser votre modificateur de Dextérité au lieu de celui de Force pour les jets d'attaque et de dégâts de vos attaques à mains nues et de vos armes de Moine. De plus, quand vous utilisez l'option Bousculade ou Lutte de votre attaque à mains nues, vous pouvez utiliser votre modificateur de Dextérité au lieu de celui de Force pour en calculer le DD de sauvegarde.",
      ].join('\n'),
      // MdJ 2024 p. 128 : colonne Arts martiaux
      effects: [scale('Arts martiaux', [[1, '1d6'], [5, '1d8'], [11, '1d10'], [17, '1d12']])],
    },
    {
      level: 1,
      name: 'Défense sans armure',
      page: 127,
      description: "Tant que vous ne portez pas d'armure ni de bouclier, votre classe d'armure de base est égale à 10 + vos modificateurs de Dextérité et de Sagesse.",
    },
    {
      level: 2,
      name: 'Credo du moine',
      page: 127,
      description: [
        "Votre discipline et votre entraînement vous permettent de puiser dans une source d'énergie extraordinaire : le Credo, mesuré en points de Credo. Votre niveau de Moine donne votre nombre de points (colonne Points de Credo).",
        "Vous dépensez ces points pour renforcer ou alimenter certaines aptitudes de Moine. Vous commencez avec trois de ces aptitudes : Déluge de coups, Patience défensive et Porté par le vent.",
        "Un point de Credo dépensé n'est plus disponible jusqu'à la fin d'un Repos court ou long, qui vous rend tous vos points dépensés.",
        "Le DD de sauvegarde des aptitudes de Credo qui en imposent un est égal à 8 + votre modificateur de Sagesse + votre bonus de maîtrise.",
        "Déluge de coups. Vous pouvez dépenser 1 point de Credo pour faire deux attaques à mains nues par une action Bonus.",
        "Patience défensive. Vous pouvez prendre l'action Désengagement par une action Bonus. Ou bien, en dépensant 1 point de Credo, prendre à la fois les actions Désengagement et Esquive par une action Bonus.",
        "Porté par le vent. Vous pouvez prendre l'action Pointe par une action Bonus. Ou bien, en dépensant 1 point de Credo, prendre à la fois les actions Désengagement et Pointe par une action Bonus ; votre distance de saut est alors doublée pour le tour.",
      ].join('\n'),
      // MdJ 2024 p. 128 : colonne Points de Credo (le niveau de Moine, à partir du niveau 2)
      effects: [scale('Points de Credo', [[1, '—'], ...Array.from({ length: 19 }, (_, i): [number, string] => [i + 2, String(i + 2)])])],
    },
    {
      level: 2,
      name: 'Déplacement sans armure',
      page: 128,
      description:
        "Votre Vitesse augmente de 3 m tant que vous ne portez pas d'armure ni de bouclier. Ce bonus augmente à certains niveaux de Moine (colonne Déplacement sans armure).",
      // MdJ 2024 p. 128 : colonne Déplacement sans armure
      effects: [scale('Déplacement sans armure', [[1, '—'], [2, '+3 m'], [6, '+4,50 m'], [10, '+6 m'], [14, '+7,50 m'], [18, '+9 m']])],
    },
    {
      level: 2,
      name: 'Métabolisme surnaturel',
      page: 128,
      description:
        "Quand vous jouez l'Initiative, vous pouvez récupérer tous vos points de Credo dépensés. Vous lancez alors votre dé d'Arts martiaux et regagnez autant de points de vie que votre niveau de Moine + le résultat du dé.\nIl faut ensuite terminer un Repos long pour recommencer.",
    },
    {
      level: 3,
      name: "Déviation d'assaut",
      page: 128,
      description:
        "Quand un jet d'attaque vous touche et que ses dégâts comprennent des dégâts contondants, perforants ou tranchants, vous pouvez jouer votre Réaction pour réduire le total des dégâts de l'attaque de 1d10 + votre modificateur de Dextérité + votre niveau de Moine.\nSi vous réduisez ainsi les dégâts à 0, vous pouvez dépenser 1 point de Credo pour renvoyer une partie de l'impact : choisissez une créature que vous voyez à 1,50 m ou moins (attaque au corps à corps) ou à 18 m ou moins et sans Abri total (attaque à distance). Elle doit réussir un jet de sauvegarde de Dextérité, sinon elle subit des dégâts égaux à deux jets de votre dé d'Arts martiaux + votre modificateur de Dextérité, du même type que ceux de l'attaque.",
    },
    {
      level: 3,
      name: 'Sous-classe de Moine',
      page: 129,
      description:
        "Vous choisissez une sous-classe de Moine : Credo des Éléments, Credo de la Miséricorde, Credo de l'Ombre ou Credo de la Paume. Elle vous donne des aptitudes à certains niveaux de Moine, jusqu'à votre niveau actuel.",
    },
    ...ASI('de Moine', [4, 8, 12, 16], 129),
    {
      level: 4,
      name: 'Chute ralentie',
      page: 129,
      description: 'Vous pouvez jouer votre Réaction pour réduire les dégâts de chute que vous subissez de cinq fois votre niveau de Moine.',
    },
    {
      level: 5,
      name: 'Attaque supplémentaire',
      page: 129,
      description: "Vous attaquez deux fois au lieu d'une quand vous prenez l'action Attaque à votre tour.",
    },
    {
      level: 5,
      name: 'Frappe étourdissante',
      page: 129,
      description:
        "Une fois par tour, quand vous touchez une créature avec une arme de Moine ou une attaque à mains nues, vous pouvez dépenser 1 point de Credo pour tenter une frappe étourdissante. La cible fait un jet de sauvegarde de Constitution. En cas d'échec, elle a l'état Étourdi jusqu'au début de votre tour suivant. En cas de réussite, sa Vitesse est réduite de moitié jusqu'au début de votre tour suivant, et le prochain jet d'attaque contre elle avant ce moment a l'Avantage.",
    },
    {
      level: 6,
      name: 'Frappes renforcées',
      page: 129,
      description: "Quand vous infligez des dégâts avec une attaque à mains nues, ils peuvent être, à votre choix, des dégâts de force ou du type normal de l'attaque.",
    },
    {
      level: 7,
      name: 'Esquive totale',
      page: 129,
      description:
        "Quand un effet vous permet un jet de sauvegarde de Dextérité pour ne subir que la moitié des dégâts, vous ne subissez aucun dégât en cas de réussite et seulement la moitié en cas d'échec.\nVous ne profitez pas de cette aptitude si vous avez l'état Neutralisé.",
    },
    {
      level: 9,
      name: 'Mouvement acrobatique',
      page: 129,
      description: "Tant que vous ne portez pas d'armure ni de bouclier, vous pouvez vous déplacer à votre tour le long de surfaces verticales et sur les liquides sans tomber.",
    },
    {
      level: 10,
      name: 'Autosubsistance',
      page: 129,
      description:
        "Par la seule force de l'esprit, vous pouvez mettre fin à l'un de ces états qui vous affecte, à la fin de chacun de vos tours : Charmé, Effrayé ou Empoisonné.\nDe plus, manquer de nourriture et d'eau ne vous fait pas subir de niveaux d'Épuisement.",
    },
    {
      level: 10,
      name: 'Credo accru',
      page: 129,
      description: [
        'Déluge de coups, Patience défensive et Porté par le vent reçoivent les bénéfices suivants.',
        'Déluge de coups. Vous pouvez dépenser 1 point de Credo pour faire trois attaques à mains nues au lieu de deux.',
        "Patience défensive. Quand vous dépensez un point de Credo pour l'utiliser, vous recevez des points de vie temporaires égaux à deux jets de votre dé d'Arts martiaux.",
        "Porté par le vent. Quand vous dépensez un point de Credo pour l'utiliser, vous pouvez choisir une créature consentante à 1,50 m ou moins, de taille G ou inférieure, et la déplacer avec vous jusqu'à la fin de votre tour. Son déplacement ne provoque pas d'attaques d'Opportunité.",
      ].join('\n'),
    },
    {
      level: 13,
      name: 'Parade énergétique',
      page: 129,
      description: "Vous pouvez désormais utiliser Déviation d'assaut contre les attaques qui infligent tout type de dégâts, et plus seulement des dégâts contondants, perforants ou tranchants.",
    },
    {
      level: 14,
      name: 'Survivant discipliné',
      page: 129,
      description:
        "Votre discipline physique et mentale vous donne la maîtrise de tous les jets de sauvegarde.\nDe plus, quand vous ratez un jet de sauvegarde, vous pouvez dépenser 1 point de Credo pour le rejouer ; le nouveau jet s'applique.",
      effects: (['str', 'dex', 'con', 'int', 'wis', 'cha'] as const).map((key): TraitEffect => ({ type: 'maitrise', kind: 'sauvegarde', key })),
    },
    {
      level: 15,
      name: 'Credo parachevé',
      page: 129,
      description: "Quand vous jouez l'Initiative sans utiliser Métabolisme surnaturel, s'il vous reste moins de 4 points de Credo, vous en récupérez jusqu'à en avoir 4.",
    },
    {
      level: 18,
      name: 'Défense supérieure',
      page: 129,
      description:
        "Au début de votre tour, vous pouvez dépenser 3 points de Credo pour consolider votre corps pendant 1 minute (l'effet prend fin si vous avez l'état Neutralisé). Pendant ce temps, vous avez la Résistance à tous les dégâts sauf de force.",
    },
    EPIC(129, "Faveur d'attaque irrésistible"),
    {
      level: 20,
      name: 'Esprit et corps',
      page: 129,
      description: "Votre corps et votre esprit atteignent de nouveaux sommets. Vos valeurs de Dextérité et de Sagesse augmentent de 4, jusqu'à un maximum de 25.",
    },
  ],
  options: [],
};

// ------------------------------------------------------------------ Paladin (MdJ 2024 p. 147-149)

const alwaysSpell = (spell: string, freeCast: 'repos_long' | null): TraitEffect => ({
  type: 'sort', spell, alwaysPrepared: true, freeCast, abilityChoice: null, ability: null,
});

const oathSpellsText = (oath: string) =>
  `La magie de votre serment veille à ce que certains sorts soient toujours disponibles : quand vous atteignez un niveau de Paladin de la table Sorts du Serment ${oath}, les sorts indiqués sont toujours préparés pour vous.`;

const PALADIN: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 151-152
    'Serment des Anciens': {
      description:
        "Préservez la vie et la lumière en ce monde. Le Serment des Anciens remonte au temps des premiers elfes. Les Paladins qui prêtent ce serment vénèrent la lumière : ils placent la beauté du monde et sa préservation au-dessus des concepts d'honneur, de courage et de justice. Ils ornent souvent leur armure et leur tenue d'images de plantes en pleine croissance, de feuilles, de bois de cerf ou de fleurs, pour montrer leur engagement à préserver la vie et la lumière.\nPréceptes : préserver la lumière de l'espoir ; protéger la vie ; apprécier les arts et le rire.",
      features: [
        {
          level: 3,
          name: 'Courroux de la nature',
          page: 151,
          description:
            "Par l'action Magie, vous pouvez dépenser une utilisation de votre Conduit divin pour faire apparaître des lianes spectrales autour des créatures proches. Chaque créature de votre choix que vous voyez à 4,50 m ou moins doit réussir un jet de sauvegarde de Force, sinon elle a l'état Entravé pendant 1 minute. Une créature Entravée refait le jet de sauvegarde à la fin de chacun de ses tours et met fin à l'effet sur elle-même en cas de réussite.",
        },
        {
          level: 3,
          name: 'Sorts du Serment des Anciens',
          page: 151,
          description: [
            oathSpellsText('des Anciens'),
            'Niveau 3. communication avec les animaux, frappe piégeuse',
            'Niveau 5. foulée brumeuse, rayon de lune',
            "Niveau 9. croissance végétale, protection contre l'énergie",
            'Niveau 13. peau de pierre, tempête de grêle',
            'Niveau 17. communion avec la nature, passage par les arbres',
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Communication avec les animaux', 'Frappe piégeuse']],
            [5, ['Foulée brumeuse', 'Rayon de lune']],
            [9, ['Croissance végétale', "Protection contre l'énergie"]],
            [13, ['Peau de pierre', 'Tempête de grêle']],
            [17, ['Communion avec la nature', 'Passage par les arbres']],
          ]),
        },
        {
          level: 7,
          name: 'Aura de garde',
          page: 152,
          description:
            "La magie des anciens pèse si fort sur vous qu'elle forme une barrière occulte qui atténue les énergies venues d'au-delà du Plan Matériel : vous et vos alliés avez la Résistance aux dégâts nécrotiques, psychiques et radiants tant que vous êtes dans votre Aura de protection.",
        },
        {
          level: 15,
          name: 'Sentinelle impérissable',
          page: 152,
          description: [
            "Quand vous tombez à 0 point de vie sans être tué sur le coup, vous pouvez tomber à 1 point de vie à la place, puis récupérer un nombre de points de vie égal à trois fois votre niveau de Paladin. Il faut ensuite terminer un Repos long pour réutiliser cette aptitude.",
            "De plus, vous ne pouvez pas être vieilli par magie, et l'âge ne marque plus votre corps.",
          ].join('\n'),
        },
        {
          level: 20,
          name: 'Champion des Anciens',
          page: 152,
          description: [
            "Par une action Bonus, vous imprégnez votre Aura de protection de puissance primordiale, ce qui vous donne les bénéfices suivants pendant 1 minute, ou jusqu'à ce que vous y mettiez fin (sans action). Il faut ensuite terminer un Repos long pour réutiliser cette aptitude. Vous pouvez aussi en récupérer l'usage en dépensant un emplacement de sort du 5e niveau (sans action).",
            "Adversité diminuée. Les ennemis dans l'aura ont le Désavantage à leurs jets de sauvegarde contre vos sorts et vos options de Conduit divin.",
            "Régénération. Au début de chacun de vos tours, vous récupérez 10 points de vie.",
            "Sorts rapides. Chaque fois que vous lancez un sort dont le temps d'incantation est d'une action, vous pouvez le lancer par une action Bonus à la place.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 152-153
    'Serment de Dévotion': {
      description:
        "Défendez les idéaux d'ordre et de justice. Le Serment de Dévotion lie les Paladins aux idéaux de justice et d'ordre. Ces Paladins sont l'incarnation vivante du preux chevalier en armure étincelante. Ils respectent un code de conduite très strict, et certains, pour le meilleur ou pour le pire, imposent la même rigueur au reste du monde. Beaucoup de ceux qui prêtent ce serment sont les fidèles d'une divinité Loyale Bonne et mesurent leur dévotion à l'aune des préceptes de ce dieu. D'autres prennent les anges pour idéal et ornent leur casque ou leurs armoiries d'ailes angéliques.\nPréceptes : que sa parole ait toujours valeur de promesse ; protéger les faibles et ne jamais avoir peur d'agir ; montrer l'exemple par des actes honorables.",
      features: [
        {
          level: 3,
          name: 'Arme sacrée',
          page: 153,
          description: [
            "Quand vous faites l'action Attaque, vous pouvez dépenser une utilisation de votre Conduit divin pour imprégner d'énergie positive une arme de corps à corps que vous tenez. Pendant 10 minutes, ou jusqu'à ce que vous réutilisiez cette aptitude, vous ajoutez votre modificateur de Charisme aux jets d'attaque faits avec cette arme (bonus minimal de +1), et chaque fois que vous touchez avec elle, elle inflige au choix son type de dégâts normal ou des dégâts radiants.",
            "L'arme émet aussi une Lumière vive sur 6 m et une Lumière faible sur 6 m de plus.",
            "Vous pouvez mettre fin à cet effet plus tôt (sans action). L'effet prend fin aussi si vous ne portez plus l'arme.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts du Serment de Dévotion',
          page: 153,
          description: [
            oathSpellsText('de Dévotion'),
            'Niveau 3. bouclier de la foi, protection contre le mal et le bien',
            'Niveau 5. aide, zone de vérité',
            "Niveau 9. dissipation de la magie, lueur d'espoir",
            'Niveau 13. gardien de la foi, liberté de mouvement',
            'Niveau 17. colonne de flamme, communion',
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Bouclier de la foi', 'Protection contre le mal et le bien']],
            [5, ['Aide', 'Zone de vérité']],
            [9, ['Dissipation de la magie', "Lueur d'espoir"]],
            [13, ['Gardien de la foi', 'Liberté de mouvement']],
            [17, ['Colonne de flamme', 'Communion']],
          ]),
        },
        {
          level: 7,
          name: 'Aura de dévotion',
          page: 153,
          description:
            "Vous et vos alliés êtes immunisés contre l'état Charmé tant que vous êtes dans votre Aura de protection. Si un allié Charmé entre dans l'aura, cet état n'a plus d'effet sur lui tant qu'il y reste.",
        },
        {
          level: 15,
          name: 'Châtiment de protection',
          page: 153,
          description:
            "Votre châtiment magique rayonne désormais d'énergie protectrice. Chaque fois que vous lancez châtiment divin, vous et vos alliés avez un Abri partiel dans votre Aura de protection jusqu'au début de votre tour suivant. L'aura a ce bénéfice même pour vous.",
        },
        {
          level: 20,
          name: 'Nimbe sacré',
          page: 153,
          description: [
            "Par une action Bonus, vous renforcez votre Aura de protection d'une puissance sacrée, ce qui vous donne les bénéfices suivants pendant 10 minutes, ou jusqu'à ce que vous y mettiez fin (sans action). Il faut ensuite terminer un Repos long pour réutiliser cette aptitude. Vous pouvez aussi en récupérer l'usage en dépensant un emplacement de sort du 5e niveau (sans action).",
            "Dégâts radiants. Chaque fois qu'un ennemi commence son tour dans l'aura, il subit des dégâts radiants égaux à votre modificateur de Charisme + votre bonus de maîtrise.",
            "Lumière du soleil. L'aura est emplie d'une Lumière vive qui est la lumière du soleil.",
            "Périmètre sacré. Vous avez l'Avantage à tout jet de sauvegarde imposé par un Fiélon ou un Mort-vivant.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 153-154
    'Serment de Gloire': {
      description:
        "Visez les sommets de l'héroïsme. Les Paladins qui prêtent le Serment de Gloire sont convaincus qu'eux-mêmes et leurs compagnons sont voués à la gloire par l'héroïsme. Ils s'entraînent sans relâche et épaulent leurs amis pour que tous soient prêts quand le destin appellera.\nPréceptes : se faire connaître par ses exploits ; affronter les épreuves avec courage ; inspirer les autres à rechercher la gloire.",
      features: [
        {
          level: 3,
          name: "Athlète d'exception",
          page: 153,
          description:
            "Par une action Bonus, vous pouvez dépenser une utilisation de votre Conduit divin pour renforcer vos capacités athlétiques. Pendant 1 heure, vous avez l'Avantage aux tests de Force (Athlétisme) et de Dextérité (Acrobaties), et la distance de vos sauts en longueur et en hauteur augmente de 3 m (ce déplacement est dépensé normalement).",
        },
        {
          level: 3,
          name: "Châtiment d'exaltation",
          page: 153,
          description:
            "Juste après avoir lancé châtiment divin, vous pouvez dépenser une utilisation de votre Conduit divin pour répartir des points de vie temporaires entre des créatures de votre choix à 9 m ou moins, vous compris. Le total des points de vie temporaires est égal à 2d8 + votre niveau de Paladin, répartis comme vous le voulez.",
        },
        {
          level: 3,
          name: 'Sorts du Serment de Gloire',
          page: 153,
          description: [
            oathSpellsText('de Gloire'),
            'Niveau 3. héroïsme, rayon traçant',
            'Niveau 5. amélioration de caractéristique, arme magique',
            "Niveau 9. hâte, protection contre l'énergie",
            'Niveau 13. compulsion, liberté de mouvement',
            'Niveau 17. mythes et légendes, présence royale de Yolane',
          ].join('\n'),
          effects: subclassSpells([
            [3, ['Héroïsme', 'Rayon traçant']],
            [5, ['Amélioration de caractéristique', 'Arme magique']],
            [9, ['Hâte', "Protection contre l'énergie"]],
            [13, ['Compulsion', 'Liberté de mouvement']],
            [17, ['Mythes et légendes', 'Présence royale de Yolane']],
          ]),
        },
        {
          level: 7,
          name: "Aura d'entrain",
          page: 153,
          description: [
            'Votre Vitesse augmente de 3 m.',
            "De plus, chaque fois qu'un allié entre dans votre Aura de protection pour la première fois lors d'un tour, ou y commence son tour, sa Vitesse augmente de 3 m jusqu'à la fin de son tour suivant.",
          ].join('\n'),
        },
        {
          level: 15,
          name: 'Défense glorieuse',
          page: 154,
          description: [
            "Vous pouvez transformer votre défense en ripostes fulgurantes. Quand une créature que vous voyez à 3 m ou moins (ou vous-même) est touchée par un jet d'attaque, vous pouvez utiliser votre Réaction pour donner à la cible un bonus à la CA contre cette attaque, ce qui peut la faire rater. Le bonus est égal à votre modificateur de Charisme (+1 au minimum). Si l'attaque rate, vous pouvez faire une attaque avec une arme contre l'assaillant dans le cadre de cette Réaction, s'il est à portée de votre arme.",
            "Vous pouvez utiliser cette aptitude autant de fois que votre modificateur de Charisme (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
          ].join('\n'),
        },
        {
          level: 20,
          name: 'Légende vivante',
          page: 154,
          description: [
            "Vous pouvez vous dépasser en puisant dans la légende (exagérée ou non) de vos plus grands exploits. Par une action Bonus, vous recevez les bénéfices suivants pendant 10 minutes. Il faut ensuite terminer un Repos long pour réutiliser cette aptitude. Vous pouvez aussi en récupérer l'usage en dépensant un emplacement de sort du 5e niveau (sans action).",
            "Charismatique. Vous êtes nimbé d'une présence d'outre-monde : vous avez l'Avantage à tous les tests de Charisme.",
            "Frappe infaillible. Une fois à chacun de vos tours, quand vous ratez un jet d'attaque avec une arme, vous pouvez décider que l'attaque touche.",
            "Relance des jets de sauvegarde. Si vous ratez un jet de sauvegarde, vous pouvez utiliser votre Réaction pour le relancer. Vous devez garder le nouveau jet.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 154-155
    'Serment de Vengeance': {
      description:
        "Châtiez les scélérats à tout prix. Le Serment de Vengeance est l'engagement solennel de punir ceux qui ont commis de graves méfaits. Quand les armées du mal massacrent des villageois sans défense, quand un tyran défie la volonté des dieux, quand une guilde de voleurs devient trop violente, quand un dragon se déchaîne dans la campagne : en ces heures sombres, des Paladins se lèvent pour prêter le Serment de Vengeance et redresser les torts.\nPréceptes : être sans pitié envers les scélérats ; lutter contre l'injustice et ses causes ; porter secours aux victimes de l'injustice.",
      features: [
        {
          level: 3,
          name: 'Sorts du Serment de Vengeance',
          page: 154,
          description: [
            oathSpellsText('de Vengeance'),
            'Niveau 3. imprécation, marque du chasseur',
            'Niveau 5. foulée brumeuse, immobilisation de personne',
            "Niveau 9. hâte, protection contre l'énergie",
            'Niveau 13. bannissement, porte dimensionnelle',
            'Niveau 17. immobilisation de monstre, scrutation',
          ].join('\n'),
          // MdJ 2024 p. 155 (table Sorts du Serment de Vengeance)
          effects: subclassSpells([
            [3, ['Imprécation', 'Marque du chasseur']],
            [5, ['Foulée brumeuse', 'Immobilisation de personne']],
            [9, ['Hâte', "Protection contre l'énergie"]],
            [13, ['Bannissement', 'Porte dimensionnelle']],
            [17, ['Immobilisation de monstre', 'Scrutation']],
          ]),
        },
        {
          level: 3,
          name: "Vœu d'hostilité",
          page: 155,
          description: [
            "Quand vous faites l'action Attaque, vous pouvez dépenser une utilisation de votre Conduit divin pour prononcer un vœu d'hostilité contre une créature que vous voyez à 9 m ou moins. Vous avez l'Avantage aux jets d'attaque contre elle pendant 1 minute, ou jusqu'à ce que vous réutilisiez cette aptitude.",
            "Si la créature tombe à 0 point de vie avant la fin du vœu, vous pouvez le transférer sur une autre créature à 9 m ou moins de vous (sans action).",
          ].join('\n'),
        },
        {
          level: 7,
          name: 'Vengeur implacable',
          page: 155,
          description:
            "Votre concentration surnaturelle vous permet d'empêcher la retraite d'un ennemi. Quand vous touchez une créature avec une attaque d'opportunité, vous pouvez réduire sa Vitesse à 0 jusqu'à la fin du tour en cours. Vous pouvez ensuite vous déplacer d'au plus la moitié de votre Vitesse dans le cadre de la même Réaction. Ce déplacement ne provoque pas d'attaques d'opportunité.",
        },
        {
          level: 15,
          name: 'Esprit de la vengeance',
          page: 155,
          description:
            "Juste après qu'une créature soumise à votre Vœu d'hostilité a touché ou raté avec un jet d'attaque, vous pouvez utiliser votre Réaction pour faire contre elle une attaque de corps à corps si elle est à portée.",
        },
        {
          level: 20,
          name: 'Ange vengeur',
          page: 155,
          description: [
            "Par une action Bonus, vous recevez les bénéfices suivants pendant 10 minutes, ou jusqu'à ce que vous y mettiez fin (sans action). Il faut ensuite terminer un Repos long pour réutiliser cette aptitude. Vous pouvez aussi en récupérer l'usage en dépensant un emplacement de sort du 5e niveau (sans action).",
            "Aura effrayante. Chaque fois qu'un ennemi commence son tour dans votre Aura de protection, il doit réussir un jet de sauvegarde de Sagesse, sinon il a l'état Effrayé pendant 1 minute, ou jusqu'à ce qu'il subisse des dégâts. Les jets d'attaque contre la créature Effrayée ont l'Avantage.",
            "Vol. Des ailes spectrales vous poussent dans le dos : vous avez une Vitesse de vol de 18 m et pouvez faire du vol stationnaire.",
          ].join('\n'),
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: "Bottes d'arme",
      page: 147,
      description:
        "Votre entraînement martial vous permet d'utiliser la botte de deux types d'arme de votre choix que vous maîtrisez, par exemple l'épée longue et la javeline.\nEn terminant un Repos long, vous pouvez changer ces types d'arme : par exemple, prendre les bottes de la hallebarde et du fléau d'armes.",
    },
    {
      level: 1,
      name: 'Imposition des mains',
      page: 147,
      description:
        "Votre contact béni peut soigner les blessures. Vous avez une réserve de puissance curative, qui se reconstitue en terminant un Repos long. Elle permet de rendre un total de points de vie égal à cinq fois votre niveau de Paladin.\nPar une action Bonus, vous pouvez toucher une créature (vous compris) et puiser dans la réserve pour lui rendre des points de vie, jusqu'au maximum restant.\nVous pouvez aussi dépenser 5 points de la réserve pour mettre fin à l'état Empoisonné de la créature ; ces points ne lui rendent pas de points de vie.",
      // MdJ 2024 p. 147 : réserve = 5 × niveau de Paladin
      effects: [scale('Réserve d\'Imposition des mains', Array.from({ length: 20 }, (_, i): [number, string] => [i + 1, `${5 * (i + 1)} pv`]))],
    },
    {
      level: 1,
      name: 'Sorts',
      page: 147,
      description: [
        "Vous avez appris à lancer des sorts par la prière et la méditation (règles d'incantation au chapitre 7), pris dans la liste Sorts de Paladin.",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
        "Sorts préparés du 1er niveau et plus. Au départ, deux sorts du 1er niveau de Paladin (héroïsme et châtiment de fournaise sont recommandés). Le nombre suit la colonne Sorts préparés : à chaque augmentation, ajoutez des sorts de Paladin d'un niveau pour lequel vous avez des emplacements. Un Paladin de niveau 5, par exemple, a six sorts du 1er ou du 2e niveau, répartis à son gré.",
        "Les sorts toujours préparés que donne une autre aptitude de Paladin ne comptent pas dans ce nombre, mais sont des sorts de Paladin pour vous.",
        "Modification des sorts préparés. En terminant un Repos long, vous pouvez remplacer un sort de votre liste par un autre sort de Paladin pour lequel vous avez des emplacements.",
        "Caractéristique d'incantation. Charisme.",
        "Focaliseur d'incantation. Un symbole sacré.",
      ].join('\n'),
    },
    {
      level: 2,
      name: 'Châtiment de paladin',
      page: 148,
      description:
        "Le sort châtiment divin est toujours préparé pour vous. De plus, vous pouvez le lancer sans dépenser d'emplacement ; il faut ensuite terminer un Repos long pour le relancer ainsi.",
      effects: [alwaysSpell('Châtiment divin', 'repos_long')],
    },
    {
      level: 2,
      name: 'Style de combat',
      page: 148,
      description:
        "Vous recevez un don de Style de combat de votre choix (chapitre 5). Au lieu de l'un de ces dons, vous pouvez choisir l'option ci-dessous.\nCombattant béni. Vous apprenez deux sorts mineurs de Clerc de votre choix (liste dans la section du Clerc ; assistance et flamme sacrée sont recommandés). Ils sont des sorts de Paladin pour vous, avec le Charisme comme caractéristique d'incantation. À chaque niveau de Paladin, vous pouvez remplacer l'un d'eux par un autre sort mineur de Clerc.",
      effects: [
        {
          type: 'choix', key: 'style', label: 'Style de combat', kind: 'texte', options: ['Don de Style de combat', 'Combattant béni'],
          count: 1, minLevel: 2,
        },
        {
          type: 'choix', key: 'style_combat', label: 'Don de Style de combat', kind: 'don', options: [], count: 1, grants: 'don',
          featCategory: 'style_combat', minLevel: 2, onlyIf: { key: 'style', value: 'Don de Style de combat' },
        },
        {
          type: 'choix', key: 'combattant_beni', label: 'Combattant béni : 2 sorts mineurs de Clerc', kind: 'sort', options: [], count: 2,
          spellLevel: 0, spellList: 'Clerc', grants: 'sort', spellFreeCast: 'aucun', minLevel: 2, onlyIf: { key: 'style', value: 'Combattant béni' },
        },
      ],
    },
    {
      level: 3,
      name: 'Conduit divin',
      page: 148,
      description: [
        "Vous pouvez canaliser l'énergie divine des Plans Extérieurs pour produire des effets magiques. Vous commencez avec un effet : Perception divine. D'autres aptitudes de Paladin en donnent davantage. À chaque utilisation du Conduit divin de cette classe, vous choisissez l'effet.",
        "Vous pouvez utiliser le Conduit divin de cette classe deux fois. Vous regagnez une utilisation en terminant un Repos court, et toutes en terminant un Repos long. Vous recevez une utilisation de plus au niveau 11 de Paladin.",
        "Si un effet de Conduit divin demande un jet de sauvegarde, le DD est celui des sorts de l'aptitude Sorts de cette classe.",
        "Perception divine. Par une action Bonus, vous prenez conscience des créatures Célestes, Fiélons et Morts-vivants. Pendant 10 minutes, ou jusqu'à ce que vous ayez l'état Neutralisé, vous savez où se trouve toute créature de ces types à 18 m ou moins de vous, et connaissez son type. Dans le même rayon, vous détectez aussi tout lieu ou objet consacré ou profané, comme avec le sort sanctification.",
      ].join('\n'),
      // MdJ 2024 p. 148 : colonne Conduit divin
      effects: [scale('Conduit divin', [[1, '—'], [3, '2'], [11, '3']])],
    },
    {
      level: 3,
      name: 'Sous-classe de Paladin',
      page: 149,
      description:
        "Vous choisissez une sous-classe de Paladin : Serment des Anciens, Serment de Dévotion, Serment de Gloire ou Serment de Vengeance. Elle vous donne des aptitudes à certains niveaux de Paladin, jusqu'à votre niveau actuel.\nRompre votre serment (encadré p. 149). Un Paladin qui a rompu son vœu cherche en général l'absolution (veillée, jeûne…), puis prend un nouveau départ. S'il viole son serment sans chercher à faire amende honorable, parlez-en au MJ : il devrait peut-être choisir une sous-classe plus appropriée, voire changer de classe.",
    },
    ...ASI('de Paladin', [4, 8, 12, 16], 149),
    {
      level: 5,
      name: 'Attaque supplémentaire',
      page: 149,
      description: "Vous attaquez deux fois au lieu d'une quand vous prenez l'action Attaque à votre tour.",
    },
    {
      level: 5,
      name: 'Fidèle destrier',
      page: 149,
      description:
        "Vous pouvez faire appel à un destrier d'outre-monde : le sort appel de destrier est toujours préparé pour vous.\nVous pouvez aussi le lancer une fois sans dépenser d'emplacement ; il faut ensuite terminer un Repos long pour le relancer ainsi.",
      effects: [alwaysSpell('Appel de destrier', 'repos_long')],
    },
    {
      level: 6,
      name: 'Aura de protection',
      page: 149,
      description:
        "Vous émettez une aura protectrice invisible : une Émanation de 3 m autour de vous. Elle est inactive tant que vous avez l'état Neutralisé.\nVous et vos alliés dans l'aura recevez un bonus aux jets de sauvegarde égal à votre modificateur de Charisme (minimum +1).\nSi un autre Paladin est présent, une créature ne profite que d'une seule Aura de protection à la fois : elle choisit laquelle.",
      // MdJ 2024 p. 149 : Émanation de 3 m, 9 m à partir du niveau 18 (Aura étendue)
      effects: [scale('Aura', [[1, '—'], [6, '3 m'], [18, '9 m']])],
    },
    {
      level: 9,
      name: "Abjuration d'ennemis",
      page: 149,
      description:
        "Par l'action Magie, vous pouvez dépenser une utilisation du Conduit divin de cette classe pour terroriser vos ennemis. En brandissant votre symbole sacré ou votre arme, vous ciblez autant de créatures que votre modificateur de Charisme (une au minimum), que vous voyez à 18 m ou moins. Chaque cible doit réussir un jet de sauvegarde de Sagesse, sinon elle a l'état Effrayé pendant 1 minute ou jusqu'à ce qu'elle subisse des dégâts. Tant qu'elle est ainsi Effrayée, la cible ne peut faire qu'une seule de ces choses à son tour : se déplacer, prendre une action ou prendre une action Bonus.",
    },
    {
      level: 10,
      name: 'Aura de courage',
      page: 149,
      description:
        "Vous et vos alliés avez l'Immunité contre l'état Effrayé tant que vous êtes dans votre Aura de protection. Si un allié Effrayé entre dans l'aura, cet état n'a pas d'effet sur lui tant qu'il y reste.",
    },
    {
      level: 11,
      name: 'Frappes radiantes',
      page: 149,
      description:
        "Vos frappes sont désormais chargées de puissance surnaturelle. Quand vous touchez une cible avec un jet d'attaque fait avec une arme de corps à corps ou une attaque à mains nues, elle subit 1d8 dégâts radiants supplémentaires.",
    },
    {
      level: 14,
      name: 'Toucher réparateur',
      page: 149,
      description:
        "Quand vous utilisez Imposition des mains sur une créature, vous pouvez aussi mettre fin à un ou plusieurs de ces états : Assourdi, Aveuglé, Charmé, Effrayé, Étourdi ou Paralysé. Chaque état supprimé coûte 5 points de la réserve d'Imposition des mains ; ces points ne rendent pas de points de vie à la créature.",
    },
    {
      level: 18,
      name: 'Aura étendue',
      page: 149,
      description: 'Votre Aura de protection devient une Émanation de 9 m.',
    },
    EPIC(149, 'Faveur de vision lucide'),
  ],
  options: [],
};

// ------------------------------------------------------------------ Rôdeur (MdJ 2024 p. 157-159)

const rangerSpellsText = (table: string) =>
  `Quand vous atteignez un niveau de Rôdeur de la table ${table}, les sorts indiqués sont toujours préparés pour vous.`;

const RODEUR: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 160-162
    Belluaire: {
      description:
        "Forgez un lien avec une bête sauvage. Le Belluaire noue un lien mystique avec un animal spécial, grâce à la magie primitive et à un lien profond avec le monde naturel.",
      features: [
        {
          level: 3,
          name: 'Compagnon primitif',
          page: 160,
          description: [
            "Vous convoquez magiquement une bête primitive, qui tire sa force de votre lien avec la nature. Choisissez son profil : bête des cieux, bête des mers ou bête des terres. Choisissez aussi le type d'animal, en prenant une Bête adaptée au profil. Quelle que soit la bête choisie, elle porte des marques primitives qui révèlent son origine surnaturelle.",
            "La bête est Amicale envers vous et vos compagnons, et elle obéit à vos ordres. Elle disparaît si vous mourez.",
            "La Bête au combat. Au combat, la bête agit à votre tour. Elle peut se déplacer et utiliser sa Réaction d'elle-même, mais la seule action qu'elle fait est Esquiver, sauf si vous utilisez une action Bonus pour lui ordonner de faire une action de son profil ou une autre action. Vous pouvez aussi renoncer à l'une de vos attaques quand vous faites l'action Attaque pour lui ordonner de faire l'action Frappe de la Bête. Si vous avez l'état Neutralisé, la bête agit d'elle-même et n'est pas limitée à l'action Esquiver.",
            "Restaurer ou remplacer la Bête. Si la bête est morte depuis moins d'une heure, vous pouvez utiliser l'action Magie pour la toucher et dépenser un emplacement de sort. La bête revient à la vie au bout d'1 minute avec tous ses points de vie.",
            "Chaque fois que vous terminez un Repos long, vous pouvez convoquer une autre bête primitive, qui apparaît dans un espace inoccupé à 1,50 m ou moins. Vous choisissez son profil et son apparence. Si vous avez déjà une bête de cette aptitude, l'ancienne disparaît quand la nouvelle apparaît.",
            "Bête des cieux (p. 161). Bête de taille P, Neutre. CA 13 + votre modificateur de Sagesse. PV 4 + quatre fois votre niveau de Rôdeur (la bête a autant de dés de vie, des d6, que votre niveau de Rôdeur). Vitesse 3 m, vol 18 m. For 6 (-2), Dex 16 (+3), Con 13 (+1), Int 8 (-1), Sag 14 (+2), Cha 11 (+0). Vision dans le noir 18 m, Perception passive 12. Comprend les langues que vous parlez. FP aucun (PX 0 ; bonus de maîtrise égal au vôtre). Lien primordial : ajoute votre bonus de maîtrise à tout test de caractéristique et jet de sauvegarde. Repli aérien : ne provoque pas d'attaque d'opportunité en quittant en vol l'allonge d'un ennemi. Frappe de la Bête : attaque au corps à corps, bonus égal à votre modificateur d'attaque des sorts, allonge 1,50 m ; touché : 1d4 + 3 + votre modificateur de Sagesse dégâts tranchants.",
            "Bête des mers (p. 162). Bête de taille M, Neutre. CA 13 + votre modificateur de Sagesse. PV 5 + cinq fois votre niveau de Rôdeur (autant de dés de vie, des d8, que votre niveau de Rôdeur). Vitesse 1,50 m, nage 18 m. For 14 (+2), Dex 14 (+2), Con 15 (+2), Int 8 (-1), Sag 14 (+2), Cha 11 (+0). Vision dans le noir 27 m, Perception passive 12. Comprend les langues que vous parlez. FP aucun (PX 0 ; bonus de maîtrise égal au vôtre). Amphibie : respire sous l'eau comme à l'air libre. Lien primordial (comme ci-dessus). Frappe de la Bête : attaque au corps à corps, bonus égal à votre modificateur d'attaque des sorts, allonge 1,50 m ; touché : 1d6 + 2 + votre modificateur de Sagesse dégâts contondants ou perforants (choisis à la convocation), et la cible a l'état Agrippé (DD d'évasion égal à votre DD de sauvegarde des sorts).",
            "Bête des terres (p. 162). Bête de taille M, Neutre. CA 13 + votre modificateur de Sagesse. PV 5 + cinq fois votre niveau de Rôdeur (autant de dés de vie, des d8, que votre niveau de Rôdeur). Vitesse 12 m, escalade 12 m. For 14 (+2), Dex 14 (+2), Con 15 (+2), Int 8 (-1), Sag 14 (+2), Cha 11 (+0). Vision dans le noir 18 m, Perception passive 12. Comprend les langues que vous parlez. FP aucun (PX 0 ; bonus de maîtrise égal au vôtre). Lien primordial (comme ci-dessus). Frappe de la Bête : attaque au corps à corps, bonus égal à votre modificateur d'attaque des sorts, allonge 1,50 m ; touché : 1d8 + 2 + votre modificateur de Sagesse dégâts contondants, perforants ou tranchants (choisis à la convocation). Si la bête s'est déplacée d'au moins 6 m en ligne droite vers la cible juste avant de la toucher, la cible subit 1d6 dégâts supplémentaires du même type, et l'état À terre si elle est de taille G ou inférieure.",
          ].join('\n'),
          effects: [{ type: 'choix', key: 'compagnon_primitif', label: 'Compagnon primitif : profil (change après un Repos long)', kind: 'texte', options: ['Bête des cieux', 'Bête des mers', 'Bête des terres'], count: 1, minLevel: 3 }],
        },
        {
          level: 7,
          name: 'Coordination facilitée',
          page: 161,
          description: [
            "Quand vous utilisez une action Bonus pour ordonner à votre compagnon primitif de faire une action, vous pouvez aussi lui ordonner de faire l'action Désengagement, Esquiver, Pointe ou Soutien par une action Bonus.",
            "De plus, chaque fois qu'il touche avec un jet d'attaque et inflige des dégâts, vous choisissez s'il inflige des dégâts de force ou son type de dégâts normal.",
          ].join('\n'),
        },
        {
          level: 11,
          name: 'Fureur bestiale',
          page: 161,
          description: [
            "Quand vous ordonnez à votre compagnon primitif de faire l'action Frappe de la Bête, il peut l'utiliser deux fois.",
            "La première fois lors d'un tour qu'il touche une créature soumise à votre marque du chasseur, la bête inflige aussi des dégâts de force supplémentaires égaux aux dégâts supplémentaires de ce sort.",
          ].join('\n'),
        },
        {
          level: 15,
          name: 'Partage des sorts',
          page: 161,
          description: "Quand vous lancez un sort qui vous prend pour cible, vous pouvez aussi faire affecter par ce sort votre compagnon primitif, s'il est à 9 m ou moins de vous.",
        },
      ],
    },
    // MdJ 2024 p. 162
    Chasseur: {
      description:
        "Protégez la nature et les braves gens de la destruction. Vous traquez des proies dans la nature et ailleurs, grâce à vos talents de chasseur, pour protéger la faune, la flore et les braves gens partout où les forces de destruction menacent.",
      features: [
        {
          level: 3,
          name: 'Proie du chasseur',
          page: 162,
          description: [
            "Vous recevez au choix l'une des options suivantes. Chaque fois que vous terminez un Repos court ou long, vous pouvez changer d'option.",
            "Briseur de hordes. Une fois à chacun de vos tours, quand vous faites une attaque avec une arme, vous pouvez faire une autre attaque avec la même arme contre une autre créature à 1,50 m ou moins de la première cible et à portée de l'arme, si vous ne l'avez pas encore attaquée à ce tour.",
            "Goût du sang. Votre ténacité vient à bout des ennemis les plus robustes. Quand vous touchez une créature avec une arme, elle subit 1d8 dégâts supplémentaires s'il lui manque des points de vie. Vous ne pouvez infliger ces dégâts supplémentaires qu'une fois par tour.",
          ].join('\n'),
          effects: [{ type: 'choix', key: 'proie_chasseur', label: 'Proie du chasseur (change après un Repos court ou long)', kind: 'texte', options: ['Briseur de hordes', 'Goût du sang'], count: 1, minLevel: 3 }],
        },
        {
          level: 3,
          name: 'Savoir du Chasseur',
          page: 162,
          description:
            "Vous appelez les forces de la nature à révéler les forces et faiblesses de votre proie. Quand une créature est soumise à votre marque du chasseur, vous savez si elle a des Immunités, des Résistances ou des Vulnérabilités, et lesquelles.",
        },
        {
          level: 7,
          name: 'Tactiques défensives',
          page: 162,
          description: [
            "Vous recevez au choix l'une des options suivantes. Chaque fois que vous terminez un Repos court ou long, vous pouvez changer d'option.",
            "Cauchemar de la horde. Les attaques d'opportunité contre vous ont le Désavantage.",
            "Défense contre les attaques multiples. Quand une créature vous touche avec un jet d'attaque, elle a le Désavantage à tous ses autres jets d'attaque contre vous pendant ce tour.",
          ].join('\n'),
          effects: [{ type: 'choix', key: 'tactiques_defensives', label: 'Tactiques défensives (change après un Repos court ou long)', kind: 'texte', options: ['Cauchemar de la horde', 'Défense contre les attaques multiples'], count: 1, minLevel: 7 }],
        },
        {
          level: 11,
          name: 'Proie du chasseur supérieure',
          page: 162,
          description:
            "Une fois par tour, quand vous infligez des dégâts à une créature soumise à votre marque du chasseur, vous pouvez aussi infliger les dégâts supplémentaires de ce sort à une autre créature que vous voyez à 9 m ou moins de la première.",
        },
        {
          level: 15,
          name: 'Défense de chasseur supérieure',
          page: 162,
          description: "Quand vous subissez des dégâts, vous pouvez utiliser votre Réaction pour avoir la Résistance à ces dégâts et à tous les autres dégâts du même type jusqu'à la fin du tour en cours.",
        },
      ],
    },
    // MdJ 2024 p. 163-164
    'Traqueur des ténèbres': {
      description:
        "Puisez dans la magie de l'Ombre pour terrasser vos proies. À l'aise dans les recoins les plus sombres, les Traqueurs des ténèbres utilisent une magie tirée de la Gisombre pour combattre les ennemis tapis dans l'obscurité.",
      features: [
        {
          level: 3,
          name: 'Embuscade effrayante',
          page: 163,
          description: [
            "Vous maîtrisez l'art de l'embuscade redoutable, ce qui vous donne les bénéfices suivants.",
            "Bonus d'Initiative. Quand vous jouez l'Initiative, vous pouvez ajouter votre modificateur de Sagesse au jet.",
            "Frappe effroyable. Quand vous attaquez une créature et la touchez avec une arme, vous pouvez lui infliger 2d6 dégâts psychiques supplémentaires. Vous ne pouvez profiter de ce bénéfice qu'une fois par tour, et autant de fois que votre modificateur de Sagesse (une fois au minimum) ; vous récupérez ces utilisations en terminant un Repos long.",
            "Prestesse de l'embusqué. Au début de votre premier tour de chaque combat, votre Vitesse augmente de 3 m jusqu'à la fin de ce tour.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Sorts de Traqueur des ténèbres',
          page: 163,
          description: [
            rangerSpellsText('Sorts de Traqueur des ténèbres'),
            'Niveau 3. déguisement',
            'Niveau 5. corde enchantée',
            'Niveau 9. terreur',
            'Niveau 13. invisibilité suprême',
            'Niveau 17. apparence trompeuse',
          ].join('\n'),
          effects: subclassSpells([[3, ['Déguisement']], [5, ['Corde enchantée']], [9, ['Terreur']], [13, ['Invisibilité suprême']], [17, ['Apparence trompeuse']]]),
        },
        {
          level: 3,
          name: 'Vision ombreuse',
          page: 163,
          description: [
            "Vous avez la Vision dans le noir sur 18 m. Si vous l'aviez déjà quand vous recevez cette aptitude, sa portée augmente de 18 m.",
            "Vous savez aussi échapper aux créatures qui comptent sur la Vision dans le noir. Quand vous êtes entièrement dans des Ténèbres, vous avez l'état Invisible pour toute créature qui compte sur sa Vision dans le noir pour vous voir dans ces Ténèbres.",
          ].join('\n'),
        },
        {
          level: 7,
          name: "Mental d'acier",
          page: 163,
          description:
            "Vous avez appris à résister aux pouvoirs qui altèrent l'esprit. Vous recevez la maîtrise des jets de sauvegarde de Sagesse. Si vous l'avez déjà, vous recevez à la place la maîtrise des jets de sauvegarde d'Intelligence ou de Charisme (au choix).",
          // Le choix est proposé : Sagesse, ou Intelligence / Charisme si la Sagesse est déjà maîtrisée (multiclasse)
          effects: [{ type: 'choix', key: 'mental_acier', label: "Mental d'acier : jet de sauvegarde (Sagesse ; Int. ou Cha. si déjà maîtrisée)", kind: 'caracteristique', options: ['wis', 'int', 'cha'], count: 1, grants: 'sauvegarde', minLevel: 7 }],
        },
        {
          level: 11,
          name: 'Rafale du traqueur',
          page: 164,
          description: [
            "Les dégâts psychiques de votre Frappe effroyable passent à 2d8. De plus, quand vous utilisez la Frappe effroyable de votre Embuscade effrayante, vous pouvez produire l'un des effets supplémentaires suivants.",
            "Frappe soudaine. Vous pouvez faire une autre attaque avec la même arme contre une autre créature à 1,50 m ou moins de la cible initiale et à portée de cette arme.",
            "Terreur collective. La cible et chaque créature à 3 m ou moins d'elle font un jet de sauvegarde de Sagesse contre votre DD de sauvegarde des sorts. En cas d'échec, une créature a l'état Effrayé jusqu'au début de votre tour suivant.",
          ].join('\n'),
        },
        {
          level: 15,
          name: 'Esquive des ombres',
          page: 164,
          description:
            "Quand une créature fait un jet d'attaque contre vous, vous pouvez utiliser votre Réaction pour lui imposer le Désavantage à ce jet. Que l'attaque touche ou rate, vous pouvez ensuite vous téléporter d'au plus 9 m dans un espace inoccupé que vous voyez.",
        },
      ],
    },
    // MdJ 2024 p. 164-165
    'Vagabond féerique': {
      description:
        "Maniez la joie et la fureur de la Féerie. Une aura mystique féerique vous entoure, grâce à la faveur d'une archifée ou au lieu de Féerie qui vous a transformé. Quelle que soit la façon dont vous avez reçu cette magie, vous êtes désormais un Vagabond féerique. Votre rire jovial réchauffe le cœur des opprimés, et vos prouesses martiales terrifient vos ennemis, car la gaieté des fées n'a d'égale que leur fureur.",
      features: [
        {
          level: 3,
          name: 'Charme mystique',
          page: 164,
          description: [
            "Chaque fois que vous faites un test de Charisme, vous recevez un bonus au test égal à votre modificateur de Sagesse (+1 au minimum).",
            "Vous recevez aussi la maîtrise de l'une des compétences suivantes, au choix : Persuasion, Représentation ou Tromperie.",
          ].join('\n'),
          effects: [{ type: 'choix', key: 'charme_mystique', label: 'Charme mystique : compétence', kind: 'competence', options: ['persuasion', 'performance', 'deception'], count: 1, grants: 'maitrise', minLevel: 3 }],
        },
        {
          level: 3,
          name: 'Frappes effroyables',
          page: 164,
          description:
            "Vous pouvez imprégner vos coups d'arme d'une magie traumatisante tirée des recoins les plus sombres de la Féerie. Quand vous touchez une créature avec une arme, vous pouvez lui infliger 1d4 dégâts psychiques supplémentaires (une seule fois par tour pour une même cible). Ces dégâts supplémentaires passent à 1d6 au niveau 11 de Rôdeur.",
          effects: [scale('Frappes effroyables', [[3, '1d4'], [11, '1d6']])],
        },
        {
          level: 3,
          name: 'Sorts de Vagabond féerique',
          page: 164,
          description: [
            rangerSpellsText('Sorts de Vagabond féerique'),
            'Niveau 3. charme-personne',
            'Niveau 5. foulée brumeuse',
            'Niveau 9. convocation de fée',
            'Niveau 13. porte dimensionnelle',
            'Niveau 17. double illusoire',
            "Vous recevez aussi une bénédiction féerique : choisissez-la dans la table Présents de Féerie, ou laissez le hasard décider (1d6) : 1 des papillons illusoires voltigent autour de vous quand vous prenez un Repos court ou long ; 2 des fleurs s'épanouissent dans vos cheveux à chaque lever du jour ; 3 vous dégagez une légère odeur de cannelle, de lavande, de muscade ou d'une autre herbe ou épice douce ; 4 votre ombre danse quand personne ne la regarde directement ; 5 des cornes ou des bois vous poussent sur la tête ; 6 votre peau et vos cheveux changent de couleur chaque matin à l'aube.",
          ].join('\n'),
          // MdJ 2024 p. 164-165 (table Sorts de Vagabond féerique)
          effects: subclassSpells([[3, ['Charme-personne']], [5, ['Foulée brumeuse']], [9, ['Convocation de fée']], [13, ['Porte dimensionnelle']], [17, ['Double illusoire']]]),
        },
        {
          level: 7,
          name: 'Fascination détournée',
          page: 165,
          description: [
            "La magie de la Féerie protège votre esprit. Vous avez l'Avantage aux jets de sauvegarde pour éviter les états Charmé et Effrayé ou y mettre fin.",
            "De plus, chaque fois qu'une créature que vous voyez à 36 m ou moins (ou vous-même) réussit un jet de sauvegarde pour éviter l'état Charmé ou Effrayé ou y mettre fin, vous pouvez utiliser votre Réaction pour forcer une autre créature que vous voyez à 36 m ou moins à faire un jet de sauvegarde de Sagesse contre votre DD de sauvegarde des sorts. En cas d'échec, la cible a l'état Charmé ou Effrayé (au choix) pendant 1 minute. Elle refait le jet de sauvegarde à la fin de chacun de ses tours et met fin à l'effet sur elle-même en cas de réussite.",
          ].join('\n'),
          effects: [{ type: 'avantage_sauvegarde', against: 'Charmé' }, { type: 'avantage_sauvegarde', against: 'Effrayé' }],
        },
        {
          level: 11,
          name: 'Renforts féeriques',
          page: 165,
          description: [
            "Vous pouvez lancer convocation de fée sans composante matérielle. Vous pouvez aussi le lancer une fois sans dépenser d'emplacement de sort, et vous récupérez cette possibilité en terminant un Repos long.",
            "Chaque fois que vous commencez à lancer ce sort, vous pouvez le modifier pour qu'il ne demande pas de Concentration. Sa durée devient alors 1 minute pour cette incantation.",
          ].join('\n'),
          effects: [{ type: 'sort', spell: 'Convocation de fée', alwaysPrepared: true, freeCast: 'repos_long', abilityChoice: null, ability: null, minLevel: 11 }],
        },
        {
          level: 15,
          name: 'Vagabond des brumes',
          page: 165,
          description: [
            "Vous pouvez lancer foulée brumeuse sans dépenser d'emplacement de sort, autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez ces utilisations en terminant un Repos long.",
            "De plus, chaque fois que vous lancez foulée brumeuse, vous pouvez emmener une créature consentante que vous voyez à 1,50 m ou moins. Elle se téléporte dans un espace inoccupé de votre choix à 1,50 m ou moins de votre espace d'arrivée.",
          ].join('\n'),
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: 'Sorts',
      page: 157,
      description: [
        "Vous avez appris à lancer des sorts en canalisant l'essence magique de la nature (règles d'incantation au chapitre 7), pris dans la liste Sorts de Rôdeur.",
        "Emplacements de sort. La table indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
        "Sorts préparés du 1er niveau et plus. Au départ, deux sorts du 1er niveau de Rôdeur (frappe piégeuse et soins sont recommandés). Le nombre suit la colonne Sorts préparés : à chaque augmentation, ajoutez des sorts de Rôdeur d'un niveau pour lequel vous avez des emplacements. Un Rôdeur de niveau 5, par exemple, a six sorts du 1er ou du 2e niveau, répartis à son gré.",
        "Les sorts toujours préparés que donne une autre aptitude de Rôdeur ne comptent pas dans ce nombre, mais sont des sorts de Rôdeur pour vous.",
        "Modification des sorts préparés. En terminant un Repos long, vous pouvez remplacer un sort de votre liste par un autre sort de Rôdeur pour lequel vous avez des emplacements.",
        "Caractéristique d'incantation. Sagesse.",
        "Focaliseur d'incantation. Un focaliseur druidique.",
      ].join('\n'),
    },
    {
      level: 1,
      name: "Bottes d'arme",
      page: 157,
      description:
        "Votre entraînement martial vous permet d'utiliser la botte de deux types d'arme de votre choix que vous maîtrisez, par exemple l'arc long et l'épée courte.\nEn terminant un Repos long, vous pouvez changer ces types d'arme : par exemple, prendre les bottes du cimeterre et de l'épée longue.",
    },
    {
      level: 1,
      name: 'Ennemi juré',
      page: 158,
      description:
        "Le sort marque du chasseur est toujours préparé pour vous. Vous pouvez le lancer deux fois sans dépenser d'emplacement, et vous récupérez toutes les utilisations de cette aptitude en terminant un Repos long.\nLe nombre de lancements sans emplacement augmente à certains niveaux de Rôdeur (colonne Ennemi juré).",
      effects: [
        alwaysSpell('Marque du chasseur', null),
        // MdJ 2024 p. 158 : colonne Ennemi juré
        scale('Ennemi juré', [[1, '2'], [5, '3'], [9, '4'], [13, '5'], [17, '6']]),
      ],
    },
    {
      level: 2,
      name: 'Fin explorateur',
      page: 158,
      description: [
        'Vos voyages incessants vous donnent les bénéfices suivants.',
        "Expertise. Choisissez une de vos maîtrises de compétence sans Expertise : vous en recevez l'Expertise.",
        'Langues. Vous connaissez deux langues de votre choix, parmi les tables des langues du chapitre 2.',
      ].join('\n'),
      effects: [
        { type: 'choix', key: 'expertise_2', label: 'Expertise : 1 compétence maîtrisée', kind: 'competence', options: [], count: 1, grants: 'expertise', minLevel: 2 },
        { type: 'choix', key: 'langues', label: 'Deux langues', kind: 'langue', options: [], count: 2, minLevel: 2 },
      ],
    },
    {
      level: 2,
      name: 'Style de combat',
      page: 158,
      description:
        "Vous recevez un don de Style de combat de votre choix (chapitre 5). Au lieu de l'un de ces dons, vous pouvez choisir l'option ci-dessous.\nCombattant druidique. Vous apprenez deux sorts mineurs de Druide de votre choix (liste dans la section du Druide ; assistance et poussière d'étoile sont recommandés). Ils sont des sorts de Rôdeur pour vous, avec la Sagesse comme caractéristique d'incantation. À chaque niveau de Rôdeur, vous pouvez remplacer l'un d'eux par un autre sort mineur de Druide.",
      effects: [
        { type: 'choix', key: 'style', label: 'Style de combat', kind: 'texte', options: ['Don de Style de combat', 'Combattant druidique'], count: 1, minLevel: 2 },
        {
          type: 'choix', key: 'style_combat', label: 'Don de Style de combat', kind: 'don', options: [], count: 1, grants: 'don',
          featCategory: 'style_combat', minLevel: 2, onlyIf: { key: 'style', value: 'Don de Style de combat' },
        },
        {
          type: 'choix', key: 'combattant_druidique', label: 'Combattant druidique : 2 sorts mineurs de Druide', kind: 'sort', options: [], count: 2,
          spellLevel: 0, spellList: 'Druide', grants: 'sort', spellFreeCast: 'aucun', minLevel: 2, onlyIf: { key: 'style', value: 'Combattant druidique' },
        },
      ],
    },
    {
      level: 3,
      name: 'Sous-classe de Rôdeur',
      page: 158,
      description:
        "Vous choisissez une sous-classe de Rôdeur : Belluaire, Chasseur, Traqueur des ténèbres ou Vagabond féerique. Elle vous donne des aptitudes à certains niveaux de Rôdeur, jusqu'à votre niveau actuel.",
    },
    ...ASI('de Rôdeur', [4, 8, 12, 16], 158),
    {
      level: 5,
      name: 'Attaque supplémentaire',
      page: 158,
      description: "Vous attaquez deux fois au lieu d'une quand vous prenez l'action Attaque à votre tour.",
    },
    {
      level: 6,
      name: 'Arpenteur',
      page: 158,
      description: "Votre Vitesse augmente de 3 m tant que vous ne portez pas d'armure lourde. Vous avez aussi une Vitesse d'escalade et une Vitesse de nage égales à votre Vitesse.",
    },
    {
      level: 9,
      name: 'Expertise',
      page: 159,
      description: "Choisissez deux de vos maîtrises de compétence sans Expertise : vous en recevez l'Expertise.",
      effects: [{ type: 'choix', key: 'expertise_9', label: 'Expertise : 2 compétences maîtrisées', kind: 'competence', options: [], count: 2, grants: 'expertise', minLevel: 9 }],
    },
    {
      level: 10,
      name: 'Infatigable',
      page: 159,
      description: [
        'Les forces primitives vous soutiennent dans vos périples et vous donnent les bénéfices suivants.',
        "Points de vie temporaires. Par l'action Magie, vous pouvez vous donner 1d8 + votre modificateur de Sagesse points de vie temporaires (minimum 1). Vous pouvez le faire autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez les utilisations en terminant un Repos long.",
        "Diminuer l'Épuisement. Chaque fois que vous terminez un Repos court, votre niveau d'Épuisement, si vous en avez un, diminue de 1.",
      ].join('\n'),
    },
    {
      level: 13,
      name: 'Chasseur implacable',
      page: 159,
      description: 'Subir des dégâts ne peut pas briser votre Concentration sur marque du chasseur.',
    },
    {
      level: 14,
      name: 'Voile de la nature',
      page: 159,
      description:
        "Vous invoquez les esprits de la nature pour vous cacher magiquement. Par une action Bonus, vous pouvez vous donner l'état Invisible jusqu'à la fin de votre tour suivant.\nVous pouvez le faire autant de fois que votre modificateur de Sagesse (une fois au minimum), et vous récupérez les utilisations en terminant un Repos long.",
    },
    {
      level: 17,
      name: 'Chasseur précis',
      page: 159,
      description: "Vous avez l'Avantage aux jets d'attaque contre la créature affectée par votre marque du chasseur.",
    },
    {
      level: 18,
      name: 'Sens sauvages',
      page: 159,
      description: "Votre lien avec les forces de la nature vous donne la Vision aveugle sur 9 m.",
    },
    EPIC(159, 'Faveur de déplacement dimensionnel'),
    {
      level: 20,
      name: 'Tueur implacable',
      page: 159,
      description: 'Le dé de dégâts de votre marque du chasseur passe du d6 au d10.',
    },
  ],
  options: [],
};

// ------------------------------------------------------------------ Roublard (MdJ 2024 p. 167-169)

const rogueExpertise = (level: number): TraitEffect => ({
  type: 'choix', key: `expertise_${level}`, label: `Expertise (niveau ${level}) : 2 compétences maîtrisées`, kind: 'competence',
  options: [], count: 2, grants: 'expertise', minLevel: level,
});

const ROUBLARD: ClassFeatureSet = {
  version: 2,
  subclasses: {
    // MdJ 2024 p. 170-171
    'Âme acérée': {
      description:
        "Châtiez l'ennemi avec des lames psioniques. L'Âme acérée frappe avec l'esprit, en perçant les barrières physiques comme psychiques. Ces Roublards découvrent le pouvoir psionique qui est en eux et l'exploitent pour accomplir leur sale besogne. Vos pouvoirs psioniques vous hantent peut-être depuis l'enfance, pour ne révéler leur véritable potentiel qu'une fois que vous avez connu la tension extrême de l'aventure. À moins que vous soyez parti en quête d'un ordre d'adeptes psychiques ou que vous ayez passé des années à apprendre comment manifester vos facultés.",
      features: [
        {
          level: 3,
          name: 'Lames psychiques',
          page: 170,
          description: [
            "Vous pouvez faire apparaître des lames faites d'énergie psychique. Chaque fois que vous faites l'action Attaque ou une attaque d'opportunité, vous pouvez manifester une lame psychique dans votre main libre pour faire l'attaque avec cette arme. La lame magique a les traits suivants.",
            "Catégorie d'arme : courante, de corps à corps. Dégâts si l'attaque touche : 1d6 psychiques + le modificateur de caractéristique utilisé pour le jet d'attaque. Propriétés : finesse, lancer (portée 12/36 m). Botte : Ouverture (vous pouvez utiliser cette botte, qui n'est pas décomptée de vos Bottes d'arme).",
            "La lame disparaît juste après avoir touché ou raté sa cible, et ne laisse aucune marque quand elle inflige des dégâts.",
            "Après avoir attaqué avec la lame à votre tour, vous pouvez faire une attaque avec arme de corps à corps ou à distance avec une seconde lame psychique, par une action Bonus au même tour, à condition que votre autre main soit libre pour la créer. Le dé de dégâts de cette attaque bonus est 1d4 au lieu de 1d6.",
          ].join('\n'),
        },
        {
          level: 3,
          name: 'Pouvoir psionique',
          page: 170,
          description: [
            "Vous avez en vous une source d'énergie psionique, représentée par vos dés d'Énergie psionique, qui alimentent certains pouvoirs de cette sous-classe. La table Dés d'énergie d'Âme acérée indique le nombre et la taille de ces dés selon votre niveau de Roublard : d6 ×4 au niveau 3, d8 ×6 au 5, d8 ×8 au 9, d10 ×8 au 11, d10 ×10 au 13, d12 ×12 au 17.",
            "Les aptitudes de cette sous-classe qui utilisent des dés d'Énergie psionique n'utilisent que ceux de cette sous-classe. Certains pouvoirs dépensent un dé d'Énergie psionique, comme indiqué dans leur description : vous ne pouvez pas les utiliser si tous vos dés sont dépensés.",
            "Vous récupérez un dé d'Énergie psionique dépensé quand vous terminez un Repos court, et tous quand vous terminez un Repos long.",
            "Savoir-faire psionique. Quand vous ratez un test de caractéristique avec une compétence ou des outils que vous maîtrisez, vous pouvez lancer un dé d'Énergie psionique et ajouter le résultat au test, ce qui peut transformer l'échec en réussite. Le dé n'est dépensé que si le test réussit.",
            "Murmures psychiques. Vous pouvez établir une communication télépathique entre vous et autrui. Par l'action Magie, choisissez une ou plusieurs créatures que vous voyez, au plus autant que votre bonus de maîtrise, puis lancez un dé d'Énergie psionique. Pendant un nombre d'heures égal au résultat, les créatures choisies peuvent communiquer par télépathie avec vous, et réciproquement. Pour envoyer ou recevoir un message (sans action), vous et l'autre créature devez être à 1,5 km ou moins l'un de l'autre. Une créature peut mettre fin au lien télépathique à tout moment (sans action).",
            "La première fois que vous utilisez ce pouvoir après un Repos long, vous ne dépensez pas le dé d'Énergie psionique. Chaque fois que vous l'utilisez ensuite, vous dépensez le dé.",
          ].join('\n'),
          effects: [scale("Dés d'Énergie psionique", [[3, '4d6'], [5, '6d8'], [9, '8d8'], [11, '8d10'], [13, '10d10'], [17, '12d12']])],
        },
        {
          level: 9,
          name: 'Lames spirituelles',
          page: 171,
          description: [
            "Vous pouvez désormais utiliser les pouvoirs suivants avec vos Lames psychiques.",
            "Lames chercheuses. Si vous faites un jet d'attaque avec votre Lame psychique et ratez la cible, vous pouvez lancer un dé d'Énergie psionique et ajouter le résultat au jet d'attaque. Si l'attaque touche, le dé est dépensé.",
            "Téléportation psychique. Par une action Bonus, vous manifestez votre Lame psychique, dépensez un dé d'Énergie psionique et le lancez, puis projetez la lame vers un espace inoccupé que vous voyez à une distance maximale de 3 m multipliée par le résultat du dé. Vous vous téléportez alors dans cet espace et la lame disparaît.",
          ].join('\n'),
        },
        {
          level: 13,
          name: 'Voile psychique',
          page: 171,
          description: [
            "Vous pouvez tisser un voile d'énergie psychique statique pour vous dissimuler. Par l'action Magie, vous avez l'état Invisible pendant 1 heure, ou jusqu'à ce que vous révoquiez cet effet (sans action). Si vous infligez des dégâts à une créature ou lui imposez un jet de sauvegarde, cette invisibilité prend fin juste après.",
            "Il faut ensuite terminer un Repos long, ou dépenser un dé d'Énergie psionique (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
        {
          level: 17,
          name: 'Rupture spirituelle',
          page: 171,
          description: [
            "Vous pouvez trancher l'esprit d'une créature avec vos Lames psychiques. Quand vous utilisez vos Lames psychiques pour infliger des dégâts d'Attaque sournoise à une créature, vous pouvez la forcer à faire un jet de sauvegarde de Sagesse (DD 8 + votre modificateur de Dextérité + votre bonus de maîtrise). En cas d'échec, elle a l'état Étourdi pendant 1 minute. Elle refait le jet de sauvegarde à la fin de chacun de ses tours et met fin à l'état Étourdi sur elle-même en cas de réussite.",
            "Il faut ensuite terminer un Repos long, ou dépenser trois dés d'Énergie psionique (sans action), pour réutiliser cette aptitude.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 172-173
    'Arnaqueur arcanique': {
      description:
        "Misez sur la discrétion maximale grâce à vos sorts profanes. Certains Roublards agrémentent leurs talents de discrétion et d'agilité d'un soupçon de magie qui les aide dans leur besogne. Parmi ces arnaqueurs arcaniques, on trouve des pickpockets et des cambrioleurs, mais aussi des farceurs.",
      features: [
        {
          level: 3,
          name: 'Passe-passe à distance',
          page: 172,
          description:
            "Quand vous lancez main du mage, vous pouvez le lancer par une action Bonus et donner l'état Invisible à la main spectrale. Vous contrôlez la main par une action Bonus, et vous pouvez faire des tests de Dextérité (Escamotage) par son intermédiaire.",
        },
        {
          level: 3,
          name: 'Sorts',
          page: 172,
          description: [
            "Vous avez appris à lancer des sorts (règles d'incantation au chapitre 7), pris dans la liste des sorts du Magicien.",
            "Sorts mineurs. Vous connaissez trois sorts mineurs : main du mage et deux autres sorts mineurs de Magicien de votre choix (piqûre mentale et illusion mineure sont recommandés). À chaque niveau de Roublard, vous pouvez remplacer l'un de vos sorts mineurs (sauf main du mage) par un autre sort mineur de Magicien. Au niveau 10 de Roublard, vous apprenez un autre sort mineur de Magicien de votre choix.",
            "Emplacements de sort. La table Sorts de l'Arnaqueur arcanique indique combien d'emplacements vous avez pour vos sorts du 1er niveau et plus. Vous récupérez tous les emplacements dépensés en terminant un Repos long.",
            "Sorts préparés du 1er niveau et plus. Au départ, trois sorts du 1er niveau du Magicien (charme-personne, déguisement et nappe de brouillard sont recommandés). Le nombre suit la colonne Sorts préparés de la table ; chaque sort doit être d'un niveau pour lequel vous avez des emplacements (au niveau 7, par exemple, cinq sorts de Magicien du 1er ou du 2e niveau).",
            "Modification des sorts préparés. À chaque niveau de Roublard, vous pouvez remplacer un sort de votre liste par un autre sort de Magicien pour lequel vous avez au moins un emplacement.",
            "Caractéristique d'incantation. L'Intelligence.",
            "Focaliseur d'incantation. Un focaliseur arcanique.",
            "Table Sorts de l'Arnaqueur arcanique (MdJ 2024 p. 173), voir « Selon le livre » dans les sorts de la fiche.",
          ].join('\n'),
          // main du mage est donné par l'aptitude : il ne compte pas dans les 2 autres sorts mineurs (3 au niveau 10)
          effects: [{ type: 'sort', spell: 'Main du mage', alwaysPrepared: true, freeCast: null, abilityChoice: null, ability: 'int', minLevel: 3 }],
        },
        {
          level: 9,
          name: 'Embuscade magique',
          page: 173,
          description: "Si vous avez l'état Invisible quand vous lancez un sort sur une créature, elle a le Désavantage aux jets de sauvegarde qu'elle fait contre ce sort lors du même tour.",
        },
        {
          level: 13,
          name: 'Omniprésence',
          page: 173,
          description:
            "Vous savez détourner l'attention de votre cible grâce à votre main du mage. Quand vous utilisez l'option Croc-en-jambe de Frappe malicieuse sur une créature, vous pouvez aussi utiliser cette option sur une autre créature à 1,50 m ou moins de la main spectrale.",
        },
        {
          level: 17,
          name: 'Voleur de sorts',
          page: 173,
          description: [
            "Vous savez dérober magiquement à un autre lanceur de sorts le savoir d'une incantation.",
            "Juste après qu'une créature a lancé un sort qui vous cible ou vous inclut dans sa zone d'effet, vous pouvez utiliser votre Réaction pour la forcer à faire un jet de sauvegarde d'Intelligence contre votre DD de sauvegarde des sorts. En cas d'échec, vous annulez l'effet du sort contre vous, et vous volez le savoir de cette incantation si le sort est du 1er niveau ou plus et d'un niveau que vous pouvez lancer (ce n'est pas forcément un sort de Magicien). Pendant les 8 heures suivantes, ce sort compte comme préparé pour vous. La créature ne peut pas le lancer avant que ces 8 heures soient écoulées.",
            "Une fois que vous avez volé un sort avec cette aptitude, il faut terminer un Repos long pour la réutiliser.",
          ].join('\n'),
        },
      ],
    },
    // MdJ 2024 p. 174
    Assassin: {
      description:
        "Pratiquez l'art sinistre de la mort. L'entraînement d'un assassin se concentre sur la discrétion, le poison et le déguisement pour éliminer les ennemis avec une redoutable efficacité. Si certains des Roublards qui suivent cette voie sont tueurs à gages, espions ou chasseurs de primes, les aptitudes de cette sous-classe sont tout aussi utiles aux aventuriers face aux adversaires monstrueux.",
      features: [
        {
          level: 3,
          name: 'Assassinat',
          page: 174,
          description: [
            "Formé à tendre des embuscades, vous recevez les bénéfices suivants.",
            "Frappe éclair. Pendant le premier round de chaque combat, vous avez l'Avantage aux jets d'attaque contre toute créature qui n'a pas encore joué de tour. Si votre Attaque sournoise touche une cible pendant ce round, la cible subit des dégâts supplémentaires du type de l'arme, égaux à votre niveau de Roublard.",
            "Initiative. Vous avez l'Avantage aux jets d'Initiative.",
          ].join('\n'),
        },
        {
          level: 3,
          name: "Outils d'assassin",
          page: 174,
          description: "Vous recevez des accessoires de déguisement et un matériel d'empoisonneur, et vous en avez la maîtrise.",
          effects: [
            { type: 'maitrise', kind: 'outil', key: 'Accessoires de déguisement' },
            { type: 'maitrise', kind: 'outil', key: "Matériel d'empoisonneur" },
          ],
        },
        {
          level: 9,
          name: 'Expert en infiltration',
          page: 174,
          description: [
            "Vous êtes expert dans les techniques suivantes, qui facilitent vos infiltrations.",
            "Mimétisme magistral. Vous imitez infailliblement l'élocution, l'écriture ou les deux d'une autre personne, si vous avez passé au moins 1 heure à l'observer.",
            "Visée mobile. Votre Vitesse n'est pas réduite à 0 par l'utilisation de Visée appliquée.",
          ].join('\n'),
        },
        {
          level: 13,
          name: 'Armes envenimées',
          page: 174,
          description:
            "Quand vous utilisez l'option Poison de votre Frappe malicieuse, la cible subit aussi 2d6 dégâts de poison chaque fois qu'elle rate son jet de sauvegarde. Ces dégâts ignorent la Résistance aux dégâts de poison.",
        },
        {
          level: 17,
          name: 'Coup meurtrier',
          page: 174,
          description:
            "Quand vous touchez avec votre Attaque sournoise lors du premier round d'un combat, la cible doit réussir un jet de sauvegarde de Constitution (DD 8 + votre modificateur de Dextérité + votre bonus de maîtrise), sinon les dégâts de l'attaque sont doublés contre elle.",
        },
      ],
    },
    // MdJ 2024 p. 175
    Voleur: {
      description:
        "Chassez les trésors dans la peau de l'aventurier classique. Mélange de cambrioleur, de chasseur de trésors et d'explorateur, vous êtes l'incarnation même de l'aventurier. En plus d'améliorer votre agilité et votre discrétion, vous recevez des aptitudes utiles pour explorer les ruines et tirer le meilleur parti des objets magiques que vous trouvez.",
      features: [
        {
          level: 3,
          name: 'Mains lestes',
          page: 175,
          description: [
            "Par une action Bonus, vous pouvez faire l'une des choses suivantes.",
            "Escamotage. Faire un test de Dextérité (Escamotage) pour crocheter une serrure, désamorcer un piège avec les outils de voleur ou faire les poches.",
            "Utilisation d'objet. Faire l'action Utilisation, ou l'action Magie pour utiliser un objet magique qui demande cette action.",
          ].join('\n'),
        },
        {
          level: 3,
          name: "Monte-en-l'air",
          page: 175,
          description: [
            "Rompu à l'accès aux endroits difficiles, vous recevez les bénéfices suivants.",
            "Escaladeur. Vous avez une Vitesse d'escalade égale à votre Vitesse.",
            "Sauteur. Vous pouvez déterminer votre distance de saut avec votre Dextérité au lieu de votre Force.",
          ].join('\n'),
        },
        {
          level: 9,
          name: 'Furtivité suprême',
          page: 175,
          description: [
            "Vous recevez l'option de Frappe malicieuse suivante.",
            "Attaque furtive (coût : 1d6). Si vous avez l'état Invisible grâce à l'action Furtivité, cette attaque ne met pas fin à cet état, à condition que vous terminiez le tour derrière un Abri supérieur ou un Abri total.",
          ].join('\n'),
        },
        {
          level: 13,
          name: "Utilisation d'objets magiques",
          page: 175,
          description: [
            "Vous avez appris à tirer le meilleur parti des objets magiques, ce qui vous donne les bénéfices suivants.",
            "Charges. Chaque fois que vous utilisez une propriété d'un objet magique qui dépense des charges, lancez 1d6. Sur un 6, vous utilisez la propriété sans dépenser de charge.",
            "Harmonisation. Vous pouvez être harmonisé avec quatre objets au maximum à la fois.",
            "Parchemins. Vous pouvez utiliser n'importe quel parchemin de sort, avec l'Intelligence comme caractéristique d'incantation pour le sort qui y est inscrit. Si ce sort est un sort mineur ou un sort du 1er niveau, vous le lancez à coup sûr. Si le parchemin contient un sort de niveau supérieur, vous devez d'abord réussir un test d'Intelligence (Arcanes) DD 10 + le niveau du sort. En cas de réussite, vous lancez le sort du parchemin ; en cas d'échec, le parchemin se désintègre.",
          ].join('\n'),
        },
        {
          level: 17,
          name: 'Réflexes de voleur',
          page: 175,
          description:
            "Vous avez l'art de tendre des embuscades et d'échapper promptement au danger. Vous pouvez jouer deux tours lors du premier round de chaque combat : votre premier tour à votre rang d'Initiative normal, et votre second à ce même rang moins 10.",
        },
      ],
    },
  },
  features: [
    {
      level: 1,
      name: 'Argot des voleurs',
      page: 167,
      description: "Vous avez appris diverses langues auprès des communautés où vous avez fait vos armes de Roublard. Vous connaissez l'argot des voleurs et une autre langue de votre choix, parmi les tables des langues du chapitre 2.",
      effects: [{ type: 'choix', key: 'langue', label: 'Langue (en plus de l\'argot des voleurs)', kind: 'langue', options: [], count: 1, minLevel: 1 }],
    },
    {
      level: 1,
      name: 'Attaque sournoise',
      page: 167,
      description: [
        "Vous savez frapper subtilement en profitant des moments d'inattention de l'adversaire. Une fois par tour, vous pouvez infliger 1d6 dégâts supplémentaires à une créature que vous touchez avec un jet d'attaque fait avec l'Avantage, si l'attaque utilise une arme ayant la propriété Finesse ou À distance. Ces dégâts sont du même type que ceux de l'arme.",
        "Vous n'avez pas besoin de l'Avantage si au moins un de vos alliés est à 1,50 m ou moins de la cible, que cet allié n'a pas l'état Neutralisé et que vous n'avez pas le Désavantage au jet d'attaque.",
        "Ces dégâts supplémentaires augmentent avec votre niveau de Roublard (colonne Attaque sournoise).",
      ].join('\n'),
      // MdJ 2024 p. 168 : colonne Attaque sournoise (1d6 au niveau 1, +1d6 tous les deux niveaux)
      effects: [scale('Attaque sournoise', Array.from({ length: 20 }, (_, i): [number, string] => [i + 1, `${Math.ceil((i + 1) / 2)}d6`]))],
    },
    {
      level: 1,
      name: "Bottes d'arme",
      page: 167,
      description:
        "Votre entraînement martial vous permet d'utiliser la botte de deux types d'arme de votre choix que vous maîtrisez, par exemple la dague et l'arc court.\nEn terminant un Repos long, vous pouvez changer ces types d'arme : par exemple, prendre les bottes du cimeterre et de l'épée courte.",
    },
    {
      level: 1,
      name: 'Expertise',
      page: 167,
      description:
        "Vous recevez l'Expertise dans deux de vos maîtrises de compétence, au choix. Escamotage et Discrétion sont recommandées si vous les maîtrisez.\nAu niveau 6 de Roublard, vous recevez l'Expertise dans deux autres de vos maîtrises de compétence, au choix.",
      effects: [rogueExpertise(1), rogueExpertise(6)],
    },
    {
      level: 2,
      name: 'Ruse',
      page: 168,
      description: "Votre vivacité d'esprit et votre agilité vous permettent d'agir vite. À votre tour, vous pouvez prendre l'une de ces actions par une action Bonus : Désengagement, Furtivité ou Pointe.",
    },
    {
      level: 3,
      name: 'Sous-classe de Roublard',
      page: 168,
      description:
        "Vous choisissez une sous-classe de Roublard : Âme acérée, Arnaqueur arcanique, Assassin ou Voleur. Elle vous donne des aptitudes à certains niveaux de Roublard, jusqu'à votre niveau actuel.",
    },
    {
      level: 3,
      name: 'Visée appliquée',
      page: 168,
      description:
        "Par une action Bonus, vous vous donnez l'Avantage à votre prochain jet d'attaque du tour. Vous ne pouvez le faire que si vous ne vous êtes pas déplacé pendant ce tour, et votre Vitesse tombe ensuite à 0 jusqu'à la fin du tour.",
    },
    // MdJ 2024 p. 168 : niveaux 4, 8, 10, 12 et 16
    ...ASI('de Roublard', [4, 8, 10, 12, 16], 168),
    {
      level: 5,
      name: 'Esquive instinctive',
      page: 168,
      description: "Quand un assaillant que vous voyez vous touche avec un jet d'attaque, vous pouvez jouer votre Réaction pour réduire de moitié les dégâts de cette attaque (arrondis à l'inférieur).",
    },
    {
      level: 5,
      name: 'Frappe malicieuse',
      page: 168,
      description: [
        "Vous avez trouvé des façons astucieuses d'utiliser votre Attaque sournoise. Quand vous infligez ses dégâts, vous pouvez y ajouter l'un des effets de Frappe malicieuse ci-dessous. Chaque effet a un coût en dés : le nombre de dés d'Attaque sournoise auxquels vous renoncez. Vous retirez ces dés avant le jet, et l'effet se produit juste après que les dégâts de l'attaque ont été infligés. Par exemple, pour l'effet Poison, retirez 1d6 aux dégâts d'Attaque sournoise avant de les lancer.",
        "Si un effet demande un jet de sauvegarde, le DD est égal à 8 + votre modificateur de Dextérité + votre bonus de maîtrise.",
        "Croc-en-jambe (coût : 1d6). Si la cible est de taille G ou inférieure, elle doit réussir un jet de sauvegarde de Dextérité, sinon elle a l'état À terre.",
        "Poison (coût : 1d6). Vous ajoutez une toxine au coup : la cible fait un jet de sauvegarde de Constitution. En cas d'échec, elle a l'état Empoisonné pendant 1 minute ; elle refait le jet à la fin de chacun de ses tours et met fin à l'effet en cas de réussite. Il faut avoir un matériel d'empoisonneur sur vous.",
        "Repli (coût : 1d6). Juste après l'attaque, vous vous déplacez de la moitié de votre Vitesse au plus, sans provoquer d'attaques d'Opportunité.",
      ].join('\n'),
    },
    {
      level: 6,
      name: 'Expertise (niveau 6)',
      page: 167,
      description: "Vous recevez l'Expertise dans deux autres de vos maîtrises de compétence, au choix (voir Expertise, niveau 1).",
    },
    {
      level: 7,
      name: 'Esquive totale',
      page: 169,
      description:
        "Quand un effet vous permet un jet de sauvegarde de Dextérité pour ne subir que la moitié des dégâts, vous ne subissez aucun dégât en cas de réussite et seulement la moitié en cas d'échec.\nVous ne profitez pas de cette aptitude si vous avez l'état Neutralisé.",
    },
    {
      level: 7,
      name: 'Savoir-faire',
      page: 169,
      description: "Quand vous faites un test de caractéristique avec une compétence ou un outil que vous maîtrisez, vous pouvez considérer tout résultat de 9 ou moins au d20 comme un 10.",
    },
    {
      level: 11,
      name: 'Frappe malicieuse améliorée',
      page: 169,
      description: "Quand vous infligez des dégâts d'Attaque sournoise, vous pouvez utiliser jusqu'à deux effets de Frappe malicieuse, en payant le coût en dés de chacun.",
    },
    {
      level: 14,
      name: 'Coups vicieux',
      page: 169,
      description: [
        "Vous avez appris de nouvelles bottes pour « agrémenter » votre Attaque sournoise. Ces effets s'ajoutent à vos options de Frappe malicieuse.",
        "Assommer (coût : 6d6). La cible doit réussir un jet de sauvegarde de Constitution, sinon elle a l'état Inconscient pendant 1 minute ou jusqu'à ce qu'elle subisse des dégâts. Elle refait le jet à la fin de chacun de ses tours et met fin à l'état en cas de réussite.",
        "Aveugler (coût : 3d6). La cible doit réussir un jet de sauvegarde de Dextérité, sinon elle a l'état Aveuglé jusqu'à la fin de son tour suivant.",
        "Hébéter (coût : 2d6). La cible doit réussir un jet de sauvegarde de Constitution, sinon à son tour suivant elle ne peut faire qu'une de ces choses : se déplacer, prendre une action ou prendre une action Bonus.",
      ].join('\n'),
    },
    {
      level: 15,
      name: 'Esprit fuyant',
      page: 169,
      description: 'Votre esprit retors est particulièrement difficile à contrôler : vous recevez la maîtrise des jets de sauvegarde de Sagesse et de Charisme.',
      effects: [
        { type: 'maitrise', kind: 'sauvegarde', key: 'wis' },
        { type: 'maitrise', kind: 'sauvegarde', key: 'cha' },
      ],
    },
    {
      level: 18,
      name: 'Insaisissable',
      page: 169,
      description: "Vous êtes si agile que vos assaillants ont rarement le dessus : aucun jet d'attaque contre vous ne peut avoir l'Avantage, sauf si vous avez l'état Neutralisé.",
    },
    EPIC(169, "Faveur de l'esprit nocturne"),
    {
      level: 20,
      name: 'Coup de chance',
      page: 169,
      description: "Vous avez le don de réussir quand l'enjeu est grand. Si vous ratez un Test d20, vous pouvez transformer le résultat du d20 en 20.\nIl faut ensuite terminer un Repos court ou long pour recommencer.",
    },
  ],
  options: [],
};

/** Aptitudes par classe (clé de CLASSES). */
// ------------------------------------------------------------------ Ressources à décompter (lot 5)
// Maximum et recharge recopiés des aptitudes ci-dessus (pages citées dans chaque aptitude) ; colonnes = tables de classe.

type Res = Extract<TraitEffect, { type: 'ressource' }>;
const res = (key: string, label: string, max: Res['max'], recharge: Res['recharge'], extra: Partial<Res> = {}): Res => ({
  type: 'ressource', key, label, max, recharge, ...extra,
});
const once = (key: string, label: string, recharge: Res['recharge'] = 'repos_long') => res(key, label, { fixed: 1 }, recharge);
const modUses = (key: string, label: string, ability: Ability, recharge: Res['recharge'] = 'repos_long', extra: Partial<Res> = {}) =>
  res(key, label, { ability, minOne: true }, recharge, extra);

// classe → aptitude (nom exact, de la classe ou d'une sous-classe) → ressources
const RESOURCES: Record<string, Record<string, Res[]>> = {
  'class:barbare': {
    Rage: [res('rage', 'Rages', { scale: 'Rages' }, 'repos_long', { shortRegain: 1 })],
    'Soldat des dieux': [res('soldat_dieux', 'Soldat des dieux', { scale: 'Soldat des dieux (d12)' }, 'repos_long', { unit: 'd12' })],
  },
  'class:barde': {
   
    'Inspiration bardique': [modUses('inspiration', 'Inspiration bardique', 'cha', 'repos_long', { shortFromLevel: 5 })],
  },
  'class:clerc': {
    'Conduit divin': [res('conduit', 'Conduit divin', { scale: 'Conduit divin' }, 'repos_long', { shortRegain: 1 })],
    'Intervention divine': [once('intervention', 'Intervention divine')],
    'Prêtre de guerre': [modUses('pretre_guerre', 'Prêtre de guerre', 'wis', 'repos_court')],
    'Éclat protecteur': [modUses('eclat', 'Éclat protecteur', 'wis', 'repos_long', { shortFromLevel: 6 })],
    Auréole: [modUses('aureole', 'Auréole', 'wis')],
  },
  'class:druide': {
    'Forme sauvage': [res('forme_sauvage', 'Forme sauvage', { scale: 'Forme sauvage' }, 'repos_long', { shortRegain: 1 })],
    'Carte stellaire': [modUses('rayon_tracant', 'Rayon traçant sans emplacement', 'wis')],
    'Présage cosmique': [modUses('presage_cosmique', 'Présage cosmique', 'wis')],
    'Foulée sélène': [modUses('foulee_selene', 'Foulée sélène', 'wis')],
  },
  'class:ensorceleur': {
   
    'Réserve arcanique': [res('sorcellerie', 'Points de Sorcellerie', { scale: 'Points de Sorcellerie' }, 'repos_long')],
    'Sorcellerie innée': [res('sorcellerie_innee', 'Sorcellerie innée', { fixed: 2 }, 'repos_long')],
    'Restauration ensorcelée': [once('restauration_ensorcelee', 'Restauration ensorcelée')],
    'Équilibre restauré': [modUses('equilibre', 'Équilibre restauré', 'cha')],
  },
  'class:guerrier': {
    'Second souffle': [res('second_souffle', 'Second souffle', { scale: 'Second souffle' }, 'repos_long', { shortRegain: 1 })],
    Fougue: [res('fougue', 'Fougue', { scale: 'Fougue' }, 'repos_court')],
    Inflexible: [res('inflexible', 'Inflexible', { scale: 'Inflexible' }, 'repos_long')],
    'Supériorité martiale': [res('superiorite', 'Dés de Supériorité', { scale: 'Dés de Supériorité' }, 'repos_court')],
    'Pouvoir psionique': [res('energie_psi', "Dés d'Énergie psionique", { scale: "Dés d'Énergie psionique" }, 'repos_long', { shortRegain: 1 })],
  },
  'class:magicien': {
    'Restauration magique': [once('restauration_magique', 'Restauration magique')],
    'Égide arcanique': [res('egide', "Points de vie de l'égide", { perLevel: 2, ability: 'int' }, 'repos_long', { unit: 'pv' })],
  },
  'class:moine': {
    'Credo du moine': [res('credo', 'Points de Credo', { scale: 'Points de Credo' }, 'repos_court')],
    'Métabolisme surnaturel': [once('metabolisme', 'Métabolisme surnaturel')], // MdJ 2024 p. 128
    'Déluge de soins et de meurtrissures': [modUses('deluge_soins', 'Déluge de soins et de meurtrissures', 'wis')],
    'Plénitude physique': [modUses('plenitude', 'Plénitude physique', 'wis')],
  },
  'class:occultiste': {
    'Rouerie magique': [once('rouerie', 'Rouerie magique')],
    'Foulée des fées': [modUses('foulee_fees', 'Foulée des fées', 'cha')],
    'Lumière guérisseuse': [res('lumiere_guerisseuse', 'Lumière guérisseuse', { fixed: 1, perLevel: 1 }, 'repos_long', { unit: 'd6' })],
    'Chance du ténébreux': [modUses('chance_tenebreux', 'Chance du ténébreux', 'cha')],
  },
  'class:paladin': {
    'Imposition des mains': [res('imposition', 'Imposition des mains', { scale: "Réserve d'Imposition des mains" }, 'repos_long', { unit: 'pv' })],
    'Conduit divin': [res('conduit', 'Conduit divin', { scale: 'Conduit divin' }, 'repos_long', { shortRegain: 1 })],
    'Défense glorieuse': [modUses('defense_glorieuse', 'Défense glorieuse', 'cha')],
  },
  'class:rodeur': {
    'Ennemi juré': [res('ennemi_jure', 'Marque du chasseur sans emplacement', { scale: 'Ennemi juré' }, 'repos_long')],
    'Embuscade effrayante': [modUses('frappe_effroyable', 'Frappe effroyable', 'wis')],
    'Vagabond des brumes': [modUses('vagabond_brumes', 'Foulée brumeuse sans emplacement', 'wis')],
  },
  'class:roublard': {
    'Coup de chance': [once('coup_chance', 'Coup de chance', 'repos_court')],
    'Pouvoir psionique': [res('energie_psi', "Dés d'Énergie psionique", { scale: "Dés d'Énergie psionique" }, 'repos_long', { shortRegain: 1 })],
  },
};
const RESOURCES_VERSION = 2;

// ------------------------------------------------------------------ Effets calculés (lot 5)
// CA sans armure, Vitesse, vision, résistances et immunités, d'après le texte des aptitudes (pages dans chaque aptitude).
const res3 = (condition?: string): TraitEffect[] =>
  ['contondants', 'perforants', 'tranchants'].map((damage) => ({ type: 'resistance', damage, ...(condition ? { condition } : {}) }));
const resList = (damages: string[], condition?: string): TraitEffect[] =>
  damages.map((damage) => ({ type: 'resistance', damage, ...(condition ? { condition } : {}) }));
const byChoice = (key: string, table: [string, TraitEffect[]][]): TraitEffect[] => table.map(([value, effects]) => ({ type: 'si_choix', key, value, effects }));
const SANS_ARMURE_LOURDE = 'sans armure lourde';

const COMPUTED: Record<string, Record<string, TraitEffect[]>> = {
  'class:barbare': {
    Rage: res3('pendant la Rage'),
    'Défense sans armure': [{ type: 'ca_sans_armure', abilities: ['dex', 'con'], shield: true }],
    'Déplacement rapide': [{ type: 'bonus_vitesse', m: 3, condition: SANS_ARMURE_LOURDE }],
    'Aspect de faune': byChoice('aspect_faune', [
      ['Chouette', [{ type: 'vision_noir', m: 18, add: true }]],
      ['Panthère', [{ type: 'vitesse_speciale', kind: 'escalade' }]],
      ['Saumon', [{ type: 'vitesse_speciale', kind: 'nage' }]],
    ]),
    'Rage aveugle': [
      { type: 'immunite_etat', state: 'Charmé', condition: 'pendant la Rage' },
      { type: 'immunite_etat', state: 'Effrayé', condition: 'pendant la Rage' },
    ],
  },
  'class:barde': {
    'Touche-à-tout': [{ type: 'demi_maitrise' }],
    'Pirouettes éblouissantes': [{ type: 'ca_sans_armure', abilities: ['dex', 'cha'], shield: false }],
  },
  'class:clerc': {
    'Avatar de la bataille': res3(),
  },
  'class:druide': {
    'Affinité aquatique': [{ type: 'vitesse_speciale', kind: 'nage' }],
    'Enfant de la tempête': [
      ...resList(['foudre', 'froid', 'tonnerre'], 'Courroux des mers actif'),
      { type: 'vitesse_speciale', kind: 'vol', condition: 'Courroux des mers actif' },
    ],
    'Plénitude stellaire': res3('sous forme stellaire'),
    'Protégé de dame Nature': [
      { type: 'immunite_etat', state: 'Empoisonné' },
      ...byChoice('environnement_terre', [
        ['Aride', resList(['feu'])], ['Polaire', resList(['froid'])], ['Tempéré', resList(['foudre'])], ['Tropical', resList(['poison'])],
      ]),
    ],
  },
  'class:ensorceleur': {
    'Résistance draconique': [
      { type: 'ca_sans_armure', abilities: ['dex', 'cha'], shield: true },
      { type: 'pv_max_par_niveau', n: 1, classLevel: true },
    ],
    'Affinité élémentaire': byChoice('affinite_elementaire', ['acide', 'feu', 'foudre', 'froid', 'poison'].map((d): [string, TraitEffect[]] => [d, resList([d])])),
  },
  'class:magicien': {
    'Résistance aux sorts': [{ type: 'resistance', damage: 'des sorts' }, { type: 'avantage_sauvegarde', against: 'les sorts' }],
  },
  'class:moine': {
    'Défense sans armure': [{ type: 'ca_sans_armure', abilities: ['dex', 'wis'], shield: false }],
    'Déplacement sans armure': [{ type: 'bonus_vitesse', scale: 'Déplacement sans armure', condition: 'sans armure ni bouclier' }],
    'Artiste des ombres': [{ type: 'vision_noir', m: 18, add: true }],
    'Excursion élémentaire': [
      { type: 'vitesse_speciale', kind: 'vol', condition: 'Harmonisation élémentaire active' },
      { type: 'vitesse_speciale', kind: 'nage', condition: 'Harmonisation élémentaire active' },
    ],
  },
  'class:occultiste': {
    'Âme radiante': resList(['radiants']),
    'Bouclier mental': resList(['psychiques']),
    'Charmantes défenses': [{ type: 'immunite_etat', state: 'Charmé' }],
  },
  'class:paladin': {
    'Aura de protection': [{ type: 'bonus_sauvegardes', ability: 'cha', min: 1, condition: "dans l'aura, sauf état Neutralisé" }],
    'Aura de courage': [{ type: 'immunite_etat', state: 'Effrayé', condition: "dans l'Aura de protection" }],
    'Aura de dévotion': [{ type: 'immunite_etat', state: 'Charmé', condition: "dans l'Aura de protection" }],
    'Aura de garde': resList(['nécrotiques', 'psychiques', 'radiants'], "dans l'Aura de protection"),
    "Aura d'entrain": [{ type: 'bonus_vitesse', m: 3, condition: '' }],
  },
  'class:rodeur': {
    Arpenteur: [
      { type: 'bonus_vitesse', m: 3, condition: SANS_ARMURE_LOURDE },
      { type: 'vitesse_speciale', kind: 'escalade' },
      { type: 'vitesse_speciale', kind: 'nage' },
    ],
    'Vision ombreuse': [{ type: 'vision_noir', m: 18, add: true }],
  },
  'class:roublard': {
    "Monte-en-l'air": [{ type: 'vitesse_speciale', kind: 'escalade' }],
  },
};

/** Ajoute les ressources aux aptitudes (classe et sous-classes) ; une aptitude introuvable est une erreur de saisie. */
function withResources(classKey: string, set: ClassFeatureSet): ClassFeatureSet {
  const all = [...set.features, ...Object.values(set.subclasses ?? {}).flatMap((s) => s.features)];
  for (const [name, effects] of Object.entries(RESOURCES[classKey] ?? {})) {
    const hits = all.filter((f) => f.name === name);
    if (!hits.length) throw new Error(`Ressource : aptitude inconnue « ${name} » (${classKey})`);
    for (const f of hits) f.effects = [...(f.effects ?? []), ...effects.map((e) => ({ ...e, minLevel: f.level }))];
  }
  for (const [name, effects] of Object.entries(COMPUTED[classKey] ?? {})) {
    const hits = all.filter((f) => f.name === name);
    if (!hits.length) throw new Error(`Effet calculé : aptitude inconnue « ${name} » (${classKey})`);
    for (const f of hits) f.effects = [...(f.effects ?? []), ...effects];
  }
  return { ...set, version: set.version + 1000 * RESOURCES_VERSION };
}

const BASE_FEATURES: Record<string, ClassFeatureSet> = {
  'class:barbare': BARBARE,
  'class:barde': BARDE,
  'class:clerc': CLERC,
  'class:druide': DRUIDE,
  'class:ensorceleur': ENSORCELEUR,
  'class:guerrier': GUERRIER,
  'class:magicien': MAGICIEN,
  'class:moine': MOINE,
  'class:paladin': PALADIN,
  'class:rodeur': RODEUR,
  'class:roublard': ROUBLARD,
  'class:occultiste': OCCULTISTE,
};

export const CLASS_FEATURES: Record<string, ClassFeatureSet> = Object.fromEntries(
  Object.entries(BASE_FEATURES).map(([k, set]) => [k, withResources(k, set)]),
);
