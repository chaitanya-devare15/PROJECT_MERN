import { createApp } from './app.js';
import { envConfig } from './config/env.js';
import { logger } from './config/logger.js';
import { startTokenCleanupJob } from './jobs/tokenCleanup.job.js';

const { app, db, close } = createApp(envConfig);
const stopCleanupJob = startTokenCleanupJob(db);

const server = app.listen(envConfig.port, () => {
  logger.info('ReLoop backend server listening', {
    port: envConfig.port,
    nodeEnv: envConfig.nodeEnv,
  });
});

function shutdown(signal: string) {
  logger.info(`Received ${signal}; shutting down gracefully`);
  stopCleanupJob();
  server.close(() => {
    close();
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
