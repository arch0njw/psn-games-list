import { Router } from 'express';
import type { GameRecord, RemovedGameRecord } from '@psn-library/shared';
import type { DbService } from '../db/DbService.js';
import { joinRecords } from '../join/joinRecords.js';
import { isValidTitleId } from '../validation.js';

function buildGameRecords(db: DbService): GameRecord[] {
  const library = db.getAllLibraryRecords();
  const transactions = db.getAllTransactionRecords();
  const played = db.getAllPlayedRecords();
  const categoryByTitleId = new Map(library.map((record) => [record.titleId, record.category]));
  const manualPlayByTitleId = new Map(db.getAllManualPlayStatuses().map((status) => [status.titleId, status.played]));
  const noteByTitleId = new Map(db.getAllManualNotes().map((note) => [note.titleId, note.text]));

  return joinRecords(library, transactions, played)
    .filter((record) => record.itemType === 'game' && record.titleId !== null)
    .map((record) => ({
      titleId: record.titleId as string,
      name: record.name,
      imageUrl: record.imageUrl,
      category: categoryByTitleId.get(record.titleId as string) ?? null,
      platform: record.platform,
      purchaseDate: record.purchaseDate,
      price: record.price,
      currency: record.currency,
      played: manualPlayByTitleId.get(record.titleId as string) ?? false,
      notes: noteByTitleId.get(record.titleId as string) ?? '',
    }));
}

export function createLibraryRouter(db: DbService): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(buildGameRecords(db));
  });

  router.post('/:titleId/remove', async (req, res) => {
    if (!isValidTitleId(req.params.titleId)) {
      res.status(400).json({ error: 'Invalid titleId.' });
      return;
    }
    const removed = await db.removeLibraryRecord(req.params.titleId);
    if (!removed) {
      res.status(404).json({ error: 'No library record found for that titleId.' });
      return;
    }
    res.json(removed);
  });

  router.post('/:titleId/played', async (req, res) => {
    if (!isValidTitleId(req.params.titleId)) {
      res.status(400).json({ error: 'Invalid titleId.' });
      return;
    }
    const { played } = req.body as { played?: unknown };
    if (typeof played !== 'boolean') {
      res.status(400).json({ error: 'played must be a boolean' });
      return;
    }
    const status = await db.setManualPlayStatus(req.params.titleId, played);
    res.json(status);
  });

  router.post('/:titleId/notes', async (req, res) => {
    if (!isValidTitleId(req.params.titleId)) {
      res.status(400).json({ error: 'Invalid titleId.' });
      return;
    }
    const { notes } = req.body as { notes?: unknown };
    if (typeof notes !== 'string') {
      res.status(400).json({ error: 'notes must be a string' });
      return;
    }
    const note = await db.setManualNote(req.params.titleId, notes);
    res.json(note);
  });

  return router;
}

function buildRemovedGameRecords(db: DbService): RemovedGameRecord[] {
  const manualPlayByTitleId = new Map(db.getAllManualPlayStatuses().map((status) => [status.titleId, status.played]));
  const noteByTitleId = new Map(db.getAllManualNotes().map((note) => [note.titleId, note.text]));
  return db.getAllRemovedRecords().map((record) => ({
    ...record,
    played: manualPlayByTitleId.get(record.titleId) ?? false,
    notes: noteByTitleId.get(record.titleId) ?? '',
  }));
}

export function createGraveyardRouter(db: DbService): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    res.json(buildRemovedGameRecords(db));
  });

  router.post('/:titleId/restore', async (req, res) => {
    if (!isValidTitleId(req.params.titleId)) {
      res.status(400).json({ error: 'Invalid titleId.' });
      return;
    }
    const restored = await db.restoreLibraryRecord(req.params.titleId);
    if (!restored) {
      res.status(404).json({ error: 'No removed record found for that titleId.' });
      return;
    }
    res.status(204).end();
  });

  return router;
}
