import cors from 'cors';
import express, { type Express } from 'express';
import { createAuthRouter } from './routes/auth.js';
import { createGraveyardRouter, createLibraryRouter } from './routes/library.js';
import { createIngestRunsRouter } from './routes/ingestRuns.js';
import { createSyncRouter } from './routes/sync.js';
import { createTransactionsRouter } from './routes/transactions.js';
import { DbService } from './db/DbService.js';

const port = process.env.PORT ?? 3001;

async function createApp(): Promise<Express> {
  const app = express();
  app.use(
    // Vite's dev port drifts (5173, 5174, ...) whenever the default is taken,
    // so pin to localhost rather than one fixed origin.
    cors({
      origin: (origin, callback) => {
        if (!origin || /^http:\/\/localhost:\d+$/.test(origin)) {
          callback(null, true);
        } else {
          callback(new Error('Not allowed by CORS'));
        }
      },
    }),
  );
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const db = await DbService.init(process.env.DATA_DIR);
  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/library', createLibraryRouter(db));
  app.use('/api/graveyard', createGraveyardRouter(db));
  app.use('/api/sync', createSyncRouter(db));
  app.use('/api/ingest-runs', createIngestRunsRouter(db));
  app.use('/api/transactions', createTransactionsRouter(db));

  return app;
}

const appReady = createApp();

if (process.env.NODE_ENV !== 'test') {
  appReady
    .then((app) => {
      app.listen(port, () => {
        console.log(`Server running on port ${port}`);
      });
    })
    .catch((error) => {
      console.error('Failed to start server', error);
    });
}

export { appReady as app };
