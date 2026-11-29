import { useEffect, useMemo, useRef, useState } from 'react';
import { SpellText, spellLevelLine } from '../character/SpellText';
import { spellsApi } from '../net/useSync';
import type { Spell, SpellSummary } from '../shared/types';

const LEVEL_FILTERS: { value: number | null; label: string }[] = [
  { value: null, label: 'Tous' },
  { value: 0, label: 'Mineurs' },
  ...Array.from({ length: 9 }, (_, i) => ({ value: i + 1, label: `Niv. ${i + 1}` })),
];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Compendium des sorts : tous les sorts de la base, à cocher pour les ajouter à un personnage.
 * On peut aussi y créer un nouveau sort (vide, à remplir plus tard).
 */
export function SpellCompendium({
  known,
  onAdd,
  onClose,
}: {
  known: string[]; // ids des sorts que le personnage connaît déjà
  onAdd: (spells: SpellSummary[]) => void;
  onClose: () => void;
}) {
  const [all, setAll] = useState<SpellSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<number | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const [detail, setDetail] = useState<Spell | null>(null);
  const [newName, setNewName] = useState('');
  const [newLevel, setNewLevel] = useState(0);
  const searchRef = useRef<HTMLInputElement>(null);

  const reload = () =>
    spellsApi
      .list()
      .then(setAll)
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    reload();
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  useEffect(() => {
    setDetail(null);
    if (focus) spellsApi.get(focus).then(setDetail).catch(() => {});
  }, [focus]);

  const shown = useMemo(() => {
    const q = norm(query.trim());
    return (all ?? []).filter(
      (s) => (level == null || s.level === level) && (!q || norm(s.name).includes(q) || norm(s.nameEn).includes(q)),
    );
  }, [all, query, level]);

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const create = async () => {
    const name = newName.trim();
    if (!name) return;
    try {
      const sp = await spellsApi.create(name, newLevel);
      await reload();
      setNewName('');
      setQuery('');
      setLevel(null);
      if (!known.includes(sp.id)) setPicked((p) => new Set(p).add(sp.id));
      setFocus(sp.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const add = () => {
    onAdd((all ?? []).filter((s) => picked.has(s.id)));
    onClose();
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal compendium" role="dialog" aria-label="Compendium des sorts">
        <header className="modal-header">
          <h2>📚 Compendium des sorts</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <div className="cp-filters">
          <input ref={searchRef} className="search" placeholder="Rechercher un sort…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="cp-levels">
            {LEVEL_FILTERS.map((f) => (
              <button key={String(f.value)} className={level === f.value ? 'active' : ''} onClick={() => setLevel(f.value)}>
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div className="cp-body">
          <ul className="cp-list">
            {error && <li className="error">{error}</li>}
            {all && shown.length === 0 && <li className="muted">Aucun sort ne correspond. Tu peux le créer en bas.</li>}
            {shown.map((s) => {
              const already = known.includes(s.id);
              return (
                <li key={s.id} className={`${focus === s.id ? 'focus' : ''} ${already ? 'known' : ''}`} onClick={() => setFocus(s.id)}>
                  <input
                    type="checkbox"
                    disabled={already}
                    checked={already || picked.has(s.id)}
                    onChange={() => toggle(s.id)}
                    onClick={(e) => e.stopPropagation()}
                    title={already ? 'Déjà connu' : 'Ajouter ce sort'}
                  />
                  <span className="cp-name">
                    {s.name}
                    {!s.hasDetails && <small className="muted"> · à remplir</small>}
                  </span>
                  <span className="cp-meta">
                    {s.level === 0 ? 'mineur' : `niv. ${s.level}`}
                    {s.school && ` · ${s.school}`}
                  </span>
                  {already && <span className="badge">connu</span>}
                </li>
              );
            })}
          </ul>
          <aside className="cp-detail">
            {!focus && <p className="muted">Clique sur un sort pour lire sa fiche.</p>}
            {focus && !detail && <p className="muted">Chargement…</p>}
            {detail && (
              <>
                <h3>{detail.name}</h3>
                <p className="sb-sub">{spellLevelLine(detail)}</p>
                <SpellText spell={detail} />
              </>
            )}
          </aside>
        </div>

        <footer className="cp-footer">
          <div className="row cp-create">
            <span className="muted small">Nouveau sort :</span>
            <input placeholder="Nom" value={newName} onChange={(e) => setNewName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && create()} />
            <select value={newLevel} onChange={(e) => setNewLevel(Number(e.target.value))}>
              {Array.from({ length: 10 }, (_, l) => (
                <option key={l} value={l}>
                  {l === 0 ? 'mineur' : `niv. ${l}`}
                </option>
              ))}
            </select>
            <button onClick={create} disabled={!newName.trim()} title="Crée le sort (vide) dans la base">
              Créer
            </button>
          </div>
          <div className="row">
            <button onClick={onClose}>Annuler</button>
            <button className="primary" disabled={picked.size === 0} onClick={add}>
              Ajouter {picked.size > 0 ? `(${picked.size})` : ''}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
