import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useSetNotes } from './useSetNotes';

function createWrapper() {
  const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  return function Wrapper({ children }: { children: ReactNode }) {
    return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
  };
}

describe('useSetNotes', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('POSTs the note text to the correctly-encoded titleId URL', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 200 }));

    const { result } = renderHook(() => useSetNotes(), { wrapper: createWrapper() });
    result.current.mutate({ titleId: 'CUSA/00001', notes: 'Great game.' });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(fetch).toHaveBeenCalledWith(
      expect.stringContaining('/api/library/CUSA%2F00001/notes'),
      expect.objectContaining({
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ notes: 'Great game.' }),
      }),
    );
  });

  it('surfaces an error when the request fails', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 500 }));

    const { result } = renderHook(() => useSetNotes(), { wrapper: createWrapper() });
    result.current.mutate({ titleId: 'CUSA00001_00', notes: 'x' });

    await waitFor(() => expect(result.current.isError).toBe(true));
  });
});
