import { useEffect, useState } from 'react';
import { Arc, Circle, Group, Image as KImage, Layer, Line, Text } from 'react-konva';
import type { FxEvent, Grid, Token } from '../shared/types';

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
  return (
    <Layer listening={false} imageSmoothingEnabled={false}>
      {effects.map((fx) => {
        const token = tokens.find((t) => t.id === fx.tokenId);
        if (!token) return null;
        if (fx.kind === 'halo') return <Halo key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
        if (fx.kind === 'degats') return <Degats key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} />;
        if (fx.kind === 'epee') {
          const from = tokens.find((t) => t.id === fx.fromTokenId) ?? token;
          if (fx.sprite) return <SpriteSlash key={fx.id} fx={fx} from={from} to={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
          return <Epee key={fx.id} fx={fx} from={from} to={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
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
  );
}
