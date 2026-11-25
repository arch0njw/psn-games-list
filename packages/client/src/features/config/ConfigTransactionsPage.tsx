import { useSyncTransactions } from '../sync/useSyncTransactions';

export default function ConfigTransactionsPage() {
  const syncTransactions = useSyncTransactions();

  return (
    <div className="mx-auto h-full max-w-lg overflow-y-auto flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold text-text">Config — Transactions</h1>

      <section className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <p className="text-sm text-muted">
          Purchase history comes from a different PSN endpoint than your game library — authenticated by your
          PlayStation web session cookies (Akamai-protected commerce infrastructure), not the OAuth token the rest
          of this app uses. We deliberately don&apos;t automate calls to it: replaying session cookies from a server
          is the kind of pattern bot-detection on a payment-adjacent endpoint exists to catch, and it risks your
          account. See <code className="text-text">docs/design/data-model.md</code> and{' '}
          <code className="text-text">docs/design/current-state.md</code> for the full write-up.
        </p>
        <p className="text-sm text-muted">
          The button below will fail with a scope error — that&apos;s expected. Fetch your transaction history
          manually instead, using the steps below.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-text">Manually fetch your transaction history</h2>
        <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
          <li>Log into the PlayStation Store in a normal browser tab, as you usually would.</li>
          <li>Open DevTools (F12 or right-click → Inspect) and switch to the Network tab.</li>
          <li>
            In the Network tab&apos;s filter box, type <code className="text-text">transactionHistoryRetrieve</code>{' '}
            to narrow the request list down to just these calls.
          </li>
          <li>
            Navigate to your transaction/order history in your account settings. This triggers the first
            request — it should appear in the filtered list.
          </li>
          <li>
            Click that request, open its <span className="text-text">Response</span> tab, and copy the full JSON
            body.
          </li>
          <li>
            If the response&apos;s <code className="text-text">hasMore</code> field is <code className="text-text">true</code>,
            scroll further down your transaction history to trigger the next page, and copy its response too.
            Repeat until a response comes back with <code className="text-text">hasMore: false</code>.
          </li>
          <li>
            Save each copied response as its own line in one text file (one JSON object per line) — this matches
            the format already used in <code className="text-text">docs/raw-data-from-endpoint.txt</code>, so it can
            be merged in directly.
          </li>
          <li>Hand that file to the assistant to merge into your transaction data.</li>
        </ol>
        <p className="text-xs text-muted">
          It&apos;s fine if pages overlap or duplicate — duplicates are deduplicated automatically by PSN&apos;s own
          line-item id, so re-fetching a page you already have (e.g. after re-logging in) is harmless.
        </p>
      </section>

      <section className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-text">Transaction history (automated — expected to fail)</h2>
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
