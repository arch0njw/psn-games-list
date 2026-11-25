import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSyncTransactions } from './useSyncTransactions';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useSyncTransactions', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves with the synced count on success', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ synced: 186 }), { status: 200 }));

    const { result } = renderHook(() => useSyncTransactions(), { wrapper: createWrapper() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({ synced: 186 });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/sync/transactions'), { method: 'POST' });
  });

  it('throws the server-reported error message on failure (the expected scope error)', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ synced: 0, error: 'Not authenticated' }), { status: 401 }),
    );

    const { result } = renderHook(() => useSyncTransactions(), { wrapper: createWrapper() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toEqual(new Error('Not authenticated'));
  });
});
