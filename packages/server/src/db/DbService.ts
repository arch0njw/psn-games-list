import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSONFile } from 'lowdb/node';
import { Low } from 'lowdb';
import type {
  IngestRun,
  LibraryRecord,
  ManualNote,
  ManualPlayStatus,
  PlayedRecord,
  RemovedRecord,
  StoredAuthTokens,
  TransactionRecord,
} from '@psn-library/shared';
import { isValidOrderItemId, isValidTitleId } from '../validation.js';

type Collection<T> = Record<string, T>;

const currentDir = path.dirname(fileURLToPath(import.meta.url));

// packages/server/src/db (or dist/db) -> repo root
const DEFAULT_DATA_DIR = path.resolve(currentDir, '../../../../data');

/**
 * lowdb's `JSONFilePreset` swaps to an in-memory adapter whenever
 * `NODE_ENV=test` and never persists a freshly-created file to disk even
 * outside tests — so collections are built directly here to keep dev/test
 * behavior consistent and guarantee the JSON file exists after init.
 *
 * Only writes when the file doesn't exist yet (first-ever run). Writing
 * unconditionally on every init is a real hazard: more than one Node process
 * can hold a DbService at once (the dev server plus a one-off script like
 * ingest-transactions.ts), and a blanket write-back replays whatever this
 * process read at its own startup — silently clobbering a change another
 * process made to the same file afterward (e.g. a concurrent "Remove" in the
 * running app reverting because a script's init overwrote removed.json with
 * its own, now-stale, in-memory copy).
 */
async function openCollection<T>(filePath: string): Promise<Low<Collection<T>>> {
  const isNew = !existsSync(filePath);
  const db = new Low<Collection<T>>(new JSONFile(filePath), {});
  await db.read();
  if (isNew) await db.write();
  return db;
}

async function openValue<T>(filePath: string, defaultValue: T): Promise<Low<T>> {
  const isNew = !existsSync(filePath);
  const db = new Low<T>(new JSONFile(filePath), defaultValue);
  await db.read();
  if (isNew) await db.write();
  return db;
}

export class DbService {
  private constructor(
    private readonly libraryDb: Low<Collection<LibraryRecord>>,
    private readonly transactionsDb: Low<Collection<TransactionRecord>>,
    private readonly playedDb: Low<Collection<PlayedRecord>>,
    private readonly authDb: Low<StoredAuthTokens | null>,
    private readonly removedDb: Low<Collection<RemovedRecord>>,
    private readonly manualPlayDb: Low<Collection<ManualPlayStatus>>,
    private readonly ingestRunsDb: Low<Collection<IngestRun>>,
    private readonly manualNotesDb: Low<Collection<ManualNote>>,
  ) {}

  static async init(dataDir: string = DEFAULT_DATA_DIR): Promise<DbService> {
    await mkdir(dataDir, { recursive: true });

    const [libraryDb, transactionsDb, playedDb, authDb, removedDb, manualPlayDb, ingestRunsDb, manualNotesDb] =
      await Promise.all([
        openCollection<LibraryRecord>(path.join(dataDir, 'library.json')),
        openCollection<TransactionRecord>(path.join(dataDir, 'transactions.json')),
        openCollection<PlayedRecord>(path.join(dataDir, 'played.json')),
        openValue<StoredAuthTokens | null>(path.join(dataDir, 'auth.json'), null),
        openCollection<RemovedRecord>(path.join(dataDir, 'removed.json')),
        openCollection<ManualPlayStatus>(path.join(dataDir, 'manualPlayStatus.json')),
        openCollection<IngestRun>(path.join(dataDir, 'ingestRuns.json')),
        openCollection<ManualNote>(path.join(dataDir, 'manualNotes.json')),
      ]);

    return new DbService(
      libraryDb,
      transactionsDb,
      playedDb,
      authDb,
      removedDb,
      manualPlayDb,
      ingestRunsDb,
      manualNotesDb,
    );
  }

  getLibraryRecord(titleId: string): LibraryRecord | null {
    if (!isValidTitleId(titleId)) return null;
    return this.libraryDb.data[titleId] ?? null;
  }

  /** Excludes titles present in the `removed` collection — a removal is a durable
   * local decision that survives re-syncing the raw PSN library data. */
  getAllLibraryRecords(): LibraryRecord[] {
    return Object.values(this.libraryDb.data).filter((record) => !(record.titleId in this.removedDb.data));
  }

  async upsertLibraryRecord(record: LibraryRecord): Promise<void> {
    if (!isValidTitleId(record.titleId)) return;
    this.libraryDb.data[record.titleId] = record;
    await this.libraryDb.write();
  }

  getRemovedRecord(titleId: string): RemovedRecord | null {
    if (!isValidTitleId(titleId)) return null;
    return this.removedDb.data[titleId] ?? null;
  }

  getAllRemovedRecords(): RemovedRecord[] {
    return Object.values(this.removedDb.data);
  }

  /** Moves a library record to the graveyard. The underlying library.json entry
   * is left untouched (still the raw record of what PSN reports) — exclusion
   * from getAllLibraryRecords is what actually hides it. */
  async removeLibraryRecord(titleId: string): Promise<RemovedRecord | null> {
    if (!isValidTitleId(titleId)) return null;
    const record = this.getLibraryRecord(titleId);
    if (!record) return null;

    const removed: RemovedRecord = { ...record, removedAt: new Date().toISOString() };
    this.removedDb.data[titleId] = removed;
    await this.removedDb.write();
    return removed;
  }

  async restoreLibraryRecord(titleId: string): Promise<boolean> {
    if (!isValidTitleId(titleId)) return false;
    if (!(titleId in this.removedDb.data)) return false;
    delete this.removedDb.data[titleId];
    await this.removedDb.write();
    return true;
  }

  getTransactionRecord(orderItemId: string): TransactionRecord | null {
    if (!isValidOrderItemId(orderItemId)) return null;
    return this.transactionsDb.data[orderItemId] ?? null;
  }

  getAllTransactionRecords(): TransactionRecord[] {
    return Object.values(this.transactionsDb.data);
  }

  async upsertTransactionRecord(record: TransactionRecord): Promise<void> {
    if (!isValidOrderItemId(record.orderItemId)) return;
    this.transactionsDb.data[record.orderItemId] = record;
    await this.transactionsDb.write();
  }

  getPlayedRecord(titleId: string): PlayedRecord | null {
    if (!isValidTitleId(titleId)) return null;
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
    if (!isValidTitleId(record.titleId)) return;
    const existing = this.playedDb.data[record.titleId];
    this.playedDb.data[record.titleId] = { ...existing, ...record } as PlayedRecord;
    await this.playedDb.write();
  }

  getAuthTokens(): StoredAuthTokens | null {
    return this.authDb.data;
  }

  async setAuthTokens(tokens: StoredAuthTokens | null): Promise<void> {
    this.authDb.data = tokens;
    await this.authDb.write();
  }

  getManualPlayStatus(titleId: string): ManualPlayStatus | null {
    if (!isValidTitleId(titleId)) return null;
    return this.manualPlayDb.data[titleId] ?? null;
  }

  getAllManualPlayStatuses(): ManualPlayStatus[] {
    return Object.values(this.manualPlayDb.data);
  }

  async setManualPlayStatus(titleId: string, played: boolean): Promise<ManualPlayStatus | null> {
    if (!isValidTitleId(titleId)) return null;
    const status: ManualPlayStatus = { titleId, played, updatedAt: new Date().toISOString() };
    this.manualPlayDb.data[titleId] = status;
    await this.manualPlayDb.write();
    return status;
  }

  getManualNote(titleId: string): ManualNote | null {
    if (!isValidTitleId(titleId)) return null;
    return this.manualNotesDb.data[titleId] ?? null;
  }

  getAllManualNotes(): ManualNote[] {
    return Object.values(this.manualNotesDb.data);
  }

  async setManualNote(titleId: string, text: string): Promise<ManualNote | null> {
    if (!isValidTitleId(titleId)) return null;
    const note: ManualNote = { titleId, text, updatedAt: new Date().toISOString() };
    this.manualNotesDb.data[titleId] = note;
    await this.manualNotesDb.write();
    return note;
  }

  getAllIngestRuns(): IngestRun[] {
    return Object.values(this.ingestRunsDb.data).sort((a, b) => b.runAt.localeCompare(a.runAt));
  }

  // run.id is a server-generated ISO timestamp (never a route param), so it
  // doesn't need the titleId/orderItemId allowlist checks above.
  async addIngestRun(run: IngestRun): Promise<void> {
    this.ingestRunsDb.data[run.id] = run;
    await this.ingestRunsDb.write();
  }
}
