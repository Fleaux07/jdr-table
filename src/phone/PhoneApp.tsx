import { useEffect, useState, type ReactNode } from 'react';
import { ABILITY_LIST, COIN_LABELS, FEATURE_SOURCE_LABELS, abilityShort, meters, signed, spellLevelLabel } from '../character/common';
import { useCharacterSheet } from '../net/useSync';
import { SKILLS, SLOT_CREATION, type Character, type CharacterResource, type ClientMessage, type SkillKey, type TouchTarget } from '../shared/types';
import { classActions, type ClassAction } from '../shared/classActions';
import { armorOfItem } from '../shared/armor';
import { BEASTS, beastAllowed, beastByName } from '../shared/beasts';
import { CastFlow, NumberGrid } from './CastFlow';
import { PhoneSpellCard } from './PhoneSpellCard';
import { PhoneTurnBanner } from './PhoneTurn';
import { trickeryPlan } from '../shared/warlock';
import { PhoneItemCard } from './PhoneItemCard';
import { ItemBadges } from '../character/ItemCard';

type Tab = 'combat' | 'sorts' | 'competences' | 'sac' | 'perso';
const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'combat', icon: '⚔️', label: 'Combat' },
  { id: 'sorts', icon: '✨', label: 'Sorts' },
  { id: 'competences', icon: '🎯', label: 'Compét.' },
  { id: 'sac', icon: '🎒', label: 'Sac' },
  { id: 'perso', icon: '📜', label: 'Perso' },
];

/** Téléphone d'un joueur : sa fiche (ouverte par le QR code), en lecture seule, mise à jour en direct par le MJ. */
export function PhoneApp({ code }: { code: string }) {
  const { character: c, error, connected, cast, notice, clearNotice, turn, send, touchTargets } = useCharacterSheet(code);
  const [tab, setTab] = useState<Tab>(() => {
    try {
      return (localStorage.getItem('jdr-phone-tab') as Tab) || 'combat';
    } catch {
      return 'combat';
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem('jdr-phone-tab', tab);
    } catch {}
  }, [tab]);
  useEffect(() => {
    if (c) document.title = `${c.name} — fiche`;
  }, [c?.name]);
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(clearNotice, 6000);
    return () => clearTimeout(t);
  }, [notice, clearNotice]);

  if (error) return <div className="ph-message">⚠️ {error}</div>;
  if (!c) return <div className="ph-message">Ouverture de ta fiche…</div>;

  return (
    <div className="ph-root">
      <Header c={c} />
      {!connected && <div className="ph-offline">Connexion perdue… reconnexion</div>}
      {turn && !turn.needsInitiative && <PhoneTurnBanner turn={turn} send={send} />}
      <main className="ph-content">
        {tab === 'combat' && <CombatTab c={c} send={send} touchTargets={touchTargets} />}
        {tab === 'sorts' && <SpellsTab c={c} send={send} code={code} />}
        {tab === 'competences' && <SkillsTab c={c} />}
        {tab === 'sac' && <BagTab c={c} send={send} />}
        {tab === 'perso' && <PersoTab c={c} />}
      </main>
      {turn?.needsInitiative && <PhoneTurnBanner turn={turn} send={send} />}
      {cast && <CastFlow cast={cast} send={send} />}
      {notice && (
        <div className="ph-notice" onClick={clearNotice}>
          {notice}
        </div>
      )}
      <nav className="ph-tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'active' : ''} onClick={() => setTab(t.id)}>
            <span>{t.icon}</span>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  );
}

function Header({ c }: { c: Character }) {
  const max = c.hpMax;
  const cur = c.hpCurrent ?? max;
  const ratio = max > 0 ? Math.max(0, Math.min(1, cur / max)) : 0;
  const color = ratio > 0.5 ? '#4caf6a' : ratio > 0.25 ? '#e0a43c' : '#d9534f';
  return (
    <header className="ph-header">
      {c.portraitUrl ? <img className="ph-portrait" src={c.portraitUrl} alt="" /> : <div className="ph-portrait">{c.name.charAt(0)}</div>}
      <div className="ph-id">
        <h1>{c.name}</h1>
        <p>
          {[c.classes.map((k) => `${k.name}${k.subclass ? ` (${k.subclass})` : ''} ${k.level}`).join(' / '), c.raceName]
            .filter(Boolean)
            .join(' · ')}
        </p>
        <div className="ph-hp">
          <div className="ph-hp-bar">
            <div style={{ width: `${ratio * 100}%`, background: color }} />
          </div>
          <span>
            ❤️ {cur}/{max}
            {c.hpTemp > 0 && <em> +{c.hpTemp}</em>}
          </span>
        </div>
      </div>
    </header>
  );
}

function Box({ label, value, sub }: { label: string; value: ReactNode; sub?: ReactNode }) {
  return (
    <div className="ph-box">
      <span className="ph-box-label">{label}</span>
      <b>{value}</b>
      {sub != null && <span className="ph-box-sub">{sub}</span>}
    </div>
  );
}

function H({ children }: { children: ReactNode }) {
  return <h2 className="ph-h">{children}</h2>;
}

function CombatTab({ c, send, touchTargets }: { c: Character; send: (m: ClientMessage) => void; touchTargets: TouchTarget[] | null }) {
  const d = c.derived;
  return (
    <>
      {c.rageActive && <RageBanner c={c} send={send} />}
      {c.wildShape && <WildBanner c={c} send={send} />}
      {c.innateSorcery && (
        <div className="ph-rage ph-innate">
          <b>✨ Sorcellerie innée</b>
          <ul>
            <li>DD de tes sorts d'Ensorceleur +1 (déjà compté : {d.spellSaveDc})</li>
            <li>Avantage aux jets d'attaque de tes sorts d'Ensorceleur : lance deux d20, garde le meilleur</li>
            {(d.sorcery?.level ?? 0) >= 7 && <li>Jusqu'à deux options de Métamagie par sort</li>}
            {(d.sorcery?.level ?? 0) >= 20 && <li>Une Métamagie sans point à chacun de tes tours (Apothéose arcanique)</li>}
            <li>Dure 1 minute</li>
          </ul>
          <button className="ph-cancel" onClick={() => send({ type: 'ability/sorcery', op: 'innate-end' })}>
            Terminer la Sorcellerie innée
          </button>
        </div>
      )}
      {c.bardicDie && <BardicBanner c={c} send={send} />}
      <div className="ph-boxes">
        <Box label="CA" value={c.ac} />
        <Box label="Initiative" value={signed(d.initiative)} />
        <Box label="Vitesse" value={meters(c.speedM)} />
        <Box label="Maîtrise" value={signed(d.proficiencyBonus)} />
      </div>
      <ArmorNotes c={c} />
      <H>Caractéristiques</H>
      <div className="ph-abilities">
        {ABILITY_LIST.map((a) => (
          <div key={a.key} className="ph-ability">
            <span>{a.short}</span>
            <b>{signed(d.mods[a.key])}</b>
            <small>{d.abilities[a.key]}</small>
          </div>
        ))}
      </div>
      <H>Jets de sauvegarde</H>
      <ul className="ph-list ph-cols">
        {ABILITY_LIST.map((a) => (
          <li key={a.key}>
            <span className={c.saveProfs.includes(a.key) || d.grantedSaves[a.key] ? 'ph-prof on' : 'ph-prof'}>●</span>
            <b>{signed(d.saves[a.key])}</b> {a.name}
          </li>
        ))}
      </ul>
      {(c.wildShape ? d.wildShape?.attacks ?? [] : c.attacks).length > 0 && (
        <>
          <H>{c.wildShape ? `Attaques (${c.wildShape.form})` : 'Attaques'}</H>
          <ul className="ph-list">
            {(c.wildShape ? d.wildShape?.attacks ?? [] : c.attacks).map((a, i) => (
              <li key={i} className="ph-attack">
                <div className="ph-attack-row">
                  <div>
                    <b>{a.name}</b> <span className="ph-pill">{a.attackBonus}</span> <span>{a.damage}</span>
                  </div>
                  <button className="ph-cast-btn melee" onClick={() => send({ type: 'attack/start', attackId: a.id })}>
                    Attaquer
                  </button>
                </div>
                {a.notes && <small>{a.notes}</small>}
              </li>
            ))}
          </ul>
        </>
      )}
      {c.resources.length > 0 && (
        <>
          <H>Ressources</H>
          <ul className="ph-list">
            {c.resources.map((r) => (
              <PhoneResource key={r.key} r={r} c={c} send={send} touchTargets={touchTargets} />
            ))}
          </ul>
          <p className="ph-note">Les repos (qui rendent les ressources) se font sur la fiche du MJ.</p>
        </>
      )}
      {c.raceActions.length > 0 && (
        <>
          <H>Traits d'espèce</H>
          <ul className="ph-list">
            {c.raceActions.map((a) => (
              <li key={a.traitId} className="ph-attack">
                <div className="ph-attack-row">
                  <div>
                    <b>{a.name}</b> <span>{a.damage}</span>{' '}
                    <small>
                      · JS {abilityShort(a.save)} DD {a.dc}
                      {a.onSuccess === 'moitie' ? ', moitié si réussi' : ''}
                    </small>
                  </div>
                </div>
                <div className="ph-attack-row">
                  {a.shapes.map((s) => (
                    <button key={s.shape} className="ph-cast-btn" onClick={() => send({ type: 'race/start', traitId: a.traitId, shape: s.shape })}>
                      {s.shape === 'cone' ? 'Cône' : s.shape === 'ligne' ? 'Ligne' : s.shape} {s.m.toLocaleString('fr-FR')} m
                    </button>
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </>
      )}
      <H>Points de vie</H>
      <div className="ph-boxes">
        <Box label="Dés de vie" value={d.hitDice || '—'} sub={c.hitDiceUsed ? `${c.hitDiceUsed} utilisé(s)` : undefined} />
        <Box label="Perception passive" value={d.passivePerception} />
        <Box label="Inspiration héroïque" value={c.inspiration ? '✨' : '—'} />
      </div>
      {(c.deathSuccesses > 0 || c.deathFailures > 0) && (
        <p className="ph-note">
          Jets contre la mort : {c.deathSuccesses} succès, {c.deathFailures} échec(s)
        </p>
      )}
    </>
  );
}

/**
 * Ressource d'aptitude (Rage, Inspiration bardique, points de Credo…) : le joueur la dépense depuis son téléphone,
 * et peut rendre une utilisation (erreur de doigt). Le serveur vérifie la clé et borne entre 0 et le maximum.
 * Grandes réserves (Imposition des mains, points de Sorcellerie…) : on choisit combien dépenser.
 */
function PhoneResource({ r, c, send, touchTargets }: { r: CharacterResource; c: Character; send: (m: ClientMessage) => void; touchTargets: TouchTarget[] | null }) {
  const left = r.max - r.used;
  const pool = !!r.unit || r.max > 12;
  const [n, setN] = useState(1);
  const amount = Math.max(1, Math.min(left, n));
  const use = (k: number) => send({ type: 'resource/use', key: r.key, amount: k });
  // Second souffle (MdJ 2024 p. 105) : 1d10 + niveau de Guerrier PV ; le joueur lance son d10, le serveur soigne.
  const fighter = c.classes.find((k) => `${k.classId}/second_souffle` === r.key);
  const isRage = c.classes.some((k) => k.name === 'Barbare' && `${k.classId}/rage` === r.key);
  // Rouerie magique (MdJ 2024 p. 136) : le serveur rend les emplacements de pacte
  const isTrickery = c.classes.some((k) => k.name === 'Occultiste' && `${k.classId}/rouerie` === r.key);
  const trick = isTrickery ? trickeryPlan(c) : null;
  const [rolling, setRolling] = useState(false);
  // Effets lançables sur la carte avec cette ressource (Conduit divin du Clerc…)
  const actions = classActions(c).filter((a) => a.resourceKey === r.key);
  const [choosing, setChoosing] = useState(false);
  const [rollFor, setRollFor] = useState<ClassAction | null>(null);
  const paladin = c.classes.find((k) => k.name === 'Paladin' && `${k.classId}/imposition` === r.key);
  const [laying, setLaying] = useState(false);
  const druid = c.classes.find((k) => k.name === 'Druide' && `${k.classId}/forme_sauvage` === r.key);
  const [shaping, setShaping] = useState(false);
  // Ensorceleur (MdJ 2024 p. 92-93)
  const so = c.derived.sorcery;
  const sorcery = so ? ({ [so.pointsKey]: 'points', [so.innateKey]: 'innee', [so.restoreKey]: 'restauration' } as Record<string, string>)[r.key] : undefined;
  const [sorcering, setSorcering] = useState(false);
  return (
    <li className="ph-attack">
      <div className="ph-attack-row">
        <div>
          <b>{r.label}</b> : {left}/{r.max}
          {r.unit ? ` ${r.unit}` : ''}{' '}
          <small>· {r.recharge === 'repos_court' ? 'Repos court ou long' : r.shortRegain ? `${r.shortRegain} par Repos court, tout par Repos long` : 'Repos long'}</small>
        </div>
      </div>
      <div className="ph-attack-row">
        {pool && !paladin && !actions.length && !sorcery ? (
          <span className="ph-res-amount">
            <button className="ph-res-step" disabled={amount <= 1} onClick={() => setN(amount - 1)}>
              −
            </button>
            <b>{left ? amount : 0}</b>
            <button className="ph-res-step" disabled={amount >= left} onClick={() => setN(amount + 1)}>
              +
            </button>
          </span>
        ) : (
          <span />
        )}
        <span className="ph-res-btns">
          <button className="ph-res-undo" disabled={r.used === 0} onClick={() => use(-1)} title="Rendre 1 (erreur)">
            ↩
          </button>
          <button
            className="ph-cast-btn ph-res-use"
            disabled={(left === 0 && sorcery !== 'points') || (isRage && c.rageActive) || (sorcery === 'innee' && c.innateSorcery)}
            onClick={() =>
              sorcery === 'points'
                ? setSorcering(true)
                : sorcery === 'innee'
                ? send({ type: 'ability/sorcery', op: 'innate' })
                : sorcery === 'restauration'
                ? send({ type: 'ability/sorcery', op: 'restore' })
                : isTrickery
                ? typeof trick === 'string'
                  ? alert(trick)
                  : confirm(`Rouerie magique : rite d'1 minute, puis ${trick!.total} emplacement(s) de pacte regagné(s). Utilisable une fois par Repos long. Continuer ?`) &&
                    send({ type: 'ability/trickery' })
                : druid && c.derived.wildShape
                ? setShaping(true)
                : fighter
                ? setRolling(true)
                : isRage
                  ? send({ type: 'ability/rage', on: true })
                  : paladin
                    ? (send({ type: 'ability/touch-targets' }), setLaying(true))
                    : actions.length
                      ? setChoosing(true)
                      : use(pool ? amount : 1)
            }
          >
            {sorcery === 'points' ? '🔮 Sorcellerie' : sorcery === 'innee' && left > 0 ? (c.innateSorcery ? 'Active' : '✨ Activer') : sorcery === 'restauration' && left > 0 ? 'Après un Repos court' : druid && c.derived.wildShape && left > 0 ? '🐾 Se transformer' : isRage && c.rageActive ? 'En Rage' : left === 0 ? 'Épuisé' : isRage ? '😡 Entrer en Rage' : isTrickery ? '🌀 Rite (1 min)' : paladin ? '🙌 Imposer les mains' : pool ? 'Dépenser' : 'Utiliser'}
          </button>
        </span>
      </div>
      {sorcering && so && <SorceryScreen c={c} left={left} max={r.max} send={send} close={() => setSorcering(false)} />}
      {shaping && druid && <WildShapeScreen c={c} left={left} max={r.max} send={send} close={() => setShaping(false)} />}
      {laying && paladin && <LayOnHands left={left} max={r.max} targets={touchTargets} send={send} close={() => setLaying(false)} />}
      {rollFor?.selfRoll && <SelfRoll a={rollFor} send={send} close={() => setRollFor(null)} />}
      {rolling && fighter && <SecondWind level={fighter.level} c={c} send={send} close={() => setRolling(false)} />}
      {choosing && (
        <div className="ph-cast" style={{ ['--spell' as string]: '#ffe27a' }}>
          <header className="ph-cast-head">
            <h2>
              {actions[0]?.icon ?? '✝️'} {r.label}
            </h2>
            <span>
              {r.max - r.used}/{r.max}
              {r.unit ? ` ${r.unit}` : ''} · choisis l'effet
            </span>
          </header>
          {actions.map((a) => (
            <button
              key={a.id}
              className="ph-choice"
              disabled={(a.cost ?? 1) > left}
              onClick={() => {
                if (a.selfRoll) setRollFor(a);
                else send({ type: 'ability/class', actionId: a.id });
                setChoosing(false);
              }}
            >
              <b>
                {a.name}
                {(a.cost ?? 1) > 1 && <small> · {a.cost} points</small>}
              </b>
              <small>
                {a.detail} · MdJ p. {a.page}
              </small>
            </button>
          ))}
          <button
            className="ph-choice"
            onClick={() => {
              use(1);
              setChoosing(false);
            }}
          >
            <b>Autre effet</b>
            <small>Décompter une utilisation seulement (le MJ applique l'effet)</small>
          </button>
          <button className="ph-cancel" onClick={() => setChoosing(false)}>
            Annuler
          </button>
        </div>
      )}
    </li>
  );
}

/**
 * Imposition des mains (MdJ 2024 p. 147) : choisir qui toucher (soi ou un pion adjacent), combien de PV puiser dans la
 * réserve, et les états à retirer (5 points chacun : Empoisonné ; au niveau 14, Toucher réparateur p. 149).
 */
function LayOnHands({ left, max, targets, send, close }: { left: number; max: number; targets: TouchTarget[] | null; send: (m: ClientMessage) => void; close: () => void }) {
  const [tokenId, setTokenId] = useState<string | null>(null);
  const [hp, setHp] = useState(0);
  const [cure, setCure] = useState<string[]>([]);
  const t = targets?.find((x) => x.tokenId === tokenId) ?? null;
  const cost = hp + 5 * cure.length;
  const canAdd = (n: number) => cost + n <= left;
  return (
    <div className="ph-cast" style={{ ['--spell' as string]: '#ffd23f' }}>
      <header className="ph-cast-head">
        <h2>🙌 Imposition des mains</h2>
        <span>
          Action Bonus · réserve {left}/{max} PV
        </span>
      </header>
      {!targets ? (
        <p className="ph-cast-hint">Recherche des créatures à portée…</p>
      ) : !targets.length ? (
        <p className="ph-cast-hint">Ton pion n'est pas sur la carte : demande au MJ de le poser.</p>
      ) : (
        <>
          <p className="ph-cast-hint">Qui touches-tu ? (toi, ou une créature à côté de toi)</p>
          <div className="ph-touch">
            {targets.map((x) => (
              <button
                key={x.tokenId}
                className={x.tokenId === tokenId ? 'ph-choice on' : 'ph-choice'}
                onClick={() => {
                  setTokenId(x.tokenId);
                  setCure([]);
                }}
              >
                <b>{x.self ? `Toi (${x.name})` : x.name}</b>
                <small>
                  {x.hp ? `PV ${x.hp}` : ''}
                  {x.curable.length ? `${x.hp ? ' · ' : ''}${x.curable.join(', ')}` : ''}
                </small>
              </button>
            ))}
          </div>
        </>
      )}
      {t && (
        <>
          <p className="ph-cast-hint">PV à rendre</p>
          <span className="ph-res-amount">
            <button className="ph-res-step" disabled={hp <= 0} onClick={() => setHp(Math.max(0, hp - 5))}>−5</button>
            <button className="ph-res-step" disabled={hp <= 0} onClick={() => setHp(hp - 1)}>−</button>
            <b>{hp}</b>
            <button className="ph-res-step" disabled={!canAdd(1)} onClick={() => setHp(hp + 1)}>+</button>
            <button className="ph-res-step" disabled={!canAdd(5)} onClick={() => setHp(hp + 5)}>+5</button>
          </span>
          {t.curable.map((s) => (
            <label key={s} className="ph-check">
              <input
                type="checkbox"
                checked={cure.includes(s)}
                disabled={!cure.includes(s) && !canAdd(5)}
                onChange={(e) => setCure(e.target.checked ? [...cure, s] : cure.filter((x) => x !== s))}
              />{' '}
              Retirer l'état {s} (5 points)
            </label>
          ))}
          <button
            className="ph-validate"
            disabled={cost === 0 || cost > left}
            onClick={() => {
              send({ type: 'ability/lay-on-hands', tokenId: t.tokenId, hp, cure });
              close();
            }}
          >
            {cost === 0 ? 'Choisis des PV ou un état' : `Valider : ${cost} point${cost > 1 ? 's' : ''} de la réserve`}
          </button>
        </>
      )}
      <button className="ph-cancel" onClick={close}>
        Annuler
      </button>
    </div>
  );
}

/** Second souffle : le joueur touche le chiffre de son d10 physique ; le niveau de Guerrier est ajouté par le serveur. */
/** Dés lancés par le joueur pour un effet sur lui-même (PV temporaires de Patience défensive, Métabolisme surnaturel). */
function SelfRoll({ a, send, close }: { a: ClassAction; send: (m: ClientMessage) => void; close: () => void }) {
  const sr = a.selfRoll!;
  const [rolls, setRolls] = useState<(number | null)[]>(Array.from({ length: sr.count }, () => null));
  const done = rolls.every((x) => x != null);
  const total = Math.max(sr.min ?? 0, rolls.reduce<number>((n, x) => n + (x ?? 0), 0) + sr.bonus);
  return (
    <div className="ph-cast" style={{ ['--spell' as string]: a.color }}>
      <header className="ph-cast-head">
        <h2>
          {a.icon ?? '✝️'} {a.name}
        </h2>
        <span>{a.detail}</span>
      </header>
      {rolls.map((v, i) => (
        <div key={i}>
          <p className="ph-cast-big">
            🎲 Lance ton d{sr.sides}
            {sr.count > 1 ? ` (${i + 1}/${sr.count})` : ''}
          </p>
          <NumberGrid min={1} max={sr.sides} value={v} onPick={(x) => setRolls(rolls.map((y, j) => (j === i ? x : y)))} cols={sr.sides > 8 ? 6 : 4} />
        </div>
      ))}
      <button
        className="ph-validate"
        disabled={!done}
        onClick={() => {
          send({ type: 'ability/class', actionId: a.id, rolls: rolls as number[] });
          close();
        }}
      >
        {done ? `Valider : ${total} ${sr.kind === 'temp' ? 'PV temporaires' : 'PV'}${sr.bonus ? ` (dont +${sr.bonus})` : ''}` : 'Choisis tes résultats'}
      </button>
      <button className="ph-cancel" onClick={close}>
        Annuler
      </button>
    </div>
  );
}

function SecondWind({ level, c, send, close }: { level: number; c: Character; send: (m: ClientMessage) => void; close: () => void }) {
  const [d10, setD10] = useState<number | null>(null);
  const cur = c.hpCurrent ?? c.hpMax;
  return (
    <div className="ph-cast" style={{ ['--spell' as string]: '#5be37d' }}>
      <header className="ph-cast-head">
        <h2>💪 Second souffle</h2>
        <span>Action Bonus · 1d10 + niveau de Guerrier ({level})</span>
      </header>
      <p className="ph-cast-big">🎲 Lance ton d10</p>
      <p className="ph-cast-hint">
        Touche le chiffre du dé : ton niveau de Guerrier ({level}) est ajouté tout seul. PV actuels : {cur} / {c.hpMax}.
      </p>
      <NumberGrid min={1} max={10} value={d10} onPick={setD10} cols={5} />
      <button
        className="ph-validate"
        disabled={d10 == null}
        onClick={() => {
          if (d10 == null) return;
          send({ type: 'ability/second-wind', d10 });
          close();
        }}
      >
        {d10 == null ? 'Choisis ton résultat' : `Valider : ${d10} + ${level} = ${d10 + level} PV`}
      </button>
      <button className="ph-cancel" onClick={close}>
        Annuler
      </button>
    </div>
  );
}

/**
 * Rage en cours (MdJ 2024 p. 51) : ce qu'elle donne, et le bouton pour y mettre fin. Les résistances sont rappelées au
 * MJ sur le pion (effet 😡) : c'est lui qui applique les dégâts.
 */
/**
 * Dé d'Inspiration bardique reçu (MdJ 2024 p. 59) : pendant 1 heure, quand le personnage rate un Test d20, il lance le
 * dé et l'ajoute ; le dé est dépensé dès qu'il est lancé. Le joueur touche le chiffre de son dé physique.
 */
function BardicBanner({ c, send }: { c: Character; send: (m: ClientMessage) => void }) {
  const [open, setOpen] = useState(false);
  const [roll, setRoll] = useState<number | null>(null);
  const b = c.bardicDie!;
  const sides = Number(b.die.slice(1)) || 6;
  return (
    <div className="ph-bardic">
      <b>🎵 Inspiration bardique : {b.die}</b> <small>de {b.from}, pendant 1 heure</small>
      <p className="ph-cast-hint">Si tu rates un Test d20 (attaque, sauvegarde, test de caractéristique), lance ce dé et ajoute-le.</p>
      <button className="ph-cast-btn ph-bardic-btn" onClick={() => setOpen(true)}>
        Lancer mon {b.die}
      </button>
      {open && (
        <div className="ph-cast" style={{ ['--spell' as string]: '#ff8fd8' }}>
          <header className="ph-cast-head">
            <h2>🎵 Inspiration bardique</h2>
            <span>
              {b.die} de {b.from} · le dé est dépensé dès qu'il est lancé
            </span>
          </header>
          <p className="ph-cast-big">🎲 Lance ton {b.die}</p>
          <NumberGrid min={1} max={sides} value={roll} onPick={setRoll} cols={sides > 8 ? 6 : 4} />
          <button
            className="ph-validate"
            disabled={roll == null}
            onClick={() => {
              if (roll == null) return;
              send({ type: 'ability/bardic-use', roll });
              setOpen(false);
              setRoll(null);
            }}
          >
            {roll == null ? 'Choisis ton résultat' : `Valider : +${roll} à mon Test d20`}
          </button>
          <button className="ph-cancel" onClick={() => setOpen(false)}>
            Annuler
          </button>
        </div>
      )}
    </div>
  );
}

const SIZE_SHORT = { tiny: 'TP', small: 'P', medium: 'M', large: 'G', huge: 'TG', gargantuan: 'Gig' } as const;
const speedText = (s: { walk?: number; fly?: number; swim?: number; climb?: number; burrow?: number }) =>
  [
    meters(s.walk ?? 0),
    s.climb ? `escalade ${meters(s.climb)}` : '',
    s.swim ? `nage ${meters(s.swim)}` : '',
    s.fly ? `vol ${meters(s.fly)}` : '',
    s.burrow ? `fouissement ${meters(s.burrow)}` : '',
  ]
    .filter(Boolean)
    .join(', ');

/** Points de Sorcellerie (MdJ 2024 p. 92-94) : Métamagie, conversion d'emplacements, création d'emplacements. */
function SorceryScreen({ c, left, max, send, close }: { c: Character; left: number; max: number; send: (m: ClientMessage) => void; close: () => void }) {
  const so = c.derived.sorcery!;
  const go = (m: ClientMessage) => {
    send(m);
    close();
  };
  const ord = (n: number) => (n === 1 ? '1er' : `${n}e`);
  const innateLeft = c.resources.find((r) => r.key === so.innateKey);
  return (
    <div className="ph-cast" style={{ ['--spell' as string]: '#b06cff' }}>
      <header className="ph-cast-head">
        <h2>🔮 Sorcellerie</h2>
        <span>
          {left}/{max} points de Sorcellerie
        </span>
      </header>
      {so.metamagic.length > 0 && (
        <>
          <p className="ph-cast-hint">Métamagie, en lançant un sort{c.innateSorcery && so.level >= 7 ? ' (deux options par sort pendant ta Sorcellerie innée)' : " (une seule option par sort, sauf si elle dit le contraire)"} :</p>
          <div className="ph-touch">
            {so.metamagic.map((m) => (
              <button key={m.name} className="ph-choice" disabled={m.cost > left} onClick={() => go({ type: 'ability/sorcery', op: 'metamagic', name: m.name })}>
                <b>
                  {m.name} <small>· {m.cost} point{m.cost > 1 ? 's' : ''}</small>
                </b>
                <small>{m.text}</small>
              </button>
            ))}
          </div>
        </>
      )}
      {so.metamagic.length === 0 && so.level >= 2 && <p className="ph-cast-hint">Aucune option de Métamagie choisie : le MJ les coche sur ta fiche.</p>}
      {!c.innateSorcery && so.level >= 7 && innateLeft && innateLeft.used >= innateLeft.max && (
        <button className="ph-choice" disabled={left < 2} onClick={() => go({ type: 'ability/sorcery', op: 'innate' })}>
          <b>✨ Sorcellerie incarnée · 2 points</b>
          <small>Activer la Sorcellerie innée sans utilisation restante (action Bonus)</small>
        </button>
      )}
      <p className="ph-cast-hint">Créer un emplacement de sort (action Bonus ; il disparaît au Repos long) :</p>
      <div className="ph-touch">
        {Object.entries(SLOT_CREATION)
          .filter(([, x]) => so.level >= x.minLevel)
          .map(([lvl, x]) => (
            <button key={lvl} className="ph-choice" disabled={x.cost > left} onClick={() => go({ type: 'ability/sorcery', op: 'create', level: Number(lvl) })}>
              <b>
                Emplacement du {ord(Number(lvl))} niveau <small>· {x.cost} points</small>
              </b>
            </button>
          ))}
      </div>
      <p className="ph-cast-hint">Convertir un emplacement en points (sans action, jusqu'à ton maximum) :</p>
      <div className="ph-touch">
        {c.spellSlots
          .filter((s) => s.max + (s.created ?? 0) - s.used > 0)
          .map((s) => (
            <button
              key={`${s.level}-${s.kind}`}
              className="ph-choice"
              disabled={left >= max}
              onClick={() => go({ type: 'ability/sorcery', op: 'convert', level: s.level, kind: s.kind })}
            >
              <b>
                Emplacement du {ord(s.level)} niveau{s.kind === 'pacte' ? ' (pacte)' : ''} → +{Math.min(s.level, max - left)} point(s)
              </b>
              <small>il t'en reste {s.max + (s.created ?? 0) - s.used}</small>
            </button>
          ))}
      </div>
      <button className="ph-cancel" onClick={close}>
        Annuler
      </button>
    </div>
  );
}

/** Forme sauvage (MdJ 2024 p. 80-81) : choix des formes connues, puis transformation (action Bonus). */
function WildShapeScreen({ c, left, max, send, close }: { c: Character; left: number; max: number; send: (m: ClientMessage) => void; close: () => void }) {
  const w = c.derived.wildShape!;
  const [editing, setEditing] = useState(c.wildForms.length === 0);
  const [picked, setPicked] = useState<string[]>(c.wildForms);
  const allowed = BEASTS.filter((b) => beastAllowed(b, w));
  const known = allowed.filter((b) => c.wildForms.includes(b.name));
  return (
    <div className="ph-cast" style={{ ['--spell' as string]: '#7cb342' }}>
      <header className="ph-cast-head">
        <h2>🐾 Forme sauvage</h2>
        <span>
          Action Bonus · {left}/{max} utilisation(s) · {w.tempHp} PV temporaires · {w.hours} h au plus
        </span>
      </header>
      {editing ? (
        <>
          <p className="ph-cast-hint">
            Choisis tes {w.known} formes connues (Bêtes de FP {w.crMax === 0.25 ? '1/4' : w.crMax === 0.5 ? '1/2' : w.crMax} au plus
            {w.fly ? '' : ', sans Vitesse de vol'}). Tu pourras en remplacer une à chaque Repos long.
          </p>
          <div className="ph-touch">
            {allowed.map((b) => {
              const on = picked.includes(b.name);
              return (
                <button
                  key={b.name}
                  className={on ? 'ph-choice on' : 'ph-choice'}
                  disabled={!on && picked.length >= w.known}
                  onClick={() => setPicked(on ? picked.filter((x) => x !== b.name) : [...picked, b.name])}
                >
                  <b>
                    {b.name} <small>FP {b.cr}</small>
                  </b>
                  <small>
                    {SIZE_SHORT[b.size]} · CA {b.ac} · {speedText(b.speed)}
                  </small>
                </button>
              );
            })}
          </div>
          <button
            className="ph-validate"
            disabled={picked.length === 0}
            onClick={() => {
              send({ type: 'ability/wild-forms', forms: picked });
              setEditing(false);
            }}
          >
            Garder ces {picked.length} forme(s)
          </button>
        </>
      ) : (
        <>
          <p className="ph-cast-hint">En quoi te transformes-tu ?{c.wildShape ? ` (tu es en ${c.wildShape.form} : la nouvelle forme la remplace)` : ''}</p>
          <div className="ph-touch">
            {known.map((b) => (
              <button
                key={b.name}
                className="ph-choice"
                disabled={left === 0}
                onClick={() => {
                  send({ type: 'ability/wild-shape', form: b.name });
                  close();
                }}
              >
                <b>
                  {b.name} <small>FP {b.cr}</small>
                </b>
                <small>
                  {SIZE_SHORT[b.size]} · CA {w.moon ? Math.max(b.ac, 13 + c.derived.mods.wis) : b.ac} · {speedText(b.speed)} · For {b.abilities.str} Dex {b.abilities.dex} Con {b.abilities.con}
                </small>
              </button>
            ))}
          </div>
          <button className="ph-cancel" onClick={() => setEditing(true)}>
            Changer mes formes connues
          </button>
        </>
      )}
      <button className="ph-cancel" onClick={close}>
        Annuler
      </button>
    </div>
  );
}

/** Sous Forme sauvage : ce que la Bête change (MdJ 2024 p. 80-81). */
function WildBanner({ c, send }: { c: Character; send: (m: ClientMessage) => void }) {
  const b = beastByName(c.wildShape!.form);
  const w = c.derived.wildShape;
  if (!b || !w) return null;
  const m = (v: number) => `${v >= 10 ? '+' : ''}${Math.floor((v - 10) / 2)}`;
  return (
    <div className="ph-rage ph-wild">
      <b>
        🐾 Forme sauvage : {b.name} <small>({SIZE_SHORT[b.size]}, {b.source})</small>
      </b>
      <ul>
        <li>
          For {b.abilities.str} ({m(b.abilities.str)}) · Dex {b.abilities.dex} ({m(b.abilities.dex)}) · Con {b.abilities.con} ({m(b.abilities.con)})
        </li>
        <li>Vitesse {speedText(b.speed)}{b.senses ? ` · ${b.senses}` : ''}</li>
        {b.traits.map((t) => (
          <li key={t.name}>
            <b>{t.name}.</b> {t.desc}
          </li>
        ))}
        {[...b.bonusActions, ...b.reactions].map((t) => (
          <li key={t.name}>
            <b>{t.name}.</b> {t.desc}
          </li>
        ))}
        <li>Tu gardes tes PV, ton Int, ta Sag, ton Cha, tes maîtrises (la meilleure valeur s'applique) et tes dons.</li>
        <li>
          {w.level >= 18 ? 'Sorts permis (Incantation animale), sauf composante matérielle coûteuse ou détruite.' : w.moon ? 'Pas de sorts, sauf ceux du Cercle de la Lune.' : 'Pas de sorts.'} Ta Concentration continue.
        </li>
      </ul>
      <button className="ph-cancel" onClick={() => send({ type: 'ability/wild-shape', form: null })}>
        Reprendre ma forme (action Bonus)
      </button>
    </div>
  );
}

function RageBanner({ c, send }: { c: Character; send: (m: ClientMessage) => void }) {
  const r = c.resources.find((x) => x.rageDamage != null);
  const level = c.classes.find((k) => k.name === 'Barbare')?.level ?? 0;
  return (
    <div className="ph-rage">
      <b>😡 En Rage</b>
      <ul>
        <li>Résistance aux dégâts contondants, perforants et tranchants</li>
        {r?.rageDamage ? <li>+{r.rageDamage} aux dégâts des attaques basées sur la Force (arme ou mains nues)</li> : null}
        <li>Avantage aux tests et jets de sauvegarde de Force</li>
        <li>Ni sorts ni Concentration</li>
        <li>
          {level >= 15
            ? 'Dure 10 minutes (Rage persistante) ; se termine si tu tombes Inconscient'
            : "À chaque tour, prolonge-la : jet d'attaque contre un ennemi, jet de sauvegarde imposé à un ennemi, ou action Bonus. Sinon elle finit à la fin de ton tour (10 minutes au plus)."}
        </li>
      </ul>
      <button className="ph-cancel" onClick={() => send({ type: 'ability/rage', on: false })}>
        Mettre fin à la Rage
      </button>
    </div>
  );
}

function SpellsTab({ c, send, code }: { c: Character; send: (m: ClientMessage) => void; code: string }) {
  const [openSpell, setOpenSpell] = useState<string | null>(null);
  const opened = c.spells.find((s) => s.spellId === openSpell);
  const d = c.derived;
  const levels = [...new Set(c.spells.map((s) => s.level))].sort((a, b) => a - b);
  if (!d.spellAbility && c.spells.length === 0) return <p className="ph-note">Pas de sorts.</p>;
  return (
    <>
      {c.rageActive && <p className="ph-note">😡 Tu es en Rage : pas de sorts ni de Concentration (MdJ 2024 p. 51).</p>}
      {c.wildShape && (d.wildShape?.level ?? 0) < 18 && (
        <p className="ph-note">🐾 Sous Forme sauvage : pas de sorts{d.wildShape?.moon ? ', sauf ceux du Cercle de la Lune' : ''} (MdJ 2024 p. 80).</p>
      )}
      {d.armor.untrained && <p className="ph-note ph-warn">🛡️ « {d.armor.untrained} » sans formation : pas de sorts (MdJ 2024 p. 219).</p>}
      <div className="ph-boxes">
        <Box label="Caractéristique" value={abilityShort(d.spellAbility) || '—'} />
        <Box label="DD des sorts" value={d.spellSaveDc ?? '—'} />
        <Box label="Attaque de sort" value={d.spellAttack == null ? '—' : signed(d.spellAttack)} />
      </div>
      {levels.map((lvl) => {
        const slots = c.spellSlots.filter((s) => s.level === lvl);
        return (
          <section key={lvl}>
            <H>
              {spellLevelLabel(lvl)}
              {slots.map((s) => (
                <span key={s.kind} className="ph-slots" title={s.kind === 'pacte' ? 'Emplacements de pacte' : 'Emplacements'}>
                  {Array.from({ length: s.max + (s.created ?? 0) }, (_, i) => (i < s.max + (s.created ?? 0) - s.used ? '◆' : '◇')).join('')}
                  {s.kind === 'pacte' && ' pacte'}
                </span>
              ))}
            </H>
            <ul className="ph-list">
              {c.spells
                .filter((s) => s.level === lvl)
                .map((s) => (
                  <li key={s.spellId || s.name} className="ph-spell">
                    <button className="ph-spell-name" onClick={() => setOpenSpell(s.spellId)} title="Voir le sort">
                      ✨ <span>{s.name}</span>
                      {s.prepared && <span className="ph-pill">préparé</span>}
                    </button>
                    {s.castable && (
                      <button className="ph-cast-btn" onClick={() => send({ type: 'cast/start', spellId: s.spellId })}>
                        Lancer
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          </section>
        );
      })}
      {/* Emplacements d'un niveau où le personnage n'a pas encore de sort */}
      {c.spellSlots
        .filter((s) => !levels.includes(s.level))
        .map((s) => (
          <p key={`${s.level}-${s.kind}`} className="ph-note">
            {spellLevelLabel(s.level)} : {s.max + (s.created ?? 0) - s.used}/{s.max + (s.created ?? 0)} emplacement(s){s.kind === 'pacte' && ' de pacte'}
          </p>
        ))}
      {opened && (
        <PhoneSpellCard
          code={code}
          spellId={opened.spellId}
          onClose={() => setOpenSpell(null)}
          onCast={
            opened.castable
              ? () => {
                  setOpenSpell(null);
                  send({ type: 'cast/start', spellId: opened.spellId });
                }
              : undefined
          }
        />
      )}
    </>
  );
}

function SkillsTab({ c }: { c: Character }) {
  const d = c.derived;
  return (
    <>
      <ul className="ph-list ph-skills">
        {(Object.keys(SKILLS) as SkillKey[]).map((k) => {
          const base = Math.max(c.skillProfs[k] ?? 0, d.grantedSkills[k] ? 1 : 0);
          const p = base >= 1 && d.grantedExpertise?.[k] ? 2 : base;
          return (
            <li key={k} className={p ? 'on' : ''}>
              <span className={p ? 'ph-prof on' : 'ph-prof'}>{p === 2 ? '◆' : '●'}</span>
              <b>{signed(d.skills[k])}</b>
              <span>
                {SKILLS[k].label} <small>({abilityShort(SKILLS[k].ability)})</small>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="ph-note">Perception passive : {d.passivePerception}</p>
      <H>Maîtrises et langues</H>
      <dl className="ph-dl">
        {c.profWeapons && <><dt>Armes</dt><dd>{c.profWeapons}</dd></>}
        {c.profArmor && <><dt>Armures</dt><dd>{c.profArmor}</dd></>}
        {(c.profTools || d.grantedTools.length > 0) && (
          <>
            <dt>Outils</dt>
            <dd>{[c.profTools, ...d.grantedTools.map((t) => t.name)].filter(Boolean).join(', ')}</dd>
          </>
        )}
        {c.languages && <><dt>Langues</dt><dd>{c.languages}</dd></>}
      </dl>
    </>
  );
}

/** Armure portée et ce qu'elle impose (MdJ 2024 p. 219). */
function ArmorNotes({ c }: { c: Character }) {
  const a = c.derived.armor;
  const worn = [a.worn, a.shield].filter(Boolean).join(' + ');
  return (
    <>
      {worn && (
        <p className="ph-note">
          🛡️ {worn}
          {c.acAuto ? ` : CA ${a.ac}` : ''}
        </p>
      )}
      {a.untrained && (
        <p className="ph-note ph-warn">⚠️ Sans formation à cette armure : Désavantage aux Tests d20 de Force et de Dextérité, pas de sorts.</p>
      )}
      {a.stealthDisadvantage && <p className="ph-note">Discrétion : Désavantage ({a.stealthDisadvantage}).</p>}
      {a.strPenalty && <p className="ph-note ph-warn">⚠️ {a.strPenalty.replace(/ (MdJ.*)$/, '')}.</p>}
      {a.warnings
        .filter((w) => !w.includes('sans formation (')) // déjà dit plus haut
        .map((w) => (
          <p key={w} className="ph-note ph-warn">⚠️ {w}</p>
        ))}
    </>
  );
}

function BagTab({ c, send }: { c: Character; send: (m: ClientMessage) => void }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const opened = c.items.find((x) => x.id === openId) ?? null;
  return (
    <>
      {opened && <PhoneItemCard it={opened} send={send} onClose={() => setOpenId(null)} />}
      <div className="ph-coins">
        {(Object.keys(COIN_LABELS) as (keyof typeof COIN_LABELS)[]).map((k) => (
          <div key={k} className={`ph-coin ${k}`}>
            <b>{c.coins[k]}</b>
            <span>{COIN_LABELS[k]}</span>
          </div>
        ))}
      </div>
      <H>Équipement</H>
      <ul className="ph-list">
        {c.items.map((it, i) => (
          <li key={i} className="ph-item" onClick={() => setOpenId(it.id)}>
            {it.quantity !== 1 && <b>{it.quantity}× </b>}
            <span className="ph-item-name">{it.name}</span> <ItemBadges it={it} />
            {armorOfItem(it.name) ? (
              <button
                className={`ph-equip${it.equipped ? ' on' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  send({ type: 'item/equip', itemId: it.id, equipped: !it.equipped });
                }}
                title={it.equipped ? 'Retirer' : 'Équiper (une seule armure et un seul bouclier à la fois)'}
              >
                {it.equipped ? '🛡️ équipé' : 'Équiper'}
              </button>
            ) : (
              it.equipped && <span className="ph-pill">équipé</span>
            )}
          </li>
        ))}
      </ul>
      {c.treasure && (
        <>
          <H>Trésor</H>
          <p className="ph-text">{c.treasure}</p>
        </>
      )}
    </>
  );
}

function PersoTab({ c }: { c: Character }) {
  const [open, setOpen] = useState<string | null>(null);
  const text = (label: string, v: string) =>
    v ? (
      <>
        <dt>{label}</dt>
        <dd className="ph-text">{v}</dd>
      </>
    ) : null;
  return (
    <>
      <H>Capacités et traits</H>
      <ul className="ph-list">
        {c.features.map((f) => (
          <li key={f.featureId} className="ph-feature" onClick={() => setOpen(open === f.featureId ? null : f.featureId)}>
            <div>
              <b>{f.name}</b>{' '}
              <small>
                {FEATURE_SOURCE_LABELS[f.sourceType]}
                {f.sourceName && ` · ${f.sourceName}`}
              </small>
            </div>
            {open === f.featureId && <p className="ph-text">{f.description || 'Description à venir.'}</p>}
          </li>
        ))}
      </ul>
      <H>Identité</H>
      <dl className="ph-dl">
        {text('Historique', c.backgroundName)}
        {text('Alignement', c.alignment)}
        {text('Points d\'expérience', c.xp ? String(c.xp) : '')}
        {text('Âge', c.age)}
        {text('Taille', c.height)}
        {text('Poids', c.weight)}
        {text('Yeux', c.eyes)}
        {text('Peau', c.skin)}
        {text('Cheveux', c.hair)}
      </dl>
      <H>Personnalité</H>
      <dl className="ph-dl">
        {text('Traits', c.personality)}
        {text('Idéaux', c.ideals)}
        {text('Liens', c.bonds)}
        {text('Défauts', c.flaws)}
        {text('Apparence', c.appearance)}
        {text('Histoire', c.backstory)}
        {text('Alliés et organisations', c.allies)}
        {text('Capacités supplémentaires', c.extraFeatures)}
      </dl>
    </>
  );
}
