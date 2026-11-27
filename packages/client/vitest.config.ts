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
    // Vitest 4 on this WSL2 setup (slow /mnt/d filesystem, accessed via 9P)
    // intermittently times out starting a worker when several spin up
    // concurrently for parallel test files - reproduced on ~3 of 4 runs, a
    // different file failing each time (not file-specific), so it's
    // concurrent cold-start contention, not a per-file problem.
    // `fileParallelism: false` alone "fixed" the race but made every file
    // pay its own fresh-process cold-start cost serially (392s for 12
    // files, almost entirely I/O wait, not test time - confirmed clean:
    // 30/30 passed). singleFork keeps one already-warm worker process for
    // the whole run instead - still no concurrent workers to race, but the
    // cold-start cost is paid once, not once per file.
    singleFork: true,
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
