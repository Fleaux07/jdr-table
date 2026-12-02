/** Réglages de l'explosion posée par le MJ (écran MJ, non enregistrés). */
export interface ExplosionBrush {
  armed: boolean; // le prochain clic sur la carte déclenche une explosion
  size: number; // diamètre de la boule de feu, en cases
  shared: boolean; // montrée à la télé
}

/** Onglet ✨ Effets : déclencher une explosion n'importe où sur la carte. */
export function ExplosionPanel({ brush, onBrush }: { brush: ExplosionBrush; onBrush: (b: ExplosionBrush) => void }) {
  return (
    <div className="explosion-panel">
      <h3>💥 Explosion</h3>
      <button
        className={brush.armed ? 'tool-btn active' : 'tool-btn'}
        onClick={() => onBrush({ ...brush, armed: !brush.armed })}
        title="Puis clic sur la carte (Échap pour arrêter)"
      >
        <span className="tool-icon">💥</span>
        <span>{brush.armed ? 'Clique sur la carte…' : 'Faire exploser'}</span>
      </button>
      <label className="decal-field">
        Taille : <b>{brush.size} case{brush.size > 1 ? 's' : ''}</b>
        <input type="range" min={1} max={12} step={1} value={brush.size} onChange={(e) => onBrush({ ...brush, size: Number(e.target.value) })} />
      </label>
      <label className="check">
        <input type="checkbox" checked={brush.shared} onChange={(e) => onBrush({ ...brush, shared: e.target.checked })} />
        Montrer à la télé
      </label>
      <p className="muted small">
        Chaque clic fait une explosion (Échap pour arrêter). La télé ne la voit pas dans une zone du brouillard non révélée.
      </p>
    </div>
  );
}
