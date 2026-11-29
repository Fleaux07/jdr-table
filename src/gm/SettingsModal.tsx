import { useEffect, useState } from 'react';
import { gmSettingsApi } from '../net/useSync';
import type { GmSettings } from '../shared/types';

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
                  <b>Vérification automatique de la CA</b>
                  <br />
                  <span className="muted small">
                    Coché : l'appli compare le jet à la CA de la cible et lance l'animation toute seule (tu peux encore
                    corriger juste après). Décoché : tu valides chaque attaque (« ✔ Touché » / « ✘ Raté »). Une cible
                    sans CA connue te demande toujours de trancher.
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
            {error && <p className="error">{error}</p>}
            <p className="muted small">Ces réglages sont enregistrés dans la base de la campagne.</p>
          </>
        )}
      </div>
    </div>
  );
}
