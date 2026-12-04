// Fichier de campagne (.jdr) : exporter / importer TOUTE la campagne en un seul fichier, pour changer de PC
// ou garder une sauvegarde ailleurs.
//
// Format : un fichier SQLite = une copie cohérente de la base (VACUUM INTO, journal WAL compris)
//   + _jdr_export_meta (format, version de la base, date)
//   + _jdr_export_files (chemin relatif dans uploads/, contenu) : images des cartes et des pions, sons.
// Pas de dépendance (zip…) : SQLite sait déjà tout ranger dans un fichier.
//
// L'import ne remplace pas la base pendant que l'appli s'en sert : le fichier est vérifié puis mis de côté
// (import-en-attente.jdr) ; l'appli redémarre et l'applique AVANT d'ouvrir la base (applyPendingImport).

import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export const CAMPAIGN_FORMAT = 'jdr-campagne';
export const CAMPAIGN_FORMAT_VERSION = 1;
const PENDING = 'import-en-attente.jdr';

type Row = Record<string, unknown>;
const sqlPath = (p: string) => `'${p.replace(/'/g, "''")}'`;

function stamp() {
  const d = new Date();
  const p2 = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
}

/** Tous les fichiers de uploads/ (sous-dossiers compris), en chemins relatifs avec des « / ». */
function listFiles(root: string, rel = ''): string[] {
  const dir = path.join(root, rel);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const r = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? listFiles(root, r) : e.isFile() ? [r] : [];
  });
}

/**
 * Chemin d'un fichier de l'export, à l'intérieur de uploads/, ou null s'il en sortirait (« ../ », chemin absolu…) :
 * un fichier .jdr reçu d'ailleurs ne doit pas pouvoir écrire n'importe où sur le disque.
 */
function safeTarget(uploadsDir: string, rel: string): string | null {
  if (!rel || rel.includes('\0') || path.isAbsolute(rel) || /^[a-z]:/i.test(rel)) return null;
  const target = path.resolve(uploadsDir, rel);
  const root = path.resolve(uploadsDir) + path.sep;
  return target.startsWith(root) ? target : null;
}

/**
 * Exporte la campagne dans `outFile` : la base (copie cohérente, même pendant que l'appli s'en sert) et uploads/.
 * `db` = la base ouverte de l'appli.
 */
export function exportCampaign(db: DatabaseSync, uploadsDir: string, outFile: string) {
  fs.rmSync(outFile, { force: true });
  db.exec(`VACUUM INTO ${sqlPath(outFile)}`);
  const out = new DatabaseSync(outFile);
  try {
    const version = Number((out.prepare('PRAGMA user_version').get() as Row).user_version);
    out.exec(`
      CREATE TABLE _jdr_export_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
      CREATE TABLE _jdr_export_files (path TEXT PRIMARY KEY, data BLOB NOT NULL);
    `);
    const meta = out.prepare('INSERT INTO _jdr_export_meta (key, value) VALUES (?, ?)');
    meta.run('format', CAMPAIGN_FORMAT);
    meta.run('format_version', String(CAMPAIGN_FORMAT_VERSION));
    meta.run('db_version', String(version));
    meta.run('exported_at', new Date().toISOString());
    const put = out.prepare('INSERT INTO _jdr_export_files (path, data) VALUES (?, ?)');
    out.exec('BEGIN');
    for (const rel of listFiles(uploadsDir)) put.run(rel, fs.readFileSync(path.join(uploadsDir, rel)));
    out.exec('COMMIT');
  } finally {
    out.close();
  }
}

/** Ce qu'on sait d'un fichier de campagne avant de l'importer. */
export interface CampaignInfo {
  exportedAt: string;
  dbVersion: number;
  files: number;
  characters: number;
  creatures: number;
  spells: number;
  scenes: number;
}

/**
 * Vérifie un fichier .jdr : bien un export de cette appli, base intacte, pas plus récente que l'appli.
 * Lève une Error au message lisible sinon.
 */
export function inspectCampaign(file: string, appDbVersion: number): CampaignInfo {
  let db: DatabaseSync;
  try {
    db = new DatabaseSync(file, { readOnly: true });
  } catch {
    throw new Error("Ce fichier n'est pas un export de campagne JDR.");
  }
  try {
    const hasMeta = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = '_jdr_export_meta'").get();
    if (!hasMeta) throw new Error("Ce fichier n'est pas un export de campagne JDR.");
    const meta = new Map((db.prepare('SELECT key, value FROM _jdr_export_meta').all() as Row[]).map((r) => [String(r.key), String(r.value)]));
    if (meta.get('format') !== CAMPAIGN_FORMAT) throw new Error("Ce fichier n'est pas un export de campagne JDR.");
    if (Number(meta.get('format_version')) > CAMPAIGN_FORMAT_VERSION) {
      throw new Error("Ce fichier vient d'une version plus récente de l'appli : mets l'appli à jour avant de l'importer.");
    }
    const dbVersion = Number((db.prepare('PRAGMA user_version').get() as Row).user_version);
    if (dbVersion > appDbVersion) {
      throw new Error(`La base de ce fichier (v${dbVersion}) est plus récente que l'appli (v${appDbVersion}) : mets l'appli à jour.`);
    }
    const check = String((db.prepare('PRAGMA integrity_check').get() as Row).integrity_check);
    if (check !== 'ok') throw new Error('Le fichier est abîmé (contrôle de la base : ' + check + ').');
    const count = (table: string) => {
      const ok = db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(table);
      return ok ? Number((db.prepare(`SELECT count(*) AS n FROM "${table}"`).get() as Row).n) : 0;
    };
    return {
      exportedAt: meta.get('exported_at') ?? '',
      dbVersion,
      files: count('_jdr_export_files'),
      characters: count('characters'),
      creatures: count('creatures'),
      spells: count('spells'),
      scenes: count('scenes'),
    };
  } finally {
    db.close();
  }
}

/** Met le fichier vérifié de côté : il sera appliqué au prochain démarrage (applyPendingImport). */
export function stagePendingImport(dataDir: string, file: string) {
  fs.copyFileSync(file, path.join(dataDir, PENDING));
}

/**
 * Au démarrage, AVANT d'ouvrir la base : applique un import en attente.
 * La campagne actuelle n'est pas perdue : base et uploads/ partent dans backups/avant-import-<date>.
 * Renvoie true si un import a été appliqué.
 */
export function applyPendingImport(dataDir: string): boolean {
  const pending = path.join(dataDir, PENDING);
  if (!fs.existsSync(pending)) return false;
  const dbFile = path.join(dataDir, 'campagne.db');
  const uploadsDir = path.join(dataDir, 'uploads');
  let backupDir = path.join(dataDir, 'backups', `avant-import-${stamp()}`);
  for (let i = 2; fs.existsSync(backupDir); i++) backupDir = path.join(dataDir, 'backups', `avant-import-${stamp()}-${i}`);
  fs.mkdirSync(backupDir, { recursive: true });
  // Le fichier quitte « en attente » tout de suite : en cas d'échec, l'appli ne recommence pas à chaque démarrage.
  const work = path.join(backupDir, 'import.jdr');
  fs.renameSync(pending, work);

  // 1. Sauvegarde de la campagne actuelle (copie cohérente, journal compris)
  if (fs.existsSync(dbFile)) {
    const cur = new DatabaseSync(dbFile);
    cur.exec(`VACUUM INTO ${sqlPath(path.join(backupDir, 'campagne.db'))}`);
    cur.close();
  }
  if (fs.existsSync(uploadsDir)) fs.renameSync(uploadsDir, path.join(backupDir, 'uploads'));
  fs.mkdirSync(uploadsDir, { recursive: true });

  // 2. Fichiers (images, sons) : seulement à l'intérieur de uploads/
  const src = new DatabaseSync(work);
  try {
    for (const r of src.prepare('SELECT path, data FROM _jdr_export_files').all() as Row[]) {
      const target = safeTarget(uploadsDir, String(r.path));
      if (!target) continue;
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.writeFileSync(target, r.data as Uint8Array);
    }
    // 3. La base, sans les tables de l'export
    src.exec('DROP TABLE _jdr_export_files; DROP TABLE _jdr_export_meta;');
    for (const f of [dbFile, `${dbFile}-wal`, `${dbFile}-shm`]) fs.rmSync(f, { force: true });
    src.exec(`VACUUM INTO ${sqlPath(dbFile)}`);
  } finally {
    src.close();
  }
  fs.rmSync(work, { force: true }); // la copie de travail ; l'export reçu reste à son emplacement d'origine
  return true;
}
