const pool = require('../config/db');

async function listAll({ page = 1, limit = 50, action, userId } = {}) {
  const offset = (page - 1) * limit;
  const whereParams = [];
  const conditions = [];

  if (action) {
    whereParams.push(action);
    conditions.push(`al.action = $${whereParams.length}`);
  }
  if (userId) {
    whereParams.push(userId);
    conditions.push(`al.user_id = $${whereParams.length}`);
  }

  const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await pool.query(
    `SELECT al.id, al.action, al.metadata, al.ip_address, al.created_at,
            u.full_name AS user_name, u.email AS user_email
     FROM activity_logs al
     LEFT JOIN users u ON u.id = al.user_id
     ${whereClause}
     ORDER BY al.created_at DESC
     LIMIT $${whereParams.length + 1} OFFSET $${whereParams.length + 2}`,
    [...whereParams, limit, offset]
  );

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int AS count FROM activity_logs al ${whereClause}`,
    whereParams
  );

  return { logs: rows, total: countRows[0].count };
}

module.exports = { listAll };
