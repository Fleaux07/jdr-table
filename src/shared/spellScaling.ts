// Montée en puissance d'un sort (MdJ 2024 p. 236 : lancé avec un emplacement supérieur, le sort est de ce niveau
// et peut être plus puissant « comme l'indique leur description »).
//
// Les valeurs sont ENREGISTRÉES dans le sort (colonnes cantrip_dice, upcast_dice, upcast_targets). La lecture du
// texte ci-dessous ne sert qu'à PROPOSER ces valeurs : remplissage initial (migration v18) et bouton de l'éditeur.
// Le lancement ne lit jamais le texte.

import type { Spell } from './types';

export interface Dice {
  count: number;
  sides: number;
}

type Scaling = Pick<Spell, 'cantripDice' | 'upcastDice' | 'upcastTargets'>;

/** « 2d10 » → { count: 2, sides: 10 } ; sinon null. */
export function parseDiceText(text: string): Dice | null {
  const m = /^\s*(\d+)\s*d\s*(\d+)\s*$/i.exec(text);
  return m ? { count: Number(m[1]), sides: Number(m[2]) } : null;
}

/** Sort mineur : les dés au niveau du personnage (le palier le plus haut atteint), null = pas de palier atteint. */
export function cantripDiceAt(cantripDice: Record<string, string> | null, characterLevel: number): Dice | null {
  let best: Dice | null = null;
  let bestLvl = 0;
  for (const [lvl, dice] of Object.entries(cantripDice ?? {})) {
    const d = parseDiceText(dice);
    if (d && Number(lvl) <= characterLevel && Number(lvl) > bestLvl) {
      best = d;
      bestLvl = Number(lvl);
    }
  }
  return best;
}

// ------------------------------------------------------------------ proposition d'après le texte

/**
 * Un palier : « 5 (2d6) ». Deux dés possibles, ex. glas « 5 (2d8 ou 2d12) » (MdJ 2024 p. 291) :
 * on garde le second, le plus gros (choix du MJ : la cible est le plus souvent déjà blessée ;
 * avec une cible intacte, le total des d8 reste dans les limites des d12).
 */
const CANTRIP_STEP = /(\d+)\s*\((?:\d+d\d+\s+ou\s+)?(\d+d\d+)\)/g;
const CANTRIP_TEST = /niveaux?\s+\d+\s*\((?:\d+d\d+\s+ou\s+)?\d+d\d+\)/i;
/** « Les dégâts augmentent de 1d10 par niveau d'emplacement » (ex. p. 243 appel de la foudre, p. 330 soins). */
const UPCAST_DICE = /augment\p{L}*\s+de\s+(\d+d\d+)\s+(?:par|pour chaque)\s+niveau d'emplacement/iu;
/** « … une créature supplémentaire par niveau d'emplacement », « un rayon supplémentaire… » (ex. p. 296 injonction). */
const UPCAST_TARGET =
  /(?:créature|cible|Bête|Humanoïde|rayon|trait|éclair)\s+supplémentaire\s+[^.]*?par\s+niveau d'emplacement/iu;

/**
 * Ce que le paragraphe « Amélioration de sort mineur » / « Emplacement de niveau supérieur » laisse deviner.
 * À vérifier : une phrase écrite autrement n'est pas reconnue (ex. deux types de dégâts qui augmentent chacun).
 */
export function guessScaling(level: number, higherLevels: string): Scaling {
  const out: Scaling = { cantripDice: null, upcastDice: '', upcastTargets: 0 };
  if (level === 0) {
    // MdJ 2024 p. 246 (aspersion acide), p. 340 (trait de feu)
    if (CANTRIP_TEST.test(higherLevels)) {
      out.cantripDice = Object.fromEntries([...higherLevels.matchAll(CANTRIP_STEP)].map((m) => [m[1], m[2]]));
    }
    return out;
  }
  const d = UPCAST_DICE.exec(higherLevels);
  if (d) out.upcastDice = d[1];
  if (UPCAST_TARGET.test(higherLevels)) out.upcastTargets = 1;
  return out;
}

/** Texte lisible des valeurs enregistrées (éditeur et fiche du MJ), null = le sort ne monte pas en puissance. */
export function scalingSummary(level: number, s: Scaling): string | null {
  if (level === 0) {
    const steps = Object.entries(s.cantripDice ?? {}).map(([lvl, d]) => `${d} au niv. ${lvl}`);
    return steps.length ? `dés selon le niveau du personnage : ${steps.join(', ')}` : null;
  }
  const parts = [
    s.upcastDice && `+${s.upcastDice}`,
    s.upcastTargets > 0 && `+${s.upcastTargets} ${s.upcastTargets > 1 ? 'cibles' : 'cible'}`,
  ].filter(Boolean);
  return parts.length ? `${parts.join(' et ')} par niveau d'emplacement au-delà du ${level}` : null;
}
