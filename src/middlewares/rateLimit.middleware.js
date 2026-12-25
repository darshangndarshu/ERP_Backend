const rateLimit = require('express-rate-limit');
const config = require('../config/env');

const apiRateLimiter = rateLimit({
  windowMs: config.RATE_LIMIT_WINDOW_MS,
  max: config.RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => config.isTest,
  message: {
    success: false,
    code: 'TOO_MANY_REQUESTS',
    message: 'Too many requests from this IP. Please try again later.',
  },
});

const authRateLimiter = rateLimit({
  windowMs: config.AUTH_RATE_LIMIT_WINDOW_MS,
  max: config.AUTH_RATE_LIMIT_MAX_REQUESTS,
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  skip: () => config.isTest,
  message: {
    success: false,
    code: 'AUTH_RATE_LIMITED',
    message: 'Too many failed authentication attempts. Please wait before trying again.',
  },
});

module.exports = {
  apiRateLimiter,
  authRateLimiter,
};
