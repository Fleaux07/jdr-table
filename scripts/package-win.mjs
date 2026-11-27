// Fabrique release/JDR Table/ : le electron.exe OFFICIEL, non modifié, + notre appli dans resources/app.
//
// Pourquoi ? Smart App Control (Windows 11) bloque les .exe inconnus. electron-builder modifie
// le .exe à chaque build → fichier unique → bloqué au hasard. Le electron.exe officiel, lui,
// est connu de Microsoft et autorisé. Electron charge automatiquement l'appli de resources/app.
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'release', 'JDR Table');
const appDir = path.join(out, 'resources', 'app');
const electronDist = path.join(root, 'node_modules', 'electron', 'dist');

function step(msg) {
  console.log(`• ${msg}`);
}

// 1. Vider l'ancienne version (échoue proprement si l'appli est ouverte)
step('Nettoyage de release/JDR Table');
try {
  fs.rmSync(out, { recursive: true, force: true, maxRetries: 5, retryDelay: 1000 });
} catch (e) {
  console.error("\n✗ Impossible de remplacer l'ancienne version : ferme l'appli puis relance la commande.\n");
  process.exit(1);
}

// 2. Copier Electron tel quel (le .exe n'est PAS modifié)
step('Copie du electron.exe officiel');
fs.cpSync(electronDist, out, { recursive: true });
fs.rmSync(path.join(out, 'resources', 'default_app.asar'), { force: true });

// 3. Notre appli : code compilé + package.json
step("Copie de l'appli");
fs.mkdirSync(appDir, { recursive: true });
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
fs.writeFileSync(
  path.join(appDir, 'package.json'),
  JSON.stringify({ name: pkg.name, version: pkg.version, main: pkg.main, private: true }, null, 2),
);
for (const dir of ['dist-web', 'dist-electron']) {
  fs.cpSync(path.join(root, dir), path.join(appDir, dir), { recursive: true });
}

// 4. Les modules npm nécessaires au démarrage (dépendances de production uniquement)
step('Copie des modules npm de production');
const paths = execSync('npm ls --omit=dev --all --parseable', { cwd: root, encoding: 'utf8' })
  .split(/\r?\n/)
  .filter((p) => p && path.resolve(p) !== root);
for (const p of paths) {
  const rel = path.relative(root, p);
  if (!rel.startsWith('node_modules')) continue;
  fs.cpSync(p, path.join(appDir, rel), { recursive: true });
}

// 5. Un raccourci « JDR Table » (nom et icône plus parlants que electron.exe)
step('Création du raccourci');
const lnk = path.join(root, 'release', 'JDR Table.lnk');
const ps = `$s = (New-Object -ComObject WScript.Shell).CreateShortcut('${lnk.replace(/'/g, "''")}');
$s.TargetPath = '${path.join(out, 'electron.exe').replace(/'/g, "''")}';
$s.WorkingDirectory = '${out.replace(/'/g, "''")}';
$s.Description = 'JDR Table - écran MJ';
$s.Save()`;
execSync(`powershell -NoProfile -Command "${ps.replace(/"/g, '\\"').replace(/\r?\n/g, ' ')}"`);

console.log(`\n✓ Prêt : ${out}\n  Lance l'appli avec le raccourci release\\JDR Table.lnk (copie-le sur ton Bureau).`);
