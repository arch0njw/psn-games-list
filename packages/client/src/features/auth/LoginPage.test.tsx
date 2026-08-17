import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import LoginPage from './LoginPage';

function renderWithClient() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={queryClient}>
      <LoginPage />
    </QueryClientProvider>,
  );
}

describe('LoginPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('disables the submit button until a token is entered', () => {
    renderWithClient();

    expect(screen.getByRole('button', { name: /connect/i })).toBeDisabled();
  });

  it('submits the pasted npsso token to the server', async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ authenticated: true, expiresAt: '2024-01-01T00:00:00.000Z' }), {
        status: 200,
      }),
    );

    renderWithClient();

    await user.type(screen.getByPlaceholderText('Paste your npsso token'), 'my-token');
    await user.click(screen.getByRole('button', { name: /connect/i }));

    await waitFor(() => {
      expect(fetch).toHaveBeenCalledWith(
        expect.stringContaining('/api/auth/npsso'),
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({ npsso: 'my-token' }),
        }),
      );
    });
  });

  it('shows the server error message when authentication fails', async () => {
    const user = userEvent.setup();
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ error: 'Invalid npsso token' }), { status: 401 }),
    );

    renderWithClient();

    await user.type(screen.getByPlaceholderText('Paste your npsso token'), 'bad-token');
    await user.click(screen.getByRole('button', { name: /connect/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid npsso token');
  });
});
