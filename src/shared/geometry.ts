import type { Cell, Grid, Ruler, Scene, Token } from './types';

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
  const c = tokenCenter(scene, t);
  return pointVisibleThroughFog(scene, c.x, c.y);
}

/** Le point (pixels de la carte) est-il visible à travers le brouillard (dans une zone révélée) ? */
export function pointVisibleThroughFog(scene: Scene, x: number, y: number): boolean {
  if (!scene.fog.enabled) return true;
  return scene.fog.zones.some((z) => z.revealed && pointInPolygon(x, y, z.points));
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

// ------------------------------------------------------------------ règle (mesure des distances)

/** Case contenant un point (pixels de la carte). */
export function cellAt(grid: Grid, x: number, y: number): Cell {
  return [Math.floor((x - grid.offsetX) / grid.size), Math.floor((y - grid.offsetY) / grid.size)];
}

/** Centre d'une case, en pixels de la carte. */
export function cellCenter(grid: Grid, [col, row]: Cell): { x: number; y: number } {
  return { x: grid.offsetX + (col + 0.5) * grid.size, y: grid.offsetY + (row + 0.5) * grid.size };
}

/** Cases traversées entre deux cases, diagonales comprises (tracé de Bresenham). */
export function cellsBetween([c0, r0]: Cell, [c1, r1]: Cell): Cell[] {
  const cells: Cell[] = [];
  const dc = Math.abs(c1 - c0), dr = Math.abs(r1 - r0);
  const sc = c0 < c1 ? 1 : -1, sr = r0 < r1 ? 1 : -1;
  let err = dc - dr, c = c0, r = r0;
  for (;;) {
    cells.push([c, r]);
    if (c === c1 && r === r1) break;
    const e2 = 2 * err;
    if (e2 > -dr) { err -= dr; c += sc; }
    if (e2 < dc) { err += dc; r += sr; }
  }
  return cells;
}

export interface Measure {
  segments: { from: Cell; to: Cell; cells: number }[];
  totalCells: number;
  highlighted: Cell[]; // cases à surligner
}

/**
 * Mesure un trajet en cases, comme en D&D 5e :
 * - « equal » : une diagonale compte 1 case (règle de base) ;
 * - « alternate » : les diagonales comptent 1, 2, 1, 2… sur tout le trajet (règle optionnelle).
 */
export function measure(grid: Grid, ruler: Ruler): Measure {
  const segments: Measure['segments'] = [];
  const seen = new Set<string>();
  const highlighted: Cell[] = [];
  let totalCells = 0;
  let diagonalsSoFar = 0;
  for (let i = 1; i < ruler.points.length; i++) {
    const from = ruler.points[i - 1], to = ruler.points[i];
    const dc = Math.abs(to[0] - from[0]), dr = Math.abs(to[1] - from[1]);
    const diag = Math.min(dc, dr), straight = Math.max(dc, dr) - diag;
    let cells = straight + diag;
    if (grid.diagonals === 'alternate') {
      cells += Math.floor((diagonalsSoFar % 2 + diag) / 2); // une diagonale sur deux coûte 1 case de plus
      diagonalsSoFar += diag;
    }
    segments.push({ from, to, cells });
    totalCells += cells;
    for (const c of cellsBetween(from, to)) {
      const k = c.join(',');
      if (!seen.has(k)) { seen.add(k); highlighted.push(c); }
    }
  }
  return { segments, totalCells, highlighted };
}

/** « 3 cases · 4,5 m » */
/**
 * Distance entre deux pions, en cases, de bord à bord (deux pions côte à côte = 1 case = 1,50 m).
 * Diagonales comme la règle : 1 case (5e) ou 1, 2, 1… (variante).
 */
export function tokenDistanceCells(grid: Grid, a: Token, b: Token): number {
  const gap = (a0: number, as: number, b0: number, bs: number) => Math.max(0, b0 - (a0 + as - 1), a0 - (b0 + bs - 1));
  const dx = gap(a.col, a.size, b.col, b.size);
  const dy = gap(a.row, a.size, b.row, b.size);
  return grid.diagonals === 'alternate' ? Math.max(dx, dy) + Math.floor(Math.min(dx, dy) / 2) : Math.max(dx, dy);
}

export function formatDistance(grid: Grid, cells: number): string {
  const d = Math.round(cells * grid.cellDistance * 100) / 100;
  const dist = d.toLocaleString('fr-FR', { maximumFractionDigits: 2 });
  return `${cells} case${cells > 1 ? 's' : ''} · ${dist} ${grid.unit}`;
}

/**
 * Cases couvertes par un Cube (ou un carré au sol) d'arête `edgeCells` autour d'un pion, alignées sur la grille.
 * MdJ 2024 p. 364 : le point d'origine d'un Cube est sur une de ses faces et n'est pas dans la zone.
 * Interprétation (pas dans le livre) : l'appli centre le carré sur la créature visée et l'aligne sur les cases ;
 * quand le nombre de cases est pair, le carré déborde d'une case de plus vers la droite et le bas.
 */
export function cubeArea(t: Pick<Token, 'col' | 'row' | 'size'>, edgeCells: number): { col: number; row: number; size: number } {
  const n = Math.max(1, Math.round(edgeCells));
  const snap = (v: number) => Math.floor(v + 0.5);
  return { col: snap(t.col + t.size / 2 - n / 2), row: snap(t.row + t.size / 2 - n / 2), size: n };
}
