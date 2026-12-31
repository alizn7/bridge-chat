import { createApp } from './app';
import { config } from './config';
import { prisma } from './db';
import { consoleLog } from './utils/logger';

const { httpServer } = createApp();

httpServer.listen(config.port, () => {
  consoleLog('INFO', `Backend listening on port ${config.port} (${config.nodeEnv})`);
});

const shutdown = (signal: string) => {
  consoleLog('INFO', `${signal} received, shutting down`);
  setTimeout(() => process.exit(1), 8000).unref();
  httpServer.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
