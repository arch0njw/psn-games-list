import { Router } from 'express';
import { z } from 'zod';
import { exchangeAccessCodeForAuthTokens, exchangeNpssoForAccessCode } from 'psn-api';
import type { AuthStatus } from '@psn-library/shared';

const npssoSubmissionSchema = z.object({
  npsso: z.string().min(1, 'npsso is required'),
});

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

let currentTokens: StoredTokens | null = null;

/** Test-only hook to reset in-memory auth state between test cases. */
export function resetAuthStateForTests(): void {
  currentTokens = null;
}

function getAuthStatus(): AuthStatus {
  if (!currentTokens || currentTokens.expiresAt <= Date.now()) {
    return { authenticated: false };
  }
  return { authenticated: true, expiresAt: new Date(currentTokens.expiresAt).toISOString() };
}

export const authRouter: Router = Router();

authRouter.post('/npsso', async (req, res) => {
  const parseResult = npssoSubmissionSchema.safeParse(req.body);
  if (!parseResult.success) {
    res.status(400).json({ error: 'Invalid request body', details: parseResult.error.flatten() });
    return;
  }

  try {
    const accessCode = await exchangeNpssoForAccessCode(parseResult.data.npsso);
    const authTokens = await exchangeAccessCodeForAuthTokens(accessCode);

    currentTokens = {
      accessToken: authTokens.accessToken,
      refreshToken: authTokens.refreshToken,
      expiresAt: Date.now() + authTokens.expiresIn * 1000,
    };

    res.json(getAuthStatus());
  } catch (error) {
    res.status(401).json({
      error: 'Failed to exchange NPSSO token',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

authRouter.get('/status', (_req, res) => {
  res.json(getAuthStatus());
});
