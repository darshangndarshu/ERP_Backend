const ApiError = require('../utils/ApiError');

/**
 * RBAC middleware factory restricting access to the specified roles.
 * Usage: authorize('ADMIN', 'TEACHER')
 */
const authorize = (...allowedRoles) => (req, res, next) => {
  if (!req.user) {
    return next(ApiError.unauthorized('Authentication required'));
  }

  if (!allowedRoles.includes(req.user.role)) {
    return next(
      ApiError.forbidden(
        `Access denied. Required role(s): ${allowedRoles.join(', ')}`,
        'INSUFFICIENT_ROLE'
      )
    );
  }

  return next();
};

module.exports = authorize;
