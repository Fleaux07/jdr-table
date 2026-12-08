// Tables de progression des classes à sorts (Manuel des joueurs 2024) : sorts mineurs, sorts préparés et emplacements
// de sort selon le niveau, plus la règle des emplacements en multiclassage (MdJ 2024 p. 44-45).
// Les valeurs sont recopiées des tables « Aptitudes de … » ; index 0 = niveau 1.

/** Lignes 1 à 20 : nombre d'emplacements des niveaux de sort 1 à 9. */
type SlotTable = number[][];

const s = (...rows: string[]): SlotTable => rows.map((r) => r.split(' ').map(Number));

// MdJ 2024 p. 45 : Incantateurs multiclassés, emplacements par niveau de sort. Identique, ligne pour ligne, aux
// tables des incantateurs complets (Barde p. 60, Clerc p. 70, Druide p. 80, Ensorceleur p. 92, Magicien p. 116).
const FULL_SLOTS = s(
  '2', '3', '4 2', '4 3', '4 3 2', '4 3 3', '4 3 3 1', '4 3 3 2', '4 3 3 3 1', '4 3 3 3 2',
  '4 3 3 3 2 1', '4 3 3 3 2 1', '4 3 3 3 2 1 1', '4 3 3 3 2 1 1', '4 3 3 3 2 1 1 1', '4 3 3 3 2 1 1 1',
  '4 3 3 3 2 1 1 1 1', '4 3 3 3 3 1 1 1 1', '4 3 3 3 3 2 1 1 1', '4 3 3 3 3 2 2 1 1',
);

// MdJ 2024 p. 148 (Paladin) et p. 158 (Rôdeur) : même colonne d'emplacements
const HALF_SLOTS = s(
  '2', '2', '3', '3', '4 2', '4 2', '4 3', '4 3', '4 3 2', '4 3 2',
  '4 3 3', '4 3 3', '4 3 3 1', '4 3 3 1', '4 3 3 2', '4 3 3 2', '4 3 3 3 1', '4 3 3 3 1', '4 3 3 3 2', '4 3 3 3 2',
);

const n = (str: string) => str.split(' ').map(Number);

interface Casting {
  page: number;
  kind: 'complet' | 'demi' | 'pacte';
  cantrips: number[] | null; // colonne Sorts mineurs (null = la classe n'en a pas)
  prepared: number[]; // colonne Sorts préparés
}

const PREPARED_FULL = n('4 5 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22');
const PREPARED_HALF = n('2 3 4 5 6 6 7 7 9 9 10 10 11 11 12 12 14 14 15 15');

export const CASTING: Record<string, Casting> = {
  // MdJ 2024 p. 60
  Barde: { page: 60, kind: 'complet', cantrips: n('2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4'), prepared: PREPARED_FULL },
  // MdJ 2024 p. 70
  Clerc: { page: 70, kind: 'complet', cantrips: n('3 3 3 4 4 4 4 4 4 5 5 5 5 5 5 5 5 5 5 5'), prepared: PREPARED_FULL },
  // MdJ 2024 p. 80
  Druide: { page: 80, kind: 'complet', cantrips: n('2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4'), prepared: PREPARED_FULL },
  // MdJ 2024 p. 92
  Ensorceleur: {
    page: 92,
    kind: 'complet',
    cantrips: n('4 4 4 5 5 5 5 5 5 6 6 6 6 6 6 6 6 6 6 6'),
    prepared: n('2 4 6 7 9 10 11 12 14 15 16 16 17 17 18 18 19 20 21 22'),
  },
  // MdJ 2024 p. 116
  Magicien: {
    page: 116,
    kind: 'complet',
    cantrips: n('3 3 3 4 4 4 4 4 4 5 5 5 5 5 5 5 5 5 5 5'),
    prepared: n('4 5 6 7 9 10 11 12 14 15 16 16 17 18 19 21 22 23 24 25'),
  },
  // MdJ 2024 p. 136
  Occultiste: {
    page: 136,
    kind: 'pacte',
    cantrips: n('2 2 2 3 3 3 3 3 3 4 4 4 4 4 4 4 4 4 4 4'),
    prepared: n('2 3 4 5 6 7 8 9 10 10 11 11 12 12 13 13 14 14 15 15'),
  },
  // MdJ 2024 p. 148
  Paladin: { page: 148, kind: 'demi', cantrips: null, prepared: PREPARED_HALF },
  // MdJ 2024 p. 158
  Rôdeur: { page: 158, kind: 'demi', cantrips: null, prepared: PREPARED_HALF },
};

// MdJ 2024 p. 136 : colonnes Emplacements de sort et Niveau des emplacements (Magie de pacte)
const PACT_COUNT = n('1 2 2 2 2 2 2 2 2 2 3 3 3 3 3 3 4 4 4 4');
const PACT_LEVEL = n('1 1 2 2 3 3 4 4 5 5 5 5 5 5 5 5 5 5 5 5');

// MdJ 2024 p. 45 : le tiers des niveaux (arrondi à l'inférieur) de ces sous-classes compte en multiclassage
const THIRD_CASTERS: Record<string, string> = { Guerrier: 'Chevalier occulte', Roublard: 'Arnaqueur arcanique' };

/** Table de sorts propre à une sous-classe (lignes 1 à 20 ; 0 et aucun emplacement avant le niveau de la sous-classe). */
interface SubclassCasting {
  page: number;
  cantrips: number[];
  prepared: number[];
  slots: SlotTable;
}

const SUBCLASS_CASTING: Record<string, SubclassCasting> = {
  // MdJ 2024 p. 108 (Sorts mineurs : 2 au niveau 3, 3 au niveau 10) et p. 109 (table Sorts du Chevalier occulte)
  'Chevalier occulte': {
    page: 109,
    cantrips: n('0 0 2 2 2 2 2 2 2 3 3 3 3 3 3 3 3 3 3 3'),
    prepared: n('0 0 3 4 4 4 5 6 6 7 8 8 9 10 10 11 11 11 12 13'),
    slots: [[], [], ...s('2', '3', '3', '3', '4 2', '4 2', '4 2', '4 3', '4 3', '4 3', '4 3 2', '4 3 2', '4 3 2', '4 3 3', '4 3 3', '4 3 3', '4 3 3 1', '4 3 3 1')],
  },
  // MdJ 2024 p. 172 (sorts mineurs : main du mage, donné par l'aptitude et compté à part, + 2 au choix, + 1 au niveau 10)
  // et p. 173 (table Sorts de l'Arnaqueur arcanique)
  'Arnaqueur arcanique': {
    page: 173,
    cantrips: n('0 0 2 2 2 2 2 2 2 3 3 3 3 3 3 3 3 3 3 3'),
    prepared: n('0 0 3 4 4 4 5 6 6 7 8 8 9 10 10 11 11 11 12 13'),
    slots: [[], [], ...s('2', '3', '3', '3', '4 2', '4 2', '4 2', '4 3', '4 3', '4 3', '4 3 2', '4 3 2', '4 3 2', '4 3 3', '4 3 3', '4 3 3', '4 3 3 1', '4 3 3 1')],
  },
};

const norm = (x: string) => x.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

export interface ClassCasting {
  name: string;
  level: number;
  page: number;
  cantrips: number | null;
  prepared: number;
}

export interface ExpectedSpellcasting {
  perClass: ClassCasting[];
  slots: { level: number; max: number }[]; // emplacements normaux (aptitude Sorts)
  pact: { level: number; max: number } | null; // Magie de pacte
  how: string; // comment les emplacements ont été calculés, page citée
  unknown: string[]; // classes à sorts dont la table n'est pas encore dans l'appli
}

const toSlots = (row: number[] | undefined) => (row ?? []).map((max, i) => ({ level: i + 1, max })).filter((x) => x.max > 0);
const clampLevel = (l: number) => Math.max(1, Math.min(20, Math.floor(l)));

/** Ce que le livre prévoit pour ces classes (nom de classe, sous-classe, niveau dans la classe). */
export function expectedSpellcasting(classes: { name: string; subclass?: string; level: number }[]): ExpectedSpellcasting {
  const perClass: ClassCasting[] = [];
  const unknown: string[] = [];
  let full = 0;
  let half = 0;
  let third = 0;
  let sortsClasses = 0; // classes dotées de l'aptitude Sorts (la Magie de pacte est à part)
  let single: { slots: SlotTable; level: number; name: string; page: number } | null = null;
  let pact: ExpectedSpellcasting['pact'] = null;

  for (const k of classes) {
    if (!k.level) continue;
    const lvl = clampLevel(k.level);
    const key = Object.keys(CASTING).find((name) => norm(name) === norm(k.name));
    if (key) {
      const t = CASTING[key];
      perClass.push({ name: key, level: lvl, page: t.page, cantrips: t.cantrips?.[lvl - 1] ?? null, prepared: t.prepared[lvl - 1] });
      if (t.kind === 'pacte') {
        // MdJ 2024 p. 45 : Magie de pacte, emplacements à part de ceux de l'aptitude Sorts
        pact = { level: PACT_LEVEL[lvl - 1], max: PACT_COUNT[lvl - 1] };
        continue;
      }
      sortsClasses++;
      single = { slots: t.kind === 'complet' ? FULL_SLOTS : HALF_SLOTS, level: lvl, name: `des ${key}s`, page: t.page };
      if (t.kind === 'complet') full += lvl;
      else half += Math.ceil(lvl / 2); // MdJ 2024 p. 45 : moitié, arrondie au supérieur
      continue;
    }
    const sub = Object.entries(THIRD_CASTERS).find(([cls]) => norm(cls) === norm(k.name))?.[1];
    if (sub && k.subclass && norm(k.subclass) === norm(sub)) {
      sortsClasses++;
      third += Math.floor(lvl / 3); // MdJ 2024 p. 45 : tiers, arrondi à l'inférieur
      const own = SUBCLASS_CASTING[sub];
      if (!own) {
        unknown.push(`${k.name} (${sub}) : sorts mineurs, sorts préparés et table propre dans la sous-classe (pas encore dans l'appli)`);
        continue;
      }
      if (!own.prepared[lvl - 1]) {
        sortsClasses--; // pas encore de sorts à ce niveau (la sous-classe arrive au niveau 3)
        continue;
      }
      perClass.push({ name: `${k.name} (${sub})`, level: lvl, page: own.page, cantrips: own.cantrips[lvl - 1], prepared: own.prepared[lvl - 1] });
      single = { slots: own.slots, level: lvl, name: `Sorts du ${sub}`, page: own.page };
    }
  }

  let slots: ExpectedSpellcasting['slots'] = [];
  let how = '';
  if (sortsClasses === 1 && single) {
    // MdJ 2024 p. 44 : une seule classe dotée de l'aptitude Sorts → les règles de cette classe
    slots = toSlots(single.slots[single.level - 1]);
    how = `Table ${single.name}, niveau ${single.level} (MdJ 2024 p. ${single.page})`;
  } else if (sortsClasses > 1) {
    // MdJ 2024 p. 45 : niveaux complets + moitié (Paladin, Rôdeur) + tiers (Chevalier occulte, Arnaqueur arcanique)
    const total = full + half + third;
    slots = total > 0 ? toSlots(FULL_SLOTS[clampLevel(total) - 1]) : [];
    how = `Incantateur multiclassé de niveau ${total} (MdJ 2024 p. 45)`;
  }
  if (!how && pact) how = 'Magie de pacte (MdJ 2024 p. 136)';
  return { perClass, slots, pact, how, unknown };
}
