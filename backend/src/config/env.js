import dotenv from 'dotenv';
import path from 'node:path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const nodeEnv = process.env.NODE_ENV ?? 'development';
const jwtAccessSecret = process.env.JWT_ACCESS_SECRET;

if (
  nodeEnv === 'production' &&
  (!jwtAccessSecret || jwtAccessSecret.length < 32 || jwtAccessSecret.includes('CHANGE_ME'))
) {
  throw new Error('JWT_ACCESS_SECRET must be at least 32 characters in production.');
}

const maxPoolSize = Math.max(2, Number.parseInt(process.env.MONGO_MAX_POOL_SIZE ?? '25', 10) || 25);
const rawMinPool = Math.max(0, Number.parseInt(process.env.MONGO_MIN_POOL_SIZE ?? '2', 10) || 2);

export const env = {
  nodeEnv,
  port: Number.parseInt(process.env.PORT ?? '3000', 10) || 3000,
  apiPrefix: process.env.API_PREFIX ?? '/api/v1',
  corsOrigin: process.env.CORS_ORIGIN ?? 'http://localhost:5173',
  mongoUri: process.env.MONGO_URI ?? 'mongodb://127.0.0.1:27017/arpiva',
  mongoMaxPoolSize: maxPoolSize,
  mongoMinPoolSize: Math.min(rawMinPool, maxPoolSize),
  mongoMaxIdleTimeMs: Math.max(1000, Number.parseInt(process.env.MONGO_MAX_IDLE_TIME_MS ?? '60000', 10) || 60000),
  mongoServerSelectionTimeoutMs: Math.max(
    1000,
    Number.parseInt(process.env.MONGO_SERVER_SELECTION_TIMEOUT_MS ?? '5000', 10) || 5000,
  ),
  mongoSocketTimeoutMs: Math.max(1000, Number.parseInt(process.env.MONGO_SOCKET_TIMEOUT_MS ?? '30000', 10) || 30000),
  mongoWaitQueueTimeoutMs: Math.max(
    1000,
    Number.parseInt(process.env.MONGO_WAIT_QUEUE_TIMEOUT_MS ?? '5000', 10) || 5000,
  ),
  cdnBaseUrl: (process.env.CDN_BASE_URL ?? '').trim().replace(/\/+$/, ''),
  jwtAccessSecret: jwtAccessSecret ?? 'arpiva-mern-local-dev-fallback-secret-change-me',
  jwtAccessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
  jwtRefreshExpiresDays: Number.parseInt(process.env.JWT_REFRESH_EXPIRES_DAYS ?? '7', 10) || 7,
  allowDevResetPreview:
    nodeEnv !== 'production' &&
    (process.env.ALLOW_DEV_RESET_TOKEN_PREVIEW ?? 'false').toLowerCase() === 'true',
  storageRoot: path.resolve(process.cwd(), process.env.STORAGE_ROOT ?? './storage'),
};
