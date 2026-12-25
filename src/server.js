const app = require('./app');
const config = require('./config/env');
const logger = require('./config/logger');
const { connectDatabase, disconnectDatabase } = require('./config/database');

let server;

const startServer = async () => {
  try {
    await connectDatabase();

    server = app.listen(config.PORT, () => {
      logger.info(
        `🚀 ${config.SCHOOL_NAME} ERP Backend running on http://localhost:${config.PORT}${config.API_PREFIX} [${config.NODE_ENV}]`
      );
    });
  } catch (err) {
    logger.error('Failed to start server:', err);
    process.exit(1);
  }
};

const gracefulShutdown = async (signal) => {
  logger.warn(`${signal} received. Starting graceful shutdown...`);

  if (server) {
    server.close(async () => {
      await disconnectDatabase();
      logger.info('HTTP server closed cleanly');
      process.exit(0);
    });

    // Force exit if connections hang too long
    setTimeout(() => {
      logger.error('Forcefully shutting down after timeout');
      process.exit(1);
    }, 10000).unref();
  } else {
    await disconnectDatabase();
    process.exit(0);
  }
};

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled Promise Rejection:', reason);
  gracefulShutdown('UNHANDLED_REJECTION');
});

process.on('uncaughtException', (err) => {
  logger.error('Uncaught Exception:', err);
  gracefulShutdown('UNCAUGHT_EXCEPTION');
});

startServer();
