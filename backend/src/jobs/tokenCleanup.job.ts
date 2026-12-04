import type { DatabaseSync } from 'node:sqlite';
import { logger } from '../config/logger.js';

export function purgeExpiredTokens(db: DatabaseSync): {
  revokedDeleted: number;
  verificationDeleted: number;
} {
  const nowIso = new Date().toISOString();
  const rev = db
    .prepare('DELETE FROM revoked_tokens WHERE expires_at <= ?')
    .run(nowIso);
  const ver = db
    .prepare('DELETE FROM verification_tokens WHERE expires_at <= ?')
    .run(nowIso);
  return {
    revokedDeleted: Number(rev.changes),
    verificationDeleted: Number(ver.changes),
  };
}

export function startTokenCleanupJob(
  db: DatabaseSync,
  intervalMs = 15 * 60 * 1000
): () => void {
  const timer = setInterval(() => {
    try {
      const purged = purgeExpiredTokens(db);
      if (purged.revokedDeleted > 0 || purged.verificationDeleted > 0) {
        logger.info('Purged expired auth tokens', purged);
      }
    } catch (err) {
      logger.error('Token cleanup job failed', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }, intervalMs);

  timer.unref();
  return () => clearInterval(timer);
}
