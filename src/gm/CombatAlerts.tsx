import type { ClientMessage, CombatAlert } from '../shared/types';

const LABEL: Record<CombatAlert['kind'], (name: string) => string> = {
  debut: (n) => `⏰ Début du tour de ${n}`,
  fin: (n) => `⌛ Fin du tour de ${n}`,
  concentration: (n) => `🧠 Concentration de ${n}`,
  rage: (n) => `😡 Rage de ${n}`,
  aptitude: (n) => `✨ Aptitude de ${n}`,
};

/**
 * Alertes du combat, en bas à gauche du plateau (écran MJ) : rappels de début / fin de tour écrits par le MJ,
 * jets de sauvegarde de Concentration (MdJ 2024 p. 364). Rien n'est résolu automatiquement : le MJ décide.
 */
export function CombatAlerts({ alerts, send, onSelect }: { alerts: CombatAlert[]; send: (m: ClientMessage) => void; onSelect: (id: string) => void }) {
  if (alerts.length === 0) return null;
  return (
    <div className="combat-alerts">
      {alerts.length > 1 && (
        <button className="combat-alerts-clear" onClick={() => send({ type: 'alert/dismiss', id: null })}>
          Tout fermer ({alerts.length})
        </button>
      )}
      {alerts.map((a) => (
        <div key={a.id} className={`combat-alert ${a.kind}`} onClick={() => onSelect(a.tokenId)}>
          <div>
            <b>{LABEL[a.kind](a.name)}</b> <span className="muted small">· round {a.round}</span>
            <p>{a.text}</p>
          </div>
          <button
            onClick={(e) => {
              e.stopPropagation();
              send({ type: 'alert/dismiss', id: a.id });
            }}
            title="Fermer"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
