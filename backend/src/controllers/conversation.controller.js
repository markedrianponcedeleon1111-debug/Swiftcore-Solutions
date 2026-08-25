const conversationModel = require('../models/conversation.model');
const messageModel = require('../models/message.model');
const userModel = require('../models/user.model');
const {
  addUserToConversationRoom,
  removeUserFromConversationRoom,
  notifyConversationsChanged,
  emitToConversation,
} = require('../realtime/socket');

async function listConversations(req, res, next) {
  try {
    const conversations = await conversationModel.listForUser(req.user.id);
    return res.json({ conversations });
  } catch (err) {
    next(err);
  }
}

// Starts (or returns the existing) 1-on-1 conversation with another user.
async function startDirectConversation(req, res, next) {
  try {
    const { userId } = req.body;

    if (!userId) return res.status(400).json({ error: 'userId is required.' });
    if (userId === req.user.id) {
      return res.status(400).json({ error: 'You cannot start a conversation with yourself.' });
    }

    const targetUser = await userModel.findById(userId);
    if (!targetUser) return res.status(404).json({ error: 'User not found.' });

    const conversationId = await conversationModel.findOrCreateDirect(req.user.id, userId);
    return res.status(201).json({ conversationId });
  } catch (err) {
    next(err);
  }
}

async function getMessages(req, res, next) {
  try {
    const { conversationId } = req.params;
    const { before, limit } = req.query;

    const allowed = await conversationModel.isParticipant(conversationId, req.user.id);
    if (!allowed) return res.status(403).json({ error: 'Not a participant of this conversation.' });

    const messages = await messageModel.listByConversation(conversationId, {
      before: before || undefined,
      limit: limit ? Math.min(Number(limit), 100) : 30,
    });
    return res.json({ messages });
  } catch (err) {
    next(err);
  }
}

// REST fallback for marking read (the socket event does the same thing
// for the common case of actively viewing a conversation).
async function markRead(req, res, next) {
  try {
    const { conversationId } = req.params;
    const allowed = await conversationModel.isParticipant(conversationId, req.user.id);
    if (!allowed) return res.status(403).json({ error: 'Not a participant of this conversation.' });

    await messageModel.markAllRead(conversationId, req.user.id);
    return res.json({ message: 'Marked as read.' });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  listConversations,
  startDirectConversation,
  getMessages,
  markRead,
  createGroup,
  listParticipants,
  addParticipants,
  removeParticipant,
  renameGroup,
  setParticipantRole,
};

// Small shared guard: only a group_admin of THIS conversation may manage
// it. Returns the requester's role so callers can also reject non-group
// conversations (e.g. trying to "rename" a 1-on-1 chat).
async function requireGroupAdmin(req, res) {
  const { conversationId } = req.params;
  const conversation = await conversationModel.getById(conversationId);

  if (!conversation || conversation.type !== 'group') {
    res.status(404).json({ error: 'Group conversation not found.' });
    return null;
  }

  const role = await conversationModel.getParticipantRole(conversationId, req.user.id);
  if (role !== 'group_admin') {
    res.status(403).json({ error: 'Only a group admin can do that.' });
    return null;
  }

  return conversation;
}

async function createGroup(req, res, next) {
  try {
    const { name, memberUserIds } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Group name is required.' });
    }
    if (name.trim().length > 100) {
      return res.status(400).json({ error: 'Group name must be 100 characters or fewer.' });
    }
    if (!Array.isArray(memberUserIds) || memberUserIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one other member for the group.' });
    }

    // Confirm every invited id is a real, active user before creating anything.
    const uniqueIds = [...new Set(memberUserIds)].filter((id) => id !== req.user.id);
    const users = await Promise.all(uniqueIds.map((id) => userModel.findById(id)));
    const missing = uniqueIds.filter((id, i) => !users[i]);
    if (missing.length > 0) {
      return res.status(400).json({ error: 'One or more selected users could not be found.' });
    }

    const conversationId = await conversationModel.createGroup({
      name: name.trim(),
      createdBy: req.user.id,
      memberUserIds: uniqueIds,
    });

    // Bring every initial member's open tabs into the room immediately,
    // and tell them their conversation list changed.
    for (const userId of [req.user.id, ...uniqueIds]) {
      await addUserToConversationRoom(userId, conversationId);
      notifyConversationsChanged(userId);
    }

    return res.status(201).json({ conversationId });
  } catch (err) {
    next(err);
  }
}

async function listParticipants(req, res, next) {
  try {
    const { conversationId } = req.params;
    const allowed = await conversationModel.isParticipant(conversationId, req.user.id);
    if (!allowed) return res.status(403).json({ error: 'Not a participant of this conversation.' });

    const participants = await conversationModel.listParticipantsWithUser(conversationId);
    return res.json({ participants });
  } catch (err) {
    next(err);
  }
}

async function addParticipants(req, res, next) {
  try {
    const conversation = await requireGroupAdmin(req, res);
    if (!conversation) return;

    const { userIds } = req.body;
    if (!Array.isArray(userIds) || userIds.length === 0) {
      return res.status(400).json({ error: 'Select at least one user to add.' });
    }

    const uniqueIds = [...new Set(userIds)];
    for (const userId of uniqueIds) {
      const targetUser = await userModel.findById(userId);
      if (!targetUser) continue; // silently skip unknown ids rather than failing the whole batch

      await conversationModel.addParticipant(conversation.id, userId);
      await addUserToConversationRoom(userId, conversation.id);
      notifyConversationsChanged(userId);
    }

    emitToConversation(conversation.id, 'group:membersAdded', { conversationId: conversation.id });
    return res.json({ message: 'Members added.' });
  } catch (err) {
    next(err);
  }
}

async function removeParticipant(req, res, next) {
  try {
    const { conversationId, userId } = req.params;
    const conversation = await conversationModel.getById(conversationId);
    if (!conversation || conversation.type !== 'group') {
      return res.status(404).json({ error: 'Group conversation not found.' });
    }

    const isSelf = userId === req.user.id;
    if (!isSelf) {
      // Removing someone else requires admin rights — but leaving the
      // group yourself never does.
      const requesterRole = await conversationModel.getParticipantRole(conversationId, req.user.id);
      if (requesterRole !== 'group_admin') {
        return res.status(403).json({ error: 'Only a group admin can remove other members.' });
      }
    }

    const targetRole = await conversationModel.getParticipantRole(conversationId, userId);
    if (!targetRole) return res.status(404).json({ error: 'That user is not in this group.' });

    // Never allow a group to end up with zero admins.
    if (targetRole === 'group_admin') {
      const adminCount = await conversationModel.countGroupAdmins(conversationId);
      if (adminCount <= 1) {
        return res.status(400).json({
          error: 'This is the only admin left. Promote someone else to admin before removing them.',
        });
      }
    }

    await conversationModel.removeParticipant(conversationId, userId);
    await removeUserFromConversationRoom(userId, conversationId);
    notifyConversationsChanged(userId);
    emitToConversation(conversationId, 'group:memberRemoved', { conversationId, userId });

    return res.json({ message: isSelf ? 'You left the group.' : 'Member removed.' });
  } catch (err) {
    next(err);
  }
}

async function renameGroup(req, res, next) {
  try {
    const conversation = await requireGroupAdmin(req, res);
    if (!conversation) return;

    const { name } = req.body;
    if (!name || !name.trim()) {
      return res.status(400).json({ error: 'Group name is required.' });
    }
    if (name.trim().length > 100) {
      return res.status(400).json({ error: 'Group name must be 100 characters or fewer.' });
    }

    await conversationModel.renameGroup(conversation.id, name.trim());
    emitToConversation(conversation.id, 'group:renamed', { conversationId: conversation.id, name: name.trim() });

    return res.json({ message: 'Group renamed.' });
  } catch (err) {
    next(err);
  }
}

async function setParticipantRole(req, res, next) {
  try {
    const conversation = await requireGroupAdmin(req, res);
    if (!conversation) return;

    const { userId } = req.params;
    const { role } = req.body;
    if (!['member', 'group_admin'].includes(role)) {
      return res.status(400).json({ error: "Role must be 'member' or 'group_admin'." });
    }

    const targetRole = await conversationModel.getParticipantRole(conversation.id, userId);
    if (!targetRole) return res.status(404).json({ error: 'That user is not in this group.' });

    // Guard against demoting the last remaining admin.
    if (targetRole === 'group_admin' && role === 'member') {
      const adminCount = await conversationModel.countGroupAdmins(conversation.id);
      if (adminCount <= 1) {
        return res.status(400).json({ error: 'A group must have at least one admin.' });
      }
    }

    await conversationModel.setParticipantRole(conversation.id, userId, role);
    emitToConversation(conversation.id, 'group:roleChanged', { conversationId: conversation.id, userId, role });

    return res.json({ message: 'Role updated.' });
  } catch (err) {
    next(err);
  }
}
