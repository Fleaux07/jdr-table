import type { ReactNode } from 'react';
import { TOKEN_EFFECTS, type Action, type Grid, type Token } from '../shared/types';

export type GmTool = 'select' | 'ruler' | 'effects' | 'decals';

const TOOLS: { id: GmTool; icon: string; label: string; key: string }[] = [
  { id: 'select', icon: '✋', label: 'Sélection', key: 'V' },
  { id: 'ruler', icon: '📏', label: 'Règle', key: 'R' },
  { id: 'effects', icon: '✨', label: 'Effets', key: 'E' },
  { id: 'decals', icon: '🩸', label: 'Décors', key: 'D' },
];

/** Section « Outils », à droite de l'écran MJ. */
export function Toolbox({
  tool,
  onTool,
  grid,
  dispatch,
  rulerShared,
  onRulerShared,
  selected,
  onOpenCompendium,
  onOpenItems,
  onOpenMonsters,
  decalPanel,
  explosionPanel,
  children,
}: {
  tool: GmTool;
  onTool: (t: GmTool) => void;
  grid: Grid;
  dispatch: (a: Action) => void;
  rulerShared: boolean;
  onRulerShared: (v: boolean) => void;
  selected: Token | null; // pion sélectionné (onglet Effets)
  onOpenCompendium: () => void;
  onOpenItems: () => void;
  onOpenMonsters: () => void;
  decalPanel?: ReactNode; // onglet 🩸 Décors
  explosionPanel?: ReactNode; // onglet ✨ Effets : explosion posée sur la carte
  children?: ReactNode; // autres sections (ex. Personnages)
}) {
  const setGrid = (patch: Partial<Grid>) => dispatch({ type: 'grid/update', patch });

  return (
    <aside className="toolbox">
      <h2>Outils</h2>
      <div className="tool-grid">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            className={tool === t.id ? 'tool-btn active' : 'tool-btn'}
            onClick={() => onTool(t.id)}
            title={`${t.label} (${t.key})`}
          >
            <span className="tool-icon">{t.icon}</span>
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {tool === 'ruler' && (
        <section className="tool-options">
          <h3>📏 Règle</h3>
          <ul className="help">
            <li>
              <b>Cliquer-glisser</b> pour mesurer
            </li>
            <li>
              <b>Clic droit</b> ou <b>Espace</b> (en glissant) : point de passage
            </li>
            <li>
              <b>Retour arrière</b> : retirer le dernier point
            </li>
            <li>
              <b>Échap</b> : effacer
            </li>
          </ul>
          <p className="muted small">Déplacer un pion affiche aussi la distance parcourue, avec n'importe quel outil.</p>

          <label className="field compact">
            <span>1 case =</span>
            <input
              type="number"
              className="num"
              min={0.1}
              step={0.5}
              value={grid.cellDistance}
              onChange={(e) => +e.target.value > 0 && setGrid({ cellDistance: +e.target.value })}
            />
            <input
              className="unit"
              value={grid.unit}
              maxLength={6}
              onChange={(e) => setGrid({ unit: e.target.value })}
              aria-label="Unité"
            />
          </label>
          <label className="field compact">
            <span>Diagonales</span>
            <select
              value={grid.diagonals}
              onChange={(e) => setGrid({ diagonals: e.target.value as Grid['diagonals'] })}
            >
              <option value="equal">1 case (5e)</option>
              <option value="alternate">1, 2, 1… (variante)</option>
            </select>
          </label>
          <label className="check">
            <input type="checkbox" checked={rulerShared} onChange={(e) => onRulerShared(e.target.checked)} />
            Montrer la règle à la télé
          </label>
          <p className="muted small">
            Ces réglages sont enregistrés avec la carte. Les pions cachés ou dans le brouillard ne montrent jamais leur
            déplacement à la télé.
          </p>
        </section>
      )}
      {tool === 'effects' && (
        <section className="tool-options">
          <h3>✨ Effets</h3>
          {!selected ? (
            <p className="muted small">Clique sur un pion de la carte, puis sur un effet.</p>
          ) : (
            <>
              <p className="small">
                Pion : <b>{selected.name}</b>
              </p>
              <div className="tool-grid states-grid">
                {TOKEN_EFFECTS.map((fx) => {
                  const on = !!selected.conditions?.includes(fx.key);
                  return (
                    <button
                      key={fx.key}
                      className={on ? 'tool-btn active' : 'tool-btn'}
                      onClick={() =>
                        dispatch({
                          type: 'token/update',
                          id: selected.id,
                          patch: {
                            conditions: on
                              ? (selected.conditions ?? []).filter((c) => c !== fx.key)
                              : [...(selected.conditions ?? []), fx.key],
                          },
                        })
                      }
                      title={on ? `Retirer « ${fx.label} »` : `Ajouter « ${fx.label} »`}
                    >
                      <span className="tool-icon">{fx.icon}</span>
                      <span>{fx.label}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          <p className="muted small">
            Re-clic sur l'état pour le retirer. Les états (MdJ 2024 p. 29) s'affichent en pastilles sous le pion, ici et à la télé ; 💀 Mort : voile sombre et tête de mort.
            Enregistré avec la carte.
          </p>
          {explosionPanel}
        </section>
      )}
      {tool === 'decals' && decalPanel}
      <section className="tool-options">
        <h3>📚 Bibliothèque</h3>
        <button onClick={onOpenCompendium} title="Créer, modifier, dupliquer, supprimer des sorts">
          Compendium des sorts
        </button>
        <button onClick={onOpenItems} title="Armes, armures, équipement, objets magiques : créer, modifier, importer">
          Compendium des objets
        </button>
        <button onClick={onOpenMonsters} title="Monstres et PNJ : lire, créer, modifier, importer, poser sur la carte">
          Compendium des monstres
        </button>
      </section>
      {children}
    </aside>
  );
}
