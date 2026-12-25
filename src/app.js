const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const config = require('./config/env');
const logger = require('./config/logger');
const routes = require('./routes');
const { apiRateLimiter } = require('./middlewares/rateLimit.middleware');
const notFoundHandler = require('./middlewares/notFound.middleware');
const errorHandler = require('./middlewares/error.middleware');

const app = express();

// Trust reverse proxy headers (required for accurate req.ip behind Nginx/Load Balancers)
app.set('trust proxy', 1);

// Security HTTP headers
app.use(helmet());

// Cross-Origin Resource Sharing (allow frontend Vite dev server + credentials for refresh cookies)
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow non-browser clients (Postman, curl, server-to-server) with no Origin header
      if (!origin || config.corsOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} is not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Response compression & request parsing
app.use(compression());
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());

// HTTP request logging routed through Winston
if (!config.isTest) {
  app.use(
    morgan(config.isProduction ? 'combined' : 'dev', {
      stream: {
        write: (message) => logger.http(message.trim()),
      },
    })
  );
}

// Root welcome endpoint
app.get('/', (req, res) => {
  res.json({
    success: true,
    name: `${config.SCHOOL_NAME} ERP API`,
    version: '1.0.0',
    docs: `${config.API_PREFIX}/health`,
  });
});

// Rate limiter & versioned API routes
app.use(config.API_PREFIX, apiRateLimiter, routes);

// 404 & centralized error handler
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
