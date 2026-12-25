const { Prisma } = require('@prisma/client');
const { ZodError } = require('zod');
const config = require('../config/env');
const logger = require('../config/logger');
const ApiError = require('../utils/ApiError');

const handlePrismaError = (err) => {
  switch (err.code) {
    case 'P2002': {
      const fields = Array.isArray(err.meta?.target)
        ? err.meta.target.join(', ')
        : 'unique field';
      return ApiError.conflict(`A record with this ${fields} already exists`, null, 'DUPLICATE_ENTRY');
    }
    case 'P2025':
      return ApiError.notFound('Requested record was not found', 'RECORD_NOT_FOUND');
    case 'P2003':
      return ApiError.badRequest(
        `Invalid reference for field: ${err.meta?.field_name || 'foreign key'}`,
        null,
        'FOREIGN_KEY_VIOLATION'
      );
    case 'P2014':
      return ApiError.badRequest('Relational constraint violation', null, 'RELATION_VIOLATION');
    default:
      return ApiError.internal('Database operation failed', `PRISMA_${err.code}`);
  }
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let error = err;

  if (error instanceof Prisma.PrismaClientKnownRequestError) {
    error = handlePrismaError(error);
  } else if (error instanceof Prisma.PrismaClientValidationError) {
    error = ApiError.badRequest('Invalid database query parameters', null, 'DB_VALIDATION_ERROR');
  } else if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      field: issue.path.join('.'),
      message: issue.message,
    }));
    error = ApiError.unprocessable('Request validation failed', details);
  } else if (error.name === 'JsonWebTokenError') {
    error = ApiError.unauthorized('Invalid token signature', 'TOKEN_INVALID');
  } else if (error.name === 'TokenExpiredError') {
    error = ApiError.unauthorized('Token has expired', 'TOKEN_EXPIRED');
  } else if (error.type === 'entity.parse.failed') {
    error = ApiError.badRequest('Malformed JSON payload', null, 'INVALID_JSON');
  } else if (!(error instanceof ApiError)) {
    error = new ApiError(error.statusCode || 500, error.message || 'Internal server error', {
      code: 'INTERNAL_ERROR',
    });
    error.isOperational = false;
  }

  const logMeta = {
    method: req.method,
    path: req.originalUrl,
    statusCode: error.statusCode,
    code: error.code,
    ip: req.ip,
    userId: req.user?.id,
    ...(error.details && { errors: error.details }),
  };

  if (error.statusCode >= 500) {
    logger.error(err.stack || err.message, logMeta);
  } else {
    logger.warn(error.message, logMeta);
  }

  const responseBody = {
    success: false,
    code: error.code,
    message:
      error.statusCode >= 500 && config.isProduction
        ? 'An unexpected error occurred. Please try again later.'
        : error.message,
    ...(error.details && { errors: error.details }),
    ...(!config.isProduction && { stack: err.stack }),
  };

  return res.status(error.statusCode).json(responseBody);
};

module.exports = errorHandler;
