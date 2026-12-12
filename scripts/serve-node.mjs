// Lanceur de secours : l'appli sans Electron, quand Windows (Contrôle intelligent des applications) bloque
// electron.exe. Même serveur, même base (%APPDATA%\jdr-table\campagne.db), mêmes écrans ; l'écran du MJ s'ouvre
// dans le navigateur. Node.js est signé : Windows ne le bloque pas.
//
// Lancement : double-clic sur « JDR Table (secours).cmd » à la racine du projet (ou `node scripts/serve-node.mjs`).
// Il faut que l'appli soit compilée (`npm run build`, fait aussi par `npm run build:win`).
// Fermer : Ctrl+C dans la fenêtre noire (la carte en cours est enregistrée).

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const built = path.join(repo, 'dist-electron', 'electron');
const webDir = path.join(repo, 'dist-web');
if (!fs.existsSync(path.join(built, 'server.js')) || !fs.existsSync(path.join(webDir, 'index.html'))) {
  console.error("L'appli n'est pas compilée : lance d'abord `npm run build` dans le dossier du projet.");
  process.exit(1);
}

// Même dossier de données qu'Electron (app.getPath('userData') = %APPDATA%\jdr-table)
const dataDir = path.join(process.env.APPDATA ?? path.join(process.env.USERPROFILE ?? '.', 'AppData', 'Roaming'), 'jdr-table');
fs.mkdirSync(dataDir, { recursive: true });

const { applyPendingImport } = await import(pathToFileURL(path.join(built, 'campaignFile.js')).href);
const { openDatabase } = await import(pathToFileURL(path.join(built, 'db.js')).href);
const { startServer } = await import(pathToFileURL(path.join(built, 'server.js')).href);

/** Cherche un port libre à partir de 3000 (comme l'appli Electron). */
function findFreePort(start) {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(findFreePort(start + 1)));
    probe.listen(start, '0.0.0.0', () => probe.close(() => resolve(start)));
  });
}

/** Ouvre un fichier, un dossier ou une adresse avec le programme de Windows associé. */
const openWithWindows = (target) => spawn('cmd', ['/c', 'start', '', target], { detached: true, stdio: 'ignore' }).unref();

try {
  if (applyPendingImport(dataDir)) console.log('Campagne importée.');
} catch (e) {
  console.error('Import de la campagne impossible :', e);
}
const db = openDatabase(dataDir);
try {
  db.backup();
} catch (e) {
  console.error('Sauvegarde impossible :', e);
}

const port = await findFreePort(3000);
let server;
let closed = false;
const shutdown = (code = 0) => {
  if (closed) return;
  closed = true;
  try {
    server?.close(); // enregistre la carte en cours
    db.close();
  } catch (e) {
    console.error(e);
  }
  process.exit(code);
};

server = await startServer({
  port,
  dev: false,
  db,
  webDir,
  openDataFolder: () => openWithWindows(dataDir),
  // Import d'une campagne : le .cmd relance le serveur quand il se termine avec le code 3.
  relaunch: () => setTimeout(() => shutdown(3), 300),
  openFile: async (file) => {
    openWithWindows(file);
    return '';
  },
  pickFolder: async () => {
    console.log("Choix d'un dossier : pas disponible dans le lanceur de secours (tape le chemin, ou passe par l'appli).");
    return null;
  },
});

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));
process.on('SIGHUP', () => shutdown(0)); // fenêtre fermée

const url = `http://localhost:${port}/`;
console.log(`\nJDR Table (secours) : ${url}`);
console.log('Écran du MJ ouvert dans le navigateur. Pour fermer : Ctrl+C ici (la carte est enregistrée).\n');
if (!process.argv.includes('--no-browser')) openWithWindows(url);
