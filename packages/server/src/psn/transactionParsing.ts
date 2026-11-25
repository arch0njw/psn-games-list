import type { TransactionRecord } from '@psn-library/shared';

export interface ProductPurchaseImage {
  imageType: number;
  imageUrl: string;
}

export interface ProductPurchase {
  orderItemId: string;
  productName: string;
  skuId: string;
  skuType: string;
  total: number;
  imageUrlInfos: ProductPurchaseImage[];
}

export interface Transaction {
  date: string;
  invoiceType: string;
  purchaseDetails: { productPurchases: ProductPurchase[] } | null;
}

/**
 * Every observed skuId is `<productId>-<versionSuffix>`, and PSN's library
 * endpoint (getPurchasedGameList) returns that same productId directly on
 * each entitlement. Stripping the trailing segment recovers the join key
 * between a purchase and its library entries — including cross-buy PS4+PS5
 * pairs, which share one productId but have different platform-specific
 * titleIds that can't be derived from transaction data alone.
 */
export function deriveProductId(skuId: string): string {
  return skuId.slice(0, skuId.lastIndexOf('-'));
}

/**
 * The middle segment of skuId (e.g. "CUSA34422_00") is the entitlement's
 * titleId — shared between a base game and its DLC, even though DLC has its
 * own distinct productId. This is the fallback join key for attaching DLC
 * purchases to their parent game when productId doesn't match any
 * LibraryRecord directly.
 */
export function deriveTitleId(skuId: string): string {
  return skuId.split('-')[1] ?? skuId;
}

export function pickImageUrl(images: ProductPurchaseImage[]): string | null {
  return images.find((image) => image.imageType === 10)?.imageUrl ?? images[0]?.imageUrl ?? null;
}

/**
 * Shared by the live fetch path (transactionHistory.ts) and the offline
 * ingest script (scripts/ingest-transactions.ts) — both ultimately have the
 * same `transactions[]` array, just reached via different GraphQL operation
 * names (`transactionHistoryRetrieve` vs `unifiedTransactionHistoryRetrieve`).
 */
export function transactionsToRecords(transactions: Transaction[]): TransactionRecord[] {
  const records: TransactionRecord[] = [];

  for (const transaction of transactions) {
    if (transaction.invoiceType !== 'PRODUCT_PURCHASE') continue;

    for (const purchase of transaction.purchaseDetails?.productPurchases ?? []) {
      if (purchase.skuType !== 'STANDARD') continue; // skip subscriptions, add-on wallet funds, etc.

      records.push({
        orderItemId: purchase.orderItemId,
        skuId: purchase.skuId,
        productId: deriveProductId(purchase.skuId),
        titleId: deriveTitleId(purchase.skuId),
        name: purchase.productName,
        purchaseDate: transaction.date,
        imageUrl: pickImageUrl(purchase.imageUrlInfos ?? []),
        price: purchase.total,
        currency: null, // not present on this endpoint
      });
    }
  }

  return records;
}
