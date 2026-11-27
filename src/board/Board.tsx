import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KImage, Layer, Rect, Shape, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import { sceneSize, type Grid, type Scene, type ScreenSize, type Token } from '../shared/types';

export interface Transform {
  x: number;
  y: number;
  scale: number;
}

interface BoardProps {
  scene: Scene;
  width: number;
  height: number;
  transform: Transform;
  /** Écran MJ uniquement : */
  gm?: {
    selectedId: string | null;
    onSelect: (id: string | null) => void;
    onTokenMove: (id: string, col: number, row: number) => void;
    onTransformChange: (t: Transform) => void;
    tvScreen: ScreenSize; // taille de la télé, pour dessiner son cadre
    onViewMove: (cx: number, cy: number) => void;
  };
}

/** Charge une image HTML pour Konva. */
function useHtmlImage(url: string | undefined) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!url) {
      setImg(null);
      return;
    }
    const i = new window.Image();
    i.onload = () => setImg(i);
    i.src = url;
    return () => {
      i.onload = null;
    };
  }, [url]);
  return img;
}

export function Board({ scene, width, height, transform, gm }: BoardProps) {
  const mapImg = useHtmlImage(scene.map?.url);
  const { width: mapW, height: mapH } = sceneSize(scene);
  const { grid } = scene;

  // Zoom à la molette, centré sur la souris (MJ).
  const onWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    if (!gm) return;
    e.evt.preventDefault();
    const stage = e.target.getStage()!;
    const pointer = stage.getPointerPosition()!;
    const factor = e.evt.deltaY < 0 ? 1.1 : 1 / 1.1;
    const scale = Math.min(8, Math.max(0.05, transform.scale * factor));
    const mx = (pointer.x - transform.x) / transform.scale;
    const my = (pointer.y - transform.y) / transform.scale;
    gm.onTransformChange({ scale, x: pointer.x - mx * scale, y: pointer.y - my * scale });
  };

  return (
    <Stage
      width={width}
      height={height}
      x={transform.x}
      y={transform.y}
      scaleX={transform.scale}
      scaleY={transform.scale}
      draggable={!!gm}
      onWheel={onWheel}
      onDragEnd={(e) => {
        if (gm && e.target === e.target.getStage()) {
          gm.onTransformChange({ ...transform, x: e.target.x(), y: e.target.y() });
        }
      }}
      onMouseDown={(e) => {
        if (gm && (e.target === e.target.getStage() || e.target.name() === 'map')) gm.onSelect(null);
      }}
    >
      <Layer>
        {mapImg ? (
          <KImage name="map" image={mapImg} width={mapW} height={mapH} />
        ) : (
          <Rect name="map" width={mapW} height={mapH} fill="#3a3f35" />
        )}
        {grid.visible && <GridLines grid={grid} width={mapW} height={mapH} thick={!gm} />}
      </Layer>
      <Layer>
        {scene.tokens.map((t) => (
          <TokenView
            key={t.id}
            token={t}
            grid={grid}
            selected={gm?.selectedId === t.id}
            gm={gm}
          />
        ))}
      </Layer>
      {gm && <TvFrame scene={scene} screen={gm.tvScreen} scale={transform.scale} onMove={gm.onViewMove} />}
    </Stage>
  );
}

function GridLines({ grid, width, height, thick }: { grid: Grid; width: number; height: number; thick: boolean }) {
  return (
    <Shape
      listening={false}
      stroke={grid.color}
      opacity={grid.opacity}
      strokeWidth={thick ? 2 : 1}
      strokeScaleEnabled={false}
      sceneFunc={(ctx, shape) => {
        const s = Math.max(4, grid.size);
        const startX = ((grid.offsetX % s) + s) % s;
        const startY = ((grid.offsetY % s) + s) % s;
        ctx.beginPath();
        for (let x = startX; x <= width; x += s) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
        }
        for (let y = startY; y <= height; y += s) {
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
        }
        ctx.strokeShape(shape);
      }}
    />
  );
}

function TokenView({
  token,
  grid,
  selected,
  gm,
}: {
  token: Token;
  grid: Grid;
  selected: boolean;
  gm: BoardProps['gm'];
}) {
  const img = useHtmlImage(token.imageUrl);
  const s = grid.size * token.size;
  const r = (s / 2) * 0.88;
  const x = grid.offsetX + token.col * grid.size;
  const y = grid.offsetY + token.row * grid.size;

  return (
    <Group
      x={x}
      y={y}
      opacity={token.hidden ? 0.45 : 1}
      draggable={!!gm}
      onMouseDown={(e) => {
        e.cancelBubble = true;
        gm?.onSelect(token.id);
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        // Aimantation : on arrondit à la case la plus proche.
        const col = Math.round((e.target.x() - grid.offsetX) / grid.size);
        const row = Math.round((e.target.y() - grid.offsetY) / grid.size);
        e.target.position({ x: grid.offsetX + col * grid.size, y: grid.offsetY + row * grid.size });
        gm?.onTokenMove(token.id, col, row);
      }}
    >
      {selected && <Circle x={s / 2} y={s / 2} radius={r + 6} stroke="#ffd34d" strokeWidth={4} />}
      <Circle
        x={s / 2}
        y={s / 2}
        radius={r}
        fill={token.color}
        stroke="#ffffff"
        strokeWidth={Math.max(2, s * 0.04)}
        dash={token.hidden ? [8, 6] : undefined}
        shadowColor="#000"
        shadowBlur={8}
        shadowOpacity={0.6}
      />
      {img && (
        <Group
          clipFunc={(ctx) => {
            ctx.arc(s / 2, s / 2, r - 2, 0, Math.PI * 2);
          }}
        >
          <KImage image={img} x={s / 2 - r} y={s / 2 - r} width={r * 2} height={r * 2} />
        </Group>
      )}
      {!img && (
        <Text
          text={token.name.slice(0, 2).toUpperCase()}
          width={s}
          height={s}
          align="center"
          verticalAlign="middle"
          fontSize={s * 0.32}
          fontStyle="bold"
          fill="#fff"
          listening={false}
        />
      )}
      <Text
        text={token.name}
        y={s - 2}
        width={s}
        align="center"
        fontSize={Math.max(12, grid.size * 0.22)}
        fill="#fff"
        stroke="#000"
        strokeWidth={0.6}
        fillAfterStrokeEnabled
        listening={false}
      />
    </Group>
  );
}

/** Cadre jaune sur l'écran MJ : ce que voit la télé. On peut le déplacer. */
function TvFrame({
  scene,
  screen,
  scale,
  onMove,
}: {
  scene: Scene;
  screen: ScreenSize;
  scale: number;
  onMove: (cx: number, cy: number) => void;
}) {
  const { cx, cy, zoom } = scene.view;
  const w = screen.w / zoom;
  const h = screen.h / zoom;
  const last = useRef(0);

  const report = (node: Konva.Node, force: boolean) => {
    const now = performance.now();
    if (!force && now - last.current < 50) return; // ~20 mises à jour/s max
    last.current = now;
    onMove(Math.round(node.x() + w / 2), Math.round(node.y() + h / 2));
  };

  // Seuls le bord et l'étiquette sont « attrapables » : on peut toujours cliquer les pions dedans.
  return (
    <Layer>
      <Group
        x={cx - w / 2}
        y={cy - h / 2}
        draggable
        onMouseDown={(e) => (e.cancelBubble = true)}
        onDragMove={(e) => report(e.target, false)}
        onDragEnd={(e) => {
          e.cancelBubble = true;
          report(e.target, true);
        }}
      >
        <Rect
          width={w}
          height={h}
          stroke="#ffd34d"
          strokeWidth={3 / scale}
          hitStrokeWidth={18 / scale}
          fillEnabled={false}
          dash={[14 / scale, 8 / scale]}
        />
        <Rect width={100 / scale} height={28 / scale} fill="#ffd34d" cornerRadius={[0, 0, 6 / scale, 0]} />
        <Text
          x={8 / scale}
          y={6 / scale}
          text="📺 Télé ✥"
          fontSize={15 / scale}
          fontStyle="bold"
          fill="#1b1b1f"
          listening={false}
        />
      </Group>
    </Layer>
  );
}
