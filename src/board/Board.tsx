import { useEffect, useRef, useState } from 'react';
import { Circle, Group, Image as KImage, Layer, Rect, Shape, Stage, Text } from 'react-konva';
import type Konva from 'konva';
import { cellAt, rectToPoints, visibleThroughFog } from '../shared/geometry';
import { DraftLayer, FogLayer, ZoneOutlines } from './FogLayers';
import { RulerLayer } from './RulerLayer';
import { FxLayer, type ActiveFx } from './FxLayer';
import { CastLayer } from './CastLayer';
import { Decals, type DecalEditing } from './Decals';
import { isVideoUrl } from '../net/useSync';
import { isDead, stateIcon, sceneSize, type CastVisual, type Cell, type FogZone, type Grid, type Ruler, type Scene, type ScreenSize, type Token } from '../shared/types';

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
  /** Règle à afficher (celle du MJ, en direct sur les deux écrans). */
  ruler?: Ruler | null;
  /** Effets visuels en cours (halo d'un sort…). */
  effects?: ActiveFx[];
  /** Sort lancé par un joueur : cercle de portée, lettres des cibles, visée. */
  castVisuals?: CastVisual[];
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
    // Règle
    rulerActive: boolean;
    /** Nouvelle règle ; final = la mesure est terminée (bouton relâché / pion lâché). */
    onRulerChange: (ruler: Ruler | null, final?: boolean, secret?: boolean) => void;
    // Fiche du pion (double-clic)
    onOpenSheet: (tokenId: string) => void;
    // Lancer un sort : on attend le clic sur la cible
    targeting: boolean;
    onTokenTarget: (tokenId: string) => void;
    // Décors (sang, brûlures…) : outil actif, sélection, pose d'un décor au clic
    decalTool: boolean;
    decalEditing: DecalEditing;
    onDecalDeselect: () => void;
    onDecalPlace: (x: number, y: number) => void;
    // Explosion armée (outil Effets) : le prochain clic sur la carte la déclenche
    fxArmed: boolean;
    onFxPlace: (x: number, y: number) => void;
  };
}

/** Tracé en cours d'une zone de brouillard. */
interface Draft {
  kind: FogZone['kind'];
  points: number[]; // rect : [x0, y0] ; polygone : sommets déjà posés
  cursor: { x: number; y: number };
}

/** Charge l'image (ou la vidéo en boucle, sans son) de la carte pour Konva. */
function useHtmlImage(url: string | undefined) {
  const [img, setImg] = useState<HTMLImageElement | HTMLVideoElement | null>(null);
  useEffect(() => {
    if (!url) {
      setImg(null);
      return;
    }
    if (isVideoUrl(url)) {
      const v = document.createElement('video');
      v.muted = true;
      v.loop = true;
      v.playsInline = true;
      v.autoplay = true;
      v.preload = 'auto';
      v.onloadeddata = () => {
        setImg(v);
        void v.play().catch(() => {});
      };
      v.src = url;
      return () => {
        v.onloadeddata = null;
        v.pause();
        v.removeAttribute('src');
        v.load();
      };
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

export function Board({ scene, width, height, transform, ruler, effects = [], castVisuals = [], gm }: BoardProps) {
  const mapImg = useHtmlImage(scene.map?.url);
  // Carte vidéo : la couche de la carte est redessinée à chaque image.
  const mapLayer = useRef<Konva.Layer>(null);
  const isVideo = typeof HTMLVideoElement !== 'undefined' && mapImg instanceof HTMLVideoElement;
  useEffect(() => {
    if (!isVideo || !mapLayer.current) return;
    let raf = 0;
    const tick = () => {
      mapLayer.current?.batchDraw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isVideo, mapImg]);
  const { width: mapW, height: mapH } = sceneSize(scene);
  const { grid } = scene;
  const tool: FogTool = gm?.fogTool ?? 'none';
  const drawing = tool === 'rect' || tool === 'polygon';
  const rulerActive = !!gm?.rulerActive;
  const decalTool = !!gm?.decalTool;
  const busy = drawing || rulerActive; // un outil utilise la souris : pas de déplacement de carte ni de pion
  const [draft, setDraft] = useState<Draft | null>(null);

  // ---------------------------------------------------------------- règle
  const measuring = useRef(false);
  const rulerRef = useRef(ruler);
  rulerRef.current = ruler;

  const pointerCell = (stage: Konva.Stage): Cell => {
    const p = stage.getRelativePointerPosition() ?? { x: 0, y: 0 };
    return cellAt(grid, p.x, p.y);
  };
  // Toujours la version à jour des callbacks du MJ (le raccourci clavier est installé une seule fois).
  const gmRef = useRef(gm);
  gmRef.current = gm;
  const setRuler = (points: Cell[], final = false) => gmRef.current?.onRulerChange({ points }, final);

  const rulerDown = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (e.evt.button !== 0) return;
    const c = pointerCell(e.target.getStage()!);
    measuring.current = true;
    setRuler([c, c]);
  };
  const rulerMove = (e: Konva.KonvaEventObject<PointerEvent>) => {
    const r = rulerRef.current;
    if (!measuring.current || !r) return;
    const c = pointerCell(e.target.getStage()!);
    const last = r.points[r.points.length - 1];
    if (c[0] !== last[0] || c[1] !== last[1]) setRuler([...r.points.slice(0, -1), c]);
  };
  const rulerUp = (e: Konva.KonvaEventObject<PointerEvent>) => {
    if (!measuring.current || e.evt.button !== 0) return;
    measuring.current = false;
    if (rulerRef.current) setRuler(rulerRef.current.points, true);
  };
  /** Point de passage : on fige la position actuelle et on continue depuis là. */
  const addWaypoint = () => {
    const r = rulerRef.current;
    if (!measuring.current || !r) return;
    const last = r.points[r.points.length - 1];
    const prev = r.points[r.points.length - 2];
    if (prev && prev[0] === last[0] && prev[1] === last[1]) return; // pas deux fois au même endroit
    setRuler([...r.points, last]);
  };

  // Clavier de la règle : Espace = point de passage, Retour arrière = retirer, Échap = effacer.
  useEffect(() => {
    if (!rulerActive) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      const r = rulerRef.current;
      if (e.key === ' ' && measuring.current) {
        e.preventDefault();
        addWaypoint();
      } else if (e.key === 'Backspace' && r && r.points.length > 2) {
        e.preventDefault();
        setRuler([...r.points.slice(0, -2), r.points[r.points.length - 1]]);
      } else if (e.key === 'Escape' && r) {
        measuring.current = false;
        gmRef.current?.onRulerChange(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rulerActive]);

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
      draggable={!!gm && !busy}
      onWheel={onWheel}
      // Tracé des zones : événements « pointeur » (souris, stylet et tactile).
      onPointerDown={(e) => (drawing ? onDrawDown(e) : rulerActive && rulerDown(e))}
      onPointerMove={(e) => (drawing ? onDrawMove(e) : rulerMove(e))}
      onPointerUp={(e) => (drawing ? onDrawUp(e) : rulerUp(e))}
      onContextMenu={(e) => gm && e.evt.preventDefault()}
      style={{ cursor: busy || gm?.targeting || decalTool || gm?.fxArmed ? 'crosshair' : undefined }}
      onDragEnd={(e) => {
        if (gm && e.target === e.target.getStage()) {
          gm.onTransformChange({ ...transform, x: e.target.x(), y: e.target.y() });
        }
      }}
      onMouseDown={(e) => {
        // Clic droit pendant une mesure = point de passage (comme dans Foundry).
        if (rulerActive && e.evt.button === 2) return addWaypoint();
        if (busy) return;
        if (gm && (e.target === e.target.getStage() || e.target.name() === 'map')) {
          gm.onSelect(null);
          if (decalTool) gm.onDecalDeselect();
        }
      }}
      onClick={(e) => {
        if (!gm || busy || e.evt.button !== 0) return;
        // Explosion armée : n'importe où, même sur un pion.
        if (gm.fxArmed) {
          const p = e.target.getStage()!.getRelativePointerPosition();
          if (p) gm.onFxPlace(p.x, p.y);
          return;
        }
        // Outil Décors : un clic sur la carte (pas un glisser) pose le décor choisi.
        if (!decalTool) return;
        if (e.target !== e.target.getStage() && e.target.name() !== 'map') return;
        const p = e.target.getStage()!.getRelativePointerPosition();
        if (p) gm.onDecalPlace(p.x, p.y);
      }}
    >
      <Layer ref={mapLayer} listening={true}>
        {mapImg ? (
          <KImage name="map" image={mapImg} width={mapW} height={mapH} />
        ) : (
          <Rect name="map" width={mapW} height={mapH} fill="#3a3f35" />
        )}
      </Layer>
      <Layer>
        {grid.visible && <GridLines grid={grid} width={mapW} height={mapH} thick={!gm} />}
        <Decals
          decals={scene.decals ?? []}
          grid={grid}
          scale={transform.scale}
          editing={decalTool && !busy ? gm?.decalEditing : undefined}
        />
      </Layer>
      {/* Outil Décors : les pions laissent passer les clics (on peut attraper une flaque sous un pion). */}
      <Layer listening={!busy && !decalTool}>
        {scene.tokens.map((t) => (
          <TokenView
            key={t.id}
            token={t}
            grid={grid}
            selected={gm?.selectedId === t.id}
            active={scene.combat?.phase === 'combat' && scene.combat.currentId === t.id}
            secret={t.hidden || !visibleThroughFog(scene, t)}
            scale={transform.scale}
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
      <CastLayer visuals={castVisuals} tokens={scene.tokens} grid={grid} scale={transform.scale} />
      <FxLayer effects={effects} tokens={scene.tokens} grid={grid} scale={transform.scale} showLabel={!!gm} />
      {ruler && <RulerLayer ruler={ruler} grid={grid} scale={transform.scale} big={!gm} />}
      {gm && !busy && (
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
  active,
  secret,
  scale,
  gm,
}: {
  token: Token;
  grid: Grid;
  selected: boolean;
  active: boolean; // combat : c'est son tour
  secret: boolean; // invisible pour les joueurs (caché ou dans le brouillard)
  scale: number; // zoom actuel (pour garder la barre de vie lisible)
  gm: BoardProps['gm'];
}) {
  const img = useHtmlImage(token.imageUrl);
  const s = grid.size * token.size;
  const r = (s / 2) * 0.88;
  const dead = isDead(token);
  const x = grid.offsetX + token.col * grid.size;
  const y = grid.offsetY + token.row * grid.size;
  const lastCell = useRef<Cell>([token.col, token.row]);

  /** Case (coin haut-gauche) où le pion tombera si on le lâche ici. */
  const snapped = (node: Konva.Node): Cell => [
    Math.round((node.x() - grid.offsetX) / grid.size),
    Math.round((node.y() - grid.offsetY) / grid.size),
  ];

  return (
    <Group
      x={x}
      y={y}
      opacity={token.hidden ? 0.45 : 1}
      draggable={!!gm && !gm.targeting}
      onMouseDown={(e) => {
        e.cancelBubble = true;
        if (gm?.targeting) return gm.onTokenTarget(token.id);
        gm?.onSelect(token.id);
      }}
      onDblClick={(e) => {
        e.cancelBubble = true;
        gm?.onOpenSheet(token.id);
      }}
      onDragStart={() => {
        lastCell.current = [token.col, token.row];
      }}
      // Pendant le déplacement, une règle montre la distance parcourue (comme dans Foundry).
      onDragMove={(e) => {
        const c = snapped(e.target);
        if (c[0] === lastCell.current[0] && c[1] === lastCell.current[1]) return;
        lastCell.current = c;
        gm?.onRulerChange({ points: [[token.col, token.row], c] }, false, secret);
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        // Aimantation : on arrondit à la case la plus proche.
        const [col, row] = snapped(e.target);
        e.target.position({ x: grid.offsetX + col * grid.size, y: grid.offsetY + row * grid.size });
        gm?.onTokenMove(token.id, col, row);
        gm?.onRulerChange({ points: [[token.col, token.row], [col, row]] }, true, secret);
      }}
    >
      {active && (
        <Circle
          x={s / 2}
          y={s / 2}
          radius={r + (selected ? 13 : 7)}
          stroke="#ff7a2f"
          strokeWidth={Math.max(4, s * 0.07)}
          dash={[s * 0.18, s * 0.08]}
          shadowColor="#ff7a2f"
          shadowBlur={14}
        />
      )}
      {selected && <Circle x={s / 2} y={s / 2} radius={r + 6} stroke="#ffd34d" strokeWidth={4} />}
      {gm ? token.hpMax != null && <HpBar hp={gmHp(token)} width={s} scale={scale} /> : token.tvHp && <HpBar hp={token.tvHp} width={s} scale={scale} />}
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
      {dead && <DeadMark size={s} r={r} />}
      <StateBadges token={token} size={s} scale={scale} />
      {!img && !dead && (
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
        // Le nom peut déborder de la case : sur une seule ligne, centré sous le pion.
        x={-s * 2}
        y={s - 2}
        width={s * 5}
        align="center"
        wrap="none"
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

/**
 * Monstre mort : léger voile sombre sur le pion + tête de mort au centre.
 * Dessinée en formes (pas d'emoji) pour s'afficher pareil sur toutes les télés.
 */
function DeadMark({ size, r }: { size: number; r: number }) {
  const k = r * 0.62; // taille de la tête de mort
  const bone = '#ece6da';
  const hole = '#1b1b1f';
  return (
    <Group x={size / 2} y={size / 2} listening={false}>
      {/* Voile */}
      <Circle radius={r} fill="#000" opacity={0.5} />
      <Group opacity={0.92} shadowColor="#000" shadowBlur={6} shadowOpacity={0.8}>
        {/* Crâne + mâchoire */}
        <Circle y={-k * 0.12} radius={k * 0.62} fill={bone} />
        <Rect x={-k * 0.36} y={k * 0.2} width={k * 0.72} height={k * 0.42} cornerRadius={k * 0.1} fill={bone} />
        {/* Yeux */}
        <Circle x={-k * 0.24} y={-k * 0.1} radius={k * 0.15} fill={hole} />
        <Circle x={k * 0.24} y={-k * 0.1} radius={k * 0.15} fill={hole} />
        {/* Nez */}
        <Shape
          fill={hole}
          sceneFunc={(ctx, shape) => {
            ctx.beginPath();
            ctx.moveTo(0, k * 0.08);
            ctx.lineTo(-k * 0.08, k * 0.24);
            ctx.lineTo(k * 0.08, k * 0.24);
            ctx.closePath();
            ctx.fillShape(shape);
          }}
        />
        {/* Dents */}
        {[-0.18, 0, 0.18].map((dx) => (
          <Rect key={dx} x={k * dx - k * 0.012} y={k * 0.36} width={k * 0.024} height={k * 0.24} fill={hole} />
        ))}
      </Group>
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

/** Barre de vie vue par le MJ : toujours avec les chiffres. */
function gmHp(token: Token): NonNullable<Token['tvHp']> {
  const max = token.hpMax ?? 1;
  const cur = token.hpCurrent ?? max;
  const temp = token.hpTemp ?? 0;
  return { ratio: cur / max, temp: temp / max, text: `${cur}/${max}${temp > 0 ? ` +${temp}` : ''}` };
}

/**
 * Barre de vie au-dessus d'un pion. Écran MJ : toujours. Télé : seulement les pions que le MJ a choisis (⚙️) ;
 * le serveur n'envoie alors que la proportion, et les chiffres si le MJ les montre.
 */
function HpBar({ hp, width, scale }: { hp: NonNullable<Token['tvHp']>; width: number; scale: number }) {
  const ratio = Math.max(0, Math.min(1, hp.ratio));
  // Taille minimale À L'ÉCRAN (en pixels), pour rester lisible même sur une carte à petites cases.
  const w = Math.max(width * 0.9, 40 / scale);
  const h = Math.max(width * 0.11, 6 / scale);
  const x = (width - w) / 2;
  const y = -h - Math.max(width * 0.04, 2 / scale);
  const color = ratio > 0.5 ? '#4caf6a' : ratio > 0.25 ? '#e0a43c' : '#d9534f';
  const font = Math.max(h * 1.15, 12 / scale);
  return (
    <Group x={x} y={y} listening={false}>
      <Rect width={w} height={h} fill="rgba(0,0,0,0.7)" stroke="#000" strokeWidth={1} cornerRadius={h / 2} />
      {ratio > 0 && <Rect width={w * ratio} height={h} fill={color} cornerRadius={h / 2} />}
      {hp.temp > 0 && (
        <Rect width={Math.min(w, w * hp.temp)} height={h * 0.4} y={h * 0.6} fill="#5aa9e6" cornerRadius={h / 4} />
      )}
      {hp.text && (
        <Text
          text={hp.text}
          width={w}
          y={-font - 1}
          align="center"
          fontSize={font}
          fontStyle="bold"
          fill={ratio === 0 ? '#ff6b6b' : '#fff'}
          stroke="#000"
          strokeWidth={font * 0.12}
          fillAfterStrokeEnabled
        />
      )}
    </Group>
  );
}

/** États du pion (à terre, charmé…) : petites pastilles en bas du pion, ici et à la télé. */
function StateBadges({ token, size, scale }: { token: Token; size: number; scale: number }) {
  const icons = (token.states ?? token.conditions ?? []).map(stateIcon).filter((i): i is NonNullable<typeof i> => !!i && i !== '💀');
  if (icons.length === 0) return null;
  const b = Math.max(size * 0.3, 14 / scale); // diamètre d'une pastille
  const perRow = Math.max(1, Math.floor((size * 1.2) / b));
  return (
    <Group listening={false}>
      {icons.map((icon, i) => {
        const row = Math.floor(i / perRow);
        const inRow = Math.min(perRow, icons.length - row * perRow);
        const cx = size / 2 + (i % perRow - (inRow - 1) / 2) * b;
        const cy = size - b * 0.35 + row * b;
        return (
          <Group key={i} x={cx} y={cy}>
            <Circle radius={b / 2} fill="#1b1b1fdd" stroke="#ffffff" strokeWidth={Math.max(1, b * 0.06)} />
            <Text text={icon} x={-b / 2} y={-b * 0.32} width={b} align="center" fontSize={b * 0.62} />
          </Group>
        );
      })}
    </Group>
  );
}
