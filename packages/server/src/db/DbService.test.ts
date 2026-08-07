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
  it('creates the data directory and all three JSON files', async () => {
    const dataDir = path.join(await createTempDataDir(), 'nested', 'data');

    await DbService.init(dataDir);
    const files = await readdir(dataDir);

    expect(files.sort()).toEqual(['library.json', 'played.json', 'transactions.json']);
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
