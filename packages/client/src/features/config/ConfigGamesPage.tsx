import LoginPage from '../auth/LoginPage';
import { useAuthStatus } from '../auth/useAuthStatus';
import { useSyncLibrary } from '../sync/useSyncLibrary';

export default function ConfigGamesPage() {
  const { data: authStatus } = useAuthStatus();
  const syncLibrary = useSyncLibrary();

  return (
    <div className="mx-auto h-full max-w-lg overflow-y-auto flex flex-col gap-6 p-6">
      <h1 className="text-2xl font-bold text-text">Config — Games</h1>

      <section className="rounded border border-border bg-surface p-4">
        <p className="text-sm text-muted">
          {authStatus?.authenticated ? (
            <>
              Connected — token expires{' '}
              <span className="text-text">{new Date(authStatus.expiresAt!).toLocaleString()}</span>.
            </>
          ) : (
            'Not connected.'
          )}
        </p>
      </section>

      <section className="flex flex-col gap-4 rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-text">Connect your PSN account</h2>
        <LoginPage />
      </section>

      <section className="flex flex-col gap-3 rounded border border-border bg-surface p-4">
        <h2 className="font-semibold text-text">Library</h2>
        <button
          onClick={() => syncLibrary.mutate()}
          disabled={!authStatus?.authenticated || syncLibrary.isPending}
          className="rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
        >
          {syncLibrary.isPending ? 'Fetching…' : 'Fetch library'}
        </button>
        {syncLibrary.isSuccess && (
          <p className="text-sm text-success">Synced {syncLibrary.data.synced} titles.</p>
        )}
        {syncLibrary.isError && (
          <p className="text-sm text-danger" role="alert">
            {syncLibrary.error instanceof Error ? syncLibrary.error.message : 'Something went wrong.'}
          </p>
        )}
      </section>
    </div>
  );
}
