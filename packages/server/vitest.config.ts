import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // tsconfig's `include: ["src"]` has no test-file exclusion, so `tsc`
    // (the build script) also compiles *.test.ts into dist/; excluded
    // explicitly so vitest doesn't pick up and double-run those too.
    exclude: ['**/node_modules/**', '**/dist/**'],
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
