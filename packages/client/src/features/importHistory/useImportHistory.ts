import { useQuery } from '@tanstack/react-query';
import type { IngestRun } from '@psn-library/shared';
import { API_BASE_URL } from '../../config';

async function fetchImportHistory(): Promise<IngestRun[]> {
  const response = await fetch(`${API_BASE_URL}/api/ingest-runs`);
  if (!response.ok) {
    throw new Error('Failed to fetch import history');
  }
  return response.json();
}

export function useImportHistory() {
  return useQuery({
    queryKey: ['ingestRuns'],
    queryFn: fetchImportHistory,
  });
}
