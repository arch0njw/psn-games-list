import { useState } from 'react';
import type { FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { AuthStatus, NpssoSubmission } from '@psn-library/shared';
import { API_BASE_URL } from '../../config';

async function submitNpsso(npsso: string): Promise<AuthStatus> {
  const response = await fetch(`${API_BASE_URL}/api/auth/npsso`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ npsso } satisfies NpssoSubmission),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.error ?? 'Failed to authenticate with PSN');
  }

  return response.json();
}

export default function LoginPage() {
  const [npsso, setNpsso] = useState('');
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: submitNpsso,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['authStatus'] });
    },
  });

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    mutation.mutate(npsso);
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 p-6">
      <h1 className="text-2xl font-bold">Connect your PSN account</h1>
      <ol className="list-decimal space-y-2 pl-5 text-sm text-gray-700">
        <li>
          Visit{' '}
          <a
            className="text-blue-600 underline"
            href="https://store.playstation.com"
            target="_blank"
            rel="noreferrer"
          >
            store.playstation.com
          </a>{' '}
          and make sure you&apos;re logged in.
        </li>
        <li>
          Open DevTools (F12), then go to <strong>Application</strong> (Chrome) or{' '}
          <strong>Storage</strong> (Firefox) → <strong>Cookies</strong> →{' '}
          <code>https://store.playstation.com</code>.
        </li>
        <li>
          Copy the value of the <code>npsso</code> cookie.
        </li>
        <li>Paste it below and submit.</li>
      </ol>
      <form onSubmit={handleSubmit} className="flex flex-col gap-3">
        <input
          type="text"
          value={npsso}
          onChange={(event) => setNpsso(event.target.value)}
          placeholder="Paste your npsso token"
          autoComplete="off"
          className="rounded border border-gray-300 px-3 py-2 text-sm"
        />
        <button
          type="submit"
          disabled={mutation.isPending || npsso.trim().length === 0}
          className="rounded bg-blue-600 px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
        >
          {mutation.isPending ? 'Connecting…' : 'Connect'}
        </button>
      </form>
      {mutation.isError && (
        <p className="text-sm text-red-600" role="alert">
          {mutation.error instanceof Error ? mutation.error.message : 'Something went wrong.'}
        </p>
      )}
    </div>
  );
}
