import { useEffect, useState, type ReactNode } from 'react';
import { signed } from '../character/common';
import { isDead, type Action, type Combat, type Combatant, type Scene, type Token, type TurnReminder } from '../shared/types';
import { Panel } from './panels';

type Dispatch = (a: Action) => void;
const newId = () => crypto.randomUUID?.() ?? Math.random().toString(36).slice(2);

/**
 * Panneau ⚔️ Combat (écran MJ) : choisir les combattants, jets d'initiative, ordre des tours, rounds.
 * Règles : MdJ 2024 p. 23 (Initiative, Surprise, ordre, égalités) et p. 368 (valeur d'Initiative fixe).
 * La logique est côté serveur (`electron/combat.ts`) : ici, on n'envoie que des actions.
 */
export function CombatPanel({
  scene,
  dispatch,
  selectedId,
  onSelect,
}: {
  scene: Scene;
  dispatch: Dispatch;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const combat = scene.combat;
  const title = !combat ? '⚔️ Combat' : combat.phase === 'initiative' ? '⚔️ Combat · initiative' : `⚔️ Combat · round ${combat.round}`;
  return (
    <Panel title={title}>
      {!combat ? (
        <CombatSetup scene={scene} dispatch={dispatch} />
      ) : (
        <CombatTracker scene={scene} combat={combat} dispatch={dispatch} selectedId={selectedId} onSelect={onSelect} />
      )}
    </Panel>
  );
}

/** Choisir des pions (début du combat, ou renforts en cours de combat). */
function TokenPicker({
  tokens,
  initial,
  onConfirm,
  confirmLabel,
  children,
}: {
  tokens: Token[];
  initial: (t: Token) => boolean;
  onConfirm: (ids: string[]) => void;
  confirmLabel: string;
  children?: ReactNode;
}) {
  const [picked, setPicked] = useState<Set<string>>(() => new Set(tokens.filter(initial).map((t) => t.id)));
  const toggle = (id: string) =>
    setPicked((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  if (tokens.length === 0) return <p className="muted small">Aucun pion à ajouter sur cette carte.</p>;
  return (
    <div className="combat-picker">
      <div className="row small">
        <button className="link" onClick={() => setPicked(new Set(tokens.map((t) => t.id)))}>
          Tous
        </button>
        <button className="link" onClick={() => setPicked(new Set())}>
          Aucun
        </button>
      </div>
      <ul className="token-list">
        {tokens.map((t) => (
          <li key={t.id} onClick={() => toggle(t.id)}>
            <input type="checkbox" checked={picked.has(t.id)} readOnly />
            <span className="dot" style={{ background: t.color }} />
            <span className="token-name">{t.name}</span>
            {t.hidden && <span className="muted small">caché</span>}
            {isDead(t) && <span className="small">💀</span>}
          </li>
        ))}
      </ul>
      {children}
      <button className="primary" disabled={picked.size === 0} onClick={() => onConfirm(tokens.filter((t) => picked.has(t.id)).map((t) => t.id))}>
        {confirmLabel} ({picked.size})
      </button>
    </div>
  );
}

function CombatSetup({ scene, dispatch }: { scene: Scene; dispatch: Dispatch }) {
  const [open, setOpen] = useState(false);
  const [grouped, setGrouped] = useState(true);
  if (scene.tokens.length === 0) return <p className="muted small">Pose des pions sur la carte pour lancer un combat.</p>;
  if (!open) {
    return (
      <>
        <button className="primary" onClick={() => setOpen(true)}>
          ⚔️ Lancer un combat
        </button>
        <p className="muted small">Choisis les pions qui combattent, puis l'initiative est saisie ou lancée.</p>
      </>
    );
  }
  return (
    <TokenPicker
      tokens={scene.tokens}
      initial={(t) => !isDead(t)}
      confirmLabel="Jets d'initiative"
      onConfirm={(tokenIds) => dispatch({ type: 'combat/start', tokenIds, grouped })}
    >
      <label className="check small">
        <input type="checkbox" checked={grouped} onChange={(e) => setGrouped(e.target.checked)} />
        Un seul jet par groupe de créatures identiques (MdJ p. 23)
      </label>
      <button onClick={() => setOpen(false)}>Annuler</button>
    </TokenPicker>
  );
}

function CombatTracker({
  scene,
  combat,
  dispatch,
  selectedId,
  onSelect,
}: {
  scene: Scene;
  combat: Combat;
  dispatch: Dispatch;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const [mode, setMode] = useState<'roll' | 'fixed'>('roll');
  const [adding, setAdding] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const tokens = new Map(scene.tokens.map((t) => [t.id, t]));
  const list = combat.combatants;
  const missing = list.filter((c) => c.initiative == null);
  const roll = (ids: string[]) => ids.length > 0 && dispatch({ type: 'combat/roll', tokenIds: ids, mode });
  const isPc = (c: Combatant) => !!tokens.get(c.tokenId)?.characterId;
  const end = () => {
    if (confirm('Terminer le combat ? L\'ordre des tours, la Concentration et les rappels seront effacés.')) dispatch({ type: 'combat/end' });
  };
  const notInCombat = scene.tokens.filter((t) => !list.some((c) => c.tokenId === t.id));

  return (
    <div className="combat">
      {combat.phase === 'initiative' ? (
        <>
          <div className="row">
            <select value={mode} onChange={(e) => setMode(e.target.value as 'roll' | 'fixed')} title="MdJ 2024 p. 23 et p. 368">
              <option value="roll">🎲 Jet : d20 + Dex</option>
              <option value="fixed">Valeur fixe : 10 + Dex (p. 368)</option>
            </select>
          </div>
          <div className="row">
            <button onClick={() => roll(missing.filter((c) => !isPc(c)).map((c) => c.tokenId))} disabled={!missing.some((c) => !isPc(c))}>
              🎲 Monstres et PNJ
            </button>
            <button onClick={() => roll(missing.map((c) => c.tokenId))} disabled={missing.length === 0}>
              🎲 Tous les manquants
            </button>
          </div>
          <label className="check small">
            <input type="checkbox" checked={combat.grouped} onChange={(e) => dispatch({ type: 'combat/grouped', grouped: e.target.checked })} />
            Un seul jet par groupe de créatures identiques
          </label>
          <p className="muted small">
            Surpris = Désavantage au jet (deux d20, le plus faible ; −5 en valeur fixe). Les joueurs peuvent lancer depuis
            leur téléphone 📱.
          </p>
        </>
      ) : (
        <div className="combat-controls">
          <button onClick={() => dispatch({ type: 'combat/prev' })} title="Revenir au tour précédent (correction)">
            ◀
          </button>
          <span className="combat-round">
            Round <b>{combat.round}</b>
          </span>
          <button className="primary combat-next" onClick={() => dispatch({ type: 'combat/next' })}>
            Tour suivant ▶
          </button>
        </div>
      )}

      <ol className="combat-list">
        {list.map((c, i) => {
          const t = tokens.get(c.tokenId);
          if (!t) return null;
          const tieUp = c.initiative != null && list[i - 1]?.initiative === c.initiative;
          const tieDown = c.initiative != null && list[i + 1]?.initiative === c.initiative;
          const current = combat.phase === 'combat' && combat.currentId === c.tokenId;
          const cls = [current && 'current', selectedId === c.tokenId && 'selected', isDead(t) && 'dead'].filter(Boolean).join(' ');
          return (
            <li key={c.tokenId} className={cls}>
              <div className="combat-row">
                <InitiativeInput
                  value={c.initiative}
                  onCommit={(v) => dispatch({ type: 'combat/update', tokenId: c.tokenId, patch: { initiative: v } })}
                />
                <button
                  className="combat-name"
                  onClick={() => {
                    onSelect(c.tokenId);
                    setOpenId(openId === c.tokenId ? null : c.tokenId);
                  }}
                  title="Sélectionner le pion · détails"
                >
                  <span className="dot" style={{ background: t.color }} />
                  <span className="token-name">{t.name}</span>
                  {t.hidden && <span className="muted small"> (caché)</span>}
                </button>
                {c.concentration && <span title={`Concentration : ${c.concentration}`}>🧠</span>}
                {(c.reminders?.length ?? 0) > 0 && <span title={c.reminders!.map((r) => `${r.when === 'debut' ? 'Début' : 'Fin'} : ${r.text}`).join('\n')}>⏰</span>}
                {(tieUp || tieDown) && (
                  <span className="combat-tie" title="Égalité (MdJ p. 23) : le MJ ordonne les monstres, les joueurs les PJ ; entre un monstre et un PJ, le MJ tranche.">
                    <button disabled={!tieUp} onClick={() => dispatch({ type: 'combat/move', tokenId: c.tokenId, dir: -1 })}>↑</button>
                    <button disabled={!tieDown} onClick={() => dispatch({ type: 'combat/move', tokenId: c.tokenId, dir: 1 })}>↓</button>
                  </span>
                )}
                {c.initiative == null && (
                  <>
                    {isPc(c) && <span className="muted small" title="Le joueur peut lancer depuis son téléphone">📱</span>}
                    <button onClick={() => roll([c.tokenId])} title={`Lancer : d20 ${signed(c.bonus)}${c.surprised ? ', Désavantage' : ''}`}>
                      🎲
                    </button>
                  </>
                )}
              </div>
              {combat.phase === 'initiative' && (
                <div className="combat-sub small muted">
                  <span>Init. {signed(c.bonus)}</span>
                  <label className="check">
                    <input
                      type="checkbox"
                      checked={c.surprised}
                      onChange={(e) => dispatch({ type: 'combat/update', tokenId: c.tokenId, patch: { surprised: e.target.checked } })}
                    />
                    Surpris
                  </label>
                  {c.dice && c.dice.length > 0 && <span title="d20 lancés">🎲 {c.dice.join(' / ')}</span>}
                </div>
              )}
              {openId === c.tokenId && <CombatantDetails c={c} dispatch={dispatch} />}
            </li>
          );
        })}
      </ol>

      {combat.phase === 'initiative' && (
        <button
          className="primary"
          disabled={missing.length > 0}
          onClick={() => dispatch({ type: 'combat/begin' })}
          title={missing.length > 0 ? 'Il manque des jets d\'initiative' : ''}
        >
          {missing.length > 0 ? `En attente de ${missing.length} jet(s)` : '▶ Commencer le combat (round 1)'}
        </button>
      )}

      {adding ? (
        <TokenPicker
          tokens={notInCombat}
          initial={() => false}
          confirmLabel="Ajouter au combat"
          onConfirm={(tokenIds) => {
            dispatch({ type: 'combat/add', tokenIds });
            setAdding(false);
          }}
        >
          <button onClick={() => setAdding(false)}>Annuler</button>
        </TokenPicker>
      ) : (
        <div className="row">
          {notInCombat.length > 0 && <button onClick={() => setAdding(true)}>＋ Ajouter des pions</button>}
          <button className="danger" onClick={end}>
            Fin du combat
          </button>
        </div>
      )}
    </div>
  );
}

/** Initiative saisie à la main : envoyée en quittant le champ (ou Entrée), pour ne pas re-trier à chaque chiffre. */
function InitiativeInput({ value, onCommit }: { value: number | null; onCommit: (v: number | null) => void }) {
  const [draft, setDraft] = useState(value == null ? '' : String(value));
  useEffect(() => setDraft(value == null ? '' : String(value)), [value]);
  const commit = () => {
    const v = draft.trim() === '' ? null : Math.round(Number(draft));
    if (v !== null && !Number.isFinite(v)) return setDraft(value == null ? '' : String(value));
    if (v !== value) onCommit(v);
  };
  return (
    <input
      className="num combat-init"
      inputMode="numeric"
      value={draft}
      placeholder="—"
      title="Initiative"
      onChange={(e) => setDraft(e.target.value.replace(/[^0-9-]/g, ''))}
      onBlur={commit}
      onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
    />
  );
}

/** Détails d'un combattant : Surpris, Concentration, rappels de début / fin de tour, retirer. */
function CombatantDetails({ c, dispatch }: { c: Combatant; dispatch: Dispatch }) {
  const update = (patch: Extract<Action, { type: 'combat/update' }>['patch']) =>
    dispatch({ type: 'combat/update', tokenId: c.tokenId, patch });
  const [conc, setConc] = useState(c.concentration ?? '');
  useEffect(() => setConc(c.concentration ?? ''), [c.concentration]);
  const [text, setText] = useState('');
  const [when, setWhen] = useState<TurnReminder['when']>('fin');
  const reminders = c.reminders ?? [];
  const addReminder = () => {
    if (!text.trim()) return;
    update({ reminders: [...reminders, { id: newId(), when, text: text.trim() }] });
    setText('');
  };
  return (
    <div className="combat-details">
      <div className="small">🧠 Concentration</div>
      <label className="row" title="MdJ 2024 p. 364 : un dégât subi impose un jet de sauvegarde de Constitution">
        <input
          className="grow"
          value={conc}
          placeholder="Sort (ex. Bénédiction)"
          onChange={(e) => setConc(e.target.value)}
          onBlur={() => conc.trim() !== (c.concentration ?? '') && update({ concentration: conc.trim() })}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
        {c.concentration && (
          <button onClick={() => update({ concentration: '' })} title="Fin de la Concentration">
            ✕
          </button>
        )}
      </label>
      {c.concentration && (
        <p className="muted small">
          À chaque dégât subi, un rappel s'affiche avec le DD du jet de sauvegarde de Constitution (10 ou la moitié des
          dégâts, max 30).
        </p>
      )}
      <div className="small">⏰ Rappels</div>
      {reminders.length > 0 && (
        <ul className="combat-reminders">
          {reminders.map((r) => (
            <li key={r.id}>
              <b>{r.when === 'debut' ? 'Début' : 'Fin'} du tour :</b> {r.text}
              <button onClick={() => update({ reminders: reminders.filter((x) => x.id !== r.id) })} title="Supprimer le rappel">
                ✕
              </button>
            </li>
          ))}
        </ul>
      )}
      <input
        value={text}
        placeholder="ex. Boule de feu à retardement +1d6"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && addReminder()}
      />
      <div className="row">
        <select className="grow" value={when} onChange={(e) => setWhen(e.target.value as TurnReminder['when'])}>
          <option value="debut">au début de son tour</option>
          <option value="fin">à la fin de son tour</option>
        </select>
        <button onClick={addReminder} disabled={!text.trim()}>
          ＋ Rappel
        </button>
      </div>
      <button className="danger" onClick={() => dispatch({ type: 'combat/remove', tokenId: c.tokenId })}>
        Retirer du combat
      </button>
    </div>
  );
}
