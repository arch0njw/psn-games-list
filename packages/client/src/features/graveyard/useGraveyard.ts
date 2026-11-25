import { useQuery } from '@tanstack/react-query';
import type { RemovedGameRecord } from '@psn-library/shared';
import { API_BASE_URL } from '../../config';

async function fetchGraveyard(): Promise<RemovedGameRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/graveyard`);
  if (!response.ok) {
    throw new Error('Failed to fetch graveyard');
  }
  return response.json();
}

export function useGraveyard() {
  return useQuery({
    queryKey: ['graveyard'],
    queryFn: fetchGraveyard,
  });
}
