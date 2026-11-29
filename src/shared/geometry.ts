import type { Scene, Token } from './types';

/** Le point (x, y) est-il dans le polygone [x1, y1, x2, y2, …] ? (méthode du lancer de rayon) */
export function pointInPolygon(x: number, y: number, pts: number[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 2; i < pts.length; j = i, i += 2) {
    const xi = pts[i], yi = pts[i + 1], xj = pts[j], yj = pts[j + 1];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** Centre d'un pion, en pixels de la carte. */
export function tokenCenter(scene: Scene, t: Token): { x: number; y: number } {
  const { size, offsetX, offsetY } = scene.grid;
  return { x: offsetX + (t.col + t.size / 2) * size, y: offsetY + (t.row + t.size / 2) * size };
}

/** Le pion est-il visible à travers le brouillard (son centre dans une zone révélée) ? */
export function visibleThroughFog(scene: Scene, t: Token): boolean {
  if (!scene.fog.enabled) return true;
  const c = tokenCenter(scene, t);
  return scene.fog.zones.some((z) => z.revealed && pointInPolygon(c.x, c.y, z.points));
}

/** Rectangle (x, y, largeur, hauteur) → 4 coins. */
export function rectToPoints(x: number, y: number, w: number, h: number): number[] {
  const x2 = x + w, y2 = y + h;
  return [Math.min(x, x2), Math.min(y, y2), Math.max(x, x2), Math.min(y, y2), Math.max(x, x2), Math.max(y, y2), Math.min(x, x2), Math.max(y, y2)];
}

/** Centre approximatif d'une zone (pour placer son nom). */
export function polygonCenter(pts: number[]): { x: number; y: number } {
  let x = 0, y = 0;
  for (let i = 0; i < pts.length; i += 2) {
    x += pts[i];
    y += pts[i + 1];
  }
  const n = pts.length / 2 || 1;
  return { x: x / n, y: y / n };
}
