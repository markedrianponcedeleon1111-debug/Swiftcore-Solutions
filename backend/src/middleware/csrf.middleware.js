const crypto = require('crypto');
const env = require('../config/env');

const CSRF_COOKIE_NAME = 'swiftcore_csrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

// Makes sure every visitor has a CSRF cookie to work with. This cookie is
// deliberately NOT httpOnly â€” the frontend needs to read its value in
// JavaScript so it can echo it back as a header on every mutating request.
// That's safe: it's not a secret, it's a token an attacker's cross-site
// page can neither read (browsers block cross-origin cookie reads) nor
// guess, which is exactly what makes the check below work.
function ensureCsrfCookie(req, res, next) {
  if (!req.cookies?.[CSRF_COOKIE_NAME]) {
    const token = crypto.randomBytes(24).toString('hex');
    res.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      secure: env.nodeEnv === 'production',
      sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
      path: '/',
    });
    req.cookies[CSRF_COOKIE_NAME] = token;
  }
  next();
}

// Double-submit cookie check: a request is only trusted if the header
// matches the cookie. A malicious site can trick a browser into sending
// our cookies automatically, but it cannot read the cookie's value to
// also set a matching header â€” so a forged request fails this check
// even though the session cookie itself rides along.
function verifyCsrfToken(req, res, next) {
  if (SAFE_METHODS.has(req.method)) return next();

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token. Please refresh and try again.' });
  }
  next();
}

module.exports = { ensureCsrfCookie, verifyCsrfToken, CSRF_COOKIE_NAME };

