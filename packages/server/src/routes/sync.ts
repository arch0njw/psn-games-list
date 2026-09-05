import { Router } from 'express';
import type { DbService } from '../db/DbService.js';
import { fetchAllLibraryRecords } from '../psn/library.js';
import { fetchAllTransactionRecords } from '../psn/transactionHistory.js';

interface SyncResult {
  synced: number;
  error?: string;
}

function requireAuth(db: DbService): { accessToken: string } | null {
  const tokens = db.getAuthTokens();
  if (!tokens || tokens.expiresAt <= Date.now()) return null;
  return { accessToken: tokens.accessToken };
}

export function createSyncRouter(db: DbService): Router {
  const router = Router();

  router.post('/library', async (_req, res) => {
    const authorization = requireAuth(db);
    if (!authorization) {
      res.status(401).json({ error: 'Not authenticated with PlayStation Network.' });
      return;
    }

    try {
      const records = await fetchAllLibraryRecords(authorization);
      await Promise.all(records.map((record) => db.upsertLibraryRecord(record)));
      res.json({ synced: records.length } satisfies SyncResult);
    } catch (error) {
      console.error('Library sync failed', error);
      res.status(502).json({ synced: 0, error: 'Failed to sync library from PlayStation Network.' } satisfies SyncResult);
    }
  });

  router.post('/transactions', async (_req, res) => {
    const authorization = requireAuth(db);
    if (!authorization) {
      res.status(401).json({ error: 'Not authenticated with PlayStation Network.' });
      return;
    }

    try {
      const records = await fetchAllTransactionRecords(authorization);
      await Promise.all(records.map((record) => db.upsertTransactionRecord(record)));
      res.json({ synced: records.length } satisfies SyncResult);
    } catch (error) {
      console.error('Transaction sync failed', error);
      res
        .status(502)
        .json({ synced: 0, error: 'Failed to sync transaction history from PlayStation Network.' } satisfies SyncResult);
    }
  });

  return router;
}
