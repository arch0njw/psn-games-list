export * from './types/auth';
export * from './types/db';

export interface PsnTitle {
  titleId: string;
  name: string;
  imageUrl: string;
  category: string;
  platform: string;
}

export interface GameRecord {
  titleId: string;
  name: string;
  imageUrl: string;
  category: string;
  platform: string;
  purchaseDate: string | null;
  price: number | null;
  currency: string | null;
}
