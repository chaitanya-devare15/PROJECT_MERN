import { logger } from '../config/logger.js';
import type { DbModels } from '../models/mongoose.js';

export async function purgeExpiredTokens(models: DbModels): Promise<{
  revokedDeleted: number;
  verificationDeleted: number;
}> {
  const nowIso = new Date().toISOString();
  const [rev, ver] = await Promise.all([
    models.RevokedToken.deleteMany({ expiresAt: { $lte: nowIso } }),
    models.VerificationToken.deleteMany({ expiresAt: { $lte: nowIso } }),
  ]);
  return {
    revokedDeleted: rev.deletedCount,
    verificationDeleted: ver.deletedCount,
  };
}

export function startTokenCleanupJob(
  models: DbModels,
  intervalMs = 15 * 60 * 1000
): () => void {
  const timer = setInterval(() => {
    void purgeExpiredTokens(models)
      .then((purged) => {
        if (purged.revokedDeleted > 0 || purged.verificationDeleted > 0) {
          logger.info('Purged expired auth tokens', purged);
        }
      })
      .catch((err: unknown) => {
        logger.error('Token cleanup job failed', {
          error: err instanceof Error ? err.message : String(err),
        });
      });
  }, intervalMs);

  timer.unref();
  return () => clearInterval(timer);
}
