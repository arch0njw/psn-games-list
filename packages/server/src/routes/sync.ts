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

    let synced = 0;
    try {
      const total = await fetchAllLibraryRecords(authorization, async (records) => {
        await Promise.all(records.map((record) => db.upsertLibraryRecord(record)));
        synced += records.length;
      });
      res.json({ synced: total } satisfies SyncResult);
    } catch (error) {
      console.error('Library sync failed', error);
      // `synced` reflects however many pages were persisted before the
      // failure — a transient error partway through a 200+ title fetch no
      // longer discards everything already fetched.
      res
        .status(502)
        .json({ synced, error: 'Failed to sync library from PlayStation Network.' } satisfies SyncResult);
    }
  });

  router.post('/transactions', async (_req, res) => {
    const authorization = requireAuth(db);
    if (!authorization) {
      res.status(401).json({ error: 'Not authenticated with PlayStation Network.' });
      return;
    }

    let synced = 0;
    try {
      const total = await fetchAllTransactionRecords(authorization, async (records) => {
        await Promise.all(records.map((record) => db.upsertTransactionRecord(record)));
        synced += records.length;
      });
      res.json({ synced: total } satisfies SyncResult);
    } catch (error) {
      console.error('Transaction sync failed', error);
      res
        .status(502)
        .json({ synced, error: 'Failed to sync transaction history from PlayStation Network.' } satisfies SyncResult);
    }
  });

  return router;
}
