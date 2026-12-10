import { useEffect, useMemo, useRef, useState } from 'react';
import { isVideoUrl, scenesApi } from '../net/useSync';
import type { SceneSummary } from '../shared/types';

/** Minuscules, sans accents : « Forêt » et « foret » se retrouvent. */
function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

const dateFmt = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium', timeStyle: 'short' });

/** Moteur de recherche des cartes enregistrées : chercher, charger, créer, supprimer. */
export function SceneBrowser({ onClose }: { onClose: () => void }) {
  const [scenes, setScenes] = useState<SceneSummary[] | null>(null);
  const [query, setQuery] = useState('');
  const [cursor, setCursor] = useState(0); // résultat surligné (flèches du clavier)
  const [newName, setNewName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const refresh = () =>
    scenesApi
      .list()
      .then(setScenes)
      .catch((e: Error) => setError(e.message));

  useEffect(() => {
    refresh();
    searchRef.current?.focus();
  }, []);

  // Chaque mot tapé doit se retrouver dans le nom (dans n'importe quel ordre).
  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return (scenes ?? []).filter((s) => {
      const name = normalize(s.name);
      return words.every((w) => name.includes(w));
    });
  }, [scenes, query]);

  useEffect(() => setCursor(0), [query]);

  const run = async (fn: () => Promise<unknown>, close = true) => {
    try {
      setError(null);
      await fn();
      if (close) onClose();
      else await refresh();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const load = (s: SceneSummary) => run(() => scenesApi.load(s.id));
  const create = () => run(() => scenesApi.create(newName.trim() || query.trim()));

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setCursor((c) => Math.min(c + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setCursor((c) => Math.max(c - 1, 0));
    } else if (e.key === 'Enter' && results[cursor]) {
      e.preventDefault();
      load(results[cursor]);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal scene-browser" onMouseDown={(e) => e.stopPropagation()} onKeyDown={onKeyDown}>
        <header className="modal-header">
          <h2>🗺️ Mes cartes</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <input
          ref={searchRef}
          className="search"
          placeholder="Rechercher une carte… (ex. taverne, forêt)"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {error && <p className="error">{error}</p>}

        <ul className="scene-list">
          {scenes === null && <li className="muted">Chargement…</li>}
          {scenes !== null && results.length === 0 && (
            <li className="muted">{scenes.length === 0 ? 'Aucune carte enregistrée.' : 'Aucune carte ne correspond.'}</li>
          )}
          {results.map((s, i) => (
            <li
              key={s.id}
              className={i === cursor ? 'scene-item cursor' : 'scene-item'}
              onMouseEnter={() => setCursor(i)}
              onClick={() => load(s)}
            >
              <div className="thumb">{s.mapUrl ? (
                  isVideoUrl(s.mapUrl) ? (
                    <video src={s.mapUrl + '#t=0.5'} muted preload="metadata" />
                  ) : (
                    <img src={s.mapUrl} alt="" loading="lazy" />
                  )
                ) : (
                  <span>▦</span>
                )}</div>
              <div className="scene-info">
                <strong>
                  {s.name}
                  {s.active && <span className="badge">affichée</span>}
                </strong>
                <span className="muted small">
                  {s.tokenCount} pion{s.tokenCount > 1 ? 's' : ''} · modifiée le {dateFmt.format(new Date(s.updatedAt))}
                </span>
              </div>
              {confirmDelete === s.id ? (
                <div className="row" onClick={(e) => e.stopPropagation()}>
                  <button className="danger" onClick={() => run(() => scenesApi.remove(s.id), false)}>
                    Supprimer
                  </button>
                  <button onClick={() => setConfirmDelete(null)}>Annuler</button>
                </div>
              ) : (
                <button
                  className="ghost"
                  title="Supprimer cette carte"
                  onClick={(e) => {
                    e.stopPropagation();
                    setConfirmDelete(s.id);
                  }}
                >
                  🗑️
                </button>
              )}
            </li>
          ))}
        </ul>

        <footer className="modal-footer">
          <input
            placeholder="Nom de la nouvelle carte"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.stopPropagation();
                create();
              }
            }}
          />
          <button className="primary" onClick={create}>
            ＋ Nouvelle carte
          </button>
        </footer>
        <p className="muted small">↑ ↓ pour choisir · Entrée pour charger · Échap pour fermer</p>
      </div>
    </div>
  );
}
