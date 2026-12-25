const { prisma } = require('../config/database');
const { verifyAccessToken } = require('../utils/jwt');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

/**
 * Verifies the Bearer JWT access token and attaches the live user record to req.user.
 */
const authenticate = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Authentication token is missing', 'TOKEN_MISSING');
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    throw ApiError.unauthorized('Authentication token is empty', 'TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      throw ApiError.unauthorized('Access token has expired', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid access token', 'TOKEN_INVALID');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: {
      id: true,
      email: true,
      loginId: true,
      role: true,
      displayName: true,
      avatarUrl: true,
      isActive: true,
      parentProfile: { select: { id: true, parentCode: true } },
      teacherProfile: {
        select: {
          id: true,
          employeeCode: true,
          homeroomSection: { select: { id: true, name: true, classId: true } },
        },
      },
      studentProfile: {
        select: {
          id: true,
          admissionId: true,
          sectionId: true,
        },
      },
    },
  });

  if (!user) {
    throw ApiError.unauthorized('User account no longer exists', 'USER_NOT_FOUND');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Your account has been deactivated. Contact administration.', 'ACCOUNT_DISABLED');
  }

  req.user = user;
  next();
});

module.exports = authenticate;
