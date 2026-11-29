import { Circle, Group, Label, Layer, Line, Rect, Tag, Text } from 'react-konva';
import { cellCenter, formatDistance, measure } from '../shared/geometry';
import type { Grid, Ruler } from '../shared/types';

/**
 * La règle, façon Foundry VTT : cases traversées surlignées, tracé passant par les points de passage,
 * distance de chaque segment et total au bout. Taille du texte constante à l'écran, quel que soit le zoom.
 */
export function RulerLayer({ ruler, grid, scale, big }: { ruler: Ruler; grid: Grid; scale: number; big: boolean }) {
  if (ruler.points.length < 2) return null;
  const m = measure(grid, ruler);
  const pts = ruler.points.map((c) => cellCenter(grid, c));
  const flat = pts.flatMap((p) => [p.x, p.y]);
  const s = grid.size;
  const font = (big ? 22 : 15) / scale;
  const multi = m.segments.length > 1;

  return (
    <Layer listening={false}>
      {/* Cases traversées */}
      {m.highlighted.map(([c, r]) => (
        <Rect
          key={`${c},${r}`}
          x={grid.offsetX + c * s}
          y={grid.offsetY + r * s}
          width={s}
          height={s}
          fill="rgba(255, 211, 77, 0.28)"
          stroke="rgba(255, 211, 77, 0.6)"
          strokeWidth={1}
          strokeScaleEnabled={false}
        />
      ))}
      {/* Tracé : contour sombre + trait jaune, pour rester lisible sur toutes les cartes */}
      <Line points={flat} stroke="#000" strokeWidth={big ? 9 : 7} strokeScaleEnabled={false} lineCap="round" lineJoin="round" opacity={0.6} />
      <Line points={flat} stroke="#ffd34d" strokeWidth={big ? 5 : 3.5} strokeScaleEnabled={false} lineCap="round" lineJoin="round" />
      {pts.map((p, i) => (
        <Circle
          key={i}
          x={p.x}
          y={p.y}
          radius={(i === 0 || i === pts.length - 1 ? 7 : 5) / scale}
          fill={i === pts.length - 1 ? '#ffd34d' : '#fff'}
          stroke="#000"
          strokeWidth={1.5 / scale}
        />
      ))}
      {/* Distance de chaque segment (si plusieurs) et total au bout */}
      {m.segments.map((seg, i) => {
        const last = i === m.segments.length - 1;
        if (!last && !multi) return null;
        const p = cellCenter(grid, seg.to);
        const text = last
          ? multi
            ? `${formatDistance(grid, seg.cells)}\nTotal : ${formatDistance(grid, m.totalCells)}`
            : formatDistance(grid, m.totalCells)
          : formatDistance(grid, seg.cells);
        return (
          <Group key={i} x={p.x + 12 / scale} y={p.y - 12 / scale}>
            <Label>
              <Tag fill={last ? 'rgba(20, 20, 24, 0.92)' : 'rgba(20, 20, 24, 0.75)'} stroke="#ffd34d" strokeWidth={last ? 1.5 / scale : 0} cornerRadius={6 / scale} />
              <Text
                text={text}
                fontSize={last ? font : font * 0.85}
                fontStyle={last ? 'bold' : 'normal'}
                fill="#fff"
                padding={6 / scale}
                lineHeight={1.25}
              />
            </Label>
          </Group>
        );
      })}
    </Layer>
  );
}
