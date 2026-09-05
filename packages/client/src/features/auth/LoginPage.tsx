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
    <div className="flex flex-col gap-4">
      <ol className="list-decimal space-y-2 pl-5 text-sm text-muted">
        <li>
          Visit{' '}
          <a
            className="text-accent-2 underline"
            href="https://www.playstation.com"
            target="_blank"
            rel="noreferrer"
          >
            playstation.com
          </a>{' '}
          and sign in.
        </li>
        <li>
          In the <strong className="text-text">same browser tab</strong>, visit{' '}
          <a
            className="text-accent-2 underline"
            href="https://ca.account.sony.com/api/v1/ssocookie"
            target="_blank"
            rel="noreferrer"
          >
            ca.account.sony.com/api/v1/ssocookie
          </a>
          . Because you&apos;re still logged in, it responds with JSON like{' '}
          <code className="text-text">{'{ "npsso": "<64 character token>", "expires_in": 5184000 }'}</code> instead
          of a web page. The token is valid for about 60 days (<code className="text-text">expires_in</code> is in
          seconds).
        </li>
        <li>
          Copy the <code className="text-text">npsso</code> value (without the quotes).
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
          className="rounded border border-border bg-surface-alt px-3 py-2 text-sm text-text placeholder:text-muted focus:border-accent focus:outline-none"
        />
        <button
          type="submit"
          disabled={mutation.isPending || npsso.trim().length === 0}
          className="rounded bg-accent px-4 py-2 text-sm font-medium text-white hover:bg-accent-hover disabled:opacity-50"
        >
          {mutation.isPending ? 'Connecting…' : 'Connect'}
        </button>
      </form>
      {mutation.isError && (
        <p className="text-sm text-danger" role="alert">
          {mutation.error instanceof Error ? mutation.error.message : 'Something went wrong.'}
        </p>
      )}
    </div>
  );
}
