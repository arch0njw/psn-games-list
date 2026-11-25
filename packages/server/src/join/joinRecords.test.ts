import { describe, expect, it } from 'vitest';
import type { LibraryRecord, PlayedRecord, TransactionRecord } from '@psn-library/shared';
import { joinRecords } from './joinRecords.js';

function libraryRecord(overrides: Partial<LibraryRecord> = {}): LibraryRecord {
  return {
    titleId: 'CUSA34384_00',
    productId: 'UP9000-CUSA34384_00-GOWRAGNAROKDELUX',
    name: 'God of War Ragnarök',
    imageUrl: 'https://example.com/gow.png',
    category: null,
    platform: 'PS4',
    ...overrides,
  };
}

function transactionRecord(overrides: Partial<TransactionRecord> = {}): TransactionRecord {
  return {
    orderItemId: '1',
    skuId: 'UP9000-CUSA34384_00-GOWRAGNAROKDELUX-U002',
    productId: 'UP9000-CUSA34384_00-GOWRAGNAROKDELUX',
    titleId: 'CUSA34384_00',
    name: 'God of War Ragnarök',
    purchaseDate: '2025-05-29T14:32:36.700Z',
    imageUrl: 'https://example.com/gow.png',
    price: 4249,
    currency: null,
    ...overrides,
  };
}

describe('joinRecords', () => {
  it('attaches matching transaction purchaseDate/price to a game row via exact productId', () => {
    const result = joinRecords([libraryRecord()], [transactionRecord()], []);

    expect(result).toEqual([
      {
        itemType: 'game',
        titleId: 'CUSA34384_00',
        name: 'God of War Ragnarök',
        imageUrl: 'https://example.com/gow.png',
        platform: 'PS4',
        purchaseDate: '2025-05-29T14:32:36.700Z',
        price: 4249,
        currency: null,
        likelyPlayed: null,
      },
    ]);
  });

  it('leaves purchaseDate/price null for a library title with no matching transaction', () => {
    const result = joinRecords([libraryRecord()], [], []);

    expect(result).toEqual([
      expect.objectContaining({ itemType: 'game', purchaseDate: null, price: null, currency: null }),
    ]);
  });

  it('classifies a DLC transaction as dlc and resolves its parent titleId', () => {
    const dlc = transactionRecord({
      orderItemId: '2',
      skuId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00-U001',
      productId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00',
      name: 'God of War Ragnarök: Valhalla',
      price: 0,
    });

    const result = joinRecords([libraryRecord()], [transactionRecord(), dlc], []);

    expect(result).toContainEqual({
      itemType: 'dlc',
      titleId: 'CUSA34384_00',
      name: 'God of War Ragnarök: Valhalla',
      imageUrl: 'https://example.com/gow.png',
      platform: null,
      purchaseDate: '2025-05-29T14:32:36.700Z',
      price: 0,
      currency: null,
      likelyPlayed: null,
    });
  });

  it('classifies a transaction with no library match at all as other', () => {
    const orphan = transactionRecord({
      orderItemId: '3',
      skuId: 'UP4363-CUSA44067_00-SNIPERELITERES00-U002',
      productId: 'UP4363-CUSA44067_00-SNIPERELITERES00',
      titleId: 'CUSA44067_00',
      name: 'Sniper Elite: Resistance',
    });

    const result = joinRecords([libraryRecord()], [transactionRecord(), orphan], []);

    expect(result).toContainEqual(expect.objectContaining({ itemType: 'other', titleId: null }));
  });

  it('marks likelyPlayed true when the parent game was last played after the DLC purchase', () => {
    const dlc = transactionRecord({
      orderItemId: '2',
      skuId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00-U001',
      productId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00',
      purchaseDate: '2025-05-29T14:32:36.700Z',
    });
    const played: PlayedRecord = {
      titleId: 'CUSA34384_00',
      firstPlayed: '2024-01-01T00:00:00.000Z',
      lastPlayed: '2025-06-01T00:00:00.000Z',
      playDuration: 3600,
    };

    const result = joinRecords([libraryRecord()], [transactionRecord(), dlc], [played]);

    expect(result).toContainEqual(expect.objectContaining({ itemType: 'dlc', likelyPlayed: true }));
  });

  it('marks likelyPlayed false when the parent was only played before the DLC purchase', () => {
    const dlc = transactionRecord({
      orderItemId: '2',
      skuId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00-U001',
      productId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00',
      purchaseDate: '2025-05-29T14:32:36.700Z',
    });
    const played: PlayedRecord = {
      titleId: 'CUSA34384_00',
      firstPlayed: '2023-01-01T00:00:00.000Z',
      lastPlayed: '2024-01-01T00:00:00.000Z',
      playDuration: 3600,
    };

    const result = joinRecords([libraryRecord()], [transactionRecord(), dlc], [played]);

    expect(result).toContainEqual(expect.objectContaining({ itemType: 'dlc', likelyPlayed: false }));
  });

  it('marks likelyPlayed null when the parent has no play data', () => {
    const dlc = transactionRecord({
      orderItemId: '2',
      skuId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00-U001',
      productId: 'UP9000-CUSA34384_00-GOWRDLCCONTENT00',
    });

    const result = joinRecords([libraryRecord()], [transactionRecord(), dlc], []);

    expect(result).toContainEqual(expect.objectContaining({ itemType: 'dlc', likelyPlayed: null }));
  });
});
