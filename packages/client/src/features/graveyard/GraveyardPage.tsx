import { useEffect, useMemo, useState } from 'react';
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
import type { RemovedGameRecord } from '@psn-library/shared';
import { useGraveyard } from './useGraveyard';
import { useRestoreFromGraveyard } from './useRestoreFromGraveyard';
import { useSetPlayed } from '../library/useSetPlayed';
import { useSetNotes } from '../library/useSetNotes';
import { NotesCell } from '../library/NotesCell';

const columnHelper = createColumnHelper<RemovedGameRecord>();

function buildColumns(
  onRestore: (titleId: string) => void,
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
    columnHelper.accessor('removedAt', {
      header: 'Removed',
      cell: (info) => new Date(info.getValue()).toLocaleString(),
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
          onClick={() => onRestore(info.row.original.titleId)}
          className="rounded border border-border px-3 py-1 text-xs text-text hover:bg-surface-alt"
        >
          Restore
        </button>
      ),
    }),
  ];
}

export default function GraveyardPage() {
  const { data: removed, isLoading, isError } = useGraveyard();
  const restore = useRestoreFromGraveyard();
  const setPlayed = useSetPlayed();
  const setNotes = useSetNotes();
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');

  const columns = useMemo(
    () =>
      buildColumns(
        (titleId) => restore.mutate(titleId),
        (titleId, played) => setPlayed.mutate({ titleId, played }),
        (titleId, notes) => setNotes.mutate({ titleId, notes }),
      ),
    [restore, setPlayed, setNotes],
  );

  const table = useReactTable({
    data: removed ?? [],
    columns,
    state: { sorting, globalFilter },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    // Off because toggling Played/restoring refetches the graveyard query,
    // giving `data` a new array reference that the default autoResetPageIndex
    // would otherwise treat as a filter change. The two effects below handle
    // the cases that actually warrant a page change — see LibraryView.tsx,
    // which has the same pattern.
    autoResetPageIndex: false,
    initialState: { pagination: { pageSize: 25 } },
  });

  useEffect(() => {
    table.setPageIndex(0);
  }, [globalFilter, sorting]);

  useEffect(() => {
    const pageCount = table.getPageCount();
    if (pageCount > 0 && table.getState().pagination.pageIndex > pageCount - 1) {
      table.setPageIndex(pageCount - 1);
    }
  }, [removed?.length]);

  if (isLoading) {
    return <div className="p-6 text-muted">Loading…</div>;
  }

  if (isError) {
    return <div className="p-6 text-danger">Failed to load the graveyard.</div>;
  }

  if (!removed || removed.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 p-12 text-center">
        <h1 className="text-xl font-semibold text-text">Graveyard is empty</h1>
        <p className="max-w-sm text-sm text-muted">Items you remove from the library show up here.</p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 p-6">
      <div className="flex shrink-0 items-center justify-between gap-4">
        <h1 className="text-xl font-semibold text-text">
          Graveyard ({table.getFilteredRowModel().rows.length} of {removed.length})
        </h1>
        <input
          type="text"
          value={globalFilter}
          onChange={(event) => setGlobalFilter(event.target.value)}
          placeholder="Search…"
          className="rounded border border-border bg-surface-alt px-3 py-2 text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none"
        />
      </div>

      {restore.isError && (
        <p className="shrink-0 text-sm text-danger" role="alert">
          Failed to restore item.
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
  );
}
