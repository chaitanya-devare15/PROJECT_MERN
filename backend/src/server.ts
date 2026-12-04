import { createApp } from './app.js';
import { envConfig } from './config/env.js';
import { logger } from './config/logger.js';
import { startTokenCleanupJob } from './jobs/tokenCleanup.job.js';

async function main() {
  const { app, models, close } = await createApp(envConfig);
  const stopCleanupJob = startTokenCleanupJob(models);

  const server = app.listen(envConfig.port, () => {
    logger.info('ReLoop backend server listening', {
      port: envConfig.port,
      nodeEnv: envConfig.nodeEnv,
      database: 'mongodb',
    });
  });

  const shutdown = (signal: string) => {
    logger.info(`Received ${signal}; shutting down gracefully`);
    stopCleanupJob();
    server.close(() => {
      void close().finally(() => process.exit(0));
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error('Failed to start ReLoop backend server', {
    error: err instanceof Error ? err.message : String(err),
  });
  process.exit(1);
});
