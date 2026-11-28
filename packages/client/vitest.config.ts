import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'path';

export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    passWithNoTests: true,
    // One reused worker avoids this WSL2 filesystem's concurrent-startup
    // race between parallel test-file workers.
    maxWorkers: 1,
    // Rendered into a static HTML report by scripts/render-static-html-report.mjs.
    reporters: ['default', 'json'],
    outputFile: 'test-results/results.json',
  },
  resolve: {
    alias: {
      '@psn-library/shared': resolve(__dirname, '../shared/src/index.ts'),
    },
  },
});
