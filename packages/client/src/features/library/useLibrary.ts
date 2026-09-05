import { useQuery } from '@tanstack/react-query';
import type { LibraryRecord } from '@psn-library/shared';
import { API_BASE_URL } from '../../config';

async function fetchLibrary(): Promise<LibraryRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/library`);
  if (!response.ok) {
    throw new Error('Failed to fetch library');
  }
  return response.json();
}

export function useLibrary() {
  return useQuery({
    queryKey: ['library'],
    queryFn: fetchLibrary,
  });
}
