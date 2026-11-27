import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Board, type Transform } from '../board/Board';
import { uploadImage, useSync } from '../net/useSync';
import { sceneSize, type Scene, type ScreenSize } from '../shared/types';
import { GridPanel, MapPanel, PlayerScreenPanel, TokenPanel } from './panels';

const DEFAULT_TV: ScreenSize = { w: 1920, h: 1080 };

/** Taille d'un élément HTML, suivie en direct. */
function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = ref.current!;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

function fitTransform(scene: Scene, w: number, h: number): Transform {
  const { width, height } = sceneSize(scene);
  const scale = Math.min(w / width, h / height) * 0.95;
  return { scale, x: (w - width * scale) / 2, y: (h - height * scale) / 2 };
}

export function GmApp() {
  const { scene, info, connected, error, dispatch } = useSync('gm');
  const [boardRef, boardSize] = useElementSize<HTMLDivElement>();
  const [transform, setTransform] = useState<Transform | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const tvScreen = info?.playerScreens[0] ?? DEFAULT_TV;

  // Recadrer la vue MJ quand on charge une nouvelle carte.
  const mapUrl = scene?.map?.url;
  useEffect(() => {
    if (scene && boardSize.w > 0) setTransform(fitTransform(scene, boardSize.w, boardSize.h));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapUrl, boardSize.w > 0, !!scene]);

  const fitTvToMap = useCallback(() => {
    if (!scene) return;
    const { width, height } = sceneSize(scene);
    const zoom = Math.min(tvScreen.w / width, tvScreen.h / height);
    dispatch({ type: 'view/update', patch: { cx: width / 2, cy: height / 2, zoom } });
  }, [scene, tvScreen.w, tvScreen.h, dispatch]);

  const importMap = useCallback(
    async (file: File) => {
      try {
        const { url, width, height } = await uploadImage(file, 'map');
        dispatch({ type: 'map/set', map: { url, width, height } });
        const zoom = Math.min(tvScreen.w / width, tvScreen.h / height);
        dispatch({ type: 'view/update', patch: { cx: width / 2, cy: height / 2, zoom } });
      } catch (e) {
        alert(`Impossible d'importer l'image : ${(e as Error).message}`);
      }
    },
    [dispatch, tvScreen.w, tvScreen.h],
  );

  // Touche Suppr : supprimer le pion sélectionné (sauf si on tape dans un champ).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Delete' && selectedId) {
        dispatch({ type: 'token/remove', id: selectedId });
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, dispatch]);

  /** Centre de la vue MJ, en pixels de la carte (pour placer les nouveaux pions). */
  const viewCenter = () => {
    if (!transform) return { x: 0, y: 0 };
    return {
      x: (boardSize.w / 2 - transform.x) / transform.scale,
      y: (boardSize.h / 2 - transform.y) / transform.scale,
    };
  };

  return (
    <div className="gm-root">
      <aside className="sidebar">
        <header className="brand">
          <h1>Écran MJ</h1>
          <span className={connected ? 'status ok' : 'status ko'}>{connected ? 'connecté' : 'hors ligne'}</span>
        </header>
        {error && <p className="error">{error}</p>}
        {scene && (
          <>
            <PlayerScreenPanel
              scene={scene}
              info={info}
              dispatch={dispatch}
              onFit={fitTvToMap}
              selectedId={selectedId}
            />
            <MapPanel scene={scene} dispatch={dispatch} onImport={importMap} />
            <GridPanel grid={scene.grid} dispatch={dispatch} />
            <TokenPanel
              scene={scene}
              dispatch={dispatch}
              selectedId={selectedId}
              onSelect={setSelectedId}
              viewCenter={viewCenter}
            />
          </>
        )}
      </aside>

      <main
        ref={boardRef}
        className={dragOver ? 'board drag-over' : 'board'}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const file = e.dataTransfer.files[0];
          if (file?.type.startsWith('image/')) importMap(file);
        }}
      >
        {scene && transform && boardSize.w > 0 && (
          <Board
            scene={scene}
            width={boardSize.w}
            height={boardSize.h}
            transform={transform}
            gm={{
              selectedId,
              onSelect: setSelectedId,
              onTokenMove: (id, col, row) => dispatch({ type: 'token/update', id, patch: { col, row } }),
              onTransformChange: setTransform,
              tvScreen,
              onViewMove: (cx, cy) => dispatch({ type: 'view/update', patch: { cx, cy } }),
            }}
          />
        )}
        {scene && !scene.map && (
          <div className="board-hint">Glisse une image de battlemap ici, ou utilise « Importer une carte ».</div>
        )}
        {transform && (
          <button className="recenter" onClick={() => scene && setTransform(fitTransform(scene, boardSize.w, boardSize.h))}>
            Recentrer ma vue
          </button>
        )}
      </main>
    </div>
  );
}
