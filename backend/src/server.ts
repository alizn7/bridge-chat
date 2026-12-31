import express from 'express';
import { createServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import { config } from './config';
import authRoutes from './routes/auth.routes';
import chatRoutes from './routes/chat.routes';
import adminRoutes from './routes/admin.routes';
import { setupSocketHandlers } from './sockets/chat.socket';
import { consoleLog } from './utils/logger';

const app = express();
const httpServer = createServer(app);

// FRONTEND_URL may contain a comma-separated list of allowed origins, e.g.
//   FRONTEND_URL=https://example.com,https://www.example.com
// This matters once a domain + "www" + CDN are in play: the browser sends the
// real Origin header and the backend must allow every variant or CORS blocks it.
const allowedOrigins = (process.env.FRONTEND_URL || '*')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

const corsOrigin = allowedOrigins.includes('*') ? '*' : allowedOrigins;

// Socket.io
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: corsOrigin,
    credentials: true,
  },
  path: '/socket.io/',
});

// One proxy (nginx) stands in front of the app.
app.set('trust proxy', 1);

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: 'cross-origin' },
}));

app.use(cors({
  origin: corsOrigin,
  credentials: true,
}));

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Static uploads
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// Health check
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Routes
app.use('/auth', authRoutes);
app.use('/', chatRoutes);
app.use('/admin', adminRoutes);

// 404 handler
app.use((_req, res) => {
  res.status(404).json({ error: 'مسیر پیدا نشد' });
});

// Error handler
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  consoleLog('ERROR', err.message, err.stack);
  res.status(500).json({ error: 'خطای داخلی سرور' });
});

// Setup socket handlers
setupSocketHandlers(io);

// Start server
httpServer.listen(config.port, () => {
  consoleLog('INFO', `🚀 Bridge Backend running on port ${config.port}`);
  consoleLog('INFO', `Environment: ${config.nodeEnv}`);
});

export { app, io };
