import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { createServer } from 'http';
import { MulterError } from 'multer';
import { Server as SocketIOServer } from 'socket.io';
import { config } from './config';
import { prisma } from './db';
import adminRoutes from './routes/admin.routes';
import authRoutes from './routes/auth.routes';
import chatRoutes from './routes/chat.routes';
import filesRoutes from './routes/files.routes';
import { setupSocketHandlers } from './sockets/chat.socket';
import { handle, HttpError } from './utils/http';
import { consoleLog } from './utils/logger';
import { measureHttp, registry } from './utils/metrics';

export const createApp = () => {
  const app = express();
  const httpServer = createServer(app);

  app.set('trust proxy', config.trustProxy);
  app.disable('x-powered-by');
  app.use(measureHttp);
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
  app.get(
    '/metrics',
    handle(async (_req, res) => {
      res.type(registry.contentType).send(await registry.metrics());
    })
  );

  app.use('/uploads', (req, res, next) => (req.method === 'GET' ? filesRoutes(req, res, next) : next()));
  app.use('/auth', authRoutes);
  app.use('/admin', adminRoutes);
  app.use('/', chatRoutes);

  app.use((_req, res) => {
    res.status(404).json({ error: 'مسیر پیدا نشد' });
  });

  app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (res.headersSent) return next(err);
    if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
    if (err instanceof MulterError) {
      const tooBig = err.code === 'LIMIT_FILE_SIZE';
      const limit = (config.maxUploadBytes / 1024 / 1024).toLocaleString('fa-IR');
      return res
        .status(tooBig ? 413 : 400)
        .json({ error: tooBig ? `حجم فایل بیشتر از ${limit} مگابایت است` : 'فایل درست دریافت نشد' });
    }
    if ('type' in err && String(err.type).startsWith('entity.')) {
      return res.status(400).json({ error: 'درخواست نامعتبر است' });
    }
    consoleLog('ERROR', err.message, err.stack);
    res.status(500).json({ error: 'خطای داخلی سرور' });
  });

  const io = new SocketIOServer(httpServer, {
    path: '/socket.io/',
    cors: { origin: config.corsOrigin },
    maxHttpBufferSize: 100 * 1024,
  });
  setupSocketHandlers(io);

  return { app, httpServer, io };
};
