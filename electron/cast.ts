import crypto from 'node:crypto';
import { tokenDistanceCells } from '../src/shared/geometry.js';
import type {
  CastCandidate,
  CastRayResult,
  CastStep,
  CastVisual,
  Character,
  FxEvent,
  GmCast,
  PhoneCast,
  SpriteSheet,
  Token,
} from '../src/shared/types.js';
import type { Db } from './db.js';
import { toPlayerView, type SceneStore } from './state.js';

const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MISS_PAUSE_MS = 4000; // après un raté : le temps de voir l'animation (et pour le MJ de corriger)
const DONE_KEEP_MS = 3 * 60 * 1000; // une carte « terminé » côté MJ disparaît d'elle-même après 3 min

type Candidate = CastCandidate & { tokenId: string };

/** Ce qui est lancé : un sort, ou une arme de corps à corps (ligne « Attaques » de la fiche). */
interface CastSource {
  kind: 'spell' | 'weapon';
  name: string;
  icon: string;
  rangeM: number;
  damage: string; // « 1d10 force », « 1d4+1 perforant »
  fx: 'halo' | 'rayon' | 'epee';
  color: string;
  startSoundUrl: string | null; // à l'ouverture du cercle de portée
  impactSoundUrl: string | null; // à la validation du d20
  rays: Record<string, number> | null;
  sprite: SpriteSheet | null; // animation image par image du coup
  auto: boolean; // jet de dé seulement : pas de jet d'attaque (ex. Soins)
  heals: boolean; // le jet rend des PV au lieu d'en retirer
  extraBonus: number; // ajouté au jet de dés (modificateur d'incantation)
}

/** Dés du sort ou de l'arme, avec le modificateur d'incantation s'il s'ajoute. */
function diceOf(src: CastSource) {
  const d = parseDice(src.damage);
  return { ...d, bonus: d.bonus + src.extraBonus };
}

/** Allonge d'une arme de corps à corps (5e) : 1,50 m, les cases adjacentes. */
const MELEE_REACH_M = 1.5;

interface Session {
  id: string;
  characterId: string;
  characterName: string;
  spell: CastSource;
  color: string;
  casterTokenId: string;
  attackBonus: number;
  rays: number;
  rayIndex: number;
  step: CastStep;
  candidates: Candidate[];
  letter: string | null;
  targetTokenId: string | null;
  targetName: string | null;
  d20: number | null;
  bonus: number;
  total: number | null;
  ac: number | null;
  suggestion: boolean | null;
  crit: boolean;
  dice: { count: number; sides: number; bonus: number; type: string };
  results: CastRayResult[];
  undo: { tokenId: string; hpCurrent: number | null | undefined; hpTemp: number | undefined }[];
  phoneClosed: boolean;
  timer: NodeJS.Timeout | null;
}

/** « 1d10 force » → 1d10 ; « 1d4+1 perforant » → 1d4, +1 ajouté, type « perforant ». */
function parseDice(damage: string): { count: number; sides: number; bonus: number; type: string } {
  const m = /(\d+)\s*d\s*(\d+)\s*([+-]\s*\d+)?\s*(.*)/i.exec(damage);
  if (!m) return { count: 1, sides: 0, bonus: 0, type: damage.trim() }; // sides 0 = valeur libre
  return { count: Number(m[1]), sides: Number(m[2]), bonus: m[3] ? Number(m[3].replace(/\s/g, '')) : 0, type: m[4].trim() };
}

/** Nombre de rayons selon le niveau du personnage ({"1":1,"5":2} → niveau 6 = 2). */
function raysForLevel(rays: Record<string, number> | null, level: number): number {
  if (!rays) return 1;
  let n = 1;
  for (const [lvl, count] of Object.entries(rays)) if (Number(lvl) <= level && count > n) n = count;
  return Math.min(10, n);
}

/**
 * Les sorts lancés depuis le téléphone des joueurs, étape par étape.
 * Le serveur garde tout ; le téléphone n'envoie que : le sort, la lettre de la cible, le chiffre de ses dés.
 */
export class CastManager {
  private sessions = new Map<string, Session>();
  /** Appelé après chaque changement (le serveur renvoie les vues aux écrans). */
  onChange: (() => void) | null = null;
  /** Un effet à jouer (rayon, son, dégâts). `damage` = nombre de dégâts (télé seulement si le MJ l'a choisi). */
  onFx: ((fx: FxEvent, kind: 'visual' | 'damage') => void) | null = null;
  /** Un message pour le téléphone d'un personnage (sort impossible…). */
  onNotice: ((characterId: string, message: string) => void) | null = null;
  /** Les PV d'un pion ont changé (dégâts) : la carte doit être renvoyée. */
  onStateChanged: (() => void) | null = null;

  constructor(private db: Db, private store: SceneStore) {}

  // ---------------------------------------------------------------- vues
  private session(characterId: string) {
    return [...this.sessions.values()].find((s) => s.characterId === characterId && !s.phoneClosed);
  }

  phoneView(characterId: string): PhoneCast | null {
    const s = this.session(characterId);
    if (!s) return null;
    return {
      id: s.id,
      icon: s.spell.icon,
      auto: s.spell.auto,
      heals: s.spell.heals,
      spellName: s.spell.name,
      color: s.color,
      step: s.step,
      rays: s.rays,
      rayIndex: s.rayIndex,
      attackBonus: s.attackBonus,
      candidates: s.step === 'target' ? s.candidates.map(({ tokenId: _t, ...c }) => c) : [],
      letter: s.letter,
      d20: s.d20,
      total: s.total,
      crit: s.crit,
      damageDice: s.dice,
      results: s.results,
      rangeM: s.spell.rangeM ?? 0,
    };
  }

  gmViews(): GmCast[] {
    return [...this.sessions.values()].map((s) => {
      const t = s.targetTokenId ? this.token(s.targetTokenId) : null;
      return {
        id: s.id,
        icon: s.spell.icon,
        auto: s.spell.auto,
        heals: s.spell.heals,
        characterName: s.characterName,
        spellName: s.spell.name,
        color: s.color,
        step: s.step,
        rays: s.rays,
        rayIndex: s.rayIndex,
        targetName: s.targetName,
        targetHp: t && t.hpMax != null ? `${t.hpCurrent ?? t.hpMax}/${t.hpMax}${t.hpTemp ? ` +${t.hpTemp}` : ''}` : null,
        ac: s.ac,
        d20: s.d20,
        bonus: s.bonus,
        total: s.total,
        suggestion: s.suggestion,
        crit: s.crit,
        results: s.results,
        canUndo: s.undo.length > 0,
        damageType: s.dice.type,
      };
    });
  }

  /** Ce que la carte affiche. Pour la télé : seulement si le lanceur (et la cible) y sont visibles. */
  visuals(forPlayers: boolean): CastVisual[] {
    const visible = forPlayers ? new Set(toPlayerView(this.store.scene).tokens.map((t) => t.id)) : null;
    const out: CastVisual[] = [];
    for (const s of this.sessions.values()) {
      if (!['target', 'attack', 'validate', 'damage'].includes(s.step)) continue;
      if (visible && !visible.has(s.casterTokenId)) continue;
      const cellDistance = this.store.scene.grid.cellDistance || 1.5;
      const aim = s.step === 'target' ? null : s.targetTokenId;
      out.push({
        id: s.id,
        casterTokenId: s.casterTokenId,
        color: s.color,
        rangeCells: s.step === 'target' ? Math.floor((s.spell.rangeM ?? 0) / cellDistance) : 0,
        candidates:
          s.step === 'target'
            ? s.candidates.filter((c) => !visible || visible.has(c.tokenId)).map((c) => ({ letter: c.letter, tokenId: c.tokenId }))
            : [],
        aimTokenId: aim && (!visible || visible.has(aim)) ? aim : null,
        preloadUrl: s.spell.sprite?.url ?? null,
        banner:
          s.step === 'target'
            ? s.spell.kind === 'weapon'
              ? `⚔️ ${s.characterName} attaque avec ${s.spell.name}`
              : `✨ ${s.characterName} lance ${s.spell.name}${s.rays > 1 ? ` (rayon ${s.rayIndex + 1}/${s.rays})` : ''}`
            : s.step === 'attack'
              ? `🎲 ${s.characterName} lance son d20 !`
              : s.step === 'validate'
                ? `🎲 ${s.characterName} : ${s.total} !`
                : s.spell.heals
                  ? `💚 ${s.characterName} lance ses dés de soin !`
                  : s.spell.auto
                    ? `🎲 ${s.characterName} lance ses dés !`
                    : `💥 ${s.characterName} lance ses dégâts !`,
      });
    }
    return out;
  }

  // ---------------------------------------------------------------- outils
  private token(id: string): Token | undefined {
    return this.store.scene.tokens.find((t) => t.id === id);
  }

  private changed() {
    this.onChange?.();
  }

  /** Cibles possibles : visibles à la télé, à portée, hors lanceur ; la plus proche = A. */
  private computeCandidates(s: Session): Candidate[] {
    const scene = this.store.scene;
    const caster = this.token(s.casterTokenId);
    if (!caster) return [];
    const visibleIds = new Set(toPlayerView(scene).tokens.map((t) => t.id));
    const rangeCells = Math.floor((s.spell.rangeM ?? 0) / (scene.grid.cellDistance || 1.5));
    return scene.tokens
      .filter((t) => (t.id !== caster.id || s.spell.auto) && visibleIds.has(t.id))
      .map((t) => ({ t, d: tokenDistanceCells(scene.grid, caster, t) }))
      .filter(({ d }) => d <= rangeCells)
      .sort((a, b) => a.d - b.d)
      .slice(0, LETTERS.length)
      .map(({ t, d }, i) => ({
        letter: LETTERS[i],
        tokenId: t.id,
        name: t.name,
        imageUrl: t.imageUrl,
        color: t.color,
        distanceM: Math.round(d * scene.grid.cellDistance * 10) / 10,
      }));
  }

  private acOf(t: Token): number | null {
    if (t.creatureId) return this.db.getCreature(t.creatureId)?.ac ?? null;
    if (t.characterId) return this.db.getCharacter(t.characterId)?.ac ?? null;
    return null;
  }

  private clearTimer(s: Session) {
    if (s.timer) clearTimeout(s.timer);
    s.timer = null;
  }

  // ---------------------------------------------------------------- étapes (téléphone)
  start(character: Character, spellId: string) {
    const known = character.spells.find((sp) => sp.spellId === spellId);
    const spell = known && this.db.getSpell(spellId);
    if (!spell || !known?.castable) return this.onNotice?.(character.id, "Ce sort ne peut pas encore être lancé depuis le téléphone.");
    if (!spell.rangeM) return this.onNotice?.(character.id, "La portée de ce sort n'est pas renseignée.");
    this.begin(character, character.derived.spellAttack ?? 0, {
      kind: 'spell',
      name: spell.name,
      icon: '✨',
      rangeM: spell.rangeM,
      damage: spell.damage,
      fx: spell.fx === 'halo' ? 'halo' : spell.fx === 'epee' ? 'epee' : 'rayon',
      color: spell.fxColor || '#a259ff',
      startSoundUrl: spell.soundUrl ?? null,
      impactSoundUrl: spell.soundImpactUrl ?? null,
      rays: spell.rays,
      sprite: null,
      auto: spell.resolution === 'automatique',
      heals: spell.rollEffect === 'soins',
      extraBonus: spell.addAbilityMod && character.derived.spellAbility ? character.derived.mods[character.derived.spellAbility] : 0,
    });
  }

  /** Attaque au corps à corps avec une ligne « Attaques » de la fiche (bonus et dégâts tels qu'écrits). */
  startAttack(character: Character, attackId: string) {
    const atk = character.attacks.find((a) => a.id === attackId);
    if (!atk) return this.onNotice?.(character.id, "Cette attaque n'existe plus : rouvre ta fiche.");
    const bonus = Number(String(atk.attackBonus).replace(/\s/g, ''));
    const { meleeSoundId: soundId, meleeSprite } = this.db.getGmSettings();
    const sound = soundId ? this.db.listSounds().find((x) => x.id === soundId) : undefined;
    this.begin(character, Number.isFinite(bonus) ? bonus : 0, {
      kind: 'weapon',
      name: atk.name,
      icon: '⚔️',
      rangeM: MELEE_REACH_M,
      damage: atk.damage,
      fx: 'epee',
      color: '#e8e8f0',
      startSoundUrl: null,
      impactSoundUrl: sound?.url ?? null,
      rays: null,
      sprite: meleeSprite,
      auto: false,
      heals: false,
      extraBonus: 0,
    });
  }

  private begin(character: Character, attackBonus: number, spell: CastSource) {
    const notice = (m: string) => this.onNotice?.(character.id, m);
    const caster = this.store.scene.tokens.find((t) => t.characterId === character.id);
    if (!caster) return notice("Ton pion n'est pas sur la carte affichée : demande au MJ de le poser.");
    // Un seul sort à la fois : l'ancien (s'il en reste un) est remplacé.
    const old = this.session(character.id);
    if (old) this.remove(old);

    const s: Session = {
      id: crypto.randomUUID(),
      characterId: character.id,
      characterName: character.name,
      spell,
      color: spell.color,
      casterTokenId: caster.id,
      attackBonus,
      rays: raysForLevel(spell.rays, character.derived.level),
      rayIndex: 0,
      step: 'target',
      candidates: [],
      letter: null,
      targetTokenId: null,
      targetName: null,
      d20: null,
      bonus: 0,
      total: null,
      ac: null,
      suggestion: null,
      crit: false,
      dice: diceOf(spell),
      results: [],
      undo: [],
      phoneClosed: false,
      timer: null,
    };
    s.candidates = this.computeCandidates(s);
    this.sessions.set(s.id, s);
    // Son de lancement : quand le cercle de portée apparaît.
    if (spell.startSoundUrl) {
      this.onFx?.({ id: crypto.randomUUID(), kind: '', color: s.color, tokenId: caster.id, soundUrl: spell.startSoundUrl }, 'visual');
    }
    this.changed();
  }

  target(characterId: string, letter: string) {
    const s = this.session(characterId);
    if (!s || s.step !== 'target') return;
    // La carte a pu bouger depuis : on revérifie (visible, à portée).
    s.candidates = this.computeCandidates(s);
    const c = s.candidates.find((x) => x.letter === letter);
    if (!c) {
      this.onNotice?.(characterId, "Cette cible n'est plus disponible : choisis-en une autre.");
      return this.changed();
    }
    s.letter = c.letter;
    s.targetTokenId = c.tokenId;
    s.targetName = c.name;
    const t = this.token(c.tokenId);
    s.ac = t ? this.acOf(t) : null;
    // Jet de dé seulement (ex. Soins) : pas de jet d'attaque, on passe directement aux dés.
    s.step = s.spell.auto ? 'damage' : 'attack';
    this.changed();
  }

  attack(characterId: string, d20: number, bonus: number) {
    const s = this.session(characterId);
    if (!s || s.step !== 'attack') return;
    if (!Number.isInteger(d20) || d20 < 1 || d20 > 20) return this.onNotice?.(characterId, "Le d20 va de 1 à 20.");
    s.d20 = d20;
    s.bonus = Number.isInteger(bonus) && Math.abs(bonus) <= 20 ? bonus : 0;
    s.total = d20 + s.attackBonus + s.bonus;
    // Règles 5e : 20 naturel = touché (critique), 1 naturel = raté, sinon total contre CA.
    s.suggestion = d20 === 20 ? true : d20 === 1 ? false : s.ac != null ? s.total >= s.ac : null;
    s.step = 'validate';
    if (this.db.getGmSettings().autoAc && s.suggestion != null) this.applyResult(s, s.suggestion, true);
    else this.changed();
  }

  /** `rolled` = total des dés lancés ; le modificateur (« +1 ») est ajouté ici. */
  damage(characterId: string, rolled: number) {
    const s = this.session(characterId);
    if (!s || s.step !== 'damage') return;
    const min = s.dice.sides ? s.dice.count : 0;
    const max = s.dice.sides ? s.dice.count * s.dice.sides : 999;
    if (!Number.isInteger(rolled) || rolled < min || rolled > max) {
      // Valeur impossible avec ces dés : on le dit au joueur (sinon le bouton semble ne rien faire).
      return this.onNotice?.(characterId, s.dice.sides ? `Avec ${s.dice.count}d${s.dice.sides}, le total va de ${min} à ${max}.` : "Valeur de dégâts invalide.");
    }
    const total = Math.max(0, rolled + s.dice.bonus);
    const t = s.targetTokenId ? this.token(s.targetTokenId) : undefined;
    if (s.spell.auto && t) {
      // Pas de jet d'attaque : l'effet du sort (halo…) et son son partent quand les dés sont validés.
      const caster = this.token(s.casterTokenId);
      this.onFx?.(
        {
          id: crypto.randomUUID(),
          kind: s.spell.fx === 'epee' ? 'halo' : s.spell.fx,
          color: s.color,
          tokenId: t.id,
          fromTokenId: caster && caster.id !== t.id ? caster.id : undefined,
          outcome: 'hit',
          label: s.spell.name,
          soundUrl: s.spell.impactSoundUrl ?? s.spell.startSoundUrl,
        },
        'visual',
      );
    }
    if (s.spell.heals) {
      if (t && t.hpMax != null) {
        // Soins : on ne dépasse pas les PV max (les PV temporaires ne changent pas).
        s.undo.push({ tokenId: t.id, hpCurrent: t.hpCurrent, hpTemp: t.hpTemp });
        const cur = t.hpCurrent ?? t.hpMax;
        this.store.apply({ type: 'token/update', id: t.id, patch: { hpCurrent: Math.min(t.hpMax, cur + total) } });
        this.onStateChanged?.();
      }
      if (t) {
        this.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#5be37d', tokenId: t.id, label: `+${total}` }, 'damage');
      }
      s.results.push({
        letter: s.letter ?? '?', targetName: s.targetName ?? '?', d20: 0, total: 0, hit: true, crit: false, damage: total, heal: true,
      });
      return this.nextRay(s);
    }
    if (t && t.hpMax != null) {
      // Comme le bouton « − Dégâts » : les PV temporaires absorbent d'abord.
      s.undo.push({ tokenId: t.id, hpCurrent: t.hpCurrent, hpTemp: t.hpTemp });
      const cur = t.hpCurrent ?? t.hpMax;
      const temp = t.hpTemp ?? 0;
      const absorbed = Math.min(temp, total);
      this.store.apply({
        type: 'token/update',
        id: t.id,
        patch: { hpTemp: temp - absorbed, hpCurrent: Math.max(0, cur - (total - absorbed)) },
      });
      this.onStateChanged?.();
    }
    if (t) {
      this.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#ff5252', tokenId: t.id, label: `−${total}` }, 'damage');
    }
    s.results.push({
      letter: s.letter ?? '?', targetName: s.targetName ?? '?', d20: s.d20 ?? 0, total: s.total ?? 0, hit: true, crit: s.crit, damage: total,
    });
    this.nextRay(s);
  }

  /** Téléphone : annuler (avant le jet) ou fermer l'écran de fin. MJ : annuler n'importe quel sort. */
  cancel(characterId: string | null, castId?: string) {
    const s = castId ? this.sessions.get(castId) : characterId ? this.session(characterId) : undefined;
    if (!s) return;
    if (characterId && s.characterId !== characterId) return;
    if (s.step === 'done' && characterId) {
      s.phoneClosed = true; // le joueur a fermé ; la carte reste chez le MJ (annuler les dégâts…)
    } else if (characterId && !['target', 'attack'].includes(s.step) && !(s.spell.auto && s.step === 'damage')) {
      return; // après le jet, seul le MJ peut annuler
    } else this.remove(s);
    this.changed();
  }

  // ---------------------------------------------------------------- MJ
  /** Valider (ou corriger) : touché ou raté. */
  resolve(castId: string, hit: boolean) {
    const s = this.sessions.get(castId);
    if (!s || s.spell.auto) return;
    if (s.step === 'validate') return this.applyResult(s, hit, true);
    // Correction : un « touché » pas encore jeté en dégâts → raté ; un « raté » encore affiché → touché.
    if ((s.step === 'damage' && !hit) || (s.step === 'missed' && hit)) {
      this.clearTimer(s);
      if (s.step === 'missed') s.results.pop();
      this.applyResult(s, hit, false);
    }
  }

  undo(castId: string) {
    const s = this.sessions.get(castId);
    if (!s || s.undo.length === 0) return;
    for (const u of [...s.undo].reverse()) {
      if (this.token(u.tokenId)) {
        this.store.apply({ type: 'token/update', id: u.tokenId, patch: { hpCurrent: u.hpCurrent ?? null, hpTemp: u.hpTemp ?? 0 } });
      }
    }
    s.undo = [];
    s.results = s.results.map((r) => ({ ...r, damage: r.damage != null ? 0 : null }));
    this.onStateChanged?.();
    this.changed();
  }

  dismiss(castId: string) {
    const s = this.sessions.get(castId);
    if (s && s.step === 'done') this.remove(s);
    this.changed();
  }

  /** Changement de carte : les sorts en cours n'ont plus de sens. */
  cancelAll() {
    for (const s of [...this.sessions.values()]) if (s.step !== 'done') this.remove(s);
    this.changed();
  }

  private remove(s: Session) {
    this.clearTimer(s);
    this.sessions.delete(s.id);
  }

  // ---------------------------------------------------------------- enchaînement
  private applyResult(s: Session, hit: boolean, firstTime: boolean) {
    const caster = this.token(s.casterTokenId);
    if (s.targetTokenId) {
      // Le rayon part (touché ou raté) ; le son d'impact accompagne la validation du d20.
      this.onFx?.(
        {
          id: crypto.randomUUID(),
          kind: s.spell.fx,
          sprite: s.spell.sprite,
          color: s.color,
          tokenId: s.targetTokenId,
          fromTokenId: caster?.id,
          outcome: hit ? 'hit' : 'miss',
          label: s.spell.name,
          soundUrl: firstTime ? s.spell.impactSoundUrl : null,
        },
        'visual',
      );
    }
    if (hit) {
      s.crit = s.d20 === 20;
      const base = diceOf(s.spell);
      s.dice = { ...base, count: base.count * (s.crit ? 2 : 1) }; // critique : on lance deux fois plus de dés
      s.step = 'damage';
      this.changed();
    } else {
      s.crit = false;
      s.results.push({
        letter: s.letter ?? '?', targetName: s.targetName ?? '?', d20: s.d20 ?? 0, total: s.total ?? 0, hit: false, crit: false, damage: null,
      });
      s.step = 'missed';
      this.changed();
      s.timer = setTimeout(() => {
        s.timer = null;
        this.nextRay(s);
      }, MISS_PAUSE_MS);
    }
  }

  private nextRay(s: Session) {
    this.clearTimer(s);
    if (s.rayIndex + 1 < s.rays) {
      s.rayIndex++;
      Object.assign(s, { letter: null, targetTokenId: null, targetName: null, d20: null, bonus: 0, total: null, ac: null, suggestion: null, crit: false });
      s.dice = diceOf(s.spell);
      s.step = 'target';
      s.candidates = this.computeCandidates(s);
    } else {
      s.step = 'done';
      s.timer = setTimeout(() => {
        this.remove(s);
        this.changed();
      }, DONE_KEEP_MS);
    }
    this.changed();
  }
}
