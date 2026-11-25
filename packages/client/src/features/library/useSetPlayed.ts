import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../../config';

async function setPlayed({ titleId, played }: { titleId: string; played: boolean }): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/library/${encodeURIComponent(titleId)}/played`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ played }),
  });
  if (!response.ok) {
    throw new Error('Failed to update played status');
  }
}

export function useSetPlayed() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setPlayed,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library'] });
      queryClient.invalidateQueries({ queryKey: ['graveyard'] });
    },
  });
}
