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
      titleId: 'CUSA00001',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-01-02T00:00:00.000Z',
      playDuration: 100,
    });

    expect(db.getPlayedRecord('CUSA00001')).toEqual({
      titleId: 'CUSA00001',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-01-02T00:00:00.000Z',
      playDuration: 100,
    });
  });

  it('merges a partial update without wiping untouched fields', async () => {
    const db = await DbService.init(await createTempDataDir());

    await db.upsertPlayedRecord({
      titleId: 'CUSA00001',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-01-02T00:00:00.000Z',
      playDuration: 100,
    });

    await db.upsertPlayedRecord({
      titleId: 'CUSA00001',
      lastPlayed: '2024-02-15T00:00:00.000Z',
    });

    expect(db.getPlayedRecord('CUSA00001')).toEqual({
      titleId: 'CUSA00001',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2024-02-15T00:00:00.000Z',
      playDuration: 100,
    });
  });

  it('returns null for a titleId that has never been synced', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(db.getPlayedRecord('UNKNOWN')).toBeNull();
  });
});

describe('DbService removed collection (graveyard)', () => {
  const libraryRecord = {
    titleId: 'CUSA00001',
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

    await db.removeLibraryRecord('CUSA00001');

    expect(db.getAllLibraryRecords()).toHaveLength(0);
  });

  it('keeps the removal even if the library record is re-synced afterward', async () => {
    const db = await DbService.init(await createTempDataDir());
    await db.upsertLibraryRecord(libraryRecord);
    await db.removeLibraryRecord('CUSA00001');

    // simulates a re-sync writing the same PSN data back
    await db.upsertLibraryRecord(libraryRecord);

    expect(db.getAllLibraryRecords()).toHaveLength(0);
    expect(db.getAllRemovedRecords()).toHaveLength(1);
  });

  it('returns null when removing a titleId with no library record', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(await db.removeLibraryRecord('UNKNOWN')).toBeNull();
  });

  it('restores a removed record back into the library', async () => {
    const db = await DbService.init(await createTempDataDir());
    await db.upsertLibraryRecord(libraryRecord);
    await db.removeLibraryRecord('CUSA00001');

    const restored = await db.restoreLibraryRecord('CUSA00001');

    expect(restored).toBe(true);
    expect(db.getAllLibraryRecords()).toHaveLength(1);
    expect(db.getAllRemovedRecords()).toHaveLength(0);
  });

  it('returns false when restoring a titleId that was never removed', async () => {
    const db = await DbService.init(await createTempDataDir());

    expect(await db.restoreLibraryRecord('UNKNOWN')).toBe(false);
  });
});
