// Compendium des objets : forme d'un objet du catalogue, catégories et raretés proposées, lecture d'un import
// (JSON, ou tableau collé depuis un tableur : une ligne d'en-têtes puis une ligne par objet).

export interface CatalogItem {
  id: string;
  name: string; // « Corde de chanvre »
  nameEn: string; // « Hempen Rope » (recherche)
  category: string; // « Équipement d'aventurier », « Arme », « Potion »… (texte libre, listes proposées ci-dessous)
  rarity: string; // objets magiques : « Peu commun »… ; '' = objet ordinaire
  attunement: string; // '' = pas d'harmonisation ; « oui » ; ou la condition (« par un Lanceur de sorts »)
  weightKg: number | null; // poids unitaire
  cost: string; // « 1 po »
  damage: string; // armes : « 1d8 tranchants »
  properties: string; // armes et armures : propriétés, CA, botte…
  description: string; // texte de l'objet (paragraphes séparés par des retours à la ligne)
  source: string; // « MdJ 2024 p. 226 »
  tags: string; // mots-clés séparés par des virgules (« lumière, feu »)
  uses: number; // nombre de personnages qui l'ont dans leur inventaire (un objet utilisé ne se supprime pas)
}

/** Ce qu'on peut enregistrer (création, modification, import). */
export type ItemInput = Omit<CatalogItem, 'id' | 'uses'>;

export const EMPTY_ITEM: ItemInput = {
  name: '', nameEn: '', category: '', rarity: '', attunement: '', weightKg: null, cost: '', damage: '', properties: '',
  description: '', source: '', tags: '',
};

/** Catégories proposées (texte libre : on peut en taper d'autres). */
export const ITEM_CATEGORIES = [
  'Arme', 'Armure', "Équipement d'aventurier", 'Munitions', 'Focaliseur', 'Outil', 'Paquetage', 'Monture', 'Véhicule',
  'Objet merveilleux', 'Anneau', 'Baguette', 'Bâton', 'Sceptre', 'Potion', 'Parchemin', 'Trésor', 'Autre',
];

/** Raretés des objets magiques, dans l'ordre. */
export const ITEM_RARITIES = ['Commun', 'Peu commun', 'Rare', 'Très rare', 'Légendaire', 'Artefact'];

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();

/** Catégorie affichée : les anciennes valeurs en minuscules (« arme », « armure ») prennent une majuscule. */
export const categoryLabel = (c: string) => (c ? c[0].toUpperCase() + c.slice(1) : '');

/** Colonnes reconnues à l'import (en-têtes en français ou en anglais, sans accents ni majuscules). */
const COLUMNS: Record<string, keyof ItemInput> = {
  nom: 'name', name: 'name', objet: 'name',
  'nom anglais': 'nameEn', 'nom en': 'nameEn', anglais: 'nameEn', 'name en': 'nameEn', english: 'nameEn', nameen: 'nameEn',
  categorie: 'category', category: 'category', type: 'category',
  rarete: 'rarity', rarity: 'rarity',
  harmonisation: 'attunement', attunement: 'attunement',
  poids: 'weightKg', 'poids (kg)': 'weightKg', weight: 'weightKg', weightkg: 'weightKg',
  prix: 'cost', cout: 'cost', cost: 'cost', price: 'cost',
  degats: 'damage', damage: 'damage',
  proprietes: 'properties', properties: 'properties',
  description: 'description', texte: 'description', text: 'description',
  source: 'source', page: 'source',
  tags: 'tags', 'mots-cles': 'tags', 'mots cles': 'tags',
};

function toInput(raw: Record<string, unknown>): ItemInput | null {
  const out: ItemInput = { ...EMPTY_ITEM };
  for (const [k, v] of Object.entries(raw)) {
    const key = COLUMNS[norm(k)] ?? (k in EMPTY_ITEM ? (k as keyof ItemInput) : undefined);
    if (!key || v == null) continue;
    if (key === 'weightKg') {
      const n = typeof v === 'number' ? v : Number(String(v).replace(',', '.').replace(/\s*kg\s*$/i, '').trim());
      out.weightKg = String(v).trim() === '' || !Number.isFinite(n) ? null : n;
    } else {
      out[key] = (Array.isArray(v) ? v.join(', ') : String(v)).replace(/\\n/g, '\n').trim();
    }
  }
  return out.name ? out : null;
}

/** Découpe une ligne CSV/TSV (guillemets doubles pris en charge). */
function splitRow(line: string, sep: string): string[] {
  const cells: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"' && cur === '') quoted = true;
    else if (ch === sep) {
      cells.push(cur);
      cur = '';
    } else cur += ch;
  }
  cells.push(cur);
  return cells.map((c) => c.trim());
}

/** Coupe le texte en lignes, sans couper les retours à la ligne à l'intérieur d'une cellule entre guillemets. */
function splitLines(text: string): string[] {
  const lines: string[] = [];
  let cur = '';
  let quotes = 0;
  for (const ch of text.replace(/\r\n?/g, '\n')) {
    if (ch === '"') quotes++;
    if (ch === '\n' && quotes % 2 === 0) {
      lines.push(cur);
      cur = '';
    } else cur += ch;
  }
  lines.push(cur);
  return lines.filter((l) => l.trim() !== '');
}

/**
 * Lit un import d'objets :
 * - JSON : un tableau d'objets ({ "nom": …, "catégorie": … } ou les clés de ItemInput), ou { "items": [...] } ;
 * - sinon un tableau collé depuis un tableur (tabulations), ou un CSV (« ; » ou « , ») : 1re ligne = en-têtes.
 * Renvoie les objets lus et les lignes ignorées (sans nom).
 */
export function parseItemImport(text: string): { items: ItemInput[]; skipped: number; error?: string } {
  const t = text.trim();
  if (!t) return { items: [], skipped: 0, error: 'Rien à importer.' };
  if (t.startsWith('[') || t.startsWith('{')) {
    try {
      const data = JSON.parse(t) as unknown;
      const arr = Array.isArray(data) ? data : Array.isArray((data as { items?: unknown }).items) ? (data as { items: unknown[] }).items : null;
      if (!arr) return { items: [], skipped: 0, error: 'JSON : il faut un tableau d\'objets, ou { "items": [...] }.' };
      const items = arr.map((x) => (x && typeof x === 'object' ? toInput(x as Record<string, unknown>) : null));
      return { items: items.filter((x): x is ItemInput => !!x), skipped: items.filter((x) => !x).length };
    } catch (e) {
      return { items: [], skipped: 0, error: `JSON illisible : ${(e as Error).message}` };
    }
  }
  const lines = splitLines(t);
  const first = lines[0] ?? '';
  const sep = first.includes('\t') ? '\t' : first.split(';').length > first.split(',').length ? ';' : ',';
  const head = splitRow(first, sep);
  if (!head.some((h) => COLUMNS[norm(h)] === 'name')) {
    return { items: [], skipped: 0, error: 'La 1re ligne doit donner les colonnes, dont « Nom » (ex. Nom, Catégorie, Prix, Poids, Description).' };
  }
  const items: ItemInput[] = [];
  let skipped = 0;
  for (const line of lines.slice(1)) {
    const cells = splitRow(line, sep);
    const it = toInput(Object.fromEntries(head.map((h, i) => [h, cells[i] ?? ''])));
    if (it) items.push(it);
    else skipped++;
  }
  return { items, skipped };
}
