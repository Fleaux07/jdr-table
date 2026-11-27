import type { Action, Scene, Token } from '../src/shared/types.js';
import type { Db } from './db.js';

/** Applique une action du MJ à la scène et renvoie la nouvelle scène. */
export function reduce(scene: Scene, action: Action): Scene {
  switch (action.type) {
    case 'map/set':
      return { ...scene, map: action.map };
    case 'grid/update':
      return { ...scene, grid: { ...scene.grid, ...action.patch } };
    case 'token/add':
      return { ...scene, tokens: [...scene.tokens, action.token] };
    case 'token/update':
      return {
        ...scene,
        tokens: scene.tokens.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)),
      };
    case 'token/remove':
      return { ...scene, tokens: scene.tokens.filter((t) => t.id !== action.id) };
    case 'view/update':
      return { ...scene, view: { ...scene.view, ...action.patch } };
    default:
      return scene;
  }
}

/** Ce qu'un pion montre aux joueurs : pas de PV, d'états, de lien vers le statblock… */
function publicToken(t: Token): Token {
  return {
    id: t.id,
    name: t.name,
    color: t.color,
    size: t.size,
    col: t.col,
    row: t.row,
    imageUrl: t.imageUrl,
    hidden: false,
  };
}

/**
 * Ce que les joueurs ont le droit de recevoir.
 * Les éléments cachés et les infos MJ sont RETIRÉS des données : ils n'arrivent jamais à la télé.
 */
export function toPlayerView(scene: Scene): Scene {
  return { ...scene, tokens: scene.tokens.filter((t) => !t.hidden).map(publicToken) };
}

/** Garde la scène active en mémoire et l'enregistre dans la base. */
export class SceneStore {
  scene: Scene;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(private db: Db) {
    this.scene = db.getActiveScene();
  }

  apply(action: Action): Scene {
    this.scene = reduce(this.scene, action);
    this.scheduleSave();
    return this.scene;
  }

  // On regroupe les écritures (un déplacement de cadre envoie ~20 actions/s).
  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 300);
  }

  saveNow() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    this.db.saveScene(this.scene);
  }
}
