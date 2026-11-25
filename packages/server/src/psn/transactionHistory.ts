import type { AuthorizationPayload } from 'psn-api';
import type { TransactionRecord } from '@psn-library/shared';
import { callPersistedQuery } from './psnGraphql.js';
import { transactionsToRecords, type Transaction } from './transactionParsing.js';

const TRANSACTION_HISTORY_HASH = '496f6f30273e14e92498da51447f773b1c9e30c3cfefb8739627c31673d08751';

// Predates PSN itself; matches the "give me everything" lower bound the web
// client sends on first load.
const EARLIEST_DATE = '1994-12-03T00:00:00.000Z';

const PAGE_LIMIT = 100;

interface TransactionHistoryResponse {
  data: {
    transactionHistoryRetrieve: {
      hasMore: boolean;
      nextEndDate: string | null;
      transactions: Transaction[];
    };
  };
}

/**
 * Pages backward through PSN's transaction history until `hasMore` is false.
 * Calls `onPage` with each page's records as they arrive, so a caller can
 * persist incrementally — if a later page's request throws, pages already
 * fetched aren't lost, only the remainder. Returns the total count of records
 * across all pages that succeeded before any failure.
 */
export async function fetchAllTransactionRecords(
  authorization: AuthorizationPayload,
  onPage: (records: TransactionRecord[]) => Promise<void> | void,
): Promise<number> {
  let endDate = new Date().toISOString();
  let total = 0;

  while (true) {
    const response = await callPersistedQuery<TransactionHistoryResponse>(
      authorization,
      'transactionHistoryRetrieve',
      { startDate: EARLIEST_DATE, endDate, limit: PAGE_LIMIT },
      TRANSACTION_HISTORY_HASH,
    );

    const { hasMore, nextEndDate, transactions } = response.data.transactionHistoryRetrieve;
    const records = transactionsToRecords(transactions);
    await onPage(records);
    total += records.length;

    if (!hasMore || !nextEndDate) break;
    endDate = nextEndDate;
  }

  return total;
}
