export interface LibraryRecord {
  titleId: string;
  name: string;
  imageUrl: string | null;
  category: string | null;
  platform: string | null;
}

export interface TransactionRecord {
  titleId: string;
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
