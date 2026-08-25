const jwt = require('jsonwebtoken');
const env = require('../config/env');

// Access tokens are short-lived and identify the user for a login session.
// (Phase 5 adds a separate, longer-lived "remember this device" refresh
// token — this token alone does NOT implement persistent login.)
function signSessionToken(user) {
  return jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, {
    expiresIn: env.sessionTokenTtl,
  });
}

function verifySessionToken(token) {
  return jwt.verify(token, env.jwtSecret); // throws if invalid/expired
}

module.exports = { signSessionToken, verifySessionToken };
