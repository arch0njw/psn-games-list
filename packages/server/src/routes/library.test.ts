import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';
import type { DbService } from '../db/DbService.js';
import { app as appReady, db as dbReady } from '../index.js';

let app: Express;
let db: DbService;

beforeAll(async () => {
  app = await appReady;
  db = await dbReady;
});

const libraryRecord = {
  titleId: 'CUSA00001_00',
  productId: 'UP0000-CUSA00001_00-EXAMPLE0000000000',
  name: 'Example Game',
  imageUrl: null,
  category: null,
  platform: 'PS4',
};

beforeEach(async () => {
  // The app's DbService instance is shared across every test in this file
  // (same pattern as auth.test.ts) — undo a prior test's removal so each
  // test starts from a known, un-removed state regardless of run order.
  await db.restoreLibraryRecord(libraryRecord.titleId);
  await db.upsertLibraryRecord(libraryRecord);
});

describe('GET /api/library', () => {
  it('includes a synced title with no manual play status defaulting to played: false', async () => {
    const response = await request(app).get('/api/library');

    expect(response.status).toBe(200);
    const entry = response.body.find((r: { titleId: string }) => r.titleId === 'CUSA00001_00');
    expect(entry).toMatchObject({ titleId: 'CUSA00001_00', name: 'Example Game', played: false });
  });
});

describe('POST /api/library/:titleId/remove', () => {
  it('removes a known title and excludes it from a later GET', async () => {
    const removeResponse = await request(app).post('/api/library/CUSA00001_00/remove');
    expect(removeResponse.status).toBe(200);

    const libraryResponse = await request(app).get('/api/library');
    expect(libraryResponse.body.find((r: { titleId: string }) => r.titleId === 'CUSA00001_00')).toBeUndefined();
  });

  it('returns 404 for a validly-shaped titleId with no library record', async () => {
    const response = await request(app).post('/api/library/ZZZZ99999_99/remove');
    expect(response.status).toBe(404);
  });

  it('returns 400 for a "__proto__" titleId instead of touching the collection', async () => {
    const response = await request(app).post('/api/library/__proto__/remove');
    expect(response.status).toBe(400);
  });
});

describe('POST /api/library/:titleId/played', () => {
  it('sets the played status and reflects it on a later GET', async () => {
    const postResponse = await request(app).post('/api/library/CUSA00001_00/played').send({ played: true });
    expect(postResponse.status).toBe(200);

    const libraryResponse = await request(app).get('/api/library');
    const entry = libraryResponse.body.find((r: { titleId: string }) => r.titleId === 'CUSA00001_00');
    expect(entry.played).toBe(true);
  });

  it('returns 400 when played is not a boolean', async () => {
    const response = await request(app).post('/api/library/CUSA00001_00/played').send({ played: 'yes' });
    expect(response.status).toBe(400);
  });

  it('returns 400 for a "constructor" titleId instead of touching the collection', async () => {
    const response = await request(app).post('/api/library/constructor/played').send({ played: true });
    expect(response.status).toBe(400);
  });
});

describe('POST /api/library/:titleId/notes', () => {
  it('sets the note text and reflects it on a later GET', async () => {
    const postResponse = await request(app).post('/api/library/CUSA00001_00/notes').send({ notes: 'Great game.' });
    expect(postResponse.status).toBe(200);

    const libraryResponse = await request(app).get('/api/library');
    const entry = libraryResponse.body.find((r: { titleId: string }) => r.titleId === 'CUSA00001_00');
    expect(entry.notes).toBe('Great game.');
  });

  it('returns 400 when notes is not a string', async () => {
    const response = await request(app).post('/api/library/CUSA00001_00/notes').send({ notes: 123 });
    expect(response.status).toBe(400);
  });

  it('returns 400 for a "__proto__" titleId instead of touching the collection', async () => {
    const response = await request(app).post('/api/library/__proto__/notes').send({ notes: 'x' });
    expect(response.status).toBe(400);
  });
});

describe('POST /api/graveyard/:titleId/restore', () => {
  it('returns 400 for a "prototype" titleId instead of touching the collection', async () => {
    const response = await request(app).post('/api/graveyard/prototype/restore');
    expect(response.status).toBe(400);
  });
});
