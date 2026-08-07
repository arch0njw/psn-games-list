import express, { type Express } from 'express';
import { authRouter } from './routes/auth.js';
import { DbService } from './db/DbService.js';

const app: Express = express();
const port = process.env.PORT ?? 3001;

app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

app.use('/api/auth', authRouter);

if (process.env.NODE_ENV !== 'test') {
  DbService.init().catch((error) => {
    console.error('Failed to initialize database', error);
  });

  app.listen(port, () => {
    console.log(`Server running on port ${port}`);
  });
}

export { app };
