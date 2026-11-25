import { Router } from 'express';
import type { DbService } from '../db/DbService.js';

export function createIngestRunsRouter(db: DbService): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(db.getAllIngestRuns());
  });

  return router;
}
