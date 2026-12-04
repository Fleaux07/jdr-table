import { guessScaling } from '../shared/spellScaling';
import type { Ability, SpellInput } from '../shared/types';

/** Un sort vide pour l'éditeur. */
export const EMPTY_SPELL: SpellInput = {
  name: '',
  nameEn: '',
  level: 0,
  school: '',
  castingTime: '',
  range: '',
  components: '',
  duration: '',
  concentration: false,
  ritual: false,
  description: '',
  higherLevels: '',
  classes: '',
  source: '',
  resolution: '',
  saveAbility: '',
  saveSuccess: 'moitie',
  areaRadiusM: null,
  areaShape: 'sphere',
  damage: '',
  rangeM: null,
  rays: null,
  cantripDice: null,
  upcastDice: '',
  upcastTargets: 0,
  rollEffect: 'degats',
  addAbilityMod: false,
  fx: '',
  fxColor: '',
  soundId: null,
  soundImpactId: null,
};

const ABILITY_WORDS: Record<string, Ability> = {
  force: 'str',
  dextérité: 'dex',
  constitution: 'con',
  intelligence: 'int',
  sagesse: 'wis',
  charisme: 'cha',
};

/** « 18 m » → 18 ; « 36 mètres » → 36 ; « 1,50 m » → 1.5 ; « Contact » → 1.5 ; sinon null. */
export function parseRangeM(range: string): number | null {
  const m = /(\d+(?:[.,]\d+)?)\s*(?:m\b|mètres?)/i.exec(range);
  if (m) return Number(m[1].replace(',', '.'));
  if (/contact/i.test(range)) return 1.5;
  return null;
}

/**
 * Lit le texte d'une fiche de sort collé tel quel et en remplit les champs.
 * Formats reconnus :
 *   « Trait ensorcelé » / « Évocation de niveau 1 (Ensorceleur, Occultiste) » ou « niveau 1 - évocation »
 *   « Temps d'incantation : … », « Portée : … », « Composantes : … », « Durée : … »
 *   « Emplacement de niveau supérieur. … » / « Aux niveaux supérieurs. … »
 * Renvoie aussi la liste des champs « devinés » (à vérifier), surlignés dans l'éditeur.
 */
export function parseSpellText(text: string): { spell: Partial<SpellInput>; guessed: (keyof SpellInput)[] } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const sp: Partial<SpellInput> = {};
  const guessed: (keyof SpellInput)[] = [];
  if (lines.length === 0) return { spell: sp, guessed };

  sp.name = lines.shift()!;
  const desc: string[] = [];
  const higher: string[] = [];
  let inHigher = false;

  for (const line of lines) {
    let m: RegExpExecArray | null;
    if (inHigher) {
      higher.push(line);
    } else if ((m = /^(\p{L}+)\s+de\s+niveau\s+(\d)\s*(\(([^)]*)\))?\s*(\(rituel\))?/iu.exec(line)) && sp.level == null) {
      // « Évocation de niveau 1 (Ensorceleur, Occultiste, Magicien) »
      sp.school = m[1].toLowerCase();
      sp.level = Number(m[2]);
      const extra = m[4] ?? '';
      if (/rituel/i.test(line)) sp.ritual = true;
      sp.classes = extra.replace(/,?\s*rituel/i, '').trim();
    } else if ((m = /^(?:sort mineur|niveau\s+(\d))\s*-\s*(\p{L}+)(.*)$/iu.exec(line)) && sp.level == null) {
      // « niveau 1 - évocation » / « sort mineur - évocation (rituel) »
      sp.level = m[1] ? Number(m[1]) : 0;
      sp.school = m[2].toLowerCase();
      if (/rituel/i.test(m[3])) sp.ritual = true;
    } else if ((m = /^temps d'incantation\s*:\s*(.*)$/i.exec(line))) {
      sp.castingTime = m[1];
    } else if ((m = /^portée\s*:\s*(.*)$/i.exec(line))) {
      sp.range = m[1];
    } else if ((m = /^composantes?\s*:\s*(.*)$/i.exec(line))) {
      sp.components = m[1];
    } else if ((m = /^durée\s*:\s*(.*)$/i.exec(line))) {
      const c = /^concentration\s*,\s*(.*)$/i.exec(m[1]);
      sp.concentration = !!c;
      sp.duration = c ? c[1] : m[1];
    } else if (/^(emplacements? de niveau supérieur|aux niveaux supérieurs)\s*\./i.test(line)) {
      inHigher = true;
      higher.push(line);
    } else {
      desc.push(line);
    }
  }
  sp.description = desc.join('\n');
  sp.higherLevels = higher.join('\n');
  if (sp.ritual == null) sp.ritual = false;

  // --- Ce que l'appli devine pour le lancer (à vérifier)
  const all = sp.description;
  const rangeM = sp.range ? parseRangeM(sp.range) : null;
  if (rangeM != null) {
    sp.rangeM = rangeM;
    guessed.push('rangeM');
  }
  if (/attaque de sort à distance|attaque à distance avec un sort/i.test(all)) {
    sp.resolution = 'attaque_distance';
    guessed.push('resolution');
  } else {
    const save = /jet de sauvegarde de (force|dextérité|constitution|intelligence|sagesse|charisme)/i.exec(all);
    if (save) {
      sp.resolution = 'sauvegarde';
      sp.saveAbility = ABILITY_WORDS[save[1].toLowerCase()];
      // « … la moitié en cas de réussite » ; sinon une réussite annule les dégâts (ex. Aspersion acide).
      sp.saveSuccess = /moitié/i.test(all) ? 'moitie' : 'aucun';
      guessed.push('resolution', 'saveAbility', 'saveSuccess');
      // Zone : « Sphère de 6 m de rayon », « dans un rayon de 1,50 m de ce point » (MdJ 2024 p. 375)
      const area = /Sphère de ([\d,]+) m de rayon|dans un rayon de ([\d,]+) m de ce point/i.exec(all);
      // « Cube de 6 m », « carré de 3 m de côté » (MdJ 2024 p. 364) : la taille est l'arête.
      const cube = /(?:Cube|carré) de ([\d,]+) m/i.exec(all);
      // Zones qui partent du lanceur (MdJ 2024 p. 364-365) : « Cône de 4,50 m », « Émanation de 3 m »,
      // « Cube de 4,50 m émanant de vous » / « dont vous êtes l'origine ».
      const cone = /Cône de ([\d,]+) m/i.exec(all);
      const eman = /Émanation de ([\d,]+) m/i.exec(all);
      const fromYou = /Cube de [\d,]+ m (?:émanant de vous|dont vous êtes l'origine)/i.test(all);
      const num = (s: string) => Number(s.replace(',', '.'));
      if (cone || eman || (cube && fromYou)) {
        sp.areaRadiusM = num((cone ?? eman ?? cube)![1]);
        sp.areaShape = cone ? 'cone' : eman ? 'emanation' : 'cube_lanceur';
        guessed.push('areaRadiusM', 'areaShape');
      } else if (area) {
        sp.areaRadiusM = Number((area[1] ?? area[2]).replace(',', '.'));
        sp.areaShape = 'sphere';
        guessed.push('areaRadiusM', 'areaShape');
      } else if (cube) {
        sp.areaRadiusM = Number(cube[1].replace(',', '.'));
        sp.areaShape = 'cube';
        guessed.push('areaRadiusM', 'areaShape');
      }
    }
  }
  // Soin : « récupère un nombre de points de vie égal à 1d8 + le modificateur de votre caractéristique d'incantation »
  const heal = /(?:récupère|regagne|rend)[^.]*?points de vie[^.]*?(\d+d\d+)/i.exec(all);
  const dmg = /(\d+d\d+(?:\s*\+\s*\d+)?)\s+dégâts\s+(?:de\s+|d')?(\p{L}+)/iu.exec(all);
  if (heal && !dmg) {
    sp.rollEffect = 'soins';
    sp.damage = heal[1];
    if (!sp.resolution) sp.resolution = 'automatique';
    guessed.push('rollEffect', 'damage');
    if (!guessed.includes('resolution')) guessed.push('resolution');
    if (/modificateur de (?:votre|sa) caractéristique d'incantation/i.test(heal[0] + all)) {
      sp.addAbilityMod = true;
      guessed.push('addAbilityMod');
    }
  }
  if (dmg) {
    sp.damage = `${dmg[1].replace(/\s/g, '')} ${dmg[2].toLowerCase()}`;
    guessed.push('damage');
  }
  // Montée en puissance (MdJ 2024 p. 236), lue dans « Amélioration de sort mineur » / « Emplacement de niveau supérieur »
  const scaling = guessScaling(sp.level ?? 0, sp.higherLevels);
  Object.assign(sp, scaling);
  if (scaling.cantripDice) guessed.push('cantripDice');
  if (scaling.upcastDice) guessed.push('upcastDice');
  if (scaling.upcastTargets) guessed.push('upcastTargets');
  return { spell: sp, guessed };
}

/** « 5:2d10, 11:3d10 » ↔ { "5": "2d10", "11": "3d10" } (dés d'un sort mineur à partir d'un niveau de personnage). */
export function cantripToText(dice: Record<string, string> | null): string {
  return dice ? Object.entries(dice).map(([lvl, d]) => `${lvl}:${d}`).join(', ') : '';
}
export function textToCantrip(text: string): Record<string, string> | null {
  const out: Record<string, string> = {};
  for (const m of text.matchAll(/(\d+)\s*:\s*(\d+\s*d\s*\d+)/gi)) out[m[1]] = m[2].replace(/\s/g, '').toLowerCase();
  return Object.keys(out).length ? out : null;
}

/** « 5:2, 11:3, 17:4 » ↔ { "5": 2, "11": 3, "17": 4 } (nombre de rayons à partir d'un niveau de personnage). */
export function raysToText(rays: Record<string, number> | null): string {
  return rays
    ? Object.entries(rays)
        .filter(([lvl]) => lvl !== '1')
        .map(([lvl, n]) => `${lvl}:${n}`)
        .join(', ')
    : '';
}
export function textToRays(text: string): Record<string, number> | null {
  const out: Record<string, number> = {};
  for (const m of text.matchAll(/(\d+)\s*:\s*(\d+)/g)) out[m[1]] = Number(m[2]);
  if (Object.keys(out).length === 0) return null;
  return { '1': 1, ...out };
}
