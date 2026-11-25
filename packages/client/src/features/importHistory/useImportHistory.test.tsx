import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useImportHistory } from './useImportHistory';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useImportHistory', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns the ingest runs from the server', async () => {
    const runs = [
      {
        id: '2026-01-01T00:00:00.000Z',
        runAt: '2026-01-01T00:00:00.000Z',
        inputPath: '/tmp/raw.txt',
        inserted: [],
        alreadyPresentOrderItemIds: [],
        storeConflicts: [],
        intraFileConflicts: [],
        skippedLines: [],
      },
    ];
    vi.mocked(fetch).mockResolvedValue(new Response(JSON.stringify(runs), { status: 200 }));

    const { result } = renderHook(() => useImportHistory(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(result.current.data).toEqual(runs);
    expect(fetch).toHaveBeenCalledWith(expect.stringContaining('/api/ingest-runs'));
  });

  it('surfaces an error when the request fails', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 500 }));

    const { result } = renderHook(() => useImportHistory(), { wrapper: createWrapper() });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
