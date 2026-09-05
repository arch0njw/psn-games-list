import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@psn-library/shared': resolve(__dirname, '../shared/src/index.ts'),
    },
  },
  server: {
    // inotify doesn't reliably see changes on a WSL-mounted drive (/mnt/*),
    // so HMR silently misses edits without polling.
    watch: { usePolling: true },
  },
});
