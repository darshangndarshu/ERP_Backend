const { prisma } = require('../../config/database');
const config = require('../../config/env');
const ApiError = require('../../utils/ApiError');
const { hashPassword, comparePassword } = require('../../utils/password');
const {
  signAccessToken,
  signRefreshToken,
  verifyRefreshToken,
  hashToken,
  parseDurationToMs,
} = require('../../utils/jwt');
const { logAudit } = require('../audit/audit.service');

const sanitizeUser = (user) => ({
  id: user.id,
  email: user.email,
  loginId: user.loginId,
  role: user.role,
  displayName: user.displayName,
  name: user.displayName,
  avatarUrl: user.avatarUrl,
  avatar: user.avatarUrl,
  isActive: user.isActive,
  lastLoginAt: user.lastLoginAt,
  parentProfile: user.parentProfile || null,
  teacherProfile: user.teacherProfile || null,
  studentProfile: user.studentProfile || null,
});

const userSelect = {
  id: true,
  email: true,
  loginId: true,
  passwordHash: true,
  role: true,
  displayName: true,
  avatarUrl: true,
  isActive: true,
  lastLoginAt: true,
  parentProfile: {
    select: { id: true, parentCode: true, phone: true },
  },
  teacherProfile: {
    select: {
      id: true,
      employeeCode: true,
      subjectSpecialty: true,
      homeroomSection: {
        select: {
          id: true,
          name: true,
          class: { select: { id: true, name: true, displayName: true } },
        },
      },
    },
  },
  studentProfile: {
    select: {
      id: true,
      admissionId: true,
      rollNumber: true,
      section: {
        select: {
          id: true,
          name: true,
          class: { select: { id: true, name: true, displayName: true } },
        },
      },
    },
  },
};

const issueTokenPair = async (user, meta = {}) => {
  const accessToken = signAccessToken({
    sub: user.id,
    role: user.role,
    email: user.email,
  });

  const refreshToken = signRefreshToken({
    sub: user.id,
    role: user.role,
  });

  const expiresAt = new Date(Date.now() + parseDurationToMs(config.JWT_REFRESH_EXPIRES_IN));

  await prisma.refreshToken.create({
    data: {
      tokenHash: hashToken(refreshToken),
      userId: user.id,
      expiresAt,
      createdByIp: meta.ip || null,
      userAgent: meta.userAgent || null,
    },
  });

  return { accessToken, refreshToken, expiresAt };
};

const login = async (payload, req) => {
  const identifier = (payload.identifier || payload.email || '').trim();

  const user = await prisma.user.findFirst({
    where: {
      OR: [
        { email: { equals: identifier, mode: 'insensitive' } },
        { loginId: { equals: identifier, mode: 'insensitive' } },
      ],
    },
    select: userSelect,
  });

  if (!user) {
    throw ApiError.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  if (!user.isActive) {
    throw ApiError.forbidden('Account is deactivated. Please contact the administrator.', 'ACCOUNT_DISABLED');
  }

  const passwordValid = await comparePassword(payload.password, user.passwordHash);
  if (!passwordValid) {
    throw ApiError.unauthorized('Invalid credentials', 'INVALID_CREDENTIALS');
  }

  const tokens = await issueTokenPair(user, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  const updatedUser = await prisma.user.update({
    where: { id: user.id },
    data: { lastLoginAt: new Date() },
    select: userSelect,
  });

  await logAudit({
    req,
    actor: { id: user.id, email: user.email },
    action: 'LOGIN',
    entity: 'User',
    entityId: user.id,
  });

  return {
    user: sanitizeUser(updatedUser),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
};

const registerUser = async (payload, req) => {
  const passwordHash = await hashPassword(payload.password);

  const created = await prisma.user.create({
    data: {
      email: payload.email.toLowerCase(),
      loginId: payload.loginId || null,
      passwordHash,
      displayName: payload.displayName,
      role: payload.role,
      avatarUrl: payload.avatarUrl || null,
    },
    select: userSelect,
  });

  await logAudit({
    req,
    action: 'CREATE',
    entity: 'User',
    entityId: created.id,
    afterState: { email: created.email, role: created.role, displayName: created.displayName },
  });

  return sanitizeUser(created);
};

const refreshTokens = async (rawRefreshToken, req) => {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized('Refresh token is missing', 'REFRESH_TOKEN_MISSING');
  }

  let decoded;
  try {
    decoded = verifyRefreshToken(rawRefreshToken);
  } catch {
    throw ApiError.unauthorized('Invalid or expired refresh token', 'REFRESH_TOKEN_INVALID');
  }

  const tokenHash = hashToken(rawRefreshToken);
  const storedToken = await prisma.refreshToken.findUnique({
    where: { tokenHash },
  });

  if (!storedToken || storedToken.revokedAt || storedToken.expiresAt < new Date()) {
    throw ApiError.unauthorized('Refresh token has been revoked or expired', 'REFRESH_TOKEN_REVOKED');
  }

  const user = await prisma.user.findUnique({
    where: { id: decoded.sub },
    select: userSelect,
  });

  if (!user || !user.isActive) {
    throw ApiError.unauthorized('User account is unavailable', 'USER_UNAVAILABLE');
  }

  // Token rotation: revoke old token and issue a fresh pair
  await prisma.refreshToken.update({
    where: { id: storedToken.id },
    data: { revokedAt: new Date() },
  });

  const tokens = await issueTokenPair(user, {
    ip: req.ip,
    userAgent: req.get('user-agent'),
  });

  return {
    user: sanitizeUser(user),
    accessToken: tokens.accessToken,
    refreshToken: tokens.refreshToken,
  };
};

const logout = async (rawRefreshToken, req) => {
  if (rawRefreshToken) {
    await prisma.refreshToken.updateMany({
      where: {
        tokenHash: hashToken(rawRefreshToken),
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  }

  if (req.user) {
    await logAudit({
      req,
      action: 'LOGOUT',
      entity: 'User',
      entityId: req.user.id,
    });
  }
};

const getCurrentUser = async (userId) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: userSelect,
  });

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const unreadNotices = await prisma.notice.count({
    where: {
      publishedAt: {
        gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
      },
    },
  });

  return {
    ...sanitizeUser(user),
    unreadNotices,
    unreadMessages: 0,
  };
};

const changePassword = async (userId, payload, req) => {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, passwordHash: true },
  });

  if (!user) {
    throw ApiError.notFound('User not found');
  }

  const isMatch = await comparePassword(payload.currentPassword, user.passwordHash);
  if (!isMatch) {
    throw ApiError.badRequest('Current password is incorrect', null, 'INVALID_CURRENT_PASSWORD');
  }

  const newHash = await hashPassword(payload.newPassword);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    }),
    // Revoke all existing refresh tokens on password change
    prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    }),
  ]);

  await logAudit({
    req,
    action: 'PASSWORD_CHANGE',
    entity: 'User',
    entityId: userId,
  });
};

module.exports = {
  login,
  registerUser,
  refreshTokens,
  logout,
  getCurrentUser,
  changePassword,
};
