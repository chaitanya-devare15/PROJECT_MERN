import path from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '.env.local'), override: false });

export type NodeEnv = 'development' | 'test' | 'production';

export interface AppConfig {
  nodeEnv: NodeEnv;
  port: number;
  jwtSecret: string;
  jwtExpiresInSeconds: number;
  corsOrigin: string;
  mongoUri: string;
  uploadDir: string;
  maxUploadBytes: number;
  seedDemoData: boolean;
  demoPassword: string;
  serveStatic: boolean;
}

const DEV_FALLBACK_SECRET = 'reloop-dev-only-jwt-secret-change-in-production-32chars';
const DEV_FALLBACK_MONGO = 'mongodb://127.0.0.1:27017/reloop';

export function loadEnv(overrides: Partial<NodeJS.ProcessEnv> = {}): AppConfig {
  const env = { ...process.env, ...overrides };
  const rawNodeEnv = (env.NODE_ENV || 'development').toLowerCase();
  const nodeEnv: NodeEnv =
    rawNodeEnv === 'production' || rawNodeEnv === 'test' ? rawNodeEnv : 'development';

  const jwtSecret = env.JWT_SECRET || (nodeEnv === 'production' ? '' : DEV_FALLBACK_SECRET);
  if (nodeEnv === 'production' && jwtSecret.length < 32) {
    throw new Error(
      'JWT_SECRET must be explicitly set and at least 32 characters in production.'
    );
  }

  const rawMongoUri = (env.MONGODB_URI || env.MONGO_URI || '').trim();
  const mongoUri = rawMongoUri || (nodeEnv === 'production' ? '' : DEV_FALLBACK_MONGO);
  if (nodeEnv === 'production' && !mongoUri) {
    throw new Error(
      'MONGODB_URI must be explicitly set in production (e.g. MongoDB Atlas URI).'
    );
  }

  const port = Number(env.PORT || 4000);
  const jwtExpiresInSeconds = Number(env.JWT_EXPIRES_IN_SECONDS || 60 * 60 * 24 * 7);
  const maxUploadBytes = Number(env.MAX_UPLOAD_BYTES || 3 * 1024 * 1024);

  return {
    nodeEnv,
    port: Number.isFinite(port) && port > 0 ? port : 4000,
    jwtSecret,
    jwtExpiresInSeconds:
      Number.isFinite(jwtExpiresInSeconds) && jwtExpiresInSeconds > 60
        ? jwtExpiresInSeconds
        : 604800,
    corsOrigin: env.CORS_ORIGIN || 'http://localhost:3000',
    mongoUri,
    uploadDir: env.UPLOAD_DIR || path.resolve(process.cwd(), 'backend', 'uploads'),
    maxUploadBytes:
      Number.isFinite(maxUploadBytes) && maxUploadBytes > 0
        ? maxUploadBytes
        : 3 * 1024 * 1024,
    seedDemoData:
      env.SEED_DEMO_DATA !== undefined
        ? env.SEED_DEMO_DATA === 'true'
        : nodeEnv !== 'production',
    demoPassword: env.DEMO_PASSWORD || 'ReLoopDemo#2026',
    serveStatic:
      env.SERVE_STATIC !== undefined
        ? env.SERVE_STATIC === 'true'
        : nodeEnv === 'production',
  };
}

export const envConfig = loadEnv();
