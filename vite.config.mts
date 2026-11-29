import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

/**
 * Numéro de version de chaque construction. Il est inscrit dans le code des écrans ET dans
 * dist-web/build-id.txt (lu par le serveur) : un écran resté sur une ancienne version
 * (ex. la télé, ouverte avant une mise à jour) le voit et se recharge tout seul.
 */
const BUILD_ID = Date.now().toString(36);

const writeBuildId = (): Plugin => ({
  name: 'jdr-build-id',
  apply: 'build',
  generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'build-id.txt', source: BUILD_ID });
  },
});

export default defineConfig({
  define: { __BUILD_ID__: JSON.stringify(BUILD_ID) },
  plugins: [
    react(),
    // Version de secours pour les vieux navigateurs (Smart TV, vieilles tablettes) :
    // le navigateur charge automatiquement la version qu'il comprend.
    legacy({ targets: ['defaults', 'chrome >= 49', 'safari >= 10', 'samsung >= 5', 'firefox >= 52'] }),
    writeBuildId(),
  ],
  build: { outDir: 'dist-web', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
