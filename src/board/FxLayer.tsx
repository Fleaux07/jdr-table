import { useEffect, useState } from 'react';
import { Arc, Circle, Group, Image as KImage, Layer, Line, Text } from 'react-konva';
import { EXPLOSION_FIREBALL_RATIO, EXPLOSION_SPRITE, type FxEvent, type Grid, type Token } from '../shared/types';

/** Durée d'un effet à l'écran (ms). */
export const FX_DURATION = 2400;

export type ActiveFx = FxEvent & { startedAt: number };

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

/** Pseudo-hasard stable (les étincelles ne « sautent » pas d'une image à l'autre). */
function seeded(seed: string, i: number) {
  let h = 2166136261;
  for (const ch of seed + i) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
}

/** Halo : lueur qui pulse, 3 anneaux qui s'étendent, étincelles qui montent. */
function Halo({ fx, token, grid, now, scale, showLabel }: { fx: ActiveFx; token: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const size = grid.size * token.size;
  const cx = grid.offsetX + token.col * grid.size + size / 2;
  const cy = grid.offsetY + token.row * grid.size + size / 2;
  const r = size / 2;
  const fade = Math.sin(Math.PI * p); // monte puis redescend
  const sparks = 16;

  return (
    <Group x={cx} y={cy} listening={false}>
      {/* Lueur */}
      <Circle
        radius={r * 1.6}
        opacity={0.85 * fade}
        fillRadialGradientStartPoint={{ x: 0, y: 0 }}
        fillRadialGradientEndPoint={{ x: 0, y: 0 }}
        fillRadialGradientStartRadius={0}
        fillRadialGradientEndRadius={r * 1.6}
        fillRadialGradientColorStops={[0, fx.color, 0.45, fx.color + '99', 1, fx.color + '00']}
        globalCompositeOperation="lighter"
      />
      {/* Anneaux */}
      {[0, 1, 2].map((i) => {
        const rp = clamp((p - i * 0.16) / 0.55);
        if (rp <= 0 || rp >= 1) return null;
        return (
          <Circle
            key={i}
            radius={r * (0.7 + 1.3 * easeOut(rp))}
            stroke={fx.color}
            strokeWidth={Math.max(1, (6 / scale) * (1 - rp))}
            opacity={1 - rp}
            shadowColor={fx.color}
            shadowBlur={12 / scale}
          />
        );
      })}
      {/* Étincelles */}
      {Array.from({ length: sparks }, (_, i) => {
        const a = seeded(fx.id, i) * Math.PI * 2;
        const d = r * (0.3 + 0.9 * seeded(fx.id, i + 50));
        const delay = seeded(fx.id, i + 100) * 0.35;
        const sp = clamp((p - delay) / 0.6);
        if (sp <= 0 || sp >= 1) return null;
        return (
          <Circle
            key={`s${i}`}
            x={Math.cos(a) * d}
            y={Math.sin(a) * d * 0.6 - r * 1.4 * easeOut(sp)}
            radius={Math.max(1.5 / scale, r * 0.07 * (1 - sp * 0.5))}
            fill="#ffffff"
            opacity={Math.sin(Math.PI * sp)}
            shadowColor={fx.color}
            shadowBlur={10 / scale}
          />
        );
      })}
      {/* Nom du sort (écran MJ) */}
      {showLabel && fx.label && (
        <Text
          text={`✨ ${fx.label}`}
          y={-r * 1.9 - 18 / scale}
          x={-200 / scale}
          width={400 / scale}
          align="center"
          fontSize={16 / scale}
          fontStyle="bold"
          fill="#fff"
          stroke="#000"
          strokeWidth={3 / scale}
          fillAfterStrokeEnabled
          opacity={fade}
        />
      )}
    </Group>
  );
}

/** Centre d'un pion, en pixels de la carte. */
function center(token: Token, grid: Grid) {
  const size = grid.size * token.size;
  return { x: grid.offsetX + token.col * grid.size + size / 2, y: grid.offsetY + token.row * grid.size + size / 2, r: size / 2 };
}

/** Ligne brisée qui crépite entre deux points (le tracé change toutes les 50 ms). */
function zigzag(x1: number, y1: number, x2: number, y2: number, amp: number, seed: string): number[] {
  const len = Math.hypot(x2 - x1, y2 - y1) || 1;
  const nx = -(y2 - y1) / len, ny = (x2 - x1) / len; // perpendiculaire
  const steps = Math.max(4, Math.round(len / 18));
  const pts: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const j = i === 0 || i === steps ? 0 : (seeded(seed, i) - 0.5) * 2 * amp;
    pts.push(x1 + (x2 - x1) * t + nx * j, y1 + (y2 - y1) * t + ny * j);
  }
  return pts;
}

/**
 * Rayon du lanceur vers la cible.
 * Touché : le rayon frappe la cible (éclair + onde de choc). Raté : il passe à côté et s'éteint en grésillant.
 */
function Rayon({ fx, from, to, grid, now, scale, showLabel }: { fx: ActiveFx; from: Token; to: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const a = center(from, grid);
  const b = center(to, grid);
  const hit = fx.outcome !== 'miss';
  // Raté : le rayon file à côté de la cible et continue un peu plus loin.
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const end = hit
    ? { x: b.x, y: b.y }
    : { x: a.x + dx * 1.35 + (-dy / len) * b.r * 1.7, y: a.y + dy * 1.35 + (dx / len) * b.r * 1.7 };
  const grow = easeOut(clamp(p / 0.18)); // le rayon part
  const tip = { x: a.x + (end.x - a.x) * grow, y: a.y + (end.y - a.y) * grow };
  const beamAlpha = p < 0.18 ? 1 : 1 - clamp((p - 0.45) / 0.3);
  const tick = String(Math.floor(now / 50));
  const amp = Math.max(4 / scale, grid.size * 0.18);
  const impact = clamp((p - 0.16) / 0.5); // après l'arrivée du rayon

  return (
    <Group listening={false}>
      {beamAlpha > 0 && (
        <>
          {/* Lueur large + cœur blanc, tracés qui crépitent */}
          <Line
            points={zigzag(a.x, a.y, tip.x, tip.y, amp, fx.id + tick)}
            stroke={fx.color}
            strokeWidth={Math.max(3 / scale, grid.size * 0.16)}
            lineCap="round"
            lineJoin="round"
            opacity={0.75 * beamAlpha}
            shadowColor={fx.color}
            shadowBlur={18 / scale}
            globalCompositeOperation="lighter"
          />
          <Line
            points={zigzag(a.x, a.y, tip.x, tip.y, amp * 0.6, fx.id + tick + 'c')}
            stroke="#ffffff"
            strokeWidth={Math.max(1.5 / scale, grid.size * 0.05)}
            lineCap="round"
            lineJoin="round"
            opacity={beamAlpha}
          />
          {/* Lueur au départ (main du lanceur) */}
          <Circle x={a.x} y={a.y} radius={a.r * 0.9} opacity={0.6 * beamAlpha} fill={fx.color} globalCompositeOperation="lighter" />
        </>
      )}
      {hit && impact > 0 && impact < 1 && (
        <Group x={b.x} y={b.y}>
          <Circle
            radius={b.r * (0.6 + 1.6 * easeOut(impact))}
            stroke={fx.color}
            strokeWidth={Math.max(2 / scale, (8 / scale) * (1 - impact))}
            opacity={1 - impact}
            shadowColor={fx.color}
            shadowBlur={16 / scale}
          />
          <Circle radius={b.r * 1.2} opacity={0.8 * (1 - impact)} fill="#ffffff" globalCompositeOperation="lighter" />
          {Array.from({ length: 14 }, (_, i) => {
            const ang = seeded(fx.id, i) * Math.PI * 2;
            const d = b.r * (0.4 + 1.8 * easeOut(impact)) * (0.6 + 0.4 * seeded(fx.id, i + 30));
            return (
              <Circle
                key={i}
                x={Math.cos(ang) * d}
                y={Math.sin(ang) * d}
                radius={Math.max(1.5 / scale, b.r * 0.08)}
                fill="#fff"
                opacity={1 - impact}
                shadowColor={fx.color}
                shadowBlur={10 / scale}
              />
            );
          })}
        </Group>
      )}
      {!hit && impact > 0 && impact < 1 && (
        // Raté : quelques étincelles grises qui retombent au bout du rayon
        <Group x={end.x} y={end.y} opacity={1 - impact}>
          {Array.from({ length: 10 }, (_, i) => {
            const ang = seeded(fx.id, i) * Math.PI * 2;
            const d = b.r * 0.9 * easeOut(impact) * (0.5 + seeded(fx.id, i + 20));
            return (
              <Circle
                key={i}
                x={Math.cos(ang) * d}
                y={Math.sin(ang) * d + b.r * impact}
                radius={Math.max(1.2 / scale, b.r * 0.06)}
                fill="#b9b4c7"
              />
            );
          })}
        </Group>
      )}
      {showLabel && fx.label && (
        <Text
          text={`${hit ? '✨' : '💨'} ${fx.label} : ${hit ? 'touché' : 'raté'}`}
          x={b.x - 200 / scale}
          y={b.y - b.r * 1.9 - 18 / scale}
          width={400 / scale}
          align="center"
          fontSize={16 / scale}
          fontStyle="bold"
          fill="#fff"
          stroke="#000"
          strokeWidth={3 / scale}
          fillAfterStrokeEnabled
          opacity={Math.sin(Math.PI * p)}
        />
      )}
    </Group>
  );
}

/**
 * Coup d'épée : une lame en arc de cercle balaie la cible, dans le sens de l'attaque.
 * Touché : tranchant brillant + éclat + étincelles. Raté : l'arc passe à côté, gris, et s'efface.
 */
function Epee({ fx, from, to, grid, now, scale, showLabel }: { fx: ActiveFx; from: Token; to: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const a = center(from, grid);
  const b = center(to, grid);
  const hit = fx.outcome !== 'miss';
  const dir = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI; // direction de l'attaque (degrés)
  const sweep = easeOut(clamp(p / 0.22)); // le coup part vite
  const fade = 1 - clamp((p - 0.3) / 0.35);
  const R = b.r * 1.35;
  // L'arc est perpendiculaire à l'attaque : il « tranche » la cible de part en part.
  const startAngle = dir - 90 - 50;
  const total = 200;
  // Raté : décalé sur le côté, la lame passe dans le vide.
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  const off = hit ? { x: 0, y: 0 } : { x: (-(b.y - a.y) / len) * b.r * 1.1, y: ((b.x - a.x) / len) * b.r * 1.1 };
  const blade = hit ? '#ffffff' : '#9a98a6';
  const glow = hit ? fx.color : '#55535c';
  const impact = clamp((p - 0.12) / 0.45);

  return (
    <Group x={b.x + off.x} y={b.y + off.y} listening={false}>
      {fade > 0 && (
        <>
          {/* Traînée large (lueur) */}
          <Arc
            innerRadius={R * 0.72}
            outerRadius={R}
            angle={total * sweep}
            rotation={startAngle}
            fill={glow}
            opacity={0.45 * fade}
            shadowColor={glow}
            shadowBlur={16 / scale}
          />
          {/* Fil de la lame */}
          <Arc
            innerRadius={R * 0.9}
            outerRadius={R}
            angle={total * sweep}
            rotation={startAngle}
            fill={blade}
            opacity={fade}
          />
        </>
      )}
      {hit && impact > 0 && impact < 1 && (
        <>
          <Circle radius={b.r * (0.3 + 0.9 * easeOut(impact))} fill="#ffffff" opacity={0.7 * (1 - impact)} globalCompositeOperation="lighter" />
          {Array.from({ length: 12 }, (_, i) => {
            const ang = ((dir + (seeded(fx.id, i) - 0.5) * 140) * Math.PI) / 180; // gerbe dans le sens du coup
            const d = b.r * (0.3 + 1.6 * easeOut(impact)) * (0.5 + 0.5 * seeded(fx.id, i + 40));
            return (
              <Circle
                key={i}
                x={Math.cos(ang) * d}
                y={Math.sin(ang) * d}
                radius={Math.max(1.2 / scale, b.r * 0.06)}
                fill="#fff6d0"
                opacity={1 - impact}
                shadowColor="#ffcf5a"
                shadowBlur={8 / scale}
              />
            );
          })}
        </>
      )}
      {showLabel && fx.label && (
        <Text
          text={`${hit ? '⚔️' : '💨'} ${fx.label} : ${hit ? 'touché' : 'raté'}`}
          x={-off.x - 200 / scale}
          y={-off.y - b.r * 1.9 - 18 / scale}
          width={400 / scale}
          align="center"
          fontSize={16 / scale}
          fontStyle="bold"
          fill="#fff"
          stroke="#000"
          strokeWidth={3 / scale}
          fillAfterStrokeEnabled
          opacity={Math.sin(Math.PI * p)}
        />
      )}
    </Group>
  );
}

/** Images des planches, chargées une fois (partagées entre les effets). */
const spriteCache = new Map<string, HTMLImageElement>();
/** Charge une planche à l'avance (dès le début de l'attaque), pour qu'elle soit prête au moment du coup. */
export function preloadSprite(url: string) {
  if (spriteCache.has(url)) return;
  const i = new window.Image();
  i.src = url;
  spriteCache.set(url, i);
}
function useSpriteImage(url: string | undefined) {
  const [img, setImg] = useState<HTMLImageElement | null>(() => (url && spriteCache.get(url)?.complete ? spriteCache.get(url)! : null));
  useEffect(() => {
    if (!url) return;
    let i = spriteCache.get(url);
    if (!i) {
      i = new window.Image();
      i.src = url;
      spriteCache.set(url, i);
    }
    if (i.complete && i.naturalWidth) setImg(i);
    else i.addEventListener('load', () => setImg(i!), { once: true });
  }, [url]);
  return img;
}

/**
 * Coup d'arme joué depuis une planche d'images (ex. pack « Sword - Animations Pack »).
 * L'entaille est posée sur la cible, retournée selon le côté d'où vient l'attaque.
 * Raté : décalée sur le côté et plus pâle, sans éclat.
 */
function SpriteSlash({ fx, from, to, grid, now, scale, showLabel }: { fx: ActiveFx; from: Token; to: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const sheet = fx.sprite!;
  const img = useSpriteImage(sheet.url);
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const a = center(from, grid);
  const b = center(to, grid);
  const hit = fx.outcome !== 'miss';
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const off = hit ? { x: 0, y: 0 } : { x: (-dy / len) * b.r * 1.1, y: (dx / len) * b.r * 1.1 };
  const elapsed = (now - fx.startedAt) / 1000;
  const frame = Math.floor(elapsed * sheet.fps);
  const playing = frame < sheet.frames;
  const fw = img ? img.naturalWidth / sheet.cols : 0;
  const fh = img ? img.naturalHeight / sheet.rows : 0;
  const size = b.r * 2 * 1.9; // l'entaille déborde du pion
  const flip = dx < 0 ? -1 : 1; // attaque venue de la droite : on retourne l'image
  const tilt = (Math.atan2(dy, Math.abs(dx)) * 180) / Math.PI * 0.5 * flip;
  const flashP = clamp((elapsed * sheet.fps - sheet.frames * 0.35) / (sheet.frames * 0.5));

  return (
    <Group x={b.x + off.x} y={b.y + off.y} listening={false}>
      {img && playing && (
        <KImage
          image={img}
          crop={{ x: (frame % sheet.cols) * fw, y: Math.floor(frame / sheet.cols) * fh, width: fw, height: fh }}
          width={size}
          height={size}
          offsetX={size / 2}
          offsetY={size / 2}
          scaleX={flip}
          rotation={tilt}
          opacity={hit ? 1 : 0.45}
        />
      )}
      {hit && flashP > 0 && flashP < 1 && (
        <Circle radius={b.r * (0.4 + 0.8 * easeOut(flashP))} fill="#fff3d6" opacity={0.55 * (1 - flashP)} globalCompositeOperation="lighter" />
      )}
      {showLabel && fx.label && (
        <Text
          text={`${hit ? '⚔️' : '💨'} ${fx.label} : ${hit ? 'touché' : 'raté'}`}
          x={-off.x - 200 / scale}
          y={-off.y - b.r * 1.9 - 18 / scale}
          width={400 / scale}
          align="center"
          fontSize={16 / scale}
          fontStyle="bold"
          fill="#fff"
          stroke="#000"
          strokeWidth={3 / scale}
          fillAfterStrokeEnabled
          opacity={Math.sin(Math.PI * p)}
        />
      )}
    </Group>
  );
}

/**
 * Explosion (planche d'images livrée avec l'appli) : flash au sol, boule de feu, fumée qui se dissipe.
 * Posée à un endroit de la carte (outil Effets du MJ) ou sur la cible d'un sort.
 * Sort raté : l'explosion part à côté de la cible.
 */
function Explosion({ fx, at, target, from, grid, now, scale, showLabel }: { fx: ActiveFx; at: { x: number; y: number }; target?: Token; from?: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const sheet = EXPLOSION_SPRITE;
  const img = useSpriteImage(sheet.url);
  const elapsed = (now - fx.startedAt) / 1000;
  const frame = Math.floor(elapsed * sheet.fps);
  const total = sheet.frames / sheet.fps;
  const p = clamp(elapsed / total);
  // Taille : celle demandée par le MJ, sinon un peu plus grande que la cible.
  const diameter = fx.size ?? Math.max(2, (target?.size ?? 1) * 2);
  const size = (diameter * grid.size) / EXPLOSION_FIREBALL_RATIO;
  let { x, y } = at;
  if (fx.outcome === 'miss' && target) {
    const a = from ? center(from, grid) : { x: x - 1, y };
    const dx = x - a.x, dy = y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const off = (target.size * grid.size) * 0.9;
    x += (-dy / len) * off;
    y += (dx / len) * off;
  }
  const fw = img ? img.naturalWidth / sheet.cols : 0;
  const fh = img ? img.naturalHeight / sheet.rows : 0;
  const flash = clamp((elapsed - 0.12) / 0.5); // lueur orange au sol, au moment de la boule de feu
  const r = (diameter * grid.size) / 2;

  return (
    <Group x={x} y={y} listening={false}>
      {flash > 0 && flash < 1 && (
        <Circle
          radius={r * (1.2 + 0.8 * easeOut(flash))}
          opacity={0.55 * Math.sin(Math.PI * flash)}
          fillRadialGradientStartPoint={{ x: 0, y: 0 }}
          fillRadialGradientEndPoint={{ x: 0, y: 0 }}
          fillRadialGradientStartRadius={0}
          fillRadialGradientEndRadius={r * 2}
          fillRadialGradientColorStops={[0, '#ffd27a', 0.4, '#ff7a1a88', 1, '#ff3d0000']}
          globalCompositeOperation="lighter"
        />
      )}
      {img && frame < sheet.frames && (
        <KImage
          image={img}
          crop={{ x: (frame % sheet.cols) * fw, y: Math.floor(frame / sheet.cols) * fh, width: fw, height: fh }}
          width={size}
          height={size}
          offsetX={size / 2}
          offsetY={size / 2}
          opacity={fx.outcome === 'miss' ? 0.8 : 1}
        />
      )}
      {showLabel && fx.label && (
        <Text
          text={`💥 ${fx.label}${fx.outcome ? (fx.outcome === 'miss' ? ' : raté' : ' : touché') : ''}`}
          x={-200 / scale}
          y={-r * 1.6 - 18 / scale}
          width={400 / scale}
          align="center"
          fontSize={16 / scale}
          fontStyle="bold"
          fill="#fff"
          stroke="#000"
          strokeWidth={3 / scale}
          fillAfterStrokeEnabled
          opacity={Math.sin(Math.PI * p)}
        />
      )}
    </Group>
  );
}

/** Étiquette du sort au-dessus de la cible (écran MJ). */
function FxLabel({ text, x, y, scale, opacity }: { text: string; x: number; y: number; scale: number; opacity: number }) {
  return (
    <Text
      text={text}
      x={x - 200 / scale}
      y={y}
      width={400 / scale}
      align="center"
      fontSize={16 / scale}
      fontStyle="bold"
      fill="#fff"
      stroke="#000"
      strokeWidth={3 / scale}
      fillAfterStrokeEnabled
      opacity={opacity}
      listening={false}
    />
  );
}

/**
 * Foudre (appel de la foudre) : un nuage d'orage se forme au-dessus de la cible, un éclair tombe du ciel
 * (tracé qui crépite, deux branches), flash blanc et étincelles au sol. Raté : l'éclair frappe à côté.
 */
function Foudre({ fx, token, grid, now, scale, showLabel }: { fx: ActiveFx; token: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const c = center(token, grid);
  const hit = fx.outcome !== 'miss';
  const gx = hit ? c.x : c.x + c.r * 1.6 * (seeded(fx.id, 1) > 0.5 ? 1 : -1); // point d'impact
  const gy = hit ? c.y : c.y + c.r * 0.6;
  const top = c.y - grid.size * 6;
  const cloud = p < 0.15 ? easeOut(p / 0.15) : 1 - clamp((p - 0.7) / 0.3);
  const tick = String(Math.floor(now / 60));
  // Deux coups : le grand éclair, puis un rappel plus court
  const strike = (p > 0.12 && p < 0.42) || (p > 0.5 && p < 0.58);
  const flash = Math.max(0, 1 - Math.abs(p - 0.14) / 0.08);
  const ground = clamp((p - 0.12) / 0.5);
  const amp = grid.size * 0.45;
  const bolt = zigzag(gx + (seeded(fx.id, 7) - 0.5) * grid.size, top, gx, gy, amp, fx.id + tick);
  const mid = Math.floor(bolt.length / 4) * 2; // départ des branches
  const branch = (k: number) =>
    zigzag(bolt[mid], bolt[mid + 1], bolt[mid] + (k ? 1 : -1) * grid.size * 1.2, bolt[mid + 1] + grid.size * 1.4, amp * 0.5, fx.id + tick + k);
  return (
    <Group listening={false}>
      {/* Nuage d'orage */}
      <Group x={gx} y={top} opacity={0.85 * cloud}>
        {Array.from({ length: 7 }, (_, i) => (
          <Circle
            key={i}
            x={(i - 3) * grid.size * 0.45 + (seeded(fx.id, i + 20) - 0.5) * grid.size * 0.3}
            y={(seeded(fx.id, i + 40) - 0.5) * grid.size * 0.5}
            radius={grid.size * (0.55 + 0.35 * seeded(fx.id, i + 60)) * (0.7 + 0.3 * cloud)}
            fill={i % 2 ? '#2b2d3a' : '#3b3e4f'}
            shadowColor="#000"
            shadowBlur={14 / scale}
          />
        ))}
        {strike && <Circle radius={grid.size * 1.2} fill={fx.color} opacity={0.35} globalCompositeOperation="lighter" />}
      </Group>
      {strike && (
        <>
          {[bolt, branch(0), branch(1)].map((pts, i) => (
            <Group key={i}>
              <Line points={pts} stroke={fx.color} strokeWidth={Math.max(3 / scale, grid.size * (i ? 0.08 : 0.16))} lineJoin="round" lineCap="round" shadowColor={fx.color} shadowBlur={24 / scale} opacity={0.9} globalCompositeOperation="lighter" />
              <Line points={pts} stroke="#ffffff" strokeWidth={Math.max(1.5 / scale, grid.size * (i ? 0.03 : 0.06))} lineJoin="round" lineCap="round" />
            </Group>
          ))}
        </>
      )}
      {/* Flash et impact au sol */}
      {flash > 0 && <Circle x={gx} y={gy} radius={grid.size * 3} fill="#ffffff" opacity={0.6 * flash} globalCompositeOperation="lighter" />}
      {ground > 0 && ground < 1 && (
        <Group x={gx} y={gy}>
          <Circle radius={c.r * (0.5 + 2 * easeOut(ground))} stroke={fx.color} strokeWidth={Math.max(2 / scale, (6 / scale) * (1 - ground))} opacity={1 - ground} shadowColor={fx.color} shadowBlur={14 / scale} />
          {Array.from({ length: 16 }, (_, i) => {
            const a = seeded(fx.id, i + 80) * Math.PI * 2;
            const d = c.r * (0.3 + 1.6 * easeOut(ground)) * (0.5 + 0.5 * seeded(fx.id, i + 100));
            return <Circle key={i} x={Math.cos(a) * d} y={Math.sin(a) * d - c.r * 0.6 * Math.sin(Math.PI * ground)} radius={Math.max(1.5 / scale, c.r * 0.06)} fill="#fffbe0" opacity={1 - ground} shadowColor={fx.color} shadowBlur={8 / scale} />;
          })}
        </Group>
      )}
      {showLabel && fx.label && <FxLabel text={`⚡ ${fx.label}`} x={c.x} y={c.y - c.r * 1.9 - 18 / scale} scale={scale} opacity={Math.sin(Math.PI * p)} />}
    </Group>
  );
}

/**
 * Acide (aspersion acide) : une bulle verte apparaît au-dessus de la cible, gonfle et éclate en gerbe de gouttes ;
 * une flaque acide fume puis s'efface. Raté (sauvegarde réussie) : les gouttes manquent la cible.
 */
function Acide({ fx, token, grid, now, scale, showLabel }: { fx: ActiveFx; token: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const c = center(token, grid);
  const R = Math.max(c.r, grid.size * 0.9); // la Sphère de 1,50 m couvre au moins une case autour
  const hit = fx.outcome !== 'miss';
  const grow = clamp(p / 0.22); // la bulle gonfle
  const burst = clamp((p - 0.22) / 0.4); // les gouttes
  const pool = clamp((p - 0.28) / 0.72); // la flaque
  const col = fx.color || '#7dd94a';
  return (
    <Group listening={false}>
      {pool > 0 && hit && (
        <Group x={c.x} y={c.y} opacity={0.55 * (1 - pool)}>
          {Array.from({ length: 6 }, (_, i) => {
            const a = seeded(fx.id, i) * Math.PI * 2;
            const d = R * 0.55 * seeded(fx.id, i + 10);
            return <Circle key={i} x={Math.cos(a) * d} y={Math.sin(a) * d} radius={R * (0.45 + 0.3 * seeded(fx.id, i + 20)) * (0.8 + 0.4 * easeOut(Math.min(1, pool * 3)))} fill={col} />;
          })}
          {/* Fumée qui monte de la flaque */}
          {Array.from({ length: 5 }, (_, i) => {
            const t = (pool * 1.6 + i / 5) % 1;
            return <Circle key={`f${i}`} x={(seeded(fx.id, i + 30) - 0.5) * R * 1.4} y={-R * 1.2 * t} radius={R * (0.12 + 0.2 * t)} fill="#c8f5a8" opacity={0.5 * (1 - t)} />;
          })}
        </Group>
      )}
      {grow < 1 || burst === 0 ? (
        <Group x={c.x} y={c.y - R * 0.4}>
          <Circle radius={R * (0.25 + 0.6 * easeOut(grow))} fill={col} opacity={0.85} stroke="#e8ffd8" strokeWidth={Math.max(1 / scale, R * 0.05)} shadowColor={col} shadowBlur={18 / scale} />
          <Circle x={-R * 0.2 * grow} y={-R * 0.25 * grow} radius={R * 0.15 * grow} fill="#ffffff" opacity={0.7} />
        </Group>
      ) : null}
      {burst > 0 && burst < 1 && (
        <Group x={c.x + (hit ? 0 : R * 1.3)} y={c.y - R * 0.4}>
          <Circle radius={R * (0.6 + 1.2 * easeOut(burst))} stroke={col} strokeWidth={Math.max(2 / scale, (5 / scale) * (1 - burst))} opacity={1 - burst} />
          {Array.from({ length: 22 }, (_, i) => {
            const a = seeded(fx.id, i + 50) * Math.PI * 2;
            const d = R * (0.4 + 1.9 * easeOut(burst)) * (0.5 + 0.5 * seeded(fx.id, i + 70));
            return <Circle key={i} x={Math.cos(a) * d} y={Math.sin(a) * d + R * 0.9 * burst * burst} radius={Math.max(1.5 / scale, R * (0.05 + 0.07 * seeded(fx.id, i + 90)))} fill={col} opacity={1 - burst} />;
          })}
        </Group>
      )}
      {showLabel && fx.label && <FxLabel text={`🧪 ${fx.label}${hit ? '' : ' : sauvegarde réussie'}`} x={c.x} y={c.y - R * 1.9 - 18 / scale} scale={scale} opacity={Math.sin(Math.PI * p)} />}
    </Group>
  );
}

/**
 * Décharge occulte : un rayon violet sombre qui ondule, des orbes d'énergie filent le long du rayon,
 * puis une implosion violette sur la cible. Raté : le rayon passe à côté et s'éteint.
 */
function Occulte({ fx, from, to, grid, now, scale, showLabel }: { fx: ActiveFx; from: Token; to: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const a = center(from, grid);
  const b = center(to, grid);
  const hit = fx.outcome !== 'miss';
  const dx = b.x - a.x, dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const end = hit ? { x: b.x, y: b.y } : { x: a.x + dx * 1.3 + nx * b.r * 1.8, y: a.y + dy * 1.3 + ny * b.r * 1.8 };
  const grow = easeOut(clamp(p / 0.15));
  const alpha = p < 0.15 ? 1 : 1 - clamp((p - 0.4) / 0.3);
  const col = fx.color || '#a259ff';
  // Rayon ondulant : une sinusoïde qui avance
  const pts: number[] = [];
  const steps = 28;
  const amp = grid.size * 0.12;
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * grow;
    const w = Math.sin(t * len / (grid.size * 0.6) - now / 70) * amp * Math.sin(Math.PI * (i / steps));
    pts.push(a.x + (end.x - a.x) * t + nx * w, a.y + (end.y - a.y) * t + ny * w);
  }
  const impact = clamp((p - 0.15) / 0.5);
  return (
    <Group listening={false}>
      {alpha > 0 && (
        <Group opacity={alpha}>
          <Line points={pts} stroke={col} strokeWidth={Math.max(6 / scale, grid.size * 0.3)} lineCap="round" lineJoin="round" opacity={0.45} shadowColor={col} shadowBlur={26 / scale} globalCompositeOperation="lighter" />
          <Line points={pts} stroke="#3a0a5e" strokeWidth={Math.max(3 / scale, grid.size * 0.12)} lineCap="round" lineJoin="round" />
          <Line points={pts} stroke="#f2d9ff" strokeWidth={Math.max(1 / scale, grid.size * 0.035)} lineCap="round" lineJoin="round" />
          {Array.from({ length: 8 }, (_, i) => {
            const t = ((now / 500 + i / 8) % 1) * grow;
            return <Circle key={i} x={a.x + (end.x - a.x) * t} y={a.y + (end.y - a.y) * t} radius={Math.max(2 / scale, grid.size * 0.09)} fill="#f2d9ff" shadowColor={col} shadowBlur={14 / scale} />;
          })}
          <Circle x={a.x} y={a.y} radius={a.r * 0.8} fill={col} opacity={0.5} globalCompositeOperation="lighter" />
        </Group>
      )}
      {impact > 0 && impact < 1 && (
        <Group x={end.x} y={end.y}>
          {hit && <Circle radius={b.r * (1.8 - 1.4 * easeOut(impact))} stroke={col} strokeWidth={Math.max(2 / scale, (7 / scale) * impact)} opacity={1 - impact} shadowColor={col} shadowBlur={18 / scale} />}
          {hit && <Circle radius={b.r * 0.9} fill="#2a0545" opacity={0.6 * (1 - impact)} />}
          {Array.from({ length: hit ? 14 : 6 }, (_, i) => {
            const ang = seeded(fx.id, i) * Math.PI * 2;
            const d = b.r * (0.3 + 1.5 * easeOut(impact)) * (0.6 + 0.4 * seeded(fx.id, i + 30));
            return <Circle key={i} x={Math.cos(ang) * d} y={Math.sin(ang) * d} radius={Math.max(1.5 / scale, b.r * 0.07)} fill={hit ? '#e4b8ff' : '#9a98a6'} opacity={1 - impact} />;
          })}
        </Group>
      )}
      {showLabel && fx.label && <FxLabel text={`🟣 ${fx.label} : ${hit ? 'touché' : 'raté'}`} x={b.x} y={b.y - b.r * 1.9 - 18 / scale} scale={scale} opacity={Math.sin(Math.PI * p)} />}
    </Group>
  );
}

/**
 * Arc électrique (trait ensorcelé) : un arc de foudre relie le lanceur et la cible et crépite un moment
 * (deux tracés qui changent sans cesse), des étincelles jaillissent de la cible.
 * Raté : l'arc n'atteint pas la cible et grésille dans le vide.
 */
function ArcElectrique({ fx, from, to, grid, now, scale, showLabel }: { fx: ActiveFx; from: Token; to: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const a = center(from, grid);
  const b = center(to, grid);
  const hit = fx.outcome !== 'miss';
  const reach = hit ? 1 : 0.7;
  const grow = easeOut(clamp(p / 0.12)) * reach;
  const end = { x: a.x + (b.x - a.x) * grow, y: a.y + (b.y - a.y) * grow };
  const alpha = p < 0.7 ? 1 : 1 - clamp((p - 0.7) / 0.25);
  const flicker = 0.75 + 0.25 * seeded(fx.id, Math.floor(now / 40));
  const tick = String(Math.floor(now / 45));
  const amp = Math.max(4 / scale, grid.size * 0.28);
  const col = fx.color || '#8fd8ff';
  const sparks = clamp((p - 0.1) / 0.6);
  return (
    <Group listening={false}>
      {alpha > 0 && (
        <Group opacity={alpha * flicker}>
          {[0, 1].map((k) => {
            const pts = zigzag(a.x, a.y, end.x, end.y, amp * (k ? 0.7 : 1), fx.id + tick + k);
            return (
              <Group key={k}>
                <Line points={pts} stroke={col} strokeWidth={Math.max(3 / scale, grid.size * 0.12)} lineJoin="round" lineCap="round" shadowColor={col} shadowBlur={20 / scale} opacity={0.8} globalCompositeOperation="lighter" />
                <Line points={pts} stroke="#ffffff" strokeWidth={Math.max(1 / scale, grid.size * 0.035)} lineJoin="round" lineCap="round" />
              </Group>
            );
          })}
          <Circle x={a.x} y={a.y} radius={a.r * 0.7} fill={col} opacity={0.45} globalCompositeOperation="lighter" />
          <Circle x={end.x} y={end.y} radius={(hit ? b.r : b.r * 0.4) * 0.9} fill={col} opacity={0.5} globalCompositeOperation="lighter" />
        </Group>
      )}
      {sparks > 0 && sparks < 1 && (
        <Group x={end.x} y={end.y}>
          {Array.from({ length: hit ? 12 : 5 }, (_, i) => {
            const ang = seeded(fx.id + tick, i) * Math.PI * 2;
            const d = b.r * (0.5 + 0.9 * seeded(fx.id + tick, i + 9));
            return <Line key={i} points={[0, 0, Math.cos(ang) * d, Math.sin(ang) * d]} stroke="#ffffff" strokeWidth={Math.max(1 / scale, grid.size * 0.02)} opacity={(1 - sparks) * 0.9} shadowColor={col} shadowBlur={8 / scale} />;
          })}
        </Group>
      )}
      {showLabel && fx.label && <FxLabel text={`🔗 ${fx.label} : ${hit ? 'touché' : 'raté'}`} x={b.x} y={b.y - b.r * 1.9 - 18 / scale} scale={scale} opacity={Math.sin(Math.PI * p)} />}
    </Group>
  );
}

/**
 * Soin : une lueur douce enveloppe la cible, des particules et de petites croix lumineuses montent,
 * un anneau s'élargit au sol. Couleur du sort (vert par défaut), cœur doré.
 */
function Soin({ fx, token, grid, now, scale, showLabel }: { fx: ActiveFx; token: Token; grid: Grid; now: number; scale: number; showLabel: boolean }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const c = center(token, grid);
  const col = fx.color || '#5be37d';
  const fade = Math.sin(Math.PI * p);
  const ring = clamp(p / 0.6);
  return (
    <Group x={c.x} y={c.y} listening={false}>
      <Circle
        radius={c.r * 1.5}
        opacity={0.7 * fade}
        fillRadialGradientStartPoint={{ x: 0, y: 0 }}
        fillRadialGradientEndPoint={{ x: 0, y: 0 }}
        fillRadialGradientStartRadius={0}
        fillRadialGradientEndRadius={c.r * 1.5}
        fillRadialGradientColorStops={[0, '#fff6c8', 0.35, col + 'aa', 1, col + '00']}
        globalCompositeOperation="lighter"
      />
      {ring < 1 && <Circle radius={c.r * (0.8 + 0.9 * easeOut(ring))} stroke={col} strokeWidth={Math.max(1.5 / scale, (5 / scale) * (1 - ring))} opacity={1 - ring} shadowColor={col} shadowBlur={12 / scale} />}
      {Array.from({ length: 18 }, (_, i) => {
        const delay = seeded(fx.id, i) * 0.45;
        const t = clamp((p - delay) / 0.55);
        if (t <= 0 || t >= 1) return null;
        const x = (seeded(fx.id, i + 20) - 0.5) * c.r * 1.8 + Math.sin(t * 6 + i) * c.r * 0.08;
        const y = c.r * 0.6 - c.r * 2.2 * easeOut(t);
        const cross = i % 3 === 0;
        const sz = Math.max(2 / scale, c.r * (cross ? 0.14 : 0.07));
        return cross ? (
          <Group key={i} x={x} y={y} opacity={Math.sin(Math.PI * t)}>
            <Line points={[-sz, 0, sz, 0]} stroke="#fff6c8" strokeWidth={sz * 0.6} lineCap="round" shadowColor={col} shadowBlur={8 / scale} />
            <Line points={[0, -sz, 0, sz]} stroke="#fff6c8" strokeWidth={sz * 0.6} lineCap="round" />
          </Group>
        ) : (
          <Circle key={i} x={x} y={y} radius={sz} fill={i % 2 ? '#fff6c8' : col} opacity={Math.sin(Math.PI * t)} shadowColor={col} shadowBlur={8 / scale} />
        );
      })}
      {showLabel && fx.label && <FxLabel text={`💚 ${fx.label}`} x={0} y={-c.r * 1.9 - 18 / scale} scale={scale} opacity={fade} />}
    </Group>
  );
}

/** Dégâts : « −7 » qui monte au-dessus de la cible et s'efface. */
function Degats({ fx, token, grid, now, scale }: { fx: ActiveFx; token: Token; grid: Grid; now: number; scale: number }) {
  const p = clamp((now - fx.startedAt) / FX_DURATION);
  const c = center(token, grid);
  const size = Math.max(26 / scale, grid.size * 0.55);
  return (
    <Text
      listening={false}
      text={fx.label ?? ''}
      x={c.x - 150 / scale}
      y={c.y - c.r - size - grid.size * 0.6 * easeOut(p)}
      width={300 / scale}
      align="center"
      fontSize={size}
      fontStyle="bold"
      fill={fx.color}
      stroke="#000"
      strokeWidth={Math.max(2, size * 0.12)}
      fillAfterStrokeEnabled
      opacity={p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3}
    />
  );
}

/** Les effets en cours, animés tant qu'il y en a. */
export function FxLayer({
  effects,
  tokens,
  grid,
  scale,
  showLabel,
}: {
  effects: ActiveFx[];
  tokens: Token[];
  grid: Grid;
  scale: number;
  showLabel: boolean;
}) {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (effects.length === 0) return;
    let raf = 0;
    const tick = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [effects.length]);

  if (effects.length === 0) return null;
  const explosions = effects.filter((fx) => fx.kind === 'explosion');
  return (
    <>
    {/* Explosions : calque à part, lissé (l'image est agrandie, elle serait en gros pixels sinon). */}
    {explosions.length > 0 && (
      <Layer listening={false}>
        {explosions.map((fx) => {
          const token = tokens.find((t) => t.id === fx.tokenId);
          const at = fx.at ?? (token ? center(token, grid) : null);
          if (!at) return null;
          const from = tokens.find((t) => t.id === fx.fromTokenId);
          return <Explosion key={fx.id} fx={fx} at={at} target={token} from={from} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        })}
      </Layer>
    )}
    <Layer listening={false} imageSmoothingEnabled={false}>
      {effects.map((fx) => {
        const token = tokens.find((t) => t.id === fx.tokenId);
        if (!token || fx.kind === 'explosion') return null;
        if (fx.kind === 'halo') return <Halo key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        if (fx.kind === 'degats') return <Degats key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} />;
        if (fx.kind === 'epee') {
          const from = tokens.find((t) => t.id === fx.fromTokenId) ?? token;
          if (fx.sprite) return <SpriteSlash key={fx.id} fx={fx} from={from} to={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
          return <Epee key={fx.id} fx={fx} from={from} to={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        }
        if (fx.kind === 'soin') return <Soin key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        if (fx.kind === 'foudre') return <Foudre key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        if (fx.kind === 'acide') return <Acide key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        if (fx.kind === 'occulte' || fx.kind === 'arc') {
          const from = tokens.find((t) => t.id === fx.fromTokenId);
          // Sans lanceur sur la carte : simple halo sur la cible.
          if (!from || from.id === token.id) return <Halo key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
          const C = fx.kind === 'occulte' ? Occulte : ArcElectrique;
          return <C key={fx.id} fx={fx} from={from} to={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        }
        if (fx.kind === 'rayon') {
          const from = tokens.find((t) => t.id === fx.fromTokenId);
          // Sans lanceur sur la carte (ex. lancé depuis une fiche) : simple halo sur la cible.
          if (!from) return <Halo key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
          return <Rayon key={fx.id} fx={fx} from={from} to={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        }
        return null;
      })}
    </Layer>
    </>
  );
}
