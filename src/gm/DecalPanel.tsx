import { useEffect, useRef, useState } from 'react';
import { uploadImage } from '../net/useSync';
import type { Action, Decal, DecalImage } from '../shared/types';

/** Réglages de pose (écran MJ, non enregistrés). */
export interface DecalBrush {
  image: DecalImage | null; // image posée au prochain clic
  size: number; // largeur en cases
  randomRotation: boolean; // chaque flaque tournée au hasard : deux poses ne se ressemblent pas
}

/** Onglet 🩸 Décors : bibliothèque « Mes décors », pose, réglages du décor sélectionné. */
export function DecalPanel({
  brush,
  onBrush,
  selected,
  decalCount,
  dispatch,
  onDeselect,
}: {
  brush: DecalBrush;
  onBrush: (b: DecalBrush) => void;
  selected: Decal | null;
  decalCount: number;
  dispatch: (a: Action) => void;
  onDeselect: () => void;
}) {
  const [library, setLibrary] = useState<DecalImage[]>([]);
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const brushRef = useRef(brush);
  brushRef.current = brush;

  useEffect(() => {
    fetch('/api/decals')
      .then((r) => r.json() as Promise<DecalImage[]>)
      .then((list) => {
        setLibrary(list);
        // Première ouverture : la dernière image importée est prête à être posée.
        if (!brushRef.current.image && list[0]) onBrush({ ...brushRef.current, image: list[0] });
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return;
    setBusy(true);
    try {
      let last: DecalImage | null = null;
      for (const file of Array.from(files)) {
        const asset = await uploadImage(file, 'handout');
        const name = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
        const res = await fetch('/api/decals', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ url: asset.url, name }),
        });
        if (!res.ok) throw new Error(await res.text());
        last = (await res.json()) as DecalImage;
        const added = last;
        setLibrary((l) => [added, ...l.filter((d) => d.id !== added.id)]);
      }
      if (last) onBrush({ ...brush, image: last });
    } catch (e) {
      alert(`Impossible d'importer l'image : ${(e as Error).message}`);
    } finally {
      setBusy(false);
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const removeFromLibrary = async (img: DecalImage) => {
    if (!confirm(`Retirer « ${img.name || 'cette image'} » de Mes décors ?\nLes décors déjà posés sur les cartes restent.`)) return;
    await fetch(`/api/decals/${img.id}`, { method: 'DELETE' });
    setLibrary((l) => l.filter((d) => d.id !== img.id));
    if (brush.image?.id === img.id) onBrush({ ...brush, image: null });
  };

  const update = (patch: Partial<Omit<Decal, 'id'>>) => selected && dispatch({ type: 'decal/update', id: selected.id, patch });

  return (
    <section className="tool-options">
      <h3>🩸 Décors</h3>
      <div className="decal-library">
        {library.map((img) => (
          <div key={img.id} className={brush.image?.id === img.id ? 'decal-thumb active' : 'decal-thumb'}>
            <button onClick={() => onBrush({ ...brush, image: img })} title={img.name || 'Décor'}>
              <img src={img.url} alt={img.name} />
            </button>
            <button className="decal-thumb-remove" onClick={() => removeFromLibrary(img)} title="Retirer de Mes décors">
              ×
            </button>
          </div>
        ))}
        <button className="decal-thumb decal-add" onClick={() => fileInput.current?.click()} disabled={busy} title="PNG transparent ou fond blanc">
          {busy ? '…' : '+'}
        </button>
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/webp,image/jpeg,image/gif"
        multiple
        hidden
        onChange={(e) => importFiles(e.target.files)}
      />
      {library.length === 0 && <p className="muted small">Importe une image (ex. une flaque de sang) avec « + ».</p>}

      <label className="decal-field">
        Taille à la pose : <b>{brush.size} case{brush.size > 1 ? 's' : ''}</b>
        <input
          type="range"
          min={0.5}
          max={8}
          step={0.5}
          value={brush.size}
          onChange={(e) => onBrush({ ...brush, size: Number(e.target.value) })}
        />
      </label>
      <label className="check">
        <input type="checkbox" checked={brush.randomRotation} onChange={(e) => onBrush({ ...brush, randomRotation: e.target.checked })} />
        Tourner au hasard à chaque pose
      </label>

      {selected && (
        <div className="decal-selected">
          <p className="small">
            <b>Décor sélectionné</b>
          </p>
          <label className="decal-field">
            Opacité : <b>{Math.round(selected.opacity * 100)} %</b>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={selected.opacity}
              onChange={(e) => update({ opacity: Number(e.target.value) })}
            />
          </label>
          <label className="check" title="Le blanc de l'image disparaît et la texture du sol reste visible à travers">
            <input
              type="checkbox"
              checked={selected.blend === 'multiply'}
              onChange={(e) => update({ blend: e.target.checked ? 'multiply' : 'normal' })}
            />
            Fondre dans la carte (fond blanc invisible)
          </label>
          <button
            onClick={() => {
              dispatch({ type: 'decal/remove', id: selected.id });
              onDeselect();
            }}
          >
            Supprimer ce décor (Suppr)
          </button>
        </div>
      )}

      <ul className="help">
        <li>
          <b>Clic</b> sur la carte : poser
        </li>
        <li>
          <b>Clic</b> sur un décor : le sélectionner, le <b>glisser</b> pour le déplacer
        </li>
        <li>
          <b>Poignées</b> : tourner, agrandir
        </li>
      </ul>
      {decalCount > 0 && (
        <button
          className="danger"
          onClick={() => {
            if (!confirm(`Effacer les ${decalCount} décor(s) de cette carte ?`)) return;
            dispatch({ type: 'decal/clear' });
            onDeselect();
          }}
        >
          Nettoyer la carte ({decalCount})
        </button>
      )}
      <p className="muted small">Enregistrés avec la carte. La télé ne montre que les décors des zones révélées.</p>
    </section>
  );
}
