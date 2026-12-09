import { useEffect, useMemo, useRef, useState } from 'react';
import { SpellText, spellLevelLine } from '../character/SpellText';
import { spellsApi } from '../net/useSync';
import type { Spell, SpellSummary } from '../shared/types';
import { SpellEditor } from './SpellEditor';

const LEVEL_FILTERS: { value: number | null; label: string }[] = [
  { value: null, label: 'Tous' },
  { value: 0, label: 'Mineurs' },
  ...Array.from({ length: 9 }, (_, i) => ({ value: i + 1, label: `Niv. ${i + 1}` })),
];

const classesOf = (s: SpellSummary) => s.classes.split(',').map((x) => x.trim()).filter(Boolean);
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Compendium des sorts : tous les sorts de la base.
 * - depuis la fiche d'un personnage : à cocher pour les lui ajouter ;
 * - depuis les outils (sans `onAdd`) : gestion (créer, modifier, dupliquer, supprimer).
 */
export function SpellCompendium({
  known = [],
  onAdd,
  onClose,
  defaultClass = null,
}: {
  known?: string[]; // ids des sorts que le personnage connaît déjà
  defaultClass?: string | null; // filtre par classe au départ (classe du personnage)
  onAdd?: (spells: SpellSummary[]) => void;
  onClose: () => void;
}) {
  const picking = !!onAdd;
  // Éditeur ouvert : sort modifié (id), nouveau (null), ou copie d'un sort
  const [editor, setEditor] = useState<{ id: string | null; duplicateOf?: string } | null>(null);
  const [all, setAll] = useState<SpellSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [level, setLevel] = useState<number | null>(null);
  const [cls, setCls] = useState<string | null>(defaultClass);
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [focus, setFocus] = useState<string | null>(null);
  const [detail, setDetail] = useState<Spell | null>(null);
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
    if (editor) return; // Échap ferme l'éditeur d'abord
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, editor]);

  const [detailRev, setDetailRev] = useState(0);
  useEffect(() => {
    setDetail(null);
    if (focus) spellsApi.get(focus).then(setDetail).catch(() => {});
  }, [focus, detailRev]);

  const shown = useMemo(() => {
    const q = norm(query.trim());
    return (all ?? []).filter(
      (s) =>
        (level == null || s.level === level) &&
        (cls == null || classesOf(s).includes(cls)) &&
        (!q || norm(s.name).includes(q) || norm(s.nameEn).includes(q)),
    );
  }, [all, query, level, cls]);
  // Classes présentes dans les listes de sorts (« Barde, Ensorceleur, Magicien »)
  const classList = useMemo(() => [...new Set((all ?? []).flatMap(classesOf))].sort((a, b) => a.localeCompare(b, 'fr')), [all]);

  const toggle = (id: string) =>
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  const add = () => {
    onAdd?.((all ?? []).filter((s) => picked.has(s.id)));
    onClose();
  };

  const afterSave = async (sp: Spell) => {
    const wasNew = editor?.id == null;
    setEditor(null);
    await reload();
    setFocus(sp.id);
    setDetailRev((n) => n + 1);
    if (wasNew && picking && !known.includes(sp.id)) setPicked((p) => new Set(p).add(sp.id));
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal compendium" role="dialog" aria-label="Compendium des sorts">
        <header className="modal-header">
          <h2>📚 Compendium des sorts{!picking && ' — gestion'}</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <div className="cp-filters">
          <input ref={searchRef} className="search" placeholder="Rechercher un sort…" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="cp-levels" title="Listes de sorts des classes">
            <button className={cls == null ? 'active' : ''} onClick={() => setCls(null)}>
              Toutes les classes
            </button>
            {classList.map((k) => (
              <button key={k} className={cls === k ? 'active' : ''} onClick={() => setCls(k)}>
                {k}
              </button>
            ))}
          </div>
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
                  {picking && (
                    <input
                      type="checkbox"
                      disabled={already}
                      checked={already || picked.has(s.id)}
                      onChange={() => toggle(s.id)}
                      onClick={(e) => e.stopPropagation()}
                      title={already ? 'Déjà connu' : 'Ajouter ce sort'}
                    />
                  )}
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
                <div className="row cp-actions">
                  <button onClick={() => setEditor({ id: detail.id })}>✏️ Modifier</button>
                  <button onClick={() => setEditor({ id: null, duplicateOf: detail.id })} title="Créer une copie à renommer">
                    ⧉ Dupliquer
                  </button>
                </div>
                <h3>{detail.name}</h3>
                <p className="sb-sub">{spellLevelLine(detail)}</p>
                <SpellText spell={detail} />
              </>
            )}
          </aside>
        </div>

        <footer className="cp-footer">
          <div className="row">
            <button onClick={() => setEditor({ id: null })} title="Ouvre l'éditeur (tu peux y coller le texte d'une fiche)">
              ＋ Nouveau sort
            </button>
          </div>
          <div className="row">
            {picking ? (
              <>
                <button onClick={onClose}>Annuler</button>
                <button className="primary" disabled={picked.size === 0} onClick={add}>
                  Ajouter {picked.size > 0 ? `(${picked.size})` : ''}
                </button>
              </>
            ) : (
              <button onClick={onClose}>Fermer</button>
            )}
          </div>
        </footer>
      </div>
      {editor && (
        <SpellEditor
          spellId={editor.id}
          duplicateOf={editor.duplicateOf}
          onSaved={afterSave}
          onDeleted={(id) => {
            setFocus(null);
            setPicked((p) => new Set([...p].filter((x) => x !== id)));
            reload();
          }}
          onClose={() => setEditor(null)}
        />
      )}
    </div>
  );
}
