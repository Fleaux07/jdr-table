import { useMemo, useState } from 'react';
import { templatesApi } from '../net/useSync';
import type { Action, Scene, Token, TokenTemplate } from '../shared/types';

function normalize(s: string) {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

function newId() {
  return typeof crypto.randomUUID === 'function' ? crypto.randomUUID() : Math.random().toString(36).slice(2);
}

/**
 * « Mes pions » : tous les pions enregistrés, réutilisables sur n'importe quelle carte.
 * Un pion posé reste lié à sa fiche : changer son nom, sa couleur, sa taille ou son image
 * (ici ou sur la carte) le change partout.
 */
export function TokenLibrary({
  templates,
  scene,
  dispatch,
  onSelect,
  viewCenter,
}: {
  templates: TokenTemplate[];
  scene: Scene;
  dispatch: (a: Action) => void;
  onSelect: (id: string) => void;
  viewCenter: () => { x: number; y: number };
}) {
  const [query, setQuery] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const results = useMemo(() => {
    const words = normalize(query).split(/\s+/).filter(Boolean);
    return templates.filter((t) => words.every((w) => normalize(t.name).includes(w)));
  }, [templates, query]);

  const onThisMap = (tplId: string) => scene.tokens.filter((t) => t.templateId === tplId).length;

  /** Pose un exemplaire du pion au centre de ma vue. */
  const place = (tpl: TokenTemplate) => {
    const { x, y } = viewCenter();
    const g = scene.grid;
    const token: Token = {
      id: newId(),
      templateId: tpl.id,
      name: tpl.name,
      color: tpl.color,
      size: tpl.size,
      imageUrl: tpl.imageUrl,
      col: Math.floor((x - g.offsetX) / g.size),
      row: Math.floor((y - g.offsetY) / g.size),
      hidden: false,
    };
    dispatch({ type: 'token/add', token });
    onSelect(token.id);
  };

  const remove = async (tpl: TokenTemplate) => {
    try {
      setError(null);
      await templatesApi.remove(tpl.id);
      setConfirmDelete(null);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  return (
    <details className="panel" open>
      <summary>📚 Mes pions ({templates.length})</summary>
      <div className="panel-body">
        <p className="muted small">
          Tes pions enregistrés, à poser sur n'importe quelle carte. Changer l'image ou le nom d'un pion le change sur
          toutes les cartes ; sa position reste propre à chaque carte.
        </p>
        {templates.length > 5 && (
          <input placeholder="Rechercher un pion…" value={query} onChange={(e) => setQuery(e.target.value)} />
        )}
        {error && <p className="error">{error}</p>}
        <ul className="token-list library">
          {templates.length === 0 && (
            <li className="muted small">Aucun pion. Ceux que tu ajoutes avec le panneau « Pions » arrivent ici.</li>
          )}
          {results.map((tpl) => {
            const here = onThisMap(tpl.id);
            return (
              <li key={tpl.id}>
                <span
                  className="avatar"
                  style={{
                    background: tpl.imageUrl ? `center / cover url("${tpl.imageUrl}")` : tpl.color,
                    borderColor: tpl.color,
                  }}
                >
                  {!tpl.imageUrl && tpl.name.slice(0, 2).toUpperCase()}
                </span>
                <span className="token-name">
                  {tpl.name}
                  <span className="muted small">
                    {' '}
                    · {tpl.size}×{tpl.size}
                    {tpl.usage > 0 && ` · posé ${tpl.usage}×${here ? ` (${here} ici)` : ''}`}
                  </span>
                </span>
                {confirmDelete === tpl.id ? (
                  <>
                    <button className="danger" onClick={() => remove(tpl)} title="Les pions déjà posés restent sur les cartes">
                      Retirer
                    </button>
                    <button onClick={() => setConfirmDelete(null)}>Annuler</button>
                  </>
                ) : (
                  <>
                    <button className="place" onClick={() => place(tpl)} title="Poser ce pion au centre de ma vue">
                      ＋ Poser
                    </button>
                    <button onClick={() => setConfirmDelete(tpl.id)} title="Retirer de la bibliothèque">
                      🗑️
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
