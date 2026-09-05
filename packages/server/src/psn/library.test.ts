import { beforeEach, describe, expect, it, vi } from 'vitest';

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

describe('fetchAllLibraryRecords', () => {
  it('maps a purchased game into a LibraryRecord, preserving titleId and productId separately', async () => {
    mockCall.mockResolvedValueOnce({
      data: { purchasedTitlesRetrieve: { games: [game()], pageInfo: { isLast: true } } },
    });

    const records = await fetchAllLibraryRecords(authorization);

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

    const records = await fetchAllLibraryRecords(authorization);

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

    const records = await fetchAllLibraryRecords(authorization);

    expect(records).toHaveLength(1);
    expect(mockCall).toHaveBeenCalledTimes(2);

    const secondCallUrl = new URL(mockCall.mock.calls[1][0].url);
    const secondVariables = JSON.parse(secondCallUrl.searchParams.get('variables')!);
    expect(secondVariables.start).toBe(24);
  });
});
