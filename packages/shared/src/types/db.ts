export interface LibraryRecord {
  /** Platform-specific entitlement id, e.g. "CUSA34422_00" (PS4) or "PPSA02261_00" (PS5). */
  titleId: string;
  /**
   * Shared purchase id across a title's platform variants (a cross-buy game
   * has one productId but a different titleId per platform). Joins to
   * TransactionRecord.productId.
   */
  productId: string;
  name: string;
  imageUrl: string | null;
  category: string | null;
  platform: string | null;
}

export interface TransactionRecord {
  /** See LibraryRecord.productId — this is the join key, not titleId. */
  productId: string;
  name: string;
  purchaseDate: string | null;
  price: number | null;
  currency: string | null;
}

export interface PlayedRecord {
  titleId: string;
  firstPlayed: string | null;
  lastPlayed: string | null;
  playDuration: number | null;
}

/** A LibraryRecord the user removed to the "graveyard" — excluded from the
 * main library view, and stays excluded even after a re-sync repopulates
 * `library.json` (removal is a durable local decision, not a hide). */
export interface RemovedRecord extends LibraryRecord {
  removedAt: string;
}
