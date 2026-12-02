import { Circle, Group, Layer, Line, Rect, Text } from 'react-konva';
import type { CastVisual, Grid, Token } from '../shared/types';
import { preloadSprite } from './FxLayer';
import { cubeArea } from '../shared/geometry';

function center(t: Token, grid: Grid) {
  const size = grid.size * t.size;
  return { x: grid.offsetX + t.col * grid.size + size / 2, y: grid.offsetY + t.row * grid.size + size / 2, r: size / 2 };
}

/**
 * Pendant qu'un joueur lance un sort : cercle de portée autour du lanceur, pastilles A, B, C
 * sur les cibles possibles, puis ligne de visée vers la cible choisie. (Télé et écran MJ.)
 */
export function CastLayer({ visuals, tokens, grid, scale }: { visuals: CastVisual[]; tokens: Token[]; grid: Grid; scale: number }) {
  if (visuals.length === 0) return null;
  for (const v of visuals) if (v.preloadUrl) preloadSprite(v.preloadUrl);
  return (
    <Layer listening={false}>
      {visuals.map((v) => {
        const caster = tokens.find((t) => t.id === v.casterTokenId);
        if (!caster) return null;
        const c = center(caster, grid);
        const aim = v.aimTokenId ? tokens.find((t) => t.id === v.aimTokenId) : null;
        const a = aim ? center(aim, grid) : null;
        // Portée de bord à bord : rayon = portée + la moitié du pion du lanceur.
        const radius = (v.rangeCells + caster.size / 2) * grid.size;
        const badge = Math.max(15 / scale, grid.size * 0.32);
        return (
          <Group key={v.id}>
            {v.rangeCells > 0 && (
              <Circle
                x={c.x}
                y={c.y}
                radius={radius}
                fill={v.color + '14'}
                stroke={v.color}
                strokeWidth={Math.max(2, 3 / scale)}
                dash={[16 / scale, 10 / scale]}
                shadowColor={v.color}
                shadowBlur={12 / scale}
              />
            )}
            {/* Lanceur : anneau lumineux */}
            <Circle x={c.x} y={c.y} radius={c.r * 1.05} stroke={v.color} strokeWidth={Math.max(2, 4 / scale)} shadowColor={v.color} shadowBlur={20 / scale} />
            {a && (
              <Line
                points={[c.x, c.y, a.x, a.y]}
                stroke={v.color}
                strokeWidth={Math.max(2, 3 / scale)}
                dash={[10 / scale, 8 / scale]}
                opacity={0.9}
              />
            )}
            {a && <Circle x={a.x} y={a.y} radius={a.r * 1.05} stroke={v.color} strokeWidth={Math.max(2, 3 / scale)} dash={[8 / scale, 6 / scale]} />}
            {/* Sort de zone : la Sphère (MdJ 2024 p. 375) ou le Cube (p. 364) autour de la créature visée */}
            {(() => {
              const zc = v.zone ? tokens.find((t) => t.id === v.zone!.centerTokenId) : null;
              if (!zc || !v.zone) return null;
              if (v.zone.shape === 'cube') {
                const q = cubeArea(zc, v.zone.radiusCells);
                return (
                  <Rect
                    x={grid.offsetX + q.col * grid.size}
                    y={grid.offsetY + q.row * grid.size}
                    width={q.size * grid.size}
                    height={q.size * grid.size}
                    fill={v.color + '33'}
                    stroke={v.color}
                    strokeWidth={Math.max(2, 3 / scale)}
                    shadowColor={v.color}
                    shadowBlur={16 / scale}
                  />
                );
              }
              const z = center(zc, grid);
              return (
                <Circle
                  x={z.x}
                  y={z.y}
                  radius={v.zone.radiusCells * grid.size}
                  fill={v.color + '33'}
                  stroke={v.color}
                  strokeWidth={Math.max(2, 3 / scale)}
                  shadowColor={v.color}
                  shadowBlur={16 / scale}
                />
              );
            })()}
            {v.candidates.map((cand) => {
              const t = tokens.find((x) => x.id === cand.tokenId);
              if (!t) return null;
              const p = center(t, grid);
              const bx = p.x + p.r * 0.75;
              const by = p.y - p.r * 0.75;
              return (
                <Group key={cand.letter} x={bx} y={by}>
                  <Circle radius={badge} fill={v.color} stroke="#fff" strokeWidth={Math.max(1.5, 2.5 / scale)} shadowColor="#000" shadowBlur={8 / scale} />
                  <Text
                    text={cand.letter}
                    x={-badge}
                    y={-badge * 0.62}
                    width={badge * 2}
                    align="center"
                    fontSize={badge * 1.25}
                    fontStyle="bold"
                    fill="#fff"
                  />
                </Group>
              );
            })}
          </Group>
        );
      })}
    </Layer>
  );
}
