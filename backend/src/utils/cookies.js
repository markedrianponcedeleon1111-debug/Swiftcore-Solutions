const env = require('../config/env');

// Centralizes cookie flags so login/logout/refresh always agree on them.
// httpOnly: JavaScript can never read this cookie (blocks XSS token theft).
// secure: only sent over HTTPS in production.
// sameSite 'lax': sent on normal navigation, blocked on cross-site POSTs (CSRF defense).
function baseCookieOptions() {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: env.nodeEnv === 'production' ? 'none' : 'lax',
    path: '/',
  };
}

// The access-token cookie. When `persistent` is false (device not
// remembered), it's set WITHOUT maxAge â€” a true browser-session cookie
// that disappears when the browser closes, same as a typical site
// without "remember me" checked. When true, it gets a normal maxAge;
// staying logged in beyond that is then carried by the refresh cookie.
function setSessionCookie(res, token, { persistent = false } = {}) {
  const options = baseCookieOptions();
  if (persistent) options.maxAge = 24 * 60 * 60 * 1000; // 1 day, matches SESSION_TOKEN_TTL
  res.cookie(env.sessionCookieName, token, options);
}

function clearSessionCookie(res) {
  res.clearCookie(env.sessionCookieName, { ...baseCookieOptions(), maxAge: 0 });
}

// The refresh-token cookie â€” only ever set when the user checks
// "Remember this device". Long-lived, and scoped to the auth endpoints
// only, so it's never sent on ordinary API requests that don't need it.
function setRefreshCookie(res, token) {
  res.cookie(env.refreshCookieName, token, {
    ...baseCookieOptions(),
    path: '/api/auth',
    maxAge: env.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
  });
}

function clearRefreshCookie(res) {
  res.clearCookie(env.refreshCookieName, { ...baseCookieOptions(), path: '/api/auth', maxAge: 0 });
}

module.exports = {
  setSessionCookie,
  clearSessionCookie,
  setRefreshCookie,
  clearRefreshCookie,
};

