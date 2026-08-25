const pool = require('../config/db');

async function getSetting(key) {
  const { rows } = await pool.query('SELECT value FROM system_settings WHERE key = $1', [key]);
  return rows[0] ? rows[0].value : null;
}

async function getAllSettings() {
  const { rows } = await pool.query('SELECT key, value, updated_at FROM system_settings ORDER BY key');
  return rows;
}

async function setSetting(key, value) {
  await pool.query(
    `INSERT INTO system_settings (key, value, updated_at) VALUES ($1, $2, now())
     ON CONFLICT (key) DO UPDATE SET value = $2, updated_at = now()`,
    [key, JSON.stringify(value)]
  );
}

module.exports = { getSetting, getAllSettings, setSetting };
