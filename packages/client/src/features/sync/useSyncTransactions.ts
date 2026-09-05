import { useMutation } from '@tanstack/react-query';
import { API_BASE_URL } from '../../config';

interface SyncResult {
  synced: number;
  error?: string;
}

async function syncTransactions(): Promise<SyncResult> {
  const response = await fetch(`${API_BASE_URL}/api/sync/transactions`, { method: 'POST' });
  const body = (await response.json()) as SyncResult;

  if (!response.ok) {
    throw new Error(body.error ?? 'Failed to sync transaction history');
  }

  return body;
}

export function useSyncTransactions() {
  return useMutation({ mutationFn: syncTransactions });
}
