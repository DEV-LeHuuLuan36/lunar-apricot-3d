import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

const tetSongAvailable = existsSync(resolve(import.meta.dirname, 'public/audio/tet-song.mp3'));

export default defineConfig({
  base: '/lunar-apricot-3d/',
  define: { __TET_SONG_AVAILABLE__: JSON.stringify(tetSongAvailable) },
  build: {
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replaceAll('\\', '/');
          if (normalized.includes('/node_modules/three/examples/')) return 'three-addons';
          if (normalized.includes('/node_modules/three/')) return 'three-core';
          if (normalized.includes('/node_modules/qrcode/')) return 'qrcode';
          if (normalized.includes('/node_modules/lucide/')) return 'lucide';
          return undefined;
        },
      },
    },
  },
});
