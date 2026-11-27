#!/usr/bin/env node
// Writes a small untracked landing page at test-results/index.html linking
// to each package's own vitest HTML/JSON report (packages/*/test-results/).
// Vitest's reporters run per-process — this repo runs tests via `pnpm -r
// test`, one vitest run per package — so there's no single native "merged"
// report; this page is just a pointer to the per-package ones.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = dirname(dirname(fileURLToPath(import.meta.url)));
const packages = ['client', 'server'];

async function readSummary(pkg) {
  const resultsPath = join(rootDir, 'packages', pkg, 'test-results', 'results.json');
  try {
    const raw = await readFile(resultsPath, 'utf8');
    const data = JSON.parse(raw);
    return {
      pkg,
      ran: true,
      success: data.success,
      numTotalTests: data.numTotalTests,
      numPassedTests: data.numPassedTests,
      numFailedTests: data.numFailedTests,
    };
  } catch {
    return { pkg, ran: false };
  }
}

function card(summary) {
  const htmlReportHref = `../packages/${summary.pkg}/test-results/html/index.html`;
  const jsonReportHref = `../packages/${summary.pkg}/test-results/results.json`;

  if (!summary.ran) {
    return `
    <section class="card card--missing">
      <h2>${summary.pkg}</h2>
      <p class="status">No report found — run <code>pnpm --filter @psn-library/${summary.pkg} test</code>.</p>
    </section>`;
  }

  const statusClass = summary.success ? 'status--pass' : 'status--fail';
  const statusText = summary.success
    ? `${summary.numPassedTests}/${summary.numTotalTests} passed`
    : `${summary.numFailedTests} of ${summary.numTotalTests} failed`;

  return `
    <section class="card">
      <h2>${summary.pkg}</h2>
      <p class="status ${statusClass}">${statusText}</p>
      <div class="links">
        <a href="${htmlReportHref}">HTML report</a>
        <a href="${jsonReportHref}">Raw JSON</a>
      </div>
      <p class="note">The HTML report fetches its data, so it needs serving —
        e.g. <code>npx vite preview --outDir packages/${summary.pkg}/test-results/html</code>.</p>
    </section>`;
}

const summaries = await Promise.all(packages.map(readSummary));

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Test reports</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 640px; margin: 3rem auto; padding: 0 1rem; color: #1a1a1a; background: #fff; }
  h1 { font-size: 1.4rem; }
  .generated { color: #666; font-size: 0.85rem; margin-bottom: 2rem; }
  .card { border: 1px solid #ddd; border-radius: 8px; padding: 1rem 1.25rem; margin-bottom: 1rem; }
  .card h2 { margin: 0 0 0.5rem; text-transform: capitalize; font-size: 1.1rem; }
  .status { font-weight: 600; margin: 0 0 0.75rem; }
  .status--pass { color: #0a7d2e; }
  .status--fail { color: #b3261e; }
  .card--missing .status { font-weight: 400; color: #666; }
  .links a { margin-right: 1rem; }
  .note { color: #666; font-size: 0.8rem; margin: 0.75rem 0 0; }
  code { background: #f2f2f2; padding: 0.1rem 0.3rem; border-radius: 4px; }
</style>
</head>
<body>
<h1>psn-games-list test reports</h1>
<p class="generated">Generated ${new Date().toLocaleString()}</p>
${summaries.map(card).join('\n')}
</body>
</html>
`;

const outDir = join(rootDir, 'test-results');
await mkdir(outDir, { recursive: true });
await writeFile(join(outDir, 'index.html'), html);
console.log(`Test report index written to ${join(outDir, 'index.html')}`);
