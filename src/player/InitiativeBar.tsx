import { useEffect, useRef } from 'react';
import { isDead, type Scene } from '../shared/types';

/**
 * Télé : ordre des tours (MdJ 2024 p. 23), en haut de l'écran, avec le tour en cours mis en avant.
 * La télé ne reçoit que les combattants qu'elle voit, sans leurs valeurs d'Initiative (voir toPlayerView).
 */
export function InitiativeBar({ scene }: { scene: Scene }) {
  const combat = scene.combat;
  const currentRef = useRef<HTMLLIElement>(null);
  useEffect(() => {
    currentRef.current?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }, [combat?.currentId]);
  if (!combat || combat.phase !== 'combat' || combat.combatants.length === 0) return null;
  const tokens = new Map(scene.tokens.map((t) => [t.id, t]));
  return (
    <div className="init-bar">
      <div className="init-round">
        Round <b>{combat.round}</b>
      </div>
      <ol>
        {combat.combatants.map((c) => {
          const t = tokens.get(c.tokenId);
          if (!t) return null;
          const current = c.tokenId === combat.currentId;
          return (
            <li
              key={c.tokenId}
              ref={current ? currentRef : undefined}
              className={[current && 'current', isDead(t) && 'dead'].filter(Boolean).join(' ')}
            >
              {t.imageUrl ? (
                <img src={t.imageUrl} alt="" style={{ borderColor: t.color }} />
              ) : (
                <span className="init-dot" style={{ background: t.color }}>
                  {t.name.charAt(0)}
                </span>
              )}
              <span className="init-name">{t.name}</span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
