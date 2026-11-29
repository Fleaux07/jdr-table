import { Circle, Group, Layer, Line, Rect, Text } from 'react-konva';
import { polygonCenter, rectToPoints } from '../shared/geometry';
import type { Fog, FogZone } from '../shared/types';

/**
 * Le brouillard : un grand rectangle noir sur toute la carte, « percé » par les zones révélées
 * (mode de fusion destination-out = gomme). Opaque sur la télé, semi-transparent côté MJ.
 */
export function FogLayer({ fog, width, height, opacity }: { fog: Fog; width: number; height: number; opacity: number }) {
  const margin = Math.max(width, height); // déborde autour de la carte, pour ne rien laisser voir sur les bords
  return (
    <Layer listening={false} opacity={opacity}>
      <Rect x={-margin} y={-margin} width={width + 2 * margin} height={height + 2 * margin} fill="#000" />
      {fog.zones
        .filter((z) => z.revealed)
        .map((z) => (
          <Line key={z.id} points={z.points} closed fill="#000" globalCompositeOperation="destination-out" />
        ))}
    </Layer>
  );
}

/** Contours des zones côté MJ : vert = révélée, orange pointillé = cachée, jaune = sélectionnée. */
export function ZoneOutlines({
  zones,
  scale,
  selectedId,
  clickable,
  onClick,
}: {
  zones: FogZone[];
  scale: number;
  selectedId: string | null;
  clickable: boolean;
  onClick: (id: string) => void;
}) {
  return (
    <Layer listening={clickable}>
      {zones.map((z) => {
        const c = polygonCenter(z.points);
        const selected = z.id === selectedId;
        const color = selected ? '#ffd34d' : z.revealed ? '#4caf6a' : '#e0894f';
        const label = (z.revealed ? '👁 ' : '🙈 ') + (z.name || 'Zone');
        const fontSize = 14 / scale;
        return (
          <Group key={z.id} onClick={() => onClick(z.id)} onTap={() => onClick(z.id)}>
            <Line
              points={z.points}
              closed
              stroke={color}
              strokeWidth={selected ? 3 : 2}
              strokeScaleEnabled={false}
              dash={z.revealed ? undefined : [10 / scale, 6 / scale]}
              // Remplissage quasi invisible : permet de cliquer DANS la zone en mode « révéler/cacher ».
              fill={clickable ? 'rgba(255, 211, 77, 0.06)' : undefined}
            />
            <Text
              x={c.x}
              y={c.y}
              offsetX={(label.length * fontSize * 0.55) / 2}
              offsetY={fontSize / 2}
              text={label}
              fontSize={fontSize}
              fontStyle="bold"
              fill="#fff"
              stroke="#000"
              strokeWidth={3 / scale}
              fillAfterStrokeEnabled
              listening={false}
            />
          </Group>
        );
      })}
    </Layer>
  );
}

/** Aperçu de la zone en train d'être tracée. */
export function DraftLayer({
  kind,
  points,
  cursor,
  scale,
}: {
  kind: FogZone['kind'];
  points: number[];
  cursor: { x: number; y: number };
  scale: number;
}) {
  const style = {
    stroke: '#ffd34d',
    strokeWidth: 2,
    strokeScaleEnabled: false,
    dash: [8 / scale, 5 / scale],
    fill: 'rgba(255, 211, 77, 0.12)',
  };
  if (kind === 'rect') {
    const [x0, y0] = points;
    return (
      <Layer listening={false}>
        <Line points={rectToPoints(x0, y0, cursor.x - x0, cursor.y - y0)} closed {...style} />
      </Layer>
    );
  }
  return (
    <Layer listening={false}>
      <Line points={[...points, cursor.x, cursor.y]} closed={points.length >= 4} {...style} />
      {Array.from({ length: points.length / 2 }, (_, i) => (
        <Circle
          key={i}
          x={points[i * 2]}
          y={points[i * 2 + 1]}
          radius={(i === 0 ? 7 : 4) / scale}
          fill={i === 0 ? '#ffd34d' : '#fff'}
          stroke="#000"
          strokeWidth={1 / scale}
        />
      ))}
    </Layer>
  );
}
