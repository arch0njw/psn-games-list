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
    // Local, repeatable report file to verify a run from disk instead of
    // trusting narrated terminal output (see docs/design/issues-to-fix.md).
    // A self-contained HTML report is rendered from this file by the
    // package's `test` script (scripts/render-static-html-report.mjs) —
    // vitest's own built-in `html` reporter needs its page served over
    // HTTP (it fetches its data), which was worse for double-click viewing.
    reporters: ['default', 'json'],
    outputFile: 'test-results/results.json',
  },
  resolve: {
    alias: {
      '@psn-library/shared': resolve(__dirname, '../shared/src/index.ts'),
    },
  },
});
