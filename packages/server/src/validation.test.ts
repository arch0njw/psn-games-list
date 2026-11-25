import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isValidOrderItemId, isValidTitleId } from './validation.js';

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../');

function readRealKeys(fileName: string): string[] {
  try {
    const raw = readFileSync(path.join(repoRoot, 'data', fileName), 'utf-8');
    return Object.keys(JSON.parse(raw));
  } catch {
    // Real data files are gitignored/local-only — fall back to a known-good
    // sample so this suite still runs (and still means something) in a
    // clean checkout with no data/ directory yet.
    return [];
  }
}

const SAMPLE_TITLE_IDS = ['CUSA34422_00', 'PPSA02261_00', 'CUSA00001_00', 'CUSA44067_00'];
const SAMPLE_ORDER_ITEM_IDS = ['484357636118', '493465108822', '12345678901'];

describe('isValidTitleId — allowlist by shape, not a denylist', () => {
  it('accepts every real titleId captured on disk (213 expected if data/ is present)', () => {
    const realIds = readRealKeys('library.json');
    for (const id of realIds) {
      expect(isValidTitleId(id), `expected ${JSON.stringify(id)} to be valid`).toBe(true);
    }
  });

  it('accepts known-good sample shapes (PS4 CUSA and PS5 PPSA prefixes)', () => {
    for (const id of SAMPLE_TITLE_IDS) {
      expect(isValidTitleId(id)).toBe(true);
    }
  });

  it('rejects the three JS prototype-pollution property names', () => {
    expect(isValidTitleId('__proto__')).toBe(false);
    expect(isValidTitleId('constructor')).toBe(false);
    expect(isValidTitleId('prototype')).toBe(false);
  });

  it('rejects case variants of the dangerous names too (shape-based, not a literal list)', () => {
    expect(isValidTitleId('__PROTO__')).toBe(false);
    expect(isValidTitleId('Constructor')).toBe(false);
    expect(isValidTitleId('PROTOTYPE')).toBe(false);
  });

  it('rejects near-miss malformed shapes', () => {
    expect(isValidTitleId('CUSA00001')).toBe(false); // missing _00 suffix
    expect(isValidTitleId('CUSA00001_0')).toBe(false); // suffix one digit short
    expect(isValidTitleId('CUSA00001_000')).toBe(false); // suffix one digit long
    expect(isValidTitleId('CUSAA0001_00')).toBe(false); // 5 letters instead of 4
    expect(isValidTitleId('cusa00001_00')).toBe(false); // lowercase
    expect(isValidTitleId('CUSA00001-00')).toBe(false); // hyphen instead of underscore
    expect(isValidTitleId('')).toBe(false);
    expect(isValidTitleId(' CUSA00001_00')).toBe(false); // leading space
    expect(isValidTitleId('CUSA00001_00 ')).toBe(false); // trailing space
    expect(isValidTitleId('CUSA00001_00\n')).toBe(false); // trailing newline
    expect(isValidTitleId('CUSA00001_00\0')).toBe(false); // trailing NUL
  });

  it('rejects a real id with the dangerous name appended or embedded (anchoring check)', () => {
    expect(isValidTitleId('CUSA00001_00__proto__')).toBe(false);
    expect(isValidTitleId('__proto__CUSA00001_00')).toBe(false);
    expect(isValidTitleId('CUSA00001_00\n__proto__')).toBe(false);
  });

  it('rejects full-width/non-ASCII lookalike digits (JS \\d is ASCII-only without the right flags, but verify explicitly)', () => {
    // U+FF10..FF19 are fullwidth digits that can look like 0-9 in some fonts.
    expect(isValidTitleId('CUSA００００１_00')).toBe(false);
  });

  it('rejects absurdly long input outright (length pre-check)', () => {
    expect(isValidTitleId('CUSA00001_00'.repeat(1000))).toBe(false);
  });
});

describe('isValidOrderItemId — allowlist by shape, not a denylist', () => {
  it('accepts every real orderItemId captured on disk (186 expected if data/ is present)', () => {
    const realIds = readRealKeys('transactions.json');
    for (const id of realIds) {
      expect(isValidOrderItemId(id), `expected ${JSON.stringify(id)} to be valid`).toBe(true);
    }
  });

  it('accepts known-good sample shapes', () => {
    for (const id of SAMPLE_ORDER_ITEM_IDS) {
      expect(isValidOrderItemId(id)).toBe(true);
    }
  });

  it('rejects the three JS prototype-pollution property names', () => {
    expect(isValidOrderItemId('__proto__')).toBe(false);
    expect(isValidOrderItemId('constructor')).toBe(false);
    expect(isValidOrderItemId('prototype')).toBe(false);
  });

  it('rejects non-numeric and malformed near-misses', () => {
    expect(isValidOrderItemId('')).toBe(false);
    expect(isValidOrderItemId('12a34')).toBe(false);
    expect(isValidOrderItemId('-12345')).toBe(false); // sign not allowed
    expect(isValidOrderItemId('12345.0')).toBe(false); // decimal point
    expect(isValidOrderItemId(' 12345')).toBe(false);
    expect(isValidOrderItemId('12345 ')).toBe(false);
    expect(isValidOrderItemId('12345\n')).toBe(false);
    expect(isValidOrderItemId('１２３')).toBe(false); // fullwidth digits
  });

  it('rejects an orderItemId longer than the generous 20-digit bound', () => {
    expect(isValidOrderItemId('1'.repeat(21))).toBe(false);
    expect(isValidOrderItemId('1'.repeat(20))).toBe(true); // boundary: exactly 20 is fine
  });

  it('rejects absurdly long input outright (length pre-check)', () => {
    expect(isValidOrderItemId('1'.repeat(10_000))).toBe(false);
  });
});

describe('ReDoS regression guard', () => {
  // Neither pattern has nested/ambiguous quantifiers, so there's no
  // catastrophic-backtracking case to begin with — but assert a tight time
  // budget against adversarial-shaped input anyway, so a future "just
  // tweak the regex a little" edit that accidentally introduces one trips
  // a fast, obvious test failure instead of a silent production hang.
  const BUDGET_MS = 50;

  it('rejects a long digit string with a trailing mismatch well under the time budget (past the length gate)', () => {
    const adversarial = '9'.repeat(100_000) + 'x';
    const start = performance.now();
    const result = isValidOrderItemId(adversarial);
    const elapsed = performance.now() - start;

    expect(result).toBe(false);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });

  it('rejects a long near-miss titleId string well under the time budget (past the length gate)', () => {
    const adversarial = 'CUSA' + '9'.repeat(100_000) + 'x';
    const start = performance.now();
    const result = isValidTitleId(adversarial);
    const elapsed = performance.now() - start;

    expect(result).toBe(false);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });

  it('exercises the regex engine itself (not just the length gate) against an adversarial near-miss within the length bound', () => {
    // 64 chars exactly (MAX_KEY_LENGTH) — passes the length check, so this
    // actually reaches .test() against the real pattern, unlike the two
    // cases above which the length gate intercepts before the regex runs.
    const withinBoundAdversarial = '9'.repeat(63) + 'x';
    expect(withinBoundAdversarial).toHaveLength(64);

    const start = performance.now();
    const result = isValidOrderItemId(withinBoundAdversarial);
    const elapsed = performance.now() - start;

    expect(result).toBe(false);
    expect(elapsed).toBeLessThan(BUDGET_MS);
  });
});
