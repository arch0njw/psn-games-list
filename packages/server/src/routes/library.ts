import { Router } from 'express';
import type { DbService } from '../db/DbService.js';

export function createLibraryRouter(db: DbService): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(db.getAllLibraryRecords());
  });

  router.post('/:titleId/remove', async (req, res) => {
    const removed = await db.removeLibraryRecord(req.params.titleId);
    if (!removed) {
      res.status(404).json({ error: 'No library record found for that titleId.' });
      return;
    }
    res.json(removed);
  });

  return router;
}

export function createGraveyardRouter(db: DbService): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(db.getAllRemovedRecords());
  });

  router.post('/:titleId/restore', async (req, res) => {
    const restored = await db.restoreLibraryRecord(req.params.titleId);
    if (!restored) {
      res.status(404).json({ error: 'No removed record found for that titleId.' });
      return;
    }
    res.status(204).end();
  });

  return router;
}
