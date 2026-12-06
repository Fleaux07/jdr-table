import net from 'node:net';
import path from 'node:path';
import { app, BrowserWindow, dialog, Menu, screen, shell } from 'electron';
import { applyPendingImport } from './campaignFile.js';
import { openDatabase } from './db.js';
import { startServer } from './server.js';

const DEV = process.argv.includes('--dev');

/** Cherche un port libre à partir de 3000 (sur toutes les interfaces). */
function findFreePort(start: number): Promise<number> {
  return new Promise((resolve) => {
    const probe = net.createServer();
    probe.once('error', () => resolve(findFreePort(start + 1)));
    probe.listen(start, '0.0.0.0', () => probe.close(() => resolve(start)));
  });
}

async function main() {
  await app.whenReady();
  Menu.setApplicationMenu(null);

  // Base de données : %APPDATA%\jdr-table\campagne.db (+ copie de sauvegarde à chaque lancement)
  const dataDir = app.getPath('userData');
  // Une campagne importée (⚙️ Paramètres) attend le redémarrage : on l'applique AVANT d'ouvrir la base.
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
  const server = await startServer({
    port,
    dev: DEV,
    db,
    webDir: path.join(app.getAppPath(), 'dist-web'),
    openDataFolder: () => void shell.openPath(dataDir),
    relaunch: () => {
      app.relaunch();
      app.quit();
    },
    openFile: (file) => shell.openPath(file),
    pickFolder: async (title) => {
      const owner = BrowserWindow.getFocusedWindow();
      const opts = { title, properties: ['openDirectory' as const] };
      const r = owner ? await dialog.showOpenDialog(owner, opts) : await dialog.showOpenDialog(opts);
      return r.canceled ? null : (r.filePaths[0] ?? null);
    },
  });
  let closed = false;
  app.on('before-quit', () => {
    if (closed) return;
    closed = true;
    server.close(); // enregistre la scène en cours
    db.close();
  });

  const gm = new BrowserWindow({
    width: 1400,
    height: 900,
    title: 'JDR — Écran MJ',
    backgroundColor: '#1b1b1f',
  });
  gm.maximize();

  // Le bouton « Ouvrir l'écran joueurs ici » fait window.open('/player') :
  // on l'ouvre en plein écran, sur le 2e écran (la télé en HDMI) s'il existe.
  gm.webContents.setWindowOpenHandler(({ url }) => {
    const target = new URL(url);
    if (target.host !== `localhost:${port}`) {
      shell.openExternal(url);
      return { action: 'deny' };
    }
    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    const tv = displays.find((d) => d.id !== primary.id) ?? primary;
    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        x: tv.bounds.x,
        y: tv.bounds.y,
        width: tv.bounds.width,
        height: tv.bounds.height,
        fullscreen: tv.id !== primary.id,
        title: 'JDR — Écran joueurs',
        backgroundColor: '#000000',
        autoHideMenuBar: true,
      },
    };
  });

  await gm.loadURL(`http://localhost:${port}/`);
  if (DEV) gm.webContents.openDevTools({ mode: 'detach' });

  app.on('window-all-closed', () => app.quit());
}

main().catch((err) => {
  console.error(err);
  app.quit();
});
