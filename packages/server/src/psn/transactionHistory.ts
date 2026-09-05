import type { AuthorizationPayload } from 'psn-api';
import type { TransactionRecord } from '@psn-library/shared';
import { callPersistedQuery } from './psnGraphql.js';

const TRANSACTION_HISTORY_HASH = '496f6f30273e14e92498da51447f773b1c9e30c3cfefb8739627c31673d08751';

// Predates PSN itself; matches the "give me everything" lower bound the web
// client sends on first load.
const EARLIEST_DATE = '1994-12-03T00:00:00.000Z';

const PAGE_LIMIT = 100;

interface ProductPurchase {
  productName: string;
  skuId: string;
  skuType: string;
  total: number;
}

interface Transaction {
  date: string;
  invoiceType: string;
  purchaseDetails: { productPurchases: ProductPurchase[] } | null;
}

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
 * Every observed skuId is `<productId>-<versionSuffix>`, and PSN's library
 * endpoint (getPurchasedGameList) returns that same productId directly on
 * each entitlement. Stripping the trailing segment recovers the join key
 * between a purchase and its library entries — including cross-buy PS4+PS5
 * pairs, which share one productId but have different platform-specific
 * titleIds that can't be derived from transaction data alone.
 */
function deriveProductId(skuId: string): string {
  return skuId.slice(0, skuId.lastIndexOf('-'));
}

function toTransactionRecords(response: TransactionHistoryResponse): TransactionRecord[] {
  const records: TransactionRecord[] = [];

  for (const transaction of response.data.transactionHistoryRetrieve.transactions) {
    if (transaction.invoiceType !== 'PRODUCT_PURCHASE') continue;

    for (const purchase of transaction.purchaseDetails?.productPurchases ?? []) {
      if (purchase.skuType !== 'STANDARD') continue; // skip subscriptions, add-on wallet funds, etc.

      records.push({
        productId: deriveProductId(purchase.skuId),
        name: purchase.productName,
        purchaseDate: transaction.date,
        price: purchase.total,
        currency: null, // not present on this endpoint
      });
    }
  }

  return records;
}

/** Pages backward through PSN's transaction history until `hasMore` is false. */
export async function fetchAllTransactionRecords(
  authorization: AuthorizationPayload,
): Promise<TransactionRecord[]> {
  const records: TransactionRecord[] = [];
  let endDate = new Date().toISOString();

  while (true) {
    const response = await callPersistedQuery<TransactionHistoryResponse>(
      authorization,
      'transactionHistoryRetrieve',
      { startDate: EARLIEST_DATE, endDate, limit: PAGE_LIMIT },
      TRANSACTION_HISTORY_HASH,
    );

    records.push(...toTransactionRecords(response));

    const { hasMore, nextEndDate } = response.data.transactionHistoryRetrieve;
    if (!hasMore || !nextEndDate) break;
    endDate = nextEndDate;
  }

  return records;
}
