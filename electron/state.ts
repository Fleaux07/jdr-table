import { visibleThroughFog } from '../src/shared/geometry.js';
import type { Action, Fog, Scene, Token } from '../src/shared/types.js';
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
    case 'scene/rename':
      return { ...scene, name: action.name.slice(0, 120) };
    case 'fog/update':
      return withFog(scene, { ...scene.fog, ...action.patch });
    case 'fog/zone-add':
      return withFog(scene, { ...scene.fog, zones: [...scene.fog.zones, action.zone] });
    case 'fog/zone-update':
      return withFog(scene, {
        ...scene.fog,
        zones: scene.fog.zones.map((z) => (z.id === action.id ? { ...z, ...action.patch } : z)),
      });
    case 'fog/zone-remove':
      return withFog(scene, { ...scene.fog, zones: scene.fog.zones.filter((z) => z.id !== action.id) });
    case 'fog/reveal-all':
      return withFog(scene, { ...scene.fog, zones: scene.fog.zones.map((z) => ({ ...z, revealed: action.revealed })) });
    default:
      return scene;
  }
}

const withFog = (scene: Scene, fog: Fog): Scene => ({ ...scene, fog });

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
  // Le nom de la carte peut trahir la suite (« Repaire du dragon ») : la télé ne le reçoit pas.
  // Brouillard : la télé ne reçoit que les zones RÉVÉLÉES (sans leur nom), et seulement les pions
  // dont le centre est dans une zone révélée. Un pion dans le noir n'est donc jamais envoyé.
  const fog: Fog = {
    enabled: scene.fog.enabled,
    gmOpacity: 1,
    zones: scene.fog.enabled
      ? scene.fog.zones.filter((z) => z.revealed).map((z) => ({ ...z, name: '' }))
      : [],
  };
  return {
    ...scene,
    name: '',
    fog,
    tokens: scene.tokens.filter((t) => !t.hidden && visibleThroughFog(scene, t)).map(publicToken),
  };
}

/** Garde la carte active en mémoire et l'enregistre dans la base. */
export class SceneStore {
  scene: Scene;
  /** Appelé après chaque écriture dans la base (pour afficher « Enregistré » côté MJ). */
  onSaved: (() => void) | null = null;
  private dirty = false;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(private db: Db) {
    this.scene = db.getActiveScene();
  }

  apply(action: Action): Scene {
    this.scene = reduce(this.scene, action);
    this.dirty = true;
    this.scheduleSave();
    return this.scene;
  }

  // On regroupe les écritures (un déplacement de cadre envoie ~20 actions/s).
  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 300);
  }

  /** Écrit la carte active dans la base (si elle a changé, ou si force). */
  saveNow(force = false) {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (!this.dirty && !force) return;
    this.db.saveScene(this.scene);
    this.dirty = false;
    this.onSaved?.();
  }

  /** Charge une autre carte enregistrée. La carte en cours est d'abord enregistrée. */
  switchTo(id: string): boolean {
    const next = this.db.loadScene(id);
    if (!next) return false;
    this.saveNow();
    this.scene = next;
    this.db.setActiveScene(id);
    return true;
  }

  /** Crée une nouvelle carte vide et l'affiche. */
  createNew(name?: string): Scene {
    this.saveNow();
    this.scene = this.db.createScene(name);
    this.db.setActiveScene(this.scene.id);
    return this.scene;
  }

  /** Supprime une carte. Si c'est celle affichée, on passe à la plus récente (ou une nouvelle). */
  delete(id: string) {
    const wasActive = id === this.scene.id;
    if (wasActive) {
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.dirty = false;
    }
    this.db.deleteScene(id);
    if (wasActive) this.scene = this.db.getActiveScene();
  }
}
