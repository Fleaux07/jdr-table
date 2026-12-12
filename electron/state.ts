import { pointVisibleThroughFog, visibleThroughFog } from '../src/shared/geometry.js';
import { abilityMod, isDead, LINKED_TOKEN_FIELDS, rageEndingState, TOKEN_EFFECTS, wildShapeEndingState, withEffect, withRage, type Action, type Character, type Combat, type Fog, type LinkedTokenField, type Scene, type Token, type TokenTemplate, type TvViewOptions } from '../src/shared/types.js';
import { CombatEvents, reduceCombat, removeTokenFromCombat, rollInitiative, type CombatAction } from './combat.js';
import type { Db } from './db.js';

const isCombatAction = (a: Action): a is CombatAction => a.type.startsWith('combat/');

/** Applique une action du MJ à la scène et renvoie la nouvelle scène. */
export function reduce(scene: Scene, action: Action): Scene {
  if (isCombatAction(action)) return reduceCombat(scene, action);
  switch (action.type) {
    case 'map/set':
      return { ...scene, map: action.map };
    case 'grid/update':
      return { ...scene, grid: { ...scene.grid, ...action.patch } };
    case 'token/add':
      return { ...scene, tokens: [...scene.tokens, action.token] };
    case 'token/update':
      return {
        ...scene,
        tokens: scene.tokens.map((t) => (t.id === action.id ? { ...t, ...action.patch } : t)),
      };
    case 'token/remove': {
      // Un pion retiré de la carte quitte aussi le combat.
      const s = removeTokenFromCombat(scene, action.id);
      return { ...s, tokens: s.tokens.filter((t) => t.id !== action.id) };
    }
    case 'view/update':
      return { ...scene, view: { ...scene.view, ...action.patch } };
    case 'scene/rename':
      return { ...scene, name: action.name.slice(0, 120) };
    case 'fog/update':
      return withFog(scene, { ...scene.fog, ...action.patch });
    case 'fog/zone-add':
      return withFog(scene, { ...scene.fog, zones: [...scene.fog.zones, action.zone] });
    case 'fog/zone-update':
      return withFog(scene, {
        ...scene.fog,
        zones: scene.fog.zones.map((z) => (z.id === action.id ? { ...z, ...action.patch } : z)),
      });
    case 'fog/zone-remove':
      return withFog(scene, { ...scene.fog, zones: scene.fog.zones.filter((z) => z.id !== action.id) });
    case 'fog/reveal-all':
      return withFog(scene, { ...scene.fog, zones: scene.fog.zones.map((z) => ({ ...z, revealed: action.revealed })) });
    case 'decal/add':
      return { ...scene, decals: [...scene.decals, action.decal] };
    case 'decal/update':
      return { ...scene, decals: scene.decals.map((d) => (d.id === action.id ? { ...d, ...action.patch } : d)) };
    case 'decal/remove':
      return { ...scene, decals: scene.decals.filter((d) => d.id !== action.id) };
    case 'decal/clear':
      return { ...scene, decals: [] };
    default:
      return scene;
  }
}

const withFog = (scene: Scene, fog: Fog): Scene => ({ ...scene, fog });

/** Le pion a-t-il droit à sa barre de vie sur la télé ? (PJ = pion lié à une fiche de personnage) */
function tvShowsHp(t: Token, tv: TvViewOptions): boolean {
  if (t.hpMax == null || t.hpMax <= 0) return false;
  const pc = !!t.characterId;
  return tv.hpBars === 'all' || (tv.hpBars === 'pcs' && pc) || (tv.hpBars === 'monsters' && !pc);
}

/**
 * Ce qu'un pion montre aux joueurs : pas de PV, d'états, de lien vers le statblock…
 * Sauf la barre de vie, si le MJ l'a choisi (⚙️) : la proportion seulement, et les chiffres s'il les montre.
 */
function publicToken(t: Token, tv: TvViewOptions): Token {
  const max = t.hpMax ?? 0;
  const cur = Math.max(0, t.hpCurrent ?? max);
  const temp = t.hpTemp ?? 0;
  return {
    id: t.id,
    name: t.name,
    color: t.color,
    size: t.size,
    col: t.col,
    row: t.row,
    imageUrl: t.imageUrl,
    hidden: false,
    // Marqué « mort » par le MJ : visible de tous (voile + tête de mort), sans envoyer les autres états.
    ...(isDead(t) && { dead: true }),
    // États du jeu (à terre, charmé…) : la télé les montre ; les autres notes du MJ ne partent pas.
    states: (t.conditions ?? []).filter((c) => c !== 'mort' && TOKEN_EFFECTS.some((e) => e.key === c)),
    ...(tvShowsHp(t, tv) && {
      tvHp: {
        ratio: Math.min(1, cur / max),
        temp: Math.min(1, temp / max),
        ...(tv.hpNumbers && { text: `${cur}/${max}${temp > 0 ? ` +${temp}` : ''}` }),
      },
    }),
  };
}

/**
 * Ce que les joueurs ont le droit de recevoir.
 * Les éléments cachés et les infos MJ sont RETIRÉS des données : ils n'arrivent jamais à la télé.
 */
export function toPlayerView(scene: Scene, tv: TvViewOptions = { hpBars: 'none', hpNumbers: false }): Scene {
  // Le nom de la carte peut trahir la suite (« Repaire du dragon ») : la télé ne le reçoit pas.
  // Brouillard : la télé ne reçoit que les zones RÉVÉLÉES (sans leur nom), et seulement les pions
  // dont le centre est dans une zone révélée. Un pion dans le noir n'est donc jamais envoyé.
  const fog: Fog = {
    enabled: scene.fog.enabled,
    gmOpacity: 1,
    zones: scene.fog.enabled
      ? scene.fog.zones.filter((z) => z.revealed).map((z) => ({ ...z, name: '' }))
      : [],
  };
  const tokens = scene.tokens.filter((t) => !t.hidden && visibleThroughFog(scene, t)).map((t) => publicToken(t, tv));
  return {
    ...scene,
    name: '',
    fog,
    tokens,
    // Une flaque de sang dans le noir trahirait un combat : seuls les décors des zones révélées partent.
    decals: scene.decals.filter((d) => pointVisibleThroughFog(scene, d.x, d.y)),
    combat: publicCombat(scene.combat, new Set(tokens.map((t) => t.id))),
  };
}

/**
 * Ce que la télé reçoit du combat : l'ordre des tours des pions qu'elle voit, le round et le tour en cours.
 * Jamais les valeurs d'Initiative, les bonus, la Concentration ni les rappels. Un monstre caché n'apparaît
 * pas dans l'ordre (et son tour n'est pas mis en avant). Pendant les jets d'initiative : rien.
 */
function publicCombat(combat: Combat | null, visible: Set<string>): Combat | null {
  if (!combat || combat.phase !== 'combat') return null;
  return {
    phase: combat.phase,
    round: combat.round,
    grouped: false,
    currentId: combat.currentId && visible.has(combat.currentId) ? combat.currentId : null,
    combatants: combat.combatants
      .filter((c) => visible.has(c.tokenId))
      .map((c) => ({ tokenId: c.tokenId, initiative: null, bonus: 0, surprised: false })),
  };
}

/** Garde la carte active en mémoire et l'enregistre dans la base. */
export class SceneStore {
  scene: Scene;
  /** Appelé après chaque écriture dans la base (pour afficher « Enregistré » côté MJ). */
  onSaved: (() => void) | null = null;
  /** Appelé quand la bibliothèque « Mes pions » change (pour mettre à jour l'écran MJ). */
  onTemplatesChanged: (() => void) | null = null;
  private dirty = false;
  private saveTimer: NodeJS.Timeout | null = null;

  constructor(private db: Db) {
    this.scene = db.getActiveScene();
  }

  /** Appelé quand la fiche d'un personnage change depuis la carte (ex. PV de son pion). */
  onCharacterChanged: ((id: string) => void) | null = null;

  /** Accroches du combat : début / fin de tour, nouveau round (voir `electron/combat.ts`). */
  readonly combatEvents = new CombatEvents();
  /** Un pion vient de perdre des PV (pour le rappel de Concentration). */
  onDamage: ((tokenId: string, amount: number) => void) | null = null;
  /** La Rage d'un personnage vient de se terminer à cause d'un état posé sur son pion (MdJ 2024 p. 51). */
  onRageEnded: ((characterId: string, tokenId: string, state: string) => void) | null = null;
  /** La Forme sauvage d'un personnage vient de se terminer (état posé sur son pion, ou effet retiré par le MJ). */
  onWildShapeEnded: ((characterId: string, tokenId: string, state: string | null) => void) | null = null;

  apply(action: Action): Scene {
    const before = this.scene;
    const prepared = isCombatAction(action) ? this.prepareCombat(action) : this.linkTemplates(action);
    this.scene = reduce(this.scene, prepared);
    this.syncCharacterHp(action);
    this.syncCharacterRage(action);
    this.syncCharacterWildShape(action);
    this.dirty = true;
    this.scheduleSave();
    if (isCombatAction(prepared)) this.combatEvents.afterAction(prepared, before, this.scene);
    this.detectDamage(action, before);
    return this.scene;
  }

  /** PV (+ PV temporaires) en baisse sur un pion : on prévient (jet de Concentration, MdJ 2024 p. 364). */
  private detectDamage(action: Action, before: Scene) {
    if (action.type !== 'token/update' || !this.onDamage) return;
    if (!('hpCurrent' in action.patch || 'hpTemp' in action.patch)) return;
    const total = (t: Token | undefined) => (t ? (t.hpCurrent ?? t.hpMax ?? 0) + (t.hpTemp ?? 0) : 0);
    const lost = total(before.tokens.find((t) => t.id === action.id)) - total(this.scene.tokens.find((t) => t.id === action.id));
    if (lost > 0) this.onDamage(action.id, lost);
  }

  /** Modificateur d'Initiative d'un pion : celui de la fiche du personnage, sinon Dex du statblock. */
  private initiativeBonus(tokenId: string): number {
    const t = this.scene.tokens.find((tok) => tok.id === tokenId);
    if (t?.characterId) {
      const c = this.db.getCharacter(t.characterId);
      if (c) return c.derived.initiative; // Dex + bonus de la fiche (ex. {"initiative": 1})
    }
    if (t?.creatureId) {
      // MdJ 2024 p. 23 : l'Initiative est un test de Dextérité. Les statblocks de la base viennent du SRD 5.1
      // (2014) et n'ont pas de ligne « Initiative » : on prend le modificateur de Dextérité.
      const cr = this.db.getCreature(t.creatureId);
      if (cr) return abilityMod(cr.abilities.dex);
    }
    return 0;
  }

  /** Complète une action de combat avec ce que seul le serveur connaît : bonus d'Initiative, jets de dés. */
  private prepareCombat(action: CombatAction): CombatAction {
    if (action.type === 'combat/start' || action.type === 'combat/add') {
      return { ...action, bonuses: Object.fromEntries(action.tokenIds.map((id) => [id, this.initiativeBonus(id)])) };
    }
    if (action.type === 'combat/roll' && !action.results && this.scene.combat) {
      const combat = this.scene.combat;
      const results: Record<string, { initiative: number; dice: number[] }> = {};
      const groups = new Map<string, { initiative: number; dice: number[] }>();
      for (const id of action.tokenIds) {
        const c = combat.combatants.find((x) => x.tokenId === id);
        const t = this.scene.tokens.find((x) => x.id === id);
        if (!c || !t) continue;
        // MdJ 2024 p. 23 : groupe de créatures identiques → un seul jet, même rang pour chaque membre.
        // (Surpris ou non : deux groupes différents, le jet n'est pas le même.)
        const key = combat.grouped && t.creatureId && !t.characterId ? `${t.creatureId}|${c.surprised}` : `pion:${id}`;
        let r = groups.get(key);
        if (!r) {
          r = rollInitiative(c.bonus, c.surprised, action.mode);
          groups.set(key, r);
        }
        results[id] = r;
      }
      return { ...action, results };
    }
    return action;
  }

  /**
   * Téléphone : le joueur a lancé son d20 d'Initiative. Le bonus est ajouté ici.
   * Seulement si son jet est attendu (pas encore d'Initiative) : ensuite, seul le MJ peut corriger.
   */
  phoneInitiative(characterId: string, d20: number): boolean {
    const combat = this.scene.combat;
    if (!combat || !Number.isInteger(d20) || d20 < 1 || d20 > 20) return false;
    const mine = combat.combatants.filter(
      (c) => c.initiative == null && this.scene.tokens.find((t) => t.id === c.tokenId)?.characterId === characterId,
    );
    if (mine.length === 0) return false;
    const results = Object.fromEntries(mine.map((c) => [c.tokenId, { initiative: d20 + c.bonus, dice: [d20] }]));
    this.apply({ type: 'combat/roll', tokenIds: mine.map((c) => c.tokenId), mode: 'roll', results });
    return true;
  }

  /** PV modifiés sur le pion d'un personnage : on les écrit dans sa fiche, et ses autres pions suivent. */
  private syncCharacterHp(action: Action) {
    if (action.type !== 'token/update') return;
    if (!('hpCurrent' in action.patch || 'hpMax' in action.patch || 'hpTemp' in action.patch)) return;
    const token = this.scene.tokens.find((t) => t.id === action.id);
    if (!token?.characterId) return;
    const hp = { hpCurrent: token.hpCurrent ?? null, hpMax: token.hpMax ?? 1, hpTemp: token.hpTemp ?? 0 };
    this.db.setCharacterHp(token.characterId, hp);
    this.setCharacterTokensHp(token.characterId, hp);
    this.onCharacterChanged?.(token.characterId);
  }

  /**
   * Effet « rage » posé ou retiré sur le pion d'un personnage (onglet ✨ Effets) : la fiche suit, ses autres pions aussi.
   * Un état qui met fin à la Rage (Neutralisé…) la retire (MdJ 2024 p. 51 et 53).
   */
  private syncCharacterRage(action: Action) {
    if (action.type !== 'token/update' || !('conditions' in action.patch)) return;
    const token = this.scene.tokens.find((t) => t.id === action.id);
    if (!token?.characterId) return;
    const c = this.db.getCharacter(token.characterId);
    if (!c) return;
    let on = (token.conditions ?? []).includes('rage');
    const ending = on ? rageEndingState(token.conditions ?? [], c.classes.find((k) => k.name === 'Barbare')?.level ?? 0) : null;
    if (ending) on = false;
    if (on !== c.rageActive) this.db.setCharacterRage(c.id, on);
    this.setCharacterTokensRage(c.id, on);
    if (on !== c.rageActive) this.onCharacterChanged?.(c.id);
    if (ending && c.rageActive) this.onRageEnded?.(c.id, token.id, ending);
  }

  /**
   * Forme sauvage (MdJ 2024 p. 80) : elle prend fin si le Druide subit l'état Neutralisé (ou un état qui l'impose) ou
   * meurt. Le MJ peut aussi retirer l'effet 🐾 du pion. Poser l'effet à la main ne crée pas de forme : rien à faire.
   */
  private syncCharacterWildShape(action: Action) {
    if (action.type !== 'token/update' || !('conditions' in action.patch)) return;
    const token = this.scene.tokens.find((t) => t.id === action.id);
    if (!token?.characterId) return;
    const c = this.db.getCharacter(token.characterId);
    if (!c) return;
    const conditions = token.conditions ?? [];
    const ending = c.wildShape ? wildShapeEndingState(conditions) : null;
    const removed = c.wildShape && !conditions.includes('forme sauvage');
    if (c.wildShape && (ending || removed)) {
      this.db.setWildShape(c.id, null);
      this.setCharacterTokensEffect(c.id, 'forme sauvage', false);
      this.onCharacterChanged?.(c.id);
      this.onWildShapeEnded?.(c.id, token.id, ending);
    } else this.setCharacterTokensEffect(c.id, 'forme sauvage', !!c.wildShape);
  }

  /** Forme sauvage d'un personnage : la fiche et l'effet 🐾 de ses pions (appelé par le serveur). */
  setCharacterWildShape(characterId: string, shape: { form: string } | null) {
    this.db.setWildShape(characterId, shape);
    this.setCharacterTokensEffect(characterId, 'forme sauvage', !!shape);
    this.dirty = true;
    this.scheduleSave();
  }

  private setCharacterTokensEffect(characterId: string, key: string, on: boolean) {
    this.scene = {
      ...this.scene,
      tokens: this.scene.tokens.map((t) => (t.characterId === characterId ? { ...t, conditions: withEffect(t.conditions ?? [], key, on) } : t)),
    };
  }

  /** Rage d'un personnage : la fiche et l'effet « rage » de ses pions (appelé par le serveur). */
  setCharacterRage(characterId: string, on: boolean) {
    this.db.setCharacterRage(characterId, on);
    this.setCharacterTokensRage(characterId, on);
    this.dirty = true;
    this.scheduleSave();
  }

  private setCharacterTokensRage(characterId: string, on: boolean) {
    this.scene = {
      ...this.scene,
      tokens: this.scene.tokens.map((t) => (t.characterId === characterId ? { ...t, conditions: withRage(t.conditions ?? [], on) } : t)),
    };
  }

  private setCharacterTokensHp(characterId: string, hp: { hpCurrent: number | null; hpMax: number; hpTemp: number }) {
    this.scene = {
      ...this.scene,
      tokens: this.scene.tokens.map((t) =>
        t.characterId === characterId
          ? { ...t, hpMax: hp.hpMax, hpCurrent: hp.hpCurrent ?? hp.hpMax, hpTemp: hp.hpTemp }
          : t,
      ),
    };
  }

  /** La fiche d'un personnage a changé (écran MJ) : ses pions sur la carte affichée reprennent ses PV. */
  applyCharacter(c: Character | null, id: string) {
    if (c) {
      this.setCharacterTokensHp(c.id, { hpCurrent: c.hpCurrent, hpMax: c.hpMax, hpTemp: c.hpTemp });
      this.setCharacterTokensRage(c.id, c.rageActive);
      this.setCharacterTokensEffect(c.id, 'forme sauvage', !!c.wildShape);
    }
    else {
      // Personnage supprimé : ses pions restent, sans lien.
      this.scene = {
        ...this.scene,
        tokens: this.scene.tokens.map((t) => (t.characterId === id ? { ...t, characterId: null } : t)),
      };
    }
    this.dirty = true;
    this.scheduleSave();
  }

  /**
   * Fait le lien avec la bibliothèque « Mes pions » avant d'appliquer une action :
   * - un nouveau pion sans modèle crée son entrée dans la bibliothèque ;
   * - un pion posé depuis la bibliothèque en reprend nom, couleur, taille et image ;
   * - modifier nom / couleur / taille / image d'un pion lié modifie la bibliothèque,
   *   donc tous ses exemplaires, sur toutes les cartes.
   */
  private linkTemplates(action: Action): Action {
    if (action.type === 'token/add') {
      const t = action.token;
      const tpl = (t.templateId && this.db.getTemplate(t.templateId)) || this.db.createTemplate(t);
      this.onTemplatesChanged?.();
      // Pion relié à une fiche : il en reçoit le lien et ses PV au maximum (chaque exemplaire a les siens).
      const creature = tpl.creatureId ? this.db.getCreature(tpl.creatureId) : null;
      // Pion d'un personnage joueur : ses PV sont ceux de la fiche du personnage.
      const character = tpl.characterId ? this.db.getCharacter(tpl.characterId) : null;
      return {
        ...action,
        token: {
          ...t,
          templateId: tpl.id,
          name: tpl.name,
          color: tpl.color,
          size: tpl.size,
          imageUrl: tpl.imageUrl,
          ...(creature && { creatureId: creature.id, hpMax: creature.hpMax, hpCurrent: t.hpCurrent ?? creature.hpMax }),
          ...(character && {
            characterId: character.id,
            hpMax: character.hpMax,
            hpCurrent: character.hpCurrent ?? character.hpMax,
            hpTemp: character.hpTemp,
            conditions: withEffect(withRage(t.conditions ?? [], character.rageActive), 'forme sauvage', !!character.wildShape),
          }),
        },
      };
    }
    if (action.type === 'token/update') {
      const token = this.scene.tokens.find((t) => t.id === action.id);
      const linked: Partial<Pick<Token, LinkedTokenField>> = {};
      for (const f of LINKED_TOKEN_FIELDS) if (f in action.patch) Object.assign(linked, { [f]: action.patch[f] });
      if (token?.templateId && Object.keys(linked).length > 0) {
        const tpl = this.db.updateTemplate(token.templateId, linked);
        if (tpl) this.applyTemplate(tpl);
      }
    }
    return action;
  }

  /** Recopie une fiche de la bibliothèque sur les pions liés de la carte affichée. */
  applyTemplate(tpl: TokenTemplate) {
    this.scene = {
      ...this.scene,
      tokens: this.scene.tokens.map((t) =>
        t.templateId === tpl.id ? { ...t, name: tpl.name, color: tpl.color, size: tpl.size, imageUrl: tpl.imageUrl } : t,
      ),
    };
    this.dirty = true;
    this.scheduleSave();
    this.onTemplatesChanged?.();
  }

  /** Après suppression d'une fiche : les pions posés restent, mais ne sont plus liés. */
  unlinkTemplate(id: string) {
    this.scene = {
      ...this.scene,
      tokens: this.scene.tokens.map((t) => (t.templateId === id ? { ...t, templateId: null } : t)),
    };
    this.dirty = true;
    this.scheduleSave();
    this.onTemplatesChanged?.();
  }

  // On regroupe les écritures (un déplacement de cadre envoie ~20 actions/s).
  private scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.saveNow(), 300);
  }

  /** Écrit la carte active dans la base (si elle a changé, ou si force). */
  saveNow(force = false) {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (!this.dirty && !force) return;
    this.db.saveScene(this.scene);
    this.dirty = false;
    this.onSaved?.();
  }

  /** Charge une autre carte enregistrée. La carte en cours est d'abord enregistrée. */
  switchTo(id: string): boolean {
    const next = this.db.loadScene(id);
    if (!next) return false;
    this.saveNow();
    this.scene = next;
    this.db.setActiveScene(id);
    return true;
  }

  /** Crée une nouvelle carte vide et l'affiche. */
  createNew(name?: string): Scene {
    this.saveNow();
    this.scene = this.db.createScene(name);
    this.db.setActiveScene(this.scene.id);
    return this.scene;
  }

  /** Supprime une carte. Si c'est celle affichée, on passe à la plus récente (ou une nouvelle). */
  delete(id: string) {
    const wasActive = id === this.scene.id;
    if (wasActive) {
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.dirty = false;
    }
    this.db.deleteScene(id);
    if (wasActive) this.scene = this.db.getActiveScene();
  }
}
