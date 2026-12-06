import { ABILITY_LIST, signed } from '../character/common';
import { saveResultText } from '../phone/CastFlow';
import type { Ability, AreaShape, ClientMessage, GmCast } from '../shared/types';

const abilityName = (a: Ability) => ABILITY_LIST.find((x) => x.key === a)?.name ?? a;
const abilityShortName = (a: Ability) => ABILITY_LIST.find((x) => x.key === a)?.short ?? a;

const STEP_TEXT: Record<GmCast['step'], string> = {
  target: 'choisit sa cible…',
  attack: 'lance son d20…',
  validate: 'à toi de valider',
  save: 'jet de sauvegarde de la cible',
  missed: 'raté',
  damage: 'lance ses dégâts…',
  done: 'terminé',
};

/**
 * Les jets de sauvegarde : une ligne par créature (bonus, jet de l'appli, résultat), boutons Réussi / Raté
 * (aussi pour corriger tant que les dégâts ne sont pas lancés), ✕ pour retirer une créature de la zone.
 */
function SaveTable({ castId, save, step, send }: { castId: string; save: NonNullable<GmCast['save']>; step: GmCast['step']; send: (m: ClientMessage) => void }) {
  const set = (tokenId: string, success: boolean) => send({ type: 'cast/save', castId, tokenId, success });
  return (
    <ul className="save-table">
      {save.targets.map((x) => (
        <li key={x.tokenId}>
          <span className="save-who">
            <b>{x.name}</b>
            {x.hp && <span className="muted"> · PV {x.hp}</span>}
            <span className="muted">
              {' '}
              · JS {abilityShortName(save.ability)} {x.bonus != null ? signed(x.bonus) : '?'}
              {x.isPc && ' (joueur)'}
            </span>
            {x.d20 != null && x.total != null && (
              <span>
                {' '}
                · 🎲 {x.d20}
                {x.bonus ? ` ${signed(x.bonus)}` : ''} = {x.total}
              </span>
            )}
          </span>
          <span className="save-btns">
            <button className={`danger ${x.success === true ? 'suggested' : ''}`} onClick={() => set(x.tokenId, true)} title="Jet réussi">
              🛡️ Réussi
            </button>
            <button className={`heal ${x.success === false ? 'suggested' : ''}`} onClick={() => set(x.tokenId, false)} title="Jet raté">
              ✘ Raté
            </button>
            {step === 'save' && save.targets.length > 1 && (
              <button className="ghost" onClick={() => send({ type: 'cast/save-remove', castId, tokenId: x.tokenId })} title="Pas dans la zone : retirer">
                ✕
              </button>
            )}
          </span>
        </li>
      ))}
    </ul>
  );
}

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
        const sv = c.save;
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
                {!sv && <span className="muted"> · CA {c.ac ?? 'inconnue'}</span>}
              </p>
            )}
            <p className="cast-line small muted">
              🎲 {c.dice}
              {c.slotLevel != null && ` · emplacement niv. ${c.slotLevel}`}
            </p>

            {sv && ['save', 'damage', 'missed'].includes(c.step) && (
              <>
                <p className="cast-line small">
                  🛡️ JS <b>{abilityName(sv.ability)}</b> · DD {sv.dc}
                  {sv.areaRadiusM ? ` · ${ZONE_WORD[sv.areaShape]} ${sv.areaRadiusM.toLocaleString('fr-FR')} m` : ''} · réussite :{' '}
                  {sv.onSuccess === 'moitie' ? 'moitié des dégâts' : 'aucun dégât'}
                </p>
                <SaveTable castId={c.id} save={sv} step={c.step} send={send} />
                {c.step === 'save' && sv.targets.some((x) => x.success == null) && (
                  <button onClick={() => send({ type: 'cast/save-roll', castId: c.id })} title="L'appli lance le d20 + le bonus de chaque créature encore en attente">
                    🎲 Lancer pour moi ({sv.targets.filter((x) => x.success == null).length})
                  </button>
                )}
                {c.step === 'damage' && <p className="cast-line small">En attente des dégâts ({c.damageType || 'dégâts'})…</p>}
              </>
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
            {c.step === 'damage' && !c.auto && !sv && (
              <div className="row">
                <span className="small">
                  {c.crit ? '💥 Critique ! ' : '✔ Touché. '}En attente des dégâts ({c.damageType || 'dégâts'})…
                </span>
                <button onClick={() => resolve(false)} title="Corriger : finalement raté">
                  Corriger : raté
                </button>
              </div>
            )}
            {c.step === 'missed' && !sv && (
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
                    {r.letter && `${r.letter} · `}{r.targetName}
                    {r.applied ? (
                      <b className="ok"> : ✨ effet posé</b>
                    ) : r.heal ? (
                      <b className="ok"> : +{r.damage} PV</b>
                    ) : r.save ? (
                      <>
                        {' '}: {saveResultText(r)}
                        {r.damage != null && ` · ${r.damage} dégâts`}
                      </>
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

const ZONE_WORD: Record<AreaShape, string> = {
  sphere: 'sphère', cube: 'cube', emanation: 'émanation', cone: 'cône', cube_lanceur: 'cube depuis le lanceur', ligne: 'ligne',
};
