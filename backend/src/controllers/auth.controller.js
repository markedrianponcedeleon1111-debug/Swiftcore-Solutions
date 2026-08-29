const bcrypt = require('bcryptjs');
const userModel = require('../models/user.model');
const loginAttemptModel = require('../models/loginAttempt.model');
const passwordResetModel = require('../models/passwordReset.model');
const deviceModel = require('../models/device.model');
const settingsModel = require('../models/settings.model');
const { logActivity } = require('../utils/activityLogger');
const { signSessionToken } = require('../utils/jwt');
const { generateRawAndHashedToken, hashToken } = require('../utils/tokens');
const {
  setSessionCookie,
  clearSessionCookie,
  setRefreshCookie,
  clearRefreshCookie,
} = require('../utils/cookies');
const { sendPasswordResetEmail } = require('../utils/mailer');
const env = require('../config/env');

const SALT_ROUNDS = 12;

async function register(req, res, next) {
  try {
    const registrationEnabled = await settingsModel.getSetting('registration_enabled');
    if (registrationEnabled === false) {
      return res.status(403).json({ error: 'Registration is currently closed. Please check back later.' });
    }

    const { fullName, email, phoneNumber, password } = req.body;

    // --- Duplicate checks (email and phone must each be unique) ---
    const [existingByEmail, existingByPhone] = await Promise.all([
      userModel.findByEmail(email),
      userModel.findByPhone(phoneNumber),
    ]);

    const fieldErrors = {};
    if (existingByEmail) fieldErrors.email = 'An account with this email already exists.';
    if (existingByPhone) fieldErrors.phoneNumber = 'An account with this phone number already exists.';

    if (Object.keys(fieldErrors).length > 0) {
      return res.status(409).json({ error: 'Account already exists', fields: fieldErrors });
    }

    // --- Hash password (never store plaintext) ---
    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

    // The very first account on a fresh install becomes admin
    // automatically — otherwise there'd be no way to reach the admin
    // panel at all without going into the database directly.
    const isFirstUser = (await userModel.countAll()) === 0;
    const user = await userModel.createUser({
      fullName,
      email,
      phoneNumber,
      passwordHash,
      role: isFirstUser ? 'admin' : 'user',
    });

    await logActivity({
      userId: user.id,
      action: 'user_registered',
      metadata: { email: user.email },
      ipAddress: req.ip,
    });

    // Phase 4 (login) will issue the actual session/token. For now,
    // registration just confirms the account was created.
    return res.status(201).json({
      message: 'Account created successfully.',
      user,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = { register, login, refresh, logout, me, forgotPassword, resetPassword };

async function login(req, res, next) {
  try {
    const { identifier, password, rememberDevice } = req.body;

    // --- Per-account lockout check (independent of the IP-based limiter) ---
    if (await loginAttemptModel.isLockedOut(identifier)) {
      return res.status(429).json({
        error: `Too many failed login attempts. Please try again in ${loginAttemptModel.LOCKOUT_WINDOW_MINUTES} minutes.`,
      });
    }

    const user = await userModel.findByEmailOrPhone(identifier);

    // Always compare against a hash even when no user is found, so response
    // timing doesn't reveal whether the identifier exists (timing attack defense).
    const passwordHash = user ? user.password_hash : '$2a$12$invalidsaltinvalidsaltinvalidsaltuu';
    const passwordMatches = await bcrypt.compare(password, passwordHash);

    if (!user || !passwordMatches || user.status !== 'active') {
      await loginAttemptModel.recordAttempt({ identifier, ipAddress: req.ip, successful: false });
      await logActivity({
        userId: user?.id || null,
        action: 'login_failed',
        metadata: { identifier },
        ipAddress: req.ip,
      });

      const message =
        user && user.status !== 'active'
          ? 'This account is not active. Please contact support.'
          : 'Invalid email/phone or password.';
      return res.status(401).json({ error: message });
    }

    // Maintenance mode blocks everyone except admins, who need to be
    // able to get in to turn it back off.
    if (user.role !== 'admin') {
      const maintenanceMode = await settingsModel.getSetting('maintenance_mode');
      if (maintenanceMode === true) {
        return res.status(503).json({ error: 'Swiftcore Solutions is temporarily down for maintenance. Please try again later.' });
      }
    }

    // --- Success ---
    await loginAttemptModel.recordAttempt({ identifier, ipAddress: req.ip, successful: true });
    await userModel.updateLastLogin(user.id);

    const token = signSessionToken(user);
    setSessionCookie(res, token, { persistent: !!rememberDevice });

    // "Remember this device": issue a long-lived refresh token, hashed
    // before storage, tied to this device via user_devices.
    if (rememberDevice) {
      const { rawToken, tokenHash } = generateRawAndHashedToken();
      await deviceModel.createDevice({
        userId: user.id,
        tokenHash,
        deviceLabel: (req.headers['user-agent'] || 'Unknown device').slice(0, 120),
        userAgent: req.headers['user-agent'] || null,
        ipAddress: req.ip,
        expiresInDays: env.refreshTokenTtlDays,
      });
      setRefreshCookie(res, rawToken);
    }

    await logActivity({
      userId: user.id,
      action: 'login_success',
      metadata: { rememberDevice: !!rememberDevice },
      ipAddress: req.ip,
    });

    // Return the same short-lived token for cross-site clients (notably
    // Safari when Vercel and Railway use different registrable domains).
    // The frontend keeps it in sessionStorage only; it is never persisted
    // across browser restarts. The httpOnly cookie remains for same-site and
    // third-party-cookie-compatible browsers.
    return res.json({
      message: 'Logged in successfully.',
      user: userModel.toPublicUser(user),
      accessToken: token,
    });
  } catch (err) {
    next(err);
  }
}

// Called silently by the frontend when the access token is missing/expired
// but a "remember this device" refresh cookie is present. Issues a fresh
// access token without asking for a password again, and rotates the
// refresh token so each one is only ever used once.
async function refresh(req, res, next) {
  try {
    const rawToken = req.cookies?.[env.refreshCookieName];
    if (!rawToken) {
      return res.status(401).json({ error: 'No remembered device found. Please log in.' });
    }

    const tokenHash = hashToken(rawToken);
    const device = await deviceModel.findActiveByTokenHash(tokenHash);
    if (!device) {
      clearRefreshCookie(res);
      return res.status(401).json({ error: 'This device is no longer remembered. Please log in.' });
    }

    const user = await userModel.findById(device.user_id);
    if (!user || user.status !== 'active') {
      clearRefreshCookie(res);
      return res.status(401).json({ error: 'Account unavailable. Please log in.' });
    }

    // Rotate: replace this device's refresh token so the old one can
    // never be reused, even if it were somehow intercepted in transit.
    const { rawToken: newRawToken, tokenHash: newTokenHash } = generateRawAndHashedToken();
    await deviceModel.rotateDeviceToken(device.id, newTokenHash, env.refreshTokenTtlDays);
    setRefreshCookie(res, newRawToken);

    const newAccessToken = signSessionToken(user);
    setSessionCookie(res, newAccessToken, { persistent: true });

    return res.json({
      message: 'Session refreshed.',
      user: userModel.toPublicUser(user),
      accessToken: newAccessToken,
    });
  } catch (err) {
    next(err);
  }
}

async function logout(req, res, next) {
  try {
    const rawToken = req.cookies?.[env.refreshCookieName];
    if (rawToken) {
      await deviceModel.revokeDeviceByTokenHash(hashToken(rawToken));
    }

    clearSessionCookie(res);
    clearRefreshCookie(res);

    if (req.user) {
      await logActivity({ userId: req.user.id, action: 'logout', ipAddress: req.ip });
    }
    return res.json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

// Returns the currently logged-in user — the frontend calls this on load
// to check "is anyone signed in?" without exposing the token itself.
async function me(req, res) {
  return res.json({ user: req.user });
}

async function forgotPassword(req, res, next) {
  try {
    const { email } = req.body;
    const user = await userModel.findByEmail(email);

    // Always return the same success message whether or not the account
    // exists — otherwise this endpoint becomes a way to check which
    // emails are registered.
    if (user) {
      const rawToken = await passwordResetModel.createResetToken(user.id);
      const resetLink = `${req.headers.origin || ''}/reset-password?token=${rawToken}`;
      await sendPasswordResetEmail(user.email, resetLink);
      await logActivity({ userId: user.id, action: 'password_reset_requested', ipAddress: req.ip });
    }

    return res.json({
      message: 'If an account with that email exists, a password reset link has been sent.',
    });
  } catch (err) {
    next(err);
  }
}

async function resetPassword(req, res, next) {
  try {
    const { token, password } = req.body;

    const resetRecord = await passwordResetModel.findValidResetByRawToken(token);
    if (!resetRecord) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired.' });
    }

    const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
    await userModel.updatePassword(resetRecord.user_id, passwordHash);
    await passwordResetModel.markResetTokenUsed(resetRecord.id);

    // If the password needed resetting, treat every remembered device as
    // untrusted until the user logs back in with the new password.
    await deviceModel.revokeAllForUser(resetRecord.user_id);

    await logActivity({
      userId: resetRecord.user_id,
      action: 'password_reset_completed',
      ipAddress: req.ip,
    });

    return res.json({ message: 'Password updated. You can now log in with your new password.' });
  } catch (err) {
    next(err);
  }
}
