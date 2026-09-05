import { useSyncTransactions } from '../sync/useSyncTransactions';

export default function ConfigTransactionsPage() {
  const syncTransactions = useSyncTransactions();

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold text-text">Config — Transactions</h1>

      <section className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <p className="text-sm text-muted">
          Purchase history comes from a different PSN endpoint than your game library, and it doesn&apos;t accept
          the same login token — it needs a separate PlayStation web session that we haven&apos;t figured out how to
          obtain yet. This is a known, unresolved gap (see <code className="text-text">docs/design/data-model.md</code>{' '}
          and <code className="text-text">docs/design/current-state.md</code>).
        </p>
        <p className="text-sm text-muted">
          You can still try the fetch below — it will currently fail with a scope error, which is expected.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-text">Transaction history</h2>
        <button
          onClick={() => syncTransactions.mutate()}
          disabled={syncTransactions.isPending}
          className="rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
        >
          {syncTransactions.isPending ? 'Fetching…' : 'Fetch transactions'}
        </button>
        {syncTransactions.isSuccess && (
          <p className="text-sm text-success">Synced {syncTransactions.data.synced} transactions.</p>
        )}
        {syncTransactions.isError && (
          <p className="text-sm text-danger" role="alert">
            {syncTransactions.error instanceof Error ? syncTransactions.error.message : 'Something went wrong.'}
          </p>
        )}
      </section>
    </div>
  );
}
