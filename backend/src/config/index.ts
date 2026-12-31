import 'dotenv/config';
import path from 'path';

const int = (value: string | undefined, fallback: number) => {
  const n = parseInt(value ?? '', 10);
  return Number.isFinite(n) ? n : fallback;
};

const nodeEnv = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || '';

if (nodeEnv === 'production' && (jwtSecret.length < 32 || jwtSecret.startsWith('change_me'))) {
  throw new Error('JWT_SECRET must be a random string of at least 32 characters in production');
}

const origins = (process.env.FRONTEND_URL || '*')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

export const config = {
  nodeEnv,
  port: int(process.env.PORT, 4000),
  databaseUrl: process.env.DATABASE_URL || '',
  dbPoolSize: int(process.env.DB_POOL_SIZE, 10),
  jwtSecret: jwtSecret || 'dev_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  corsOrigin: origins.includes('*') ? '*' : origins,
  // Number of proxies in front of the app: 1 for nginx alone, 2 for CDN + nginx.
  trustProxy: int(process.env.TRUST_PROXY, 1),
  bcryptRounds: nodeEnv === 'test' ? 4 : 12,
  timezone: process.env.APP_TIMEZONE || 'Asia/Tehran',
  uploadDir: path.resolve(process.env.UPLOAD_DIR || './uploads'),
  maxUploadBytes: int(process.env.MAX_UPLOAD_MB, 20) * 1024 * 1024,
  maxMessageLength: 4000,
  editWindowMs: 48 * 60 * 60 * 1000,
  healthTargets: {
    nginx: process.env.NGINX_HEALTH_URL || '',
    frontend: process.env.FRONTEND_HEALTH_URL || '',
  },
};
