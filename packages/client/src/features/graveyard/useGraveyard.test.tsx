import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useGraveyard } from './useGraveyard';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useGraveyard', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the removed records from the server', async () => {
    const removed = [
      {
        titleId: 'CUSA00001_00',
        productId: 'UP0000-CUSA00001_00-EXAMPLE0000000000',
        name: 'Example Game',
        imageUrl: null,
        category: null,
        platform: 'PS4',
        removedAt: '2024-01-01T00:00:00.000Z',
        played: false,
        notes: '',
      },
    ];
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(removed), { status: 200 }));

    const { result } = renderHook(() => useGraveyard(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(removed);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/graveyard'));
  });

  it('surfaces an error when the request fails', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 500 }));

    const { result } = renderHook(() => useGraveyard(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
