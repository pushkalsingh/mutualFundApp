const authService = require('../services/authService');
const HttpError = require('../utils/httpError');

const COOKIE_NAME = process.env.AUTH_COOKIE_NAME || 'mfa_session';

async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[COOKIE_NAME];
    const user = await authService.getUserFromToken(token);
    if (!user) {
      throw new HttpError(401, 'Sign in required.');
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = requireAuth;
module.exports.COOKIE_NAME = COOKIE_NAME;
