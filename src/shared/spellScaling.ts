// Dés d'un sort selon le niveau d'emplacement ou le niveau du personnage, lus dans le texte du sort
// (paragraphe « Emplacement de niveau supérieur » / « Amélioration de sort mineur »).

export interface Dice {
  count: number;
  sides: number;
}

/**
 * « Les dégâts augmentent de 1d10 par niveau d'emplacement au-delà du 3e » → 1d10.
 * MdJ 2024 p. 236 : lancé avec un emplacement supérieur, le sort est de ce niveau et peut être plus puissant
 * « comme l'indique leur description ». Ex. p. 243 (appel de la foudre), p. 330 (soins), p. 340 (trait ensorcelé).
 */
export function upcastDice(higherLevels: string): Dice | null {
  const m = /augment\p{L}*\s+de\s+(\d+)d(\d+)\s+(?:par|pour chaque)\s+niveau d'emplacement/iu.exec(higherLevels);
  return m ? { count: Number(m[1]), sides: Number(m[2]) } : null;
}

/**
 * Sort mineur : « … lorsque vous atteignez les niveaux 5 (2d6), 11 (3d6) et 17 (4d6) » → les dés au niveau du personnage.
 * MdJ 2024 p. 246 (aspersion acide), p. 340 (trait de feu). null = pas d'amélioration écrite sous cette forme.
 */
export function cantripDice(higherLevels: string, characterLevel: number): Dice | null {
  if (!CANTRIP_TEST.test(higherLevels)) return null;
  let best: Dice | null = null;
  for (const m of higherLevels.matchAll(CANTRIP_STEP)) {
    if (Number(m[1]) <= characterLevel) best = { count: Number(m[2]), sides: Number(m[3]) };
  }
  return best;
}

/**
 * Un palier : « 5 (2d6) ». Deux dés possibles, ex. glas « 5 (2d8 ou 2d12) » (MdJ 2024 p. 291) :
 * on garde le second, le plus gros (choix du MJ : la cible est le plus souvent déjà blessée ;
 * avec une cible intacte, le total des d8 reste dans les limites des d12).
 */
const CANTRIP_STEP = /(\d+)\s*\((?:\d+d\d+\s+ou\s+)?(\d+)d(\d+)\)/g;
const CANTRIP_TEST = /niveaux?\s+\d+\s*\((?:\d+d\d+\s+ou\s+)?\d+d\d+\)/i;

/** Texte lisible pour l'éditeur : ce que l'appli a compris du paragraphe. */
export function scalingSummary(level: number, higherLevels: string): string | null {
  if (level === 0) {
    if (!CANTRIP_TEST.test(higherLevels)) return null;
    const steps = [...higherLevels.matchAll(CANTRIP_STEP)].map((m) => `niveau ${m[1]} : ${m[2]}d${m[3]}`);
    return `Dés selon le niveau du personnage — ${steps.join(', ')}`;
  }
  const up = upcastDice(higherLevels);
  return up ? `+${up.count}d${up.sides} par niveau d'emplacement au-delà du ${level}` : null;
}
