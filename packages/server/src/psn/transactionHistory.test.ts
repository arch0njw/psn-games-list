import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TransactionRecord } from '@psn-library/shared';

vi.mock('psn-api', () => ({ call: vi.fn() }));

import { call } from 'psn-api';
import { fetchAllTransactionRecords } from './transactionHistory.js';

const mockCall = vi.mocked(call);

const authorization = { accessToken: 'access-token' };

beforeEach(() => {
  vi.clearAllMocks();
});

/** Collects every page onPage receives into one flat array, for tests that
 * only care about the end result rather than the incremental delivery. */
async function collectAllPages(): Promise<TransactionRecord[]> {
  const records: TransactionRecord[] = [];
  await fetchAllTransactionRecords(authorization, (page) => {
    records.push(...page);
  });
  return records;
}

function transaction(overrides: Record<string, unknown> = {}) {
  return {
    date: '2026-08-22T19:22:38.354Z',
    invoiceType: 'PRODUCT_PURCHASE',
    purchaseDetails: {
      productPurchases: [
        {
          orderItemId: '484357636118',
          productName: 'SIGNALIS',
          skuId: 'UP3864-CUSA34422_00-SIGNALIS0000004A-U002',
          skuType: 'STANDARD',
          total: 0,
          imageUrlInfos: [{ imageType: 10, imageUrl: 'https://vulcan.dl.playstation.net/signalis.png' }],
        },
      ],
    },
    ...overrides,
  };
}

describe('fetchAllTransactionRecords', () => {
  it('derives productId by stripping the trailing skuId segment', async () => {
    mockCall.mockResolvedValueOnce({
      data: {
        transactionHistoryRetrieve: { hasMore: false, nextEndDate: null, transactions: [transaction()] },
      },
    });

    const records = await collectAllPages();

    expect(records).toEqual([
      {
        orderItemId: '484357636118',
        skuId: 'UP3864-CUSA34422_00-SIGNALIS0000004A-U002',
        productId: 'UP3864-CUSA34422_00-SIGNALIS0000004A',
        titleId: 'CUSA34422_00',
        name: 'SIGNALIS',
        purchaseDate: '2026-08-22T19:22:38.354Z',
        imageUrl: 'https://vulcan.dl.playstation.net/signalis.png',
        price: 0,
        currency: null,
      },
    ]);
  });

  it('skips non-purchase transactions and non-STANDARD skus (e.g. subscriptions)', async () => {
    mockCall.mockResolvedValueOnce({
      data: {
        transactionHistoryRetrieve: {
          hasMore: false,
          nextEndDate: null,
          transactions: [
            transaction({ invoiceType: 'CYCLE_SUBSCRIPTION' }),
            transaction({
              purchaseDetails: {
                productPurchases: [
                  {
                    productName: 'PlayStation Plus Essential: 12 Month Subscription',
                    skuId: 'IP9101-PPSA06916_00-PLUS1T12M0000000-U002',
                    skuType: 'SUBSCRIPTION',
                    total: 8499,
                  },
                ],
              },
            }),
          ],
        },
      },
    });

    const records = await collectAllPages();

    expect(records).toEqual([]);
  });

  it('pages backward through history using hasMore/nextEndDate until exhausted', async () => {
    mockCall
      .mockResolvedValueOnce({
        data: {
          transactionHistoryRetrieve: {
            hasMore: true,
            nextEndDate: '2025-05-09T21:55:11.014Z',
            transactions: [transaction()],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          transactionHistoryRetrieve: { hasMore: false, nextEndDate: null, transactions: [] },
        },
      });

    const records = await collectAllPages();

    expect(records).toHaveLength(1);
    expect(mockCall).toHaveBeenCalledTimes(2);

    const secondCallUrl = new URL(mockCall.mock.calls[1][0].url);
    const secondVariables = JSON.parse(secondCallUrl.searchParams.get('variables')!);
    expect(secondVariables.endDate).toBe('2025-05-09T21:55:11.014Z');
  });

  it('delivers each page via onPage as it arrives, so a later page failing does not discard earlier ones', async () => {
    mockCall
      .mockResolvedValueOnce({
        data: {
          transactionHistoryRetrieve: {
            hasMore: true,
            nextEndDate: '2025-05-09T21:55:11.014Z',
            transactions: [transaction()],
          },
        },
      })
      .mockRejectedValueOnce(new Error('network blip'));

    const receivedPages: TransactionRecord[][] = [];

    await expect(
      fetchAllTransactionRecords(authorization, (page) => {
        receivedPages.push(page);
      }),
    ).rejects.toThrow('network blip');

    expect(receivedPages).toHaveLength(1);
    expect(receivedPages[0]).toHaveLength(1);
  });

  it('resolves to the total record count across all pages', async () => {
    mockCall
      .mockResolvedValueOnce({
        data: {
          transactionHistoryRetrieve: {
            hasMore: true,
            nextEndDate: '2025-05-09T21:55:11.014Z',
            transactions: [transaction()],
          },
        },
      })
      .mockResolvedValueOnce({
        data: { transactionHistoryRetrieve: { hasMore: false, nextEndDate: null, transactions: [transaction()] } },
      });

    const total = await fetchAllTransactionRecords(authorization, () => {});

    expect(total).toBe(2);
  });
});
