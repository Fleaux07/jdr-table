import type { AreaShape, Cell, Grid, Ruler, Scene, Token } from './types';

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

/** Ce qu'il faut dessiner (et tester) pour une zone d'effet, en pixels de la carte. */
export type ZoneGeometry =
  | { kind: 'circle'; x: number; y: number; r: number } // Sphère
  | { kind: 'rect'; x: number; y: number; w: number; h: number } // Cube
  | { kind: 'around'; x: number; y: number; w: number; h: number; r: number } // Émanation : le pion + r tout autour
  | { kind: 'poly'; points: number[] }; // Cône

type Box = Pick<Token, 'col' | 'row' | 'size'>;

/**
 * Zone d'un sort, calculée depuis le lanceur et la créature visée.
 * - 'sphere' / 'cube' : centrées sur la créature visée (voir cubeArea).
 * - 'emanation' : autour du lanceur, sur `sizeCells` (MdJ 2024 p. 365 : la zone s'étend depuis la créature).
 * - 'cone' : depuis le lanceur, vers la créature visée ; longueur `sizeCells`, largeur en un point = distance
 *   à l'origine (MdJ 2024 p. 364).
 * - 'cube_lanceur' : Cube d'arête `sizeCells` collé au pion du lanceur, du côté de la créature visée
 *   (MdJ 2024 p. 364 : l'origine est sur une face du Cube).
 * - 'ligne' : depuis le lanceur, vers la créature visée ; longueur `sizeCells`, largeur 1 case (1,50 m : celle du
 *   Souffle, MdJ 2024 p. 187) ; l'origine n'est pas dans la zone (MdJ 2024 p. 369).
 * Interprétation (pas dans le livre) : l'origine d'un Cône ou d'une Ligne est le bord du pion du lanceur, face à la cible ;
 * le Cube depuis le lanceur est calé sur la grille, dans l'une des 8 directions la plus proche de la cible.
 */
export function zoneGeometry(grid: Grid, shape: AreaShape, sizeCells: number, caster: Box, target: Box): ZoneGeometry {
  const g = grid.size;
  const px = (b: Box) => ({ x: grid.offsetX + b.col * g, y: grid.offsetY + b.row * g, w: b.size * g });
  const c = px(caster);
  const t = px(target);
  const cc = { x: c.x + c.w / 2, y: c.y + c.w / 2 };
  const tc = { x: t.x + t.w / 2, y: t.y + t.w / 2 };
  if (shape === 'sphere') return { kind: 'circle', x: tc.x, y: tc.y, r: sizeCells * g };
  if (shape === 'cube') {
    const q = cubeArea(target, sizeCells);
    return { kind: 'rect', x: grid.offsetX + q.col * g, y: grid.offsetY + q.row * g, w: q.size * g, h: q.size * g };
  }
  if (shape === 'emanation') return { kind: 'around', x: c.x, y: c.y, w: c.w, h: c.w, r: sizeCells * g };
  let dx = tc.x - cc.x, dy = tc.y - cc.y;
  const len = Math.hypot(dx, dy) || 1;
  dx /= len; dy /= len;
  if (shape === 'cone' || shape === 'ligne') {
    // Origine : bord du carré du pion, dans la direction visée.
    const k = c.w / 2 / Math.max(Math.abs(dx), Math.abs(dy));
    const o = { x: cc.x + dx * k, y: cc.y + dy * k };
    const L = sizeCells * g;
    if (shape === 'ligne') {
      const h = g / 2; // demi-largeur : 1 case de large
      const e = { x: o.x + dx * L, y: o.y + dy * L };
      return { kind: 'poly', points: [o.x - dy * h, o.y + dx * h, e.x - dy * h, e.y + dx * h, e.x + dy * h, e.y - dx * h, o.x + dy * h, o.y - dx * h] };
    }
    const e = { x: o.x + dx * L, y: o.y + dy * L };
    return { kind: 'poly', points: [o.x, o.y, e.x - (dy * L) / 2, e.y + (dx * L) / 2, e.x + (dy * L) / 2, e.y - (dx * L) / 2] };
  }
  // cube_lanceur : 8 directions (tan 22,5° ≈ 0,414)
  const sx = Math.abs(dx) < 0.414 ? 0 : Math.sign(dx);
  const sy = Math.abs(dy) < 0.414 ? 0 : Math.sign(dy);
  const n = Math.max(1, Math.round(sizeCells));
  const mid = (v: number) => Math.floor(v + caster.size / 2 - n / 2 + 0.5);
  const col = sx > 0 ? caster.col + caster.size : sx < 0 ? caster.col - n : mid(caster.col);
  const row = sy > 0 ? caster.row + caster.size : sy < 0 ? caster.row - n : mid(caster.row);
  return { kind: 'rect', x: grid.offsetX + col * g, y: grid.offsetY + row * g, w: n * g, h: n * g };
}

/**
 * Le pion est-il dans la zone ? Interprétation (pas dans le livre) : oui si une partie de sa case y est
 * (pour un Cône : son centre ou l'un de ses coins, un peu rentrés).
 */
export function tokenInZone(grid: Grid, z: ZoneGeometry, t: Box): boolean {
  const g = grid.size;
  const x0 = grid.offsetX + t.col * g, y0 = grid.offsetY + t.row * g;
  const x1 = x0 + t.size * g, y1 = y0 + t.size * g;
  const eps = 0.01;
  if (z.kind === 'rect') return x0 < z.x + z.w - eps && x1 > z.x + eps && y0 < z.y + z.h - eps && y1 > z.y + eps;
  if (z.kind === 'circle') {
    const nx = Math.max(x0, Math.min(z.x, x1)), ny = Math.max(y0, Math.min(z.y, y1));
    return Math.hypot(nx - z.x, ny - z.y) <= z.r + eps;
  }
  if (z.kind === 'around') {
    // Écart entre la case du pion et celle du lanceur (0 si elles se touchent, même par un coin) : la case doit
    // entrer dans la zone, pas seulement en toucher le bord.
    const gx = Math.max(0, z.x - x1, x0 - (z.x + z.w)), gy = Math.max(0, z.y - y1, y0 - (z.y + z.h));
    return Math.hypot(gx, gy) < z.r - eps;
  }
  const m = 0.1 * g;
  const pts = [[(x0 + x1) / 2, (y0 + y1) / 2], [x0 + m, y0 + m], [x1 - m, y0 + m], [x0 + m, y1 - m], [x1 - m, y1 - m]];
  if (pts.some(([x, y]) => pointInPolygon(x, y, z.points))) return true;
  // Zone étroite (Ligne de 1 case, en diagonale) : elle peut traverser la case sans en couvrir le centre ni un coin.
  // On regarde donc aussi si un bord de la zone passe dans la case (un peu rentrée).
  const inBox = (x: number, y: number) => x > x0 + m && x < x1 - m && y > y0 + m && y < y1 - m;
  const p = z.points;
  for (let i = 0; i < p.length; i += 2) {
    const ax = p[i], ay = p[i + 1], bx = p[(i + 2) % p.length], by = p[(i + 3) % p.length];
    for (let k = 0; k <= 32; k++) if (inBox(ax + ((bx - ax) * k) / 32, ay + ((by - ay) * k) / 32)) return true;
  }
  return false;
}
