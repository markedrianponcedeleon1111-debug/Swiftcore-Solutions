const crypto = require('crypto');
const env = require('../config/env');

const CSRF_COOKIE_NAME = 'swiftcore_csrf';
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
const CSRF_TTL_MS = 10 * 60 * 1000;

// A signed header token does not depend on third-party cookies. This matters
// when the frontend is on Vercel and the API is on Railway: Safari can block
// those cookies before JavaScript can use them. A malicious origin cannot
// read /csrf because CORS only permits this frontend, and cannot send the
// required custom header without a permitted preflight.
function createCsrfToken() {
  const issuedAt = Date.now().toString(36);
  const nonce = crypto.randomBytes(18).toString('base64url');
  const payload = `${issuedAt}.${nonce}`;
  const signature = crypto
    .createHmac('sha256', env.sessionSecret)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function isValidSignedToken(token) {
  if (typeof token !== 'string') return false;
  const [issuedAt, nonce, signature] = token.split('.');
  if (!issuedAt || !nonce || !signature) return false;
  const timestamp = parseInt(issuedAt, 36);
  if (!Number.isFinite(timestamp) || timestamp > Date.now() || Date.now() - timestamp > CSRF_TTL_MS) return false;

  const payload = `${issuedAt}.${nonce}`;
  const expected = crypto.createHmac('sha256', env.sessionSecret).update(payload).digest('base64url');
  const received = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  return received.length === expectedBuffer.length && crypto.timingSafeEqual(received, expectedBuffer);
}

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

  if (isValidSignedToken(headerToken)) return next();

  // Keep the original double-submit check for older clients that have a
  // first-party/session cookie, but never require it for the signed flow.
  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    return res.status(403).json({ error: 'Invalid or missing CSRF token. Please refresh and try again.' });
  }
  next();
}

module.exports = { ensureCsrfCookie, verifyCsrfToken, CSRF_COOKIE_NAME, createCsrfToken };

