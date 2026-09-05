import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../../config';

async function removeFromLibrary(titleId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/library/${encodeURIComponent(titleId)}/remove`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error('Failed to remove item');
  }
}

export function useRemoveFromLibrary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: removeFromLibrary,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library'] });
      queryClient.invalidateQueries({ queryKey: ['graveyard'] });
    },
  });
}
