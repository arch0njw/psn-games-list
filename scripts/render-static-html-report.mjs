#!/usr/bin/env node
// Reads this package's vitest JSON report (test-results/results.json,
// written by the `json` reporter in vitest.config.ts) and renders a
// self-contained HTML report (test-results/html/index.html) — all data
// inlined, no fetch(), so it opens directly from disk in any browser or
// IDE preview pane. Run from the package directory (cwd), after `vitest
// run`, by that package's `test` script.

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, relative } from 'node:path';

const resultsPath = join(process.cwd(), 'test-results', 'results.json');
const outDir = join(process.cwd(), 'test-results', 'html');

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function statusBadge(status) {
  const className = { passed: 'pass', failed: 'fail' }[status] ?? 'other';
  return `<span class="badge badge--${className}">${escapeHtml(status)}</span>`;
}

function renderAssertion(assertion) {
  const title = [...assertion.ancestorTitles, assertion.title].map(escapeHtml).join(' › ');
  const duration = assertion.duration != null ? `${assertion.duration}ms` : '';
  const failures = (assertion.failureMessages ?? [])
    .map((message) => `<pre class="failure">${escapeHtml(message)}</pre>`)
    .join('');
  return `
      <li class="test test--${assertion.status}">
        <div class="test-row">
          ${statusBadge(assertion.status)}
          <span class="test-title">${title}</span>
          <span class="test-duration">${duration}</span>
        </div>
        ${failures}
      </li>`;
}

function renderSuite(suite) {
  const passed = suite.assertionResults.filter((a) => a.status === 'passed').length;
  const total = suite.assertionResults.length;
  const displayName = relative(process.cwd(), suite.name);
  return `
    <section class="suite suite--${suite.status}">
      <h2>${statusBadge(suite.status)} ${escapeHtml(displayName)} <span class="suite-count">${passed}/${total}</span></h2>
      <ul class="tests">
        ${suite.assertionResults.map(renderAssertion).join('\n')}
      </ul>
    </section>`;
}

async function main() {
  let data;
  try {
    data = JSON.parse(await readFile(resultsPath, 'utf8'));
  } catch {
    console.warn(`No results file at ${resultsPath} — skipping HTML report.`);
    return;
  }

  const overallClass = data.success ? 'pass' : 'fail';
  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>Test report</title>
<style>
  body { font-family: system-ui, sans-serif; max-width: 880px; margin: 2.5rem auto; padding: 0 1rem; color: #1a1a1a; background: #fff; }
  h1 { font-size: 1.4rem; }
  h2 { font-size: 1rem; display: flex; align-items: center; gap: 0.5rem; }
  .summary { font-size: 0.9rem; color: #444; margin-bottom: 2rem; }
  .badge { display: inline-block; font-size: 0.72rem; font-weight: 700; text-transform: uppercase; padding: 0.1rem 0.4rem; border-radius: 4px; }
  .badge--pass { background: #e3f6e8; color: #0a7d2e; }
  .badge--fail { background: #fbe4e2; color: #b3261e; }
  .badge--other { background: #eee; color: #555; }
  .suite { border: 1px solid #ddd; border-radius: 8px; padding: 1rem 1.25rem; margin-bottom: 1rem; }
  .suite-count { font-weight: 400; color: #666; font-size: 0.85rem; }
  .tests { list-style: none; margin: 0.75rem 0 0; padding: 0; }
  .test { padding: 0.35rem 0; border-top: 1px solid #f0f0f0; }
  .test:first-child { border-top: none; }
  .test-row { display: flex; align-items: center; gap: 0.5rem; }
  .test-title { flex: 1; font-size: 0.9rem; }
  .test-duration { color: #999; font-size: 0.78rem; }
  .failure { background: #fff5f5; border: 1px solid #f3c6c2; border-radius: 6px; padding: 0.6rem 0.75rem; margin: 0.4rem 0 0; font-size: 0.78rem; overflow-x: auto; }
</style>
</head>
<body>
<h1>Test report <span class="badge badge--${overallClass}">${data.success ? 'pass' : 'fail'}</span></h1>
<p class="summary">
  ${data.numPassedTests}/${data.numTotalTests} tests passed across
  ${data.numPassedTestSuites}/${data.numTotalTestSuites} files —
  generated ${new Date(data.startTime).toLocaleString()}
</p>
${data.testResults.map(renderSuite).join('\n')}
</body>
</html>
`;

  await mkdir(outDir, { recursive: true });
  await writeFile(join(outDir, 'index.html'), html);
  console.log(`Static HTML report written to ${join(outDir, 'index.html')}`);
}

await main();
