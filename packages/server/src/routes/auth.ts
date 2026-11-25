import { Router } from 'express';
import { z } from 'zod';
import { exchangeAccessCodeForAuthTokens, exchangeNpssoForAccessCode } from 'psn-api';
import type { AuthStatus } from '@psn-library/shared';
import type { DbService } from '../db/DbService.js';

const npssoSubmissionSchema = z.object({
  npsso: z.string().min(1, 'npsso is required'),
});

function getAuthStatus(db: DbService): AuthStatus {
  const tokens = db.getAuthTokens();
  if (!tokens || tokens.expiresAt <= Date.now()) {
    return { authenticated: false };
  }
  return { authenticated: true, expiresAt: new Date(tokens.expiresAt).toISOString() };
}

export function createAuthRouter(db: DbService): Router {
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

      await db.setAuthTokens({
        accessToken: authTokens.accessToken,
        refreshToken: authTokens.refreshToken,
        expiresAt: Date.now() + authTokens.expiresIn * 1000,
      });

      res.json(getAuthStatus(db));
    } catch (error) {
      console.error('NPSSO exchange failed', error);
      res.status(401).json({
        error: 'Failed to authenticate with PlayStation Network. Check that your npsso token is valid and try again.',
      });
    }
  });

  router.get('/status', (_req, res) => {
    res.json(getAuthStatus(db));
  });

  return router;
}
