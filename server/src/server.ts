import { createApp } from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';
import { startExpireUnpaidOrdersJob, stopExpireUnpaidOrdersJob } from './jobs/expireUnpaidOrders';
import { ensureUploadDirs } from './services/storageService';
import { logger } from './utils/logger';

async function main() {
  await ensureUploadDirs();
  await connectDB();

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'Bakery API server listening');
  });

  startExpireUnpaidOrdersJob();

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Shutting down gracefully');
    stopExpireUnpaidOrdersJob();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

main().catch((err) => {
  logger.error({ err }, 'Fatal startup error');
  process.exit(1);
});
