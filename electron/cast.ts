import crypto from 'node:crypto';
import { tokenDistanceCells } from '../src/shared/geometry.js';
import { cantripDiceAt, parseDiceText } from '../src/shared/spellScaling.js';
import { abilityMod, FROM_CASTER, type AreaShape } from '../src/shared/types.js';
import { tokenInZone, zoneGeometry } from '../src/shared/geometry.js';
import type {
  Ability,
  CastCandidate,
  CastRayResult,
  CastSave,
  GmSaveTarget,
  CastStep,
  CastVisual,
  Character,
  FxEvent,
  FxKind,
  GmCast,
  PhoneCast,
  SpriteSheet,
  Token,
} from '../src/shared/types.js';
import type { ClassAction } from '../src/shared/classActions.js';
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
  fx: FxKind;
  color: string;
  startSoundUrl: string | null; // à l'ouverture du cercle de portée
  impactSoundUrl: string | null; // à la validation du d20
  rays: Record<string, number> | null;
  sprite: SpriteSheet | null; // animation image par image du coup
  auto: boolean; // jet de dé seulement : pas de jet d'attaque (ex. Soins)
  heals: boolean; // le jet rend des PV au lieu d'en retirer
  extraBonus: number; // ajouté au jet de dés (modificateur d'incantation)
  /** Sort à jet de sauvegarde de la cible (null = attaque ou jet de dé seulement). */
  save: { ability: Ability; dc: number; onSuccess: 'moitie' | 'aucun'; areaRadiusM: number | null; areaShape: AreaShape } | null;
  level: number; // niveau du sort (0 = sort mineur, ou arme)
  cantripDice: Record<string, string> | null; // sort mineur : dés selon le niveau du personnage
  upcastDice: string; // dés en plus par niveau d'emplacement
  upcastTargets: number; // cibles / rayons en plus par niveau d'emplacement
  casterLevel: number; // niveau du personnage (sorts mineurs)
  slotChoices: number[]; // niveaux d'emplacement possibles (vide = sort mineur ou arme)
  // Aptitudes de classe (src/shared/classActions.ts)
  noSelf?: boolean; // « une autre créature » : le lanceur n'est pas proposé
  onlyUndead?: boolean; // zone : seuls les Morts-vivants (Renvoi des morts-vivants)
  failStates?: string[]; // états posés sur une cible qui rate son jet de sauvegarde
  resourceKey?: string; // ressource dépensée au lancement, rendue si on annule avant tout résultat
  resourceCost?: number; // points dépensés (1 par défaut ; Décharge élémentaire : 2)
  bardicDie?: string; // Inspiration bardique : dé donné à la cible
}

/** Une créature qui fait son jet de sauvegarde (ses PV sont lus au moment d'afficher). */
type SaveTarget = Omit<GmSaveTarget, 'hp'>;
/** Le jet de sauvegarde en cours : une seule cible, ou toutes les créatures de la zone. */
type SessionSave = Omit<CastSave, 'targets'> & { targets: SaveTarget[] };

const ABILITY_NAMES: Record<Ability, string> = {
  str: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme',
};

/**
 * Dés du sort ou de l'arme (sort mineur et niveau d'emplacement compris), avec le modificateur s'il s'ajoute.
 * La montée en puissance vient des colonnes du sort (cantrip_dice, upcast_dice), et non plus du texte.
 */
function diceOf(src: CastSource, slotLevel: number | null) {
  const d = parseDice(src.damage);
  if (d.sides && src.level === 0) {
    // Sort mineur : les dés montent avec le niveau du personnage (MdJ 2024 p. 246, 340).
    const c = cantripDiceAt(src.cantripDice, src.casterLevel);
    if (c) Object.assign(d, c);
  }
  const up = parseDiceText(src.upcastDice);
  // Des dés d'une autre taille que ceux des dégâts ne s'ajoutent pas (l'appli ne lance qu'une sorte de dé).
  if (d.sides && up && up.sides === d.sides && slotLevel != null && slotLevel > src.level) {
    // Emplacement de niveau supérieur : le sort est de ce niveau et gagne les dés de sa description (MdJ 2024 p. 236).
    d.count += up.count * (slotLevel - src.level);
  }
  return { ...d, bonus: d.bonus + src.extraBonus };
}

/** Rayons / cibles : selon le niveau du personnage, + les cibles en plus par niveau d'emplacement (MdJ 2024 p. 236). */
function raysFor(src: CastSource, slotLevel: number | null): number {
  const extra = slotLevel != null && slotLevel > src.level ? src.upcastTargets * (slotLevel - src.level) : 0;
  return Math.min(10, raysForLevel(src.rays, src.casterLevel) + extra);
}

/**
 * Niveaux d'emplacement possibles : ceux de la fiche, au moins égaux au niveau du sort (MdJ 2024 p. 235).
 * Fiche sans emplacement de ce niveau ou plus : le niveau du sort seul.
 */
function slotLevelsFor(character: Character, spellLevel: number): number[] {
  const own = character.spellSlots.filter((x) => x.max > 0 && x.level >= spellLevel && x.level <= 9).map((x) => x.level);
  const levels = [...new Set(own)].sort((a, b) => a - b);
  return levels.length ? levels : [spellLevel];
}

/** « 3d10 foudre », « 2d8 + 3 » */
function diceText(d: { count: number; sides: number; bonus: number; type: string }) {
  if (!d.sides) return d.type || '—';
  return `${d.count}d${d.sides}${d.bonus ? ` ${d.bonus > 0 ? '+' : '−'} ${Math.abs(d.bonus)}` : ''}${d.type ? ` ${d.type}` : ''}`;
}

/** Allonge d'une arme de corps à corps (5e) : 1,50 m, les cases adjacentes. */
const MELEE_REACH_M = 1.5;

/**
 * Portée d'une ligne d'attaque d'après ses notes (MdJ 2024 p. 213-214) : « portée 24/96 » (Munitions, Lancer) → jusqu'à la
 * portée longue (au-delà de la portée normale, Désavantage : rappelé, pas appliqué) ; Allonge : 3 m ; sinon 1,50 m.
 */
function attackRangeM(notes: string): number {
  const m = /port[ée]e\s+(\d+(?:,\d+)?)\s*\/\s*(\d+(?:,\d+)?)/i.exec(notes);
  if (m) return Number(m[2].replace(',', '.'));
  return /allonge/i.test(notes) ? MELEE_REACH_M + 1.5 : MELEE_REACH_M;
}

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
  save: SessionSave | null; // jet de sauvegarde en cours (sorts « sauvegarde »)
  saveFxDone: boolean; // l'effet du sort est parti (une fois les jets de sauvegarde tous tranchés)
  rayResultsStart: number; // résultats déjà notés avant ce rayon (pour corriger)
  slotLevel: number | null; // niveau de l'emplacement dépensé (null = sort mineur ou arme)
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
  /** Une aptitude annulée avant tout résultat : l'utilisation dépensée est rendue. */
  onRefund: ((characterId: string, resourceKey: string, amount: number) => void) | null = null;
  /** Inspiration bardique donnée à un pion (MdJ 2024 p. 59). */
  onBardic: ((fromCharacterId: string, fromName: string, tokenId: string, die: string) => void) | null = null;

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
      // Sort de zone : forme et taille, dès le choix de la cible (pour l'explication sur le téléphone)
      zone: s.spell.save?.areaRadiusM ? { shape: s.spell.save.areaShape, sizeM: s.spell.save.areaRadiusM } : null,
      // Le téléphone ne voit pas le bonus des cibles.
      save: s.save
        ? {
            ability: s.save.ability, dc: s.save.dc, onSuccess: s.save.onSuccess, areaRadiusM: s.save.areaRadiusM, areaShape: s.save.areaShape,
            targets: s.save.targets.map((x) => ({ tokenId: x.tokenId, name: x.name, success: x.success })),
          }
        : null,
      spellLevel: s.spell.level,
      slotLevel: s.slotLevel,
      // Choix de l'emplacement : avant la première cible seulement.
      slotChoices: s.step === 'target' && s.rayIndex === 0 && s.spell.slotChoices.length > 1 ? s.spell.slotChoices : [],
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
        targetHp: t ? this.hpText(t.id) : null,
        ac: s.ac,
        d20: s.d20,
        bonus: s.bonus,
        total: s.total,
        suggestion: s.suggestion,
        crit: s.crit,
        results: s.results,
        canUndo: s.undo.length > 0,
        damageType: s.dice.type,
        save: s.save ? { ...s.save, targets: s.save.targets.map((x) => ({ ...x, hp: this.hpText(x.tokenId) })) } : null,
        slotLevel: s.slotLevel,
        dice: diceText(s.dice),
      };
    });
  }

  /** Ce que la carte affiche. Pour la télé : seulement si le lanceur (et la cible) y sont visibles. */
  visuals(forPlayers: boolean): CastVisual[] {
    const visible = forPlayers ? new Set(toPlayerView(this.store.scene).tokens.map((t) => t.id)) : null;
    const out: CastVisual[] = [];
    for (const s of this.sessions.values()) {
      if (!['target', 'attack', 'validate', 'save', 'damage'].includes(s.step)) continue;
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
        zone:
          s.save?.areaRadiusM && s.targetTokenId && ['save', 'damage'].includes(s.step) && (!visible || visible.has(s.targetTokenId))
            ? {
                centerTokenId: s.targetTokenId,
                casterTokenId: s.casterTokenId,
                radiusCells: s.save.areaRadiusM / cellDistance, // rayon, arête ou longueur selon la forme
                shape: s.save.areaShape,
              }
            : null,
        preloadUrl: s.spell.sprite?.url ?? null,
        banner:
          s.step === 'target'
            ? s.spell.kind === 'weapon'
              ? `⚔️ ${s.characterName} attaque avec ${s.spell.name}`
              : `✨ ${s.characterName} lance ${s.spell.name}${s.rays > 1 ? ` (${s.spell.auto ? 'cible' : 'rayon'} ${s.rayIndex + 1}/${s.rays})` : ''}`
            : s.step === 'attack'
              ? `🎲 ${s.characterName} lance son d20 !`
              : s.step === 'validate'
                ? `🎲 ${s.characterName} : ${s.total} !`
                : s.step === 'save' && s.save
                  ? s.save.targets.length > 1
                    ? `🛡️ ${s.save.targets.length} créatures : jet de sauvegarde de ${ABILITY_NAMES[s.save.ability]} (DD ${s.save.dc})`
                    : `🛡️ ${s.targetName ?? 'La cible'} : jet de sauvegarde de ${ABILITY_NAMES[s.save.ability]} (DD ${s.save.dc})`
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

  /** « 9/9 », « 9/9 +3 » (PV temporaires) ; null si le pion n'a pas de PV. */
  private hpText(tokenId: string): string | null {
    const t = this.token(tokenId);
    return t && t.hpMax != null ? `${t.hpCurrent ?? t.hpMax}/${t.hpMax}${t.hpTemp ? ` +${t.hpTemp}` : ''}` : null;
  }

  /**
   * Créatures prises dans la zone d'un sort (forme et origine : voir zoneGeometry).
   * MdJ 2024 p. 375 : l'origine d'une Sphère est dans la zone (le lanceur y est compris s'il s'y trouve) ;
   * p. 364-365 : l'origine d'un Cône, d'un Cube ou d'une Émanation n'y est pas (le lanceur est exclu).
   * Interprétation (pas dans le livre) : une créature est dans la zone si une partie de sa case l'est ;
   * seules les créatures visibles à la télé sont comptées (le MJ peut retirer une créature de la liste).
   */
  private tokensInZone(caster: Token, target: Token, sizeM: number, shape: AreaShape): Token[] {
    const scene = this.store.scene;
    const g = scene.grid;
    const zone = zoneGeometry(g, shape, sizeM / (g.cellDistance || 1.5), caster, target);
    const visibleIds = new Set(toPlayerView(scene).tokens.map((t) => t.id));
    const fromCaster = FROM_CASTER.includes(shape);
    return scene.tokens
      .filter((t) => visibleIds.has(t.id))
      .filter((t) => !(fromCaster && t.id === caster.id))
      .filter((t) => tokenInZone(g, zone, t))
      .sort((a, b) => (a.id === target.id ? -1 : b.id === target.id ? 1 : 0));
  }

  private saveTarget(t: Token, ab: Ability): SaveTarget {
    return { tokenId: t.id, name: t.name, success: null, bonus: this.saveBonusOf(t, ab), d20: null, total: null, isPc: !!t.characterId };
  }

  /** Jet de sauvegarde lancé par l'appli : d20 + bonus ; réussi si le total égale ou dépasse le DD (MdJ 2024 p. 10). */
  private rollFor(x: SaveTarget, dc: number) {
    x.d20 = crypto.randomInt(1, 21);
    x.total = x.d20 + (x.bonus ?? 0);
    x.success = x.total >= dc;
  }

  /** Cibles possibles : visibles à la télé, à portée, hors lanceur ; la plus proche = A. */
  private computeCandidates(s: Session): Candidate[] {
    const scene = this.store.scene;
    const caster = this.token(s.casterTokenId);
    if (!caster) return [];
    const visibleIds = new Set(toPlayerView(scene).tokens.map((t) => t.id));
    const rangeCells = Math.floor((s.spell.rangeM ?? 0) / (scene.grid.cellDistance || 1.5));
    // Cône, Ligne, Cube depuis le lanceur : la créature choisie donne seulement la DIRECTION ; la zone garde sa
    // longueur. Elle peut donc être plus loin que la zone (sinon, personne à moins de 4,50 m = pas de Souffle en Cône).
    const sv = s.spell.save;
    const directionOnly = !!sv?.areaRadiusM && FROM_CASTER.includes(sv.areaShape) && sv.areaShape !== 'emanation';
    return scene.tokens
      // Émanation : la zone part de soi, seul le lanceur est proposé.
      .filter((t) => (s.spell.save?.areaRadiusM && s.spell.save.areaShape === 'emanation' ? t.id === caster.id : t.id !== caster.id || (s.spell.auto && !s.spell.noSelf)))
      .filter((t) => visibleIds.has(t.id))
      .map((t) => ({ t, d: tokenDistanceCells(scene.grid, caster, t) }))
      .filter(({ d }) => directionOnly || d <= rangeCells)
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

  /** Bonus au jet de sauvegarde de la cible (sa fiche : bestiaire ou personnage). null = inconnu. */
  private saveBonusOf(t: Token, ab: Ability): number | null {
    if (t.creatureId) {
      const c = this.db.getCreature(t.creatureId);
      return c ? (c.saves[ab] ?? abilityMod(c.abilities[ab])) : null;
    }
    if (t.characterId) return this.db.getCharacter(t.characterId)?.derived.saves[ab] ?? null;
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
    const isSave = spell.resolution === 'sauvegarde' && !!spell.saveAbility;
    // Zone qui part du lanceur (Cône, Cube, Émanation) : on vise dans la longueur de la zone (portée « personnelle »).
    const fromCaster = isSave && !!spell.areaRadiusM && FROM_CASTER.includes(spell.areaShape);
    const rangeM = fromCaster ? spell.areaRadiusM! : spell.rangeM;
    if (!rangeM) return this.onNotice?.(character.id, "La portée de ce sort n'est pas renseignée.");
    // Sort d'espèce : la caractéristique choisie pour le trait (MdJ 2024 p. 189, 190, 197) ; sinon celle de la classe.
    const d = character.derived;
    const ability = known.grantedBy ? known.ability ?? null : d.spellAbility;
    // Sorcellerie innée (MdJ 2024 p. 92) : DD des sorts d'Ensorceleur +1 (interprétation : sorts de la classe et de la sous-classe, pas ceux d'une espèce ou d'un don)
    const innate = character.innateSorcery && (!known.grantedBy || known.grantedBy.startsWith('Ensorceleur')) && ability === 'cha' ? 1 : 0;
    const saveDc = ability ? 8 + d.proficiencyBonus + d.mods[ability] + innate : null;
    const spellAttack = ability ? d.proficiencyBonus + d.mods[ability] : null;
    if (isSave && saveDc == null) {
      return this.onNotice?.(character.id, "Ton DD de sauvegarde des sorts est inconnu : choisis ta caractéristique d'incantation sur ta fiche.");
    }
    this.begin(character, spellAttack ?? 0, {
      kind: 'spell',
      name: spell.name,
      icon: '✨',
      rangeM,
      damage: spell.damage,
      // Effet choisi pour le sort ; sinon un rayon pour une attaque, un halo sur la cible pour le reste.
      fx: spell.fx || (isSave || spell.resolution === 'automatique' ? 'halo' : 'rayon'),
      color: spell.fxColor || '#a259ff',
      startSoundUrl: spell.soundUrl ?? null,
      impactSoundUrl: spell.soundImpactUrl ?? null,
      rays: spell.rays,
      sprite: null,
      auto: spell.resolution === 'automatique',
      heals: spell.rollEffect === 'soins',
      extraBonus: spell.addAbilityMod && ability ? d.mods[ability] : 0,
      save: isSave
        ? { ability: spell.saveAbility as Ability, dc: saveDc!, onSuccess: spell.saveSuccess, areaRadiusM: spell.areaRadiusM, areaShape: spell.areaShape }
        : null,
      level: spell.level,
      cantripDice: spell.cantripDice,
      upcastDice: spell.upcastDice,
      upcastTargets: spell.upcastTargets,
      casterLevel: character.derived.level,
      // On dépense un emplacement au moins égal au niveau du sort (MdJ 2024 p. 235) : ceux de la fiche.
      slotChoices: spell.level === 0 ? [] : slotLevelsFor(character, spell.level),
    });
  }

  /**
   * Trait d'espèce à zone (Souffle du drakéide, MdJ 2024 p. 187) : forme choisie à chaque fois, jet de sauvegarde des
   * créatures dans la zone, dégâts du niveau actuel. Les utilisations (bonus de maîtrise / Repos long) ne sont pas
   * décomptées par l'appli.
   */
  startRaceAction(character: Character, traitId: string, shape: AreaShape) {
    const action = character.raceActions.find((a) => a.traitId === traitId);
    const form = action?.shapes.find((s) => s.shape === shape);
    if (!action || !form) return this.onNotice?.(character.id, "Ce trait d'espèce n'est pas disponible : rouvre ta fiche.");
    // Effet visuel d'après le type de dégâts (choix de l'appli, pas dans le livre)
    const type = action.damage.split(' ').slice(1).join(' ');
    const look: Record<string, [FxKind, string]> = {
      feu: ['explosion', '#ff6a1a'],
      froid: ['halo', '#9fdcff'],
      foudre: ['foudre', '#7db8ff'],
      acide: ['acide', '#9be04a'],
      poison: ['acide', '#5fbf3a'],
    };
    const [fx, color] = look[type] ?? ['halo', '#ffb347'];
    this.begin(character, 0, {
      kind: 'spell',
      name: action.name,
      icon: '🐉',
      rangeM: form.m, // on vise dans la longueur de la zone
      damage: action.damage, // dés du niveau actuel (calculés par la fiche)
      fx,
      color,
      startSoundUrl: null,
      impactSoundUrl: null,
      rays: null,
      sprite: null,
      auto: false,
      heals: false,
      extraBonus: 0,
      save: { ability: action.save, dc: action.dc, onSuccess: action.onSuccess, areaRadiusM: form.m, areaShape: form.shape },
      level: 0,
      cantripDice: null,
      upcastDice: '',
      upcastTargets: 0,
      casterLevel: character.derived.level,
      slotChoices: [],
    });
  }

  /**
   * Aptitude de classe lancée comme un sort (Conduit divin…, src/shared/classActions.ts). Renvoie false si elle n'a pas
   * pu commencer (pion absent de la carte) : le serveur ne dépense alors rien.
   */
  startClassAction(character: Character, a: ClassAction): boolean {
    return this.begin(character, a.attackBonus ?? 0, {
      kind: a.attackBonus != null ? 'weapon' : 'spell',
      name: a.name,
      icon: a.attackBonus != null ? '👊' : '✝️',
      rangeM: a.rangeM,
      damage: a.damage,
      fx: a.fx,
      color: a.color,
      startSoundUrl: null,
      impactSoundUrl: null,
      rays: a.rays && a.rays > 1 ? { '1': a.rays } : null,
      sprite: null,
      auto: a.auto,
      heals: a.heals,
      extraBonus: a.extraBonus,
      save: a.save,
      level: 0,
      cantripDice: null,
      upcastDice: '',
      upcastTargets: 0,
      casterLevel: character.derived.level,
      slotChoices: [],
      noSelf: a.noSelf,
      onlyUndead: a.onlyUndead,
      failStates: a.failStates,
      resourceKey: a.resourceKey,
      resourceCost: a.cost ?? 1,
      bardicDie: a.bardicDie,
    });
  }

  /** Attaque au corps à corps avec une ligne « Attaques » de la fiche (bonus et dégâts tels qu'écrits). */
  startAttack(character: Character, attackId: string) {
    // Sous Forme sauvage : les attaques de la Bête (MdJ 2024 p. 80 : son profil de jeu remplace celui du Druide)
    const atk = character.wildShape
      ? character.derived.wildShape?.attacks.find((a) => a.id === attackId)
      : character.attacks.find((a) => a.id === attackId);
    if (!atk) return this.onNotice?.(character.id, "Cette attaque n'existe plus : rouvre ta fiche.");
    const bonus = Number(String(atk.attackBonus).replace(/\s/g, ''));
    const { meleeSoundId: soundId, meleeSprite } = this.db.getGmSettings();
    const sound = soundId ? this.db.listSounds().find((x) => x.id === soundId) : undefined;
    this.begin(character, Number.isFinite(bonus) ? bonus : 0, {
      kind: 'weapon',
      name: atk.name,
      icon: '⚔️',
      rangeM: attackRangeM(atk.notes),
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
      save: null,
      level: 0,
      cantripDice: null,
      upcastDice: '',
      upcastTargets: 0,
      casterLevel: character.derived.level,
      slotChoices: [],
    });
  }

  private begin(character: Character, attackBonus: number, spell: CastSource): boolean {
    const notice = (m: string) => this.onNotice?.(character.id, m);
    const caster = this.store.scene.tokens.find((t) => t.characterId === character.id);
    if (!caster) {
      notice("Ton pion n'est pas sur la carte affichée : demande au MJ de le poser.");
      return false;
    }
    // Un seul sort à la fois : l'ancien (s'il en reste un) est remplacé.
    const old = this.session(character.id);
    if (old) {
      this.remove(old);
      if (old.spell.resourceKey && old.results.length === 0 && old.step !== 'done') this.onRefund?.(old.characterId, old.spell.resourceKey, old.spell.resourceCost ?? 1);
    }

    const s: Session = {
      id: crypto.randomUUID(),
      characterId: character.id,
      characterName: character.name,
      spell,
      color: spell.color,
      casterTokenId: caster.id,
      attackBonus,
      rays: raysFor(spell, spell.slotChoices[0] ?? null),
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
      dice: diceOf(spell, spell.slotChoices[0] ?? null),
      results: [],
      undo: [],
      phoneClosed: false,
      timer: null,
      save: null,
      saveFxDone: false,
      rayResultsStart: 0,
      slotLevel: spell.slotChoices[0] ?? null,
    };
    s.candidates = this.computeCandidates(s);
    this.sessions.set(s.id, s);
    // Son de lancement : quand le cercle de portée apparaît.
    if (spell.startSoundUrl) {
      this.onFx?.({ id: crypto.randomUUID(), kind: '', color: s.color, tokenId: caster.id, soundUrl: spell.startSoundUrl }, 'visual');
    }
    this.changed();
    return true;
  }

  /** Niveau de l'emplacement dépensé (avant la première cible). */
  slot(characterId: string, level: number) {
    const s = this.session(characterId);
    if (!s || s.step !== 'target' || s.rayIndex !== 0 || !s.spell.slotChoices.includes(level)) return;
    s.slotLevel = level;
    s.dice = diceOf(s.spell, s.slotLevel);
    s.rays = raysFor(s.spell, s.slotLevel); // ex. projectile magique : un trait de plus par niveau (MdJ 2024 p. 320)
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
    // Sort à jet de sauvegarde : c'est la cible qui lance (le MJ tranche, ou l'appli lance pour lui).
    if (s.spell.save && t) {
      const sv = s.spell.save;
      const caster = this.token(s.casterTokenId) ?? t;
      let inZone = sv.areaRadiusM ? this.tokensInZone(caster, t, sv.areaRadiusM, sv.areaShape) : [t];
      // Renvoi des morts-vivants (MdJ 2024 p. 70) : seuls les Morts-vivants. Interprétation (pas dans le livre) :
      // un pion sans statblock garde sa place (type inconnu), le MJ retire ceux qui n'en sont pas ; jamais un PJ.
      if (s.spell.onlyUndead) {
        inZone = inZone.filter((x) => {
          if (x.characterId) return false;
          const cr = x.creatureId ? this.db.getCreature(x.creatureId) : null;
          return !cr || /mort[- ]vivant/i.test(cr.creatureType);
        });
        if (!inZone.length) this.onNotice?.(s.characterId, 'Aucun Mort-vivant visible dans la zone.');
      }
      s.save = { ...sv, targets: inZone.map((x) => this.saveTarget(x, sv.ability)) };
      s.saveFxDone = false;
      s.rayResultsStart = s.results.length;
      s.step = 'save';
      // Réglage « automatique » : l'appli lance le jet des monstres (un personnage joueur lance lui-même).
      if (this.db.getGmSettings().autoAc) {
        for (const x of s.save.targets) if (x.bonus != null && !x.isPc) this.rollFor(x, sv.dc);
      }
      return this.afterSave(s);
    }
    // Sort sans dés (ex. Aide, Armure du mage) : l'effet part sur la cible, rien à lancer.
    if (s.spell.auto && !s.spell.damage.trim() && t) {
      this.onFx?.(
        {
          id: crypto.randomUUID(),
          kind: s.spell.fx === 'epee' ? 'halo' : s.spell.fx,
          color: s.color,
          tokenId: t.id,
          fromTokenId: s.casterTokenId !== t.id ? s.casterTokenId : undefined,
          outcome: 'hit',
          label: s.spell.name,
          soundUrl: s.spell.impactSoundUrl ?? s.spell.startSoundUrl,
        },
        'visual',
      );
      if (s.spell.bardicDie) this.onBardic?.(s.characterId, s.characterName, t.id, s.spell.bardicDie);
      s.results.push({ letter: s.letter ?? '?', targetName: s.targetName ?? '?', d20: 0, total: 0, hit: true, crit: false, damage: null, applied: true });
      return this.nextRay(s);
    }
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
    if (s.save) return this.saveDamage(s, total);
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

  /** Une cible prend-elle des dégâts ? Pas si elle a réussi et que la réussite annule tout (ou si le sort n'a pas de dés). */
  private takesDamage(s: Session, x: SaveTarget) {
    return !(x.success && (s.save!.onSuccess === 'aucun' || !s.spell.damage.trim()));
  }

  /**
   * Dégâts d'un sort à jet de sauvegarde : un seul jet pour toutes les cibles (MdJ 2024 p. 28, « Dégâts contre
   * plusieurs cibles ») ; une cible qui a réussi subit la moitié, arrondie à l'inférieur (p. 28, « Réduction de moitié »).
   */
  /** États posés sur chaque cible qui a raté son jet (Renvoi des morts-vivants : Effrayé et Neutralisé, MdJ 2024 p. 70). */
  private applyFailStates(s: Session) {
    const states = s.spell.failStates ?? [];
    if (!states.length || !s.save) return;
    for (const x of s.save.targets) {
      const t = this.token(x.tokenId);
      if (!t || x.success) continue;
      const conditions = [...new Set([...(t.conditions ?? []), ...states])];
      this.store.apply({ type: 'token/update', id: t.id, patch: { conditions } });
    }
    this.onStateChanged?.();
  }

  private saveDamage(s: Session, full: number) {
    const sv = s.save!;
    this.applyFailStates(s);
    for (const x of sv.targets) {
      if (!this.takesDamage(s, x)) continue;
      const dmg = x.success ? Math.floor(full / 2) : full;
      const t = this.token(x.tokenId);
      if (t && t.hpMax != null) {
        // Comme le bouton « − Dégâts » : les PV temporaires absorbent d'abord.
        s.undo.push({ tokenId: t.id, hpCurrent: t.hpCurrent, hpTemp: t.hpTemp });
        const cur = t.hpCurrent ?? t.hpMax;
        const temp = t.hpTemp ?? 0;
        const absorbed = Math.min(temp, dmg);
        this.store.apply({ type: 'token/update', id: t.id, patch: { hpTemp: temp - absorbed, hpCurrent: Math.max(0, cur - (dmg - absorbed)) } });
      }
      if (t) this.onFx?.({ id: crypto.randomUUID(), kind: 'degats', color: '#ff5252', tokenId: t.id, label: `−${dmg}` }, 'damage');
      s.results.push(this.saveResult(s, x, dmg));
    }
    for (const x of sv.targets) if (!this.takesDamage(s, x)) s.results.push(this.saveResult(s, x, null));
    this.onStateChanged?.();
    this.nextRay(s);
  }

  private saveResult(s: Session, x: SaveTarget, damage: number | null): CastRayResult {
    const sv = s.save!;
    return {
      letter: x.tokenId === s.targetTokenId ? (s.letter ?? '?') : '', targetName: x.name, d20: 0, total: 0,
      hit: !x.success, crit: false, damage,
      save: { ability: sv.ability, dc: sv.dc, total: x.total, success: !!x.success },
    };
  }

  /** Téléphone : annuler (avant le jet) ou fermer l'écran de fin. MJ : annuler n'importe quel sort. */
  cancel(characterId: string | null, castId?: string) {
    const s = castId ? this.sessions.get(castId) : characterId ? this.session(characterId) : undefined;
    if (!s) return;
    if (characterId && s.characterId !== characterId) return;
    if (s.step === 'done' && characterId) {
      s.phoneClosed = true; // le joueur a fermé ; la carte reste chez le MJ (annuler les dégâts…)
    } else if (characterId && !['target', 'attack', 'save'].includes(s.step) && !(s.spell.auto && s.step === 'damage')) {
      return; // après le jet, seul le MJ peut annuler
    } else {
      this.remove(s);
      // Aptitude annulée avant tout résultat : son utilisation est rendue.
      if (s.spell.resourceKey && s.results.length === 0 && s.step !== 'done') this.onRefund?.(s.characterId, s.spell.resourceKey, s.spell.resourceCost ?? 1);
    }
    this.changed();
  }

  // ---------------------------------------------------------------- MJ
  /** Valider (ou corriger) : touché ou raté. */
  resolve(castId: string, hit: boolean) {
    const s = this.sessions.get(castId);
    if (!s || s.spell.auto || s.spell.save) return;
    if (s.step === 'validate') return this.applyResult(s, hit, true);
    // Correction : un « touché » pas encore jeté en dégâts → raté ; un « raté » encore affiché → touché.
    if ((s.step === 'damage' && !hit) || (s.step === 'missed' && hit)) {
      this.clearTimer(s);
      if (s.step === 'missed') s.results.pop();
      this.applyResult(s, hit, false);
    }
  }

  /** L'appli lance les jets de sauvegarde encore en attente (bonus inconnu : +0). */
  rollSave(castId: string) {
    const s = this.sessions.get(castId);
    if (!s || s.step !== 'save' || !s.save) return;
    for (const x of s.save.targets) if (x.success == null) this.rollFor(x, s.save.dc);
    this.afterSave(s);
  }

  /** Le MJ tranche (ou corrige) le jet de sauvegarde d'une cible, tant que les dégâts ne sont pas jetés. */
  resolveSave(castId: string, tokenId: string, success: boolean) {
    const s = this.sessions.get(castId);
    const x = s?.save?.targets.find((t) => t.tokenId === tokenId);
    if (!s || !x || !['save', 'damage', 'missed'].includes(s.step)) return;
    x.success = success;
    if (s.step === 'missed') {
      // Toutes les cibles avaient réussi : on revient sur ce rayon.
      this.clearTimer(s);
      s.results.length = s.rayResultsStart;
    }
    this.afterSave(s);
  }

  /** Retirer une créature de la zone (avant les jets : le MJ juge qu'elle n'y est pas). */
  removeSaveTarget(castId: string, tokenId: string) {
    const s = this.sessions.get(castId);
    if (!s?.save || s.step !== 'save' || s.save.targets.length < 2) return;
    s.save.targets = s.save.targets.filter((x) => x.tokenId !== tokenId);
    this.afterSave(s);
  }

  /** Après chaque jet tranché : tant qu'il en manque, on attend ; ensuite l'effet part et on passe aux dégâts. */
  private afterSave(s: Session) {
    const sv = s.save;
    if (!sv) return;
    if (sv.targets.some((x) => x.success == null)) return this.changed();
    if (!s.saveFxDone) {
      // L'effet du sort part sur chaque cible : il « touche » sauf si sa réussite annule tout.
      s.saveFxDone = true;
      sv.targets.forEach((x, i) =>
        this.onFx?.(
          {
            id: crypto.randomUUID(),
            kind: s.spell.fx,
            color: s.color,
            tokenId: x.tokenId,
            fromTokenId: this.token(s.casterTokenId)?.id,
            outcome: this.takesDamage(s, x) ? 'hit' : 'miss',
            label: i === 0 ? s.spell.name : undefined,
            soundUrl: i === 0 ? s.spell.impactSoundUrl : null,
          },
          'visual',
        ),
      );
    }
    this.clearTimer(s);
    s.results.length = s.rayResultsStart;
    if (!s.spell.damage.trim()) {
      // Sort sans dés (ex. Injonction) : seule la sauvegarde compte ; le MJ applique l'effet.
      this.applyFailStates(s);
      for (const x of sv.targets) s.results.push(this.saveResult(s, x, null));
      return this.nextRay(s);
    }
    if (!sv.targets.some((x) => this.takesDamage(s, x))) {
      // Tout le monde a réussi et la réussite annule tout : pause (le MJ peut encore corriger), puis suite.
      for (const x of sv.targets) s.results.push(this.saveResult(s, x, null));
      s.step = 'missed';
      this.changed();
      s.timer = setTimeout(() => {
        s.timer = null;
        this.nextRay(s);
      }, MISS_PAUSE_MS);
      return;
    }
    s.dice = diceOf(s.spell, s.slotLevel);
    s.step = 'damage';
    this.changed();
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
      const base = diceOf(s.spell, s.slotLevel);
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
      Object.assign(s, { letter: null, targetTokenId: null, targetName: null, d20: null, bonus: 0, total: null, ac: null, suggestion: null, crit: false, save: null });
      s.dice = diceOf(s.spell, s.slotLevel);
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
