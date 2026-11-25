import { useMemo, useState } from 'react';
import type { IngestRun, TransactionRecord } from '@psn-library/shared';
import { useImportHistory } from './useImportHistory';
import { useTransactions } from './useTransactions';

function StatTile({ n, label, tone }: { n: number; label: string; tone?: 'warn' | 'default' }) {
  return (
    <div className="rounded bg-surface-alt px-4 py-2">
      <div className={`text-xl font-bold ${tone === 'warn' && n > 0 ? 'text-danger' : 'text-text'}`}>{n}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

function formatPrice(cents: number | null): string {
  if (cents === null) return '—';
  return `$${(cents / 100).toFixed(2)}`;
}

function RecordTable({ records }: { records: TransactionRecord[] }) {
  if (records.length === 0) return <p className="text-sm text-muted">None.</p>;
  return (
    <div className="overflow-x-auto rounded border border-border">
      <table className="w-full text-left text-xs">
        <thead className="bg-surface-alt text-muted">
          <tr>
            <th className="px-2 py-1 font-medium">orderItemId</th>
            <th className="px-2 py-1 font-medium">Name</th>
            <th className="px-2 py-1 font-medium">Purchase date</th>
            <th className="px-2 py-1 font-medium">Price</th>
          </tr>
        </thead>
        <tbody>
          {records.map((record) => (
            <tr key={record.orderItemId} className="border-t border-border">
              <td className="px-2 py-1 text-muted">{record.orderItemId}</td>
              <td className="px-2 py-1 text-text">{record.name}</td>
              <td className="px-2 py-1 text-muted">
                {record.purchaseDate ? new Date(record.purchaseDate).toLocaleDateString() : '—'}
              </td>
              <td className="px-2 py-1 text-muted">{formatPrice(record.price)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RunDetails({ run, transactionsById }: { run: IngestRun; transactionsById: Map<string, TransactionRecord> }) {
  const alreadyPresent = run.alreadyPresentOrderItemIds.map(
    (orderItemId): TransactionRecord =>
      transactionsById.get(orderItemId) ?? {
        orderItemId,
        skuId: '',
        productId: '',
        titleId: '',
        name: '(no longer in transactions.json)',
        purchaseDate: null,
        imageUrl: null,
        price: null,
        currency: null,
      },
  );


  return (
    <div className="flex flex-col gap-4 border-t border-border p-4">
      <div>
        <h3 className="mb-1 text-sm font-semibold text-danger">
          Conflicts vs existing data ({run.storeConflicts.length}) — not applied, existing data kept
        </h3>
        {run.storeConflicts.length === 0 ? (
          <p className="text-sm text-muted">None.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {run.storeConflicts.map((conflict) => (
              <div key={conflict.orderItemId} className="rounded border border-danger/40 p-2 text-xs">
                <div className="mb-1 font-mono text-muted">{conflict.orderItemId}</div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <div className="text-muted">Existing</div>
                    <pre className="whitespace-pre-wrap text-text">{JSON.stringify(conflict.existing, null, 2)}</pre>
                  </div>
                  <div>
                    <div className="text-muted">Incoming</div>
                    <pre className="whitespace-pre-wrap text-text">{JSON.stringify(conflict.incoming, null, 2)}</pre>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-danger">
          Conflicts within the input itself ({run.intraFileConflicts.length}) — ambiguous, not applied
        </h3>
        {run.intraFileConflicts.length === 0 ? (
          <p className="text-sm text-muted">None.</p>
        ) : (
          <div className="flex flex-col gap-2">
            {run.intraFileConflicts.map((conflict) => (
              <div key={conflict.orderItemId} className="rounded border border-danger/40 p-2 text-xs">
                <div className="mb-1 font-mono text-muted">
                  {conflict.orderItemId} — {conflict.variants.length} differing variants
                </div>
                <RecordTable records={conflict.variants} />
              </div>
            ))}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-text">Inserted ({run.inserted.length})</h3>
        <RecordTable records={run.inserted} />
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-text">Already present ({alreadyPresent.length})</h3>
        <RecordTable records={alreadyPresent} />
      </div>

      <div>
        <h3 className="mb-1 text-sm font-semibold text-text">Skipped lines ({run.skippedLines.length})</h3>
        {run.skippedLines.length === 0 ? (
          <p className="text-sm text-muted">None.</p>
        ) : (
          <div className="overflow-x-auto rounded border border-border">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-alt text-muted">
                <tr>
                  <th className="px-2 py-1 font-medium">Line</th>
                  <th className="px-2 py-1 font-medium">Reason</th>
                  <th className="px-2 py-1 font-medium">Excerpt</th>
                </tr>
              </thead>
              <tbody>
                {run.skippedLines.map((skipped) => (
                  <tr key={skipped.line} className="border-t border-border">
                    <td className="px-2 py-1 text-muted">{skipped.line}</td>
                    <td className="px-2 py-1 text-text">{skipped.reason}</td>
                    <td className="px-2 py-1 font-mono text-muted">{skipped.excerpt}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default function ImportHistoryPage() {
  const { data: runs, isLoading, isError } = useImportHistory();
  const { data: transactions } = useTransactions();
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const transactionsById = useMemo(
    () => new Map((transactions ?? []).map((record) => [record.orderItemId, record])),
    [transactions],
  );

  if (isLoading) {
    return <div className="p-6 text-muted">Loading…</div>;
  }

  if (isError) {
    return <div className="p-6 text-danger">Failed to load import history.</div>;
  }

  if (!runs || runs.length === 0) {
    return (
      <div className="flex flex-col items-center gap-2 p-12 text-center">
        <h1 className="text-xl font-semibold text-text">No imports yet</h1>
        <p className="max-w-md text-sm text-muted">
          Run <code className="text-text">pnpm --filter @psn-library/server ingest:transactions</code> with a raw
          transaction-history capture to see results here. See Config → Transactions for how to capture that data.
        </p>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-6">
      <h1 className="text-xl font-semibold text-text">Import History ({runs.length})</h1>

      <div className="flex flex-col gap-3">
        {runs.map((run) => {
          const expanded = expandedId === run.id;
          const hasConflicts = run.storeConflicts.length > 0 || run.intraFileConflicts.length > 0;
          return (
            <div key={run.id} className="rounded border border-border bg-surface">
              <button
                onClick={() => setExpandedId(expanded ? null : run.id)}
                className="flex w-full items-center justify-between gap-4 p-4 text-left"
              >
                <div>
                  <div className="font-medium text-text">{new Date(run.runAt).toLocaleString()}</div>
                  <div className="text-xs text-muted">{run.inputPath}</div>
                </div>
                <div className="flex gap-2">
                  <StatTile n={run.inserted.length} label="Inserted" />
                  <StatTile n={run.alreadyPresentOrderItemIds.length} label="Duplicate" />
                  <StatTile n={run.storeConflicts.length + run.intraFileConflicts.length} label="Conflicts" tone="warn" />
                  <StatTile n={run.skippedLines.length} label="Skipped" />
                </div>
                <span className="text-muted">{expanded ? '▾' : '▸'}</span>
              </button>
              {hasConflicts && !expanded && (
                <p className="px-4 pb-3 text-xs text-danger">Has unresolved conflicts — expand for details.</p>
              )}
              {expanded && <RunDetails run={run} transactionsById={transactionsById} />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
