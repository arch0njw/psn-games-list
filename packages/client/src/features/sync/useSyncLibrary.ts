import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../../config';

interface SyncResult {
  synced: number;
  error?: string;
}

async function syncLibrary(): Promise<SyncResult> {
  const response = await fetch(`${API_BASE_URL}/api/sync/library`, { method: 'POST' });
  const body = (await response.json()) as SyncResult;

  if (!response.ok) {
    throw new Error(body.error ?? 'Failed to sync library');
  }

  return body;
}

export function useSyncLibrary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: syncLibrary,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library'] });
    },
  });
}
