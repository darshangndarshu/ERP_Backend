const authService = require('./auth.service');
const config = require('../../config/env');
const ApiResponse = require('../../utils/ApiResponse');
const asyncHandler = require('../../utils/asyncHandler');
const { parseDurationToMs } = require('../../utils/jwt');
const { REFRESH_TOKEN_COOKIE_NAME } = require('../../constants/roles');

const getCookieOptions = () => ({
  httpOnly: true,
  secure: config.isProduction,
  sameSite: config.isProduction ? 'none' : 'lax',
  maxAge: parseDurationToMs(config.JWT_REFRESH_EXPIRES_IN),
  path: `${config.API_PREFIX}/auth`,
});

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body, req);
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, result.refreshToken, getCookieOptions());

  return ApiResponse.ok(
    res,
    {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    'Login successful'
  );
});

const register = asyncHandler(async (req, res) => {
  const user = await authService.registerUser(req.body, req);
  return ApiResponse.created(res, user, 'User account provisioned successfully');
});

const refresh = asyncHandler(async (req, res) => {
  const incomingToken =
    req.cookies?.[REFRESH_TOKEN_COOKIE_NAME] || req.body?.refreshToken;
  const result = await authService.refreshTokens(incomingToken, req);
  res.cookie(REFRESH_TOKEN_COOKIE_NAME, result.refreshToken, getCookieOptions());

  return ApiResponse.ok(
    res,
    {
      user: result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
    },
    'Tokens refreshed successfully'
  );
});

const logout = asyncHandler(async (req, res) => {
  const incomingToken =
    req.cookies?.[REFRESH_TOKEN_COOKIE_NAME] || req.body?.refreshToken;
  await authService.logout(incomingToken, req);
  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: config.isProduction ? 'none' : 'lax',
    path: `${config.API_PREFIX}/auth`,
  });

  return ApiResponse.ok(res, null, 'Logged out successfully');
});

const me = asyncHandler(async (req, res) => {
  const user = await authService.getCurrentUser(req.user.id);
  return ApiResponse.ok(res, user, 'Current user profile fetched');
});

const changePassword = asyncHandler(async (req, res) => {
  await authService.changePassword(req.user.id, req.body, req);
  res.clearCookie(REFRESH_TOKEN_COOKIE_NAME, {
    path: `${config.API_PREFIX}/auth`,
  });
  return ApiResponse.ok(res, null, 'Password updated successfully. Please log in again.');
});

module.exports = {
  login,
  register,
  refresh,
  logout,
  me,
  changePassword,
};
