import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ABILITY_LIST, COIN_LABELS, COIN_NAMES, FEATURE_SOURCE_LABELS, abilityShort, signed, spellLevelLabel } from '../character/common';
import { backgroundsApi, charactersApi, classesApi, featsApi, itemsApi, racesApi, spellsApi, uploadImage } from '../net/useSync';
import { BookRef } from './BookRef';
import { BackgroundPanel } from './BackgroundPanel';
import { ChoiceFields, missingChoices } from './ChoiceFields';
import { ClassFeaturesPanel } from './ClassFeaturesPanel';
import { RacePanel } from './RacePanel';
import { SpellCompendium } from './SpellCompendium';
import { ItemCompendium } from './ItemCompendium';
import { InventoryRow } from './InventoryRow';
import { SpellProgression } from './SpellProgression';
import { ResourcesPanel } from './ResourcesPanel';
import { ComputedPanel } from './ComputedPanel';
import { CreationWizard } from './CreationWizard';
import { HpPanel } from './HpPanel';
import { LevelUp } from './LevelUp';
import { SheetActionsContext, type SheetActions } from './sheetActions';
import { ARMORS } from '../shared/armor';
import {
  ALIGNMENTS,
  SKILLS,
  type Ability,
  type Character,
  type CharacterAttack,
  type CharacterClass,
  type ClassInfo,
  type RaceInfo,
  type BackgroundInfo,
  type SpellSummary,
  type FeatCategory,
  type FeatInfo,
  FEAT_CATEGORY_LABELS,
  type CharacterFeature,
  type CharacterItem,
  type CharacterSpellSlot,
  type FeatureSource,
  type SkillKey,
  MAX_ATTUNED,
} from '../shared/types';

// ------------------------------------------------------------------ petits champs

const toNum = (v: string, def = 0) => (v.trim() === '' || !Number.isFinite(Number(v)) ? def : Number(v));

/**
 * Champ dont la valeur n'est transmise qu'à la fin de la saisie (on quitte le champ ou Entrée).
 * Pour les noms qui créent une entrée de catalogue (race, objet…) : pas de « Da », « Dag »… en base.
 */
function LazyInput({ value, onCommit, ...rest }: { value: string; onCommit: (v: string) => void } & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => draft !== value && onCommit(draft);
  return (
    <input
      {...rest}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

function LazyTxt({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="cs-field">
      <span>{label}</span>
      <LazyInput value={value} onCommit={onChange} />
    </label>
  );
}

/** Listes de la fiche : une ligne qu'on vient d'ajouter (encore sans nom) ne doit pas disparaître au rechargement. */
const LIST_KEYS = ['classes', 'items', 'attacks', 'features'] as const;
function keepBlankRows(server: Character, local: Character | null): Character {
  if (!local || local.id !== server.id) return server;
  const out = { ...server };
  for (const k of LIST_KEYS) {
    const blanks = (local[k] as { name: string }[]).filter((x) => !x.name.trim());
    if (blanks.length) (out[k] as unknown[]) = [...server[k], ...blanks];
  }
  return out;
}

function Txt({ label, value, onChange, list, wide }: { label: string; value: string; onChange: (v: string) => void; list?: string; wide?: boolean }) {
  return (
    <label className={wide ? 'cs-field wide' : 'cs-field'}>
      <span>{label}</span>
      <input value={value} list={list} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

function Num({ label, value, onChange, min = 0, step = 1, placeholder }: { label: string; value: number | null; onChange: (v: number) => void; min?: number; step?: number; placeholder?: string }) {
  return (
    <label className="cs-field num">
      <span>{label}</span>
      <input type="number" min={min} step={step} value={value ?? ''} placeholder={placeholder} onChange={(e) => onChange(toNum(e.target.value, min))} />
    </label>
  );
}

function Area({ label, value, onChange, rows = 2 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <label className="cs-field wide">
      <span>{label}</span>
      <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

/** Une valeur calculée par l'appli (non modifiable). */
function Calc({ label, value, title }: { label: string; value: ReactNode; title?: string }) {
  return (
    <div className="cs-calc" title={title ?? 'Calculé à partir de la fiche'}>
      <span>{label}</span>
      <b>{value}</b>
    </div>
  );
}

function Section({ title, children, open = true }: { title: string; children: ReactNode; open?: boolean }) {
  return (
    <details className="cs-section" open={open}>
      <summary>{title}</summary>
      <div className="cs-body">{children}</div>
    </details>
  );
}

/** Une liste de lignes modifiables (classes, sorts, objets…) avec « ajouter » et « retirer ». */
function Rows<T>({ items, onChange, blank, addLabel, render }: {
  items: T[];
  onChange: (items: T[]) => void;
  blank: () => T;
  addLabel: string;
  render: (item: T, set: (patch: Partial<T>) => void) => ReactNode;
}) {
  return (
    <div className="cs-rows">
      {items.map((it, i) => (
        <div className="cs-row" key={i}>
          {render(it, (patch) => onChange(items.map((x, j) => (j === i ? { ...x, ...patch } : x))))}
          <button className="ghost cs-remove" onClick={() => onChange(items.filter((_, j) => j !== i))} title="Retirer">
            ✕
          </button>
        </div>
      ))}
      <button className="cs-add" onClick={() => onChange([...items, blank()])}>
        ＋ {addLabel}
      </button>
    </div>
  );
}

// ------------------------------------------------------------------ la fiche

type SaveState = 'saved' | 'pending' | 'error';

/** Fiche d'un personnage joueur, côté MJ : tout est modifiable, enregistré automatiquement. */
export function CharacterSheet({
  id,
  characterEvent,
  onClose,
  qrShown,
  onShowQr,
}: {
  id: string;
  characterEvent: { id: string; n: number } | null;
  onClose: () => void;
  qrShown: boolean;
  onShowQr: (id: string | null) => void;
}) {
  const [c, setC] = useState<Character | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>('saved');
  const latest = useRef<Character | null>(null);
  const dirty = useRef(false); // modifié depuis le dernier envoi
  const inFlight = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [compendiumOpen, setCompendiumOpen] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  // Noms du compendium des objets, proposés quand on tape un objet dans l'inventaire
  const [itemNames, setItemNames] = useState<string[]>([]);
  useEffect(() => {
    itemsApi.list().then((l) => setItemNames(l.map((x) => x.name))).catch(() => {});
  }, [itemsOpen]);
  // Assistant de création : ouvert d'office sur une fiche vierge (ni classe, ni espèce, ni historique)
  const [wizard, setWizard] = useState(false);
  const [levelUp, setLevelUp] = useState(false); // montée de niveau, déclenchée par le MJ
  const wizardAuto = useRef<string | null>(null);
  useEffect(() => {
    if (!c || wizardAuto.current === c.id) return;
    wizardAuto.current = c.id;
    setWizard(!c.classes.length && !c.raceName && !c.backgroundName);
    setLevelUp(false);
  }, [c?.id]);
  const [catalog, setCatalog] = useState<ClassInfo[]>([]); // classes et sous-classes à choisir
  const [featCatalog, setFeatCatalog] = useState<FeatInfo[]>([]); // dons à choisir (MdJ 2024 chapitre 5)
  const [raceCatalog, setRaceCatalog] = useState<RaceInfo[]>([]); // espèces à choisir
  const [bgCatalog, setBgCatalog] = useState<BackgroundInfo[]>([]); // historiques à choisir
  const [spellList, setSpellList] = useState<SpellSummary[]>([]); // sorts proposés par les choix (Initié à la magie)
  useEffect(() => {
    racesApi.list().then(setRaceCatalog).catch(() => {});
    backgroundsApi.list().then(setBgCatalog).catch(() => {});
    spellsApi.list().then(setSpellList).catch(() => {});
    classesApi.list().then(setCatalog).catch(() => {});
    featsApi.list().then(setFeatCatalog).catch(() => {});
  }, []);

  // Chargement (et rechargement quand la fiche change ailleurs, ex. PV modifiés sur le pion).
  useEffect(() => {
    if (dirty.current || inFlight.current) return; // ne pas écraser ce qu'on est en train de taper
    if (characterEvent && characterEvent.id !== id && latest.current?.id === id) return;
    charactersApi
      .get(id)
      .then((ch) => {
        if (dirty.current) return;
        latest.current = keepBlankRows(ch, latest.current);
        setC(latest.current);
        setError(null);
      })
      .catch((e: Error) => setError(e.message));
  }, [id, characterEvent?.n]);

  // Changement de personnage : on envoie d'abord ce qui reste à enregistrer.
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
      if (dirty.current && latest.current) charactersApi.update(latest.current).catch(() => {});
      dirty.current = false;
    },
    [id],
  );

  const save = async () => {
    timer.current = null;
    const current = latest.current;
    if (!current || inFlight.current) return;
    dirty.current = false;
    inFlight.current = true;
    try {
      const saved = await charactersApi.update(current);
      // Valeurs recalculées par le serveur (modificateurs, DD…). Si on a retapé entre-temps, on garde la saisie.
      const next = dirty.current ? { ...latest.current!, derived: saved.derived } : keepBlankRows(saved, latest.current);
      latest.current = next;
      setC(next);
      setSaveState(dirty.current ? 'pending' : 'saved');
    } catch (e) {
      dirty.current = true;
      setSaveState('error');
      setError((e as Error).message);
    } finally {
      inFlight.current = false;
      if (dirty.current) schedule();
    }
  };
  const schedule = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(save, 600);
  };

  /** Action faite par le serveur : on enregistre d'abord ce qui est en cours, puis on reprend la fiche renvoyée. */
  const serverAction = async (run: () => Promise<Character>) => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    try {
      if (dirty.current && latest.current) {
        dirty.current = false;
        await charactersApi.update(latest.current);
      }
      const next = await run();
      latest.current = keepBlankRows(next, latest.current);
      setC(latest.current);
      setSaveState('saved');
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const sheetActions: SheetActions = {
    startingGear: (kind, sourceId) => serverAction(() => charactersApi.startingGear(id, kind, sourceId)),
    weaponAttacks: () => serverAction(() => charactersApi.weaponAttacks(id)),
  };

  const update = (patch: Partial<Character>) => {
    if (!latest.current) return;
    latest.current = { ...latest.current, ...patch };
    setC(latest.current);
    dirty.current = true;
    setSaveState('pending');
    schedule();
  };

  const changePortrait = async (file: File) => {
    try {
      const asset = await uploadImage(file, 'token');
      update({ portraitUrl: asset.url });
    } catch (e) {
      setError(`Image refusée : ${(e as Error).message}`);
    }
  };

  const newLink = async () => {
    if (!c) return;
    if (!confirm(`Créer un nouveau lien pour ${c.name} ?\n\nL'ancien QR code ne marchera plus : le téléphone devra scanner le nouveau.`)) return;
    try {
      const { code } = await charactersApi.newCode(c.id);
      latest.current = { ...latest.current!, accessCode: code };
      setC(latest.current);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!c) {
    return (
      <aside className="stat-sheet char-sheet">
        <header className="sb-header">
          <h2>Personnage</h2>
          <button className="ghost" onClick={onClose}>✕</button>
        </header>
        {error ? <p className="error">{error}</p> : <p className="muted">Chargement…</p>}
      </aside>
    );
  }

  const d = c.derived;
  const setAbility = (k: Ability, v: number) => update({ abilities: { ...c.abilities, [k]: v } });
  const toggleSave = (k: Ability) =>
    update({ saveProfs: c.saveProfs.includes(k) ? c.saveProfs.filter((x) => x !== k) : [...c.saveProfs, k] });
  const cycleSkill = (k: SkillKey) => {
    const cur = c.skillProfs[k] ?? 0;
    // Maîtrise donnée par les origines : le clic passe seulement de « maîtrise » à « expertise » et retour
    const next = (d.grantedSkills[k] ? (cur === 2 ? 0 : 2) : (cur + 1) % 3) as 0 | 1 | 2;
    const skillProfs = { ...c.skillProfs };
    if (next === 0) delete skillProfs[k];
    else skillProfs[k] = next;
    update({ skillProfs });
  };
  const spellsByLevel = c.spells; // dans l'ordre reçu (triés par niveau à l'ouverture)

  return (
    <SheetActionsContext.Provider value={sheetActions}>
    <aside className="stat-sheet char-sheet">
      <header className="cs-header">
        <button className="cs-portrait" onClick={() => fileInput.current?.click()} title="Changer le portrait (aussi l'image de son pion)">
          {c.portraitUrl ? <img src={c.portraitUrl} alt="" /> : <span>🖼️</span>}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) changePortrait(f);
            e.target.value = '';
          }}
        />
        <div className="cs-title">
          <input className="cs-name" value={c.name} onChange={(e) => update({ name: e.target.value })} aria-label="Nom du personnage" />
          <span className="muted small">
            {[c.classes.map((k) => `${k.name}${k.subclass ? ` (${k.subclass})` : ''} ${k.level}`).join(' / '), c.raceName]
              .filter(Boolean)
              .join(' · ') || 'Fiche à remplir'}
          </span>
          <span className={`save-state ${saveState === 'saved' ? '' : 'pending'}`}>
            {saveState === 'saved' ? '✓ Enregistré' : saveState === 'pending' ? 'Enregistrement…' : '⚠️ Non enregistré'}
          </span>
        </div>
        <div className="cs-head-actions">
          <button
            className={levelUp ? 'active' : ''}
            onClick={() => setLevelUp(!levelUp)}
            disabled={!c.classes.length}
            title={c.classes.length ? 'Monter de niveau (MdJ 2024 p. 42)' : "Choisissez d'abord une classe"}
          >
            ⬆️
          </button>
          <button className={wizard ? 'active' : ''} onClick={() => { setWizard(!wizard); setLevelUp(false); }} title={wizard ? 'Fiche complète' : 'Assistant de création (MdJ 2024 chapitre 2)'}>
            🧭
          </button>
          <button className={qrShown ? 'active' : ''} onClick={() => onShowQr(qrShown ? null : c.id)} title="QR code de la fiche sur la télé">
            📱
          </button>
          <button className="ghost" onClick={onClose} title="Fermer (Échap)">
            ✕
          </button>
        </div>
      </header>
      {error && <p className="error small">{error}</p>}

      {levelUp ? (
        <LevelUp c={c} update={update} catalog={catalog} featCatalog={featCatalog} spells={spellList} onClose={() => setLevelUp(false)} />
      ) : wizard ? (
        <CreationWizard
          c={c}
          update={update}
          catalog={catalog}
          raceCatalog={raceCatalog}
          bgCatalog={bgCatalog}
          featCatalog={featCatalog}
          spells={spellList}
          onDone={() => setWizard(false)}
        />
      ) : (
      <>
      <Section title="Identité">
        <div className="cs-grid">
          <Txt label="Joueur" value={c.playerName} onChange={(v) => update({ playerName: v })} />
          <label className="cs-field">
            <span>Race</span>
            <select value={c.raceName} onChange={(e) => update({ raceName: e.target.value })} title="Espèce (catalogue)">
              <option value="">— choisir une espèce —</option>
              {c.raceName && !raceCatalog.some((r) => r.name === c.raceName) && <option value={c.raceName}>{c.raceName}</option>}
              {[...raceCatalog]
                .sort((a, b) => a.name.localeCompare(b.name, 'fr'))
                .map((r) => (
                  <option key={r.id} value={r.name}>
                    {r.name}
                  </option>
                ))}
            </select>
          </label>
          <label className="cs-field">
            <span>Historique</span>
            <select value={c.backgroundName} onChange={(e) => update({ backgroundName: e.target.value })} title="Historique (catalogue)">
              <option value="">— choisir un historique —</option>
              {c.backgroundName && !bgCatalog.some((b) => b.name === c.backgroundName) && <option value={c.backgroundName}>{c.backgroundName}</option>}
              {bgCatalog.map((b) => (
                <option key={b.id} value={b.name}>
                  {b.name}
                  {!b.effects.length && !b.featId ? ' (hors livre)' : ''}
                </option>
              ))}
            </select>
          </label>
          <Txt label="Alignement" value={c.alignment} list="cs-alignments" onChange={(v) => update({ alignment: v })} />
          <Num label="Points d'expérience" value={c.xp} onChange={(v) => update({ xp: v })} />
        </div>
        {(() => {
          const race = raceCatalog.find((r) => r.name === c.raceName);
          return race ? <RacePanel c={c} race={race} featCatalog={featCatalog} spells={spellList} update={update} /> : null;
        })()}
        {(() => {
          const bg = bgCatalog.find((b) => b.name === c.backgroundName);
          return bg ? <BackgroundPanel c={c} bg={bg} featCatalog={featCatalog} spells={spellList} update={update} /> : null;
        })()}
        <datalist id="cs-alignments">
          {ALIGNMENTS.map((a) => (
            <option key={a} value={a} />
          ))}
        </datalist>
        <h4>Classes</h4>
        <Rows<CharacterClass>
          items={c.classes}
          onChange={(classes) => update({ classes })}
          blank={() => ({ classId: '', name: '', subclassId: null, subclass: '', level: 1, hitDie: '', spellAbility: null })}
          addLabel="classe (multiclassage)"
          render={(k, set) => {
            const info = catalog.find((x) => x.id === k.classId);
            const tooEarly = !!k.subclassId && info?.subclassLevel != null && k.level < info.subclassLevel;
            return (
              <>
                <select
                  className="grow"
                  value={k.classId}
                  onChange={(e) => {
                    const next = catalog.find((x) => x.id === e.target.value);
                    if (next) set({ classId: next.id, name: next.name, subclassId: null, subclass: '', hitDie: next.hitDie, spellAbility: next.spellAbility });
                  }}
                  title="Classe (catalogue)"
                >
                  {!info && <option value="">— choisir une classe —</option>}
                  {catalog.map((x) => (
                    <option key={x.id} value={x.id}>
                      {x.name}
                    </option>
                  ))}
                </select>
                <select
                  className="grow"
                  value={k.subclassId ?? ''}
                  disabled={!info}
                  onChange={(e) => {
                    const sc = info?.subclasses.find((s) => s.id === e.target.value);
                    set({ subclassId: sc?.id ?? null, subclass: sc?.name ?? '' });
                  }}
                  title={info?.subclassLevel ? `Sous-classe : au niveau ${info.subclassLevel} de ${info.name}` : 'Sous-classe'}
                >
                  <option value="">— pas de sous-classe —</option>
                  {info?.subclasses.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <label className="inline" title="Niveau">
                  niv.
                  <input type="number" className="tiny" min={1} max={20} value={k.level} onChange={(e) => set({ level: toNum(e.target.value, 1) })} />
                </label>
                {info && (
                  <span className="muted small" title="Vient de la classe (catalogue)">
                    {info.hitDie || '—'} · {info.spellAbility ? `sorts : ${abilityShort(info.spellAbility)}` : 'pas de sorts'}
                  </span>
                )}
                {tooEarly && (
                  <span className="warn small" title={`La sous-classe se choisit au niveau ${info!.subclassLevel} de ${info!.name}`}>
                    ⚠️ sous-classe au niv. {info!.subclassLevel}
                  </span>
                )}
              </>
            );
          }}
        />
        {c.classes.map((k, i) => {
          const info = catalog.find((x) => x.id === k.classId);
          if (!info) return null;
          const effects = i === 0 ? info.effects : info.multiclassEffects;
          const src = { sourceKind: 'classe', sourceId: info.id } as const;
          const missing = missingChoices(c, src, effects);
          return (
            <div key={`${info.id}-${i}`}>
            {info.description && <details className="cs-feat cs-race" open={missing}>
              <summary>
                <b>Traits de base · {info.name}</b>
                {i > 0 && <span className="muted small"> · multiclassage : seulement les traits de l'encadré « En tant que personnage multiclassé »</span>}
                {missing && <span className="warn small"> · choix à faire</span>}
              </summary>
              {info.description.split('\n').map((line, j) => {
                const m = /^([^.]{2,45}?)\. (.*)$/.exec(line);
                return <p key={j} className="small">{m ? <><b>{m[1]}.</b> {m[2]}</> : line}</p>;
              })}
              <ChoiceFields c={c} src={src} effects={effects} update={update} featCatalog={featCatalog} spells={spellList} />
              <p><BookRef source={info.source} /></p>
            </details>}
            <ClassFeaturesPanel c={c} k={k} info={info} update={update} featCatalog={featCatalog} spells={spellList} />
            </div>
          );
        })}
      </Section>

      <Section title="Caractéristiques et sauvegardes">
        <div className="cs-abilities">
          {ABILITY_LIST.map((a) => (
            <div key={a.key} className="cs-ability" title={a.name}>
              <b>{a.short}</b>
              <span className="cs-mod">{signed(d.mods[a.key])}</span>
              <input
                type="number"
                min={1}
                max={30}
                value={c.abilities[a.key]}
                onChange={(e) => setAbility(a.key, toNum(e.target.value, 10))}
                title={d.abilityBonus[a.key] ? "Valeur saisie, avant les bonus de l'historique et des dons" : undefined}
              />
              {!!d.abilityBonus[a.key] && (
                <small className="cs-ability-bonus" title="Bonus de l'historique et des dons (MdJ 2024 p. 177, 199 : jamais au-dessus de 20 ; 30 avec une Faveur épique)">
                  +{d.abilityBonus[a.key]} = <b>{d.abilities[a.key]}</b>
                </small>
              )}
              <label className="cs-save" title={d.grantedSaves[a.key] ? `Maîtrise donnée par : ${d.grantedSaves[a.key]}` : 'Maîtrise du jet de sauvegarde'}>
                <input
                  type="checkbox"
                  checked={c.saveProfs.includes(a.key) || !!d.grantedSaves[a.key]}
                  disabled={!!d.grantedSaves[a.key]}
                  onChange={() => toggleSave(a.key)}
                />
                JS {signed(d.saves[a.key])}
              </label>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Combat">
        <div className="cs-grid">
          {c.wildShape ? (
            <Calc label="Classe d'armure" value={c.ac} title={`Forme sauvage : ${c.wildShape.form} (MdJ 2024 p. 80${c.derived.wildShape?.moon ? ', Cercle de la Lune p. 86' : ''})`} />
          ) : c.acAuto ? (
            <Calc label="Classe d'armure" value={d.armor.ac} title={`Calculée d'après l'équipement : ${d.armor.formula}`} />
          ) : (
            <Num label="Classe d'armure" value={c.ac} onChange={(v) => update({ ac: v })} />
          )}
          <Calc label="Initiative" value={signed(d.initiative)} />
          {c.wildShape ? (
            <Calc label="Vitesse (m)" value={String(c.speedM).replace('.', ',')} title={`Forme sauvage : ${c.wildShape.form}`} />
          ) : c.speedAuto && d.autoSpeed.m != null ? (
            <Calc label="Vitesse (m)" value={String(d.autoSpeed.m).replace('.', ',')} title={`Calculée : ${d.autoSpeed.formula}`} />
          ) : (
            <Num label="Vitesse (m)" value={c.speedM} step={1.5} onChange={(v) => update({ speedM: v })} />
          )}
          <Calc label="Bonus de maîtrise" value={signed(d.proficiencyBonus)} title={`Calculé : niveau ${d.level}`} />
          {c.hpAuto && d.hp ? (
            <Calc label="PV max" value={d.hp.max} title="Calculés d'après les classes, la Constitution et les bonus (MdJ 2024 p. 40, 42, 44)" />
          ) : (
            <Num label="PV max" value={c.hpMax} min={1} onChange={(v) => update({ hpMax: v })} />
          )}
          <label className="cs-field num" title="Vide = PV au maximum">
            <span>PV actuels</span>
            <input type="number" min={0} value={c.hpCurrent ?? ''} placeholder={String(c.hpMax)} onChange={(e) => update({ hpCurrent: e.target.value === '' ? null : toNum(e.target.value) })} />
          </label>
          <Num label="PV temporaires" value={c.hpTemp} onChange={(v) => update({ hpTemp: v })} />
          <Calc label="Dés de vie" value={d.hitDice || '—'} />
          <Num label="Dés de vie utilisés" value={c.hitDiceUsed} onChange={(v) => update({ hitDiceUsed: v })} />
          <Calc label="Perception passive" value={d.passivePerception} />
        </div>
        <div className="row">
          <label className="check" title="CA = armure et bouclier cochés « équipé » dans l'Équipement (MdJ 2024 p. 219), ou CA sans armure. Décoché : la CA saisie.">
            <input type="checkbox" checked={c.acAuto} onChange={(e) => update({ acAuto: e.target.checked, ac: d.armor.ac })} />
            CA calculée
          </label>
          <label className="check" title="Vitesse = celle de l'espèce + bonus des aptitudes, − 3 m si la Force manque pour l'armure (MdJ 2024 p. 219). Décoché : la Vitesse saisie.">
            <input
              type="checkbox"
              checked={c.speedAuto}
              onChange={(e) => update({ speedAuto: e.target.checked, ...(d.autoSpeed.m != null ? { speedM: d.autoSpeed.m } : {}) })}
            />
            Vitesse calculée
          </label>
          <label className="check" title="PV max = niveau 1 de la classe, puis dé de vie (jet ou valeur fixe) à chaque niveau, + mod. de Constitution, + bonus (MdJ 2024 p. 40, 42). Décoché : le PV max saisi.">
            <input type="checkbox" checked={c.hpAuto} onChange={(e) => update({ hpAuto: e.target.checked, ...(e.target.checked && d.hp ? { hpMax: d.hp.max } : {}) })} />
            PV calculés
          </label>
        </div>
        <HpPanel c={c} update={update} />
        <div className="row">
          <label className="check" title="MdJ 2024 p. 368 : dépensez-la pour rejouer aussitôt un dé que vous venez de lancer (nouveau jet conservé). On l'a ou pas : elle ne se cumule pas.">
            <input type="checkbox" checked={c.inspiration} onChange={(e) => update({ inspiration: e.target.checked })} />
            Inspiration héroïque
          </label>
          <span className="muted small">Jets contre la mort :</span>
          <DeathBoxes label="Succès" value={c.deathSuccesses} onChange={(v) => update({ deathSuccesses: v })} />
          <DeathBoxes label="Échecs" value={c.deathFailures} onChange={(v) => update({ deathFailures: v })} />
        </div>
        <ComputedPanel c={c} baseSpeed={raceCatalog.find((r) => r.name === c.raceName)?.speedM ?? null} update={update} />
        <ResourcesPanel c={c} update={update} />
      </Section>

      <Section title="Compétences">
        <p className="muted small">Clic sur le rond : ○ aucune · ● maîtrise · ◆ expertise</p>
        <ul className="cs-skills">
          {(Object.keys(SKILLS) as SkillKey[]).map((k) => {
            const granted = d.grantedSkills[k];
            const base = Math.max(c.skillProfs[k] ?? 0, granted ? 1 : 0);
            const p = base >= 1 && d.grantedExpertise[k] ? 2 : base;
            return (
              <li key={k}>
                <button
                  className={`ghost cs-prof${granted ? ' granted' : ''}`}
                  onClick={() => cycleSkill(k)}
                  title={[granted && `Maîtrise donnée par : ${granted} (clic : expertise ou non)`, d.grantedExpertise[k] && `Expertise donnée par : ${d.grantedExpertise[k]}`].filter(Boolean).join(' · ') || 'Maîtrise'}
                >
                  {p === 2 ? '◆' : p === 1 ? '●' : '○'}
                </button>
                <span className="cs-skill-val">{signed(d.skills[k])}</span>
                <span>
                  {SKILLS[k].label} <span className="muted">({abilityShort(SKILLS[k].ability)})</span>
                </span>
              </li>
            );
          })}
        </ul>
      </Section>

      <Section title="Sorts">
        <div className="cs-grid">
          <Calc label="Caractéristique" value={abilityShort(d.spellAbility) || '—'} title="Celle de la classe (section Identité)" />
          <Calc label="DD de sauvegarde" value={d.spellSaveDc ?? '—'} />
          <Calc label="Bonus d'attaque" value={d.spellAttack == null ? '—' : signed(d.spellAttack)} />
        </div>
        <SpellProgression c={c} update={update} />
        <h4>Emplacements</h4>
        <Rows<CharacterSpellSlot>
          items={c.spellSlots}
          onChange={(spellSlots) => update({ spellSlots })}
          blank={() => ({ level: 1, kind: 'normal', max: 1, used: 0 })}
          addLabel="emplacements"
          render={(s, set) => (
            <>
              <label className="inline">
                niv.
                <input type="number" className="tiny" min={1} max={9} value={s.level} onChange={(e) => set({ level: toNum(e.target.value, 1) })} />
              </label>
              <select value={s.kind} onChange={(e) => set({ kind: e.target.value as CharacterSpellSlot['kind'] })}>
                <option value="normal">normal</option>
                <option value="pacte">pacte</option>
              </select>
              <label className="inline">
                utilisés
                <input type="number" className="tiny" min={0} max={s.max + (s.created ?? 0)} value={s.used} onChange={(e) => set({ used: toNum(e.target.value) })} />
              </label>
              <label className="inline">
                sur
                <input type="number" className="tiny" min={0} value={s.max} onChange={(e) => set({ max: toNum(e.target.value) })} />
              </label>
              {(s.created ?? 0) > 0 && (
                <span className="muted small" title="Créés avec des points de Sorcellerie (MdJ 2024 p. 93) : disparaissent au Repos long">
                  + {s.created} créé(s){' '}
                  <button className="ghost small" onClick={() => set({ created: 0, used: Math.min(s.used, s.max) })}>
                    Retirer
                  </button>
                </span>
              )}
            </>
          )}
        />
        <h4>Sorts connus</h4>
        <div className="cs-rows">
          {spellsByLevel.map((s, i) => (
            <div className="cs-row" key={s.spellId || i}>
              <span className="cs-spell-level">{s.level === 0 ? 'mineur' : `niv. ${s.level}`}</span>
              <span className="grow cs-spell-name" title={s.hasDetails ? 'Fiche du sort remplie' : 'Fiche du sort à remplir (Compendium)'}>
                {s.name}
                {!s.hasDetails && <small className="muted"> · à remplir</small>}
                {s.castable && <small className="muted"> · ✨ lançable du téléphone</small>}
                {s.grantedBy && (
                  <small className="muted" title="Donné par un trait d'espèce : suit l'espèce, la variante et le niveau">
                    {' '}
                    · 🧬 {s.grantedBy}
                    {s.ability ? ` (${abilityShort(s.ability)})` : ''}
                    {s.freeCast === 'volonte' ? ' · sans emplacement, à volonté (plus bas niveau)' : s.freeCast === 'rituel' ? ' · uniquement comme rituel' : s.freeCast ? ` · 1× sans emplacement / Repos ${s.freeCast === 'repos_court' ? 'court ou long' : 'long'}` : ''}
                  </small>
                )}
                {s.grantedBy && !s.ability && <small className="warn"> · caractéristique à choisir (Espèce)</small>}
              </span>
              <label className="inline" title={s.alwaysPrepared ? "Toujours préparé (trait d'espèce)" : 'Préparé (case cochée sur la fiche)'}>
                <input
                  type="checkbox"
                  checked={s.prepared}
                  disabled={s.alwaysPrepared}
                  onChange={(e) => update({ spells: spellsByLevel.map((x, j) => (j === i ? { ...x, prepared: e.target.checked } : x)) })}
                />
                préparé
              </label>
              {s.grantedBy ? (
                <span className="cs-remove" />
              ) : (
                <button className="ghost cs-remove" onClick={() => update({ spells: spellsByLevel.filter((_, j) => j !== i) })} title="Retirer ce sort du personnage">
                  ✕
                </button>
              )}
            </div>
          ))}
          <button className="cs-add" onClick={() => setCompendiumOpen(true)}>
            ＋ Ajouter des sorts (Compendium)
          </button>
        </div>
        {compendiumOpen && (
          <SpellCompendium
            known={spellsByLevel.map((s) => s.spellId)}
            defaultClass={c.classes.find((k) => k.spellAbility)?.name ?? null}
            onClose={() => setCompendiumOpen(false)}
            onAdd={(added) =>
              update({
                spells: [
                  ...spellsByLevel,
                  ...added.map((a) => ({ spellId: a.id, name: a.name, level: a.level, prepared: false, hasDetails: a.hasDetails, castable: false })),
                ].sort((x, y) => x.level - y.level),
              })
            }
          />
        )}
        <p className="muted small">
          {spellsByLevel.length > 0 &&
            [...new Set(spellsByLevel.map((s) => s.level))].map((l) => `${spellLevelLabel(l)} : ${spellsByLevel.filter((s) => s.level === l).length}`).join(' · ')}
        </p>
      </Section>

      <Section title="Attaques">
        <Rows<CharacterAttack>
          items={c.attacks}
          onChange={(attacks) => update({ attacks })}
          blank={() => ({ id: '', name: '', attackBonus: '', damage: '', notes: '', itemId: null })}
          addLabel="attaque"
          render={(a, set) => (
            <>
              <input className="grow" placeholder="Nom" value={a.name} onChange={(e) => set({ name: e.target.value })} />
              <input className="tiny" placeholder="+3" value={a.attackBonus} onChange={(e) => set({ attackBonus: e.target.value })} title="Bonus d'attaque" />
              <input className="grow" placeholder="1d4+1 perforant" value={a.damage} onChange={(e) => set({ damage: e.target.value })} title="Dégâts / type" />
              <input className="full" placeholder="Notes (propriétés, portée…)" value={a.notes} onChange={(e) => set({ notes: e.target.value })} />
            </>
          )}
        />
        <button
          className="ghost small"
          onClick={() => sheetActions.weaponAttacks()}
          title="Une ligne par arme du livre de l'Équipement qui n'en a pas ; les lignes liées à une arme sont recalculées (bonus, dégâts, propriétés, botte ; MdJ 2024 p. 213-215)"
        >
          ⚔️ Attaques d'après les armes
        </button>
      </Section>

      <Section title="Équipement" open={false}>
        <div className="cs-coins">
          {(Object.keys(COIN_LABELS) as (keyof typeof COIN_LABELS)[]).map((k) => (
            <label key={k} title={`Pièces d'${COIN_NAMES[k]}`}>
              <span>{COIN_LABELS[k]}</span>
              <input type="number" min={0} value={c.coins[k]} onChange={(e) => update({ coins: { ...c.coins, [k]: toNum(e.target.value) } })} />
            </label>
          ))}
        </div>
        <datalist id="cs-armors">
          {[...new Set([...ARMORS.map((a) => a.name), ...itemNames])].map((n) => (
            <option key={n} value={n} />
          ))}
        </datalist>
        <p className="muted small">
          Armure et bouclier cochés « équipé » : la CA se calcule (MdJ 2024 p. 219). Bonus magique : « +1 » à la fin du nom (« Bouclier +1 »).
        </p>
        <Rows<CharacterItem>
          items={c.items}
          onChange={(items) => update({ items })}
          blank={() => ({ id: '', itemId: '', name: '', quantity: 1, equipped: false, weightKg: null, notes: '' })}
          addLabel="objet"
          render={(it, set) => (
            <InventoryRow
              it={it}
              set={set}
              attunedCount={c.items.filter((x) => x.attuned).length}
              nameInput={<LazyInput className="grow" placeholder="Objet" list="cs-armors" value={it.name} onCommit={(v) => set({ name: v })} />}
            />
          )}
        />
        {c.items.some((x) => x.attuned || x.info?.attunement) && (
          <p className="small" title="MdJ 2024 p. 232">
            ✨ Harmonisation : {c.items.filter((x) => x.attuned).length} / {MAX_ATTUNED} objets
          </p>
        )}
        <button className="cs-add" onClick={() => setItemsOpen(true)}>
          ＋ Ajouter des objets (Compendium)
        </button>
        {itemsOpen && (
          <ItemCompendium
            onClose={() => setItemsOpen(false)}
            onAdd={(item, quantity) => {
              // Même objet déjà dans le sac (sans note) : on augmente la quantité
              const i = c.items.findIndex((x) => x.name.toLowerCase() === item.name.toLowerCase() && !x.notes);
              update({
                items:
                  i >= 0
                    ? c.items.map((x, j) => (j === i ? { ...x, quantity: x.quantity + quantity } : x))
                    : [...c.items, { id: '', itemId: item.id, name: item.name, quantity, equipped: false, weightKg: item.weightKg, notes: '' }],
              });
            }}
          />
        )}
      </Section>

      <Section title="Dons" open={c.feats.length > 0}>
        {c.feats.length === 0 && <p className="muted small">Aucun don.</p>}
        {c.feats.map((f, i) => {
          const info = featCatalog.find((x) => x.id === f.featId);
          return (
            <details key={f.id || `new-${i}`} className="cs-feat">
              <summary>
                <b>{f.name}</b> <span className="muted small">· {FEAT_CATEGORY_LABELS[f.category]}</span>
                {info?.repeatable && <span className="muted small"> · répétable</span>}
                {f.originKind === 'race_trait' || f.originKind === 'historique' ? (
                  <span
                    className="muted small"
                    title={f.originKind === 'race_trait' ? "Accordé par un trait d'espèce : changer le choix du trait pour le retirer" : "Accordé par l'historique : changer d'historique pour le retirer"}
                  >
                    {' '}
                    · par {f.originKind === 'race_trait' ? "l'espèce" : "l'historique"}
                  </span>
                ) : (
                  <button
                    className="ghost cs-remove"
                    title="Retirer ce don"
                    onClick={(e) => {
                      e.preventDefault();
                      update({ feats: c.feats.filter((_, j) => j !== i) });
                    }}
                  >
                    ✕
                  </button>
                )}
              </summary>
              {info?.description.split('\n').map((line, k) => {
                // « Intitulé. texte » : intitulé en gras, comme dans le livre
                const m = /^([^.]{2,60}?)\. (.*)$/.exec(line);
                return <p key={k} className="small">{m ? <><b>{m[1]}.</b> {m[2]}</> : line}</p>;
              })}
              {info && f.id && (
                <ChoiceFields
                  c={c}
                  src={{ sourceKind: 'don', sourceId: f.id }}
                  effects={info.effects}
                  update={update}
                  featCatalog={featCatalog}
                  spells={spellList}
                  locked={f.originKind === 'historique' ? bgCatalog.find((b) => b.id === f.originId)?.featPreset : undefined}
                />
              )}
              {info && <p><BookRef source={info.source} /></p>}
            </details>
          );
        })}
        <select
          value=""
          onChange={(e) => {
            const f = featCatalog.find((x) => x.id === e.target.value);
            if (f) update({ feats: [...c.feats, { id: '', featId: f.id, name: f.name, category: f.category, originKind: 'manuel', originId: '' }] });
          }}
          title="Un don ne se prend qu'une fois, sauf s'il est « Répétable » (MdJ 2024 p. 199)"
        >
          <option value="">＋ ajouter un don…</option>
          {(Object.keys(FEAT_CATEGORY_LABELS) as FeatCategory[]).map((cat) => {
            const list = featCatalog.filter((x) => x.category === cat);
            return list.length ? (
              <optgroup key={cat} label={FEAT_CATEGORY_LABELS[cat]}>
                {list.map((x) => (
                  <option key={x.id} value={x.id} disabled={!x.repeatable && c.feats.some((cf) => cf.featId === x.id)}>
                    {x.name}
                    {x.repeatable ? ' (répétable)' : ''}
                  </option>
                ))}
              </optgroup>
            ) : null;
          })}
        </select>
      </Section>

      <Section title="Capacités et traits" open={false}>
        <Rows<CharacterFeature>
          items={c.features}
          onChange={(features) => update({ features })}
          blank={() => ({ featureId: '', name: '', description: '', sourceType: 'classe', sourceName: c.classes[0]?.name ?? '' })}
          addLabel="capacité"
          render={(f, set) => (
            <>
              <LazyInput className="grow" placeholder="Nom" value={f.name} onCommit={(v) => set({ name: v })} />
              <select value={f.sourceType} onChange={(e) => set({ sourceType: e.target.value as FeatureSource })} title="Origine">
                {(Object.keys(FEATURE_SOURCE_LABELS) as FeatureSource[]).map((k) => (
                  <option key={k} value={k}>
                    {FEATURE_SOURCE_LABELS[k]}
                  </option>
                ))}
              </select>
              <LazyInput className="tiny wide-tiny" placeholder="ex. Occultiste" value={f.sourceName} onCommit={(v) => set({ sourceName: v })} title="Nom de la classe / race / historique" />
              <textarea className="full" rows={2} placeholder="Description (partagée avec les autres personnages qui ont cette capacité)" value={f.description} onChange={(e) => set({ description: e.target.value })} />
            </>
          )}
        />
      </Section>

      <Section title="Maîtrises et langues" open={false}>
        <Txt wide label="Armes" value={c.profWeapons} onChange={(v) => update({ profWeapons: v })} />
        <Txt wide label="Armures" value={c.profArmor} onChange={(v) => update({ profArmor: v })} />
        <Txt wide label="Outils" value={c.profTools} onChange={(v) => update({ profTools: v })} />
        {(
          [
            ['Armes (classe)', d.grantedWeapons],
            ['Armures (classe)', d.grantedArmor],
            ['Outils (origines et classe)', d.grantedTools],
          ] as const
        ).map(([label, list]) =>
          list.length > 0 ? (
            <p key={label} className="muted small">
              {label} :{' '}
              {list.map((t, i) => (
                <span key={t.name + t.from} title={t.from}>
                  {i > 0 && ' · '}
                  {t.name}
                </span>
              ))}
            </p>
          ) : null,
        )}
        <Txt wide label="Langues" value={c.languages} onChange={(v) => update({ languages: v })} />
      </Section>

      <Section title="Personnalité" open={false}>
        <Area label="Traits de personnalité" value={c.personality} onChange={(v) => update({ personality: v })} />
        <Area label="Idéaux" value={c.ideals} onChange={(v) => update({ ideals: v })} />
        <Area label="Liens" value={c.bonds} onChange={(v) => update({ bonds: v })} />
        <Area label="Défauts" value={c.flaws} onChange={(v) => update({ flaws: v })} />
      </Section>

      <Section title="Apparence et histoire" open={false}>
        <div className="cs-grid">
          <Txt label="Âge" value={c.age} onChange={(v) => update({ age: v })} />
          <Txt label="Taille" value={c.height} onChange={(v) => update({ height: v })} />
          <Txt label="Poids" value={c.weight} onChange={(v) => update({ weight: v })} />
          <Txt label="Yeux" value={c.eyes} onChange={(v) => update({ eyes: v })} />
          <Txt label="Peau" value={c.skin} onChange={(v) => update({ skin: v })} />
          <Txt label="Cheveux" value={c.hair} onChange={(v) => update({ hair: v })} />
        </div>
        <Area label="Apparence" value={c.appearance} onChange={(v) => update({ appearance: v })} />
        <Area label="Histoire" rows={4} value={c.backstory} onChange={(v) => update({ backstory: v })} />
        <Area label="Alliés et organisations" value={c.allies} onChange={(v) => update({ allies: v })} />
        <Area label="Capacités supplémentaires" value={c.extraFeatures} onChange={(v) => update({ extraFeatures: v })} />
        <Area label="Trésor" value={c.treasure} onChange={(v) => update({ treasure: v })} />
      </Section>

      <Section title="Notes du MJ et accès téléphone" open={false}>
        <Area label="Notes" rows={3} value={c.notes} onChange={(v) => update({ notes: v })} />
        <p className="muted small">
          Le joueur ouvre sa fiche en scannant le QR code (bouton 📱). Sur son téléphone, la fiche se met à jour toute seule,
          mais il ne peut rien y modifier.
        </p>
        <button onClick={newLink}>🔑 Nouveau lien (l'ancien QR code ne marchera plus)</button>
      </Section>
      </>
      )}
    </aside>
    </SheetActionsContext.Provider>
  );
}

function DeathBoxes({ label, value, onChange }: { label: string; value: number; onChange: (v: number) => void }) {
  return (
    <span className="cs-death" title={`Jets contre la mort : ${label.toLowerCase()}`}>
      {label}
      {[1, 2, 3].map((i) => (
        <input key={i} type="checkbox" checked={value >= i} onChange={() => onChange(value >= i ? i - 1 : i)} />
      ))}
    </span>
  );
}
