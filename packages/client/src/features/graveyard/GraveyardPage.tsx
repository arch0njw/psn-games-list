import { useGraveyard } from './useGraveyard';
import { useRestoreFromGraveyard } from './useRestoreFromGraveyard';

export default function GraveyardPage() {
  const { data: removed, isLoading, isError } = useGraveyard();
  const restore = useRestoreFromGraveyard();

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
    <div className="flex h-full flex-col gap-4 overflow-y-auto p-6">
      <h1 className="text-xl font-semibold text-text">Graveyard ({removed.length})</h1>

      <div className="overflow-x-auto rounded border border-border">
        <table className="w-full text-left text-sm">
          <thead className="bg-surface-alt text-muted">
            <tr>
              <th className="px-3 py-2 font-medium"></th>
              <th className="px-3 py-2 font-medium">Name</th>
              <th className="px-3 py-2 font-medium">Platform</th>
              <th className="px-3 py-2 font-medium">Removed</th>
              <th className="px-3 py-2 font-medium"></th>
            </tr>
          </thead>
          <tbody>
            {removed.map((record) => (
              <tr key={record.titleId} className="border-t border-border hover:bg-surface">
                <td className="px-3 py-2">
                  {record.imageUrl ? (
                    <img src={record.imageUrl} alt="" className="h-12 w-12 rounded object-cover" />
                  ) : (
                    <div className="h-12 w-12 rounded bg-surface-alt" />
                  )}
                </td>
                <td className="px-3 py-2 font-medium text-text">{record.name}</td>
                <td className="px-3 py-2">{record.platform ?? '—'}</td>
                <td className="px-3 py-2 text-muted">{new Date(record.removedAt).toLocaleString()}</td>
                <td className="px-3 py-2">
                  <button
                    onClick={() => restore.mutate(record.titleId)}
                    disabled={restore.isPending}
                    className="rounded border border-border px-3 py-1 text-xs text-text hover:bg-surface-alt disabled:opacity-50"
                  >
                    Restore
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {restore.isError && (
        <p className="text-sm text-danger" role="alert">
          {restore.error instanceof Error ? restore.error.message : 'Failed to restore item.'}
        </p>
      )}
    </div>
  );
}
