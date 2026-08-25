const pool = require('../config/db');

// All raw SQL for the `users` table lives here, so controllers never
// write queries directly — makes it easy to audit and to swap later.

async function findByEmail(email) {
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
  return rows[0] || null;
}

async function findByPhone(phoneNumber) {
  const { rows } = await pool.query('SELECT * FROM users WHERE phone_number = $1', [phoneNumber]);
  return rows[0] || null;
}

async function findById(id) {
  const { rows } = await pool.query('SELECT * FROM users WHERE id = $1', [id]);
  return rows[0] || null;
}

// Login accepts either an email or a phone number as the identifier.
async function findByEmailOrPhone(identifier) {
  const { rows } = await pool.query(
    'SELECT * FROM users WHERE email = $1 OR phone_number = $1',
    [identifier.toLowerCase()]
  );
  return rows[0] || null;
}

async function updatePassword(userId, passwordHash) {
  await pool.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [
    passwordHash,
    userId,
  ]);
}

async function updateLastLogin(userId) {
  await pool.query('UPDATE users SET last_login_at = now() WHERE id = $1', [userId]);
}

async function createUser({ fullName, email, phoneNumber, passwordHash, role = 'user' }) {
  const { rows } = await pool.query(
    `INSERT INTO users (full_name, email, phone_number, password_hash, role)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING id, full_name, email, phone_number, role, status, created_at`,
    [fullName, email.toLowerCase(), phoneNumber, passwordHash, role]
  );
  return rows[0];
}

async function countAll() {
  const { rows } = await pool.query('SELECT COUNT(*)::int AS count FROM users');
  return rows[0].count;
}

// Strips sensitive fields before a user object ever leaves the backend.
function toPublicUser(user) {
  if (!user) return null;
  const { password_hash, ...publicUser } = user;
  return publicUser;
}

// --- Admin: browsing and moderating the full user list ---

async function listAll({ search = '', role, status, page = 1, limit = 20 } = {}) {
  const whereParams = [];
  const conditions = [];

  if (search) {
    whereParams.push(`%${search}%`);
    conditions.push(
      `(full_name ILIKE $${whereParams.length} OR email ILIKE $${whereParams.length} OR phone_number ILIKE $${whereParams.length})`
    );
  }
  if (role) {
    whereParams.push(role);
    conditions.push(`role = $${whereParams.length}`);
  }
  if (status) {
    whereParams.push(status);
    conditions.push(`status = $${whereParams.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const { rows } = await pool.query(
    `SELECT id, full_name, email, phone_number, role, status, created_at, last_login_at, is_online
     FROM users ${whereClause}
     ORDER BY created_at DESC
     LIMIT $${whereParams.length + 1} OFFSET $${whereParams.length + 2}`,
    [...whereParams, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int AS count FROM users ${whereClause}`,
    whereParams
  );

  return { users: rows, total: countRows[0].count };
}

async function updateRoleStatus(userId, { role, status }) {
  const sets = [];
  const params = [];

  if (role) {
    params.push(role);
    sets.push(`role = $${params.length}`);
  }
  if (status) {
    params.push(status);
    sets.push(`status = $${params.length}`);
  }
  if (sets.length === 0) return null;

  params.push(userId);
  const { rows } = await pool.query(
    `UPDATE users SET ${sets.join(', ')}, updated_at = now()
     WHERE id = $${params.length}
     RETURNING id, full_name, email, phone_number, role, status`,
    params
  );
  return rows[0] || null;
}

async function countActiveAdmins() {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS count FROM users WHERE role = 'admin' AND status = 'active'`
  );
  return rows[0].count;
}

module.exports = {
  findByEmail,
  findByPhone,
  findByEmailOrPhone,
  findById,
  createUser,
  updatePassword,
  updateLastLogin,
  toPublicUser,
  listAll,
  updateRoleStatus,
  countActiveAdmins,
  countAll,
};
