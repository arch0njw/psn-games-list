import { useQuery } from '@tanstack/react-query';
import type { AuthStatus } from '@psn-library/shared';
import { API_BASE_URL } from '../../config';

async function fetchAuthStatus(): Promise<AuthStatus> {
  const response = await fetch(`${API_BASE_URL}/api/auth/status`);
  if (!response.ok) {
    throw new Error('Failed to fetch auth status');
  }
  return response.json();
}

export function useAuthStatus() {
  return useQuery({
    queryKey: ['authStatus'],
    queryFn: fetchAuthStatus,
  });
}
