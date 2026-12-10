import { useEffect, useRef, useState, type ReactNode } from 'react';
import QRCode from 'qrcode';
import { openDataFolder, uploadImage } from '../net/useSync';
import { HpEditor } from './HpEditor';
import type { Action, GmInfo, Grid, Scene, Token } from '../shared/types';

type Dispatch = (a: Action) => void;

export function Panel({ title, children, defaultOpen = true }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="panel" open={defaultOpen}>
      <summary>{title}</summary>
      <div className="panel-body">{children}</div>
    </details>
  );
}

function NumberField({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(+e.target.value)} />
      <input
        type="number"
        className="num"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => e.target.value !== '' && onChange(+e.target.value)}
      />
    </label>
  );
}

/** Bouton qui ouvre le sélecteur de fichier image. */
function ImagePicker({
  label,
  onFile,
  accept = 'image/png,image/jpeg,image/webp,image/gif',
}: {
  label: string;
  onFile: (f: File) => void;
  accept?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <button onClick={() => input.current?.click()}>{label}</button>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = '';
        }}
      />
    </>
  );
}

// ---------------------------------------------------------------- Écran joueurs

export function PlayerScreenPanel({
  scene,
  info,
  dispatch,
  onFit,
  selectedId,
}: {
  scene: Scene;
  info: GmInfo | null;
  dispatch: Dispatch;
  onFit: () => void;
  selectedId: string | null;
}) {
  const url = info?.playerUrls[0];
  const [qr, setQr] = useState<string | null>(null);
  useEffect(() => {
    if (url) QRCode.toDataURL(url, { margin: 1, width: 160 }).then(setQr);
  }, [url]);

  const zoom = scene.view.zoom;
  const setZoom = (z: number) => dispatch({ type: 'view/update', patch: { zoom: Math.min(8, Math.max(0.05, z)) } });
  const screens = info?.playerScreens.length ?? 0;

  const centerOnSelected = () => {
    const t = scene.tokens.find((t) => t.id === selectedId);
    if (!t) return;
    const { size, offsetX, offsetY } = scene.grid;
    dispatch({
      type: 'view/update',
      patch: { cx: offsetX + (t.col + t.size / 2) * size, cy: offsetY + (t.row + t.size / 2) * size },
    });
  };

  return (
    <Panel title="📺 Écran joueurs">
      <p className="muted">
        {screens === 0 ? 'Aucun écran joueurs connecté.' : `${screens} écran(s) joueurs connecté(s).`}
      </p>
      {url ? (
        <div className="connect">
          {qr && <img src={qr} alt="QR code de l'écran joueurs" />}
          <div>
            <p className="muted">Sur la télé (même Wi-Fi), ouvre :</p>
            {info!.playerUrls.map((u) => (
              <code key={u}>{u}</code>
            ))}
          </div>
        </div>
      ) : (
        <p className="muted">PC non connecté à un réseau : seul « Ouvrir ici » fonctionne.</p>
      )}
      <button onClick={() => window.open('/player', 'player')}>Ouvrir l'écran joueurs ici (HDMI)</button>

      <div className="row">
        <span>Zoom télé</span>
        <button onClick={() => setZoom(zoom / 1.15)}>−</button>
        <span className="num-display">{Math.round(zoom * 100)}%</span>
        <button onClick={() => setZoom(zoom * 1.15)}>+</button>
      </div>
      <div className="row">
        <button onClick={onFit}>Toute la carte</button>
        <button onClick={centerOnSelected} disabled={!selectedId}>
          Centrer sur le pion
        </button>
      </div>
      <p className="muted small">Astuce : déplace le cadre jaune « Télé » sur la carte pour choisir ce que voient les joueurs.</p>
    </Panel>
  );
}

// ---------------------------------------------------------------- Carte

export function MapPanel({
  scene,
  dispatch,
  onImport,
}: {
  scene: Scene;
  dispatch: Dispatch;
  onImport: (f: File) => void;
}) {
  return (
    <Panel title="🗺️ Carte">
      <div className="row">
        <ImagePicker label="Importer une carte" onFile={onImport} accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/webm" />
        {scene.map && <button onClick={() => dispatch({ type: 'map/set', map: null })}>Retirer</button>}
      </div>
      <button onClick={() => openDataFolder()} title="Base de données (campagne.db), images et sauvegardes">
        📁 Dossier des données
      </button>
      {scene.map && (
        <p className="muted small">
          {scene.map.width} × {scene.map.height} px
        </p>
      )}
    </Panel>
  );
}

// ---------------------------------------------------------------- Grille

export function GridPanel({ grid, dispatch }: { grid: Grid; dispatch: Dispatch }) {
  const set = (patch: Partial<Grid>) => dispatch({ type: 'grid/update', patch });
  return (
    <Panel title="▦ Grille">
      <label className="check">
        <input type="checkbox" checked={grid.visible} onChange={(e) => set({ visible: e.target.checked })} />
        Afficher la grille
      </label>
      <NumberField label="Taille case" value={grid.size} min={10} max={300} step={0.5} onChange={(size) => set({ size })} />
      <NumberField label="Décalage X" value={grid.offsetX} min={0} max={Math.ceil(grid.size)} step={0.5} onChange={(offsetX) => set({ offsetX })} />
      <NumberField label="Décalage Y" value={grid.offsetY} min={0} max={Math.ceil(grid.size)} step={0.5} onChange={(offsetY) => set({ offsetY })} />
      <NumberField label="Opacité" value={grid.opacity} min={0} max={1} step={0.05} onChange={(opacity) => set({ opacity })} />
      <label className="field">
        <span>Couleur</span>
        <input type="color" value={grid.color} onChange={(e) => set({ color: e.target.value })} />
      </label>
      <p className="muted small">Règle « Taille case » et les décalages pour coller à la grille dessinée sur la carte.</p>
    </Panel>
  );
}

// ---------------------------------------------------------------- Pions

const COLORS = ['#2f6fdf', '#2fa84f', '#d4a017', '#8e44ad', '#c0392b', '#e67e22', '#16a085', '#7f8c8d'];

function newId() {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Math.random().toString(36).slice(2);
}

export function TokenPanel({
  scene,
  dispatch,
  selectedId,
  onSelect,
  viewCenter,
  onOpenSheet,
}: {
  scene: Scene;
  dispatch: Dispatch;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  viewCenter: () => { x: number; y: number };
  onOpenSheet: (tokenId: string) => void;
}) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(1);
  const [hidden, setHidden] = useState(false);
  const selected = scene.tokens.find((t) => t.id === selectedId);

  const add = () => {
    const { x, y } = viewCenter();
    const g = scene.grid;
    const token: Token = {
      id: newId(),
      name: name.trim() || `Pion ${scene.tokens.length + 1}`,
      color,
      size,
      col: Math.floor((x - g.offsetX) / g.size),
      row: Math.floor((y - g.offsetY) / g.size),
      hidden,
    };
    dispatch({ type: 'token/add', token });
    onSelect(token.id);
    setName('');
  };

  const update = (id: string, patch: Partial<Omit<Token, 'id'>>) => dispatch({ type: 'token/update', id, patch });

  return (
    <Panel title="♟️ Pions">
      <div className="token-form">
        <input
          placeholder="Nom (ex. Gobelin 1)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && add()}
        />
        <div className="swatches">
          {COLORS.map((c) => (
            <button
              key={c}
              className={c === color ? 'swatch active' : 'swatch'}
              style={{ background: c }}
              onClick={() => setColor(c)}
              aria-label={`Couleur ${c}`}
            />
          ))}
        </div>
        <div className="row">
          <select value={size} onChange={(e) => setSize(+e.target.value)}>
            <option value={1}>Taille 1×1</option>
            <option value={2}>Taille 2×2</option>
            <option value={3}>Taille 3×3</option>
            <option value={4}>Taille 4×4</option>
          </select>
          <label className="check">
            <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
            Caché
          </label>
          <button className="primary" onClick={add}>
            Ajouter
          </button>
        </div>
      </div>

      <ul className="token-list">
        {scene.tokens.map((t) => (
          <li key={t.id} className={t.id === selectedId ? 'selected' : ''} onClick={() => onSelect(t.id)}>
            <span className="dot" style={{ background: t.color }} />
            <span className="token-name">{t.name}</span>
            <button
              title={t.hidden ? 'Caché aux joueurs — cliquer pour révéler' : 'Visible — cliquer pour cacher'}
              onClick={(e) => {
                e.stopPropagation();
                update(t.id, { hidden: !t.hidden });
              }}
            >
              {t.hidden ? '🙈' : '👁️'}
            </button>
            <button
              title="Supprimer"
              onClick={(e) => {
                e.stopPropagation();
                dispatch({ type: 'token/remove', id: t.id });
                if (t.id === selectedId) onSelect(null);
              }}
            >
              🗑️
            </button>
          </li>
        ))}
      </ul>

      {selected && (
        <div className="token-edit">
          <div className="row token-edit-head">
            <h3>Pion sélectionné</h3>
            <button onClick={() => onOpenSheet(selected.id)} title="Ouvrir la fiche (ou double-clic sur le pion)">
              📖 {selected.creatureId || selected.characterId ? 'Fiche' : 'PV'}
            </button>
          </div>
          <HpEditor token={selected} dispatch={dispatch} />
          {selected.templateId && (
            <p className="muted small">🔗 Lié à « Mes pions » : nom, couleur, taille et image changent sur toutes les cartes.</p>
          )}
          <input value={selected.name} onChange={(e) => update(selected.id, { name: e.target.value })} />
          <div className="row">
            <input type="color" value={selected.color} onChange={(e) => update(selected.id, { color: e.target.value })} />
            <select value={selected.size} onChange={(e) => update(selected.id, { size: +e.target.value })}>
              {[1, 2, 3, 4].map((n) => (
                <option key={n} value={n}>
                  {n}×{n}
                </option>
              ))}
            </select>
            <label className="check">
              <input
                type="checkbox"
                checked={selected.hidden}
                onChange={(e) => update(selected.id, { hidden: e.target.checked })}
              />
              Caché
            </label>
          </div>
          <div className="row">
            <ImagePicker
              label={selected.imageUrl ? "Changer l'image" : 'Ajouter une image'}
              onFile={async (f) => {
                try {
                  const { url } = await uploadImage(f, 'token');
                  update(selected.id, { imageUrl: url });
                } catch (e) {
                  alert((e as Error).message);
                }
              }}
            />
            {selected.imageUrl && <button onClick={() => update(selected.id, { imageUrl: '' })}>Retirer l'image</button>}
          </div>
          <p className="muted small">Touche Suppr pour supprimer le pion.</p>
        </div>
      )}
    </Panel>
  );
}
