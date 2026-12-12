// Tour d'un monstre, depuis sa fiche (écran du MJ) : une attaque ou une action à jet de sauvegarde du bloc de
// statistiques, sur un pion de la carte. L'appli lance les dés ; le MJ peut tout corriger avant d'appliquer.
// Règles : jet d'attaque, 20 et 1 naturels, Avantage / Désavantage (MdJ 2024 p. 12) ; Coup critique (p. 27, 364) ;
// dégâts, Résistance, Vulnérabilité, Immunité, jets de sauvegarde (p. 27-28) ; PV temporaires (p. 29) ;
// portée normale / longue (p. 214).

import { useEffect, useMemo, useState } from 'react';
import { creaturesApi, soundsApi, type MonsterHitUndo, type TokenDefense } from '../net/useSync';
import {
  ABILITY_FR,
  applyFactor,
  creatureActions,
  FACTOR_LABELS,
  rollDice,
  rollDie,
  suggestFactor,
  type DamageFactor,
  type DamagePart,
  type MonsterAction,
} from '../shared/creatures';
import { tokenDistanceCells } from '../shared/geometry';
import type { Creature, FxEvent, GmSettings, Scene, Token } from '../shared/types';

const newId = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);
const signed = (n: number) => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
const meters = (n: number) => `${String(Math.round(n * 100) / 100).replace('.', ',')} m`;

function partDice(p: DamagePart, crit: boolean): string {
  if (!p.sides) return `${p.average}`;
  const n = crit ? p.count * 2 : p.count;
  return `${n}d${p.sides}${p.bonus ? ` ${p.bonus > 0 ? '+' : '−'} ${Math.abs(p.bonus)}` : ''}`;
}

/** Un « 1d6 + 2 tranchant » d'une action, lisible sur un bouton. */
function actionSummary(a: MonsterAction): string {
  const dmg = a.parts.map((p) => `${partDice(p, false)} ${p.type}`).join(' + ');
  if (a.kind === 'attaque') return [`${signed(a.bonus ?? 0)} au toucher`, dmg].filter(Boolean).join(' · ');
  if (a.kind === 'sauvegarde' && a.save) return [`JS ${ABILITY_FR[a.save.ability]} DD ${a.save.dc}`, dmg].filter(Boolean).join(' · ');
  return '';
}

/** Les actions d'une créature, avec un bouton pour celles que l'appli sait jouer (attaques, JS). */
export function MonsterActionList({
  creature, onUse, active,
}: { creature: Creature; onUse: (a: MonsterAction) => void; active: string | null }) {
  const list = useMemo(() => creatureActions(creature), [creature]);
  const [recharge, setRecharge] = useState<Record<string, string>>({});
  const usable = list.filter((x) => x.action.kind === 'attaque' || x.action.kind === 'sauvegarde');
  const multi = list.find((x) => x.action.kind === 'multi');
  if (!usable.length) return null;
  return (
    <div className="ma-list">
      <h4 className="sb-section">⚔️ Jouer une action</h4>
      {multi && (
        <p className="small muted">
          <b>{multi.action.name}.</b> {multi.action.desc}
        </p>
      )}
      {usable.map(({ group, action: a }) => {
        const min = a.recharge ? Number(/^(\d)/.exec(a.recharge)?.[1]) : NaN;
        return (
          <div key={`${group}:${a.name}`} className={active === a.name ? 'ma-row active' : 'ma-row'}>
            <button className={a.kind === 'attaque' ? 'ma-btn' : 'ma-btn save'} onClick={() => onUse(a)} title={a.desc}>
              <span>
                {a.kind === 'attaque' ? (a.ranged && !a.melee ? '🏹' : '🗡️') : '💥'} <b>{a.name}</b>
                {group !== 'Actions' && <small className="muted"> · {group.toLowerCase()}</small>}
              </span>
              <small>{actionSummary(a)}</small>
            </button>
            {Number.isFinite(min) && (
              <button
                className="ghost small"
                title={`Recharge ${a.recharge} : au début de chaque tour du monstre, 1d6 ; ${min} ou plus, l'action est de nouveau disponible`}
                onClick={() => {
                  const d = rollDie(6);
                  setRecharge((r) => ({ ...r, [a.name]: `${d} : ${d >= min ? 'rechargée ✓' : 'pas encore'}` }));
                }}
              >
                🎲 {recharge[a.name] ?? `recharge ${a.recharge}`}
              </button>
            )}
          </div>
        );
      })}
    </div>
  );
}

type Mode = 'normal' | 'avantage' | 'desavantage';
interface Rolled {
  rolls: number[]; // dés lancés (2 avec Avantage / Désavantage)
  total: number; // somme des dés + bonus
}
interface Applied {
  tokenId: string;
  name: string;
  amount: number;
  undo: MonsterHitUndo;
  notes: string[];
  undone?: boolean;
}

/**
 * Le panneau d'une action en cours : cible, jet d'attaque (ou jet de sauvegarde de la cible), dégâts, application.
 * Les dégâts d'une action à JS sont lancés une seule fois pour toutes les cibles (MdJ 2024 p. 28) : après une
 * cible, on peut en choisir une autre avec le même jet.
 */
export function MonsterAttackPanel({
  attacker, creature, action: a, scene, castFx, settings, pickTarget, onClose,
}: {
  attacker: Token;
  creature: Creature;
  action: MonsterAction;
  scene: Scene;
  castFx: (fx: FxEvent, shared: boolean) => void;
  settings: GmSettings | null;
  pickTarget: (cb: ((tokenId: string) => void) | null) => void;
  onClose: () => void;
}) {
  const isAttack = a.kind === 'attaque';
  const cellM = scene.grid.cellDistance || 1.5;
  const others = useMemo(
    () =>
      scene.tokens
        .filter((t) => t.id !== attacker.id)
        .map((t) => ({ t, m: tokenDistanceCells(scene.grid, attacker, t) * cellM }))
        .sort((x, y) => x.m - y.m),
    [scene.tokens, scene.grid, attacker, cellM],
  );
  // Cible par défaut : le personnage joueur le plus proche, sinon le pion le plus proche.
  const [targetId, setTargetId] = useState<string>(() => (others.find((o) => o.t.characterId) ?? others[0])?.t.id ?? '');
  const target = others.find((o) => o.t.id === targetId) ?? null;
  const [defense, setDefense] = useState<TokenDefense | null>(null);
  const [picking, setPicking] = useState(false);

  // Portée (p. 214) : au-delà de la normale, Désavantage ; au-delà de la longue, pas d'attaque possible.
  const reach = a.melee ? a.reachM ?? 1.5 : null;
  const range = a.ranged ? a.rangeM : null;
  const inReach = target && reach != null && target.m <= reach;
  const beyondNormal = !!target && !!range && !inReach && target.m > range[0];
  const outOfRange = !!target && !inReach && (range ? target.m > range[1] : reach != null);
  const [mode, setMode] = useState<Mode>('normal');
  useEffect(() => setMode(beyondNormal && isAttack ? 'desavantage' : 'normal'), [targetId, beyondNormal, isAttack]);

  const [attackRoll, setAttackRoll] = useState<Rolled | null>(null);
  const [manualD20, setManualD20] = useState('');
  const [hitOverride, setHitOverride] = useState<boolean | null>(null);
  const [saveRoll, setSaveRoll] = useState<Rolled | null>(null);
  const [saveOk, setSaveOk] = useState<boolean | null>(null);
  const [dmg, setDmg] = useState<number[][] | null>(null); // dés de chaque partie
  const [factors, setFactors] = useState<DamageFactor[]>([]);
  const [manualTotal, setManualTotal] = useState('');
  const [applied, setApplied] = useState<Applied[]>([]);
  const [done, setDone] = useState(false); // attaque déjà appliquée (un nouveau jet en refait une)
  const [error, setError] = useState<string | null>(null);
  const [meleeUrl, setMeleeUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!settings?.meleeSoundId) return;
    soundsApi
      .list()
      .then((list) => setMeleeUrl(list.find((s) => s.id === settings.meleeSoundId)?.url ?? null))
      .catch(() => {});
  }, [settings?.meleeSoundId]);

  // Nouvelle cible : défenses ; le jet d'attaque et le JS sont à refaire (les dégâts d'un JS restent : un seul jet).
  useEffect(() => {
    setDefense(null);
    setSaveRoll(null);
    setSaveOk(null);
    setManualTotal('');
    if (isAttack) {
      setAttackRoll(null);
      setHitOverride(null);
      setDmg(null);
    }
    if (!targetId) return;
    creaturesApi.defense(targetId).then(setDefense).catch((e: Error) => setError(e.message));
  }, [targetId, isAttack]);

  // Résistances suggérées d'après la cible (le MJ peut changer chaque partie).
  useEffect(() => {
    const def = defense ?? { resistances: '', vulnerabilities: '', immunities: '' };
    setFactors(a.parts.map((p) => suggestFactor(p.type, def).factor));
  }, [defense, a.parts]);

  useEffect(() => () => pickTarget(null), [pickTarget]);

  const nat = attackRoll ? (mode === 'avantage' ? Math.max(...attackRoll.rolls) : mode === 'desavantage' ? Math.min(...attackRoll.rolls) : attackRoll.rolls[0]) : null;
  const attackTotal = nat != null ? nat + (a.bonus ?? 0) : null;
  const crit = isAttack && nat === 20;
  const autoHit = nat == null ? null : nat === 20 ? true : nat === 1 ? false : defense?.ac != null ? attackTotal! >= defense.ac : null;
  const hit = isAttack ? hitOverride ?? autoHit : null;

  const rollDamage = (isCrit: boolean) =>
    setDmg(a.parts.map((p) => (p.sides ? rollDice(isCrit ? p.count * 2 : p.count, p.sides) : [])));

  const rollAttack = () => {
    const d20s = mode === 'normal' ? [rollDie(20)] : [rollDie(20), rollDie(20)];
    setAttackRoll({ rolls: d20s, total: 0 });
    setDone(false);
    setManualD20('');
    setHitOverride(null);
    const kept = mode === 'avantage' ? Math.max(...d20s) : mode === 'desavantage' ? Math.min(...d20s) : d20s[0];
    rollDamage(kept === 20); // dés prêts : utilisés seulement si l'attaque touche
  };
  const setManual = (v: string) => {
    setManualD20(v);
    const n = Math.floor(Number(v));
    if (n >= 1 && n <= 20) {
      setAttackRoll({ rolls: [n], total: 0 });
      setDone(false);
      setMode('normal');
      setHitOverride(null);
      rollDamage(n === 20);
    }
  };

  // Action à JS : dégâts lancés dès l'ouverture, une fois pour toutes les cibles (p. 28).
  useEffect(() => {
    if (!isAttack && a.parts.length) rollDamage(false);
  }, [a]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveBonus = a.save && defense?.saves ? defense.saves[a.save.ability] : null;
  const rollSave = () => {
    if (!a.save || saveBonus == null) return;
    const d = rollDie(20);
    setSaveRoll({ rolls: [d], total: d + saveBonus });
    setSaveOk(d + saveBonus >= a.save.dc);
  };

  // Dégâts de chaque partie : dés + bonus (une seule fois, même sur un critique), moitié sur un JS réussi, puis
  // Résistance / Vulnérabilité (p. 28 : ajustements, puis Résistance, puis Vulnérabilité).
  const partTotals = a.parts.map((p, i) => {
    const raw = p.sides ? (dmg?.[i] ?? []).reduce((s, x) => s + x, 0) + p.bonus : p.average;
    const halved = !isAttack && saveOk ? (a.save?.onSuccess === 'moitie' ? Math.floor(raw / 2) : 0) : raw;
    return { raw, final: applyFactor(halved, factors[i] ?? 1) };
  });
  const computed = partTotals.reduce((s, x) => s + x.final, 0);
  const total = manualTotal !== '' ? Math.max(0, Math.floor(Number(manualTotal) || 0)) : computed;
  const ready = isAttack ? hit != null && (hit === false || dmg != null || !a.parts.length) : saveOk != null;

  const fx = (t: Token, outcome: 'hit' | 'miss') => {
    const from = attacker.hidden ? undefined : attacker.id;
    const shared = !attacker.hidden;
    castFx(
      {
        id: newId(),
        kind: a.kind === 'attaque' ? (a.melee && (target?.m ?? 0) <= (a.reachM ?? 1.5) ? 'epee' : 'rayon') : 'halo',
        color: a.kind === 'attaque' ? '#e8e8f0' : '#ff9a3c',
        tokenId: t.id,
        fromTokenId: from,
        outcome,
        label: a.name,
        soundUrl: a.melee ? meleeUrl : null,
      },
      shared,
    );
  };

  const apply = async () => {
    if (!target) return;
    setError(null);
    const t = target.t;
    if (isAttack) setDone(true);
    try {
      if (isAttack && !hit) {
        fx(t, 'miss');
        setApplied((l) => [...l, { tokenId: t.id, name: t.name, amount: 0, undo: { tokenId: t.id, hpCurrent: t.hpCurrent ?? null, hpTemp: t.hpTemp ?? 0, deathFailures: null }, notes: ['Raté.'] }]);
        return;
      }
      if (!isAttack && saveOk && total === 0) {
        fx(t, 'miss');
      } else fx(t, 'hit');
      if (t.hpMax == null) {
        setApplied((l) => [...l, { tokenId: t.id, name: t.name, amount: total, undo: { tokenId: t.id, hpCurrent: null, hpTemp: 0, deathFailures: null }, notes: ["Ce pion n'a pas de PV : rien n'est retiré."] }]);
        return;
      }
      const r = await creaturesApi.hit(t.id, total, crit);
      if (total > 0) castFx({ id: newId(), kind: 'degats', color: '#ff5252', tokenId: t.id, label: `−${total}` }, !!settings?.showDamageOnTv && !t.hidden);
      setApplied((l) => [
        ...l,
        {
          tokenId: t.id,
          name: t.name,
          amount: total,
          undo: r.undo,
          notes: [`PV : ${r.hpBefore} → ${r.hpAfter}${r.tempAbsorbed ? ` (${r.tempAbsorbed} absorbés par les PV temporaires)` : ''}.`, ...r.notes],
        },
      ]);
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const undo = async (i: number) => {
    const x = applied[i];
    if (!x || x.undone) return;
    try {
      if (x.amount > 0 || x.undo.deathFailures != null) await creaturesApi.undoHit(x.undo);
      setApplied((l) => l.map((y, j) => (j === i ? { ...y, undone: true } : y)));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  const startPicking = () => {
    setPicking(true);
    if (picking) {
      setPicking(false);
      return pickTarget(null);
    }
    pickTarget((id) => {
      if (id && id !== attacker.id) setTargetId(id);
      setPicking(false);
      pickTarget(null);
    });
  };

  const def = defense;

  return (
    <section className="ma-panel">
      <header className="row">
        <h4>
          {isAttack ? '🗡️' : '💥'} {a.name}
        </h4>
        <button className="ghost small" onClick={onClose} title="Fermer l'action">
          ✕
        </button>
      </header>
      <p className="small muted ma-desc">{a.desc}</p>

      {/* Cible */}
      <div className="row ma-target">
        <select value={targetId} onChange={(e) => setTargetId(e.target.value)} title="Pion visé (du plus proche au plus loin)">
          {others.length === 0 && <option value="">Aucun autre pion sur la carte</option>}
          {others.map(({ t, m }) => (
            <option key={t.id} value={t.id}>
              {t.characterId ? '🧝 ' : ''}
              {t.name} · {meters(m)}
              {t.hidden ? ' (caché)' : ''}
            </option>
          ))}
        </select>
        <button className={picking ? 'primary small' : 'small'} onClick={startPicking} title="Cliquer ensuite sur le pion visé, sur la carte">
          🎯 {picking ? 'Clique sur la carte…' : 'Sur la carte'}
        </button>
      </div>
      {target && (
        <p className="small">
          {def?.ac != null ? <>CA <b>{def.ac}</b></> : <span className="muted">CA inconnue : tu tranches</span>}
          {target.t.hpMax != null && (
            <span className="muted">
              {' '}
              · PV {target.t.hpCurrent ?? target.t.hpMax}/{target.t.hpMax}
              {target.t.hpTemp ? ` +${target.t.hpTemp} temp.` : ''}
            </span>
          )}
          {isAttack && reach != null && (
            <span className={inReach ? 'muted' : 'warn'}> · allonge {meters(reach)}{inReach ? '' : range ? '' : ' : hors d\'allonge'}</span>
          )}
          {isAttack && range && !inReach && (
            <span className={outOfRange ? 'warn' : beyondNormal ? 'warn' : 'muted'}>
              {' '}
              · portée {meters(range[0])}/{meters(range[1])}
              {outOfRange ? ' : hors de portée (p. 214)' : beyondNormal ? ' : portée longue, Désavantage (p. 214)' : ''}
            </span>
          )}
          {(def?.resistances || def?.vulnerabilities || def?.immunities || def?.conditional) && (
            <span className="muted">
              {def.resistances && <> · Résistances : {def.resistances}</>}
              {def.vulnerabilities && <> · Vulnérabilités : {def.vulnerabilities}</>}
              {def.immunities && <> · Immunités : {def.immunities}</>}
              {def.conditional && <> · Sous condition (non comptées) : {def.conditional}</>}
            </span>
          )}
        </p>
      )}

      {/* Jet d'attaque */}
      {isAttack && (
        <div className="ma-step">
          <div className="row">
            {(['normal', 'avantage', 'desavantage'] as Mode[]).map((m) => (
              <label key={m} className="small">
                <input type="radio" checked={mode === m} onChange={() => setMode(m)} />{' '}
                {m === 'normal' ? 'Normal' : m === 'avantage' ? 'Avantage' : 'Désavantage'}
              </label>
            ))}
          </div>
          <div className="row">
            <button className="primary" onClick={rollAttack} disabled={!target}>
              🎲 Jet d'attaque ({signed(a.bonus ?? 0)})
            </button>
            <input
              className="tiny"
              type="number"
              min={1}
              max={20}
              placeholder="d20"
              value={manualD20}
              onChange={(e) => setManual(e.target.value)}
              title="Ou le d20 lancé à la main"
            />
          </div>
          {attackRoll && nat != null && (
            <p className={hit ? 'ma-result hit' : hit === false ? 'ma-result miss' : 'ma-result'}>
              d20 {attackRoll.rolls.length > 1 ? `[${attackRoll.rolls.join(', ')}] → ${nat}` : nat} {signed(a.bonus ?? 0)} = <b>{attackTotal}</b>
              {defense?.ac != null && <> contre CA {defense.ac}</>} :{' '}
              <b>
                {nat === 20 ? 'Coup critique !' : nat === 1 ? 'raté (1 naturel)' : hit == null ? 'à toi de trancher' : hit ? 'touché' : 'raté'}
              </b>
              {hitOverride != null && <small className="muted"> (choisi par le MJ)</small>}
              <span className="row">
                <button className="ghost small" onClick={() => setHitOverride(true)}>Touché</button>
                <button className="ghost small" onClick={() => setHitOverride(false)}>Raté</button>
              </span>
            </p>
          )}
        </div>
      )}

      {/* Jet de sauvegarde de la cible */}
      {!isAttack && a.save && (
        <div className="ma-step">
          <p className="small">
            <b>
              JS de {ABILITY_FR[a.save.ability]} DD {a.save.dc}
            </b>
            {' · réussite : '}
            {a.save.onSuccess === 'moitie' ? 'moitié des dégâts' : 'aucun effet'}
          </p>
          <div className="row">
            {saveBonus != null && !defense?.isCharacter && (
              <button onClick={rollSave} title="L'appli lance le JS de la créature visée">
                🎲 JS de la cible ({signed(saveBonus)})
              </button>
            )}
            <button className={saveOk === false ? 'primary small' : 'small'} onClick={() => setSaveOk(false)}>
              JS raté
            </button>
            <button className={saveOk === true ? 'primary small' : 'small'} onClick={() => setSaveOk(true)}>
              JS réussi
            </button>
          </div>
          {defense?.isCharacter && saveBonus != null && (
            <p className="small muted">Le joueur lance son JS ({signed(saveBonus)} sur sa fiche) et te donne le résultat.</p>
          )}
          {saveRoll && (
            <p className="small">
              d20 {saveRoll.rolls[0]} {signed(saveBonus ?? 0)} = <b>{saveRoll.total}</b> contre DD {a.save.dc} :{' '}
              <b>{saveRoll.total >= a.save.dc ? 'réussi' : 'raté'}</b>
            </p>
          )}
        </div>
      )}

      {/* Dégâts */}
      {a.parts.length > 0 && (isAttack ? hit : saveOk != null) && (
        <div className="ma-step">
          <div className="row">
            <b className="small">Dégâts{crit ? ' (Coup critique : dés lancés deux fois, p. 27)' : ''}</b>
            <button className="ghost small" onClick={() => rollDamage(crit)} title="Relancer les dés de dégâts">
              🎲 Relancer
            </button>
          </div>
          {a.parts.map((p, i) => (
            <div key={i} className="row small ma-part">
              <span>
                {partDice(p, crit)} {p.type} :{' '}
                {p.sides ? `[${(dmg?.[i] ?? []).join(', ')}]${p.bonus ? ` ${signed(p.bonus)}` : ''} = ${partTotals[i].raw}` : `${p.average} (fixe)`}
                {!isAttack && saveOk && <> → {a.save?.onSuccess === 'moitie' ? 'moitié' : 'aucun'}</>}
              </span>
              <select
                value={String(factors[i] ?? 1)}
                onChange={(e) => setFactors((f) => f.map((x, j) => (j === i ? (Number(e.target.value) as DamageFactor) : x)))}
                title={defense ? suggestFactor(p.type, defense).why || 'Pas de Résistance connue à ce type' : ''}
              >
                {['1', '0.5', '2', '0'].map((k) => (
                  <option key={k} value={k}>
                    {FACTOR_LABELS[k]}
                  </option>
                ))}
              </select>
              <b>= {partTotals[i].final}</b>
            </div>
          ))}
        </div>
      )}

      {a.rider && (isAttack ? hit : saveOk === false) && (
        <p className="small ma-rider">
          ⚠️ {a.rider} <span className="muted">(à appliquer toi-même : onglet ✨ Effets pour les états)</span>
        </p>
      )}

      {/* Application */}
      {target && ready && (
        <div className="row ma-apply">
          {(isAttack ? hit : true) && (
            <input
              className="tiny"
              type="number"
              min={0}
              value={manualTotal !== '' ? manualTotal : String(computed)}
              onChange={(e) => setManualTotal(e.target.value)}
              title="Total des dégâts (modifiable)"
            />
          )}
          <button className="danger" onClick={apply} disabled={done}>
            {isAttack && !hit ? `Raté : montrer le coup sur ${target.t.name}` : `Appliquer ${total} dégât${total > 1 ? 's' : ''} à ${target.t.name}`}
          </button>
        </div>
      )}
      {!isAttack && applied.length > 0 && (
        <p className="small muted">Même jet de dégâts pour les autres cibles : choisis-en une autre ci-dessus (MdJ 2024 p. 28).</p>
      )}
      {error && <p className="error small">{error}</p>}
      {applied.length > 0 && (
        <ul className="ma-log small">
          {applied.map((x, i) => (
            <li key={i} className={x.undone ? 'undone' : ''}>
              <b>{x.name}</b> : {x.amount > 0 ? `${x.amount} dégâts` : 'aucun dégât'}. {x.notes.join(' ')}
              {!x.undone && (x.amount > 0 || x.undo.deathFailures != null) && (
                <button className="ghost small" onClick={() => undo(i)} title="Rendre les PV (et les échecs contre la mort)">
                  ↩ Annuler
                </button>
              )}
              {x.undone && <span className="muted"> (annulé)</span>}
            </li>
          ))}
        </ul>
      )}
      {isAttack && done && (
        <button className="small" onClick={() => { setAttackRoll(null); setHitOverride(null); setDmg(null); setManualTotal(''); setDone(false); }}>
          ↻ Attaquer de nouveau
        </button>
      )}
      <p className="small muted">Créature : {creature.name}</p>
    </section>
  );
}
