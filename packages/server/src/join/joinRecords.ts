import type { JoinedRecord, LibraryRecord, PlayedRecord, TransactionRecord } from '@psn-library/shared';

function resolveLikelyPlayed(parent: PlayedRecord | undefined, purchaseDate: string | null): boolean | null {
  if (!parent?.lastPlayed || !purchaseDate) return null;
  return parent.lastPlayed > purchaseDate;
}

/**
 * Merges library, transaction, and play-history data into one list:
 * - one 'game' row per LibraryRecord, with purchaseDate/price attached from
 *   the transaction whose productId matches exactly (null if no match — e.g.
 *   a free/pack-in title with no standalone purchase record).
 * - one 'dlc' row per TransactionRecord that isn't a base-game purchase but
 *   whose titleId resolves to an owned game (DLC/add-ons sharing their
 *   parent's titleId but with their own productId).
 * - one 'other' row per TransactionRecord that matches nothing in the
 *   library at all (title not currently synced, demo, etc).
 */
export function joinRecords(
  library: LibraryRecord[],
  transactions: TransactionRecord[],
  played: PlayedRecord[],
): JoinedRecord[] {
  const libraryByProductId = new Map<string, LibraryRecord>();
  const libraryByTitleId = new Map<string, LibraryRecord>();
  for (const record of library) {
    libraryByProductId.set(record.productId, record);
    libraryByTitleId.set(record.titleId, record);
  }

  const transactionByProductId = new Map<string, TransactionRecord>();
  for (const transaction of transactions) {
    transactionByProductId.set(transaction.productId, transaction);
  }

  const playedByTitleId = new Map<string, PlayedRecord>();
  for (const record of played) {
    playedByTitleId.set(record.titleId, record);
  }

  const gameRows: JoinedRecord[] = library.map((libraryRecord) => {
    const transaction = transactionByProductId.get(libraryRecord.productId);
    return {
      itemType: 'game',
      titleId: libraryRecord.titleId,
      name: libraryRecord.name,
      imageUrl: libraryRecord.imageUrl,
      platform: libraryRecord.platform,
      purchaseDate: transaction?.purchaseDate ?? null,
      price: transaction?.price ?? null,
      currency: transaction?.currency ?? null,
      likelyPlayed: null,
    };
  });

  const extraRows: JoinedRecord[] = transactions
    .filter((transaction) => !libraryByProductId.has(transaction.productId))
    .map((transaction) => {
      const parentLibraryRecord = libraryByTitleId.get(transaction.titleId);
      const parentPlayedRecord = parentLibraryRecord
        ? playedByTitleId.get(parentLibraryRecord.titleId)
        : undefined;

      return {
        itemType: parentLibraryRecord ? 'dlc' : 'other',
        titleId: parentLibraryRecord?.titleId ?? null,
        name: transaction.name,
        imageUrl: transaction.imageUrl,
        platform: null,
        purchaseDate: transaction.purchaseDate,
        price: transaction.price,
        currency: transaction.currency,
        likelyPlayed: resolveLikelyPlayed(parentPlayedRecord, transaction.purchaseDate),
      };
    });

  return [...gameRows, ...extraRows];
}
