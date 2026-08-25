const pool = require('../config/db');

/**
 * Records an entry in activity_logs. Never throws — logging failures
 * should never break the actual request the user is waiting on.
 */
async function logActivity({ userId = null, action, metadata = {}, ipAddress = null }) {
  try {
    await pool.query(
      `INSERT INTO activity_logs (user_id, action, metadata, ip_address)
       VALUES ($1, $2, $3, $4)`,
      [userId, action, JSON.stringify(metadata), ipAddress]
    );
  } catch (err) {
    console.error('Failed to write activity log:', err.message);
  }
}

module.exports = { logActivity };
