const pool = require('../config/db');
const deviceModel = require('../models/device.model');
const { logActivity } = require('../utils/activityLogger');

// req.user is already attached by requireAuth — this just returns it.
// Kept as its own endpoint (distinct from /api/auth/me) since this is
// the "account" resource, while /auth/me is about session state.
async function getProfile(req, res) {
  return res.json({ user: req.user });
}

async function listDevices(req, res, next) {
  try {
    const devices = await deviceModel.listActiveForUser(req.user.id);
    return res.json({ devices });
  } catch (err) {
    next(err);
  }
}

async function revokeDevice(req, res, next) {
  try {
    const revoked = await deviceModel.revokeDeviceById(req.params.deviceId, req.user.id);
    if (!revoked) {
      return res.status(404).json({ error: 'Device not found.' });
    }
    await logActivity({ userId: req.user.id, action: 'device_revoked', ipAddress: req.ip });
    return res.json({ message: 'Device signed out.' });
  } catch (err) {
    next(err);
  }
}

// Lets the frontend find people to start a conversation with.
// Excludes the requester and requires at least 2 characters, so this
// can't be used to enumerate the whole user table.
async function searchUsers(req, res, next) {
  try {
    const q = (req.query.q || '').trim();
    if (q.length < 2) return res.json({ users: [] });

    const { rows } = await pool.query(
      `SELECT id, full_name, email, avatar_url, is_online
       FROM users
       WHERE id != $1 AND status = 'active'
         AND (full_name ILIKE $2 OR email ILIKE $2)
       ORDER BY full_name
       LIMIT 10`,
      [req.user.id, `%${q}%`]
    );
    return res.json({ users: rows });
  } catch (err) {
    next(err);
  }
}

module.exports = { getProfile, listDevices, revokeDevice, searchUsers };
