import { useEffect, useRef, useState } from 'react';
import { soundsApi, spellsApi } from '../net/useSync';
import { FX_LABELS, type FxKind, type Sound, type Spell } from '../shared/types';

const DEFAULT_FX_COLOR = '#5be37d'; // vert « soin »

/** Réglages de ce qui se passe quand on lance le sort : effet visuel, couleur, son (joué sur la télé). */
function CastSettings({ spell, onChange }: { spell: Spell; onChange: (s: Spell) => void }) {
  const [sounds, setSounds] = useState<Sound[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    soundsApi.list().then(setSounds).catch(() => {});
  }, []);

  const save = async (patch: Partial<Pick<Spell, 'fx' | 'fxColor' | 'soundId' | 'soundImpactId'>>) => {
    try {
      setError(null);
      const next = { fx: spell.fx, fxColor: spell.fxColor, soundId: spell.soundId, soundImpactId: spell.soundImpactId, ...patch };
      onChange(await spellsApi.setFx(spell.id, next));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const importTarget = useRef<'soundId' | 'soundImpactId'>('soundId');
  const importSound = async (file: File) => {
    try {
      setError(null);
      const snd = await soundsApi.upload(file);
      setSounds(await soundsApi.list());
      await save({ [importTarget.current]: snd.id });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <details className="cast-settings" open={!spell.fx && !spell.soundId}>
      <summary>⚙️ Au lancement : effet et son</summary>
      <label className="field compact">
        <span>Effet</span>
        <select
          value={spell.fx}
          onChange={(e) => {
            const fx = e.target.value as FxKind | '';
            save({ fx, fxColor: fx && !spell.fxColor ? DEFAULT_FX_COLOR : spell.fxColor });
          }}
        >
          <option value="">Aucun</option>
          {(Object.keys(FX_LABELS) as FxKind[]).map((k) => (
            <option key={k} value={k}>
              {FX_LABELS[k]}
            </option>
          ))}
        </select>
        {spell.fx && (
          <input type="color" value={spell.fxColor || DEFAULT_FX_COLOR} onChange={(e) => save({ fxColor: e.target.value })} title="Couleur de l'effet" />
        )}
      </label>
      {(
        [
          ['soundId', 'Son (télé)', spell.soundUrl, 'Au lancement (cercle de portée, si lancé par un joueur)'],
          ['soundImpactId', 'Son d\'impact', spell.soundImpactUrl, 'Quand le jet d\'attaque est validé, touché ou raté (sorts lancés par un joueur)'],
        ] as const
      ).map(([key, label, url, help]) => (
        <div key={key} className="field compact" title={help}>
          <span>{label}</span>
          <select value={spell[key] ?? ''} onChange={(e) => save({ [key]: e.target.value || null })}>
            <option value="">Aucun</option>
            {sounds.map((snd) => (
              <option key={snd.id} value={snd.id}>
                {snd.name || 'Son'}
              </option>
            ))}
          </select>
          {url && (
            <button onClick={() => new Audio(url).play().catch(() => {})} title="Écouter ici, sur le PC">
              ▶
            </button>
          )}
          <button
            onClick={() => {
              importTarget.current = key;
              fileRef.current?.click();
            }}
            title="Importer un son"
          >
            🎵
          </button>
        </div>
      ))}
      {spell.resolution && (
        <p className="muted small">
          Lancé depuis le téléphone : {spell.resolution === 'attaque_cac' ? 'attaque au corps à corps' : spell.resolution === 'attaque_distance' ? 'attaque à distance' : spell.resolution}
          {spell.damage && ` · ${spell.damage}`}
          {spell.rangeM != null && ` · ${spell.rangeM.toLocaleString('fr-FR')} m`}
          {spell.rays && ` · rayons : ${Object.entries(spell.rays).map(([lvl, n]) => `${n} au niv. ${lvl}`).join(', ')}`}
        </p>
      )}
      <div className="row">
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
      {error && <p className="error">{error}</p>}
    </details>
  );
}

/** « niveau 1 - évocation », « sort mineur - évocation » (+ rituel) */
function levelLine(sp: Spell): string {
  const lvl = sp.level === 0 ? 'sort mineur' : `niveau ${sp.level}`;
  return [lvl, sp.school].filter(Boolean).join(' - ') + (sp.ritual ? ' (rituel)' : '');
}

/** Fiche d'un sort, à côté de la fiche de la créature (écran MJ). */
export function SpellCard({
  spellId,
  onClose,
  onCast,
}: {
  spellId: string;
  onClose: () => void;
  onCast: (spell: Spell) => void;
}) {
  const [spell, setSpell] = useState<Spell | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setSpell(null);
    setError(null);
    spellsApi
      .get(spellId)
      .then(setSpell)
      .catch((e: Error) => setError(e.message));
  }, [spellId]);

  return (
    <aside className="spell-card">
      <header className="sb-header">
        <div>
          <h2>{spell?.name ?? '…'}</h2>
          {spell && <p className="sb-sub">{levelLine(spell)}</p>}
        </div>
        <button className="ghost" onClick={onClose} aria-label="Fermer le sort">
          ✕
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      {spell && (spell.fx || spell.soundId) && (
        <button className="primary cast-btn" onClick={() => onCast(spell)} title="Puis clique sur le pion ciblé">
          ✨ Lancer {spell.name}
        </button>
      )}
      {spell && <CastSettings spell={spell} onChange={setSpell} />}
      {spell && (
        <div className="statblock">
          <hr />
          <p className="sb-line">
            <b>Temps d'incantation :</b> {spell.castingTime || '—'}
          </p>
          <p className="sb-line">
            <b>Portée :</b> {spell.range || '—'}
          </p>
          <p className="sb-line">
            <b>Composantes :</b> {spell.components || '—'}
          </p>
          <p className="sb-line">
            <b>Durée :</b> {spell.concentration ? 'concentration, ' : ''}
            {spell.duration || '—'}
          </p>
          <hr />
          <p className="spell-text">{spell.description}</p>
          {spell.higherLevels && (
            <p className="spell-text">
              <b>
                <i>Aux niveaux supérieurs.</i>
              </b>{' '}
              {spell.higherLevels}
            </p>
          )}
          {(spell.nameEn || spell.source) && (
            <p className="muted small">
              {spell.nameEn && `VO : ${spell.nameEn}`}
              {spell.nameEn && spell.source && ' · '}
              {spell.source && `Source : ${spell.source}`}
            </p>
          )}
        </div>
      )}
    </aside>
  );
}
