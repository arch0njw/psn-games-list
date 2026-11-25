import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import type { Express } from 'express';

vi.mock('psn-api', () => ({
  exchangeNpssoForAccessCode: vi.fn(),
  exchangeAccessCodeForAuthTokens: vi.fn(),
}));

import { exchangeAccessCodeForAuthTokens, exchangeNpssoForAccessCode } from 'psn-api';
import { app as appReady, db as dbReady } from '../index.js';
import type { DbService } from '../db/DbService.js';

const mockExchangeNpsso = vi.mocked(exchangeNpssoForAccessCode);
const mockExchangeAccessCode = vi.mocked(exchangeAccessCodeForAuthTokens);

let app: Express;
let db: DbService;

beforeAll(async () => {
  app = await appReady;
  db = await dbReady;
});

const validAuthTokensResponse = {
  accessToken: 'access-token',
  expiresIn: 3600,
  idToken: 'id-token',
  refreshToken: 'refresh-token',
  refreshTokenExpiresIn: 5184000,
  scope: 'psn:mobile.v2.core psn:clientapp',
  tokenType: 'bearer',
};

beforeEach(async () => {
  await db.setAuthTokens(null);
  vi.clearAllMocks();
});

describe('POST /api/auth/npsso', () => {
  it('exchanges a valid npsso token and returns authenticated status', async () => {
    mockExchangeNpsso.mockResolvedValue('v3.access-code');
    mockExchangeAccessCode.mockResolvedValue(validAuthTokensResponse);

    const response = await request(app).post('/api/auth/npsso').send({ npsso: 'valid-token' });

    expect(response.status).toBe(200);
    expect(response.body.authenticated).toBe(true);
    expect(response.body.expiresAt).toBeDefined();
    expect(mockExchangeNpsso).toHaveBeenCalledWith('valid-token');
    expect(mockExchangeAccessCode).toHaveBeenCalledWith('v3.access-code');
  });

  it('returns 401 when psn-api rejects the token', async () => {
    mockExchangeNpsso.mockRejectedValue(new Error('Invalid NPSSO token'));

    const response = await request(app).post('/api/auth/npsso').send({ npsso: 'bad-token' });

    expect(response.status).toBe(401);
    expect(response.body.error).toBeDefined();
    expect(mockExchangeAccessCode).not.toHaveBeenCalled();
  });

  it('returns 400 for a missing npsso field', async () => {
    const response = await request(app).post('/api/auth/npsso').send({});

    expect(response.status).toBe(400);
    expect(mockExchangeNpsso).not.toHaveBeenCalled();
  });
});

describe('GET /api/auth/status', () => {
  it('reports unauthenticated when no token has been exchanged', async () => {
    const response = await request(app).get('/api/auth/status');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ authenticated: false });
  });

  it('reports authenticated after a successful exchange', async () => {
    mockExchangeNpsso.mockResolvedValue('v3.access-code');
    mockExchangeAccessCode.mockResolvedValue(validAuthTokensResponse);
    await request(app).post('/api/auth/npsso').send({ npsso: 'valid-token' });

    const response = await request(app).get('/api/auth/status');

    expect(response.status).toBe(200);
    expect(response.body.authenticated).toBe(true);
    expect(response.body.expiresAt).toBeDefined();
  });
});
