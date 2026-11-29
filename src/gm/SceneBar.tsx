import { useEffect, useState } from 'react';
import type { Action, Scene } from '../shared/types';

const timeFmt = new Intl.DateTimeFormat('fr-FR', { timeStyle: 'short' });

/** En haut de l'écran MJ : nom de la carte affichée, état d'enregistrement, accès à « Mes cartes ». */
export function SceneBar({
  scene,
  dispatch,
  saveState,
  onSave,
  onOpenBrowser,
}: {
  scene: Scene;
  dispatch: (a: Action) => void;
  saveState: { pending: boolean; at: string | null };
  onSave: () => void;
  onOpenBrowser: () => void;
}) {
  // Champ local : on n'envoie le nom qu'en quittant le champ ou avec Entrée.
  const [name, setName] = useState(scene.name);
  useEffect(() => setName(scene.name), [scene.id, scene.name]);

  const commit = () => {
    const clean = name.trim();
    if (!clean) setName(scene.name);
    else if (clean !== scene.name) dispatch({ type: 'scene/rename', name: clean });
  };

  return (
    <section className="scene-bar">
      <label className="scene-name">
        <span className="muted small">Carte affichée</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            if (e.key === 'Escape') {
              setName(scene.name);
              (e.target as HTMLInputElement).blur();
            }
          }}
          placeholder="Nom de la carte"
          title="Clique pour renommer la carte"
        />
      </label>
      <div className="row">
        <button className="primary" onClick={onOpenBrowser} title="Ctrl+O">
          🔍 Mes cartes
        </button>
        <button onClick={onSave} title="Ctrl+S">
          💾 Enregistrer
        </button>
        <span className={saveState.pending ? 'save-state pending' : 'save-state'}>
          {saveState.pending
            ? 'Enregistrement…'
            : saveState.at
              ? `✓ Enregistrée à ${timeFmt.format(new Date(saveState.at))}`
              : '✓ Enregistrée'}
        </span>
      </div>
    </section>
  );
}
