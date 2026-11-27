import net from 'node:net';
import path from 'node:path';
import { app, BrowserWindow, Menu, screen, shell } from 'electron';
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

  const port = await findFreePort(3000);
  const server = await startServer({
    port,
    dev: DEV,
    dataDir: app.getPath('userData'),
    webDir: path.join(app.getAppPath(), 'dist-web'),
  });
  app.on('before-quit', () => server.close());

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
