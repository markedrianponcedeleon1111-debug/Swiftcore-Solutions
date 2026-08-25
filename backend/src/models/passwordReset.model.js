const pool = require('../config/db');
const { generateRawAndHashedToken, hashToken } = require('../utils/tokens');

const RESET_TOKEN_TTL_MINUTES = 30;

async function createResetToken(userId) {
  const { rawToken, tokenHash } = generateRawAndHashedToken();
  await pool.query(
    `INSERT INTO password_resets (user_id, token_hash, expires_at)
     VALUES ($1, $2, now() + interval '${RESET_TOKEN_TTL_MINUTES} minutes')`,
    [userId, tokenHash]
  );
  return rawToken;
}

async function findValidResetByRawToken(rawToken) {
  const tokenHash = hashToken(rawToken);
  const { rows } = await pool.query(
    `SELECT * FROM password_resets
     WHERE token_hash = $1 AND used_at IS NULL AND expires_at > now()`,
    [tokenHash]
  );
  return rows[0] || null;
}

async function markResetTokenUsed(id) {
  await pool.query(`UPDATE password_resets SET used_at = now() WHERE id = $1`, [id]);
}

module.exports = {
  createResetToken,
  findValidResetByRawToken,
  markResetTokenUsed,
  RESET_TOKEN_TTL_MINUTES,
};
