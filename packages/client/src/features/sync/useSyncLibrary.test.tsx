import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSyncLibrary } from './useSyncLibrary';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useSyncLibrary', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('resolves with the synced count on success', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify({ synced: 213 }), { status: 200 }));

    const { result } = renderHook(() => useSyncLibrary(), { wrapper: createWrapper() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual({ synced: 213 });
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/sync/library'), { method: 'POST' });
  });

  it('throws the server-reported error message on failure', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ synced: 0, error: 'Not authenticated' }), { status: 401 }),
    );

    const { result } = renderHook(() => useSyncLibrary(), { wrapper: createWrapper() });
    result.current.mutate();

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toEqual(new Error('Not authenticated'));
  });
});
