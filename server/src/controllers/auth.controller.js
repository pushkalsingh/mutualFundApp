const authService = require('../services/authService');
const { COOKIE_NAME } = require('../middleware/requireAuth');

const COOKIE_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days, matches default JWT_EXPIRES_IN

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    maxAge: COOKIE_MAX_AGE_MS,
    path: '/',
  };
}

async function register(req, res, next) {
  try {
    const { user, token } = await authService.register(req.body ?? {});
    res.cookie(COOKIE_NAME, token, cookieOptions());
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

async function login(req, res, next) {
  try {
    const { user, token } = await authService.login(req.body ?? {});
    res.cookie(COOKIE_NAME, token, cookieOptions());
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

function logout(req, res) {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(), maxAge: undefined });
  res.json({ status: 'ok' });
}

async function me(req, res, next) {
  try {
    const user = await authService.getUserFromToken(req.cookies?.[COOKIE_NAME]);
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

async function google(req, res, next) {
  try {
    const { idToken } = req.body ?? {};
    const { user, token } = await authService.loginWithGoogle(idToken);
    res.cookie(COOKIE_NAME, token, cookieOptions());
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

function googleClientId(req, res) {
  res.json({ clientId: process.env.GOOGLE_CLIENT_ID || null });
}

async function resendVerification(req, res, next) {
  try {
    const result = await authService.resendVerificationEmail(req.user.id);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function verifyEmail(req, res, next) {
  try {
    const { token } = req.body ?? {};
    const result = await authService.verifyEmail(token);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body ?? {};
    const result = await authService.requestPasswordReset(email);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, newPassword } = req.body ?? {};
    const { user, token: sessionToken } = await authService.resetPassword(token, newPassword);
    res.cookie(COOKIE_NAME, sessionToken, cookieOptions());
    res.json({ user });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  register,
  login,
  logout,
  me,
  google,
  googleClientId,
  resendVerification,
  verifyEmail,
  forgotPassword,
  resetPassword,
};
