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
  /** PSN's own line-item id — unique per productPurchase, stable across re-syncs. The upsert key. */
  orderItemId: string;
  /** Raw SKU as returned by PSN, kept for debugging/re-deriving if the join logic changes. */
  skuId: string;
  /**
   * Full productId: skuId with the trailing -U00N segment stripped. Exact-matches
   * LibraryRecord.productId for base-game purchases. DLC has its own distinct
   * productId here that generally won't match any LibraryRecord.
   */
  productId: string;
  /**
   * Parent title id: the middle segment of skuId (e.g. "CUSA34384_00"). DLC shares
   * its parent game's titleId even though its productId differs — this is the
   * fallback join key to LibraryRecord.titleId when productId doesn't match directly.
   */
  titleId: string;
  name: string;
  purchaseDate: string | null;
  imageUrl: string | null;
  /** Price actually paid, in cents. */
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

/** RemovedRecord with its manual played status attached — API-facing shape for
 * the Graveyard page, mirroring GameRecord's relationship to LibraryRecord. */
export interface RemovedGameRecord extends RemovedRecord {
  played: boolean;
  notes: string;
}

/**
 * A manual "have I played this" toggle, independent of PlayedRecord (which is
 * for real PSN play-history data — not populated by anything yet). Lets the
 * user mark a game played/unplayed by hand until automated play data exists.
 */
export interface ManualPlayStatus {
  titleId: string;
  played: boolean;
  updatedAt: string;
}

/** A user's free-text note about a title, keyed the same way as ManualPlayStatus. */
export interface ManualNote {
  titleId: string;
  text: string;
  updatedAt: string;
}

/**
 * The result of joining LibraryRecord + TransactionRecord (+ PlayedRecord) data.
 * One row per LibraryRecord entry (itemType 'game'), plus one row per
 * TransactionRecord that isn't itself a base-game purchase (itemType 'dlc' when
 * its titleId resolves to an owned game, 'other' when it doesn't match anything
 * in the library — e.g. a title that isn't in the currently-synced library).
 */
export type JoinedItemType = 'game' | 'dlc' | 'other';

export interface JoinedRecord {
  itemType: JoinedItemType;
  /** LibraryRecord.titleId for 'game'; the resolved parent game's titleId for
   * 'dlc'; null for 'other' (no library match at all). */
  titleId: string | null;
  name: string;
  imageUrl: string | null;
  /** Only meaningful for itemType 'game'. */
  platform: string | null;
  purchaseDate: string | null;
  price: number | null;
  currency: string | null;
  /**
   * DLC/other only — heuristic answer to "did I ever use this?": true when the
   * parent game's PlayedRecord.lastPlayed is after this item's purchaseDate,
   * false when the parent has play data but none after purchase, null when
   * there's no play data to compare against. Always null for itemType 'game'
   * (PSN has no per-DLC play signal, only per-base-game).
   */
  likelyPlayed: boolean | null;
}

/** Two variants seen for the same orderItemId within one ingest input — not
 * applied automatically since it's unclear which is correct. */
export interface IngestIntraFileConflict {
  orderItemId: string;
  variants: TransactionRecord[];
}

/** An incoming record whose orderItemId already exists in the store with
 * different data — not applied automatically (insert-only: existing data is
 * never overwritten by an ingest run). */
export interface IngestStoreConflict {
  orderItemId: string;
  existing: TransactionRecord;
  incoming: TransactionRecord;
}

export interface IngestSkippedLine {
  line: number;
  reason: string;
  excerpt: string;
}

/**
 * One run of the manual transaction-ingest script (scripts/ingest-transactions.ts).
 * Persisted so results are visible as app history, not a disposable file.
 */
export interface IngestRun {
  id: string;
  runAt: string;
  inputPath: string;
  inserted: TransactionRecord[];
  /** orderItemIds only — the full records are already in transactions.json, no
   * need to duplicate them here on every run. */
  alreadyPresentOrderItemIds: string[];
  storeConflicts: IngestStoreConflict[];
  intraFileConflicts: IngestIntraFileConflict[];
  skippedLines: IngestSkippedLine[];
}
