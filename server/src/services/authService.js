const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const HttpError = require('../utils/httpError');
const { sendMail } = require('../utils/mailer');
const logger = require('../utils/logger');

const googleClient = process.env.GOOGLE_CLIENT_ID ? new OAuth2Client(process.env.GOOGLE_CLIENT_ID) : null;

const SALT_ROUNDS = 12;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;
const VERIFICATION_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24h
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1h
const CLIENT_URL = process.env.CLIENT_URL || 'http://localhost:4200';

// Random token for the emailed link; only its SHA-256 hash is persisted.
function generateToken() {
  const token = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  return { token, hash };
}

function hashToken(token) {
  return crypto.createHash('sha256').update(String(token ?? '')).digest('hex');
}

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET is not set. See server/.env.example.');
  }
  return secret;
}

function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function verifyToken(token) {
  return jwt.verify(token, getJwtSecret());
}

function toPublicUser(user) {
  return { id: user._id, email: user.email, emailVerified: !!user.emailVerified };
}

async function sendVerificationEmail(user) {
  const { token, hash } = generateToken();
  await User.updateOne(
    { _id: user._id },
    { $set: { emailVerificationTokenHash: hash, emailVerificationExpires: new Date(Date.now() + VERIFICATION_TOKEN_TTL_MS) } },
  );
  const link = `${CLIENT_URL}/verify-email?token=${token}`;
  try {
    await sendMail({
      to: user.email,
      subject: 'Verify your email — Mutual Fund vs Nifty 50 Analyzer',
      text: `Verify your email by opening this link (expires in 24 hours): ${link}`,
      html: `<p>Verify your email by clicking the link below (expires in 24 hours):</p><p><a href="${link}">${link}</a></p>`,
    });
  } catch (err) {
    // Registration/login should still succeed even if the mail transport
    // is unavailable — the user can request a resend later.
    logger.warn(`sendVerificationEmail: failed to send to ${user.email}: ${err.message}`);
  }
}

async function register({ email, password }) {
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  if (!EMAIL_RE.test(normalizedEmail)) {
    throw new HttpError(400, 'Enter a valid email address.');
  }
  if (typeof password !== 'string' || password.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }

  const existing = await User.findOne({ email: normalizedEmail }).lean();
  if (existing) {
    throw new HttpError(409, 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  const user = await User.create({ email: normalizedEmail, passwordHash });
  await sendVerificationEmail(user);
  return { user: toPublicUser(user), token: signToken(user._id) };
}

async function resendVerificationEmail(userId) {
  const user = await User.findById(userId);
  if (!user) {
    throw new HttpError(404, 'User not found.');
  }
  if (user.emailVerified) {
    return { alreadyVerified: true };
  }
  await sendVerificationEmail(user);
  return { alreadyVerified: false };
}

async function verifyEmail(token) {
  if (!token) {
    throw new HttpError(400, 'Missing verification token.');
  }
  const hash = hashToken(token);
  const user = await User.findOne({ emailVerificationTokenHash: hash, emailVerificationExpires: { $gt: new Date() } });
  if (!user) {
    throw new HttpError(400, 'That verification link is invalid or has expired.');
  }
  user.emailVerified = true;
  user.emailVerificationTokenHash = null;
  user.emailVerificationExpires = null;
  await user.save();
  return { user: toPublicUser(user) };
}

// Always resolves the same way whether or not the email has an account —
// same user-enumeration prevention as login()'s generic error.
async function requestPasswordReset(email) {
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  if (user) {
    const { token, hash } = generateToken();
    user.passwordResetTokenHash = hash;
    user.passwordResetExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();
    const link = `${CLIENT_URL}/reset-password?token=${token}`;
    try {
      await sendMail({
        to: user.email,
        subject: 'Reset your password — Mutual Fund vs Nifty 50 Analyzer',
        text: `Reset your password by opening this link (expires in 1 hour): ${link}\n\nIf you didn't request this, you can ignore this email.`,
        html: `<p>Reset your password by clicking the link below (expires in 1 hour):</p><p><a href="${link}">${link}</a></p><p>If you didn't request this, you can ignore this email.</p>`,
      });
    } catch (err) {
      logger.warn(`requestPasswordReset: failed to send to ${user.email}: ${err.message}`);
    }
  }
  return { status: 'ok' };
}

async function resetPassword(token, newPassword) {
  if (!token) {
    throw new HttpError(400, 'Missing reset token.');
  }
  if (typeof newPassword !== 'string' || newPassword.length < MIN_PASSWORD_LENGTH) {
    throw new HttpError(400, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
  }
  const hash = hashToken(token);
  const user = await User.findOne({ passwordResetTokenHash: hash, passwordResetExpires: { $gt: new Date() } });
  if (!user) {
    throw new HttpError(400, 'That reset link is invalid or has expired.');
  }
  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.passwordResetTokenHash = null;
  user.passwordResetExpires = null;
  await user.save();
  return { user: toPublicUser(user), token: signToken(user._id) };
}

async function login({ email, password }) {
  const normalizedEmail = String(email ?? '').trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  // Same generic error whether the email doesn't exist or the password is
  // wrong — avoids leaking which emails have accounts (user enumeration).
  const genericError = () => new HttpError(401, 'Invalid email or password.');
  if (!user) {
    throw genericError();
  }
  if (!user.passwordHash) {
    // This account was created via Google Sign-In and has no password set.
    // Naming that here is standard practice (Slack/Notion/etc. do the
    // same) — the marginal user-enumeration cost is worth avoiding the
    // support burden of a silent, confusing generic failure.
    throw new HttpError(401, 'This account signs in with Google — use "Sign in with Google" instead.');
  }
  const passwordMatches = await bcrypt.compare(password ?? '', user.passwordHash);
  if (!passwordMatches) {
    throw genericError();
  }
  return { user: toPublicUser(user), token: signToken(user._id) };
}

// "Sign in with Google": the frontend uses Google Identity Services to get
// a signed ID token directly from Google (no server-side OAuth redirect
// dance, no client secret needed for this flow) and posts it here. We
// verify the token's signature + audience with Google's own library
// rather than trusting anything the client claims about itself.
async function loginWithGoogle(idToken) {
  if (!googleClient) {
    throw new HttpError(503, 'Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID).');
  }
  if (!idToken) {
    throw new HttpError(400, 'Missing Google ID token.');
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({ idToken, audience: process.env.GOOGLE_CLIENT_ID });
    payload = ticket.getPayload();
  } catch (err) {
    throw new HttpError(401, 'Google Sign-In verification failed.');
  }
  if (!payload?.email) {
    throw new HttpError(401, 'Google did not return an email address.');
  }

  const normalizedEmail = payload.email.trim().toLowerCase();
  const googleId = payload.sub;

  let user = await User.findOne({ googleId });
  if (!user) {
    // Not linked yet — check for an existing password-based account with
    // the same email and link this Google identity to it (so signing up
    // with a password and later using "Sign in with Google" on the same
    // address resolves to one account, not two), otherwise create fresh.
    user = await User.findOne({ email: normalizedEmail });
    if (user) {
      user.googleId = googleId;
      if (payload.email_verified) user.emailVerified = true;
      await user.save();
    } else {
      user = await User.create({
        email: normalizedEmail,
        googleId,
        emailVerified: !!payload.email_verified,
      });
    }
  }

  return { user: toPublicUser(user), token: signToken(user._id) };
}

async function getUserFromToken(token) {
  if (!token) return null;
  try {
    const payload = verifyToken(token);
    const user = await User.findById(payload.sub).lean();
    return user ? toPublicUser(user) : null;
  } catch {
    return null;
  }
}

module.exports = {
  register,
  login,
  loginWithGoogle,
  getUserFromToken,
  toPublicUser,
  resendVerificationEmail,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
};
