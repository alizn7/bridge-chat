import { createApp } from './app';
import { config } from './config';
import { prisma } from './db';
import { cleanOrphans } from './services/upload.service';
import { consoleLog } from './utils/logger';

const { httpServer, io } = createApp();

httpServer.listen(config.port, () => {
  consoleLog('INFO', `Backend listening on port ${config.port} (${config.nodeEnv})`);
});

const sweep = () => cleanOrphans().catch((error) => consoleLog('ERROR', 'Upload cleanup failed', error));
const timer = setInterval(sweep, 6 * 60 * 60 * 1000);
void sweep();

const shutdown = (signal: string) => {
  consoleLog('INFO', `${signal} received, shutting down`);
  clearInterval(timer);
  setTimeout(() => process.exit(1), 8000).unref();
  io.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
