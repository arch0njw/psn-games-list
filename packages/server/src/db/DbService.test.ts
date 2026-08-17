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
  it('creates the data directory and the three record collection files', async () => {
    const dataDir = path.join(await createTempDataDir(), 'nested', 'data');

    await DbService.init(dataDir);
    const files = await readdir(dataDir);

    // auth.json is written lazily on first setAuthTokens call — lowdb's
    // write() no-ops when the in-memory value is still the `null` default.
    expect(files.sort()).toEqual(['library.json', 'played.json', 'transactions.json']);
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
