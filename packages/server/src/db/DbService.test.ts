import { afterEach, describe, expect, it } from 'vitest';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DbService } from './DbService.js';

let tempDir: string | undefined;

async function createTempDataDir(): Promise<string> {
  tempDir = await mkdtemp(path.join(tmpdir(), 'psn-db-test-'));
  return tempDir;
}

afterEach(async () => {
  if (tempDir) {
    await rm(tempDir, { recursive: true, force: true });
    tempDir = undefined;
  }
});

describe('DbService.init', () => {
  it('creates the data directory and the record collection files', async () => {
    const dataDir = path.join(await createTempDataDir(), 'nested', 'data');

    await DbService.init(dataDir);
    const files = await readdir(dataDir);

    // auth.json is written lazily on first setAuthTokens call — lowdb's
    // write() no-ops when the in-memory value is still the `null` default.
    expect(files.sort()).toEqual([
      'ingestRuns.json',
      'library.json',
      'manualNotes.json',
      'manualPlayStatus.json',
      'played.json',
      'removed.json',
      'transactions.json',
    ]);
  });
});

describe('DbService auth tokens', () => {
  it('returns null when no tokens have been persisted', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(db.getAuthTokens()).toBeNull();
  });

  it('persists and returns tokens set via setAuthTokens', async () => {
    const dataDir = await createTempDataDir();
    const db = await DbService.init(dataDir);
    const tokens = { accessToken: 'access', refreshToken: 'refresh', expiresAt: 12345 };

    await db.setAuthTokens(tokens);

    expect(db.getAuthTokens()).toEqual(tokens);
    expect((await readdir(dataDir)).sort()).toContain('auth.json');
  });

  it('survives a fresh DbService instance reading the same directory', async () => {
    const dataDir = await createTempDataDir();
    const tokens = { accessToken: 'access', refreshToken: 'refresh', expiresAt: 12345 };

    const db = await DbService.init(dataDir);
    await db.setAuthTokens(tokens);

    const reopened = await DbService.init(dataDir);

    expect(reopened.getAuthTokens()).toEqual(tokens);
  });
});

describe('DbService played collection', () => {
  it('inserts a new played record for an unseen titleId', async () => {
    const db = await DbService.init(await createTempDataDir());

    await db.upsertPlayedRecord({
      titleId: 'CUSA00001_00',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-01-02T00:00:00.000Z',
      playDuration: 100,
    });

    expect(db.getPlayedRecord('CUSA00001_00')).toEqual({
      titleId: 'CUSA00001_00',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-01-02T00:00:00.000Z',
      playDuration: 100,
    });
  });

  it('merges a partial update without wiping untouched fields', async () => {
    const db = await DbService.init(await createTempDataDir());

    await db.upsertPlayedRecord({
      titleId: 'CUSA00001_00',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-01-02T00:00:00.000Z',
      playDuration: 100,
    });

    await db.upsertPlayedRecord({
      titleId: 'CUSA00001_00',
      lastPlayed: '2024-02-15T00:00:00.000Z',
    });

    expect(db.getPlayedRecord('CUSA00001_00')).toEqual({
      titleId: 'CUSA00001_00',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-02-15T00:00:00.000Z',
      playDuration: 100,
    });
  });

  it('returns null for a titleId that has never been synced', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(db.getPlayedRecord('ZZZZ99999_99')).toBeNull();
  });
});

describe('DbService removed collection (graveyard)', () => {
  const libraryRecord = {
    titleId: 'CUSA00001_00',
    productId: 'UP0000-CUSA00001_00-EXAMPLE0000000000',
    name: 'Media Player',
    imageUrl: null,
    category: null,
    platform: 'PS4',
  };

  it('excludes a removed titleId from getAllLibraryRecords', async () => {
    const db = await DbService.init(await createTempDataDir());
    await db.upsertLibraryRecord(libraryRecord);

    expect(db.getAllLibraryRecords()).toHaveLength(1);

    await db.removeLibraryRecord('CUSA00001_00');

    expect(db.getAllLibraryRecords()).toHaveLength(0);
  });

  it('keeps the removal even if the library record is re-synced afterward', async () => {
    const db = await DbService.init(await createTempDataDir());
    await db.upsertLibraryRecord(libraryRecord);
    await db.removeLibraryRecord('CUSA00001_00');

    // simulates a re-sync writing the same PSN data back
    await db.upsertLibraryRecord(libraryRecord);

    expect(db.getAllLibraryRecords()).toHaveLength(0);
    expect(db.getAllRemovedRecords()).toHaveLength(1);
  });

  it('returns null when removing a titleId with no library record', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(await db.removeLibraryRecord('ZZZZ99999_99')).toBeNull();
  });

  it('restores a removed record back into the library', async () => {
    const db = await DbService.init(await createTempDataDir());
    await db.upsertLibraryRecord(libraryRecord);
    await db.removeLibraryRecord('CUSA00001_00');

    const restored = await db.restoreLibraryRecord('CUSA00001_00');

    expect(restored).toBe(true);
    expect(db.getAllLibraryRecords()).toHaveLength(1);
    expect(db.getAllRemovedRecords()).toHaveLength(0);
  });

  it('returns false when restoring a titleId that was never removed', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(await db.restoreLibraryRecord('ZZZZ99999_99')).toBe(false);
  });
});

describe('DbService rejects unsafe object keys (prototype pollution)', () => {
  // DbService's collections are plain objects persisted as JSON; bracket-
  // assigning a key of "__proto__" doesn't create an own property — it sets
  // the object's actual prototype, corrupting every plain object in the
  // process. titleId/orderItemId ultimately trace back to request params, so
  // every write path that indexes a collection by one must refuse these keys.
  const libraryRecord = {
    titleId: '__proto__',
    productId: 'UP0000-EVIL-EXAMPLE0000000000',
    name: 'Malicious',
    imageUrl: null,
    category: null,
    platform: 'PS4',
  };

  it('upsertLibraryRecord silently refuses a "__proto__" titleId and does not pollute Object.prototype', async () => {
    const db = await DbService.init(await createTempDataDir());

    await db.upsertLibraryRecord(libraryRecord);

    expect(db.getAllLibraryRecords()).toHaveLength(0);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });

  it('removeLibraryRecord returns null for a "__proto__" titleId instead of operating on it', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(await db.removeLibraryRecord('__proto__')).toBeNull();
    expect(await db.removeLibraryRecord('constructor')).toBeNull();
  });

  it('restoreLibraryRecord returns false for unsafe keys', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(await db.restoreLibraryRecord('__proto__')).toBe(false);
    expect(await db.restoreLibraryRecord('prototype')).toBe(false);
  });

  it('setManualPlayStatus returns null for unsafe keys and does not persist anything', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(await db.setManualPlayStatus('__proto__', true)).toBeNull();
    expect(db.getAllManualPlayStatuses()).toHaveLength(0);
  });

  it('upsertTransactionRecord silently refuses a "__proto__" orderItemId', async () => {
    const db = await DbService.init(await createTempDataDir());

    await db.upsertTransactionRecord({
      orderItemId: '__proto__',
      skuId: 'EVIL',
      productId: 'EVIL',
      titleId: 'EVIL',
      name: 'Malicious',
      purchaseDate: null,
      imageUrl: null,
      price: null,
      currency: null,
    });

    expect(db.getAllTransactionRecords()).toHaveLength(0);
  });

  it('get* lookups return null for unsafe keys rather than reflecting the prototype object', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(db.getLibraryRecord('__proto__')).toBeNull();
    expect(db.getRemovedRecord('__proto__')).toBeNull();
    expect(db.getTransactionRecord('__proto__')).toBeNull();
    expect(db.getPlayedRecord('__proto__')).toBeNull();
    expect(db.getManualPlayStatus('__proto__')).toBeNull();
  });
});
