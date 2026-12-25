const express = require('express');
const authController = require('./auth.controller');
const validate = require('../../middlewares/validate.middleware');
const authenticate = require('../../middlewares/auth.middleware');
const authorize = require('../../middlewares/authorize.middleware');
const { authRateLimiter } = require('../../middlewares/rateLimit.middleware');
const { ROLES } = require('../../constants/roles');
const {
  loginSchema,
  registerUserSchema,
  refreshTokenSchema,
  changePasswordSchema,
} = require('./auth.validation');

const router = express.Router();

// Public authentication routes (rate-limited against brute force)
router.post('/login', authRateLimiter, validate({ body: loginSchema }), authController.login);
router.post('/refresh', validate({ body: refreshTokenSchema }), authController.refresh);
router.post('/logout', authController.logout);

// Protected routes
router.get('/me', authenticate, authController.me);
router.post(
  '/change-password',
  authenticate,
  validate({ body: changePasswordSchema }),
  authController.changePassword
);

// Admin-only user account provisioning
router.post(
  '/register',
  authenticate,
  authorize(ROLES.ADMIN),
  validate({ body: registerUserSchema }),
  authController.register
);

module.exports = router;
