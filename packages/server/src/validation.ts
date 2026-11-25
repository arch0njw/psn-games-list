/**
 * Allowlist, not denylist. DbService's collections are plain objects
 * (`Record<string, T>`) persisted as JSON, keyed by values that trace back to
 * request params (titleId, orderItemId). A denylist of specific dangerous
 * key names ("__proto__", "constructor", "prototype") only ever covers the
 * cases you thought of — these validators instead check that a key matches
 * the actual shape PSN's own identifiers always have, rejecting anything
 * that doesn't, by construction.
 *
 * Shapes below were verified against every real id captured this project has
 * on disk (213 titleIds across data/library.json, 186 orderItemIds across
 * data/transactions.json) — zero exceptions to either pattern.
 *
 * ReDoS safety: both patterns use only fixed-count or single, non-nested
 * quantifiers over non-overlapping character classes (no `(x+)+`-shaped
 * ambiguity), so matching is linear in input length with no catastrophic-
 * backtracking case. The length pre-check below is cheap defense-in-depth on
 * top of that, not a workaround for a backtracking risk — see
 * validation.test.ts for a timing-based regression guard.
 */

const MAX_KEY_LENGTH = 64;

// e.g. "CUSA34422_00" (PS4), "PPSA02261_00" (PS5): 4 uppercase letters, 5
// digits, underscore, 2 digits.
const TITLE_ID_PATTERN = /^[A-Z]{4}\d{5}_\d{2}$/;

// e.g. "484357636118": PSN's own line-item id, purely numeric. Real lengths
// observed are 11-12 digits; bounded generously to 20 to tolerate growth
// without opening the door to unbounded-length input.
const ORDER_ITEM_ID_PATTERN = /^\d{1,20}$/;

export function isValidTitleId(key: string): boolean {
  return key.length <= MAX_KEY_LENGTH && TITLE_ID_PATTERN.test(key);
}

export function isValidOrderItemId(key: string): boolean {
  return key.length <= MAX_KEY_LENGTH && ORDER_ITEM_ID_PATTERN.test(key);
}
