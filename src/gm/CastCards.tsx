import { signed } from '../character/common';
import type { ClientMessage, GmCast } from '../shared/types';

const STEP_TEXT: Record<GmCast['step'], string> = {
  target: 'choisit sa cible…',
  attack: 'lance son d20…',
  validate: 'à toi de valider',
  missed: 'raté',
  damage: 'lance ses dégâts…',
  done: 'terminé',
};

/**
 * Sorts lancés par les joueurs depuis leur téléphone, vus par le MJ :
 * le jet contre la CA, les boutons pour valider ou corriger, annuler, annuler les dégâts.
 */
export function CastCards({ casts, send, autoAc }: { casts: GmCast[]; send: (m: ClientMessage) => void; autoAc: boolean }) {
  if (casts.length === 0) return null;
  return (
    <div className="cast-cards">
      {casts.map((c) => {
        const resolve = (hit: boolean) => send({ type: 'cast/resolve', castId: c.id, hit });
        const roll =
          c.d20 != null && c.total != null
            ? `${c.d20}${c.bonus ? ` ${signed(c.bonus)}` : ''} + ${c.total - c.d20 - c.bonus} = ${c.total}`
            : null;
        return (
          <div key={c.id} className={`cast-card step-${c.step}`} style={{ borderColor: c.color }}>
            <header>
              <b>
                {c.icon} {c.characterName} · {c.spellName}
                {c.rays > 1 && ` · rayon ${Math.min(c.rayIndex + 1, c.rays)}/${c.rays}`}
              </b>
              <span className="muted small">{STEP_TEXT[c.step]}</span>
            </header>

            {c.targetName && (
              <p className="cast-line">
                🎯 <b>{c.targetName}</b>
                {c.targetHp && <span className="muted"> · PV {c.targetHp}</span>}
                <span className="muted"> · CA {c.ac ?? 'inconnue'}</span>
              </p>
            )}
            {roll && (
              <p className="cast-line">
                🎲 {roll}
                {c.d20 === 20 && <b className="crit"> · 20 naturel !</b>}
                {c.d20 === 1 && <b className="fumble"> · 1 naturel</b>}
              </p>
            )}

            {c.step === 'validate' && (
              <>
                <p className="cast-line small">
                  {c.suggestion == null
                    ? 'CA inconnue : à toi de dire si ça touche.'
                    : `D'après la CA : ${c.suggestion ? 'touché' : 'raté'}.`}
                  {c.ac != null && !autoAc && ' (vérification automatique désactivée dans ⚙️ Paramètres)'}
                </p>
                <div className="row">
                  <button className={`heal ${c.suggestion === true ? 'suggested' : ''}`} onClick={() => resolve(true)}>
                    ✔ Touché
                  </button>
                  <button className={`danger ${c.suggestion === false ? 'suggested' : ''}`} onClick={() => resolve(false)}>
                    ✘ Raté
                  </button>
                </div>
              </>
            )}
            {c.step === 'damage' && c.auto && (
              <p className="cast-line small">{c.heals ? '💚 En attente du jet de soin…' : '🎲 En attente du jet de dés…'}</p>
            )}
            {c.step === 'damage' && !c.auto && (
              <div className="row">
                <span className="small">
                  {c.crit ? '💥 Critique ! ' : '✔ Touché. '}En attente des dégâts ({c.damageType || 'dégâts'})…
                </span>
                <button onClick={() => resolve(false)} title="Corriger : finalement raté">
                  Corriger : raté
                </button>
              </div>
            )}
            {c.step === 'missed' && (
              <div className="row">
                <span className="small">✘ Raté.</span>
                <button onClick={() => resolve(true)} title="Corriger : finalement touché">
                  Corriger : touché
                </button>
              </div>
            )}

            {c.results.length > 0 && (
              <ul className="cast-results">
                {c.results.map((r, i) => (
                  <li key={i}>
                    {r.letter} · {r.targetName}
                    {r.heal ? (
                      <b className="ok"> : +{r.damage} PV</b>
                    ) : (
                      <>
                        {' '}: {r.total} → {r.hit ? <b className="ok">{r.crit ? 'critique' : 'touché'}</b> : <b className="ko">raté</b>}
                        {r.damage != null && ` · ${r.damage} dégâts`}
                      </>
                    )}
                  </li>
                ))}
              </ul>
            )}

            <div className="row cast-actions">
              {c.canUndo && (
                <button onClick={() => send({ type: 'cast/undo', castId: c.id })} title="Remettre les PV d'avant ce sort">
                  ↩ {c.heals ? 'Annuler les soins' : 'Annuler les dégâts'}
                </button>
              )}
              {c.step === 'done' ? (
                <button onClick={() => send({ type: 'cast/dismiss', castId: c.id })}>OK</button>
              ) : (
                <button className="ghost" onClick={() => send({ type: 'cast/cancel', castId: c.id })} title="Annuler le sort (aucun dégât de plus)">
                  Annuler le sort
                </button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
