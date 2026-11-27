import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import legacy from '@vitejs/plugin-legacy';

export default defineConfig({
  plugins: [
    react(),
    // Version de secours pour les vieux navigateurs (Smart TV, vieilles tablettes) :
    // le navigateur charge automatiquement la version qu'il comprend.
    legacy({ targets: ['defaults', 'chrome >= 49', 'safari >= 10', 'samsung >= 5', 'firefox >= 52'] }),
  ],
  build: { outDir: 'dist-web', emptyOutDir: true, chunkSizeWarningLimit: 1500 },
});
