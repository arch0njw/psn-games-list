import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
} from '@tanstack/react-table';
import type { SortingState } from '@tanstack/react-table';
import { Link } from 'react-router-dom';
import type { GameRecord } from '@psn-library/shared';
import { useLibrary } from './useLibrary';
import { useRemoveFromLibrary } from './useRemoveFromLibrary';
import { useSetPlayed } from './useSetPlayed';
import { useSetNotes } from './useSetNotes';
import { exportLibraryPdf } from './exportLibraryPdf';
import { NotesCell } from './NotesCell';

const columnHelper = createColumnHelper<GameRecord>();

/** YYYY-MM-DD in the browser's local timezone — the shape both <input
 * type="date"> values use and what we compare against, so a purchase
 * recorded late at night doesn't fall on the "wrong" local day. */
function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function todayDateString(): string {
  return formatLocalDate(new Date());
}

function FacetSection({ label, count, children }: { label: string; count: number; children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <div>
      <button
        onClick={() => setOpen((current) => !current)}
        className="mb-2 flex w-full items-center justify-between text-sm font-semibold text-text"
      >
        <span>
          {label} ({count})
        </span>
        <span className="text-muted">{open ? '▾' : '▸'}</span>
      </button>
      {open && children}
    </div>
  );
}

function buildColumns(
  onRemove: (titleId: string) => void,
  onTogglePlayed: (titleId: string, played: boolean) => void,
  onSaveNotes: (titleId: string, notes: string) => void,
) {
  return [
    columnHelper.accessor('imageUrl', {
      header: '',
      enableSorting: false,
      cell: (info) =>
        info.getValue() ? (
          <img src={info.getValue()!} alt="" className="h-12 w-12 rounded object-cover" />
        ) : (
          <div className="h-12 w-12 rounded bg-surface-alt" />
        ),
    }),
    columnHelper.accessor('name', {
      header: 'Name',
      cell: (info) => <span className="font-medium text-text">{info.getValue()}</span>,
    }),
    columnHelper.accessor('platform', {
      header: 'Platform',
      cell: (info) => info.getValue() ?? '—',
    }),
    columnHelper.accessor('purchaseDate', {
      header: 'Purchase date',
      cell: (info) => {
        const value = info.getValue();
        return value ? new Date(value).toLocaleDateString() : <span className="text-muted">—</span>;
      },
    }),
    columnHelper.accessor('played', {
      header: 'Played',
      cell: (info) => (
        <input
          type="checkbox"
          checked={info.getValue()}
          onChange={(event) => onTogglePlayed(info.row.original.titleId, event.target.checked)}
          className="accent-accent"
        />
      ),
    }),
    columnHelper.accessor('notes', {
      header: 'Notes',
      enableSorting: false,
      cell: (info) => (
        <NotesCell value={info.getValue()} onSave={(notes) => onSaveNotes(info.row.original.titleId, notes)} />
      ),
    }),
    columnHelper.display({
      id: 'actions',
      header: '',
      enableSorting: false,
      cell: (info) => (
        <button
          onClick={() => onRemove(info.row.original.titleId)}
          className="rounded border border-border px-2 py-1 text-xs text-muted hover:border-danger hover:text-danger"
        >
          Remove
        </button>
      ),
    }),
  ];
}

export default function LibraryView() {
  const { data: library, isLoading, isError } = useLibrary();
  const removeFromLibrary = useRemoveFromLibrary();
  const setPlayed = useSetPlayed();
  const setNotes = useSetNotes();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<Set<string>>(new Set());
  const [includeNotesInPdf, setIncludeNotesInPdf] = useState(false);
  // "to" defaults to today (you can't have purchased something in the
  // future) so the default state doesn't filter anything out; "from" starts
  // empty (no lower bound) for the same reason.
  const [purchaseDateFrom, setPurchaseDateFrom] = useState('');
  const [purchaseDateTo, setPurchaseDateTo] = useState(todayDateString());
  const isPurchaseDateFilterActive = purchaseDateFrom !== '' || purchaseDateTo !== todayDateString();
  // Platforms seen this session, retained even if the current library no
  // longer has any items for one (e.g. after removing every PS5 title) — a
  // filter option disappearing out from under you, especially mid-selection,
  // is more confusing than showing it at a count of 0.
  const [knownPlatforms, setKnownPlatforms] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!library) return;
    setKnownPlatforms((current) => {
      const next = new Set(current);
      let changed = false;
      for (const record of library) {
        const platform = record.platform ?? 'Unknown';
        if (!next.has(platform)) {
          next.add(platform);
          changed = true;
        }
      }
      return changed ? next : current;
    });
  }, [library]);

  const columns = useMemo(
    () =>
      buildColumns(
        (titleId) => removeFromLibrary.mutate(titleId),
        (titleId, played) => setPlayed.mutate({ titleId, played }),
        (titleId, notes) => setNotes.mutate({ titleId, notes }),
      ),
    [removeFromLibrary, setPlayed, setNotes],
  );

  // Facet counts are computed from the full library, independent of the
  // search box and platform selection — a deliberate simplification for now
  // (real ecommerce facets often recompute counts per active filter combo).
  const platformCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const platform of knownPlatforms) counts.set(platform, 0);
    for (const record of library ?? []) {
      const platform = record.platform ?? 'Unknown';
      counts.set(platform, (counts.get(platform) ?? 0) + 1);
    }
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [library, knownPlatforms]);

  const filteredRecords = useMemo(() => {
    let records = library ?? [];

    if (selectedPlatforms.size > 0) {
      records = records.filter((record) => selectedPlatforms.has(record.platform ?? 'Unknown'));
    }

    if (purchaseDateFrom || purchaseDateTo) {
      records = records.filter((record) => {
        // No purchase date to test against the range — don't hide it, since
        // "no data" isn't the same as "outside the range".
        if (!record.purchaseDate) return true;
        const recordDate = formatLocalDate(new Date(record.purchaseDate));
        if (purchaseDateFrom && recordDate < purchaseDateFrom) return false;
        if (purchaseDateTo && recordDate > purchaseDateTo) return false;
        return true;
      });
    }

    return records;
  }, [library, selectedPlatforms, purchaseDateFrom, purchaseDateTo]);

  const table = useReactTable({
    data: filteredRecords,
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    // Toggling "Played" or saving a note invalidates and refetches the library
    // query, giving `data` a new array reference every time — TanStack Table's default
    // autoResetPageIndex treats any data-reference change like a filter
    // change and jumps back to page 1. Off here; the two effects below
    // handle the cases that actually warrant a page change.
    autoResetPageIndex: false,
    initialState: { pagination: { pageSize: 25 } },
  });

  // Real filter/sort reconfiguration always jumps back to page 1 — this
  // mirrors TanStack Table's built-in autoResetPageIndex, which had to be
  // turned off above because it also fires on every data refetch (e.g.
  // toggling Played), not just on genuine filter/sort changes.
  useEffect(() => {
    table.setPageIndex(0);
  }, [globalFilter, selectedPlatforms, purchaseDateFrom, purchaseDateTo, sorting]);

  // Removing items can shrink the result set out from under the current page
  // (e.g. removing every row on page 3) — clamp back into range instead of
  // leaving an empty page with no automatic recovery.
  useEffect(() => {
    const pageCount = table.getPageCount();
    if (pageCount > 0 && table.getState().pagination.pageIndex > pageCount - 1) {
      table.setPageIndex(pageCount - 1);
    }
  }, [filteredRecords.length]);

  function handleExportPdf() {
    const records = table.getSortedRowModel().rows.map((row) => row.original);
    exportLibraryPdf(
      records,
      {
        platforms: [...selectedPlatforms].sort(),
        purchaseDateFrom,
        purchaseDateTo: purchaseDateTo === todayDateString() ? '' : purchaseDateTo,
        search: globalFilter,
      },
      { includeNotes: includeNotesInPdf },
    );
  }

  function togglePlatform(platform: string) {
    setSelectedPlatforms((current) => {
      const next = new Set(current);
      if (next.has(platform)) {
        next.delete(platform);
      } else {
        next.add(platform);
      }
      return next;
    });
  }

  if (isLoading) {
    return <div className="p-6 text-muted">Loading…</div>;
  }

  if (isError) {
    return <div className="p-6 text-danger">Failed to load your library.</div>;
  }

  if (!library || library.length === 0) {
    return (
      <div className="flex flex-col items-center gap-3 p-12 text-center">
        <h1 className="text-xl font-semibold text-text">Your library is empty</h1>
        <p className="max-w-sm text-sm text-muted">
          Go to <span className="font-medium text-text">Config → Games</span> to connect your PSN account and fetch
          your library.
        </p>
        <Link
          to="/config/games"
          className="mt-2 rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover"
        >
          Go to Config
        </Link>
      </div>
    );
  }

  return (
    <div className="flex h-full gap-6 p-6">
      <aside className="w-56 shrink-0 flex flex-col gap-6 overflow-y-auto">
        <button
          onClick={() => {
            setSelectedPlatforms(new Set());
            setGlobalFilter('');
            setPurchaseDateFrom('');
            setPurchaseDateTo(todayDateString());
          }}
          disabled={selectedPlatforms.size === 0 && globalFilter === '' && !isPurchaseDateFilterActive}
          className="rounded border border-border px-3 py-1.5 text-sm text-muted hover:border-accent hover:text-text disabled:opacity-40"
        >
          Clear filters
        </button>

        <FacetSection label="Platform" count={selectedPlatforms.size}>
          <ul className="flex flex-col gap-1">
            {platformCounts.map(([platform, count]) => (
              <li key={platform}>
                <label className="flex items-center gap-2 text-sm text-muted hover:text-text">
                  <input
                    type="checkbox"
                    checked={selectedPlatforms.has(platform)}
                    onChange={() => togglePlatform(platform)}
                    className="accent-accent"
                  />
                  {platform} ({count})
                </label>
              </li>
            ))}
          </ul>
        </FacetSection>

        <FacetSection label="Purchase date" count={isPurchaseDateFilterActive ? 1 : 0}>
          <div className="flex flex-col gap-2">
            <input
              type="date"
              aria-label="Purchase date from"
              value={purchaseDateFrom}
              max={purchaseDateTo || undefined}
              onChange={(event) => setPurchaseDateFrom(event.target.value)}
              className="rounded border border-border bg-surface-alt px-2 py-1 text-sm text-text"
            />
            <span className="text-xs text-muted">to</span>
            <input
              type="date"
              aria-label="Purchase date to"
              value={purchaseDateTo}
              min={purchaseDateFrom || undefined}
              onChange={(event) => setPurchaseDateTo(event.target.value)}
              className="rounded border border-border bg-surface-alt px-2 py-1 text-sm text-text"
            />
          </div>
        </FacetSection>
      </aside>

      <div className="flex flex-1 flex-col gap-4 overflow-hidden">
        <div className="flex shrink-0 items-center justify-between gap-4">
          <h1 className="text-xl font-semibold text-text">
            Library ({table.getFilteredRowModel().rows.length} of {library.length})
          </h1>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={globalFilter}
              onChange={(event) => setGlobalFilter(event.target.value)}
              placeholder="Search…"
              className="rounded border border-border bg-surface-alt px-3 py-2 text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none"
            />
            <label className="flex items-center gap-1 text-xs text-muted">
              <input
                type="checkbox"
                checked={includeNotesInPdf}
                onChange={(event) => setIncludeNotesInPdf(event.target.checked)}
                className="accent-accent"
              />
              Include notes
            </label>
            <button
              onClick={handleExportPdf}
              disabled={table.getFilteredRowModel().rows.length === 0}
              className="rounded border border-border px-3 py-2 text-sm text-muted hover:border-accent hover:text-text disabled:opacity-40"
            >
              Export PDF
            </button>
          </div>
        </div>

        {removeFromLibrary.isError && (
          <p className="shrink-0 text-sm text-danger" role="alert">
            Failed to remove item.
          </p>
        )}

        <div className="flex-1 overflow-auto rounded border border-border">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-surface-alt text-muted">
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className="cursor-pointer select-none px-3 py-2 font-medium"
                      onClick={header.column.getToggleSortingHandler()}
                    >
                      {flexRender(header.column.columnDef.header, header.getContext())}
                      {{ asc: ' ▲', desc: ' ▼' }[header.column.getIsSorted() as string] ?? ''}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.map((row) => (
                <tr key={row.id} className="border-t border-border hover:bg-surface">
                  {row.getVisibleCells().map((cell) => (
                    <td key={cell.id} className="px-3 py-2">
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex shrink-0 items-center justify-between text-sm text-muted">
          <span>
            Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} (
            {table.getFilteredRowModel().rows.length} results)
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="rounded border border-border px-3 py-1 disabled:opacity-40"
            >
              Previous
            </button>
            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="rounded border border-border px-3 py-1 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
