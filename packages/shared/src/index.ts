export * from './types/auth.js';
export * from './types/db.js';

export interface PsnTitle {
  titleId: string;
  name: string;
  imageUrl: string;
  category: string;
  platform: string;
}

/** The `itemType: 'game'` rows of a JoinedRecord join, API-facing: titleId is
 * guaranteed present (unlike JoinedRecord's nullable titleId, which only
 * applies to 'dlc'/'other' rows). */
export interface GameRecord {
  titleId: string;
  name: string;
  imageUrl: string | null;
  category: string | null;
  platform: string | null;
  purchaseDate: string | null;
  price: number | null;
  currency: string | null;
  /** Manual override — see ManualPlayStatus. Not derived from real play data. */
  played: boolean;
  /** Free-text note, see ManualNote. Empty string when none. */
  notes: string;
}
