const UNSAFE_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * DbService's collections are plain objects (`Record<string, T>`) persisted
 * as JSON, keyed by values that ultimately trace back to request params
 * (titleId, orderItemId). Bracket-assigning a key of "__proto__" doesn't
 * create an own property — it sets the object's actual prototype, corrupting
 * every plain object in the process (including unrelated `in`/property
 * lookups elsewhere). Any key reached from outside this process (an Express
 * route param, ingest script input) must be checked with this first.
 */
export function isUnsafeObjectKey(key: string): boolean {
  return UNSAFE_OBJECT_KEYS.has(key);
}
