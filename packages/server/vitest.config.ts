import { defineConfig } from 'vitest/config';
import { resolve } from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    // tsconfig's `include: ["src"]` has no test-file exclusion, so `tsc`
    // (the build script) compiles *.test.ts into dist/ too. Vitest's default
    // excludes apparently don't reliably keep that out on every version (a
    // version bump made it start picking up dist/*.test.js alongside the
    // real src/*.test.ts, silently doubling every test) - excluded
    // explicitly here instead of relying on defaults again.
    exclude: ['**/node_modules/**', '**/dist/**'],
    // Local, repeatable report files to verify a run from disk instead of
    // trusting narrated terminal output (see docs/design/issues-to-fix.md):
    // json for machine-readable grepping, html for a browsable report. The
    // html report fetches its data over `fetch()`, so opening the file
    // directly (file://) won't load it — serve it, e.g.
    // `npx vite preview --outDir test-results/html`.
    reporters: ['default', 'json', ['html', { outputDir: 'test-results/html' }]],
    outputFile: 'test-results/results.json',
  },
  resolve: {
    alias: {
      '@psn-library/shared': resolve(__dirname, '../shared/src/index.ts'),
    },
  },
});
