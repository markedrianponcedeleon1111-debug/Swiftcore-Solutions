const pool = require('../config/db');
const userModel = require('../models/user.model');
const conversationModel = require('../models/conversation.model');
const fileModel = require('../models/file.model');
const activityLogModel = require('../models/activityLog.model');
const settingsModel = require('../models/settings.model');
const { logActivity } = require('../utils/activityLogger');
const { supabase, storageBucket } = require('../config/supabase');

async function getStats(req, res, next) {
  try {
    const [users, conversations, messages, files, devices] = await Promise.all([
      pool.query(
        `SELECT COUNT(*)::int AS total,
                COUNT(*) FILTER (WHERE status = 'active')::int AS active,
                COUNT(*) FILTER (WHERE role = 'admin')::int AS admins
         FROM users`
      ),
      pool.query(
        `SELECT COUNT(*) FILTER (WHERE type = 'direct')::int AS direct,
                COUNT(*) FILTER (WHERE type = 'group')::int AS "group"
         FROM conversations WHERE deleted_at IS NULL`
      ),
      pool.query(`SELECT COUNT(*)::int AS total FROM messages WHERE deleted_at IS NULL`),
      pool.query(`SELECT COUNT(*)::int AS total, COALESCE(SUM(file_size), 0)::bigint AS total_bytes FROM files`),
      pool.query(`SELECT COUNT(*)::int AS total FROM user_devices WHERE revoked_at IS NULL AND expires_at > now()`),
    ]);

    return res.json({
      users: users.rows[0],
      conversations: conversations.rows[0],
      messages: messages.rows[0],
      files: files.rows[0],
      activeDevices: devices.rows[0].total,
    });
  } catch (err) {
    next(err);
  }
}

// --- Users ---

async function listUsers(req, res, next) {
  try {
    const { search, role, status, page, limit } = req.query;
    const data = await userModel.listAll({
      search,
      role,
      status,
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 20, 100),
    });
    return res.json(data);
  } catch (err) {
    next(err);
  }
}

async function updateUser(req, res, next) {
  try {
    const { userId } = req.params;
    const { role, status } = req.body;

    if (role && !['user', 'admin'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'user' or 'admin'." });
    }
    if (status && !['active', 'suspended', 'deleted'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status.' });
    }

    // Never let the system end up with zero active admins — that would
    // lock everyone out of the admin panel with no way back in.
    const isDemotingOrDeactivating = role === 'user' || (status && status !== 'active');
    if (isDemotingOrDeactivating) {
      const target = await userModel.findById(userId);
      if (target?.role === 'admin') {
        const adminCount = await userModel.countActiveAdmins();
        if (adminCount <= 1) {
          return res.status(400).json({
            error: 'This is the only active admin. Promote another admin before changing this.',
          });
        }
      }
    }

    const updated = await userModel.updateRoleStatus(userId, { role, status });
    if (!updated) return res.status(404).json({ error: 'User not found.' });

    await logActivity({
      userId: req.user.id,
      action: 'admin_user_updated',
      metadata: { targetUserId: userId, role, status },
      ipAddress: req.ip,
    });

    return res.json({ user: updated });
  } catch (err) {
    next(err);
  }
}

// --- Conversations ---

async function listConversations(req, res, next) {
  try {
    const { page, limit } = req.query;
    const data = await conversationModel.listAllForAdmin({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 20, 100),
    });
    return res.json(data);
  } catch (err) {
    next(err);
  }
}

async function deleteConversation(req, res, next) {
  try {
    const { conversationId } = req.params;
    await conversationModel.softDeleteConversation(conversationId);
    await logActivity({
      userId: req.user.id,
      action: 'admin_conversation_deleted',
      metadata: { conversationId },
      ipAddress: req.ip,
    });
    return res.json({ message: 'Conversation deleted.' });
  } catch (err) {
    next(err);
  }
}

// --- Files ---

async function listFiles(req, res, next) {
  try {
    const { page, limit } = req.query;
    const data = await fileModel.listAllForAdmin({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 20, 100),
    });
    return res.json(data);
  } catch (err) {
    next(err);
  }
}

async function deleteFile(req, res, next) {
  try {
    const { fileId } = req.params;
    const deleted = await fileModel.deleteFile(fileId);
    if (!deleted) return res.status(404).json({ error: 'File not found.' });

    if (deleted.storage_url) {
      const { error } = await supabase.storage.from(storageBucket).remove([deleted.storage_url]);
      if (error) console.error('Unable to remove Supabase storage object:', error.message);
    }

    await logActivity({
      userId: req.user.id,
      action: 'admin_file_deleted',
      metadata: { fileId },
      ipAddress: req.ip,
    });

    return res.json({ message: 'File deleted.' });
  } catch (err) {
    next(err);
  }
}

// --- Activity log ---

async function listActivityLogs(req, res, next) {
  try {
    const { page, limit, action, userId } = req.query;
    const data = await activityLogModel.listAll({
      page: Number(page) || 1,
      limit: Math.min(Number(limit) || 50, 200),
      action,
      userId,
    });
    return res.json(data);
  } catch (err) {
    next(err);
  }
}

// --- System settings ---

async function getSettings(req, res, next) {
  try {
    const settings = await settingsModel.getAllSettings();
    return res.json({ settings });
  } catch (err) {
    next(err);
  }
}

const ALLOWED_SETTING_KEYS = ['registration_enabled', 'maintenance_mode'];

async function updateSettings(req, res, next) {
  try {
    const updates = req.body || {};
    for (const key of Object.keys(updates)) {
      if (!ALLOWED_SETTING_KEYS.includes(key)) continue;
      await settingsModel.setSetting(key, updates[key]);
    }

    await logActivity({
      userId: req.user.id,
      action: 'admin_settings_updated',
      metadata: updates,
      ipAddress: req.ip,
    });

    const settings = await settingsModel.getAllSettings();
    return res.json({ settings });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getStats,
  listUsers,
  updateUser,
  listConversations,
  deleteConversation,
  listFiles,
  deleteFile,
  listActivityLogs,
  getSettings,
  updateSettings,
};
