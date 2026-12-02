import { useEffect, useRef, useState } from 'react';
import { Group, Image as KImage, Transformer } from 'react-konva';
import type Konva from 'konva';
import type { Decal, Grid } from '../shared/types';

/** Images des décors, chargées une fois et partagées (la même flaque peut être posée 20 fois). */
const cache = new Map<string, HTMLImageElement>();
function useDecalImage(url: string) {
  const [img, setImg] = useState<HTMLImageElement | null>(() => {
    const i = cache.get(url);
    return i?.complete && i.naturalWidth ? i : null;
  });
  useEffect(() => {
    let i = cache.get(url);
    if (!i) {
      i = new window.Image();
      i.src = url;
      cache.set(url, i);
    }
    if (i.complete && i.naturalWidth) setImg(i);
    else {
      const el = i;
      const onLoad = () => setImg(el);
      el.addEventListener('load', onLoad, { once: true });
      return () => el.removeEventListener('load', onLoad);
    }
  }, [url]);
  return img;
}

export interface DecalEditing {
  selectedId: string | null;
  onSelect: (id: string) => void;
  onChange: (id: string, patch: Partial<Omit<Decal, 'id'>>) => void;
}

function DecalView({ decal, grid, editing }: { decal: Decal; grid: Grid; editing?: DecalEditing }) {
  const img = useDecalImage(decal.imageUrl);
  if (!img) return null;
  const w = decal.size * grid.size;
  const h = (w * img.naturalHeight) / (img.naturalWidth || 1);
  return (
    <KImage
      id={`decal-${decal.id}`}
      image={img}
      x={decal.x}
      y={decal.y}
      width={w}
      height={h}
      offsetX={w / 2}
      offsetY={h / 2}
      rotation={decal.rotation}
      opacity={decal.opacity}
      globalCompositeOperation={decal.blend === 'normal' ? 'source-over' : 'multiply'}
      listening={!!editing}
      draggable={!!editing}
      onMouseDown={(e) => {
        if (!editing || e.evt.button !== 0) return;
        e.cancelBubble = true; // pas de pose d'un nouveau décor, pas de déplacement de la carte
        editing.onSelect(decal.id);
      }}
      onDragStart={() => editing?.onSelect(decal.id)}
      onDragEnd={(e) => editing?.onChange(decal.id, { x: e.target.x(), y: e.target.y() })}
      onTransformEnd={(e) => {
        const n = e.target;
        const k = Math.abs(n.scaleX());
        n.scaleX(1);
        n.scaleY(1);
        editing?.onChange(decal.id, {
          x: n.x(),
          y: n.y(),
          rotation: Math.round(n.rotation()),
          size: Math.max(0.2, Math.round(decal.size * k * 100) / 100),
        });
      }}
    />
  );
}

/**
 * Décors posés sur la carte (sang, brûlures…), entre la carte et les pions.
 * À placer DANS le calque de la carte : chaque calque Konva est un canvas à part, et le mode « multiply »
 * ne se mélange qu'avec ce qui est déjà dessiné dans le même canvas (sinon le fond blanc resterait visible).
 * Écran MJ, outil Décors actif : clic pour sélectionner, glisser pour déplacer, poignées pour tourner et agrandir.
 */
export function Decals({ decals, grid, scale, editing }: { decals: Decal[]; grid: Grid; scale: number; editing?: DecalEditing }) {
  const tr = useRef<Konva.Transformer>(null);
  const selectedId = editing?.selectedId ?? null;

  // Les poignées suivent le décor sélectionné (y compris quand son image finit de charger).
  useEffect(() => {
    const t = tr.current;
    if (!t) return;
    const node = selectedId ? t.getStage()?.findOne(`#decal-${selectedId}`) : undefined;
    t.nodes(node ? [node] : []);
    t.getLayer()?.batchDraw();
  });

  if (decals.length === 0 && !editing) return null;
  return (
    <Group listening={!!editing}>
      {decals.map((d) => (
        <DecalView key={d.id} decal={d} grid={grid} editing={editing} />
      ))}
      {editing && (
        <Transformer
          ref={tr}
          keepRatio
          enabledAnchors={['top-left', 'top-right', 'bottom-left', 'bottom-right']}
          rotationSnaps={[0, 45, 90, 135, 180, 225, 270, 315]}
          rotationSnapTolerance={4}
          anchorSize={10}
          borderStroke="#e2b24a"
          anchorStroke="#e2b24a"
          borderDash={[6 / scale, 4 / scale]}
          ignoreStroke
          boundBoxFunc={(oldBox, box) => (Math.abs(box.width) < 10 ? oldBox : box)}
        />
      )}
    </Group>
  );
}
