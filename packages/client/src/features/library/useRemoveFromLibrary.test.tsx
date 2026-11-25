import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useRemoveFromLibrary } from './useRemoveFromLibrary';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useRemoveFromLibrary', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('POSTs to the remove endpoint for the given titleId', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 200 }));

    const { result } = renderHook(() => useRemoveFromLibrary(), { wrapper: createWrapper() });
    result.current.mutate('CUSA00001_00');

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/library/CUSA00001_00/remove'), {
      method: 'POST',
    });
  });

  it('surfaces an error when the request fails', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 404 }));

    const { result } = renderHook(() => useRemoveFromLibrary(), { wrapper: createWrapper() });
    result.current.mutate('UNKNOWN');

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
