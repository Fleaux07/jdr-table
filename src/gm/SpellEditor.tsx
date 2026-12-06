import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { cantripToText, EMPTY_SPELL, parseRangeM, parseSpellText, raysToText, textToCantrip, textToRays } from '../character/spellParser';
import { SpellText, spellLevelLine } from '../character/SpellText';
import { guessScaling, parseDiceText, scalingSummary } from '../shared/spellScaling';
import { soundsApi, spellsApi } from '../net/useSync';
import { FX_LABELS, SPELL_FX, type Sound, type Spell, type SpellInput } from '../shared/types';

/** Ce que mesure la taille de la zone, selon sa forme (MdJ 2024 p. 364, 365, 375). */
const AREA_SIZE_WORD: Record<NonNullable<SpellInput['areaShape']>, string> = {
  sphere: 'rayon', cube: 'arête', emanation: 'rayon', cone: 'longueur', cube_lanceur: 'arête', ligne: 'longueur',
};

const RESOLUTIONS: { value: SpellInput['resolution']; label: string }[] = [
  { value: '', label: 'Aucun (pas de bouton Lancer)' },
  { value: 'attaque_distance', label: 'Attaque de sort à distance' },
  { value: 'attaque_cac', label: 'Attaque de sort au corps à corps' },
  { value: 'automatique', label: 'Sans jet d\'attaque : dés seuls (Soins) ou effet seul (Aide)' },
  { value: 'sauvegarde', label: 'Jet de sauvegarde de la cible' },
];
const ABILITIES: { value: SpellInput['saveAbility']; label: string }[] = [
  { value: '', label: '—' },
  { value: 'str', label: 'Force' },
  { value: 'dex', label: 'Dextérité' },
  { value: 'con', label: 'Constitution' },
  { value: 'int', label: 'Intelligence' },
  { value: 'wis', label: 'Sagesse' },
  { value: 'cha', label: 'Charisme' },
];
const SCHOOLS = ['abjuration', 'divination', 'enchantement', 'évocation', 'illusion', 'invocation', 'nécromancie', 'transmutation'];

/** Ce qu'enregistre l'éditeur à partir d'un sort existant. */
function toInput(sp: Spell): SpellInput {
  const { id: _id, soundUrl: _u, soundName: _n, soundImpactUrl: _iu, soundImpactName: _in, ...rest } = sp;
  return { ...EMPTY_SPELL, ...rest };
}

function F({ label, children, wide, guessed }: { label: string; children: ReactNode; wide?: boolean; guessed?: boolean }) {
  return (
    <label className={`se-field${wide ? ' wide' : ''}${guessed ? ' guessed' : ''}`} title={guessed ? "Deviné d'après le texte : vérifie" : undefined}>
      <span>
        {label}
        {guessed && ' ✱'}
      </span>
      {children}
    </label>
  );
}

/**
 * Éditeur complet d'un sort : la fiche (ce que lisent les joueurs), le lancer depuis le téléphone, l'effet et les sons.
 * « 📋 Coller le texte d'une fiche » pré-remplit tout ; rien n'est enregistré avant « Enregistrer ».
 */
export function SpellEditor({
  spellId,
  duplicateOf,
  onSaved,
  onDeleted,
  onClose,
}: {
  spellId: string | null; // null = nouveau sort
  duplicateOf?: string | null; // nouveau sort copié sur celui-ci
  onSaved: (sp: Spell) => void;
  onDeleted?: (id: string) => void;
  onClose: () => void;
}) {
  const [form, setForm] = useState<SpellInput>(EMPTY_SPELL);
  const [loaded, setLoaded] = useState(spellId == null && !duplicateOf);
  const [guessed, setGuessed] = useState<Set<keyof SpellInput>>(new Set());
  const [paste, setPaste] = useState<string | null>(spellId == null && !duplicateOf ? '' : null);
  const [raysText, setRaysText] = useState('');
  const [cantripText, setCantripText] = useState('');
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const importFor = useRef<'soundId' | 'soundImpactId'>('soundId');
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    soundsApi.list().then(setSounds).catch(() => {});
    const src = spellId ?? duplicateOf;
    if (!src) return;
    spellsApi
      .get(src)
      .then((sp) => {
        const input = toInput(sp);
        if (duplicateOf && !spellId) input.name = `${sp.name} (copie)`;
        setForm(input);
        setRaysText(raysToText(sp.rays));
        setCantripText(cantripToText(sp.cantripDice));
        setLoaded(true);
        if (duplicateOf && !spellId) setDirty(true);
      })
      .catch((e: Error) => setError(e.message));
  }, [spellId, duplicateOf]);

  const close = () => {
    if (dirty && !confirm('Fermer sans enregistrer ? Les modifications seront perdues.')) return;
    onClose();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const set = <K extends keyof SpellInput>(k: K, v: SpellInput[K]) => {
    setForm((f) => ({ ...f, [k]: v }));
    setDirty(true);
    if (guessed.has(k)) setGuessed((g) => new Set([...g].filter((x) => x !== k)));
  };

  const fillFromText = () => {
    if (!paste?.trim()) return;
    const { spell, guessed: g } = parseSpellText(paste);
    setForm((f) => ({ ...f, ...spell }));
    setCantripText(cantripToText(spell.cantripDice ?? null));
    setGuessed(new Set(g));
    setPaste(null);
    setDirty(true);
  };

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      const sp = await spellsApi.save(spellId, { ...form, rays: textToRays(raysText), cantripDice: textToCantrip(cantripText) });
      setDirty(false);
      onSaved(sp);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!spellId) return;
    try {
      const u = await spellsApi.usage(spellId);
      const who = [...u.characters, ...u.creatures];
      const msg =
        `Supprimer définitivement « ${form.name} » ?` +
        (who.length ? `\n\nIl sera retiré de la fiche de : ${who.join(', ')}.` : '\n\nPersonne ne connaît ce sort.') +
        "\n\nUne copie de la base est faite à chaque lancement de l'appli (dossier backups).";
      if (!confirm(msg)) return;
      await spellsApi.remove(spellId);
      onDeleted?.(spellId);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const importSound = async (file: File) => {
    try {
      const snd = await soundsApi.upload(file);
      setSounds(await soundsApi.list());
      set(importFor.current, snd.id);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  // Aperçu : exactement la fiche que verront les joueurs
  const preview: Spell = useMemo(
    () => ({ ...form, id: spellId ?? 'nouveau', rays: textToRays(raysText), cantripDice: textToCantrip(cantripText) }) as Spell,
    [form, raysText, cantripText, spellId],
  );

  // Montée en puissance : proposition d'après le paragraphe « … niveau supérieur » (à vérifier)
  const guessFromText = () => {
    const s = guessScaling(form.level, form.higherLevels);
    setForm((f) => ({ ...f, upcastDice: s.upcastDice, upcastTargets: s.upcastTargets }));
    setCantripText(cantripToText(s.cantripDice));
    setGuessed((old) => new Set([...old, 'cantripDice', 'upcastDice', 'upcastTargets']));
    setDirty(true);
  };
  const scalingPreview = scalingSummary(form.level, {
    cantripDice: textToCantrip(cantripText),
    upcastDice: form.upcastDice ?? '',
    upcastTargets: form.upcastTargets ?? 0,
  });
  const upcastMismatch = (() => {
    const up = parseDiceText(form.upcastDice ?? '');
    const dmg = /(\d+)\s*d\s*(\d+)/i.exec(form.damage);
    return form.level > 0 && !!up && !!dmg && Number(dmg[2]) !== up.sides;
  })();
  const g = (k: keyof SpellInput) => guessed.has(k);
  const soundUrl = (id: string | null) => sounds.find((s) => s.id === id)?.url;

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="modal spell-editor" role="dialog" aria-label="Éditeur de sort">
        <header className="modal-header">
          <h2>{spellId ? `✏️ Modifier « ${form.name || '…'} »` : duplicateOf ? '⧉ Copie de sort' : '＋ Nouveau sort'}</h2>
          <button className="ghost" onClick={close} aria-label="Fermer">
            ✕
          </button>
        </header>

        {paste != null ? (
          <div className="se-paste">
            <p className="muted small">
              Colle ici le texte de la fiche du sort (nom sur la 1re ligne, puis « Évocation de niveau 1 (classes) »,
              « Temps d'incantation : … », « Portée : … », « Composantes : … », « Durée : … », la description, et
              « Emplacement de niveau supérieur. … »). Tout reste modifiable avant d'enregistrer.
            </p>
            <textarea autoFocus rows={10} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Trait ensorcelé&#10;Évocation de niveau 1 (Ensorceleur, Occultiste, Magicien)&#10;Temps d'incantation : Action&#10;…" />
            <div className="row">
              <button className="primary" onClick={fillFromText} disabled={!paste.trim()}>
                Remplir la fiche
              </button>
              <button onClick={() => setPaste(null)}>Saisir à la main</button>
            </div>
          </div>
        ) : (
          <div className="se-body">
            <div className="se-form">
              {!loaded && <p className="muted">Chargement…</p>}
              <div className="row">
                <button onClick={() => setPaste('')}>📋 Coller le texte d'une fiche</button>
                {guessed.size > 0 && <span className="muted small">✱ = deviné d'après le texte, à vérifier</span>}
              </div>

              <h3>Fiche</h3>
              <div className="se-grid">
                <F label="Nom" wide>
                  <input value={form.name} onChange={(e) => set('name', e.target.value)} />
                </F>
                <F label="Nom VO">
                  <input value={form.nameEn} onChange={(e) => set('nameEn', e.target.value)} />
                </F>
                <F label="Niveau">
                  <select value={form.level} onChange={(e) => set('level', Number(e.target.value))}>
                    {Array.from({ length: 10 }, (_, l) => (
                      <option key={l} value={l}>
                        {l === 0 ? 'sort mineur (0)' : `niveau ${l}`}
                      </option>
                    ))}
                  </select>
                </F>
                <F label="École">
                  <input list="se-schools" value={form.school} onChange={(e) => set('school', e.target.value)} />
                </F>
                <F label="Classes" wide>
                  <input value={form.classes} placeholder="Barde, Clerc, Paladin" onChange={(e) => set('classes', e.target.value)} />
                </F>
                <F label="Temps d'incantation">
                  <input value={form.castingTime} onChange={(e) => set('castingTime', e.target.value)} />
                </F>
                <F label="Portée">
                  <input
                    value={form.range}
                    onChange={(e) => {
                      set('range', e.target.value);
                      const m = parseRangeM(e.target.value);
                      if (m != null && form.rangeM == null) set('rangeM', m);
                    }}
                  />
                </F>
                <F label="Composantes" wide>
                  <input value={form.components} onChange={(e) => set('components', e.target.value)} />
                </F>
                <F label="Durée">
                  <input value={form.duration} onChange={(e) => set('duration', e.target.value)} />
                </F>
                <div className="se-checks">
                  <label className="check">
                    <input type="checkbox" checked={form.concentration} onChange={(e) => set('concentration', e.target.checked)} />
                    Concentration
                  </label>
                  <label className="check">
                    <input type="checkbox" checked={form.ritual} onChange={(e) => set('ritual', e.target.checked)} />
                    Rituel
                  </label>
                </div>
                <F label="Description (un paragraphe par ligne ; « Approche. » en début de ligne = intitulé en gras)" wide>
                  <textarea rows={8} value={form.description} onChange={(e) => set('description', e.target.value)} />
                </F>
                <F label="Niveaux supérieurs (« Emplacement de niveau supérieur. … » ou texte seul)" wide>
                  <textarea rows={2} value={form.higherLevels} onChange={(e) => set('higherLevels', e.target.value)} />
                </F>
                <F label="Source">
                  <input value={form.source} onChange={(e) => set('source', e.target.value)} />
                </F>
              </div>
              <datalist id="se-schools">
                {SCHOOLS.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>

              <h3>Lancer depuis le téléphone</h3>
              <div className="se-grid">
                <F label="Type" wide guessed={g('resolution')}>
                  <select value={form.resolution} onChange={(e) => set('resolution', e.target.value as SpellInput['resolution'])}>
                    {RESOLUTIONS.map((r) => (
                      <option key={r.value} value={r.value}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </F>
                {form.resolution === 'sauvegarde' && (
                  <>
                    <F label="Sauvegarde de" guessed={g('saveAbility')}>
                      <select value={form.saveAbility} onChange={(e) => set('saveAbility', e.target.value as SpellInput['saveAbility'])}>
                        {ABILITIES.map((a) => (
                          <option key={a.value} value={a.value}>
                            {a.label}
                          </option>
                        ))}
                      </select>
                    </F>
                    <F label="Si la cible réussit" guessed={g('saveSuccess')}>
                      <select value={form.saveSuccess} onChange={(e) => set('saveSuccess', e.target.value as SpellInput['saveSuccess'])}>
                        <option value="moitie">moitié des dégâts</option>
                        <option value="aucun">aucun dégât</option>
                      </select>
                    </F>
                    <F label="Forme de la zone" guessed={g('areaShape')}>
                      <select value={form.areaShape ?? 'sphere'} onChange={(e) => set('areaShape', e.target.value as SpellInput['areaShape'])}>
                        <option value="sphere">Sphère sur la cible (rayon)</option>
                        <option value="cube">Cube ou carré sur la cible (arête)</option>
                        <option value="emanation">Émanation autour du lanceur (rayon)</option>
                        <option value="cone">Cône depuis le lanceur (longueur)</option>
                        <option value="cube_lanceur">Cube depuis le lanceur (arête)</option>
                      </select>
                    </F>
                    <F label={`Zone : ${AREA_SIZE_WORD[form.areaShape ?? 'sphere']} en m (vide = une cible)`} guessed={g('areaRadiusM')}>
                      <input
                        type="number"
                        min={0}
                        step={1.5}
                        value={form.areaRadiusM ?? ''}
                        onChange={(e) => set('areaRadiusM', e.target.value === '' ? null : Number(e.target.value))}
                      />
                    </F>
                  </>
                )}
                <F label={form.rollEffect === 'soins' ? 'Dés de soin (ex. « 1d8 »)' : 'Dégâts (ex. « 2d12 foudre »)'} guessed={g('damage')}>
                  <input value={form.damage} onChange={(e) => set('damage', e.target.value)} />
                </F>
                {(form.resolution === 'attaque_distance' || form.resolution === 'automatique') && (
                  <>
                    <F label="Le jet de dés" guessed={g('rollEffect')}>
                      <select value={form.rollEffect} onChange={(e) => set('rollEffect', e.target.value as SpellInput['rollEffect'])}>
                        <option value="degats">inflige des dégâts</option>
                        <option value="soins">soigne la cible (rend des PV)</option>
                      </select>
                    </F>
                    <div className="se-checks">
                      <label className={`check${g('addAbilityMod') ? ' guessed-check' : ''}`} title="Ex. Soins : 1d8 + le modificateur de la caractéristique d'incantation">
                        <input type="checkbox" checked={form.addAbilityMod} onChange={(e) => set('addAbilityMod', e.target.checked)} />
                        + modificateur d'incantation{g('addAbilityMod') && ' ✱'}
                      </label>
                    </div>
                  </>
                )}
                <F label="Portée en mètres" guessed={g('rangeM')}>
                  <input
                    type="number"
                    min={0}
                    step={1.5}
                    value={form.rangeM ?? ''}
                    onChange={(e) => set('rangeM', e.target.value === '' ? null : Number(e.target.value))}
                  />
                </F>
                {form.resolution !== '' && form.resolution !== 'attaque_cac' && (
                  <F label={form.resolution === 'attaque_distance' ? 'Rayons selon le niveau (niveau:rayons)' : 'Cibles selon le niveau (niveau:cibles, ex. « 1:3 »)'}>
                    <input
                      value={raysText}
                      placeholder="5:2, 11:3, 17:4"
                      onChange={(e) => {
                        setRaysText(e.target.value);
                        setDirty(true);
                      }}
                    />
                  </F>
                )}
              </div>
              {form.resolution && (
                <>
                  <h3>📈 Montée en puissance</h3>
                  <div className="se-grid">
                    {form.level === 0 ? (
                      <F label="Dés selon le niveau du personnage (niveau:dés)" guessed={g('cantripDice')}>
                        <input
                          value={cantripText}
                          placeholder="5:2d10, 11:3d10, 17:4d10"
                          onChange={(e) => {
                            setCantripText(e.target.value);
                            setDirty(true);
                            if (g('cantripDice')) setGuessed((s) => new Set([...s].filter((x) => x !== 'cantripDice')));
                          }}
                        />
                      </F>
                    ) : (
                      <>
                        <F label="Dés en plus par niveau d'emplacement (ex. « 1d6 »)" guessed={g('upcastDice')}>
                          <input value={form.upcastDice ?? ''} placeholder="aucun" onChange={(e) => set('upcastDice', e.target.value)} />
                        </F>
                        <F label="Cibles ou rayons en plus par niveau d'emplacement" guessed={g('upcastTargets')}>
                          <input
                            type="number"
                            min={0}
                            max={10}
                            value={form.upcastTargets ?? 0}
                            onChange={(e) => set('upcastTargets', Math.max(0, Number(e.target.value) || 0))}
                          />
                        </F>
                      </>
                    )}
                  </div>
                  <p className="muted small">
                    {scalingPreview ? `Au lancement : ${scalingPreview}.` : 'Le sort ne monte pas en puissance au lancement.'}{' '}
                    <button type="button" className="link" onClick={guessFromText} disabled={!form.higherLevels.trim()}>
                      Proposer d'après le texte
                    </button>
                    {upcastMismatch && ' ⚠️ Ces dés ne sont pas ceux des dégâts : ils ne seront pas ajoutés.'}
                  </p>
                </>
              )}
              {form.resolution === 'automatique' && (
                <p className="muted small">
                  {form.damage.trim() ? (
                    <>
                      Sur le téléphone : Lancer → choix de la cible (le lanceur compris) → le joueur lance ses dés et touche le total.
                      {form.rollEffect === 'soins' ? ' Les PV de la cible remontent (sans dépasser le maximum).' : ' Les PV de la cible baissent.'}
                    </>
                  ) : (
                    'Sans dés : sur le téléphone, Lancer → choix de la (des) cible(s), le lanceur compris → l\'effet part sur la cible. Tu appliques le reste (bonus, CA…).'
                  )}
                </p>
              )}
              {form.resolution === 'sauvegarde' && (
                <p className="muted small">
                  Sur le téléphone : Lancer → choix de la cible → la cible fait son jet de sauvegarde (tu cliques « Réussi » /
                  « Raté », ou l'appli le lance) → le joueur lance ses dés de dégâts
                  {form.saveSuccess === 'moitie' ? ' (moitié en cas de réussite).' : ' (aucun dégât en cas de réussite).'}
                </p>
              )}

              <h3>Effet et sons (télé)</h3>
              <div className="se-grid">
                <F label="Effet">
                  <select value={form.fx} onChange={(e) => set('fx', e.target.value as SpellInput['fx'])}>
                    <option value="">Aucun</option>
                    {SPELL_FX.map((k) => (
                      <option key={k} value={k}>
                        {FX_LABELS[k]}
                      </option>
                    ))}
                  </select>
                </F>
                <F label="Couleur">
                  <input type="color" value={form.fxColor || '#a259ff'} onChange={(e) => set('fxColor', e.target.value)} />
                </F>
                {(
                  [
                    ['soundId', 'Son au lancement'],
                    ['soundImpactId', "Son d'impact (d20 validé)"],
                  ] as const
                ).map(([k, label]) => (
                  <F key={k} label={label} wide>
                    <div className="row">
                      <select value={form[k] ?? ''} onChange={(e) => set(k, e.target.value || null)} style={{ flex: 1 }}>
                        <option value="">Aucun</option>
                        {sounds.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name || 'Son'}
                          </option>
                        ))}
                      </select>
                      {soundUrl(form[k]) && (
                        <button type="button" onClick={() => new Audio(soundUrl(form[k])!).play().catch(() => {})} title="Écouter ici">
                          ▶
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          importFor.current = k;
                          fileRef.current?.click();
                        }}
                        title="Importer un son"
                      >
                        🎵
                      </button>
                    </div>
                  </F>
                ))}
                <input
                  ref={fileRef}
                  type="file"
                  accept="audio/*"
                  hidden
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) importSound(f);
                    e.target.value = '';
                  }}
                />
              </div>
            </div>

            <aside className="se-preview">
              <p className="muted small">Aperçu (ton écran et le téléphone)</p>
              <h3 className="se-preview-name">{form.name || 'Sans nom'}</h3>
              <p className="sb-sub">{spellLevelLine(preview)}</p>
              <SpellText spell={preview} />
            </aside>
          </div>
        )}

        {error && <p className="error">{error}</p>}
        <footer className="se-footer">
          <div className="row">
            {spellId && (
              <button className="danger" onClick={remove}>
                🗑️ Supprimer
              </button>
            )}
          </div>
          <div className="row">
            <button onClick={close}>Annuler</button>
            <button className="primary" onClick={save} disabled={saving || !form.name.trim() || paste != null}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
