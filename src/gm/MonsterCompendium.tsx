// Compendium des monstres : toutes les fiches du bestiaire (monstres et PNJ). Recherche, filtres (type, facteur de
// puissance, source), lecture du bloc de statistiques, création / modification / copie / suppression, import et
// export JSON, et « Poser sur la carte » (pion relié à la fiche : ses PV, ses attaques jouables depuis sa fiche).
// Les fiches 2014 (SRD 5.1) et 2024 (annexe B du MdJ) cohabitent : la source est indiquée sur chaque fiche.

import { useEffect, useMemo, useRef, useState } from 'react';
import { creaturesApi } from '../net/useSync';
import {
  bonusesFromText,
  bonusesToText,
  CREATURE_KIND_LABELS,
  crValue,
  EMPTY_CREATURE,
  norm,
  parseCreatureImport,
  savesFromText,
  savesToText,
  textToTraits,
  traitsToText,
  type CreatureInput,
} from '../shared/creatures';
import { SIZE_LABELS, type Ability, type Creature, type CreatureSize, type Spell, type TokenTemplate } from '../shared/types';
import { SpellCard } from './SpellCard';
import { StatBlock } from './StatSheet';

type Row = Creature & { uses: number };

const CR_BANDS: { key: string; label: string; test: (v: number) => boolean }[] = [
  { key: 'faible', label: 'FP 0 à 1', test: (v) => v >= 0 && v <= 1 },
  { key: '2-4', label: 'FP 2 à 4', test: (v) => v >= 2 && v <= 4 },
  { key: '5-10', label: 'FP 5 à 10', test: (v) => v >= 5 && v <= 10 },
  { key: '11-16', label: 'FP 11 à 16', test: (v) => v >= 11 && v <= 16 },
  { key: '17+', label: 'FP 17 et plus', test: (v) => v >= 17 },
];

/** « Bête », « Humanoïde (gobelinoïde) » → « bete », « humanoide » : le type sans précision entre parenthèses. */
const typeKey = (t: string) => norm(t.replace(/\(.*\)/, '')).trim();
/** Grandes familles de sources : SRD 5.1 (2014), MdJ 2024, le reste. */
function sourceFamily(s: string): string {
  if (/srd/i.test(s)) return 'SRD 5.1 (2014)';
  if (/mdj|manuel des joueurs/i.test(s)) return 'Manuel des joueurs 2024';
  return s.trim() ? 'Autres sources' : 'Sans source';
}

export function MonsterCompendium({
  onClose,
  onPlace,
}: {
  onClose: () => void;
  /** Pose un pion relié à la fiche au centre de la vue du MJ (caché ou non). */
  onPlace: (template: TokenTemplate, hidden: boolean) => void;
}) {
  const [all, setAll] = useState<Row[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [type, setType] = useState('');
  const [cr, setCr] = useState('');
  const [source, setSource] = useState('');
  const [focus, setFocus] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; draft: CreatureInput } | null>(null);
  const [importing, setImporting] = useState(false);
  const [openSpellId, setOpenSpellId] = useState<string | null>(null);
  const [placeHidden, setPlaceHidden] = useState(true);
  const [placed, setPlaced] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const reload = () =>
    creaturesApi
      .list()
      .then(setAll)
      .catch((e: Error) => setError(e.message));
  useEffect(() => {
    reload();
    searchRef.current?.focus();
  }, []);

  useEffect(() => {
    if (editing || importing || openSpellId) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, editing, importing, openSpellId]);

  const types = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of all ?? []) {
      const k = typeKey(c.creatureType);
      if (k && !seen.has(k)) seen.set(k, c.creatureType.replace(/\(.*\)/, '').trim());
    }
    return [...seen.entries()].sort((a, b) => a[1].localeCompare(b[1], 'fr'));
  }, [all]);
  const sources = useMemo(() => [...new Set((all ?? []).map((c) => sourceFamily(c.source)))].sort(), [all]);

  const shown = useMemo(() => {
    const q = norm(query);
    const band = CR_BANDS.find((b) => b.key === cr);
    return (all ?? [])
      .filter(
        (c) =>
          (!type || typeKey(c.creatureType) === type) &&
          (!band || band.test(crValue(c.cr))) &&
          (!source || sourceFamily(c.source) === source) &&
          (!q || norm(c.name).includes(q) || norm(c.creatureType).includes(q)),
      )
      .sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  }, [all, query, type, cr, source]);

  const detail = (all ?? []).find((c) => c.id === focus) ?? null;

  const save = async (draft: CreatureInput) => {
    if (!editing) return;
    try {
      const c = await creaturesApi.save(editing.id, draft);
      setEditing(null);
      await reload();
      setFocus(c.id);
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const remove = async (c: Row) => {
    if (!confirm(`Supprimer la fiche « ${c.name} » du compendium ?`)) return;
    try {
      await creaturesApi.remove(c.id);
      setFocus(null);
      reload();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const place = async (c: Row) => {
    try {
      const tpl = await creaturesApi.template(c.id);
      onPlace(tpl, placeHidden);
      setPlaced(c.id);
      reload();
    } catch (e) {
      alert((e as Error).message);
    }
  };

  const exportAll = () => {
    const data = (all ?? []).map(({ id: _id, uses: _uses, tokenAssetId: _img, ...rest }) => rest);
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'monstres.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal compendium" role="dialog" aria-label="Compendium des monstres">
        <header className="modal-header">
          <h2>🐉 Compendium des monstres</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>

        <div className="cp-filters">
          <input
            ref={searchRef}
            className="search"
            placeholder="Rechercher une créature (nom, type)…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="row">
            <select value={type} onChange={(e) => setType(e.target.value)} title="Type de créature">
              <option value="">Tous les types</option>
              {types.map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
            <select value={cr} onChange={(e) => setCr(e.target.value)} title="Facteur de puissance">
              <option value="">Tous les FP</option>
              {CR_BANDS.map((b) => (
                <option key={b.key} value={b.key}>
                  {b.label}
                </option>
              ))}
            </select>
            <select value={source} onChange={(e) => setSource(e.target.value)} title="Source (règles de 2014 ou de 2024)">
              <option value="">Toutes les sources</option>
              {sources.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
            <span className="muted small">
              {all ? `${shown.length} / ${all.length} fiche${all.length > 1 ? 's' : ''}` : 'Chargement…'}
            </span>
          </div>
        </div>

        <div className="cp-body">
          <ul className="cp-list">
            {error && <li className="error">{error}</li>}
            {all && shown.length === 0 && <li className="muted">Aucune fiche ne correspond. Tu peux la créer en bas.</li>}
            {shown.map((c) => (
              <li
                key={c.id}
                className={focus === c.id ? 'focus' : ''}
                onClick={() => {
                  setFocus(c.id);
                  setEditing(null);
                  setPlaced(null);
                }}
              >
                <span className="cp-name">
                  {c.name}
                  {c.kind === 'npc' && <small className="muted"> · PNJ</small>}
                </span>
                <span className="cp-meta">
                  FP {c.cr} · {c.creatureType || '—'}
                  {/srd/i.test(c.source) && ' · 2014'}
                </span>
              </li>
            ))}
          </ul>
          <aside className="cp-detail">
            {editing ? (
              <CreatureEditor
                draft={editing.draft}
                isNew={editing.id == null}
                onChange={(draft) => setEditing({ ...editing, draft })}
                onSave={save}
                onCancel={() => setEditing(null)}
              />
            ) : !detail ? (
              <p className="muted">Clique sur une créature pour lire sa fiche.</p>
            ) : (
              <>
                <div className="row cp-actions">
                  <button className="primary" onClick={() => place(detail)} title="Pose un pion relié à cette fiche au centre de ta vue">
                    ＋ Poser sur la carte
                  </button>
                  <label className="small check" title="Le pion arrive caché aux joueurs (à révéler ensuite)">
                    <input type="checkbox" checked={placeHidden} onChange={(e) => setPlaceHidden(e.target.checked)} /> caché
                  </label>
                  <button onClick={() => setEditing({ id: detail.id, draft: toInput(detail) })}>✏️ Modifier</button>
                  <button
                    onClick={() => setEditing({ id: null, draft: { ...toInput(detail), name: `${detail.name} (copie)` } })}
                    title="Créer une copie à renommer (ex. une variante plus forte)"
                  >
                    ⧉ Dupliquer
                  </button>
                  <button
                    className="ghost"
                    onClick={() => remove(detail)}
                    disabled={detail.uses > 0}
                    title={detail.uses > 0 ? `Utilisée par ${detail.uses} pion(s) (carte ou « Mes pions ») : retire-les d'abord` : 'Supprimer du compendium'}
                  >
                    🗑️
                  </button>
                </div>
                {placed === detail.id && <p className="small muted">✓ Pion posé au centre de ta vue{placeHidden ? ' (caché)' : ''}.</p>}
                <h3>{detail.name}</h3>
                <StatBlock c={detail} onOpenSpell={setOpenSpellId} />
              </>
            )}
          </aside>
        </div>

        <footer className="cp-footer">
          <div className="row">
            <button onClick={() => setEditing({ id: null, draft: { ...EMPTY_CREATURE, name: query.trim() } })}>＋ Nouvelle fiche</button>
            <button onClick={() => setImporting(true)} title="Fichier JSON (par exemple exporté par ce compendium)">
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
      {openSpellId && <SpellCard spellId={openSpellId} onClose={() => setOpenSpellId(null)} onCast={(_s: Spell) => setOpenSpellId(null)} />}
      {importing && <CreatureImport onClose={() => setImporting(false)} onDone={reload} />}
    </div>
  );
}

const toInput = ({ id: _id, uses: _uses, ...rest }: Row): CreatureInput => rest;

const ABILITY_KEYS: { key: Ability; label: string }[] = [
  { key: 'str', label: 'FOR' },
  { key: 'dex', label: 'DEX' },
  { key: 'con', label: 'CON' },
  { key: 'int', label: 'INT' },
  { key: 'wis', label: 'SAG' },
  { key: 'cha', label: 'CHA' },
];

/**
 * Éditeur d'une fiche. Les listes (traits, actions…) s'écrivent en texte : un paragraphe par entrée, « Nom. texte ».
 * Pour que l'appli sache jouer une attaque, écrire comme dans le livre : « Corps à corps : +4, allonge 1,50 m.
 * Touché : 5 (1d6 + 2) dégâts tranchants. » ; un JS : « JS de Dextérité DD 13, … Échec : 17 (2d10 + 6) dégâts
 * contondants. Réussite : moitié des dégâts. » L'incantation (sorts) d'une fiche existante est gardée telle quelle.
 */
function CreatureEditor({
  draft, isNew, onChange, onSave, onCancel,
}: { draft: CreatureInput; isNew: boolean; onChange: (d: CreatureInput) => void; onSave: (d: CreatureInput) => void; onCancel: () => void }) {
  const set = (patch: Partial<CreatureInput>) => onChange({ ...draft, ...patch });
  // Textes intermédiaires (listes, bonus) : convertis à la sortie du champ, pour ne pas gêner la saisie.
  const [texts, setTexts] = useState(() => ({
    saves: savesToText(draft.saves),
    skills: bonusesToText(draft.skills),
    traits: traitsToText(draft.traits),
    actions: traitsToText(draft.actions),
    bonusActions: traitsToText(draft.bonusActions),
    reactions: traitsToText(draft.reactions),
    legendaryActions: traitsToText(draft.legendaryActions),
  }));
  const fromTexts = (next = texts): CreatureInput => ({
      ...draft,
      saves: savesFromText(next.saves),
      skills: bonusesFromText(next.skills),
      traits: textToTraits(next.traits),
      actions: textToTraits(next.actions),
      bonusActions: textToTraits(next.bonusActions),
      reactions: textToTraits(next.reactions),
      legendaryActions: textToTraits(next.legendaryActions),
    });
  const commit = () => onChange(fromTexts());
  const text = (label: string, key: keyof CreatureInput, props: { placeholder?: string } = {}) => (
    <label className="item-field">
      <span>{label}</span>
      <input value={String(draft[key] ?? '')} onChange={(e) => set({ [key]: e.target.value } as Partial<CreatureInput>)} {...props} />
    </label>
  );
  const number = (label: string, value: number, onSet: (n: number) => void, min = 0) => (
    <label className="item-field small-field">
      <span>{label}</span>
      <input type="number" min={min} value={value} onChange={(e) => onSet(Math.max(min, Math.floor(Number(e.target.value) || 0)))} />
    </label>
  );
  const area = (label: string, key: keyof typeof texts, rows = 4) => (
    <label className="item-field">
      <span>{label}</span>
      <textarea
        rows={rows}
        value={texts[key]}
        onChange={(e) => setTexts({ ...texts, [key]: e.target.value })}
        onBlur={() => commit()}
      />
    </label>
  );
  const speed = (label: string, key: 'walk' | 'fly' | 'swim' | 'climb' | 'burrow') => (
    <label className="item-field small-field">
      <span>{label}</span>
      <input
        type="number"
        min={0}
        step="any"
        value={draft.speed[key] ?? ''}
        onChange={(e) => {
          const s = { ...draft.speed };
          if (e.target.value === '') delete s[key];
          else s[key] = Number(e.target.value);
          set({ speed: s });
        }}
      />
    </label>
  );

  return (
    <form
      className="item-editor creature-editor"
      onSubmit={(e) => {
        e.preventDefault();
        onSave(fromTexts());
      }}
    >
      <h3>{isNew ? 'Nouvelle fiche' : 'Modifier la fiche'}</h3>
      {text('Nom', 'name')}
      <div className="row">
        <label className="item-field small-field">
          <span>Genre</span>
          <select value={draft.kind} onChange={(e) => set({ kind: e.target.value as CreatureInput['kind'] })}>
            <option value="monster">{CREATURE_KIND_LABELS.monster}</option>
            <option value="npc">{CREATURE_KIND_LABELS.npc}</option>
          </select>
        </label>
        <label className="item-field small-field">
          <span>Taille</span>
          <select value={draft.size} onChange={(e) => set({ size: e.target.value as CreatureSize })}>
            {(Object.keys(SIZE_LABELS) as CreatureSize[]).map((s) => (
              <option key={s} value={s}>
                {SIZE_LABELS[s]}
              </option>
            ))}
          </select>
        </label>
        {text('Type', 'creatureType', { placeholder: 'humanoïde (gobelinoïde)' })}
      </div>
      {text('Alignement', 'alignment')}
      <div className="row">
        {number('CA', draft.ac, (n) => set({ ac: n }))}
        {text('Note de CA', 'acNote', { placeholder: 'armure de cuir, bouclier' })}
      </div>
      <div className="row">
        {number('PV', draft.hpMax, (n) => set({ hpMax: n }), 1)}
        {text('Dés de vie', 'hitDice', { placeholder: '2d6' })}
      </div>
      <div className="row">
        {speed('Vitesse (m)', 'walk')}
        {speed('Vol', 'fly')}
        {speed('Nage', 'swim')}
        {speed('Escalade', 'climb')}
        {speed('Fouissement', 'burrow')}
      </div>
      <div className="row">
        {ABILITY_KEYS.map(({ key, label }) =>
          number(label, draft.abilities[key], (n) => set({ abilities: { ...draft.abilities, [key]: n } }), 1),
        )}
      </div>
      <div className="row">
        <label className="item-field">
          <span>Jets de sauvegarde</span>
          <input value={texts.saves} placeholder="Dex +4, Sag +2" onChange={(e) => setTexts({ ...texts, saves: e.target.value })} onBlur={() => commit()} />
        </label>
        <label className="item-field">
          <span>Compétences</span>
          <input value={texts.skills} placeholder="Discrétion +6, Perception +2" onChange={(e) => setTexts({ ...texts, skills: e.target.value })} onBlur={() => commit()} />
        </label>
      </div>
      {text('Vulnérabilités aux dégâts', 'damageVulnerabilities')}
      {text('Résistances aux dégâts', 'damageResistances')}
      {text('Immunités aux dégâts', 'damageImmunities')}
      {text('Immunités aux états', 'conditionImmunities')}
      <div className="row">
        {text('Sens', 'senses', { placeholder: 'vision dans le noir 18 m' })}
        {number('Perception passive', draft.passivePerception, (n) => set({ passivePerception: n }))}
      </div>
      {text('Langues', 'languages')}
      <div className="row">
        {text('FP', 'cr', { placeholder: '1/4' })}
        {number('PX', draft.xp, (n) => set({ xp: n }))}
        {number('Bonus de maîtrise', draft.proficiencyBonus, (n) => set({ proficiencyBonus: n }))}
      </div>
      <p className="small muted">
        Listes : un paragraphe par entrée, « Nom. texte ». Pour qu'une attaque soit jouable depuis la fiche du pion :
        « Corps à corps : +4, allonge 1,50 m. Touché : 5 (1d6 + 2) dégâts tranchants. » (ou « À distance : +4, portée
        24/96 m. … »). Pour un jet de sauvegarde : « JS de Dextérité DD 13, … Échec : 17 (2d10 + 6) dégâts contondants.
        Réussite : moitié des dégâts. »
      </p>
      {area('Traits', 'traits')}
      {area('Actions', 'actions', 6)}
      {area('Actions bonus', 'bonusActions', 2)}
      {area('Réactions', 'reactions', 2)}
      {area('Actions légendaires', 'legendaryActions', 2)}
      <label className="item-field">
        <span>Notes du MJ</span>
        <textarea rows={2} value={draft.notes} onChange={(e) => set({ notes: e.target.value })} />
      </label>
      {text('Source', 'source', { placeholder: 'SRD 5.1, MdJ 2024 p. 347, création du MJ…' })}
      {draft.spellcasting && <p className="small muted">Incantation ({draft.spellcasting.spells.length} sorts) : gardée telle quelle.</p>}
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

const IMPORT_HELP = `[
  {
    "name": "Bandit",
    "kind": "npc",
    "size": "medium",
    "creatureType": "humanoïde",
    "ac": 12,
    "hpMax": 11,
    "hitDice": "2d8 + 2",
    "speed": { "walk": 9 },
    "abilities": { "str": 11, "dex": 12, "con": 12, "int": 10, "wis": 10, "cha": 10 },
    "cr": "1/8",
    "xp": 25,
    "actions": [
      { "name": "Cimeterre", "desc": "Corps à corps : +3, allonge 1,50 m. Touché : 4 (1d6 + 1) dégâts tranchants." }
    ],
    "source": "Création du MJ"
  }
]`;

/** Import JSON : fiches retrouvées par leur nom (complétées ou remplacées), sinon créées. */
function CreatureImport({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'remplir' | 'remplacer'>('remplir');
  const [report, setReport] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const parsed = useMemo(() => (text.trim() ? parseCreatureImport(text) : null), [text]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const run = async () => {
    if (!parsed?.creatures.length) return;
    setBusy(true);
    try {
      const r = await creaturesApi.importMany(parsed.creatures, mode);
      setReport(`✓ ${r.created} créée(s), ${r.updated} complétée(s) ou modifiée(s), ${r.unchanged} inchangée(s).`);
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
      <div className="modal item-import" role="dialog" aria-label="Importer des fiches de monstres">
        <header className="modal-header">
          <h2>📥 Importer des monstres</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>
        <p className="small">
          Ouvre ou colle un fichier <b>.json</b> : un tableau de fiches (comme l'export de ce compendium). Seul le nom
          est obligatoire. Une fiche qui existe déjà (même nom) est complétée, jamais supprimée. Clés : name, kind
          (monster / npc), size (tiny… gargantuan), creatureType, alignment, ac, acNote, hpMax, hitDice, speed (en
          mètres), abilities, saves, skills, damageResistances…, senses, languages, cr, xp, traits, actions,
          bonusActions, reactions, legendaryActions ([{"{"} "name", "desc" {"}"}]), source.
        </p>
        <div className="row">
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const f = e.target.files?.[0];
              if (f) setText(await f.text());
              e.target.value = '';
            }}
          />
          <button className="ghost small" onClick={() => setText(IMPORT_HELP)} title="Remplit la zone avec un exemple">
            Voir un exemple
          </button>
        </div>
        <textarea className="item-import-text" rows={12} value={text} onChange={(e) => setText(e.target.value)} placeholder={IMPORT_HELP} />
        {parsed?.error && <p className="error small">{parsed.error}</p>}
        {parsed && !parsed.error && (
          <p className="small">
            <b>{parsed.creatures.length}</b> fiche(s) lue(s)
            {parsed.skipped > 0 && <span className="muted"> · {parsed.skipped} sans nom ignorée(s)</span>}
            {parsed.creatures.length > 0 && (
              <span className="muted">
                {' '}
                : {parsed.creatures.slice(0, 6).map((c) => c.name).join(', ')}
                {parsed.creatures.length > 6 ? '…' : ''}
              </span>
            )}
          </p>
        )}
        <div className="row">
          <label className="small">
            <input type="radio" checked={mode === 'remplir'} onChange={() => setMode('remplir')} /> Fiches existantes : remplir seulement les champs vides
          </label>
          <label className="small">
            <input type="radio" checked={mode === 'remplacer'} onChange={() => setMode('remplacer')} /> remplacer par ce qui est importé
          </label>
        </div>
        {report && <p className="small">{report}</p>}
        <div className="row cp-footer">
          <button onClick={onClose}>Fermer</button>
          <button className="primary" disabled={busy || !parsed?.creatures.length} onClick={run}>
            Importer {parsed?.creatures.length ? `(${parsed.creatures.length})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
