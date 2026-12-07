import { useEffect, useState } from 'react';
import { ABILITY_LIST, signed } from '../character/common';
import type { Ability, CastRayResult, CastSaveTarget, ClientMessage, PhoneCast } from '../shared/types';

const abilityName = (a: Ability) => ABILITY_LIST.find((x) => x.key === a)?.name ?? a;
const abilityShortName = (a: Ability) => ABILITY_LIST.find((x) => x.key === a)?.short ?? a;

/** « JS DEX 14 / DD 13 → réussi » (sorts à jet de sauvegarde). */
export function saveResultText(r: CastRayResult) {
  if (!r.save) return '';
  const total = r.save.total != null ? ` ${r.save.total}` : '';
  return `JS ${abilityShortName(r.save.ability)}${total} / DD ${r.save.dc} → ${r.save.success ? 'réussi' : 'raté'}`;
}

/** Grille de chiffres à toucher (le résultat du dé physique). */
export function NumberGrid({ min, max, value, onPick, cols }: { min: number; max: number; value: number | null; onPick: (n: number) => void; cols: number }) {
  return (
    <div className="ph-numgrid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
      {Array.from({ length: max - min + 1 }, (_, i) => min + i).map((n) => (
        <button key={n} className={value === n ? 'picked' : ''} onClick={() => onPick(n)}>
          {n}
        </button>
      ))}
    </div>
  );
}

/** Les créatures de la zone et leur jet de sauvegarde. */
function SaveList({ targets, onSuccess }: { targets: CastSaveTarget[]; onSuccess?: 'moitie' | 'aucun' }) {
  return (
    <ul className="ph-savelist">
      {targets.map((t) => (
        <li key={t.tokenId} className={t.success == null ? '' : t.success ? 'ko' : 'ok'}>
          {t.name} :{' '}
          {t.success == null
            ? '⏳'
            : t.success
              ? `réussi${onSuccess ? (onSuccess === 'moitie' ? ' (moitié)' : ' (rien)') : ''}`
              : `raté${onSuccess ? ' (dégâts complets)' : ''}`}
        </li>
      ))}
    </ul>
  );
}

/**
 * Lancer un sort depuis le téléphone, étape par étape :
 * cible (lettre vue sur la télé) → d20 → (le MJ valide) → dégâts → fin.
 */
export function CastFlow({ cast, send }: { cast: PhoneCast; send: (m: ClientMessage) => void }) {
  const [d20, setD20] = useState<number | null>(null);
  const [bonus, setBonus] = useState(0);
  const [dmg, setDmg] = useState<number | null>(null);
  const [freeDmg, setFreeDmg] = useState('');

  // Nouvelle étape (ou nouveau rayon) : on repart d'un choix vide.
  useEffect(() => {
    setD20(null);
    setDmg(null);
    setFreeDmg('');
    if (cast.step === 'target') setBonus(0);
  }, [cast.step, cast.rayIndex]);

  const cancel = () => send({ type: 'cast/cancel' });
  const ray = cast.rays > 1 ? ` · ${cast.auto ? 'cible' : 'rayon'} ${Math.min(cast.rayIndex + 1, cast.rays)}/${cast.rays}` : '';
  const target = cast.letter;
  const dice = cast.damageDice;
  // Total possible des dés de dégâts (ex. 4d12 : 4 à 48 ; dés inconnus : 0 à 999)
  const dmgMin = dice.sides ? dice.count : 0;
  const dmgMax = dice.sides ? dice.count * dice.sides : 999;
  const dmgOk = dmg != null && Number.isInteger(dmg) && dmg >= dmgMin && dmg <= dmgMax;
  // Une seule cible, qui a réussi : moitié des dégâts (MdJ 2024 p. 28)
  const allHalf = !!cast.save && cast.save.targets.length === 1 && cast.save.targets[0].success === true;

  return (
    <div className="ph-cast" style={{ ['--spell' as string]: cast.color }}>
      <header className="ph-cast-head">
        <h2>
          {cast.icon} {cast.spellName}
        </h2>
        <span>
          {[ray.replace(' · ', ''), target && cast.step !== 'target' && cast.step !== 'done' ? `cible ${target}` : '']
            .filter(Boolean)
            .join(' · ')}
        </span>
      </header>

      {cast.step === 'target' && (
        <>
          {cast.slotChoices.length > 0 && (
            <div className="ph-slots">
              <span>Emplacement</span>
              {cast.slotChoices.map((l) => (
                <button key={l} className={cast.slotLevel === l ? 'picked' : ''} onClick={() => send({ type: 'cast/slot', level: l })}>
                  niv. {l}
                </button>
              ))}
              <small>
                {dice.sides ? `→ ${dice.count}d${dice.sides}` : ''}
              </small>
            </div>
          )}
          <p className="ph-cast-hint">
            {cast.zone
              ? zoneHint(cast.zone.shape, cast.zone.sizeM, cast.rangeM)
              : `Choisis ta cible : regarde les lettres sur la télé (portée ${cast.rangeM.toLocaleString('fr-FR')} m${cast.icon === '⚔️' ? ', au contact' : ''}).`}
          </p>
          {cast.candidates.length === 0 ? (
            <p className="ph-cast-hint">
              {cast.icon === '⚔️' ? "Personne au contact : approche-toi d'abord d'une cible." : 'Aucune cible visible à portée.'}
            </p>
          ) : (
            <div className="ph-targets">
              {cast.candidates.map((c) => (
                <button key={c.letter} onClick={() => send({ type: 'cast/target', letter: c.letter })}>
                  <span className="ph-letter">{c.letter}</span>
                  {c.imageUrl ? <img src={c.imageUrl} alt="" /> : <span className="ph-dot" style={{ background: c.color }} />}
                  <span className="ph-target-name">
                    {c.name}
                    <small>{c.distanceM.toLocaleString('fr-FR')} m</small>
                  </span>
                </button>
              ))}
            </div>
          )}
          <button className="ph-cancel" onClick={cancel}>
            Annuler
          </button>
        </>
      )}

      {cast.step === 'attack' && (
        <>
          <p className="ph-cast-big">🎲 Lance ton d20</p>
          <p className="ph-cast-hint">Touche le chiffre du dé (le dé seul : ton bonus de {signed(cast.attackBonus)} est ajouté tout seul).</p>
          <NumberGrid min={1} max={20} value={d20} onPick={setD20} cols={5} />
          <div className="ph-bonus">
            <span>Bonus en plus (Bénédiction…)</span>
            <button onClick={() => setBonus((b) => b - 1)}>−</button>
            <b>{signed(bonus)}</b>
            <button onClick={() => setBonus((b) => b + 1)}>+</button>
          </div>
          <button
            className="ph-validate"
            disabled={d20 == null}
            onClick={() => d20 != null && send({ type: 'cast/attack', d20, bonus })}
          >
            {d20 == null ? 'Choisis ton résultat' : `Valider : ${d20} ${signed(cast.attackBonus)}${bonus ? ` ${signed(bonus)}` : ''} = ${d20 + cast.attackBonus + bonus}`}
          </button>
          <button className="ph-cancel" onClick={cancel}>
            Annuler
          </button>
        </>
      )}

      {cast.step === 'validate' && (
        <div className="ph-wait">
          <p className="ph-cast-big">{cast.total}</p>
          <p>Le MJ regarde si ça touche…</p>
        </div>
      )}

      {cast.step === 'save' && cast.save && (
        <div className="ph-wait">
          <p className="ph-cast-big">🛡️</p>
          <p>
            {cast.save.targets.length > 1 ? `${cast.save.targets.length} créatures font` : 'La cible fait'} un jet de sauvegarde de{' '}
            <b>{abilityName(cast.save.ability)}</b> contre ton DD de <b>{cast.save.dc}</b>…
          </p>
          {cast.save.targets.length > 1 && <SaveList targets={cast.save.targets} />}
          <button className="ph-cancel" onClick={cancel}>
            Annuler
          </button>
        </div>
      )}

      {cast.step === 'damage' && (
        <>
          <p className={allHalf ? 'ph-cast-big' : 'ph-cast-big ok'}>
            {cast.save
              ? cast.save.targets.length > 1
                ? '🎲 Jet de dégâts'
                : allHalf
                  ? '🛡️ Sauvegarde réussie : moitié des dégâts'
                  : '✔ Sauvegarde ratée !'
              : cast.auto
                ? cast.heals
                  ? '💚 Jet de soin'
                  : '🎲 Jet de dés'
                : cast.crit
                  ? '💥 Critique !'
                  : '✔ Touché !'}
          </p>
          <p className="ph-cast-hint">
            Lance {dice.sides ? `${dice.count}d${dice.sides}` : 'tes dés de dégâts'} et touche le total des dés
            {dice.bonus ? ` (le ${signed(dice.bonus)} est ajouté tout seul)` : ''}
            {cast.heals ? ' — PV rendus à la cible' : dice.type && ` — dégâts ${dice.type}`}.
          </p>
          {cast.save && cast.save.targets.length > 1 && <SaveList targets={cast.save.targets} onSuccess={cast.save.onSuccess} />}
          {dice.sides && dice.count * dice.sides <= 40 ? (
            <NumberGrid min={dice.count} max={dice.count * dice.sides} value={dmg} onPick={setDmg} cols={5} />
          ) : (
            <>
              <input
                className="ph-free"
                type="number"
                inputMode="numeric"
                min={dmgMin}
                max={dmgMax}
                placeholder={`${dmgMin} à ${dmgMax}`}
                value={freeDmg}
                onChange={(e) => {
                  setFreeDmg(e.target.value);
                  setDmg(e.target.value === '' ? null : Number(e.target.value));
                }}
              />
              <p className={dmg != null && !dmgOk ? 'ph-cast-hint ph-bad' : 'ph-cast-hint'}>
                Total de tes {dice.count} dés : entre {dmgMin} et {dmgMax}.
              </p>
            </>
          )}
          <button className="ph-validate" disabled={!dmgOk} onClick={() => dmgOk && send({ type: 'cast/damage', total: dmg! })}>
            {dmg == null
              ? 'Choisis le total'
              : !dmgOk
                ? `${dmg} est impossible avec ${dice.count}d${dice.sides}`
                : allHalf
                  ? `Valider : ${Math.max(0, dmg + dice.bonus)} ÷ 2 = ${Math.floor(Math.max(0, dmg + dice.bonus) / 2)} dégâts`
                  : `Valider : ${dice.bonus ? `${dmg} ${signed(dice.bonus)} = ${Math.max(0, dmg + dice.bonus)}` : dmg} ${cast.heals ? 'PV soignés' : 'dégâts'}`}
          </button>
          {cast.auto && (
            <button className="ph-cancel" onClick={cancel}>
              Annuler
            </button>
          )}
        </>
      )}

      {cast.step === 'missed' && (
        <div className="ph-wait">
          {cast.save && cast.save.targets.length === 0 ? (
            <>
              <p className="ph-cast-big ko">∅ Personne dans la zone</p>
              <p>Aucune créature n'est prise dans la zone : vise une autre direction, ou approche-toi.</p>
            </>
          ) : cast.save ? (
            <>
              <p className="ph-cast-big ko">🛡️ Sauvegarde réussie</p>
              <p>{cast.save.targets.length > 1 ? 'Toutes les créatures ont réussi : aucun dégât.' : 'La cible ne subit aucun dégât.'}</p>
            </>
          ) : (
            <p className="ph-cast-big ko">✘ Raté…</p>
          )}
          {cast.rayIndex + 1 < cast.rays && <p>Rayon suivant dans un instant…</p>}
        </div>
      )}

      {cast.step === 'done' && (
        <>
          <ul className="ph-results">
            {cast.results.map((r, i) => (
              <li key={i} className={r.hit ? 'ok' : 'ko'}>
                {r.letter && <b>{r.letter} </b>}{r.targetName}
                {r.heal || r.save || r.applied ? ' : ' : ` : ${r.total} → `}
                {r.applied ? (
                  <span>✨ effet posé</span>
                ) : r.heal ? (
                  <span>+{r.damage} PV</span>
                ) : r.save ? (
                  <>
                    {saveResultText(r)}
                    {r.damage != null && <span> · {r.damage} dégâts</span>}
                  </>
                ) : (
                  <>
                    {r.hit ? (r.crit ? 'critique !' : 'touché') : 'raté'}
                    {r.damage != null && <span> · {r.damage} dégâts</span>}
                  </>
                )}
              </li>
            ))}
          </ul>
          <button className="ph-validate" onClick={cancel}>
            OK
          </button>
        </>
      )}
    </div>
  );
}

/** Explication du choix de cible pour un sort de zone. */
function zoneHint(shape: NonNullable<PhoneCast['zone']>['shape'], sizeM: number, rangeM: number): string {
  const m = (v: number) => `${v.toLocaleString('fr-FR')} m`;
  switch (shape) {
    case 'emanation':
      return `Zone de ${m(sizeM)} autour de toi : touche ton nom pour lancer (toutes les créatures prises dedans font leur jet, pas toi).`;
    case 'cone':
      return `Cône de ${m(sizeM)} : choisis une créature dans la direction voulue, même plus loin (celles prises dans le cône font leur jet, pas toi).`;
    case 'ligne':
      return `Ligne de ${m(sizeM)} sur 1,50 m : choisis une créature dans la direction voulue, même plus loin (celles prises dans la ligne font leur jet, pas toi).`;
    case 'cube_lanceur':
      return `Cube de ${m(sizeM)} collé à toi : choisis une créature dans la direction voulue, même plus loin (celles prises dedans font leur jet, pas toi).`;
    case 'cube':
      return `Zone de ${m(sizeM)} de côté : choisis la créature au centre (toutes celles prises dedans, toi compris, font leur jet). Portée ${m(rangeM)}.`;
    default:
      return `Zone de ${m(sizeM)} de rayon : choisis la créature au centre (toutes celles prises dedans, toi compris, font leur jet). Portée ${m(rangeM)}.`;
  }
}
