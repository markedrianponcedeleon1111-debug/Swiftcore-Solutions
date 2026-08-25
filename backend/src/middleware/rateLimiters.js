const rateLimit = require('express-rate-limit');

// Limits registration attempts per IP to slow down bot/spam signups.
// Login gets its own (stricter) limiter in Phase 4.
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many accounts created from this IP. Please try again later.' },
});

// A broad, generous ceiling covering every /api route — a last line of
// defense against scripted abuse/DoS on endpoints that don't have their
// own dedicated limiter (auth routes below have tighter, purpose-built ones).
const generalApiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests. Please slow down and try again shortly.' },
});

// IP-based limiter — a coarse first layer. The finer-grained, per-account
// lockout (5 failures / 15 min) is enforced separately in the login
// controller via login_attempts, since a single IP can host many users
// (offices, NAT, mobile carriers).
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many login attempts from this device. Please try again later.' },
});

const forgotPasswordLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many password reset requests. Please try again later.' },
});

module.exports = { registerLimiter, loginLimiter, forgotPasswordLimiter, generalApiLimiter };
