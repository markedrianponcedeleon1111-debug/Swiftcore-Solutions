const pool = require('../config/db');

// Finds an existing 1-on-1 conversation between two users, or creates one.
// Direct conversations are always exactly 2 participants, so we can look
// them up by matching on both participant rows existing for the same conversation id.
async function findOrCreateDirect(userAId, userBId) {
  const { rows: existing } = await pool.query(
    `SELECT c.id FROM conversations c
     JOIN conversation_participants p1 ON p1.conversation_id = c.id AND p1.user_id = $1
     JOIN conversation_participants p2 ON p2.conversation_id = c.id AND p2.user_id = $2
     WHERE c.type = 'direct' AND c.deleted_at IS NULL
     LIMIT 1`,
    [userAId, userBId]
  );
  if (existing[0]) return existing[0].id;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `INSERT INTO conversations (type, created_by) VALUES ('direct', $1) RETURNING id`,
      [userAId]
    );
    const conversationId = rows[0].id;
    await client.query(
      `INSERT INTO conversation_participants (conversation_id, user_id) VALUES ($1, $2), ($1, $3)`,
      [conversationId, userAId, userBId]
    );
    await client.query('COMMIT');
    return conversationId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

// Full conversation list for the sidebar: last message preview, unread
// count, and (for direct chats) the other participant's info — all in
// one query so the UI has everything it needs without N+1 requests.
async function listForUser(userId) {
  const { rows } = await pool.query(
    `SELECT
       c.id, c.type, c.name, c.avatar_url, c.updated_at,
       lm.content AS last_message_content,
       lm.created_at AS last_message_at,
       lm.sender_id AS last_message_sender_id,
       lm.sender_name AS last_message_sender_name,
       lm.message_type AS last_message_type,
       COALESCE(unread.count, 0) AS unread_count,
       other.id AS other_user_id,
       other.full_name AS other_user_name,
       other.avatar_url AS other_user_avatar,
       other.is_online AS other_user_online,
       other.last_seen_at AS other_user_last_seen,
       COALESCE(member_count.count, 0) AS participant_count
     FROM conversations c
     JOIN conversation_participants cp
       ON cp.conversation_id = c.id AND cp.user_id = $1 AND cp.removed_at IS NULL
     LEFT JOIN LATERAL (
       SELECT m.content, m.created_at, m.sender_id, m.message_type, u.full_name AS sender_name
       FROM messages m
       JOIN users u ON u.id = m.sender_id
       WHERE m.conversation_id = c.id AND m.deleted_at IS NULL
       ORDER BY m.created_at DESC LIMIT 1
     ) lm ON true
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS count FROM messages m
       WHERE m.conversation_id = c.id AND m.sender_id != $1 AND m.deleted_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM message_reads mr WHERE mr.message_id = m.id AND mr.user_id = $1)
     ) unread ON true
     LEFT JOIN LATERAL (
       -- Only meaningful for direct conversations; groups display c.name/c.avatar_url instead.
       SELECT u.id, u.full_name, u.avatar_url, u.is_online, u.last_seen_at
       FROM conversation_participants cp2
       JOIN users u ON u.id = cp2.user_id
       WHERE cp2.conversation_id = c.id AND cp2.user_id != $1 AND c.type = 'direct'
       LIMIT 1
     ) other ON true
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS count FROM conversation_participants cp3
       WHERE cp3.conversation_id = c.id AND cp3.removed_at IS NULL
     ) member_count ON true
     WHERE c.deleted_at IS NULL
     ORDER BY COALESCE(lm.created_at, c.created_at) DESC`,
    [userId]
  );
  return rows;
}

// Creates a group conversation. The creator is automatically the first
// group_admin; everyone else invited at creation time joins as a member.
async function createGroup({ name, createdBy, memberUserIds }) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const { rows } = await client.query(
      `INSERT INTO conversations (type, name, created_by) VALUES ('group', $1, $2) RETURNING id`,
      [name, createdBy]
    );
    const conversationId = rows[0].id;

    await client.query(
      `INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, 'group_admin')`,
      [conversationId, createdBy]
    );

    for (const userId of memberUserIds) {
      if (userId === createdBy) continue; // already added as admin above
      await client.query(
        `INSERT INTO conversation_participants (conversation_id, user_id, role) VALUES ($1, $2, 'member')`,
        [conversationId, userId]
      );
    }

    await client.query('COMMIT');
    return conversationId;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function renameGroup(conversationId, name) {
  await pool.query(`UPDATE conversations SET name = $1, updated_at = now() WHERE id = $2`, [
    name,
    conversationId,
  ]);
}

// Adds a member — if they were previously removed from this group, this
// re-adds them fresh (new joined_at, back to plain 'member' role) rather
// than leaving a stale removed row behind.
async function addParticipant(conversationId, userId) {
  await pool.query(
    `INSERT INTO conversation_participants (conversation_id, user_id, role, joined_at, removed_at)
     VALUES ($1, $2, 'member', now(), NULL)
     ON CONFLICT (conversation_id, user_id)
     DO UPDATE SET removed_at = NULL, role = 'member', joined_at = now()`,
    [conversationId, userId]
  );
}

async function removeParticipant(conversationId, userId) {
  await pool.query(
    `UPDATE conversation_participants SET removed_at = now()
     WHERE conversation_id = $1 AND user_id = $2 AND removed_at IS NULL`,
    [conversationId, userId]
  );
}

async function getParticipantRole(conversationId, userId) {
  const { rows } = await pool.query(
    `SELECT role FROM conversation_participants
     WHERE conversation_id = $1 AND user_id = $2 AND removed_at IS NULL`,
    [conversationId, userId]
  );
  return rows[0]?.role || null;
}

async function setParticipantRole(conversationId, userId, role) {
  await pool.query(
    `UPDATE conversation_participants SET role = $1
     WHERE conversation_id = $2 AND user_id = $3 AND removed_at IS NULL`,
    [role, conversationId, userId]
  );
}

async function countGroupAdmins(conversationId) {
  const { rows } = await pool.query(
    `SELECT COUNT(*)::int AS count FROM conversation_participants
     WHERE conversation_id = $1 AND role = 'group_admin' AND removed_at IS NULL`,
    [conversationId]
  );
  return rows[0].count;
}

// Full member list for the group info panel: name, avatar, role, online status.
async function listParticipantsWithUser(conversationId) {
  const { rows } = await pool.query(
    `SELECT u.id AS user_id, u.full_name, u.avatar_url, u.is_online, u.last_seen_at,
            cp.role, cp.joined_at
     FROM conversation_participants cp
     JOIN users u ON u.id = cp.user_id
     WHERE cp.conversation_id = $1 AND cp.removed_at IS NULL
     ORDER BY (cp.role = 'group_admin') DESC, u.full_name`,
    [conversationId]
  );
  return rows;
}

async function getById(conversationId) {
  const { rows } = await pool.query('SELECT * FROM conversations WHERE id = $1', [conversationId]);
  return rows[0] || null;
}

async function isParticipant(conversationId, userId) {
  const { rows } = await pool.query(
    `SELECT 1 FROM conversation_participants
     WHERE conversation_id = $1 AND user_id = $2 AND removed_at IS NULL`,
    [conversationId, userId]
  );
  return rows.length > 0;
}

async function getParticipants(conversationId) {
  const { rows } = await pool.query(
    `SELECT user_id, role FROM conversation_participants
     WHERE conversation_id = $1 AND removed_at IS NULL`,
    [conversationId]
  );
  return rows;
}

// All conversation ids a user belongs to — used to decide which socket
// rooms to join on connect.
async function listConversationIdsForUser(userId) {
  const { rows } = await pool.query(
    `SELECT conversation_id FROM conversation_participants
     WHERE user_id = $1 AND removed_at IS NULL`,
    [userId]
  );
  return rows.map((r) => r.conversation_id);
}

async function touchConversation(conversationId) {
  await pool.query('UPDATE conversations SET updated_at = now() WHERE id = $1', [conversationId]);
}

// --- Admin: browsing and moderating every conversation on the system ---

async function listAllForAdmin({ page = 1, limit = 20 } = {}) {
  const offset = (page - 1) * limit;

  const { rows } = await pool.query(
    `SELECT c.id, c.type, c.name, c.created_at, c.updated_at,
            COALESCE(pc.count, 0) AS participant_count,
            COALESCE(mc.count, 0) AS message_count
     FROM conversations c
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS count FROM conversation_participants cp
       WHERE cp.conversation_id = c.id AND cp.removed_at IS NULL
     ) pc ON true
     LEFT JOIN LATERAL (
       SELECT COUNT(*)::int AS count FROM messages m
       WHERE m.conversation_id = c.id AND m.deleted_at IS NULL
     ) mc ON true
     WHERE c.deleted_at IS NULL
     ORDER BY c.updated_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  const { rows: countRows } = await pool.query(
    `SELECT COUNT(*)::int AS count FROM conversations WHERE deleted_at IS NULL`
  );

  return { conversations: rows, total: countRows[0].count };
}

async function softDeleteConversation(conversationId) {
  await pool.query(`UPDATE conversations SET deleted_at = now() WHERE id = $1`, [conversationId]);
}

module.exports = {
  findOrCreateDirect,
  createGroup,
  renameGroup,
  addParticipant,
  removeParticipant,
  getParticipantRole,
  setParticipantRole,
  countGroupAdmins,
  listParticipantsWithUser,
  listForUser,
  listAllForAdmin,
  softDeleteConversation,
  getById,
  isParticipant,
  getParticipants,
  listConversationIdsForUser,
  touchConversation,
};
