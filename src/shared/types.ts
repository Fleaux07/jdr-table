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
}

/** Cadrage de l'écran joueurs : point central (pixels de la carte) + zoom. */
export interface PlayerView {
  cx: number;
  cy: number;
  zoom: number;
}

export interface Scene {
  map: MapInfo | null;
  grid: Grid;
  tokens: Token[];
  view: PlayerView;
}

export type Action =
  | { type: 'map/set'; map: MapInfo | null }
  | { type: 'grid/update'; patch: Partial<Grid> }
  | { type: 'token/add'; token: Token }
  | { type: 'token/update'; id: string; patch: Partial<Omit<Token, 'id'>> }
  | { type: 'token/remove'; id: string }
  | { type: 'view/update'; patch: Partial<PlayerView> };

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
  | { type: 'action'; action: Action };

export type ServerMessage =
  | { type: 'state'; scene: Scene }
  | { type: 'info'; info: GmInfo }
  | { type: 'error'; message: string };

export const DEFAULT_SCENE: Scene = {
  map: null,
  grid: { visible: true, size: 70, offsetX: 0, offsetY: 0, color: '#000000', opacity: 0.35 },
  tokens: [],
  view: { cx: 1050, cy: 700, zoom: 1 },
};

/** Taille de la zone de jeu (carte, ou zone par défaut si pas de carte). */
export function sceneSize(scene: Scene): { width: number; height: number } {
  if (scene.map) return { width: scene.map.width, height: scene.map.height };
  return { width: scene.grid.size * 30, height: scene.grid.size * 20 };
}
