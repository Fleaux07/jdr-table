// Bestiaire : lecture des actions d'un bloc de statistiques (attaques, jets de sauvegarde), dés, résistances,
// et import / export des fiches de créatures (compendium des monstres).
//
// Les blocs de la base suivent deux écritures :
// - SRD 5.1 (2014) : « Attaque au corps à corps avec une arme : +4 pour toucher, allonge 1,50 m, une cible. Touché : 5 (1d6 + 2) dégâts tranchants. »
// - MdJ 2024 (annexe B) : « Corps à corps : +4, allonge 1,50 m. Touché : 5 (1d6 + 2) dégâts perforants. »
// Les jets d'attaque, coups critiques et résistances suivent le MdJ 2024 (p. 12, 27, 28, 364).

import type { Ability, Creature, CreatureKind, CreatureSize, NamedText, Speed } from './types';

export type CreatureInput = Omit<Creature, 'id'>;

export const EMPTY_CREATURE: CreatureInput = {
  name: '',
  kind: 'monster',
  size: 'medium',
  creatureType: '',
  alignment: '',
  ac: 10,
  acNote: '',
  hpMax: 1,
  hitDice: '',
  speed: { walk: 9 },
  abilities: { str: 10, dex: 10, con: 10, int: 10, wis: 10, cha: 10 },
  saves: {},
  skills: {},
  damageVulnerabilities: '',
  damageResistances: '',
  damageImmunities: '',
  conditionImmunities: '',
  senses: '',
  passivePerception: 10,
  languages: '',
  cr: '0',
  xp: 0,
  proficiencyBonus: 2,
  classLevel: '',
  traits: [],
  actions: [],
  bonusActions: [],
  reactions: [],
  legendaryActions: [],
  notes: '',
  tokenAssetId: null,
  source: '',
  spellcasting: null,
};

export const CREATURE_KIND_LABELS: Record<CreatureKind, string> = { monster: 'Monstre', npc: 'PNJ', pc: 'Personnage' };

const SIZES: CreatureSize[] = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
const ABILITIES: Ability[] = ['str', 'dex', 'con', 'int', 'wis', 'cha'];

export const ABILITY_FR: Record<Ability, string> = {
  str: 'Force', dex: 'Dextérité', con: 'Constitution', int: 'Intelligence', wis: 'Sagesse', cha: 'Charisme',
};
const ABILITY_BY_FR: Record<string, Ability> = {
  force: 'str', dexterite: 'dex', constitution: 'con', intelligence: 'int', sagesse: 'wis', charisme: 'cha',
  for: 'str', dex: 'dex', con: 'con', int: 'int', sag: 'wis', cha: 'cha',
};

export const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Facteur de puissance en nombre (tri et filtres) : « 1/4 » → 0,25. */
export function crValue(cr: string): number {
  const t = cr.trim();
  const m = /^(\d+)\s*\/\s*(\d+)$/.exec(t);
  if (m) return Number(m[1]) / Number(m[2]);
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : -1;
}

// ------------------------------------------------------------------ dés

export interface DiceRoll {
  count: number;
  sides: number;
  rolls: number[];
}

export function rollDie(sides: number): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return 1 + (buf[0] % sides);
}

export function rollDice(count: number, sides: number): number[] {
  return Array.from({ length: Math.max(0, count) }, () => rollDie(sides));
}

// ------------------------------------------------------------------ actions d'un bloc de statistiques

/** Une partie des dégâts : « 7 (2d6) dégâts de poison » → 2d6, moyenne 7, poison. */
export interface DamagePart {
  average: number; // valeur fixe du bloc (« 7 »), utilisée quand il n'y a pas de dés
  count: number; // 0 = dégâts fixes (« 1 dégât perforant »)
  sides: number;
  bonus: number;
  type: string; // « tranchant », « poison » (singulier, sans « de »)
}

export interface MonsterAction {
  name: string;
  desc: string;
  kind: 'attaque' | 'sauvegarde' | 'multi' | 'autre';
  melee: boolean;
  ranged: boolean;
  bonus: number | null; // bonus du jet d'attaque
  reachM: number | null; // allonge (corps à corps)
  rangeM: [number, number] | null; // portée normale / longue (à distance)
  parts: DamagePart[]; // dégâts (sur un coup au but, ou en cas d'échec au JS)
  save: { ability: Ability; dc: number; onSuccess: 'moitie' | 'aucun' } | null;
  rider: string; // ce qui suit les dégâts (états, JS, conditions) : à appliquer par le MJ
  recharge: string | null; // « 5-6 », « Repos long »…
}

const num = (s: string) => Number(s.replace(',', '.'));

/** « tranchants » → « tranchant » ; « de poison » → « poison » ; « contondants ou tranchants » → « contondant ou tranchant ». */
function damageType(word: string): string {
  return word
    .toLowerCase()
    .split(/\s+ou\s+(?:de\s+|d['’])?/)
    .map((w) => w.replace(/s$/, ''))
    .join(' ou ');
}

/** Les dégâts d'un passage de texte, dans l'ordre : « 5 (1d6 + 2) dégâts tranchants plus 7 (2d6) dégâts de poison ». */
export function parseDamageParts(text: string): DamagePart[] {
  const re = /(\d+)\s*(?:\(\s*(\d+)\s*d\s*(\d+)\s*(?:([+\-−])\s*(\d+))?\s*\))?\s*dégâts?\s+(?:de\s+|d['’])?([a-zA-ZÀ-ÿ]+(?:\s+ou\s+(?:de\s+|d['’])?[a-zA-ZÀ-ÿ]+)?)/g;
  const parts: DamagePart[] = [];
  for (const m of text.matchAll(re)) {
    const sign = m[4] === '+' ? 1 : -1;
    parts.push({
      average: Number(m[1]),
      count: m[2] ? Number(m[2]) : 0,
      sides: m[3] ? Number(m[3]) : 0,
      bonus: m[5] ? sign * Number(m[5]) : 0,
      type: damageType(m[6]),
    });
  }
  return parts;
}

/** Première phrase d'un texte (les nombres « 1,50 » n'ont pas de point). */
function firstSentence(text: string): [string, string] {
  const m = /^(.*?\.)(\s+|$)/s.exec(text);
  return m ? [m[1], text.slice(m[0].length).trim()] : [text, ''];
}

function findSave(text: string): { ability: Ability; dc: number } | null {
  const m = /(?:JS|jet de sauvegarde)\s+(?:de\s+|d['’])?(Force|Dextérité|Constitution|Intelligence|Sagesse|Charisme)\s*(?:,\s*)?DD\s*(\d+)/i.exec(text);
  if (!m) return null;
  const ability = ABILITY_BY_FR[norm(m[1])];
  return ability ? { ability, dc: Number(m[2]) } : null;
}

/** Ce qu'un échec impose en plus des dégâts (« … et état Agrippé (évasion DD 12) ») ; '' s'il n'y a que les dégâts. */
function riderAfterDamage(failText: string): string {
  const rest = failText
    .replace(/(\d+)\s*(?:\([^)]*\))?\s*dégâts?\s+(?:de\s+|d['’])?[a-zA-ZÀ-ÿ]+/g, '')
    .replace(/^[\s,.;]*(?:et\s+)?/i, '')
    .trim();
  return /[a-zA-ZÀ-ÿ]{3}/.test(rest) ? `Échec : ${rest}` : '';
}

/** Lit une action du bloc de statistiques. Ce qui n'est ni une attaque ni un JS reste « autre » (texte seul). */
export function parseMonsterAction(a: NamedText): MonsterAction {
  const desc = a.desc.trim();
  const rechargeM = /\((?:[^)]*?)recharge\s+(?:après\s+(?:un|une)\s+)?([^);]+)/i.exec(a.name);
  const base: MonsterAction = {
    name: a.name,
    desc,
    kind: 'autre',
    melee: false,
    ranged: false,
    bonus: null,
    reachM: null,
    rangeM: null,
    parts: [],
    save: null,
    rider: '',
    recharge: rechargeM ? rechargeM[1].trim() : null,
  };
  if (/^attaques? multiples?/i.test(a.name)) return { ...base, kind: 'multi' };

  const head = /^(?:attaque\s+(?:d['’]arme\s+|de\s+sort\s+)?)?(?:au\s+)?(corps à corps(?:\s+ou\s+à distance)?|à distance)\b[^:]*:\s*([+\-−]\s*\d+)/i.exec(desc);
  if (head) {
    const hit = /Touché\s*:\s*(.*)$/is.exec(desc);
    const [sentence, after] = hit ? firstSentence(hit[1]) : ['', ''];
    // « 1 dégât contondant, ou 2 (1d4) dégâts contondants si… » : la variante reste au MJ (texte), pas ajoutée.
    const alt = /,?\s+ou\s+\d/.exec(sentence);
    const dmgText = alt ? sentence.slice(0, alt.index) : sentence;
    const rest = [alt ? `Ou ${sentence.slice(alt.index).replace(/^,?\s+ou\s+/, '')}` : '', after].filter(Boolean).join(' ');
    const reach = /allonge\s+(\d+(?:,\d+)?)\s*m/i.exec(desc);
    const range = /portée\s+(\d+(?:,\d+)?)(?:\s*\/\s*(\d+(?:,\d+)?))?\s*m/i.exec(desc);
    return {
      ...base,
      kind: 'attaque',
      melee: /corps à corps/i.test(head[1]),
      ranged: /distance/i.test(head[1]),
      bonus: Number(head[2].replace(/\s/g, '').replace('−', '-')),
      reachM: reach ? num(reach[1]) : null,
      rangeM: range ? [num(range[1]), num(range[2] ?? range[1])] : null,
      parts: parseDamageParts(dmgText),
      rider: rest,
    };
  }

  const save = findSave(desc);
  if (save) {
    // MdJ 2024 : « JS de Dextérité DD 13, … Échec : 17 (2d10 + 6) dégâts. Réussite : moitié des dégâts. »
    // SRD 5.1 : « … jet de sauvegarde de Dextérité DD 13, subissant 22 (5d8) dégâts de feu en cas d'échec, ou la moitié… »
    const fail = /Échec\s*:\s*(.*?)(?=Réussite\s*:|$)/is.exec(desc);
    const failText = fail ? fail[1] : desc;
    const parts = parseDamageParts(failText);
    const half = /moitié/i.test(desc);
    return {
      ...base,
      kind: 'sauvegarde',
      save: { ...save, onSuccess: half ? 'moitie' : 'aucun' },
      parts,
      rider: fail ? riderAfterDamage(failText) : '',
    };
  }
  return base;
}

/** Toutes les actions utilisables d'une créature (actions, actions bonus, réactions, actions légendaires). */
export function creatureActions(c: Creature): { group: string; action: MonsterAction }[] {
  const groups: [string, NamedText[]][] = [
    ['Actions', c.actions],
    ['Actions bonus', c.bonusActions],
    ['Réactions', c.reactions],
    ['Actions légendaires', c.legendaryActions],
  ];
  return groups.flatMap(([group, list]) => list.map((a) => ({ group, action: parseMonsterAction(a) })));
}

// ------------------------------------------------------------------ résistances

export type DamageFactor = 1 | 0.5 | 2 | 0;
export const FACTOR_LABELS: Record<string, string> = { '1': 'normal', '0.5': 'Résistance (½)', '2': 'Vulnérabilité (×2)', '0': 'Immunité (0)' };

/** Ce que la cible a contre ce type de dégâts, d'après ses textes de défenses. */
export function suggestFactor(
  type: string,
  def: { resistances: string; vulnerabilities: string; immunities: string },
): { factor: DamageFactor; why: string } {
  const alts = type.split(' ou ');
  if (alts.length > 1) {
    const each = alts.map((x) => suggestFactor(x, def));
    return each.every((x) => x.factor === each[0].factor) ? each[0] : { factor: 1, why: `Type au choix (${type}) : à trancher` };
  }
  const t = norm(type);
  if (!t) return { factor: 1, why: '' };
  const has = (text: string) => norm(text).includes(t) || /tous les degats/.test(norm(text));
  if (has(def.immunities)) return { factor: 0, why: `Immunité : ${def.immunities}` };
  if (has(def.resistances) && has(def.vulnerabilities)) return { factor: 1, why: 'Résistance et Vulnérabilité : à trancher' };
  if (has(def.resistances)) return { factor: 0.5, why: `Résistance : ${def.resistances}` };
  if (has(def.vulnerabilities)) return { factor: 2, why: `Vulnérabilité : ${def.vulnerabilities}` };
  return { factor: 1, why: '' };
}

/**
 * Dégâts d'une partie après Résistance / Vulnérabilité (MdJ 2024 p. 28) : les bonus d'abord, puis la Résistance
 * (moitié, arrondie à l'inférieur), puis la Vulnérabilité (doublés). Jamais négatifs (p. 27).
 */
export function applyFactor(total: number, factor: DamageFactor): number {
  const t = Math.max(0, total);
  if (factor === 0) return 0;
  if (factor === 0.5) return Math.floor(t / 2);
  if (factor === 2) return t * 2;
  return t;
}

// ------------------------------------------------------------------ import / export

const SIZE_BY_TEXT: Record<string, CreatureSize> = {
  tp: 'tiny', 'tres petite': 'tiny', tiny: 'tiny',
  p: 'small', petite: 'small', small: 'small',
  m: 'medium', moyenne: 'medium', medium: 'medium',
  g: 'large', grande: 'large', large: 'large',
  tg: 'huge', 'tres grande': 'huge', huge: 'huge',
  gig: 'gargantuan', gigantesque: 'gargantuan', gargantuan: 'gargantuan',
};

function toInt(v: unknown, fallback: number): number {
  const n = typeof v === 'number' ? v : Number(String(v ?? '').replace(',', '.').trim());
  return Number.isFinite(n) ? Math.round(n) : fallback;
}

function toText(v: unknown): string {
  if (v == null) return '';
  if (Array.isArray(v)) return v.map(String).join(', ');
  return String(v).trim();
}

/** Liste de traits : [{name, desc}] ou un texte « Nom. texte » (un paragraphe par trait). */
function toTraits(v: unknown): NamedText[] {
  if (Array.isArray(v)) {
    return v
      .map((x) => {
        if (x && typeof x === 'object') {
          const o = x as Record<string, unknown>;
          return { name: toText(o.name ?? o.nom), desc: toText(o.desc ?? o.description ?? o.texte ?? o.text) };
        }
        return null;
      })
      .filter((x): x is NamedText => !!x && !!(x.name || x.desc));
  }
  return typeof v === 'string' ? textToTraits(v) : [];
}

function toRecord(v: unknown): Record<string, number> {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return typeof v === 'string' ? bonusesFromText(v) : {};
  const out: Record<string, number> = {};
  for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
    const n = toInt(x, NaN);
    if (Number.isFinite(n)) out[k] = n;
  }
  return out;
}

/** « Dex +4, Sag +2 » ou « Discrétion +6, Perception +4 » → { "Dex": 4, … }. */
export function bonusesFromText(text: string): Record<string, number> {
  const out: Record<string, number> = {};
  for (const m of text.matchAll(/([A-Za-zÀ-ÿ' ()]+?)\s*([+\-−]\s*\d+)/g)) {
    out[m[1].trim()] = Number(m[2].replace(/\s/g, '').replace('−', '-'));
  }
  return out;
}

export function bonusesToText(r: Record<string, number>): string {
  return Object.entries(r)
    .map(([k, v]) => `${k} ${v >= 0 ? '+' : ''}${v}`)
    .join(', ');
}

/** Sauvegardes saisies en texte (« Dex +4, Sag +2 ») → clés de caractéristique. */
export function savesFromText(text: string): Partial<Record<Ability, number>> {
  const out: Partial<Record<Ability, number>> = {};
  for (const [k, v] of Object.entries(bonusesFromText(text))) {
    const key = (ABILITIES as string[]).includes(k) ? (k as Ability) : ABILITY_BY_FR[norm(k)] ?? ABILITY_BY_FR[norm(k).slice(0, 3)];
    if (key) out[key] = v;
  }
  return out;
}

export function savesToText(s: Partial<Record<Ability, number>>): string {
  return (Object.entries(s) as [Ability, number][])
    .map(([k, v]) => `${ABILITY_FR[k].slice(0, 3)} ${v >= 0 ? '+' : ''}${v}`)
    .join(', ');
}

/** Un paragraphe par trait : « Nom. texte ». Une ligne vide ou un retour à la ligne sépare les traits. */
export function textToTraits(text: string): NamedText[] {
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = /^(.{1,90}?)\.\s+(.*)$/s.exec(p);
      return m ? { name: m[1].trim(), desc: m[2].trim() } : { name: '', desc: p };
    });
}

export function traitsToText(list: NamedText[]): string {
  return list.map((t) => (t.name ? `${t.name}. ${t.desc}` : t.desc)).join('\n\n');
}

function toSpeed(v: unknown): Speed {
  if (v && typeof v === 'object' && !Array.isArray(v)) {
    const o = v as Record<string, unknown>;
    const s: Speed = {};
    for (const k of ['walk', 'fly', 'swim', 'climb', 'burrow'] as const) {
      const n = Number(String(o[k] ?? '').replace(',', '.'));
      if (o[k] != null && String(o[k]) !== '' && Number.isFinite(n)) s[k] = n;
    }
    if (o.hover) s.hover = true;
    return s;
  }
  const n = Number(String(v ?? '').replace(',', '.').replace(/\s*m\s*$/, ''));
  return Number.isFinite(n) && String(v ?? '') !== '' ? { walk: n } : { walk: 9 };
}

/**
 * Une fiche importée (JSON) → CreatureInput complète. Clés de Creature (anglais, comme l'export du compendium),
 * avec quelques équivalents français (nom, taille, type, ca, pv, fp…). Sans nom : ignorée (null).
 * Les sorts d'une créature (incantation) sont repris tels quels s'ils ont la forme de l'export.
 */
export function normalizeCreature(raw: Record<string, unknown>): CreatureInput | null {
  const get = (...keys: string[]) => {
    for (const k of keys) if (raw[k] != null && raw[k] !== '') return raw[k];
    return undefined;
  };
  const name = toText(get('name', 'nom'));
  if (!name) return null;
  const sizeRaw = norm(toText(get('size', 'taille')));
  const kindRaw = norm(toText(get('kind', 'genre')));
  const abil = (get('abilities', 'caracteristiques') ?? {}) as Record<string, unknown>;
  const abilities = { ...EMPTY_CREATURE.abilities };
  for (const a of ABILITIES) {
    const fr = { str: 'for', dex: 'dex', con: 'con', int: 'int', wis: 'sag', cha: 'cha' }[a];
    abilities[a] = toInt(abil[a] ?? abil[fr] ?? raw[a] ?? raw[fr], 10);
  }
  const savesRaw = get('saves', 'sauvegardes');
  return {
    ...EMPTY_CREATURE,
    name,
    kind: kindRaw === 'npc' || kindRaw === 'pnj' ? 'npc' : kindRaw === 'pc' ? 'pc' : 'monster',
    size: (SIZES as string[]).includes(sizeRaw) ? (sizeRaw as CreatureSize) : SIZE_BY_TEXT[sizeRaw] ?? 'medium',
    creatureType: toText(get('creatureType', 'type')),
    alignment: toText(get('alignment', 'alignement')),
    ac: toInt(get('ac', 'ca'), 10),
    acNote: toText(get('acNote', 'noteCa')),
    hpMax: Math.max(1, toInt(get('hpMax', 'pv', 'hp'), 1)),
    hitDice: toText(get('hitDice', 'desDeVie')),
    speed: toSpeed(get('speed', 'vitesse')),
    abilities,
    saves: typeof savesRaw === 'string' ? savesFromText(savesRaw) : (toRecord(savesRaw) as Partial<Record<Ability, number>>),
    skills: toRecord(get('skills', 'competences')),
    damageVulnerabilities: toText(get('damageVulnerabilities', 'vulnerabilites')),
    damageResistances: toText(get('damageResistances', 'resistances')),
    damageImmunities: toText(get('damageImmunities', 'immunites')),
    conditionImmunities: toText(get('conditionImmunities', 'immunitesEtats')),
    senses: toText(get('senses', 'sens')),
    passivePerception: toInt(get('passivePerception', 'perceptionPassive'), 10),
    languages: toText(get('languages', 'langues')),
    cr: toText(get('cr', 'fp')) || '0',
    xp: toInt(get('xp', 'px'), 0),
    proficiencyBonus: toInt(get('proficiencyBonus', 'bonusMaitrise'), 2),
    classLevel: toText(get('classLevel')),
    traits: toTraits(get('traits')),
    actions: toTraits(get('actions')),
    bonusActions: toTraits(get('bonusActions', 'actionsBonus')),
    reactions: toTraits(get('reactions')),
    legendaryActions: toTraits(get('legendaryActions', 'actionsLegendaires')),
    notes: toText(get('notes')),
    tokenAssetId: null,
    source: toText(get('source')),
    spellcasting: (get('spellcasting') as Creature['spellcasting']) ?? null,
  };
}

/** Lit un import JSON : un tableau de fiches, ou { "creatures": [...] }, ou une seule fiche. */
export function parseCreatureImport(text: string): { creatures: CreatureInput[]; skipped: number; error?: string } {
  const t = text.trim();
  if (!t) return { creatures: [], skipped: 0, error: 'Rien à importer.' };
  try {
    const data = JSON.parse(t) as unknown;
    const arr = Array.isArray(data)
      ? data
      : Array.isArray((data as { creatures?: unknown }).creatures)
        ? (data as { creatures: unknown[] }).creatures
        : data && typeof data === 'object'
          ? [data]
          : null;
    if (!arr) return { creatures: [], skipped: 0, error: 'JSON : il faut un tableau de fiches, ou { "creatures": [...] }.' };
    const list = arr.map((x) => (x && typeof x === 'object' ? normalizeCreature(x as Record<string, unknown>) : null));
    return { creatures: list.filter((x): x is CreatureInput => !!x), skipped: list.filter((x) => !x).length };
  } catch (e) {
    return { creatures: [], skipped: 0, error: `JSON illisible : ${(e as Error).message}` };
  }
}
