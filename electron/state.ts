import fs from 'node:fs';
import path from 'node:path';
import { DEFAULT_SCENE, type Action, type Scene } from '../src/shared/types.js';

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

/**
 * Ce que les joueurs ont le droit de recevoir.
 * Les éléments cachés sont RETIRÉS des données : ils n'arrivent jamais à la télé.
 */
export function toPlayerView(scene: Scene): Scene {
  return { ...scene, tokens: scene.tokens.filter((t) => !t.hidden) };
}

/** Garde la scène en mémoire et la sauvegarde sur disque (JSON). */
export class SceneStore {
  scene: Scene;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(private file: string) {
    this.scene = this.load();
  }

  private load(): Scene {
    try {
      const saved = JSON.parse(fs.readFileSync(this.file, 'utf8')) as Partial<Scene>;
      return {
        ...DEFAULT_SCENE,
        ...saved,
        grid: { ...DEFAULT_SCENE.grid, ...saved.grid },
        view: { ...DEFAULT_SCENE.view, ...saved.view },
      };
    } catch {
      return DEFAULT_SCENE;
    }
  }

  apply(action: Action): Scene {
    this.scene = reduce(this.scene, action);
    this.scheduleSave();
    return this.scene;
  }

  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 500);
  }

  saveNow() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    fs.writeFileSync(this.file, JSON.stringify(this.scene, null, 2));
  }
}
