import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useTransactions } from './useTransactions';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useTransactions', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the transactions from the server', async () => {
    const transactions = [
      {
        orderItemId: '1',
        skuId: 'SKU',
        productId: 'PRODUCT',
        titleId: 'TITLE',
        name: 'Example',
        purchaseDate: '2026-01-01T00:00:00.000Z',
        imageUrl: null,
        price: 371,
        currency: null,
      },
    ];
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(transactions), { status: 200 }));

    const { result } = renderHook(() => useTransactions(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(transactions);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/transactions'));
  });

  it('surfaces an error when the request fails', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 500 }));

    const { result } = renderHook(() => useTransactions(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
