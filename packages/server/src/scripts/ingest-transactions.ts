/**
 * Ingests raw PSN transactionHistoryRetrieve / unifiedTransactionHistoryRetrieve
 * JSON responses (one page per line, as manually captured via DevTools — see
 * Config: Transactions in the app for the capture steps) into transactions.json.
 *
 * Insert-only: never overwrites an existing record. Anything that isn't a
 * clean new insert (duplicate, conflicting data, unparseable input, an
 * unrecognized page shape) is recorded on the IngestRun instead of silently
 * applied, so a human decides what to do with it. The run itself is
 * persisted via DbService and viewable in the app at Config → Import History.
 *
 * Usage: pnpm --filter @psn-library/server ingest:transactions [path/to/raw-file.txt]
 */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  IngestIntraFileConflict,
  IngestRun,
  IngestSkippedLine,
  IngestStoreConflict,
  TransactionRecord,
} from '@psn-library/shared';
import { DbService } from '../db/DbService.js';
import { transactionsToRecords, type Transaction } from '../psn/transactionParsing.js';

const currentDir = path.dirname(fileURLToPath(import.meta.url));
// packages/server/src/scripts -> repo root
const REPO_ROOT = path.resolve(currentDir, '../../../../');
const DEFAULT_INPUT_PATH = path.join(REPO_ROOT, 'docs/raw-data-from-endpoint.txt');

const TRANSACTION_OP_NAMES = ['transactionHistoryRetrieve', 'unifiedTransactionHistoryRetrieve'] as const;

function deepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function extractTransactions(parsed: unknown): { transactions: Transaction[] } | { skippedReason: string } {
  if (typeof parsed !== 'object' || parsed === null || !('data' in parsed)) {
    return { skippedReason: 'no "data" key' };
  }
  const data = (parsed as { data: unknown }).data;
  if (typeof data !== 'object' || data === null) {
    return { skippedReason: '"data" is not an object' };
  }

  for (const opName of TRANSACTION_OP_NAMES) {
    if (opName in data) {
      const op = (data as Record<string, unknown>)[opName];
      if (typeof op === 'object' && op !== null && 'transactions' in op) {
        return { transactions: (op as { transactions: Transaction[] }).transactions };
      }
    }
  }

  const presentOps = Object.keys(data as Record<string, unknown>).join(', ') || '(none)';
  return { skippedReason: `not a transaction history page — found operation(s): ${presentOps}` };
}

async function main() {
  const inputPath = process.argv[2] ? path.resolve(process.argv[2]) : DEFAULT_INPUT_PATH;
  const raw = await readFile(inputPath, 'utf-8');
  const lines = raw.split('\n');

  const skippedLines: IngestSkippedLine[] = [];
  const recordsByOrderItemId = new Map<string, TransactionRecord[]>();

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const lineNumber = i + 1;
    if (!line) continue;

    let parsed: unknown;
    try {
      parsed = JSON.parse(line);
    } catch {
      skippedLines.push({ line: lineNumber, reason: 'not valid JSON', excerpt: line.slice(0, 120) });
      continue;
    }

    const result = extractTransactions(parsed);
    if ('skippedReason' in result) {
      skippedLines.push({ line: lineNumber, reason: result.skippedReason, excerpt: line.slice(0, 120) });
      continue;
    }

    for (const record of transactionsToRecords(result.transactions)) {
      const existing = recordsByOrderItemId.get(record.orderItemId);
      if (existing) {
        existing.push(record);
      } else {
        recordsByOrderItemId.set(record.orderItemId, [record]);
      }
    }
  }

  const intraFileConflicts: IngestIntraFileConflict[] = [];
  const resolvedCandidates = new Map<string, TransactionRecord>();

  for (const [orderItemId, variants] of recordsByOrderItemId) {
    const first = variants[0];
    const allMatch = variants.every((v) => deepEqual(v, first));
    if (allMatch) {
      resolvedCandidates.set(orderItemId, first);
    } else {
      intraFileConflicts.push({ orderItemId, variants });
    }
  }

  const db = await DbService.init();
  const existingByOrderItemId = new Map(db.getAllTransactionRecords().map((r) => [r.orderItemId, r]));

  const inserted: TransactionRecord[] = [];
  const alreadyPresentOrderItemIds: string[] = [];
  const storeConflicts: IngestStoreConflict[] = [];

  for (const [orderItemId, candidate] of resolvedCandidates) {
    const existing = existingByOrderItemId.get(orderItemId);
    if (!existing) {
      inserted.push(candidate);
      await db.upsertTransactionRecord(candidate);
    } else if (deepEqual(existing, candidate)) {
      alreadyPresentOrderItemIds.push(orderItemId);
    } else {
      storeConflicts.push({ orderItemId, existing, incoming: candidate });
    }
  }

  const runAt = new Date().toISOString();
  const run: IngestRun = {
    id: runAt,
    runAt,
    inputPath,
    inserted,
    alreadyPresentOrderItemIds,
    storeConflicts,
    intraFileConflicts,
    skippedLines,
  };
  await db.addIngestRun(run);

  console.log(`Parsed ${recordsByOrderItemId.size} unique order items from ${lines.length} lines.`);
  console.log(`Inserted: ${inserted.length}`);
  console.log(`Already present (duplicate): ${alreadyPresentOrderItemIds.length}`);
  console.log(`Conflicts vs existing store: ${storeConflicts.length}`);
  console.log(`Conflicts within the input file itself: ${intraFileConflicts.length}`);
  console.log(`Skipped lines (unparseable / non-transaction pages): ${skippedLines.length}`);
  console.log(`\nRun recorded — view it in the app at Config → Import History.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
