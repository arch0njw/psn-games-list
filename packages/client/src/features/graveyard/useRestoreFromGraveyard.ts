import { useMutation, useQueryClient } from '@tanstack/react-query';
import { API_BASE_URL } from '../../config';

async function restoreFromGraveyard(titleId: string): Promise<void> {
  const response = await fetch(`${API_BASE_URL}/api/graveyard/${encodeURIComponent(titleId)}/restore`, {
    method: 'POST',
  });
  if (!response.ok) {
    throw new Error('Failed to restore item');
  }
}

export function useRestoreFromGraveyard() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: restoreFromGraveyard,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['library'] });
      queryClient.invalidateQueries({ queryKey: ['graveyard'] });
    },
  });
}
