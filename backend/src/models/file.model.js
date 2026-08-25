const pool = require('../config/db');

async function createFile({ messageId, uploaderId, fileName, fileType, fileCategory, fileSize, storageUrl }) {
  const { rows } = await pool.query(
    `INSERT INTO files (message_id, uploader_id, file_name, file_type, file_category, file_size, storage_url)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [messageId, uploaderId, fileName, fileType, fileCategory, fileSize, storageUrl]
  );
  return rows[0];
}

// Joins in the conversation id so the download route can run its
// participant/permission check in one query.
async function getById(fileId) {
  const { rows } = await pool.query(
    `SELECT f.*, m.conversation_id
     FROM files f
     JOIN messages m ON m.id = f.message_id
     WHERE f.id = $1`,
    [fileId]
  );
  return rows[0] || null;
}

// --- Admin: browsing and moderating every file on the system ---

async function listAllForAdmin({ page = 1, limit = 20 } = {}) {
  const offset = (page - 1) * limit;

  const { rows } = await pool.query(
    `SELECT f.id, f.file_name, f.file_type, f.file_category, f.file_size, f.created_at,
            u.full_name AS uploader_name, m.conversation_id
     FROM files f
     JOIN users u ON u.id = f.uploader_id
     JOIN messages m ON m.id = f.message_id
     ORDER BY f.created_at DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  const { rows: countRows } = await pool.query(`SELECT COUNT(*)::int AS count FROM files`);

  return { files: rows, total: countRows[0].count };
}

// Returns the deleted row (specifically storage_url) so the caller can
// also remove the underlying file from disk.
async function deleteFile(fileId) {
  const { rows } = await pool.query(`DELETE FROM files WHERE id = $1 RETURNING storage_url`, [fileId]);
  return rows[0] || null;
}

module.exports = { createFile, getById, listAllForAdmin, deleteFile };
