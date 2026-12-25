const { PrismaClient } = require('@prisma/client');
const config = require('./env');
const logger = require('./logger');

const globalForPrisma = globalThis;

const prisma =
  globalForPrisma.__prisma ||
  new PrismaClient({
    log: config.isDevelopment
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ]
      : [
          { emit: 'event', level: 'warn' },
          { emit: 'event', level: 'error' },
        ],
  });

if (config.isDevelopment && !globalForPrisma.__prisma) {
  prisma.$on('warn', (e) => logger.warn(`Prisma Warning: ${e.message}`));
  prisma.$on('error', (e) => logger.error(`Prisma Error: ${e.message}`));
}

if (!config.isProduction) {
  globalForPrisma.__prisma = prisma;
}

const connectDatabase = async () => {
  await prisma.$connect();
  logger.info('PostgreSQL database connection established via Prisma');
};

const disconnectDatabase = async () => {
  await prisma.$disconnect();
  logger.info('PostgreSQL database connection closed');
};

module.exports = {
  prisma,
  connectDatabase,
  disconnectDatabase,
};
