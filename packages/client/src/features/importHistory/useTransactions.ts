import { useQuery } from '@tanstack/react-query';
import type { TransactionRecord } from '@psn-library/shared';
import { API_BASE_URL } from '../../config';

async function fetchTransactions(): Promise<TransactionRecord[]> {
  const response = await fetch(`${API_BASE_URL}/api/transactions`);
  if (!response.ok) {
    throw new Error('Failed to fetch transactions');
  }
  return response.json();
}

export function useTransactions() {
  return useQuery({
    queryKey: ['transactions'],
    queryFn: fetchTransactions,
  });
}
