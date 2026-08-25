const pool = require('../config/db');

const LOCKOUT_WINDOW_MINUTES = 15;
const LOCKOUT_MAX_FAILURES = 5;

async function recordAttempt({ identifier, ipAddress, successful }) {
  await pool.query(
    `INSERT INTO login_attempts (identifier, ip_address, successful) VALUES ($1, $2, $3)`,
    [identifier.toLowerCase(), ipAddress, successful]
  );
}

// Counts failed attempts for this identifier within the lockout window.
// Locking by identifier (not just IP) stops someone from hammering one
// specific account from many different IPs.
async function countRecentFailures(identifier) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS count
     FROM login_attempts
     WHERE identifier = $1
       AND successful = FALSE
       AND created_at > now() - interval '${LOCKOUT_WINDOW_MINUTES} minutes'`,
    [identifier.toLowerCase()]
  );
  return rows[0].count;
}

async function isLockedOut(identifier) {
  const failures = await countRecentFailures(identifier);
  return failures >= LOCKOUT_MAX_FAILURES;
}

module.exports = {
  recordAttempt,
  countRecentFailures,
  isLockedOut,
  LOCKOUT_WINDOW_MINUTES,
  LOCKOUT_MAX_FAILURES,
};
