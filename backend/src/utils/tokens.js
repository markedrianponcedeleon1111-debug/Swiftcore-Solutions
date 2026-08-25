const crypto = require('crypto');

// Generates a random token and its SHA-256 hash. The raw token goes to
// the client (in a cookie or link); only the hash is ever stored in the
// database — so a database leak alone can't be used to impersonate anyone.
function generateRawAndHashedToken() {
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  return { rawToken, tokenHash };
}

function hashToken(rawToken) {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

module.exports = { generateRawAndHashedToken, hashToken };
