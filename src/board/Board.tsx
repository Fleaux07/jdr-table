import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KImage, Layer, Rect, Shape, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import { rectToPoints } from '../shared/geometry';
import { DraftLayer, FogLayer, ZoneOutlines } from './FogLayers';
import { sceneSize, type FogZone, type Grid, type Scene, type ScreenSize, type Token } from '../shared/types';

/** Outil du brouillard actif sur l'écran MJ. */
export type FogTool = 'none' | 'rect' | 'polygon' | 'toggle';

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
    // Brouillard de guerre
    fogTool: FogTool;
    fogSnap: boolean; // aligner les zones sur la grille
    selectedZoneId: string | null;
    onZoneDrawn: (kind: FogZone['kind'], points: number[]) => void;
    onZoneClick: (id: string) => void;
  };
}

/** Tracé en cours d'une zone de brouillard. */
interface Draft {
  kind: FogZone['kind'];
  points: number[]; // rect : [x0, y0] ; polygone : sommets déjà posés
  cursor: { x: number; y: number };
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
  const tool: FogTool = gm?.fogTool ?? 'none';
  const drawing = tool === 'rect' || tool === 'polygon';
  const [draft, setDraft] = useState<Draft | null>(null);

  // Changer d'outil abandonne le tracé en cours.
  useEffect(() => setDraft(null), [tool]);

  /** Position de la souris en pixels de la carte (aimantée à la grille si demandé). */
  const mapPointer = (stage: Konva.Stage) => {
    const p = stage.getRelativePointerPosition() ?? { x: 0, y: 0 };
    if (!gm?.fogSnap) return p;
    const s = grid.size;
    return {
      x: grid.offsetX + Math.round((p.x - grid.offsetX) / s) * s,
      y: grid.offsetY + Math.round((p.y - grid.offsetY) / s) * s,
    };
  };

  const finishPolygon = (pts: number[]) => {
    if (pts.length >= 6) gm?.onZoneDrawn('polygon', pts);
    setDraft(null);
  };

  // Clavier pendant un tracé : Échap annule, Entrée termine le polygone, Retour arrière enlève un point.
  useEffect(() => {
    if (!draft) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDraft(null);
      else if (e.key === 'Enter' && draft.kind === 'polygon') finishPolygon(draft.points);
      else if (e.key === 'Backspace' && draft.kind === 'polygon') {
        e.preventDefault();
        setDraft(draft.points.length <= 2 ? null : { ...draft, points: draft.points.slice(0, -2) });
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [draft]);

  // Dernier clic du polygone (pour reconnaître un vrai double-clic : rapide ET au même endroit).
  const lastClick = useRef({ t: 0, x: 0, y: 0 });

  const onDrawDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (e.evt.button !== 0) return;
    const p = mapPointer(e.target.getStage()!);
    if (tool === 'rect') {
      setDraft({ kind: 'rect', points: [p.x, p.y], cursor: p });
      return;
    }
    const near = (ax: number, ay: number, px: number) => Math.hypot(p.x - ax, p.y - ay) < px / transform.scale;
    const now = performance.now();
    const dbl = now - lastClick.current.t < 400 && near(lastClick.current.x, lastClick.current.y, 8);
    lastClick.current = { t: now, x: p.x, y: p.y };

    const pts = draft ? draft.points : [];
    // Fermer la zone : double-clic, ou clic sur le 1er point.
    if (pts.length >= 6 && (dbl || near(pts[0], pts[1], 12))) {
      finishPolygon(pts);
      return;
    }
    if (dbl) return; // 2e clic d'un double-clic trop tôt (moins de 3 coins) : on l'ignore
    const same = pts.length >= 2 && pts[pts.length - 2] === p.x && pts[pts.length - 1] === p.y;
    setDraft({ kind: 'polygon', points: same ? pts : [...pts, p.x, p.y], cursor: p });
  };

  const onDrawMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (draft) setDraft({ ...draft, cursor: mapPointer(e.target.getStage()!) });
  };

  const onDrawUp = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (!draft || draft.kind !== 'rect') return;
    const [x0, y0] = draft.points;
    const end = mapPointer(e.target.getStage()!); // position au relâchement (même sans mouvement intermédiaire)
    const w = end.x - x0;
    const h = end.y - y0;
    if (Math.abs(w) > 4 && Math.abs(h) > 4) gm?.onZoneDrawn('rect', rectToPoints(x0, y0, w, h));
    setDraft(null);
  };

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
      draggable={!!gm && !drawing}
      onWheel={onWheel}
      // Tracé des zones : événements « pointeur » (souris, stylet et tactile).
      onPointerDown={(e) => drawing && onDrawDown(e)}
      onPointerMove={onDrawMove}
      onPointerUp={onDrawUp}
      style={{ cursor: drawing ? 'crosshair' : undefined }}
      onDragEnd={(e) => {
        if (gm && e.target === e.target.getStage()) {
          gm.onTransformChange({ ...transform, x: e.target.x(), y: e.target.y() });
        }
      }}
      onMouseDown={(e) => {
        if (drawing) return;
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
      <Layer listening={!drawing}>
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
      {scene.fog.enabled && (
        <FogLayer fog={scene.fog} width={mapW} height={mapH} opacity={gm ? scene.fog.gmOpacity : 1} />
      )}
      {gm && (scene.fog.enabled || tool !== 'none') && (
        <ZoneOutlines
          zones={scene.fog.zones}
          scale={transform.scale}
          selectedId={gm.selectedZoneId}
          clickable={tool === 'toggle'}
          onClick={gm.onZoneClick}
        />
      )}
      {draft && <DraftLayer kind={draft.kind} points={draft.points} cursor={draft.cursor} scale={transform.scale} />}
      {gm && !drawing && (
        <TvFrame scene={scene} screen={gm.tvScreen} scale={transform.scale} onMove={gm.onViewMove} />
      )}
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
