// Types partagés entre le serveur (Electron) et les écrans (MJ / joueurs).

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
  hpCurrent?: number | null;
  hpMax?: number | null; // PV max : ceux de la fiche liée, ou propres au pion (ex. un PJ)
  hpTemp?: number; // PV temporaires (absorbent les dégâts en premier)
  conditions?: string[]; // ex. ["à terre", "empoisonné"]
  initiative?: number | null;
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
  | { type: 'fog/reveal-all'; revealed: boolean };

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
  | { type: 'screen'; screen: ScreenSize }
  | { type: 'action'; action: Action }
  | { type: 'save' } // « Enregistrer maintenant »
  | { type: 'ruler'; ruler: Ruler | null; shared: boolean } // règle du MJ (shared = montrée à la télé)
  | { type: 'fx'; fx: FxEvent; shared: boolean }; // effet lancé par le MJ (shared = montré à la télé)

export type ServerMessage =
  | { type: 'state'; scene: Scene }
  | { type: 'info'; info: GmInfo }
  | { type: 'saved'; at: string } // la carte active vient d'être écrite dans la base
  | { type: 'templates'; templates: TokenTemplate[] } // bibliothèque « Mes pions » (MJ seulement)
  | { type: 'ruler'; ruler: Ruler | null } // règle affichée en direct (non enregistrée)
  | { type: 'version'; build: string | null } // version du code servi (null en développement)
  | { type: 'fx'; fx: FxEvent } // effet à afficher (et son à jouer sur la télé)
  | { type: 'error'; message: string };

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
  higherLevels: string; // « Aux niveaux supérieurs. … »
  source: string;
  // Au lancement (bouton « ✨ Lancer ») :
  fx: FxKind | ''; // effet visuel ('' = aucun)
  fxColor: string; // couleur de l'effet
  soundId: string | null; // son joué sur la télé
  soundUrl?: string | null;
  soundName?: string;
}

/** Le contenu d'un sort tel qu'on le saisit (sans l'effet ni le son, réglés dans l'appli). */
export type SpellData = Omit<Spell, 'id' | 'fx' | 'fxColor' | 'soundId' | 'soundUrl' | 'soundName'>;

/** Effets visuels disponibles. */
export type FxKind = 'halo';
export const FX_LABELS: Record<FxKind, string> = { halo: 'Halo (soin, bénédiction…)' };

/** Un son enregistré dans la base. */
export interface Sound {
  id: string;
  name: string;
  url: string;
}

/** Un effet en cours d'affichage (diffusé en direct, jamais enregistré). */
export interface FxEvent {
  id: string;
  kind: FxKind | ''; // '' = son seul, sans effet visuel
  color: string;
  tokenId: string; // pion ciblé
  label?: string; // ex. « Soins »
  soundUrl?: string | null; // joué par la télé
}

/** Modificateur de caractéristique : 14 → +2, 8 → -1. */
export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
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
