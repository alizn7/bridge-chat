import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createServer } from 'http';
import { config } from './config';
import { prisma } from './db';
import authRoutes from './routes/auth.routes';
import { handle, HttpError } from './utils/http';
import { consoleLog } from './utils/logger';

export const createApp = () => {
  const app = express();
  const httpServer = createServer(app);

  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '100kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
  });
  app.get(
    '/ready',
    handle(async (_req, res) => {
      await prisma.$queryRaw`SELECT 1`;
      res.json({ status: 'ready' });
    })
  );

  app.use('/auth', authRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'مسیر پیدا نشد' });
  });

  app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if ('type' in err && String(err.type).startsWith('entity.')) {
      return res.status(400).json({ error: 'درخواست نامعتبر است' });
    }
    consoleLog('ERROR', err.message, err.stack);
    res.status(500).json({ error: 'خطای داخلی سرور' });
  });

  return { app, httpServer };
};
