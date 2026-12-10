import { useEffect, useMemo, useRef, useState } from 'react';
import { itemsApi } from '../net/useSync';
import {
  EMPTY_ITEM, ITEM_CATEGORIES, ITEM_RARITIES, categoryLabel, parseItemImport, type CatalogItem, type ItemInput,
} from '../shared/items';

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Objet magique : une rareté, ou le mot-clé « objet magique » (potion de guérison, parchemins de sort : le MdJ 2024 ne donne pas leur rareté). */
const isMagic = (it: CatalogItem) => !!it.rarity || /objet magique/i.test(it.tags);
const weightText = (kg: number | null) => (kg == null ? '' : `${String(kg).replace('.', ',')} kg`);

/** Ligne de caractéristiques sous le nom : « Objet merveilleux · Rare · harmonisation (par un Magicien) ». */
export function itemSubtitle(it: Pick<CatalogItem, 'category' | 'rarity' | 'attunement'>) {
  const att = it.attunement ? (/^oui$/i.test(it.attunement) ? 'harmonisation requise' : `harmonisation (${it.attunement})`) : '';
  return [categoryLabel(it.category) || 'Sans catégorie', it.rarity, att].filter(Boolean).join(' · ');
}

/**
 * Compendium des objets : tout le catalogue d'objets de la base (armes, armures, équipement, objets magiques…).
 * - depuis les outils (sans `onAdd`) : gestion (créer, modifier, dupliquer, supprimer, importer, exporter) ;
 * - depuis la fiche d'un personnage : en plus, ajouter l'objet à son inventaire.
 */
export function ItemCompendium({ onAdd, onClose }: { onAdd?: (item: CatalogItem, quantity: number) => void; onClose: () => void }) {
  const [all, setAll] = useState<CatalogItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [rarity, setRarity] = useState(''); // '' tous, 'ordinaire', 'magique', ou une rareté
  const [focus, setFocus] = useState<string | null>(null);
  // Éditeur : objet modifié (id), nouveau (id null) ; draft = valeurs en cours
  const [editing, setEditing] = useState<{ id: string | null; draft: ItemInput } | null>(null);
  const [importing, setImporting] = useState(false);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const reload = () =>
    itemsApi
      .list()
      .then(setAll)
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    reload();
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    if (editing || importing) return; // Échap ferme d'abord l'éditeur / l'import
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, editing, importing]);

  const categories = useMemo(() => {
    const seen = new Map<string, string>(); // clé normalisée → libellé
    for (const it of all ?? []) if (it.category) seen.set(norm(it.category), categoryLabel(it.category));
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  }, [all]);
  const rarities = useMemo(() => {
    const present = new Set((all ?? []).map((it) => it.rarity).filter(Boolean));
    return [...ITEM_RARITIES.filter((r) => present.has(r)), ...[...present].filter((r) => !ITEM_RARITIES.includes(r))];
  }, [all]);

  const shown = useMemo(() => {
    const q = norm(query.trim());
    return (all ?? []).filter(
      (it) =>
        (!category || (category === '-' ? !it.category : norm(it.category) === category)) &&
        (!rarity || (rarity === 'ordinaire' ? !isMagic(it) : rarity === 'magique' ? isMagic(it) : it.rarity === rarity)) &&
        (!q || norm(it.name).includes(q) || norm(it.nameEn).includes(q) || norm(it.tags).includes(q)),
    );
  }, [all, query, category, rarity]);

  const detail = (all ?? []).find((it) => it.id === focus) ?? null;

  const save = async () => {
    if (!editing) return;
    try {
      const it = await itemsApi.save(editing.id, editing.draft);
      setEditing(null);
      await reload();
      setFocus(it.id);
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const remove = async (it: CatalogItem) => {
    if (!confirm(`Supprimer « ${it.name} » du compendium ?`)) return;
    try {
      await itemsApi.remove(it.id);
      setFocus(null);
      reload();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const exportAll = () => {
    const data = (all ?? []).map(({ id: _id, uses: _uses, ...rest }) => rest);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'objets.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal compendium" role="dialog" aria-label="Compendium des objets">
        <header className="modal-header">
          <h2>🎒 Compendium des objets{!onAdd && ' — gestion'}</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <div className="cp-filters">
          <input
            ref={searchRef}
            className="search"
            placeholder="Rechercher un objet (nom, nom anglais, mot-clé)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="row">
            <select value={category} onChange={(e) => setCategory(e.target.value)} title="Catégorie">
              <option value="">Toutes les catégories</option>
              {categories.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
              <option value="-">Sans catégorie (à remplir)</option>
            </select>
            <select value={rarity} onChange={(e) => setRarity(e.target.value)} title="Rareté (objets magiques)">
              <option value="">Tous les objets</option>
              <option value="ordinaire">Objets ordinaires</option>
              <option value="magique">Objets magiques</option>
              {rarities.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
            <span className="muted small">
              {all ? `${shown.length} / ${all.length} objet${all.length > 1 ? 's' : ''}` : 'Chargement…'}
            </span>
          </div>
        </div>

        <div className="cp-body">
          <ul className="cp-list">
            {error && <li className="error">{error}</li>}
            {all && shown.length === 0 && <li className="muted">Aucun objet ne correspond. Tu peux le créer en bas.</li>}
            {shown.map((it) => (
              <li
                key={it.id}
                className={focus === it.id ? 'focus' : ''}
                onClick={() => {
                  setFocus(it.id);
                  setEditing(null);
                  setAdded(null);
                }}
              >
                <span className="cp-name">
                  {it.name}
                  {!it.category && !it.description && <small className="muted"> · à remplir</small>}
                </span>
                <span className="cp-meta">
                  {[categoryLabel(it.category), it.rarity, it.cost].filter(Boolean).join(' · ')}
                </span>
              </li>
            ))}
          </ul>
          <aside className="cp-detail">
            {editing ? (
              <ItemEditor
                draft={editing.draft}
                isNew={editing.id == null}
                onChange={(draft) => setEditing({ ...editing, draft })}
                onSave={save}
                onCancel={() => setEditing(null)}
              />
            ) : !detail ? (
              <p className="muted">Clique sur un objet pour lire sa fiche.</p>
            ) : (
              <>
                <div className="row cp-actions">
                  <button onClick={() => setEditing({ id: detail.id, draft: toInput(detail) })}>✏️ Modifier</button>
                  <button
                    onClick={() => setEditing({ id: null, draft: { ...toInput(detail), name: `${detail.name} (copie)` } })}
                    title="Créer une copie à renommer"
                  >
                    ⧉ Dupliquer
                  </button>
                  <button
                    className="ghost"
                    onClick={() => remove(detail)}
                    disabled={detail.uses > 0}
                    title={detail.uses > 0 ? `Dans l'inventaire de ${detail.uses} personnage(s) : retire-le d'abord de leur fiche` : 'Supprimer du compendium'}
                  >
                    🗑️
                  </button>
                </div>
                <h3>{detail.name}</h3>
                <p className="sb-sub">
                  {itemSubtitle(detail)}
                  {detail.nameEn && <span className="muted"> · {detail.nameEn}</span>}
                </p>
                <ItemText item={detail} />
                {onAdd && (
                  <div className="row cp-add">
                    <input type="number" className="tiny" min={1} value={qty} onChange={(e) => setQty(Math.max(1, Number(e.target.value) || 1))} title="Quantité" />
                    <button
                      className="primary"
                      onClick={() => {
                        onAdd(detail, qty);
                        setAdded(detail.id);
                      }}
                    >
                      ＋ Ajouter à l'inventaire
                    </button>
                    {added === detail.id && <span className="muted small">✓ Ajouté</span>}
                  </div>
                )}
              </>
            )}
          </aside>
        </div>

        <footer className="cp-footer">
          <div className="row">
            <button onClick={() => setEditing({ id: null, draft: { ...EMPTY_ITEM, name: query.trim() } })}>＋ Nouvel objet</button>
            <button onClick={() => setImporting(true)} title="Coller un tableau (Excel, Google Sheets) ou un fichier JSON / CSV">
              📥 Importer
            </button>
            <button onClick={exportAll} disabled={!all?.length} title="Tout le compendium dans un fichier JSON (réimportable)">
              📤 Exporter
            </button>
          </div>
          <div className="row">
            <button onClick={onClose}>Fermer</button>
          </div>
        </footer>
      </div>
      {importing && (
        <ItemImport
          onClose={() => setImporting(false)}
          onDone={() => {
            reload();
          }}
        />
      )}
    </div>
  );
}

const toInput = ({ id: _id, uses: _uses, ...rest }: CatalogItem): ItemInput => rest;

/** Fiche d'un objet : caractéristiques puis description. */
export function ItemText({ item }: { item: CatalogItem }) {
  const facts: [string, string][] = [
    ['Prix', item.cost],
    ['Poids', weightText(item.weightKg)],
    ['Dégâts', item.damage],
    ['Propriétés', item.properties],
    ['Mots-clés', item.tags],
  ];
  return (
    <div className="item-text">
      {facts.some(([, v]) => v) && (
        <p className="small">
          {facts
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <span key={k} className="item-fact">
                <b>{k} :</b> {v}
              </span>
            ))}
        </p>
      )}
      {item.description.split('\n').map((line, i) => {
        if (!line.trim()) return null;
        const m = /^([^.]{2,60}?)\. (.*)$/.exec(line); // « Intitulé. texte » : intitulé en gras, comme dans le livre
        return <p key={i}>{m ? <><b><i>{m[1]}.</i></b> {m[2]}</> : line}</p>;
      })}
      {!item.description && <p className="muted small">Pas encore de description.</p>}
      {item.source && <p className="muted small">Source : {item.source}</p>}
    </div>
  );
}

function ItemEditor({
  draft, isNew, onChange, onSave, onCancel,
}: { draft: ItemInput; isNew: boolean; onChange: (d: ItemInput) => void; onSave: () => void; onCancel: () => void }) {
  const set = (patch: Partial<ItemInput>) => onChange({ ...draft, ...patch });
  const text = (label: string, key: keyof ItemInput, props: { list?: string; placeholder?: string } = {}) => (
    <label className="item-field">
      <span>{label}</span>
      <input value={String(draft[key] ?? '')} onChange={(e) => set({ [key]: e.target.value })} {...props} />
    </label>
  );
  return (
    <form
      className="item-editor"
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
    >
      <h3>{isNew ? 'Nouvel objet' : 'Modifier l\'objet'}</h3>
      <datalist id="item-categories">
        {ITEM_CATEGORIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <datalist id="item-rarities">
        {ITEM_RARITIES.map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      {text('Nom', 'name')}
      {text('Nom anglais', 'nameEn', { placeholder: 'pour la recherche' })}
      {text('Catégorie', 'category', { list: 'item-categories' })}
      <div className="row">
        {text('Rareté', 'rarity', { list: 'item-rarities', placeholder: 'vide = objet ordinaire' })}
        {text('Harmonisation', 'attunement', { placeholder: 'vide = non ; « oui » ; ou la condition' })}
      </div>
      <div className="row">
        {text('Prix', 'cost', { placeholder: '2 po' })}
        <label className="item-field">
          <span>Poids (kg)</span>
          <input
            type="number"
            min={0}
            step="any"
            value={draft.weightKg ?? ''}
            onChange={(e) => set({ weightKg: e.target.value === '' ? null : Number(e.target.value) })}
          />
        </label>
      </div>
      {text('Dégâts', 'damage', { placeholder: 'armes : 1d8 tranchants' })}
      {text('Propriétés', 'properties', { placeholder: 'Finesse, Légère…' })}
      {text('Mots-clés', 'tags', { placeholder: 'séparés par des virgules' })}
      {text('Source', 'source', { placeholder: 'MdJ 2024 p. 226' })}
      <label className="item-field">
        <span>Description (« Intitulé. texte » : l'intitulé s'affiche en gras)</span>
        <textarea rows={10} value={draft.description} onChange={(e) => set({ description: e.target.value })} />
      </label>
      <div className="row">
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
        <button type="submit" className="primary" disabled={!draft.name.trim()}>
          Enregistrer
        </button>
      </div>
    </form>
  );
}

const IMPORT_HELP = `Nom\tCatégorie\tRareté\tHarmonisation\tPrix\tPoids\tDescription
Corde de chanvre\tÉquipement d'aventurier\t\t\t1 po\t2,5\tUne corde de 15 m.
Potion de soins\tPotion\tCommun\t\t50 po\t0,25\tVous récupérez 2d4 + 2 points de vie.`;

/**
 * Import en masse : un tableau collé depuis un tableur (1re ligne = en-têtes), un CSV, ou du JSON (par exemple un
 * fichier exporté par ce compendium). Aperçu avant d'importer ; un objet existant est retrouvé par son nom.
 */
function ItemImport({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'remplir' | 'remplacer'>('remplir');
  const [report, setReport] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => (text.trim() ? parseItemImport(text) : null), [text]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async () => {
    if (!parsed?.items.length) return;
    setBusy(true);
    try {
      const r = await itemsApi.importMany(parsed.items, mode);
      setReport(`✓ ${r.created} créé(s), ${r.updated} complété(s) ou modifié(s), ${r.unchanged} inchangé(s).`);
      setText('');
      onDone();
    } catch (e) {
      setReport(`Erreur : ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal item-import" role="dialog" aria-label="Importer des objets">
        <header className="modal-header">
          <h2>📥 Importer des objets</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>
        <p className="small">
          Colle un tableau copié depuis Excel ou Google Sheets (1re ligne : les colonnes), ou ouvre un fichier <b>.json</b> ou{' '}
          <b>.csv</b>. Colonnes reconnues : Nom (obligatoire), Nom anglais, Catégorie, Rareté, Harmonisation, Prix, Poids (kg),
          Dégâts, Propriétés, Description, Source, Mots-clés. Un objet qui existe déjà (même nom) est complété, jamais
          supprimé.
        </p>
        <div className="row">
          <input
            type="file"
            accept=".json,.csv,.tsv,.txt,application/json,text/csv"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
              e.target.value = '';
            }}
          />
          <button className="ghost small" onClick={() => setText(IMPORT_HELP)} title="Remplit la zone avec un exemple à copier dans un tableur">
            Voir un exemple
          </button>
        </div>
        <textarea className="item-import-text" rows={12} value={text} onChange={(e) => setText(e.target.value)} placeholder={IMPORT_HELP} />
        {parsed?.error && <p className="error small">{parsed.error}</p>}
        {parsed && !parsed.error && (
          <p className="small">
            <b>{parsed.items.length}</b> objet(s) lu(s)
            {parsed.skipped > 0 && <span className="muted"> · {parsed.skipped} ligne(s) sans nom ignorée(s)</span>}
            {parsed.items.length > 0 && (
              <span className="muted">
                {' '}
                : {parsed.items.slice(0, 6).map((it) => it.name).join(', ')}
                {parsed.items.length > 6 ? '…' : ''}
              </span>
            )}
          </p>
        )}
        <div className="row">
          <label className="small">
            <input type="radio" checked={mode === 'remplir'} onChange={() => setMode('remplir')} /> Objets existants : remplir seulement les champs vides
          </label>
          <label className="small">
            <input type="radio" checked={mode === 'remplacer'} onChange={() => setMode('remplacer')} /> remplacer par ce qui est importé
          </label>
        </div>
        {report && <p className="small">{report}</p>}
        <div className="row cp-footer">
          <button onClick={onClose}>Fermer</button>
          <button className="primary" disabled={busy || !parsed?.items.length} onClick={run}>
            Importer {parsed?.items.length ? `(${parsed.items.length})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
