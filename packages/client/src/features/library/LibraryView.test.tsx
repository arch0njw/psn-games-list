import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { GameRecord } from '@psn-library/shared';
import LibraryView from './LibraryView';
import * as exportLibraryPdfModule from './exportLibraryPdf';

function game(overrides: Partial<GameRecord> & { titleId: string }): GameRecord {
  return {
    name: overrides.titleId,
    imageUrl: null,
    category: null,
    platform: 'PS4',
    purchaseDate: null,
    price: null,
    currency: null,
    played: false,
    notes: '',
    ...overrides,
  };
}

function makeGames(count: number): GameRecord[] {
  return Array.from({ length: count }, (_, i) =>
    game({ titleId: `TITLE_${i}`, name: `Game ${String(i).padStart(2, '0')}` }),
  );
}

function renderWithClient() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <LibraryView />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

/** Routes the mocked fetch by method+path, so tests can swap in a new
 * "current library" array between actions (simulating a refetch after a
 * mutation invalidates the query) without re-rendering. */
function mockApi(getLibrary: () => GameRecord[]) {
  vi.mocked(fetch).mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';

    if (url.includes('/api/library') && method === 'GET') {
      return new Response(JSON.stringify(getLibrary()), { status: 200 });
    }
    if (url.includes('/played') && method === 'POST') {
      return new Response(null, { status: 200 });
    }
    if (url.includes('/remove') && method === 'POST') {
      return new Response(JSON.stringify({}), { status: 200 });
    }
    throw new Error(`Unhandled request: ${method} ${url}`);
  });
}

describe('LibraryView', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('toggling Played does not reset the current page', async () => {
    const user = userEvent.setup();
    let games = makeGames(30); // pageSize is 25, so this is 2 pages
    mockApi(() => games);

    renderWithClient();

    await screen.findByText('Game 00');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText(/Page 2 of 2/);
    await screen.findByText('Game 25');

    // The next refetch (triggered by the played mutation's invalidation)
    // returns Game 25 marked played — a new array reference, same shape.
    games = games.map((g) => (g.titleId === 'TITLE_25' ? { ...g, played: true } : g));

    const row = screen.getByText('Game 25').closest('tr')!;
    await user.click(within(row).getByRole('checkbox'));

    await waitFor(() => expect(within(row).getByRole('checkbox')).toBeChecked());
    expect(screen.getByText(/Page 2 of 2/)).toBeInTheDocument();
  });

  it('clicking a column header to sort resets to page 1', async () => {
    const user = userEvent.setup();
    const games = makeGames(30);
    mockApi(() => games);

    renderWithClient();

    await screen.findByText('Game 00');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    await screen.findByText(/Page 2 of 2/);

    await user.click(screen.getByText('Name'));

    await waitFor(() => expect(screen.getByText(/Page 1 of 2/)).toBeInTheDocument());
  });

  it('keeps a platform checkbox visible at a count of zero after its only item is removed', async () => {
    const user = userEvent.setup();
    let games = [
      game({ titleId: 'PS4_GAME', platform: 'PS4' }),
      game({ titleId: 'PS5_GAME', platform: 'PS5' }),
    ];
    mockApi(() => games);

    renderWithClient();

    await screen.findByText('PS5_GAME');
    await user.click(screen.getByRole('button', { name: /Platform/ }));
    await screen.findByText('PS5 (1)');

    games = games.filter((g) => g.titleId !== 'PS5_GAME');
    await user.click(screen.getByText('PS5_GAME').closest('tr')!.querySelector('button')!);

    await waitFor(() => expect(screen.getByText('PS5 (0)')).toBeInTheDocument());
  });

  it('shows the empty-library prompt when there are no games', async () => {
    mockApi(() => []);

    renderWithClient();

    expect(await screen.findByText('Your library is empty')).toBeInTheDocument();
  });

  it('filters out games purchased before the "from" date, but keeps ones with no purchase date at all', async () => {
    const user = userEvent.setup();
    const games = [
      game({ titleId: 'OLD', purchaseDate: '2020-01-01T00:00:00.000Z' }),
      game({ titleId: 'NEW', purchaseDate: '2026-06-01T00:00:00.000Z' }),
      game({ titleId: 'NO_DATE', purchaseDate: null }),
    ];
    mockApi(() => games);

    renderWithClient();

    await screen.findByText('OLD');
    await user.click(screen.getByRole('button', { name: /Purchase date/ }));
    await user.type(screen.getByLabelText('Purchase date from'), '2025-01-01');

    await waitFor(() => expect(screen.queryByText('OLD')).not.toBeInTheDocument());
    expect(screen.getByText('NEW')).toBeInTheDocument();
    expect(screen.getByText('NO_DATE')).toBeInTheDocument();
  });

  it('filters out games purchased after the "to" date', async () => {
    const user = userEvent.setup();
    const games = [
      game({ titleId: 'OLD', purchaseDate: '2020-01-01T00:00:00.000Z' }),
      game({ titleId: 'FUTURE_RELATIVE_TO_FILTER', purchaseDate: '2026-06-01T00:00:00.000Z' }),
    ];
    mockApi(() => games);

    renderWithClient();

    await screen.findByText('OLD');
    await user.click(screen.getByRole('button', { name: /Purchase date/ }));

    const toInput = screen.getByLabelText('Purchase date to') as HTMLInputElement;
    await user.clear(toInput);
    await user.type(toInput, '2021-01-01');

    await waitFor(() => expect(screen.queryByText('FUTURE_RELATIVE_TO_FILTER')).not.toBeInTheDocument());
    expect(screen.getByText('OLD')).toBeInTheDocument();
  });

  it('Clear filters resets the date range back to its default (empty from, today to)', async () => {
    const user = userEvent.setup();
    const games = [game({ titleId: 'ONLY_GAME', purchaseDate: '2020-01-01T00:00:00.000Z' })];
    mockApi(() => games);

    renderWithClient();

    await screen.findByText('ONLY_GAME');
    await user.click(screen.getByRole('button', { name: /Purchase date/ }));
    await user.type(screen.getByLabelText('Purchase date from'), '2025-01-01');

    await waitFor(() => expect(screen.queryByText('ONLY_GAME')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Clear filters' }));

    await waitFor(() => expect(screen.getByText('ONLY_GAME')).toBeInTheDocument());
    expect(screen.getByLabelText('Purchase date from')).toHaveValue('');
  });

  it('Export PDF exports only the currently filtered games', async () => {
    const user = userEvent.setup();
    const exportSpy = vi.spyOn(exportLibraryPdfModule, 'exportLibraryPdf').mockImplementation(() => {});
    const games = [
      game({ titleId: 'PS4_GAME', platform: 'PS4' }),
      game({ titleId: 'PS5_GAME', platform: 'PS5' }),
    ];
    mockApi(() => games);

    renderWithClient();

    await screen.findByText('PS5_GAME');
    await user.click(screen.getByRole('button', { name: /Platform/ }));
    await user.click(screen.getByLabelText(/PS5/));

    await waitFor(() => expect(screen.queryByText('PS4_GAME')).not.toBeInTheDocument());

    await user.click(screen.getByRole('button', { name: 'Export PDF' }));

    expect(exportSpy).toHaveBeenCalledTimes(1);
    const [exportedRecords] = exportSpy.mock.calls[0];
    expect(exportedRecords.map((record) => record.titleId)).toEqual(['PS5_GAME']);

    exportSpy.mockRestore();
  });

  it('disables Export PDF when the search box filters out every game', async () => {
    const user = userEvent.setup();
    mockApi(() => [game({ titleId: 'ONLY_GAME', name: 'Only Game' })]);

    renderWithClient();

    await screen.findByText('Only Game');
    expect(screen.getByRole('button', { name: 'Export PDF' })).toBeEnabled();

    await user.type(screen.getByPlaceholderText('Search…'), 'nothing matches this');

    await waitFor(() => expect(screen.getByRole('button', { name: 'Export PDF' })).toBeDisabled());
  });
});
