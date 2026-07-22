const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Bcrypt hash only — the plaintext password is never stored or logged.
    // Optional: a Google-only account (signed up via "Sign in with
    // Google") has no password at all until/unless the user later sets
    // one — see authService.js's loginWithGoogle account-linking logic.
    passwordHash: { type: String, default: null },
    // Set when this account was created (or linked) via Google Sign-In.
    // No `default` — a sparse unique index only excludes documents where
    // the field is truly *absent*, not ones explicitly set to null, so a
    // `default: null` here would make every password-only account collide
    // on the same indexed null value (breaks the 2nd+ registration).
    googleId: { type: String, unique: true, sparse: true },
    emailVerified: { type: Boolean, default: false },
    // Only a SHA-256 hash of the verification/reset token is stored (same
    // reasoning as password hashing) — a DB leak alone doesn't hand out a
    // usable token, since the plaintext token is what the emailed link
    // contains.
    emailVerificationTokenHash: { type: String, default: null },
    emailVerificationExpires: { type: Date, default: null },
    passwordResetTokenHash: { type: String, default: null },
    passwordResetExpires: { type: Date, default: null },
  },
  { timestamps: true, collection: 'users' }
);

module.exports = mongoose.model('User', userSchema);
