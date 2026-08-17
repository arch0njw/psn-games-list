import { Router } from 'express';
import { z } from 'zod';
import { exchangeAccessCodeForAuthTokens, exchangeNpssoForAccessCode } from 'psn-api';
import type { AuthStatus, StoredAuthTokens } from '@psn-library/shared';
import type { DbService } from '../db/DbService.js';

const npssoSubmissionSchema = z.object({
  npsso: z.string().min(1, 'npsso is required'),
});

let currentTokens: StoredAuthTokens | null = null;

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

/**
 * Hydrates in-memory auth state from disk once at router construction, so a
 * server restart doesn't force the user to re-paste their npsso token.
 */
export function createAuthRouter(db: DbService): Router {
  if (!currentTokens) {
    currentTokens = db.getAuthTokens();
  }

  const router = Router();

  router.post('/npsso', async (req, res) => {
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
      await db.setAuthTokens(currentTokens);

      res.json(getAuthStatus());
    } catch (error) {
      console.error('NPSSO exchange failed', error);
      res.status(401).json({
        error: 'Failed to authenticate with PlayStation Network. Check that your npsso token is valid and try again.',
      });
    }
  });

  router.get('/status', (_req, res) => {
    res.json(getAuthStatus());
  });

  return router;
}
