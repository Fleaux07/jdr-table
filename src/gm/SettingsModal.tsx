import { useEffect, useState } from 'react';
import { campaignApi, gmSettingsApi, rulesApi, soundsApi, uploadImage, type CampaignInfo } from '../net/useSync';
import type { GmSettings, Sound } from '../shared/types';

/** Paramètres du MJ (⚙️), enregistrés dans la base : ils restent après un redémarrage. */
export function SettingsModal({
  settings,
  onChange,
  onClose,
}: {
  settings: GmSettings | null;
  onChange: (s: GmSettings) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState<string | null>(null);
  const [sounds, setSounds] = useState<Sound[]>([]);
  useEffect(() => {
    soundsApi.list().then(setSounds).catch(() => {});
  }, []);
  const importMelee = async (file: File) => {
    try {
      const snd = await soundsApi.upload(file);
      setSounds(await soundsApi.list());
      await set({ meleeSoundId: snd.id });
    } catch (e) {
      setError((e as Error).message);
    }
  };
  // Import d'une campagne : fichier vérifié par le serveur, puis confirmation du MJ
  const [incoming, setIncoming] = useState<CampaignInfo | null>(null);
  const [importing, setImporting] = useState<'lecture' | 'redemarrage' | null>(null);
  const inspectCampaign = async (file: File) => {
    setImporting('lecture');
    setIncoming(null);
    try {
      setIncoming(await campaignApi.inspect(file));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setImporting(null);
    }
  };
  const confirmImport = async () => {
    try {
      await campaignApi.confirm();
      setImporting('redemarrage');
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const meleeUrl = sounds.find((x) => x.id === settings?.meleeSoundId)?.url;
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const set = async (patch: Partial<GmSettings>) => {
    try {
      onChange(await gmSettingsApi.update(patch));
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal settings-modal" role="dialog" aria-label="Paramètres du MJ">
        <header className="modal-header">
          <h2>⚙️ Paramètres du MJ</h2>
          <button className="ghost" onClick={onClose} aria-label="Fermer">
            ✕
          </button>
        </header>
        {!settings ? (
          <p className="muted">Chargement…</p>
        ) : (
          <>
            <section className="setting">
              <h3>Sorts lancés par les joueurs</h3>
              <label className="check">
                <input type="checkbox" checked={settings.autoAc} onChange={(e) => set({ autoAc: e.target.checked })} />
                <span>
                  <b>Vérification automatique (CA et jets de sauvegarde)</b>
                  <br />
                  <span className="muted small">
                    Coché : l'appli compare le jet à la CA de la cible, et lance elle-même les jets de sauvegarde des
                    monstres ; l'animation part toute seule (tu peux encore corriger juste après). Décoché : tu valides
                    chaque attaque (« ✔ Touché » / « ✘ Raté ») et chaque sauvegarde (« Réussi » / « Raté », ou « 🎲 Lancer
                    pour moi »). Une cible sans CA ou sans fiche, ou un personnage joueur, te demande toujours de trancher.
                  </span>
                </span>
              </label>
              <label className="check">
                <input type="checkbox" checked={settings.showDamageOnTv} onChange={(e) => set({ showDamageOnTv: e.target.checked })} />
                <span>
                  <b>Montrer les dégâts sur la télé</b>
                  <br />
                  <span className="muted small">« −7 » au-dessus de la cible. Toi, tu le vois toujours.</span>
                </span>
              </label>
            </section>
            <section className="setting">
              <h3>Barres de vie sur la télé</h3>
              <div className="field">
                <span>Montrer la barre de vie de</span>
                <select value={settings.tvHpBars} onChange={(e) => set({ tvHpBars: e.target.value as GmSettings['tvHpBars'] })}>
                  <option value="none">Personne</option>
                  <option value="pcs">Personnages joueurs</option>
                  <option value="monsters">Monstres et PNJ</option>
                  <option value="all">Tous les pions</option>
                </select>
              </div>
              <label className="check">
                <input
                  type="checkbox"
                  checked={settings.tvHpNumbers}
                  disabled={settings.tvHpBars === 'none'}
                  onChange={(e) => set({ tvHpNumbers: e.target.checked })}
                />
                <span>
                  <b>Avec les chiffres</b> (« 12/20 » au-dessus de la barre)
                  <br />
                  <span className="muted small">
                    Décoché : la barre seule (vert, orange, rouge), sans les PV exacts. Les pions cachés ou dans le brouillard
                    n'envoient jamais rien. Toi, tu vois toujours toutes les barres.
                  </span>
                </span>
              </label>
            </section>
            <section className="setting">
              <h3>Attaques au corps à corps (⚔️ depuis le téléphone)</h3>
              <div className="field">
                <span>Son du coup</span>
                <select value={settings.meleeSoundId ?? ''} onChange={(e) => set({ meleeSoundId: e.target.value || null })}>
                  <option value="">Aucun</option>
                  {sounds.map((snd) => (
                    <option key={snd.id} value={snd.id}>
                      {snd.name || 'Son'}
                    </option>
                  ))}
                </select>
                {meleeUrl && (
                  <button onClick={() => new Audio(meleeUrl).play().catch(() => {})} title="Écouter ici, sur le PC">
                    ▶
                  </button>
                )}
                <label className="file-btn" title="Importer un son">
                  🎵
                  <input
                    type="file"
                    accept="audio/*"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) importMelee(f);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <p className="muted small">
                Joué sur la télé quand le d20 est validé, que ça touche ou non, avec l'effet de lame. Portée : 1,50 m (au contact).
              </p>
              <div className="field">
                <span>Animation</span>
                {settings.meleeSprite ? (
                  <img className="sprite-thumb" src={settings.meleeSprite.url} alt="" title="Planche d'images utilisée" />
                ) : (
                  <span className="muted small">arc dessiné par l'appli</span>
                )}
                <label className="file-btn" title="Importer une planche d'images (sprite sheet, PNG transparent)">
                  🖼️ Importer…
                  <input
                    type="file"
                    accept="image/png,image/webp,image/gif"
                    hidden
                    onChange={async (e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (!f) return;
                      try {
                        const asset = await uploadImage(f, 'handout');
                        const prev = settings.meleeSprite;
                        await set({ meleeSprite: { url: asset.url, cols: prev?.cols ?? 2, rows: prev?.rows ?? 5, frames: prev?.frames ?? 10, fps: prev?.fps ?? 20 } });
                      } catch (err) {
                        setError((err as Error).message);
                      }
                    }}
                  />
                </label>
                {settings.meleeSprite && (
                  <button onClick={() => set({ meleeSprite: null })} title="Revenir à l'arc dessiné par l'appli">
                    Retirer
                  </button>
                )}
              </div>
              {settings.meleeSprite && (
                <div className="row sprite-grid">
                  {(
                    [
                      ['cols', 'Colonnes'],
                      ['rows', 'Lignes'],
                      ['frames', 'Images'],
                      ['fps', 'Images/s'],
                    ] as const
                  ).map(([k, label]) => (
                    <label key={k}>
                      {label}
                      <input
                        type="number"
                        min={1}
                        value={settings.meleeSprite![k]}
                        onChange={(e) => +e.target.value >= 1 && set({ meleeSprite: { ...settings.meleeSprite!, [k]: +e.target.value } })}
                      />
                    </label>
                  ))}
                </div>
              )}
            </section>
            <section className="setting">
              <h3>Manuel des joueurs (vérifier les textes)</h3>
              <p className="muted small">
                Le dossier des pages du Manuel en PDF sur ce PC (p001.pdf, p186.pdf…). Les boutons 📖 des fiches (espèces,
                dons) ouvrent alors la page citée. Ce réglage est propre à chaque PC : à refaire après un import.
              </p>
              <div className="field">
                <button
                  onClick={async () => {
                    try {
                      onChange(await rulesApi.pickFolder());
                      setError(null);
                    } catch (e) {
                      setError((e as Error).message);
                    }
                  }}
                >
                  📁 Choisir le dossier…
                </button>
                <span className="muted small path-text" title={settings?.rulesPdfDir || ''}>
                  {settings?.rulesPdfDir || 'Pas encore choisi'}
                </span>
                {settings?.rulesPdfDir && (
                  <button className="ghost" onClick={() => rulesApi.open(186).catch((e: Error) => setError(e.message))} title="Ouvrir la page 186 pour essayer">
                    📖 Essayer (p. 186)
                  </button>
                )}
              </div>
            </section>
            <section className="setting">
              <h3>Campagne (changer de PC, sauvegarde)</h3>
              <p className="muted small">
                Un seul fichier .jdr avec tout : personnages, bestiaire, sorts, cartes, paramètres, images et sons.
              </p>
              <div className="field">
                <a className="file-btn" href={campaignApi.exportUrl} download title="Enregistrer toute la campagne dans un fichier .jdr">
                  📤 Exporter la campagne
                </a>
                <label className="file-btn" title="Remplacer la campagne de ce PC par celle d'un fichier .jdr">
                  📥 Importer une campagne…
                  <input
                    type="file"
                    accept=".jdr"
                    hidden
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) inspectCampaign(f);
                    }}
                  />
                </label>
              </div>
              {importing === 'lecture' && <p className="muted small">Lecture du fichier…</p>}
              {importing === 'redemarrage' && <p className="muted small">Import en cours : l'appli redémarre…</p>}
              {incoming && importing !== 'redemarrage' && (
                <div className="warn">
                  <p>
                    Fichier du {new Date(incoming.exportedAt).toLocaleString('fr-FR')} : {incoming.characters} personnage(s),{' '}
                    {incoming.creatures} créature(s), {incoming.spells} sort(s), {incoming.scenes} carte(s), {incoming.files}{' '}
                    image(s)/son(s).
                  </p>
                  <p>
                    ⚠️ Il <b>remplace</b> la campagne de ce PC. Celle-ci n'est pas perdue : elle est mise de côté dans le dossier
                    des données, <code>backups/avant-import-…</code>. L'appli va redémarrer.
                  </p>
                  <div className="row">
                    <button onClick={confirmImport}>Remplacer et redémarrer</button>
                    <button className="ghost" onClick={() => setIncoming(null)}>
                      Annuler
                    </button>
                  </div>
                </div>
              )}
            </section>
            {error && <p className="error">{error}</p>}
            <p className="muted small">Ces réglages sont enregistrés dans la base de la campagne.</p>
          </>
        )}
      </div>
    </div>
  );
}
