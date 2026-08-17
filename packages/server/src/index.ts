import express, { type Express } from 'express';
import { createAuthRouter } from './routes/auth.js';
import { DbService } from './db/DbService.js';

const port = process.env.PORT ?? 3001;

async function createApp(): Promise<Express> {
  const app = express();
  app.use(express.json());

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const db = await DbService.init(process.env.DATA_DIR);
  app.use('/api/auth', createAuthRouter(db));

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
