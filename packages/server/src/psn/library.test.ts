import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { LibraryRecord } from '@psn-library/shared';

vi.mock('psn-api', () => ({ call: vi.fn() }));

import { call } from 'psn-api';
import { fetchAllLibraryRecords } from './library.js';

const mockCall = vi.mocked(call);

const authorization = { accessToken: 'access-token' };

beforeEach(() => {
  vi.clearAllMocks();
});

function game(overrides: Record<string, unknown> = {}) {
  return {
    titleId: 'CUSA34422_00',
    productId: 'UP3864-CUSA34422_00-SIGNALIS0000004A',
    name: 'SIGNALIS',
    platform: 'PS4',
    image: { url: 'https://image.api.playstation.com/example/icon0.png' },
    ...overrides,
  };
}

/** Collects every page onPage receives into one flat array, for tests that
 * only care about the end result rather than the incremental delivery. */
async function collectAllPages(): Promise<LibraryRecord[]> {
  const records: LibraryRecord[] = [];
  await fetchAllLibraryRecords(authorization, (page) => {
    records.push(...page);
  });
  return records;
}

describe('fetchAllLibraryRecords', () => {
  it('maps a purchased game into a LibraryRecord, preserving titleId and productId separately', async () => {
    mockCall.mockResolvedValueOnce({
      data: { purchasedTitlesRetrieve: { games: [game()], pageInfo: { isLast: true } } },
    });

    const records = await collectAllPages();

    expect(records).toEqual([
      {
        titleId: 'CUSA34422_00',
        productId: 'UP3864-CUSA34422_00-SIGNALIS0000004A',
        name: 'SIGNALIS',
        imageUrl: 'https://image.api.playstation.com/example/icon0.png',
        category: null,
        platform: 'PS4',
      },
    ]);
  });

  it('keeps a cross-buy pair as two records sharing one productId but different titleIds', async () => {
    mockCall.mockResolvedValueOnce({
      data: {
        purchasedTitlesRetrieve: {
          games: [
            game(),
            game({ titleId: 'PPSA02261_00', platform: 'PS5', name: 'Dying Light 2: Stay Human' }),
          ],
          pageInfo: { isLast: true },
        },
      },
    });

    const records = await collectAllPages();

    expect(records.map((r) => r.titleId)).toEqual(['CUSA34422_00', 'PPSA02261_00']);
    expect(new Set(records.map((r) => r.productId)).size).toBe(1);
  });

  it('pages via offset until pageInfo.isLast', async () => {
    mockCall
      .mockResolvedValueOnce({
        data: { purchasedTitlesRetrieve: { games: [game()], pageInfo: { isLast: false } } },
      })
      .mockResolvedValueOnce({
        data: { purchasedTitlesRetrieve: { games: [], pageInfo: { isLast: true } } },
      });

    const records = await collectAllPages();

    expect(records).toHaveLength(1);
    expect(mockCall).toHaveBeenCalledTimes(2);

    const secondCallUrl = new URL(mockCall.mock.calls[1][0].url);
    const secondVariables = JSON.parse(secondCallUrl.searchParams.get('variables')!);
    expect(secondVariables.start).toBe(24);
  });

  it('delivers each page via onPage as it arrives, so a later page failing does not discard earlier ones', async () => {
    mockCall
      .mockResolvedValueOnce({
        data: { purchasedTitlesRetrieve: { games: [game()], pageInfo: { isLast: false } } },
      })
      .mockRejectedValueOnce(new Error('network blip'));

    const receivedPages: LibraryRecord[][] = [];

    await expect(
      fetchAllLibraryRecords(authorization, (page) => {
        receivedPages.push(page);
      }),
    ).rejects.toThrow('network blip');

    expect(receivedPages).toHaveLength(1);
    expect(receivedPages[0]).toHaveLength(1);
  });

  it('resolves to the total record count across all pages', async () => {
    mockCall
      .mockResolvedValueOnce({
        data: { purchasedTitlesRetrieve: { games: [game(), game({ titleId: 'A' })], pageInfo: { isLast: false } } },
      })
      .mockResolvedValueOnce({
        data: { purchasedTitlesRetrieve: { games: [game({ titleId: 'B' })], pageInfo: { isLast: true } } },
      });

    const total = await fetchAllLibraryRecords(authorization, () => {});

    expect(total).toBe(3);
  });
});
