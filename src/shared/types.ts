// Types partagés entre le serveur (Electron) et les écrans (MJ / joueurs).
import type { BeastAttack } from './beasts';
import type { HpLine } from './creation';

export interface MapInfo {
  url: string;
  width: number; // taille de l'image en pixels
  height: number;
}

export interface Grid {
  visible: boolean;
  size: number; // taille d'une case en pixels (dans l'image de la carte)
  offsetX: number; // décalage pour aligner la grille sur celle dessinée dans la carte
  offsetY: number;
  color: string;
  opacity: number; // 0..1
  // Mesures (règle)
  cellDistance: number; // distance d'une case : 1,5 (m) en D&D 5e
  unit: string; // "m"
  diagonals: 'equal' | 'alternate'; // 5e : une diagonale = 1 case ; variante : 1, 2, 1, 2…
}

/** Une case de la grille : [colonne, ligne]. */
export type Cell = [number, number];

/** La règle en cours : départ, points de passage, et position actuelle (dernier point). */
export interface Ruler {
  points: Cell[];
}

export interface Token {
  id: string;
  name: string;
  color: string;
  size: number; // en cases (1 = 1x1, 2 = 2x2...)
  col: number; // position en cases (coin haut-gauche)
  row: number;
  imageUrl?: string;
  hidden: boolean; // visible seulement par le MJ
  // --- Infos MJ (jamais envoyées à la télé) ---
  templateId?: string | null; // pion de la bibliothèque « Mes pions » dont il est issu
  creatureId?: string | null; // statblock lié (bestiaire)
  characterId?: string | null; // personnage joueur lié (ses PV sont ceux de la fiche du personnage)
  hpCurrent?: number | null;
  hpMax?: number | null; // PV max : ceux de la fiche liée, ou propres au pion (ex. un PJ)
  hpTemp?: number; // PV temporaires (absorbent les dégâts en premier)
  conditions?: string[]; // ex. ["à terre", "empoisonné"]
  initiative?: number | null;
  /** Monstre mort (calculé pour la télé, qui ne reçoit pas les PV). */
  dead?: boolean;
  /** États visibles de tous (télé) : seulement ceux de la liste TOKEN_EFFECTS, hors « mort ». */
  states?: string[];
  /** Barre de vie montrée à la télé (réglage du MJ) : proportion, PV temporaires, et « 12/20 » si le MJ montre les chiffres. */
  tvHp?: { ratio: number; temp: number; text?: string };
}

/** Effets que le MJ pose lui-même sur un pion (onglet ✨ Effets). Enregistrés dans tokens.conditions. */
export const TOKEN_EFFECTS = [
  { key: 'mort', icon: '💀', label: 'Mort' },
  // Les 15 états du jeu (MdJ 2024 p. 29 ; définitions dans le glossaire de règles)
  { key: 'à terre', icon: '🛌', label: 'À terre' },
  { key: 'agrippé', icon: '🤼', label: 'Agrippé' },
  { key: 'assourdi', icon: '🔇', label: 'Assourdi' },
  { key: 'aveuglé', icon: '🙈', label: 'Aveuglé' },
  { key: 'charmé', icon: '💕', label: 'Charmé' },
  { key: 'effrayé', icon: '😱', label: 'Effrayé' },
  { key: 'empoisonné', icon: '🤢', label: 'Empoisonné' },
  { key: 'entravé', icon: '⛓️', label: 'Entravé' },
  { key: 'épuisement', icon: '😩', label: 'Épuisement' },
  { key: 'étourdi', icon: '💫', label: 'Étourdi' },
  { key: 'inconscient', icon: '😵', label: 'Inconscient' },
  { key: 'invisible', icon: '👻', label: 'Invisible' },
  { key: 'neutralisé', icon: '🚫', label: 'Neutralisé' },
  { key: 'paralysé', icon: '⚡', label: 'Paralysé' },
  { key: 'pétrifié', icon: '🗿', label: 'Pétrifié' },
  // Effet d'aptitude, relié à la fiche du personnage (Character.rageActive)
  { key: 'rage', icon: '😡', label: 'En Rage' },
  // Relié à la fiche du personnage (Character.wildShape)
  { key: 'forme sauvage', icon: '🐾', label: 'Forme sauvage' },
] as const;

/** Conditions d'un pion avec ou sans un effet (« rage », « forme sauvage »). */
export const withEffect = (conditions: string[], key: string, on: boolean) =>
  on ? (conditions.includes(key) ? conditions : [...conditions, key]) : conditions.filter((c) => c !== key);

/**
 * La Forme sauvage prend fin si le Druide subit l'état Neutralisé ou meurt (MdJ 2024 p. 80) : Neutralisé, ou un état
 * qui l'impose (Étourdi p. 366, Inconscient p. 368, Paralysé et Pétrifié p. 371).
 */
export function wildShapeEndingState(conditions: string[]): string | null {
  return conditions.find((c) => ['neutralisé', 'étourdi', 'inconscient', 'paralysé', 'pétrifié', 'mort'].includes(c)) ?? null;
}

/** Conditions d'un pion avec ou sans l'effet « rage ». */
export const withRage = (conditions: string[], on: boolean) =>
  on ? (conditions.includes('rage') ? conditions : [...conditions, 'rage']) : conditions.filter((c) => c !== 'rage');

/**
 * La Rage se termine si le personnage subit l'état Neutralisé (MdJ 2024 p. 51) : Neutralisé, ou un état qui l'impose
 * (Étourdi p. 366, Inconscient p. 368, Paralysé et Pétrifié p. 371). Rage persistante, Barbare niveau 15 (p. 53) :
 * seul l'état Inconscient l'arrête. Mort : interprétation (pas dans le livre), la Rage s'arrête aussi.
 */
export function rageEndingState(conditions: string[], barbarianLevel: number): string | null {
  const ending = barbarianLevel >= 15 ? ['inconscient', 'mort'] : ['neutralisé', 'étourdi', 'inconscient', 'paralysé', 'pétrifié', 'mort'];
  return conditions.find((c) => ending.includes(c)) ?? null;
}
/** Icône d'un état (les états inconnus, ex. notes libres, n'en ont pas). */
export const stateIcon = (key: string) => TOKEN_EFFECTS.find((e) => e.key === key)?.icon;
export type TokenEffect = (typeof TOKEN_EFFECTS)[number]['key'];

/**
 * Pion marqué « mort » par le MJ (voile sombre + tête de mort).
 * La télé ne reçoit pas les états du pion : elle reçoit directement `dead`.
 */
export function isDead(t: Token): boolean {
  if (t.dead != null) return t.dead;
  return !!t.conditions?.includes('mort');
}

/**
 * Un pion de la bibliothèque « Mes pions ». Les pions posés sur les cartes y sont LIÉS :
 * nom, couleur, taille et image viennent d'ici (changer l'image ici la change sur toutes les cartes).
 * La position, « caché », les PV… restent propres à chaque carte.
 */
export interface TokenTemplate {
  id: string;
  name: string;
  color: string;
  size: number;
  imageUrl?: string;
  usage: number; // nombre de pions posés (toutes cartes confondues)
  creatureId: string | null; // fiche (bestiaire) liée : les pions posés en reçoivent les PV
  characterId?: string | null; // personnage joueur lié
}

/** Les champs d'un pion qui viennent de la bibliothèque. */
export const LINKED_TOKEN_FIELDS = ['name', 'color', 'size', 'imageUrl'] as const;
export type LinkedTokenField = (typeof LINKED_TOKEN_FIELDS)[number];

/** Cadrage de l'écran joueurs : point central (pixels de la carte) + zoom. */
export interface PlayerView {
  cx: number;
  cy: number;
  zoom: number;
}

/** Une zone du brouillard de guerre : un polygone sur la carte, révélé ou non. */
export interface FogZone {
  id: string;
  name: string;
  kind: 'rect' | 'polygon';
  points: number[]; // [x1, y1, x2, y2, …] en pixels de la carte
  revealed: boolean;
}

export interface Fog {
  enabled: boolean;
  gmOpacity: number; // opacité du brouillard sur l'écran MJ (la télé est toujours à 100 %)
  zones: FogZone[];
}

export interface Scene {
  id: string;
  name: string;
  map: MapInfo | null;
  grid: Grid;
  tokens: Token[];
  view: PlayerView;
  fog: Fog;
  decals: Decal[];
  /** Combat en cours sur cette carte (null = pas de combat). Voir `electron/combat.ts`. */
  combat: Combat | null;
}

/**
 * Un décor posé sur la carte (flaque de sang, brûlure…) : une image importée, posée sous les pions.
 * Enregistré avec la carte.
 */
export interface Decal {
  id: string;
  imageUrl: string;
  x: number; // centre, en pixels de la carte
  y: number;
  size: number; // largeur, en cases (la hauteur suit les proportions de l'image)
  rotation: number; // degrés
  opacity: number; // 0..1
  /**
   * 'multiply' : l'image « teinte » la carte (le blanc disparaît, la texture du sol reste visible) ;
   * 'normal' : l'image est posée telle quelle (PNG transparent).
   */
  blend: 'multiply' | 'normal';
}

/** Une image de la bibliothèque « Mes décors ». */
export interface DecalImage {
  id: string;
  name: string;
  url: string;
  width: number;
  height: number;
}

// ------------------------------------------------------------------ Combat : initiative et tours

/** Rappel écrit par le MJ, affiché au début ou à la fin du tour d'un combattant. */
export interface TurnReminder {
  id: string;
  when: 'debut' | 'fin';
  text: string; // ex. « Boule de feu à retardement : +1d6 »
}

/** Un participant au combat (un pion de la carte). */
export interface Combatant {
  tokenId: string;
  initiative: number | null; // rang d'Initiative (null = pas encore lancé)
  // --- Infos MJ (jamais envoyées à la télé) ---
  bonus: number; // modificateur d'Initiative : Dex (+ bonus de la fiche du personnage)
  surprised: boolean; // surpris : Désavantage au jet d'Initiative
  dice?: number[]; // d20 lancés par l'appli (2 si surpris), pour info
  concentration?: string; // sort sur lequel il se concentre (rappel du jet de sauvegarde)
  reminders?: TurnReminder[];
}

export interface Combat {
  phase: 'initiative' | 'combat'; // jets d'initiative, puis tours
  round: number; // 1, 2, 3… (0 pendant les jets)
  currentId: string | null; // pion dont c'est le tour
  grouped: boolean; // un seul jet par groupe de créatures identiques
  combatants: Combatant[]; // dans l'ordre d'Initiative
}

/** Alerte affichée au MJ : rappel de début / fin de tour, jet de Concentration. */
export interface CombatAlert {
  id: string;
  kind: 'debut' | 'fin' | 'concentration' | 'rage' | 'aptitude';
  tokenId: string;
  name: string; // nom du pion
  round: number;
  text: string;
}

/** Créature à portée de contact (Imposition des mains, MdJ 2024 p. 147) : soi-même ou un pion adjacent visible. */
export interface TouchTarget {
  tokenId: string;
  name: string;
  self: boolean;
  hp: string | null; // « 12/30 » pour un personnage joueur ; jamais les PV d'un monstre
  curable: string[]; // états qu'il a et que l'Imposition peut retirer
}

/** Téléphone : où en est le combat pour son personnage. */
export interface PhoneTurn {
  phase: Combat['phase'];
  round: number;
  needsInitiative: boolean; // son jet est attendu
  surprised: boolean;
  bonus: number;
  initiative: number | null;
  myTurn: boolean;
  turnsUntil: number | null; // nombre de tours (visibles à la télé) avant le sien
}

export type Action =
  | { type: 'map/set'; map: MapInfo | null }
  | { type: 'grid/update'; patch: Partial<Grid> }
  | { type: 'token/add'; token: Token }
  | { type: 'token/update'; id: string; patch: Partial<Omit<Token, 'id'>> }
  | { type: 'token/remove'; id: string }
  | { type: 'view/update'; patch: Partial<PlayerView> }
  | { type: 'scene/rename'; name: string }
  | { type: 'fog/update'; patch: Partial<Omit<Fog, 'zones'>> }
  | { type: 'fog/zone-add'; zone: FogZone }
  | { type: 'fog/zone-update'; id: string; patch: Partial<Omit<FogZone, 'id'>> }
  | { type: 'fog/zone-remove'; id: string }
  | { type: 'fog/reveal-all'; revealed: boolean }
  | { type: 'decal/add'; decal: Decal }
  | { type: 'decal/update'; id: string; patch: Partial<Omit<Decal, 'id'>> }
  | { type: 'decal/remove'; id: string }
  | { type: 'decal/clear' }
  // Combat (le serveur complète bonus et jets : voir SceneStore.prepareCombat)
  | { type: 'combat/start'; tokenIds: string[]; grouped: boolean; bonuses?: Record<string, number> }
  | { type: 'combat/add'; tokenIds: string[]; bonuses?: Record<string, number> }
  | { type: 'combat/remove'; tokenId: string }
  | {
      type: 'combat/update';
      tokenId: string;
      patch: Partial<Pick<Combatant, 'initiative' | 'surprised' | 'concentration' | 'reminders'>>;
    }
  | {
      type: 'combat/roll';
      tokenIds: string[];
      mode: 'roll' | 'fixed'; // jet de d20, ou valeur d'Initiative fixe (MdJ 2024 p. 368)
      results?: Record<string, { initiative: number; dice: number[] }>;
    }
  | { type: 'combat/grouped'; grouped: boolean }
  | { type: 'combat/move'; tokenId: string; dir: -1 | 1 } // égalité : c'est le MJ (ou les joueurs) qui ordonne
  | { type: 'combat/begin' } // fin des jets : round 1, premier tour
  | { type: 'combat/next' } // tour suivant
  | { type: 'combat/prev' } // revenir au tour précédent (correction)
  | { type: 'combat/end' };

/** Une carte enregistrée, telle qu'affichée dans la recherche. */
export interface SceneSummary {
  id: string;
  name: string;
  mapUrl: string | null;
  mapWidth: number;
  mapHeight: number;
  tokenCount: number;
  updatedAt: string; // ISO
  active: boolean;
}

export interface ScreenSize {
  w: number;
  h: number;
}

/** Infos envoyées uniquement au MJ. */
export interface GmInfo {
  playerUrls: string[];
  playerScreens: ScreenSize[];
}

export type ClientMessage =
  | { type: 'hello'; role: 'gm' | 'player'; screen?: ScreenSize }
  | { type: 'hello'; role: 'sheet'; code: string } // téléphone d'un joueur : sa fiche, via le code du QR
  | { type: 'screen'; screen: ScreenSize }
  | { type: 'action'; action: Action }
  | { type: 'save' } // « Enregistrer maintenant »
  | { type: 'ruler'; ruler: Ruler | null; shared: boolean } // règle du MJ (shared = montrée à la télé)
  | { type: 'fx'; fx: FxEvent; shared: boolean } // effet lancé par le MJ (shared = montré à la télé)
  | { type: 'qr'; characterId: string | null } // MJ : afficher (ou retirer) le QR d'un personnage sur la télé
  // Téléphone : lancer un sort
  | { type: 'cast/start'; spellId: string }
  | { type: 'attack/start'; attackId: string } // attaque au corps à corps (ligne « Attaques » de la fiche)
  | { type: 'race/start'; traitId: string; shape: AreaShape } // trait d'espèce à zone (Souffle du drakéide)
  | { type: 'resource/use'; key: string; amount: number } // téléphone : dépenser (> 0) ou rendre (< 0) une ressource d'aptitude
  | { type: 'ability/trickery' } // téléphone : Rouerie magique de l'Occultiste (emplacements de pacte rendus)
  | { type: 'ability/second-wind'; d10: number } // téléphone : Second souffle du Guerrier, résultat du d10 physique
  | { type: 'ability/rage'; on: boolean } // téléphone : entrer en Rage (dépense une Rage) ou y mettre fin
  | { type: 'ability/class'; actionId: string; rolls?: number[] } // téléphone : effet d'aptitude lancé comme un sort (Conduit divin…)
  | { type: 'ability/bardic-use'; roll: number } // téléphone : lancer son dé d'Inspiration bardique (résultat du dé physique)
  | { type: 'ability/touch-targets' } // téléphone : créatures à portée de contact (Imposition des mains)
  | { type: 'ability/lay-on-hands'; tokenId: string; hp: number; cure: string[] } // téléphone : Imposition des mains
  // téléphone : Ensorceleur (MdJ 2024 p. 92-94)
  | { type: 'ability/sorcery'; op: 'innate' | 'innate-end' | 'convert' | 'create' | 'restore' | 'metamagic'; level?: number; kind?: 'normal' | 'pacte'; name?: string }
  | { type: 'ability/wild-shape'; form: string | null } // téléphone : prendre une Forme sauvage (null : la quitter)
  | { type: 'ability/wild-forms'; forms: string[] } // téléphone : formes connues
  | { type: 'item/charge'; itemId: string; amount: number } // téléphone : dépenser (> 0) ou rendre (< 0) des charges d'un objet
  | { type: 'item/equip'; itemId: string; equipped: boolean } // téléphone : enfiler / retirer une armure ou un bouclier
  | { type: 'cast/target'; letter: string }
  | { type: 'cast/slot'; level: number } // niveau de l'emplacement dépensé (sort du 1er niveau ou plus)
  | { type: 'cast/attack'; d20: number; bonus: number }
  | { type: 'cast/damage'; total: number }
  | { type: 'cast/cancel'; castId?: string } // téléphone (son sort) ou MJ (n'importe lequel)
  // MJ
  | { type: 'cast/resolve'; castId: string; hit: boolean } // valider / corriger : touché ou raté
  | { type: 'cast/save'; castId: string; tokenId: string; success: boolean } // jet de sauvegarde d'une cible : réussi ou raté (ou correction)
  | { type: 'cast/save-roll'; castId: string } // l'appli lance les jets de sauvegarde encore en attente
  | { type: 'cast/save-remove'; castId: string; tokenId: string } // retirer une créature de la zone (avant les jets)
  | { type: 'cast/undo'; castId: string } // annuler les derniers dégâts
  | { type: 'cast/dismiss'; castId: string } // fermer la carte d'un sort terminé
  | { type: 'alert/dismiss'; id: string | null } // fermer une alerte de combat (null = toutes)
  // Téléphone : son jet d'Initiative (le chiffre du d20 physique ; le bonus est ajouté par le serveur)
  | { type: 'initiative/roll'; d20: number };

export type ServerMessage =
  | { type: 'state'; scene: Scene }
  | { type: 'info'; info: GmInfo }
  | { type: 'saved'; at: string } // la carte active vient d'être écrite dans la base
  | { type: 'templates'; templates: TokenTemplate[] } // bibliothèque « Mes pions » (MJ seulement)
  | { type: 'ruler'; ruler: Ruler | null } // règle affichée en direct (non enregistrée)
  | { type: 'version'; build: string | null } // version du code servi (null en développement)
  | { type: 'fx'; fx: FxEvent } // effet à afficher (et son à jouer sur la télé)
  | { type: 'qr'; qr: QrInfo | null } // QR code affiché sur la télé
  | { type: 'character'; character: Character } // téléphone : sa fiche (à jour)
  | { type: 'character-changed'; id: string } // MJ : une fiche a changé (à recharger)
  | { type: 'cast'; cast: PhoneCast | null } // téléphone : son sort en cours
  | { type: 'cast-notice'; message: string } // téléphone : sort impossible (« ton pion n'est pas sur la carte »…)
  | { type: 'casts'; casts: GmCast[] } // MJ : les sorts en cours
  | { type: 'cast-visuals'; visuals: CastVisual[] } // télé et MJ : cercle de portée, lettres, visée
  | { type: 'gm-settings'; settings: GmSettings } // MJ : ses réglages
  | { type: 'combat-alerts'; alerts: CombatAlert[] } // MJ : rappels de tour, jets de Concentration
  | { type: 'combat-turn'; turn: PhoneTurn | null } // téléphone : où en est le combat pour lui
  | { type: 'touch-targets'; targets: TouchTarget[] } // téléphone : créatures qu'il peut toucher (Imposition des mains)
  | { type: 'error'; message: string };

/** QR code d'accès à une fiche, affiché sur la télé. */
export interface QrInfo {
  characterId: string;
  name: string;
  code: string; // la télé construit le lien : <son adresse>/perso/<code>
  lanBase: string | null; // adresse du PC sur le Wi-Fi (si la télé est branchée au PC en « localhost »)
}

export const DEFAULT_SCENE_NAME = 'Nouvelle carte';

export const DEFAULT_SCENE: Scene = {
  id: '',
  name: DEFAULT_SCENE_NAME,
  map: null,
  grid: {
    visible: true,
    size: 70,
    offsetX: 0,
    offsetY: 0,
    color: '#000000',
    opacity: 0.35,
    cellDistance: 1.5,
    unit: 'm',
    diagonals: 'equal',
  },
  tokens: [],
  view: { cx: 1050, cy: 700, zoom: 1 },
  fog: { enabled: false, gmOpacity: 0.5, zones: [] },
  decals: [],
  combat: null,
};

/** Taille de la zone de jeu (carte, ou zone par défaut si pas de carte). */
export function sceneSize(scene: Scene): { width: number; height: number } {
  if (scene.map) return { width: scene.map.width, height: scene.map.height };
  return { width: scene.grid.size * 30, height: scene.grid.size * 20 };
}

// ------------------------------------------------------------------ D&D 5e

export type CreatureKind = 'monster' | 'npc' | 'pc';
export type CreatureSize = 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'gargantuan';
export type Ability = 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha';

export const SIZE_LABELS: Record<CreatureSize, string> = {
  tiny: 'Très petite',
  small: 'Petite',
  medium: 'Moyenne',
  large: 'Grande',
  huge: 'Très grande',
  gargantuan: 'Gigantesque',
};

/** Nombre de cases occupées sur la grille selon la taille 5e. */
export const SIZE_CELLS: Record<CreatureSize, number> = {
  tiny: 1,
  small: 1,
  medium: 1,
  large: 2,
  huge: 3,
  gargantuan: 4,
};

/** Un trait, une action, une réaction… : un nom + un texte. */
export interface NamedText {
  name: string;
  desc: string;
}

/** Vitesses en mètres (9 m = 30 pieds). */
export interface Speed {
  walk?: number;
  fly?: number;
  swim?: number;
  climb?: number;
  burrow?: number;
  hover?: boolean;
}

/** Un statblock D&D 5e (monstre, PNJ ou PJ). */
export interface Creature {
  id: string;
  name: string;
  kind: CreatureKind;
  size: CreatureSize;
  creatureType: string; // "humanoïde (gobelinoïde)"
  alignment: string;
  ac: number;
  acNote: string; // "armure de cuir, bouclier"
  hpMax: number;
  hitDice: string; // "2d6"
  speed: Speed;
  abilities: Record<Ability, number>;
  saves: Partial<Record<Ability, number>>; // bonus de sauvegarde maîtrisés, ex. { dex: 4 }
  skills: Record<string, number>; // ex. { "Discrétion": 6 }
  damageVulnerabilities: string;
  damageResistances: string;
  damageImmunities: string;
  conditionImmunities: string;
  senses: string;
  passivePerception: number;
  languages: string;
  cr: string; // "1/4"
  xp: number;
  proficiencyBonus: number;
  classLevel: string; // pour les PJ : "Guerrier 3"
  traits: NamedText[];
  actions: NamedText[];
  bonusActions: NamedText[];
  reactions: NamedText[];
  legendaryActions: NamedText[];
  notes: string; // Markdown libre
  tokenAssetId: string | null; // image du pion
  source: string;
  spellcasting: Spellcasting | null; // null = ne lance pas de sorts
}

/** Incantation d'une créature : caractéristique, DD, bonus, et ses sorts (reliés à la table des sorts). */
export interface Spellcasting {
  ability: Ability; // caractéristique d'incantation
  saveDc: number; // DD de sauvegarde des sorts
  attackBonus: number; // bonus pour toucher avec les attaques de sort
  casterLevel: number | null; // « lanceur de sorts de niveau 1 »
  spellList: string; // liste de sorts utilisée : « clerc », « magicien »…
  spells: CreatureSpell[];
  slots: Record<number, number>; // emplacements par niveau de sort : { 1: 3 }
}

/** Un sort connu par une créature (lien vers la table des sorts). */
export interface CreatureSpell {
  spellId?: string; // absent à la création : retrouvé ou créé par son nom
  name: string;
  nameEn?: string;
  level: number; // 0 = sort mineur
  uses: string; // « à volonté », « 1/jour »… ; vide = utilise les emplacements
  hasDetails?: boolean; // la fiche du sort est remplie (le nom devient cliquable)
}

/** Un sort de la base. Pour l'instant seuls le nom et le niveau sont remplis. */
export interface Spell {
  id: string;
  name: string;
  nameEn: string;
  level: number;
  school: string;
  castingTime: string;
  range: string;
  components: string;
  duration: string;
  concentration: boolean; // « Durée : concentration, jusqu'à 1 minute »
  ritual: boolean; // peut être lancé comme un rituel
  description: string;
  higherLevels: string; // « Aux niveaux supérieurs. … » (ou avec son propre intitulé : « Emplacement de niveau supérieur. … »)
  classes: string; // classes qui ont ce sort : « Barde, Ensorceleur, Occultiste, Magicien »
  source: string;
  // Au lancement (bouton « ✨ Lancer ») :
  fx: FxKind | ''; // effet visuel ('' = aucun)
  fxColor: string; // couleur de l'effet
  soundId: string | null; // son joué sur la télé
  soundUrl?: string | null;
  soundName?: string;
  // Pour lancer le sort avec son jet de dé (vides tant que le sort n'est pas renseigné) :
  resolution: SpellResolution;
  saveAbility: Ability | ''; // caractéristique du jet de sauvegarde
  saveSuccess: 'moitie' | 'aucun'; // jet de sauvegarde réussi : la cible subit la moitié des dégâts, ou aucun
  areaRadiusM: number | null; // zone : Sphère → rayon (m) ; Cube → longueur de l'arête (m). null = une seule cible
  areaShape: AreaShape; // forme de la zone (MdJ 2024 p. 364 Cube, p. 375 Sphère)
  damage: string; // « 1d10 force »
  rangeM: number | null; // portée en mètres (pour proposer les cibles à portée)
  rays: Record<string, number> | null; // nombre de rayons selon le niveau du personnage : { "1": 1, "5": 2 }
  // Montée en puissance, recopiée du paragraphe « Amélioration de sort mineur » / « Emplacement de niveau supérieur »
  // (MdJ 2024 p. 236) : enregistrée en base, l'appli ne la devine plus dans le texte au lancement.
  cantripDice: Record<string, string> | null; // sort mineur : dés à partir d'un niveau de personnage { "5": "2d10", "11": "3d10" }
  upcastDice: string; // dés en plus par niveau d'emplacement au-delà du niveau du sort (« 1d6 »), '' = aucun
  upcastTargets: number; // cibles ou rayons en plus par niveau d'emplacement au-delà du niveau du sort
  rollEffect: 'degats' | 'soins'; // le jet de dés inflige des dégâts, ou soigne la cible
  addAbilityMod: boolean; // ajouter le modificateur de la caractéristique d'incantation au jet (ex. Soins : 1d8 + mod)
  soundImpactId: string | null; // son joué quand le jet d'attaque est validé (touché ou raté)
  soundImpactUrl?: string | null;
  soundImpactName?: string;
}

/** Comment se résout un sort : jet d'attaque, jet de sauvegarde de la cible, ou automatiquement. */
export type SpellResolution = '' | 'attaque_distance' | 'attaque_cac' | 'sauvegarde' | 'automatique';

/** Un sort dans la liste du Compendium. */
export interface SpellSummary {
  id: string;
  name: string;
  nameEn: string;
  level: number;
  school: string;
  hasDetails: boolean; // fiche remplie
  classes: string; // « Barde, Ensorceleur, Magicien » (listes de sorts)
}

/** Le contenu d'un sort tel qu'on le saisit (sans l'effet ni le son, réglés dans l'appli). */
export type SpellData = Omit<
  Spell,
  | 'id' | 'fx' | 'fxColor' | 'soundId' | 'soundUrl' | 'soundName' | 'resolution' | 'saveAbility' | 'saveSuccess' | 'areaRadiusM' | 'areaShape' | 'damage' | 'rangeM'
  | 'rays' | 'soundImpactId' | 'soundImpactUrl' | 'soundImpactName' | 'rollEffect' | 'addAbilityMod'
  | 'cantripDice' | 'upcastDice' | 'upcastTargets'
>;

/** Tout ce que l'éditeur de sorts enregistre (texte de la fiche + lancer + effet et sons). */
export type SpellInput = SpellData &
  SpellMechanics &
  Pick<Spell, 'fx' | 'fxColor' | 'soundId' | 'soundImpactId'>;

/** Qui connaît un sort (avant de le supprimer). */
export interface SpellUsage {
  characters: string[];
  creatures: string[];
}

/** Ce qu'il faut pour lancer un sort avec un jet de dé (rempli d'après le texte du sort). */
export type SpellMechanics = Pick<Spell, 'resolution' | 'saveAbility' | 'damage' | 'rangeM' | 'rays'> &
  Partial<Pick<Spell, 'rollEffect' | 'addAbilityMod' | 'saveSuccess' | 'areaRadiusM' | 'areaShape' | 'cantripDice' | 'upcastDice' | 'upcastTargets'>>;

/**
 * Forme d'une zone d'effet (MdJ 2024 p. 364, 365, 375). Taille = rayon (Sphère, Émanation), arête (Cube),
 * longueur (Cône, Ligne). 'sphere' et 'cube' sont centrées sur la créature visée ; les autres partent du lanceur.
 * 'ligne' (MdJ 2024 p. 369) : pour l'instant seulement le Souffle du drakéide (pas proposée aux sorts : AREA_SHAPES).
 */
export type AreaShape = 'sphere' | 'cube' | 'emanation' | 'cone' | 'cube_lanceur' | 'ligne';
export const AREA_SHAPES: readonly AreaShape[] = ['sphere', 'cube', 'emanation', 'cone', 'cube_lanceur'];
/** Les zones qui partent du lanceur : il n'y est pas compris (MdJ 2024 p. 364, 365). */
export const FROM_CASTER: readonly AreaShape[] = ['emanation', 'cone', 'cube_lanceur', 'ligne'];

/** Effets visuels disponibles. */
export type FxKind = 'halo' | 'soin' | 'rayon' | 'epee' | 'explosion' | 'foudre' | 'acide' | 'occulte' | 'arc';
/** Effets qu'on peut choisir pour un sort (le coup d'épée est réservé aux armes). */
export const SPELL_FX = ['halo', 'soin', 'rayon', 'epee', 'explosion', 'foudre', 'acide', 'occulte', 'arc'] as const;
export const FX_LABELS: Record<FxKind, string> = {
  halo: 'Halo (bénédiction, protection…)',
  soin: 'Soin (particules qui montent)',
  rayon: 'Rayon (du lanceur vers la cible)',
  epee: 'Coup d\'arme (arc tranchant sur la cible)',
  explosion: 'Explosion (sur la cible)',
  foudre: 'Foudre (éclair tombé du ciel)',
  acide: 'Acide (bulle qui éclate)',
  occulte: 'Rayon occulte (violet, ondulant)',
  arc: 'Arc électrique (relie le lanceur et la cible)',
};

/**
 * Explosion livrée avec l'appli (public/fx/explosion.webp) : 68 images de 220×220, boule de feu au centre.
 * Fabriquée depuis une vidéo ProRes 4444 (fond transparent) avec ffmpeg :
 *   ffmpeg -i explosion.mov -vf "trim=end_frame=68,crop=220:220:141:30,tile=9x8:color=0x00000000" -frames:v 1 explosion.png
 *   ffmpeg -i explosion.png -c:v libwebp -quality 88 -pix_fmt yuva420p explosion.webp
 */
export const EXPLOSION_SPRITE: SpriteSheet = { url: '/fx/explosion.webp', cols: 9, rows: 8, frames: 68, fps: 30 };
/** Part de l'image occupée par la boule de feu (pour qu'une explosion « de 3 cases » fasse bien 3 cases). */
export const EXPLOSION_FIREBALL_RATIO = 0.42;

/** Un son enregistré dans la base. */
export interface Sound {
  id: string;
  name: string;
  url: string;
}

/** Un effet en cours d'affichage (diffusé en direct, jamais enregistré). */
export interface FxEvent {
  id: string;
  kind: FxKind | '' | 'degats'; // '' = son seul ; 'degats' = nombre qui flotte au-dessus de la cible
  color: string;
  tokenId: string; // pion ciblé ('' : effet posé à un endroit de la carte, voir `at`)
  at?: { x: number; y: number }; // effet posé sur la carte (pixels), sans pion
  size?: number; // explosion : diamètre de la boule de feu, en cases
  fromTokenId?: string; // rayon, épée : pion du lanceur
  sprite?: SpriteSheet | null; // animation image par image (planche) jouée sur la cible
  outcome?: 'hit' | 'miss'; // rayon : touché ou raté
  label?: string; // ex. « Soins », ou « −7 » pour des dégâts
  soundUrl?: string | null; // joué par la télé
}

// ------------------------------------------------------------------ Lancer un sort depuis le téléphone

/** Réglages du MJ (persistés dans la base). */
export interface GmSettings {
  autoAc: boolean; // true = l'appli compare le jet à la CA toute seule ; false = le MJ valide chaque attaque
  showDamageOnTv: boolean; // afficher « −7 » au-dessus de la cible sur la télé
  // Barres de vie sur la télé : aucune, personnages joueurs, monstres et PNJ, ou tous les pions
  tvHpBars: TvHpBars;
  tvHpNumbers: boolean; // montrer aussi « 12/20 » au-dessus de la barre (sinon la barre seule)
  meleeSoundId: string | null; // son des attaques au corps à corps (joué quand le d20 est validé)
  meleeSprite: SpriteSheet | null; // animation du coup (planche d'images) ; null = arc dessiné par l'appli
  // Dossier des pages du Manuel des joueurs sur CE PC (p001.pdf, p186.pdf…) : boutons « 📖 p. N » ; '' = pas choisi
  rulesPdfDir: string;
}
export type TvHpBars = 'none' | 'pcs' | 'monsters' | 'all';
/** Ce que le MJ accepte de montrer à la télé (tiré de ses réglages). */
export interface TvViewOptions {
  hpBars: TvHpBars;
  hpNumbers: boolean;
}
export const DEFAULT_GM_SETTINGS: GmSettings = { autoAc: false, showDamageOnTv: false, tvHpBars: 'none', tvHpNumbers: false, meleeSoundId: null, meleeSprite: null, rulesPdfDir: '' };

/** Une planche d'images (sprite sheet) : images de même taille, rangées en lignes, lues de gauche à droite. */
export interface SpriteSheet {
  url: string; // image importée (/uploads/…)
  cols: number;
  rows: number;
  frames: number; // nombre d'images utilisées (la dernière ligne peut être incomplète)
  fps: number; // vitesse
}

/**
 * Étapes d'un sort lancé par un joueur :
 * target (choix de la cible) → attack (jet de d20) → validate (le MJ tranche, si besoin)
 * → damage (jet de dégâts, si touché) ou missed → rayon suivant, ou done.
 */
export type CastStep = 'target' | 'attack' | 'validate' | 'save' | 'missed' | 'damage' | 'done';

/** Jet de sauvegarde de la cible (sorts « sauvegarde ») : vu par le téléphone (sans le bonus de la cible). */
export interface CastSave {
  ability: Ability;
  dc: number; // DD de sauvegarde des sorts du lanceur
  onSuccess: 'moitie' | 'aucun'; // en cas de réussite : moitié des dégâts, ou aucun
  areaRadiusM: number | null; // sort de zone : rayon (Sphère) ou arête (Cube), autour de la créature visée
  areaShape: AreaShape;
  targets: CastSaveTarget[]; // une seule cible, ou toutes les créatures de la zone
}

/** Une créature qui fait son jet de sauvegarde (vue du téléphone : jamais son bonus). */
export interface CastSaveTarget {
  tokenId: string;
  name: string;
  success: boolean | null; // null = pas encore tranché
}

/** Ce que le MJ voit en plus pour chaque créature. */
export interface GmSaveTarget extends CastSaveTarget {
  bonus: number | null; // bonus de sauvegarde (fiche) ; null = inconnu
  d20: number | null; // jet lancé par l'appli
  total: number | null;
  isPc: boolean; // personnage joueur : il lance lui-même
  hp: string | null; // « 9/9 »
}

/** Une cible possible : seulement ce que la télé montre déjà (lettre, nom, image). */
export interface CastCandidate {
  letter: string; // « A », « B »…
  name: string;
  imageUrl?: string;
  color: string;
  distanceM: number;
}

/** Résultat d'un rayon (ou de l'attaque, s'il n'y en a qu'un). */
export interface CastRayResult {
  letter: string;
  targetName: string;
  d20: number;
  total: number;
  hit: boolean;
  crit: boolean;
  damage: number | null;
  heal?: boolean; // « damage » = PV rendus (sort de soin)
  save?: { ability: Ability; dc: number; total: number | null; success: boolean }; // sort à jet de sauvegarde
  applied?: boolean; // sort sans dés (ex. Aide) : l'effet a été posé sur la cible
}

/** Ce que le téléphone du joueur voit du sort en cours (jamais la CA ni les PV de la cible). */
export interface PhoneCast {
  id: string;
  icon: string; // ✨ sort, ⚔️ arme
  spellName: string; // nom du sort ou de l'arme
  auto: boolean; // jet de dé seulement (pas de jet d'attaque)
  heals: boolean; // le jet soigne la cible
  color: string;
  step: CastStep;
  rays: number; // nombre de rayons / d'attaques
  rayIndex: number; // rayon en cours (0 = le premier)
  attackBonus: number;
  candidates: CastCandidate[];
  letter: string | null; // cible choisie pour ce rayon
  d20: number | null;
  total: number | null;
  crit: boolean;
  damageDice: { count: number; sides: number; bonus: number; type: string }; // « 1d4+1 perforant » (dés doublés en critique)
  results: CastRayResult[];
  rangeM: number;
  zone: { shape: AreaShape; sizeM: number } | null; // sort de zone (connu dès le choix de la cible)
  save: CastSave | null; // sort à jet de sauvegarde
  spellLevel: number; // 0 = sort mineur
  slotLevel: number | null; // niveau de l'emplacement dépensé
  slotChoices: number[]; // niveaux d'emplacement possibles (vide = pas de choix)
}

/** Ce que les écrans (télé et MJ) dessinent sur la carte pendant un sort. */
export interface CastVisual {
  id: string;
  casterTokenId: string;
  color: string;
  rangeCells: number; // cercle de portée, en cases
  candidates: { letter: string; tokenId: string }[]; // pastilles A, B, C… (étape « cible »)
  aimTokenId: string | null; // ligne de visée vers la cible choisie
  // sort de zone : taille en cases (voir zoneGeometry), depuis le lanceur et la créature visée
  zone?: { centerTokenId: string; casterTokenId: string; radiusCells: number; shape: AreaShape } | null;
  banner: string | null; // « 🎲 Nalna lance son d20 ! »
  preloadUrl?: string | null; // planche d'animation à charger avant le coup
}

/** Ce que le MJ voit du sort en cours (avec la CA et les PV). */
export interface GmCast {
  id: string;
  icon: string;
  auto: boolean;
  heals: boolean;
  characterName: string;
  spellName: string;
  color: string;
  step: CastStep;
  rays: number;
  rayIndex: number;
  targetName: string | null;
  targetHp: string | null; // « 9/9 »
  ac: number | null; // CA de la cible (null = inconnue : le MJ tranche)
  d20: number | null;
  bonus: number;
  total: number | null;
  suggestion: boolean | null; // ce que dit la CA (touché ?), si elle est connue
  crit: boolean;
  results: CastRayResult[];
  canUndo: boolean; // des dégâts ont été appliqués et peuvent être annulés
  damageType: string;
  /** Sort à jet de sauvegarde : + le bonus de la cible (null = inconnu), le jet lancé par l'appli, ce qu'il donne. */
  save: (Omit<CastSave, 'targets'> & { targets: GmSaveTarget[] }) | null;
  slotLevel: number | null; // niveau de l'emplacement dépensé (null = sort mineur)
  dice: string; // « 3d10 foudre », dés lancés (niveau d'emplacement et sort mineur compris)
}

/** Modificateur de caractéristique : 14 → +2, 8 → -1. */
export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Bonus de maîtrise selon le niveau total du personnage (niv. 1-4 : +2, 5-8 : +3…). */
export function proficiencyForLevel(level: number): number {
  return 2 + Math.floor((Math.max(1, level) - 1) / 4);
}

// ------------------------------------------------------------------ Personnages joueurs

/** Les 18 compétences 5e : clé enregistrée en base → nom sur la fiche + caractéristique. */
export const SKILLS = {
  acrobatics: { label: 'Acrobaties', ability: 'dex' },
  arcana: { label: 'Arcanes', ability: 'int' },
  athletics: { label: 'Athlétisme', ability: 'str' },
  stealth: { label: 'Discrétion', ability: 'dex' },
  animalHandling: { label: 'Dressage', ability: 'wis' },
  sleightOfHand: { label: 'Escamotage', ability: 'dex' },
  history: { label: 'Histoire', ability: 'int' },
  intimidation: { label: 'Intimidation', ability: 'cha' },
  insight: { label: 'Intuition', ability: 'wis' },
  investigation: { label: 'Investigation', ability: 'int' },
  medicine: { label: 'Médecine', ability: 'wis' },
  nature: { label: 'Nature', ability: 'int' },
  perception: { label: 'Perception', ability: 'wis' },
  persuasion: { label: 'Persuasion', ability: 'cha' },
  religion: { label: 'Religion', ability: 'int' },
  performance: { label: 'Représentation', ability: 'cha' },
  survival: { label: 'Survie', ability: 'wis' },
  deception: { label: 'Tromperie', ability: 'cha' },
} as const satisfies Record<string, { label: string; ability: Ability }>;
export type SkillKey = keyof typeof SKILLS;

export const ALIGNMENTS = [
  'Loyal bon', 'Neutre bon', 'Chaotique bon',
  'Loyal neutre', 'Neutre', 'Chaotique neutre',
  'Loyal mauvais', 'Neutre mauvais', 'Chaotique mauvais',
] as const;

export type FeatureSource = 'classe' | 'race' | 'historique' | 'don' | 'autre';

/**
 * Une classe jouée par le personnage (plusieurs en cas de multiclassage), choisie dans le catalogue des classes.
 * Dé de vie et caractéristique d'incantation viennent de la classe (catalogue) : la fiche ne les modifie pas.
 */
export interface CharacterClass {
  classId: string;
  name: string; // « Occultiste » (nom de la classe du catalogue)
  subclassId: string | null; // sous-classe du catalogue (null = pas encore choisie)
  subclass: string; // nom de la sous-classe, pour l'affichage : « Protecteur Fiélon »
  level: number;
  hitDie: string; // « d8 »
  spellAbility: Ability | null; // caractéristique d'incantation (null = pas de sorts)
}

/** Une classe du catalogue, avec ses sous-classes (liste de choix de la fiche). */
export interface ClassInfo {
  id: string;
  name: string;
  hitDie: string;
  spellAbility: Ability | null;
  saveProfs: Ability[];
  subclassLevel: number | null; // niveau de classe où l'on choisit la sous-classe
  description: string; // encadré « Traits de base » (texte du livre)
  effects: TraitEffect[]; // ce que la classe apporte en première classe (compétences, armes, armures, outils, équipement)
  multiclassEffects: TraitEffect[]; // ce qu'elle apporte prise en multiclassage (MdJ 2024 : « En tant que personnage multiclassé »)
  features: ClassFeature[]; // aptitudes de classe par niveau, et options à choisir (Manifestations occultes…)
  source: string;
  subclasses: { id: string; name: string }[];
}

/**
 * Une aptitude de classe (ou de sous-classe), obtenue à un niveau de CLASSE ; ou une option qu'une aptitude fait
 * choisir (kind 'option' : une Manifestation occulte…). Texte du livre reformulé, page citée dans source.
 */
export interface ClassFeature {
  id: string; // stable : « class:occultiste/1/magie de pacte »
  subclassId: string | null; // null = aptitude de la classe
  kind: 'aptitude' | 'option';
  group: string; // kind 'option' : « manifestation »
  name: string;
  description: string;
  level: number; // aptitude : niveau de classe où on l'obtient ; option : niveau de classe requis (prérequis)
  prerequisite: string; // option : prérequis tel qu'écrit (« niveau d'Occultiste 5+, manifestation Pacte de la lame »)
  effects: TraitEffect[];
  source: string;
}

export interface CharacterSpell {
  spellId: string;
  name: string;
  level: number; // 0 = sort mineur
  prepared: boolean;
  hasDetails: boolean; // fiche du sort remplie
  castable: boolean; // peut être lancé depuis le téléphone (attaque de sort renseignée)
  // Sort donné par un trait d'espèce (MdJ 2024 p. 189, 190, 197) : calculé d'après l'espèce, la variante et le niveau,
  // jamais enregistré comme sort de la fiche.
  grantedBy?: string; // « Tieffelin · Héritage infernal »
  manual?: boolean; // aussi ajouté à la main (il reste si l'espèce ne le donne plus)
  alwaysPrepared?: boolean; // toujours préparé (case non modifiable)
  // sans emplacement : une fois, récupéré par ce repos ; 'volonte' = à volonté au plus bas niveau (Maîtrise des sorts)
  // 'rituel' = ne peut être lancé que comme rituel (Orateur animal du Barbare, MdJ 2024 p. 56)
  freeCast?: 'repos_long' | 'repos_court' | 'volonte' | 'rituel' | null;
  ability?: Ability | null; // caractéristique d'incantation du trait (null = pas encore choisie)
}

/** Ressource d'une aptitude, calculée d'après la classe et le niveau ; seules les utilisations dépensées sont enregistrées. */
export interface CharacterResource {
  key: string; // « classId/rage »
  label: string;
  source: string; // « Barbare · Rage »
  max: number;
  used: number;
  recharge: 'repos_court' | 'repos_long';
  shortRegain: number | null; // Repos court : rend ce nombre (null = tout si recharge repos_court, rien sinon)
  unit: string;
  rageDamage?: number; // Rage : colonne Dégâts de Rage (MdJ 2024 p. 52)
}

export interface CharacterSpellSlot {
  level: number;
  kind: 'normal' | 'pacte'; // emplacements de magie de pacte (occultiste) à part
  max: number;
  used: number; // dépensés, emplacements créés compris (au plus max + created)
  created?: number; // créés avec des points de Sorcellerie (MdJ 2024 p. 93) ; disparaissent au Repos long
}

/** Création d'emplacements de sort (MdJ 2024 p. 93) : niveau → coût en points et niveau d'Ensorceleur minimum. */
export const SLOT_CREATION: Record<number, { cost: number; minLevel: number }> = {
  1: { cost: 2, minLevel: 2 },
  2: { cost: 3, minLevel: 3 },
  3: { cost: 5, minLevel: 5 },
  4: { cost: 6, minLevel: 7 },
  5: { cost: 7, minLevel: 9 },
};

export interface CharacterItem {
  id: string;
  itemId: string;
  name: string;
  quantity: number;
  equipped: boolean;
  weightKg: number | null; // poids unitaire, s'il est renseigné dans le catalogue
  notes: string;
  // Objets magiques (MdJ 2024 p. 232) : réglés pour cet exemplaire dans l'inventaire du personnage
  identified?: boolean; // false : le joueur ne voit que unidentifiedText (absent = true)
  unidentifiedText?: string; // ce que le joueur voit tant que l'objet n'est pas identifié
  attuned?: boolean; // harmonisé (3 objets au maximum, p. 232)
  charges?: ItemCharges | null; // baguettes, bâtons… (null = pas de charges)
  info?: ItemDetails | null; // fiche du compendium (lecture seule ; masquée au téléphone si non identifié)
}

/** Charges d'un objet magique. Interprétation (pas dans le Manuel des joueurs) : le MJ règle le maximum et la recharge. */
export interface ItemCharges {
  max: number;
  used: number;
  recharge: 'aube' | 'repos_long' | 'repos_court' | 'jamais';
}

export const CHARGE_RECHARGE_LABELS: Record<ItemCharges['recharge'], string> = {
  aube: "à l'aube",
  repos_long: 'Repos long',
  repos_court: 'Repos court ou long',
  jamais: 'ne se recharge pas',
};

/** Ce que le compendium dit de l'objet (affiché dans l'inventaire). */
export interface ItemDetails {
  category: string;
  rarity: string;
  attunement: string;
  cost: string;
  damage: string;
  properties: string;
  description: string;
  source: string;
}

/** Harmonisation : trois objets magiques au maximum à la fois (MdJ 2024 p. 232). */
export const MAX_ATTUNED = 3;

export interface CharacterAttack {
  id: string;
  name: string;
  attackBonus: string; // « +3 », tel qu'écrit sur la fiche
  damage: string; // « 1d4+1 perforant »
  notes: string; // « finesse, légère, lancer (portée 6 m/18 m) »
  itemId: string | null;
}

export interface CharacterFeature {
  featureId: string;
  name: string;
  description: string;
  sourceType: FeatureSource;
  sourceName: string; // « Occultiste », « Tieffelin », « Hanté »
}

/** Résumé d'un personnage (liste des personnages). */
export interface CharacterSummary {
  id: string;
  name: string;
  summary: string; // « Occultiste (Fiélon) 1 · Tieffelin »
  portraitUrl?: string;
  accessCode: string;
}

// ------------------------------------------------------------------ Espèces (MdJ 2024 p. 177, 186-197)

/**
 * Ce qu'un trait apporte, sous une forme que l'appli sait calculer. Un trait sans effet reste un texte à lire
 * (ex. Révélation céleste). Les valeurs viennent du livre, page citée dans le catalogue.
 */
export type TraitEffect =
  // Vision dans le noir sur m mètres ; add : « si vous l'avez déjà, sa portée augmente de m » (Credo de l'Ombre, MdJ 2024 p. 132)
  | { type: 'vision_noir'; m: number; add?: boolean }
  // Résistance à un type de dégâts : « feu », « nécrotiques » ; condition : seulement dans ce cas (« pendant la Rage »)
  | { type: 'resistance'; damage: string; condition?: string }
  | { type: 'vitesse'; m: number } // Vitesse de base de l'espèce remplacée par m (si un trait la change)
  | { type: 'vol'; equalsSpeed: true } // Vitesse de vol égale à la Vitesse (pendant l'effet du trait)
  | { type: 'maitrise'; kind: 'competence' | 'outil' | 'arme' | 'armure' | 'sauvegarde'; key: string } // maîtrise fixe (sauvegarde : clé 'str'…)
  | {
      // Sort connu grâce au trait (nom du catalogue des sorts)
      type: 'sort';
      spell: string;
      alwaysPrepared: boolean; // toujours préparé (ne compte pas dans les sorts préparés)
      // lançable une fois sans emplacement, récupéré par ce repos ; 'rituel' = uniquement comme rituel (Orateur animal, MdJ 2024 p. 56)
      freeCast: 'repos_long' | 'rituel' | null;
      // clé du choix (effet « choix ») qui donne sa caractéristique d'incantation, cherché dans tous les traits de l'espèce
      abilityChoice: string | null;
      ability: Ability | null; // caractéristique fixée par le livre (null = celle du choix)
      minLevel?: number; // sort d'une aptitude de classe : niveau de classe à partir duquel il est préparé (Sorts du Fiélon)
      onlyIf?: { key: string; value: string }; // sort d'une aptitude de classe : seulement si ce choix de la classe a cette réponse (Cercle de la Terre)
    }
  | {
      // Utilisations limitées du trait (Souffle, Mains guérisseuses…)
      type: 'utilisations';
      uses: number | 'maitrise'; // nombre fixe, ou le bonus de maîtrise
      recharge: 'repos_court' | 'repos_long';
    }
  | {
      // Un choix à faire (character builder) ; la réponse est enregistrée dans CharacterChoice
      type: 'choix';
      key: string; // « spell_ability »
      label: string; // « Caractéristique d'incantation »
      // competence_ou_outil : clé de SKILLS, ou nom d'un outil (pas encore de catalogue des outils)
      // bonus_caracteristiques : valeurs de caractéristique d'un historique (MdJ 2024 p. 177) : +2 à l'une et +1 à une
      // autre, ou +1 aux trois ; réponse ["wis:2", "cha:1"] ou ["int:1", "wis:1", "cha:1"], options = les 3 caractéristiques
      kind:
        | 'caracteristique' | 'competence' | 'outil' | 'competence_ou_outil' | 'langue' | 'liste_sorts' | 'sort' | 'don' | 'texte'
        | 'bonus_caracteristiques' | 'option';
      options: string[]; // valeurs possibles ([] = toutes celles du genre ; compétences : clés de SKILLS)
      optionLabels?: string[]; // libellés des options, dans le même ordre (« A : Matériel de calligraphe… »)
      count: number; // combien choisir
      // Ce que la réponse donne au personnage (absent = elle sert seulement de réglage, ex. caractéristique d'un sort)
      grants?: 'maitrise' | 'don' | 'sort' | 'sauvegarde' | 'expertise'; // expertise : compétence choisie parmi celles maîtrisées (Barde, MdJ 2024 p. 60) // sauvegarde : maîtrise du jet de sauvegarde de la caractéristique choisie (Résilient)
      featCategory?: FeatCategory; // kind 'don' : catégorie imposée (« Origines »)
      spellLevel?: number; // kind 'sort' : niveau des sorts proposés (0 = sorts mineurs)
      spellListFrom?: string; // kind 'sort' : clé du choix « liste_sorts » qui donne la classe dont viennent les sorts
      spellList?: string; // kind 'sort' : liste de sorts imposée (« Occultiste » pour l'Arcanum mystique)
      spellFreeCast?: 'repos_long' | 'repos_court' | 'volonte' | 'aucun'; // grants 'sort' d'une aptitude : lancement sans emplacement (défaut : 1 fois / Repos long ; aucun = sort mineur)
      onlyIf?: { key: string; value: string }; // choix proposé seulement si un autre choix de la même source a cette réponse (Style de combat du Paladin)
      minLevel?: number; // choix d'une aptitude de classe : niveau de classe à partir duquel il se fait
      optionGroup?: string; // kind 'option' : groupe d'options de la classe (« manifestation »)
      total?: number; // bonus_caracteristiques : total des points (3 pour un historique, 2 pour Amélioration de caractéristique, 1 pour un don)
      cap?: number; // bonus_caracteristiques : valeur maximale atteinte grâce au bonus (20 ; 30 pour une Faveur épique)
    }
  // Avantage aux jets de sauvegarde : contre un état (« Charmé » : pour l'éviter ou y mettre un terme) ou d'une
  // caractéristique (clé : « int »)
  | { type: 'avantage_sauvegarde'; against: string }
  // Colonne de la table d'une classe (Rages, Dégâts de Rage…) : valeur aux niveaux de classe 1 à 20, affichée sur la fiche
  | { type: 'echelle'; label: string; values: string[] }
  | {
      // Ressource à décompter sur la fiche (Rage, Inspiration bardique, points de Credo…), rechargée par un repos
      type: 'ressource';
      key: string; // unique dans la classe : « rage »
      label: string; // « Rages »
      // maximum = fixed + valeur (nombre en tête) de la colonne « scale » + modificateur de « ability » (min. 1 si minOne)
      // + perLevel × niveau de classe
      max: { fixed?: number; scale?: string; ability?: Ability; minOne?: boolean; perLevel?: number };
      recharge: 'repos_court' | 'repos_long'; // tout est rendu par ce repos (un Repos long rend tout dans les deux cas)
      shortRegain?: number | 'demi_niveau'; // Repos court : rend ce nombre seulement (Rage : 1 ; Restauration ensorcelée)
      shortFromLevel?: number; // à partir de ce niveau de classe, tout est rendu par un Repos court (Source d'inspiration)
      unit?: string; // « pv », « d8 » : affiché après le nombre
      minLevel?: number; // niveau de classe à partir duquel la ressource existe
    }
  | {
      // Zone de dégâts à jet de sauvegarde, lancée depuis le téléphone (Souffle du drakéide, MdJ 2024 p. 187)
      type: 'zone_sauvegarde';
      save: Ability; // jet de sauvegarde des créatures dans la zone
      dcAbility: Ability; // DD = 8 + modificateur de cette caractéristique + bonus de maîtrise
      damageType: string; // « feu »
      dice: Record<string, string>; // dés selon le niveau de personnage : { "1": "1d10", "5": "2d10" }
      shapes: { shape: AreaShape; m: number }[]; // formes au choix à chaque fois (longueur en m)
      onSuccess: 'moitie' | 'aucun';
    }
  | { type: 'initiative'; bonus: number | 'maitrise' } // ajouté au jet d'Initiative
  | { type: 'pv_max_par_niveau'; n: number; classLevel?: boolean } // maximum de PV + n × niveau de personnage (classLevel : de la classe)
  // Classe d'armure de base sans armure = 10 + modificateurs (Défense sans armure, MdJ 2024 p. 51, 127) ; shield : bouclier permis
  | { type: 'ca_sans_armure'; abilities: Ability[]; shield: boolean }
  // Bonus de Vitesse (Déplacement rapide, MdJ 2024 p. 52) : m mètres, ou la colonne « scale » (« +4,50 m ») ; à une condition
  | { type: 'bonus_vitesse'; m?: number; scale?: string; condition: string }
  // Vitesse d'escalade, de nage ou de vol égale à la Vitesse (Arpenteur, MdJ 2024 p. 158) ; condition éventuelle
  | { type: 'vitesse_speciale'; kind: 'escalade' | 'nage' | 'vol'; condition?: string }
  // Moitié du bonus de maîtrise (arrondie à l'inférieur) aux tests de compétence non maîtrisée (Touche-à-tout, MdJ 2024 p. 60)
  | { type: 'demi_maitrise' }
  // Bonus aux jets de sauvegarde égal au modificateur (minimum min) : Aura de protection (MdJ 2024 p. 149)
  | { type: 'bonus_sauvegardes'; ability: Ability; min: number; condition: string }
  // Immunité contre un état (Charmantes défenses, MdJ 2024 p. 142) ; condition éventuelle
  | { type: 'immunite_etat'; state: string; condition?: string }
  // Effets qui ne s'appliquent que si un choix de la même source a cette réponse (Aspect de faune Chouette, MdJ 2024 p. 56)
  | { type: 'si_choix'; key: string; value: string; effects: TraitEffect[] };

// ------------------------------------------------------------------ Dons (MdJ 2024 chapitre 5, p. 198-213)

/** Catégories de dons (MdJ 2024 p. 199). */
export type FeatCategory = 'origines' | 'general' | 'style_combat' | 'faveur_epique';
export const FEAT_CATEGORY_LABELS: Record<FeatCategory, string> = {
  origines: 'Origines',
  general: 'Général',
  style_combat: 'Style de combat',
  faveur_epique: 'Faveur épique',
};

/** Un don du catalogue. */
export interface FeatInfo {
  id: string; // stable : « feat:doue »
  name: string;
  category: FeatCategory;
  prerequisite: string; // texte du livre (« niveau 4 ou supérieur ») ; '' = aucun
  repeatable: boolean; // « Répétable » : peut être pris plusieurs fois (MdJ 2024 p. 199)
  description: string;
  effects: TraitEffect[];
  source: string;
}

/** Un don du personnage. Un don répétable peut apparaître plusieurs fois (une ligne chacune). */
export interface CharacterFeat {
  id: string; // ligne (les choix du don y sont rattachés : CharacterChoice.sourceKind 'don')
  featId: string;
  name: string;
  category: FeatCategory;
  // D'où vient le don : un trait d'espèce (Polyvalent), l'historique, une classe, ou ajouté par le MJ
  originKind: 'race_trait' | 'historique' | 'classe' | 'manuel';
  originId: string; // id du trait / de l'historique… ; '' pour « manuel »
}

/** Un trait spécial d'espèce (ou d'une seule variante), obtenu à partir d'un niveau de personnage. */
export interface RaceTrait {
  id: string;
  variantId: string | null; // null = toutes les variantes de l'espèce
  name: string;
  description: string;
  minLevel: number; // niveau de PERSONNAGE
  effects: TraitEffect[];
  source: string;
}

/** Une espèce du catalogue, avec ses variantes et ses traits (listes de choix de la fiche et du builder). */
/**
 * Un historique du catalogue (MdJ 2024 p. 177-185). Ce qu'il apporte est déclaré en effets (choix des valeurs de
 * caractéristique, maîtrises de compétence, outil fixe ou au choix, équipement A ou B). Un historique créé à la main
 * (hors livre) n'a ni effet ni don.
 */
export interface BackgroundInfo {
  id: string;
  name: string;
  description: string;
  effects: TraitEffect[];
  featId: string | null; // le don d'origines accordé
  featPreset: Record<string, unknown>; // choix du don imposés par l'historique : { liste: "Clerc" }
  source: string;
}

export interface RaceInfo {
  id: string;
  name: string;
  creatureType: string; // « Humanoïde »
  sizes: CreatureSize[]; // tailles possibles (une seule = pas de choix)
  speedM: number;
  variantLabel: string; // « Héritage fiélon » ; '' = pas de variante
  variants: { id: string; name: string; description: string }[];
  traits: RaceTrait[];
  source: string;
}

/** Réponse du personnage à un choix d'un trait (ou plus tard d'une classe, d'un historique, d'un don). */
export interface CharacterChoice {
  sourceKind: 'race_trait' | 'classe' | 'sous_classe' | 'historique' | 'don';
  sourceId: string;
  key: string;
  value: unknown; // "cha", ["arcana", "history"]…
}

/** Fiche d'un personnage joueur : ce que le joueur écrit (enregistré) + ce que la fiche calcule. */
export interface Character {
  id: string;
  name: string;
  playerName: string;
  raceId: string | null;
  raceName: string;
  raceVariantId: string | null; // variante choisie de l'espèce (héritage, lignée, ancêtre)
  size: CreatureSize | null; // taille choisie (null = celle de l'espèce)
  choices: CharacterChoice[]; // réponses aux choix des traits (character builder)
  feats: CharacterFeat[]; // dons (MdJ 2024 chapitre 5)
  backgroundId: string | null;
  backgroundName: string;
  alignment: string;
  xp: number;
  abilities: Record<Ability, number>;
  saveProfs: Ability[]; // sauvegardes maîtrisées
  skillProfs: Partial<Record<SkillKey, 1 | 2>>; // 1 = maîtrise, 2 = expertise
  bonuses: Record<string, number>; // bonus divers : { "initiative": 1, "save:wis": 1, "skill:stealth": 2 }
  ac: number; // CA de la fiche : calculée si acAuto (armure équipée, MdJ 2024 p. 219), sinon saisie
  speedM: number; // Vitesse : calculée si speedAuto, sinon saisie
  acAuto: boolean;
  speedAuto: boolean;
  hpMax: number; // calculé si hpAuto (MdJ 2024 p. 40, 42, 44), sinon saisi
  hpAuto: boolean;
  hpRolls: Record<string, number>;
  // Équipement de départ ajouté à l'inventaire, par source (« classe:<id> », « historique:<id> ») : option et pièces d'or
  startingGear: Record<string, { option: string; gp: number; sp: number }>; // jets de dé de vie par niveau : { "classId:niveau de classe": 7 } ; absent = valeur fixe
  hpCurrent: number | null; // null = PV au maximum
  hpTemp: number;
  hitDiceUsed: number;
  rageActive: boolean; // Rage du Barbare en cours (MdJ 2024 p. 51) ; ses pions portent l'effet « rage »
  bardicDie: { die: string; from: string } | null; // dé d'Inspiration bardique reçu (MdJ 2024 p. 59)
  wildForms: string[]; // formes de Bête connues du Druide (MdJ 2024 p. 80-81)
  innateSorcery: boolean; // Sorcellerie innée active (MdJ 2024 p. 92) : DD des sorts d'Ensorceleur +1, Avantage aux attaques
  wildShape: { form: string } | null; // Forme sauvage en cours ; ses pions portent l'effet « forme sauvage »
  deathSuccesses: number;
  deathFailures: number;
  inspiration: boolean;
  profWeapons: string;
  profArmor: string;
  profTools: string;
  languages: string;
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number };
  personality: string;
  ideals: string;
  bonds: string;
  flaws: string;
  age: string;
  height: string;
  weight: string;
  eyes: string;
  skin: string;
  hair: string;
  appearance: string;
  backstory: string;
  allies: string;
  extraFeatures: string;
  treasure: string;
  notes: string;
  tokenAssetId: string | null;
  portraitUrl?: string; // image du personnage
  accessCode: string; // code du lien / QR code du téléphone
  classes: CharacterClass[];
  spells: CharacterSpell[];
  spellSlots: CharacterSpellSlot[];
  resources: CharacterResource[]; // ressources des aptitudes de classe (dépensées / maximum)
  items: CharacterItem[];
  attacks: CharacterAttack[];
  features: CharacterFeature[];
  /** Traits d'espèce à lancer depuis le téléphone (calculés d'après l'espèce, la variante et le niveau). */
  raceActions: RaceAction[];
  /** Valeurs calculées (jamais enregistrées). */
  derived: {
    level: number;
    proficiencyBonus: number;
    // Valeurs finales = celles saisies + bonus de l'historique (MdJ 2024 p. 177 : jamais au-dessus de 20)
    abilities: Record<Ability, number>;
    abilityBonus: Partial<Record<Ability, number>>; // bonus de l'historique et des dons pris en compte
    // Maîtrises données par l'espèce, l'historique et les dons (en plus de celles cochées à la main) : d'où elles viennent
    grantedSkills: Partial<Record<SkillKey, string>>;
    grantedExpertise: Partial<Record<SkillKey, string>>; // Expertise donnée par une aptitude (source)
    grantedTools: { name: string; from: string }[];
    grantedWeapons: { name: string; from: string }[]; // maîtrises d'arme de la classe
    grantedArmor: { name: string; from: string }[]; // formation aux armures de la classe
    grantedSaves: Partial<Record<Ability, string>>; // jets de sauvegarde de la première classe
    mods: Record<Ability, number>;
    saves: Record<Ability, number>;
    skills: Record<SkillKey, number>;
    passivePerception: number;
    initiative: number;
    hitDice: string; // « 1d8 »
    spellAbility: Ability | null;
    spellSaveDc: number | null;
    spellAttack: number | null;
    // Ce que les aptitudes, traits et dons apportent en plus (affiché à côté des valeurs saisies)
    unarmoredAc: { ac: number; formula: string; shield: boolean; from: string }[]; // CA sans armure possibles
    speedBonuses: { m: number; condition: string; from: string }[];
    speeds: { kind: 'escalade' | 'nage' | 'vol'; condition: string; from: string }[];
    darkvisionM: number | null;
    darkvisionFrom: string[];
    resistances: { damage: string; condition: string; from: string }[];
    immunities: { state: string; condition: string; from: string }[];
    saveAdvantages: { against: string; from: string }[];
    hpBonus: { n: number; from: string }[]; // PV max en plus (déjà comptés ou non : le MJ compare avec le PV max saisi)
    hp: { max: number; lines: HpLine[]; bonus: number } | null; // PV max d'après les classes (null : pas de classe)
    halfProficiencyFrom: string | null; // Touche-à-tout : déjà ajouté aux compétences non maîtrisées
    saveBonus: { bonus: number; condition: string; from: string } | null; // Aura de protection : déjà ajoutée aux sauvegardes
    armor: ArmorState; // CA d'après l'armure et le bouclier équipés (MdJ 2024 p. 219)
    // Ensorceleur (MdJ 2024 p. 92-94) : null = pas Ensorceleur
    sorcery: {
      level: number;
      pointsKey: string; // ressource des points de Sorcellerie (« classId/sorcellerie »)
      innateKey: string;
      restoreKey: string; // Restauration ensorcelée (niveau 5)
      metamagic: { name: string; cost: number; page: number; text: string }[]; // options connues
    } | null;
    // Forme sauvage (MdJ 2024 p. 80-81, 86) : null = pas Druide de niveau 2 ou plus
    wildShape: {
      level: number;
      known: number; // formes connues maximum
      crMax: number;
      fly: boolean;
      moon: boolean; // Cercle de la Lune (p. 86)
      tempHp: number; // PV temporaires reçus en prenant une forme
      hours: number; // durée : moitié du niveau de Druide
      attacks: BeastAttack[]; // attaques de la forme en cours
    } | null;
    autoSpeed: { m: number | null; formula: string; notApplied: string[] }; // Vitesse calculée (null : pas d'espèce)
  };
}

/** Ce que l'armure et le bouclier équipés donnent (MdJ 2024 p. 12, 219). */
export interface ArmorState {
  ac: number; // CA calculée
  formula: string; // « Cotte de mailles 16 + Bouclier 2 + Défense 1 »
  worn: string | null; // armure portée
  shield: string | null; // bouclier porté
  untrained: string | null; // armure portée sans formation : Désavantage For/Dex, pas de sorts
  stealthDisadvantage: string | null; // armure qui impose le Désavantage en Discrétion
  strPenalty: string | null; // Force insuffisante : Vitesse −3 m
  warnings: string[];
}

/** Un trait d'espèce à zone, prêt à lancer (ex. Souffle : « 1d10 feu », DD 12, Cône 4,50 m ou Ligne 9 m). */
export interface RaceAction {
  traitId: string;
  name: string;
  damage: string; // dés du niveau actuel + type : « 2d10 feu »
  save: Ability;
  dc: number;
  onSuccess: 'moitie' | 'aucun';
  shapes: { shape: AreaShape; m: number }[];
}

/** Le personnage tel qu'on le saisit (sans les valeurs calculées ni les noms joints). */
export interface CharacterData {
  key?: string;
  name: string;
  playerName: string;
  race: { name: string; size: CreatureSize; speedM: number } | null;
  background: { name: string } | null;
  alignment: string;
  xp: number;
  abilities: Record<Ability, number>;
  saveProfs: Ability[];
  skillProfs: Partial<Record<SkillKey, 1 | 2>>;
  ac: number;
  speedM: number;
  hpMax: number;
  profWeapons: string;
  profArmor: string;
  profTools: string;
  languages: string;
  coins: { cp: number; sp: number; ep: number; gp: number; pp: number };
  personality: string;
  ideals: string;
  bonds: string;
  flaws: string;
  age: string;
  height: string;
  weight: string;
  eyes: string;
  skin: string;
  hair: string;
  appearance: string;
  backstory: string;
  notes: string;
  classes: { name: string; subclass: string; level: number; hitDie: string; spellAbility: Ability | null; saveProfs: Ability[] }[];
  spells: { name: string; level: number }[];
  spellSlots: { level: number; kind: 'normal' | 'pacte'; max: number }[];
  items: { name: string; quantity: number; category?: string; properties?: string }[];
  attacks: { name: string; attackBonus: string; damage: string; notes: string; item?: string }[];
  features: { name: string; sourceType: FeatureSource; source: string; level?: number }[];
}

export type AssetKind = 'map' | 'token' | 'handout';

export interface Asset {
  id: string;
  file: string; // nom du fichier dans uploads/
  url: string;
  name: string;
  kind: AssetKind;
  tags: string[];
  width: number;
  height: number;
}
