import { useEffect, useState } from 'react';
import { Circle, Group, Layer, Text } from 'react-konva';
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
    <Layer listening={false}>
      {effects.map((fx) => {
        const token = tokens.find((t) => t.id === fx.tokenId);
        if (!token || fx.kind !== 'halo') return null;
        return <Halo key={fx.id} fx={fx} token={token} grid={grid} now={now} scale={scale} showLabel={showLabel} />;
      })}
    </Layer>
  );
}
