import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSONFile } from 'lowdb/node';
import { Low } from 'lowdb';
import type { LibraryRecord, PlayedRecord, TransactionRecord } from '@psn-library/shared';

type Collection<T> = Record<string, T>;

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// packages/server/src/db (or dist/db) -> repo root
const DEFAULT_DATA_DIR = path.resolve(currentDir, '../../../../data');

/**
 * lowdb's `JSONFilePreset` swaps to an in-memory adapter whenever
 * `NODE_ENV=test` and never persists a freshly-created file to disk even
 * outside tests — so collections are built directly here to keep dev/test
 * behavior consistent and guarantee the JSON file exists after init.
 */
async function openCollection<T>(filePath: string): Promise<Low<Collection<T>>> {
  const db = new Low<Collection<T>>(new JSONFile(filePath), {});
  await db.read();
  await db.write();
  return db;
}

export class DbService {
  private constructor(
    private readonly libraryDb: Low<Collection<LibraryRecord>>,
    private readonly transactionsDb: Low<Collection<TransactionRecord>>,
    private readonly playedDb: Low<Collection<PlayedRecord>>,
  ) {}

  static async init(dataDir: string = DEFAULT_DATA_DIR): Promise<DbService> {
    await mkdir(dataDir, { recursive: true });

    const [libraryDb, transactionsDb, playedDb] = await Promise.all([
      openCollection<LibraryRecord>(path.join(dataDir, 'library.json')),
      openCollection<TransactionRecord>(path.join(dataDir, 'transactions.json')),
      openCollection<PlayedRecord>(path.join(dataDir, 'played.json')),
    ]);

    return new DbService(libraryDb, transactionsDb, playedDb);
  }

  getLibraryRecord(titleId: string): LibraryRecord | null {
    return this.libraryDb.data[titleId] ?? null;
  }

  getAllLibraryRecords(): LibraryRecord[] {
    return Object.values(this.libraryDb.data);
  }

  async upsertLibraryRecord(record: LibraryRecord): Promise<void> {
    this.libraryDb.data[record.titleId] = record;
    await this.libraryDb.write();
  }

  getTransactionRecord(titleId: string): TransactionRecord | null {
    return this.transactionsDb.data[titleId] ?? null;
  }

  getAllTransactionRecords(): TransactionRecord[] {
    return Object.values(this.transactionsDb.data);
  }

  async upsertTransactionRecord(record: TransactionRecord): Promise<void> {
    this.transactionsDb.data[record.titleId] = record;
    await this.transactionsDb.write();
  }

  getPlayedRecord(titleId: string): PlayedRecord | null {
    return this.playedDb.data[titleId] ?? null;
  }

  getAllPlayedRecords(): PlayedRecord[] {
    return Object.values(this.playedDb.data);
  }

  /**
   * Merges only the fields present on `record` into any existing entry for
   * `titleId`, so syncing partial play data never wipes fields another sync
   * already populated.
   */
  async upsertPlayedRecord(record: Partial<PlayedRecord> & { titleId: string }): Promise<void> {
    const existing = this.playedDb.data[record.titleId];
    this.playedDb.data[record.titleId] = { ...existing, ...record } as PlayedRecord;
    await this.playedDb.write();
  }
}
