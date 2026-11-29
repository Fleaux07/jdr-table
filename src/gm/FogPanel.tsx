import type { FogTool } from '../board/Board';
import type { Action, Fog } from '../shared/types';

const TOOLS: { id: FogTool; label: string; help: string }[] = [
  { id: 'none', label: '✋ Aucun', help: 'Aucun outil : tu déplaces la carte et les pions normalement.' },
  {
    id: 'rect',
    label: '▭ Rectangle',
    help: 'Clique-glisse sur la carte pour tracer une zone rectangulaire.',
  },
  {
    id: 'polygon',
    label: '⬠ Polygone',
    help: 'Clique pour poser chaque coin. Termine par un double-clic, Entrée ou un clic sur le 1er point. Retour arrière enlève le dernier point, Échap annule.',
  },
  {
    id: 'toggle',
    label: '👆 Révéler au clic',
    help: 'Clique dans une zone de la carte pour la révéler ou la cacher aux joueurs.',
  },
];

/** Panneau « Brouillard de guerre » de l'écran MJ. */
export function FogPanel({
  fog,
  dispatch,
  tool,
  onTool,
  snap,
  onSnap,
  selectedZoneId,
  onSelectZone,
}: {
  fog: Fog;
  dispatch: (a: Action) => void;
  tool: FogTool;
  onTool: (t: FogTool) => void;
  snap: boolean;
  onSnap: (v: boolean) => void;
  selectedZoneId: string | null;
  onSelectZone: (id: string | null) => void;
}) {
  const revealedCount = fog.zones.filter((z) => z.revealed).length;

  return (
    <details className="panel" open>
      <summary>🌫️ Brouillard de guerre</summary>
      <div className="panel-body">
        <label className="check">
          <input
            type="checkbox"
            checked={fog.enabled}
            onChange={(e) => dispatch({ type: 'fog/update', patch: { enabled: e.target.checked } })}
          />
          Activer le brouillard
        </label>
        <p className="muted small">
          {fog.enabled
            ? `La télé est noire, sauf les zones révélées (${revealedCount}/${fog.zones.length}). Les pions dans le noir ne sont pas envoyés à la télé.`
            : 'Désactivé : les joueurs voient toute la carte. Tu peux préparer tes zones avant de l’activer.'}
        </p>

        <label className="field">
          <span>Opacité MJ</span>
          <input
            type="range"
            min={0.1}
            max={0.9}
            step={0.05}
            value={fog.gmOpacity}
            onChange={(e) => dispatch({ type: 'fog/update', patch: { gmOpacity: +e.target.value } })}
          />
        </label>

        <div className="tool-row">
          {TOOLS.map((t) => (
            <button key={t.id} className={tool === t.id ? 'tool active' : 'tool'} onClick={() => onTool(t.id)}>
              {t.label}
            </button>
          ))}
        </div>
        <p className="muted small">{TOOLS.find((t) => t.id === tool)?.help}</p>
        <label className="check">
          <input type="checkbox" checked={snap} onChange={(e) => onSnap(e.target.checked)} />
          Aligner les zones sur la grille
        </label>

        {fog.zones.length > 0 && (
          <div className="row">
            <button onClick={() => dispatch({ type: 'fog/reveal-all', revealed: true })}>👁 Tout révéler</button>
            <button onClick={() => dispatch({ type: 'fog/reveal-all', revealed: false })}>🙈 Tout cacher</button>
          </div>
        )}

        <ul className="token-list">
          {fog.zones.length === 0 && <li className="muted small">Aucune zone. Choisis Rectangle ou Polygone et trace sur la carte.</li>}
          {fog.zones.map((z) => (
            <li key={z.id} className={z.id === selectedZoneId ? 'selected' : ''} onClick={() => onSelectZone(z.id)}>
              <span className="dot" style={{ background: z.revealed ? 'var(--ok)' : '#e0894f' }} />
              <input
                className="zone-name"
                value={z.name}
                placeholder="Nom de la zone"
                onClick={(e) => e.stopPropagation()}
                onFocus={() => onSelectZone(z.id)}
                onChange={(e) => dispatch({ type: 'fog/zone-update', id: z.id, patch: { name: e.target.value } })}
              />
              <button
                title={z.revealed ? 'Révélée — cliquer pour cacher' : 'Cachée — cliquer pour révéler'}
                onClick={(e) => {
                  e.stopPropagation();
                  dispatch({ type: 'fog/zone-update', id: z.id, patch: { revealed: !z.revealed } });
                }}
              >
                {z.revealed ? '👁️' : '🙈'}
              </button>
              <button
                title="Supprimer la zone"
                onClick={(e) => {
                  e.stopPropagation();
                  dispatch({ type: 'fog/zone-remove', id: z.id });
                  if (z.id === selectedZoneId) onSelectZone(null);
                }}
              >
                🗑️
              </button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
