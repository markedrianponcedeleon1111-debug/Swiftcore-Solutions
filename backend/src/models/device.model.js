const pool = require('../config/db');

// Each row = one "remembered" browser/device for a user, identified only
// by a hashed refresh token — never the raw token, and never the password.

async function createDevice({ userId, tokenHash, deviceLabel, userAgent, ipAddress, expiresInDays }) {
  const { rows } = await pool.query(
    `INSERT INTO user_devices (user_id, refresh_token_hash, device_label, user_agent, ip_address, expires_at)
     VALUES ($1, $2, $3, $4, $5, now() + ($6 || ' days')::interval)
     RETURNING id`,
    [userId, tokenHash, deviceLabel, userAgent, ipAddress, expiresInDays]
  );
  return rows[0].id;
}

// Looks up a device by its current refresh token hash — must not be
// revoked and must not be expired.
async function findActiveByTokenHash(tokenHash) {
  const { rows } = await pool.query(
    `SELECT * FROM user_devices
     WHERE refresh_token_hash = $1 AND revoked_at IS NULL AND expires_at > now()`,
    [tokenHash]
  );
  return rows[0] || null;
}

// Rotates the refresh token on an existing device row rather than issuing
// a brand-new one each time — so "this device" stays the same remembered
// device across many silent refreshes instead of piling up new rows.
async function rotateDeviceToken(deviceId, newTokenHash, expiresInDays) {
  await pool.query(
    `UPDATE user_devices
     SET refresh_token_hash = $1, expires_at = now() + ($2 || ' days')::interval
     WHERE id = $3`,
    [newTokenHash, expiresInDays, deviceId]
  );
}

async function revokeDeviceByTokenHash(tokenHash) {
  await pool.query(
    `UPDATE user_devices SET revoked_at = now() WHERE refresh_token_hash = $1 AND revoked_at IS NULL`,
    [tokenHash]
  );
}

// Used when a password is reset — logs every remembered device out as a
// security precaution, since the old password may have been compromised.
async function revokeAllForUser(userId) {
  await pool.query(
    `UPDATE user_devices SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}

async function revokeDeviceById(deviceId, userId) {
  const { rowCount } = await pool.query(
    `UPDATE user_devices
     SET revoked_at = now()
     WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL`,
    [deviceId, userId]
  );
  return rowCount > 0;
}

// For a future "manage your devices" settings page.
async function listActiveForUser(userId) {
  const { rows } = await pool.query(
    `SELECT id, device_label, user_agent, ip_address, created_at, expires_at
     FROM user_devices
     WHERE user_id = $1 AND revoked_at IS NULL AND expires_at > now()
     ORDER BY created_at DESC`,
    [userId]
  );
  return rows;
}

module.exports = {
  createDevice,
  findActiveByTokenHash,
  rotateDeviceToken,
  revokeDeviceByTokenHash,
  revokeDeviceById,
  revokeAllForUser,
  listActiveForUser,
};
