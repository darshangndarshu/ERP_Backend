const ApiError = require('../utils/ApiError');

/**
 * Validates req.body, req.query, and/or req.params against Zod schemas.
 * Usage: validate({ body: createStudentSchema, query: listQuerySchema })
 */
const validate = (schemas = {}) => (req, res, next) => {
  const validationErrors = [];

  for (const source of ['params', 'query', 'body']) {
    const schema = schemas[source];
    if (!schema) continue;

    const result = schema.safeParse(req[source]);
    if (!result.success) {
      for (const issue of result.error.issues) {
        validationErrors.push({
          location: source,
          field: issue.path.join('.'),
          message: issue.message,
        });
      }
    } else {
      req[source] = result.data;
    }
  }

  if (validationErrors.length > 0) {
    return next(ApiError.unprocessable('Request validation failed', validationErrors));
  }

  return next();
};

module.exports = validate;
