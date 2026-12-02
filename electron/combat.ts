/**
 * Combat : initiative, ordre des tours, rounds.
 *
 * Règles (Manuel des joueurs 2024) :
 * - MdJ 2024 p. 23 : au début du combat, chaque participant fait un test de Dextérité = son rang d'Initiative.
 *   Le MJ joue l'Initiative des monstres ; pour un groupe de créatures identiques, il peut faire un seul jet,
 *   chaque membre du groupe ayant le même rang.
 * - MdJ 2024 p. 23 / p. 375 : un combattant surpris a le Désavantage à son jet d'Initiative.
 *   MdJ 2024 p. 365 : Désavantage = lancer deux d20 et garder le plus faible.
 * - MdJ 2024 p. 23 : ordre décroissant d'Initiative, inchangé d'un round à l'autre. Le round prend fin quand
 *   tous les participants ont joué leur tour.
 * - MdJ 2024 p. 23 : égalité → le MJ ordonne les monstres, les joueurs ordonnent les PJ, le MJ tranche entre un
 *   monstre et un PJ. L'appli ne départage donc jamais toute seule : elle garde l'ordre choisi (flèches ↑↓).
 * - MdJ 2024 p. 368 : variante « valeur d'Initiative » = 10 + mod. de Dex ; +5 avec l'Avantage, −5 avec le
 *   Désavantage.
 * - MdJ 2024 p. 364 : Concentration : dégâts subis → jet de sauvegarde de Constitution, DD = 10 ou la moitié
 *   des dégâts (arrondie à l'inférieur), le plus élevé, DD maximal 30.
 */
import { isDead, type Action, type Combat, type Combatant, type Scene } from '../src/shared/types.js';

const d20 = (rng: () => number) => 1 + Math.floor(rng() * 20);

/** Un jet d'Initiative (ou la valeur fixe). */
export function rollInitiative(
  bonus: number,
  surprised: boolean,
  mode: 'roll' | 'fixed',
  rng: () => number = Math.random,
): { initiative: number; dice: number[] } {
  // MdJ 2024 p. 368 : valeur d'Initiative = 10 + mod. Dex, −5 avec le Désavantage (surpris).
  if (mode === 'fixed') return { initiative: 10 + bonus - (surprised ? 5 : 0), dice: [] };
  // MdJ 2024 p. 23 (surpris → Désavantage) et p. 365 (Désavantage = deux d20, le plus faible).
  const dice = surprised ? [d20(rng), d20(rng)] : [d20(rng)];
  return { initiative: Math.min(...dice) + bonus, dice };
}

/** DD du jet de sauvegarde de Constitution pour garder sa Concentration. MdJ 2024 p. 364. */
export function concentrationDc(damage: number): number {
  return Math.min(30, Math.max(10, Math.floor(damage / 2)));
}

/**
 * Trie par Initiative décroissante (MdJ 2024 p. 23). Tri stable : entre égalités, l'ordre déjà choisi
 * par le MJ est conservé. Les combattants sans Initiative vont à la fin.
 */
function sorted(list: Combatant[]): Combatant[] {
  return [...list].sort((a, b) => (b.initiative ?? -Infinity) - (a.initiative ?? -Infinity));
}

/**
 * Un pion marqué 💀 Mort est sauté par « Tour suivant ».
 * Interprétation (pas dans le livre) : le livre ne parle pas des morts dans l'ordre d'Initiative ; un pion
 * marqué mort par le MJ ne joue plus. Un personnage à 0 PV (jets contre la mort) n'est PAS sauté : seul
 * l'effet 💀 posé par le MJ compte.
 */
function canPlay(scene: Scene, c: Combatant): boolean {
  const t = scene.tokens.find((tok) => tok.id === c.tokenId);
  return !!t && !isDead(t);
}

/** Le tour suivant : le combattant et le round. */
function following(scene: Scene, combat: Combat, fromIndex: number): { currentId: string | null; round: number } {
  const list = combat.combatants;
  let round = combat.round;
  for (let step = 1; step <= list.length; step++) {
    const i = fromIndex + step;
    // MdJ 2024 p. 23 : une fois que tous ont joué leur tour, le round prend fin ; un nouveau round commence.
    round = combat.round + Math.floor(i / list.length);
    const c = list[i % list.length];
    if (canPlay(scene, c)) return { currentId: c.tokenId, round };
  }
  return { currentId: null, round };
}

export type CombatAction = Extract<Action, { type: `combat/${string}` }>;

/** Applique une action de combat à la scène. Les bonus et les jets ont déjà été calculés par le serveur. */
export function reduceCombat(scene: Scene, action: CombatAction): Scene {
  const combat = scene.combat;
  const withCombat = (c: Combat | null): Scene => ({ ...scene, combat: c });
  const known = new Set(scene.tokens.map((t) => t.id));
  const newCombatant = (tokenId: string, bonuses?: Record<string, number>): Combatant => ({
    tokenId,
    initiative: null,
    bonus: bonuses?.[tokenId] ?? 0,
    surprised: false,
  });

  switch (action.type) {
    case 'combat/start': {
      const ids = [...new Set(action.tokenIds)].filter((id) => known.has(id));
      if (ids.length === 0) return scene;
      return withCombat({
        phase: 'initiative',
        round: 0,
        currentId: null,
        grouped: action.grouped,
        combatants: ids.map((id) => newCombatant(id, action.bonuses)),
      });
    }
    case 'combat/end':
      return withCombat(null);
  }
  if (!combat) return scene;
  const patch = (c: Partial<Combat>) => withCombat({ ...combat, ...c });

  switch (action.type) {
    case 'combat/add': {
      const already = new Set(combat.combatants.map((c) => c.tokenId));
      const added = [...new Set(action.tokenIds)]
        .filter((id) => known.has(id) && !already.has(id))
        .map((id) => newCombatant(id, action.bonuses));
      return patch({ combatants: sorted([...combat.combatants, ...added]) });
    }
    case 'combat/remove': {
      const list = combat.combatants;
      const i = list.findIndex((c) => c.tokenId === action.tokenId);
      if (i < 0) return scene;
      let { currentId, round } = combat;
      // On retire celui dont c'est le tour : la main passe au suivant (sans déclencher de fin de tour).
      if (currentId === action.tokenId) ({ currentId, round } = following(scene, combat, i));
      const combatants = list.filter((c) => c.tokenId !== action.tokenId);
      if (combatants.length === 0) return withCombat(null);
      if (currentId === action.tokenId) currentId = null;
      return patch({ combatants, currentId, round });
    }
    case 'combat/update': {
      const p = { ...action.patch };
      if (p.initiative !== undefined && p.initiative !== null) p.initiative = Math.round(Number(p.initiative)) || 0;
      // '' = fin de la Concentration
    if (typeof p.concentration === 'string') p.concentration = p.concentration.trim().slice(0, 120) || undefined;
      if (p.reminders) p.reminders = p.reminders.slice(0, 20).map((r) => ({ ...r, text: String(r.text).slice(0, 200) }));
      const combatants = combat.combatants.map((c) =>
        c.tokenId === action.tokenId ? { ...c, ...p, ...('initiative' in p && { dice: undefined }) } : c,
      );
      return patch({ combatants: 'initiative' in p ? sorted(combatants) : combatants });
    }
    case 'combat/roll': {
      const results = action.results ?? {};
      const combatants = combat.combatants.map((c) => (results[c.tokenId] ? { ...c, ...results[c.tokenId] } : c));
      return patch({ combatants: sorted(combatants) });
    }
    case 'combat/grouped':
      return patch({ grouped: action.grouped });
    case 'combat/move': {
      // MdJ 2024 p. 23 : seule une ÉGALITÉ se départage à la main ; sinon l'ordre suit l'Initiative.
      const list = [...combat.combatants];
      const i = list.findIndex((c) => c.tokenId === action.tokenId);
      const j = i + action.dir;
      if (i < 0 || j < 0 || j >= list.length) return scene;
      if (list[i].initiative == null || list[i].initiative !== list[j].initiative) return scene;
      [list[i], list[j]] = [list[j], list[i]];
      return patch({ combatants: list });
    }
    case 'combat/begin': {
      if (combat.phase !== 'initiative') return scene;
      if (combat.combatants.some((c) => c.initiative == null)) return scene;
      const first = combat.combatants.find((c) => canPlay(scene, c)) ?? combat.combatants[0];
      return patch({ phase: 'combat', round: 1, currentId: first.tokenId });
    }
    case 'combat/next': {
      if (combat.phase !== 'combat') return scene;
      const i = combat.combatants.findIndex((c) => c.tokenId === combat.currentId);
      return patch(following(scene, combat, i < 0 ? -1 : i));
    }
    case 'combat/prev': {
      if (combat.phase !== 'combat') return scene;
      const list = combat.combatants;
      const i = list.findIndex((c) => c.tokenId === combat.currentId);
      for (let step = 1; step <= list.length; step++) {
        const k = i - step;
        const round = k < 0 ? combat.round - 1 : combat.round;
        if (round < 1) return scene; // déjà au tout premier tour
        const c = list[(k + list.length) % list.length];
        if (canPlay(scene, c)) return patch({ currentId: c.tokenId, round });
      }
      return scene;
    }
  }
  return scene;
}

/** Un pion retiré de la carte quitte aussi le combat. */
export function removeTokenFromCombat(scene: Scene, tokenId: string): Scene {
  if (!scene.combat?.combatants.some((c) => c.tokenId === tokenId)) return scene;
  return reduceCombat(scene, { type: 'combat/remove', tokenId });
}

// ------------------------------------------------------------------ accroches (début / fin de tour)

/**
 * Point d'accroche pour les effets qui dépendent des tours. Exemples à venir :
 * - Boule de feu à retardement (MdJ 2024 p. 250) : +1d6 de dégâts chaque fois que le tour du lanceur se termine
 *   → `on('turnEnd', …)` ;
 * - jets de sauvegarde répétés « à la fin de chacun de ses tours » → `on('turnEnd', …)` ;
 * - Embrasement (MdJ 2024 p. 365) : 1d4 dégâts de feu au début de chacun de ses tours → `on('turnStart', …)`.
 * MdJ 2024 p. 365 (Effets simultanés) : si plusieurs effets se produisent en même temps pendant un tour, c'est la
 * personne dont c'est le tour qui décide de leur ordre. Un abonné ne doit donc rien résoudre en chaîne à sa place :
 * il prévient (alerte au MJ, téléphone…).
 *
 * Les événements ne partent que sur « Tour suivant » (et « Commencer le combat ») : revenir en arrière,
 * retirer un combattant ou finir le combat ne déclenchent rien.
 */
export interface CombatEventMap {
  /** Le tour de `combatant` commence. */
  turnStart: { combatant: Combatant; combat: Combat; scene: Scene };
  /** Le tour de `combatant` se termine (avant le début du suivant). */
  turnEnd: { combatant: Combatant; combat: Combat; scene: Scene };
  /** Un nouveau round commence (1 au début du combat). */
  roundStart: { round: number; combat: Combat; scene: Scene };
}
type Listener<K extends keyof CombatEventMap> = (e: CombatEventMap[K]) => void;

export class CombatEvents {
  private listeners: { [K in keyof CombatEventMap]: Listener<K>[] } = { turnStart: [], turnEnd: [], roundStart: [] };

  /** S'abonne ; renvoie la fonction de désabonnement. */
  on<K extends keyof CombatEventMap>(event: K, fn: Listener<K>): () => void {
    this.listeners[event].push(fn);
    return () => {
      this.listeners[event] = this.listeners[event].filter((f) => f !== fn) as never;
    };
  }

  private emit<K extends keyof CombatEventMap>(event: K, e: CombatEventMap[K]) {
    for (const fn of this.listeners[event]) {
      try {
        fn(e);
      } catch (err) {
        console.error(`[combat] ${event} :`, err);
      }
    }
  }

  /** Compare le combat avant / après une action et envoie les événements correspondants. */
  afterAction(action: CombatAction, before: Scene, after: Scene) {
    const a = after.combat;
    const b = before.combat;
    if (!a || a.phase !== 'combat') return;
    const byId = (combat: Combat, id: string | null) => combat.combatants.find((c) => c.tokenId === id);
    if (action.type === 'combat/begin' && b?.phase === 'initiative') {
      this.emit('roundStart', { round: a.round, combat: a, scene: after });
      const first = byId(a, a.currentId);
      if (first) this.emit('turnStart', { combatant: first, combat: a, scene: after });
    } else if (action.type === 'combat/next' && b?.phase === 'combat') {
      if (a.currentId === b.currentId && a.round === b.round) return;
      const ended = byId(b, b.currentId);
      if (ended) this.emit('turnEnd', { combatant: ended, combat: b, scene: before });
      if (a.round !== b.round) this.emit('roundStart', { round: a.round, combat: a, scene: after });
      const started = byId(a, a.currentId);
      if (started) this.emit('turnStart', { combatant: started, combat: a, scene: after });
    }
  }
}
