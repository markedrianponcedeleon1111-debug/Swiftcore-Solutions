const pool = require('../config/db');

async function createMessage({ conversationId, senderId, content, messageType = 'text' }) {
  const { rows } = await pool.query(
    `INSERT INTO messages (conversation_id, sender_id, content, message_type)
     VALUES ($1, $2, $3, $4)
     RETURNING id, conversation_id, sender_id, content, message_type, created_at, edited_at`,
    [conversationId, senderId, content, messageType]
  );
  return rows[0];
}

// Cursor-paginated: pass `before` (a message id) to load older messages,
// so scrolling up through long chat history doesn't require loading
// everything at once.
async function listByConversation(conversationId, { before, limit = 30 } = {}) {
  const params = [conversationId];
  let beforeClause = '';

  if (before) {
    params.push(before);
    beforeClause = `AND m.created_at < (SELECT created_at FROM messages WHERE id = $${params.length})`;
  }

  params.push(limit);

  const { rows } = await pool.query(
    `SELECT
       m.id, m.conversation_id, m.sender_id, m.content, m.message_type,
       m.created_at, m.edited_at,
       u.full_name AS sender_name, u.avatar_url AS sender_avatar,
       CASE WHEN f.id IS NOT NULL THEN
         json_build_object(
           'id', f.id, 'name', f.file_name, 'type', f.file_type,
           'category', f.file_category, 'size', f.file_size
         )
       ELSE NULL END AS file
     FROM messages m
     JOIN users u ON u.id = m.sender_id
     LEFT JOIN files f ON f.message_id = m.id
     WHERE m.conversation_id = $1 AND m.deleted_at IS NULL ${beforeClause}
     ORDER BY m.created_at DESC
     LIMIT $${params.length}`,
    params
  );

  return rows.reverse(); // oldest-first for rendering top-to-bottom
}

// Marks every unread message in a conversation as read by this user.
// ON CONFLICT DO NOTHING makes this safe to call repeatedly.
async function markAllRead(conversationId, userId) {
  await pool.query(
    `INSERT INTO message_reads (message_id, user_id)
     SELECT m.id, $2 FROM messages m
     WHERE m.conversation_id = $1 AND m.sender_id != $2 AND m.deleted_at IS NULL
     ON CONFLICT (message_id, user_id) DO NOTHING`,
    [conversationId, userId]
  );
}

module.exports = { createMessage, listByConversation, markAllRead };
