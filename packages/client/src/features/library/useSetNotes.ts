import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../../config';

async function setNotes({ titleId, notes }: { titleId: string; notes: string }): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/library/${encodeURIComponent(titleId)}/notes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ notes }),
  });
  if (!response.ok) {
    throw new Error('Failed to update notes');
  }
}

export function useSetNotes() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: setNotes,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library'] });
      queryClient.invalidateQueries({ queryKey: ['graveyard'] });
    },
  });
}
