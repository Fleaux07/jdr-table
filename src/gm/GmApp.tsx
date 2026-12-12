import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Board, type FogTool, type Transform } from '../board/Board';
import { uploadImage, useSync } from '../net/useSync';
import { DEFAULT_SCENE_NAME, sceneSize, type FogZone, type Ruler, type Scene, type ScreenSize, type Spell, type Token, type TokenTemplate } from '../shared/types';
import { CastCards } from './CastCards';
import { CombatAlerts } from './CombatAlerts';
import { CombatPanel } from './CombatPanel';
import { CharacterSheet } from './CharacterSheet';
import { CharactersPanel } from './CharactersPanel';
import { FogPanel } from './FogPanel';
import { GridPanel, MapPanel, PlayerScreenPanel, TokenPanel } from './panels';
import { SceneBar } from './SceneBar';
import { SceneBrowser } from './SceneBrowser';
import { SettingsModal } from './SettingsModal';
import { SpellCompendium } from './SpellCompendium';
import { ItemCompendium } from './ItemCompendium';
import { TokenLibrary } from './TokenLibrary';
import { StatSheet } from './StatSheet';
import { MonsterCompendium } from './MonsterCompendium';
import { Toolbox, type GmTool } from './Toolbox';
import { DecalPanel, type DecalBrush } from './DecalPanel';
import { ExplosionPanel, type ExplosionBrush } from './ExplosionPanel';
import { EXPLOSION_SPRITE } from '../shared/types';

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
  const {
    scene, info, templates, effects, qr, characterEvent, casts, castVisuals, gmSettings, setGmSettings,
    combatAlerts, connected, error, dispatch, saveState, saveNow, sendRuler, castFx, showQr, send,
  } = useSync('gm');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [compendiumOpen, setCompendiumOpen] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  const [monstersOpen, setMonstersOpen] = useState(false);
  const [browserOpen, setBrowserOpen] = useState(false);
  const [boardRef, boardSize] = useElementSize<HTMLDivElement>();
  const [transform, setTransform] = useState<Transform | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Fiche ouverte (volet à droite du plateau) : celle d'un pion de la carte affichée.
  const [sheetTokenId, setSheetTokenId] = useState<string | null>(null);
  const sheetToken = scene?.tokens.find((t) => t.id === sheetTokenId) ?? null;
  // Fiche d'un personnage joueur ouverte (depuis « Personnages » ou en double-cliquant sur son pion).
  const [sheetCharacterId, setSheetCharacterId] = useState<string | null>(null);
  const openSheet = (id: string) => {
    setSelectedId(id);
    const token = scene?.tokens.find((t) => t.id === id);
    if (token?.characterId) {
      setSheetTokenId(null);
      setSheetCharacterId(token.characterId);
    } else {
      setSheetCharacterId(null);
      setSheetTokenId(id);
    }
  };
  const openCharacter = (id: string | null) => {
    setSheetTokenId(null);
    setSheetCharacterId(id);
  };

  // Lancer un sort : « ✨ Lancer » sur la fiche du sort, puis clic sur le pion ciblé.
  const [casting, setCasting] = useState<Spell | null>(null);
  const castOn = (tokenId: string) => {
    if (!casting) return;
    castFx(
      {
        id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2),
        kind: casting.fx,
        color: casting.fxColor || '#5be37d',
        tokenId,
        label: casting.name,
        soundUrl: casting.soundUrl ?? null,
      },
      true,
    );
    setCasting(null);
    // On laisse voir l'effet (fiche fermée) et on sélectionne la cible : ses PV sont dans « Pion sélectionné ».
    setSheetTokenId(null);
    setSelectedId(tokenId);
  };
  // Attaque d'un monstre (fiche du pion) : la cible peut se choisir d'un clic sur un pion de la carte.
  const [targetPick, setTargetPick] = useState<((tokenId: string) => void) | null>(null);
  const pickTarget = useCallback((cb: ((tokenId: string) => void) | null) => setTargetPick(() => cb), []);
  const [dragOver, setDragOver] = useState(false);
  // Brouillard : outil actif, aimantation, zone sélectionnée (réglages d'écran, non enregistrés)
  const [fogTool, setFogToolState] = useState<FogTool>('none');

  // Outils de droite (règle…). Un seul outil « souris » à la fois : choisir la règle range l'outil de brouillard.
  const [tool, setToolState] = useState<GmTool>('select');
  const setTool = (t: GmTool) => {
    setToolState(t);
    if (t !== 'effects') setExplosion((b) => ({ ...b, armed: false }));
    if (t !== 'select') setFogToolState('none');
  };
  const setFogTool = (t: FogTool) => {
    setFogToolState(t);
    if (t !== 'none') setToolState('select');
  };

  // Règle : affichée ici et (sauf si secrète) envoyée à la télé ; effacée 3 s après la fin de la mesure.
  const [ruler, setRuler] = useState<Ruler | null>(null);
  const [rulerShared, setRulerShared] = useState(true);
  const rulerClear = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onRulerChange = (r: Ruler | null, final = false, secret = false) => {
    if (rulerClear.current) clearTimeout(rulerClear.current);
    setRuler(r);
    sendRuler(secret ? null : r, rulerShared);
    if (final && r) {
      rulerClear.current = setTimeout(() => {
        setRuler(null);
        sendRuler(null, rulerShared);
      }, 3000);
    }
  };
  // Explosion posée par le MJ (outil Effets)
  const [explosion, setExplosion] = useState<ExplosionBrush>({ armed: false, size: 3, shared: true });
  const explodeAt = (x: number, y: number) =>
    castFx(
      {
        id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2),
        kind: 'explosion',
        color: '#ff8a3d',
        tokenId: '',
        at: { x, y },
        size: explosion.size,
        sprite: EXPLOSION_SPRITE,
      },
      explosion.shared,
    );
  // Décors (sang, brûlures…) : image choisie, taille, décor sélectionné
  const [decalBrush, setDecalBrush] = useState<DecalBrush>({ image: null, size: 2, randomRotation: true });
  const [selectedDecalId, setSelectedDecalId] = useState<string | null>(null);
  const placeDecal = (x: number, y: number) => {
    const img = decalBrush.image;
    if (!img) return;
    const id = crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
    dispatch({
      type: 'decal/add',
      decal: {
        id,
        imageUrl: img.url,
        x,
        y,
        size: decalBrush.size,
        rotation: decalBrush.randomRotation ? Math.round(Math.random() * 360) : 0,
        opacity: 1,
        blend: 'multiply',
      },
    });
    setSelectedDecalId(id);
  };
  const [fogSnap, setFogSnap] = useState(true);
  const [selectedZoneId, setSelectedZoneId] = useState<string | null>(null);

  const addZone = (kind: FogZone['kind'], points: number[]) => {
    if (!scene) return;
    const zone: FogZone = {
      id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2),
      name: `Zone ${scene.fog.zones.length + 1}`,
      kind,
      points,
      revealed: false,
    };
    dispatch({ type: 'fog/zone-add', zone });
    setSelectedZoneId(zone.id);
  };

  const toggleZone = (id: string) => {
    const z = scene?.fog.zones.find((zone) => zone.id === id);
    if (!z) return;
    dispatch({ type: 'fog/zone-update', id, patch: { revealed: !z.revealed } });
    setSelectedZoneId(id);
  };

  const tvScreen = info?.playerScreens[0] ?? DEFAULT_TV;

  // Recadrer la vue MJ quand on change de carte ou d'image.
  const mapUrl = scene?.map?.url;
  const sceneId = scene?.id;
  useEffect(() => {
    if (scene && boardSize.w > 0) setTransform(fitTransform(scene, boardSize.w, boardSize.h));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapUrl, sceneId, boardSize.w > 0, !!scene]);

  // Combat : à chaque nouveau tour, le pion qui joue est sélectionné (ses PV dans « Pion sélectionné »).
  const currentTurnId = scene?.combat?.phase === 'combat' ? scene.combat.currentId : null;
  const turnKey = currentTurnId && `${currentTurnId}|${scene?.combat?.round}`;
  useEffect(() => {
    if (currentTurnId) setSelectedId(currentTurnId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnKey]);

  // Une autre carte est chargée : le pion sélectionné n'existe plus.
  useEffect(() => {
    setSelectedId(null);
    setSelectedZoneId(null);
    setSelectedDecalId(null);
    setFogToolState('none');
    setRuler(null);
  }, [sceneId]);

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
        // Carte encore sans nom : on lui donne celui du fichier (« Taverne du Poney.jpg » → « Taverne du Poney »).
        if (scene && !scene.map && scene.name === DEFAULT_SCENE_NAME) {
          const name = file.name.replace(/.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
          if (name) dispatch({ type: 'scene/rename', name });
        }
        const zoom = Math.min(tvScreen.w / width, tvScreen.h / height);
        dispatch({ type: 'view/update', patch: { cx: width / 2, cy: height / 2, zoom } });
      } catch (e) {
        alert(`Impossible d'importer l'image : ${(e as Error).message}`);
      }
    },
    [dispatch, tvScreen.w, tvScreen.h, scene],
  );

  // Raccourcis : Ctrl+O = mes cartes, Ctrl+S = enregistrer, Suppr = supprimer le pion sélectionné.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.key.toLowerCase() === 'o') {
        e.preventDefault();
        setBrowserOpen(true);
        return;
      }
      if (e.ctrlKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveNow();
        return;
      }
      const tag = (e.target as HTMLElement).tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (!e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'r') setTool(tool === 'ruler' ? 'select' : 'ruler');
      if (!e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'e') setTool(tool === 'effects' ? 'select' : 'effects');
      if (!e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'd') setTool(tool === 'decals' ? 'select' : 'decals');
      if (!e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'v') setTool('select');
      if (e.key === 'Escape') {
        if (explosion.armed) setExplosion({ ...explosion, armed: false });
        else if (casting) setCasting(null);
        else if (targetPick) targetPick(''); // '' : choix de la cible abandonné (la fiche reste ouverte)
        else {
          setSheetTokenId(null);
          setSheetCharacterId(null);
        }
      }
      if (e.key === 'Delete' && tool === 'decals' && selectedDecalId) {
        dispatch({ type: 'decal/remove', id: selectedDecalId });
        setSelectedDecalId(null);
        return;
      }
      if (e.key === 'Delete' && selectedId) {
        dispatch({ type: 'token/remove', id: selectedId });
        setSelectedId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, selectedDecalId, dispatch, saveNow, tool, casting, explosion, targetPick]);

  /** Centre de la vue MJ, en pixels de la carte (pour placer les nouveaux pions). */
  const viewCenter = () => {
    if (!transform) return { x: 0, y: 0 };
    return {
      x: (boardSize.w / 2 - transform.x) / transform.scale,
      y: (boardSize.h / 2 - transform.y) / transform.scale,
    };
  };

  /** Compendium des monstres : pose un pion relié à la fiche, sur la case libre la plus proche du centre de ma vue. */
  const placeTemplate = (tpl: TokenTemplate, hidden: boolean) => {
    if (!scene) return;
    const { x, y } = viewCenter();
    const g = scene.grid;
    const c0 = Math.floor((x - g.offsetX) / g.size);
    const r0 = Math.floor((y - g.offsetY) / g.size);
    const busy = (c: number, r: number) =>
      scene.tokens.some((t) => c < t.col + t.size && c + tpl.size > t.col && r < t.row + t.size && r + tpl.size > t.row);
    let spot = { col: c0, row: r0 };
    search: for (let d = 0; d < 12; d++) {
      for (let dc = -d; dc <= d; dc++) {
        for (let dr = -d; dr <= d; dr++) {
          if (Math.max(Math.abs(dc), Math.abs(dr)) !== d || busy(c0 + dc, r0 + dr)) continue;
          spot = { col: c0 + dc, row: r0 + dr };
          break search;
        }
      }
    }
    const token: Token = {
      id: crypto.randomUUID?.() ?? Math.random().toString(36).slice(2),
      templateId: tpl.id,
      name: tpl.name,
      color: tpl.color,
      size: tpl.size,
      imageUrl: tpl.imageUrl,
      ...spot,
      hidden,
    };
    dispatch({ type: 'token/add', token });
    setSelectedId(token.id);
  };

  return (
    <div className="gm-root">
      <aside className="sidebar">
        <header className="brand">
          <h1>Écran MJ</h1>
          <span className={connected ? 'status ok' : 'status ko'}>{connected ? 'connecté' : 'hors ligne'}</span>
          <button className="ghost settings-btn" onClick={() => setSettingsOpen(true)} title="Paramètres du MJ">
            ⚙️
          </button>
        </header>
        {error && <p className="error">{error}</p>}
        {scene && (
          <>
            <SceneBar
              scene={scene}
              dispatch={dispatch}
              saveState={saveState}
              onSave={saveNow}
              onOpenBrowser={() => setBrowserOpen(true)}
            />
            <CombatPanel scene={scene} dispatch={dispatch} selectedId={selectedId} onSelect={setSelectedId} />
            <PlayerScreenPanel
              scene={scene}
              info={info}
              dispatch={dispatch}
              onFit={fitTvToMap}
              selectedId={selectedId}
            />
            <MapPanel scene={scene} dispatch={dispatch} onImport={importMap} />
            <GridPanel grid={scene.grid} dispatch={dispatch} />
            <FogPanel
              fog={scene.fog}
              dispatch={dispatch}
              tool={fogTool}
              onTool={setFogTool}
              snap={fogSnap}
              onSnap={setFogSnap}
              selectedZoneId={selectedZoneId}
              onSelectZone={setSelectedZoneId}
            />
            <TokenPanel
              scene={scene}
              dispatch={dispatch}
              selectedId={selectedId}
              onSelect={setSelectedId}
              viewCenter={viewCenter}
              onOpenSheet={openSheet}
            />
            <TokenLibrary
              templates={templates}
              scene={scene}
              dispatch={dispatch}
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
          if (file?.type.startsWith('image/') || file?.type === 'video/mp4' || file?.type === 'video/webm') importMap(file);
        }}
      >
        {scene && transform && boardSize.w > 0 && (
          <Board
            scene={scene}
            width={boardSize.w}
            height={boardSize.h}
            transform={transform}
            ruler={ruler}
            effects={effects}
            castVisuals={castVisuals}
            gm={{
              selectedId,
              onSelect: setSelectedId,
              onTokenMove: (id, col, row) => dispatch({ type: 'token/update', id, patch: { col, row } }),
              onTransformChange: setTransform,
              tvScreen,
              onViewMove: (cx, cy) => dispatch({ type: 'view/update', patch: { cx, cy } }),
              fogTool,
              fogSnap,
              selectedZoneId,
              onZoneDrawn: addZone,
              onZoneClick: toggleZone,
              rulerActive: tool === 'ruler',
              onRulerChange,
              onOpenSheet: openSheet,
              targeting: !!casting || !!targetPick,
              onTokenTarget: (id) => (casting ? castOn(id) : targetPick?.(id)),
              decalTool: tool === 'decals',
              decalEditing: {
                selectedId: selectedDecalId,
                onSelect: setSelectedDecalId,
                onChange: (id, patch) => dispatch({ type: 'decal/update', id, patch }),
              },
              onDecalDeselect: () => setSelectedDecalId(null),
              onDecalPlace: placeDecal,
              fxArmed: tool === 'effects' && explosion.armed,
              onFxPlace: explodeAt,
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
        {/* Pendant le choix de la cible, la fiche s'efface pour libérer le plateau (elle revient après). */}
        {sheetCharacterId && !casting && (
          <CharacterSheet
            key={sheetCharacterId}
            id={sheetCharacterId}
            characterEvent={characterEvent}
            onClose={() => setSheetCharacterId(null)}
            qrShown={qr?.characterId === sheetCharacterId}
            onShowQr={showQr}
          />
        )}
        {sheetToken && !sheetCharacterId && !casting && (
          <StatSheet
            token={sheetToken}
            dispatch={dispatch}
            onClose={() => setSheetTokenId(null)}
            onCast={setCasting}
            scene={scene ?? undefined}
            castFx={castFx}
            settings={gmSettings}
            pickTarget={pickTarget}
          />
        )}
        <CastCards casts={casts} send={send} autoAc={!!gmSettings?.autoAc} />
        <CombatAlerts alerts={combatAlerts} send={send} onSelect={setSelectedId} />
        {casting && (
          <div className="cast-banner">
            ✨ <b>{casting.name}</b> : clique sur le pion ciblé
            <button onClick={() => setCasting(null)}>Annuler (Échap)</button>
          </div>
        )}
        {targetPick && !casting && (
          <div className="cast-banner">
            🎯 Clique sur le pion visé par le monstre
            <button onClick={() => targetPick('')}>Annuler (Échap)</button>
          </div>
        )}
      </main>
      {scene && (
        <Toolbox
          tool={tool}
          onTool={setTool}
          grid={scene.grid}
          dispatch={dispatch}
          rulerShared={rulerShared}
          onRulerShared={setRulerShared}
          selected={scene.tokens.find((t) => t.id === selectedId) ?? null}
          onOpenCompendium={() => setCompendiumOpen(true)}
          onOpenItems={() => setItemsOpen(true)}
          onOpenMonsters={() => setMonstersOpen(true)}
          explosionPanel={<ExplosionPanel brush={explosion} onBrush={setExplosion} />}
          decalPanel={
            <DecalPanel
              brush={decalBrush}
              onBrush={setDecalBrush}
              selected={scene.decals?.find((d) => d.id === selectedDecalId) ?? null}
              decalCount={scene.decals?.length ?? 0}
              dispatch={dispatch}
              onDeselect={() => setSelectedDecalId(null)}
            />
          }
        >
          <CharactersPanel
            openId={sheetCharacterId}
            onOpen={openCharacter}
            qr={qr}
            onShowQr={showQr}
            characterEvent={characterEvent}
            info={info}
          />
        </Toolbox>
      )}
      {browserOpen && <SceneBrowser onClose={() => setBrowserOpen(false)} />}
      {compendiumOpen && <SpellCompendium onClose={() => setCompendiumOpen(false)} />}
      {itemsOpen && <ItemCompendium onClose={() => setItemsOpen(false)} />}
      {monstersOpen && scene && <MonsterCompendium onClose={() => setMonstersOpen(false)} onPlace={placeTemplate} />}
      {settingsOpen && <SettingsModal settings={gmSettings} onChange={setGmSettings} onClose={() => setSettingsOpen(false)} />}
    </div>
  );
}
