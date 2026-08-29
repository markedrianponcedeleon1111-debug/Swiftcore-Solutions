const { Server } = require('socket.io');
const cookie = require('cookie');

const env = require('../config/env');
const pool = require('../config/db');
const { verifySessionToken } = require('../utils/jwt');
const userModel = require('../models/user.model');
const conversationModel = require('../models/conversation.model');
const messageModel = require('../models/message.model');

let io;

function isAllowedOrigin(origin) {
  return !origin ||
    origin === env.frontendUrl ||
    origin === 'https://swiftcore-solutions.vercel.app' ||
    /^https:\/\/swiftcore-solutions-[a-z0-9-]+-swift-e752\.vercel\.app$/.test(origin);
}

function initSocket(httpServer) {
  io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => callback(isAllowedOrigin(origin) ? null : new Error('CORS origin not allowed'), isAllowedOrigin(origin)),
      credentials: true,
    },
  });

  // Socket connections don't go through Express middleware, so the
  // session cookie has to be authenticated here, the same way requireAuth
  // does for regular HTTP requests.
  io.use(async (socket, next) => {
    try {
      const rawCookies = socket.handshake.headers.cookie || '';
      const parsedCookies = cookie.parse(rawCookies);
      // auth.token mirrors the Authorization fallback used by HTTP routes.
      // This is required when Safari blocks Railway's cross-site cookies.
      const token = socket.handshake.auth?.token || parsedCookies[env.sessionCookieName];
      if (!token) return next(new Error('Unauthorized'));

      const payload = verifySessionToken(token);
      const user = await userModel.findById(payload.sub);
      if (!user || user.status !== 'active') return next(new Error('Unauthorized'));

      socket.userId = user.id;
      next();
    } catch (err) {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => handleConnection(socket));

  return io;
}

async function handleConnection(socket) {
  const userId = socket.userId;

  // A private room for this user (used for notifications that don't
  // belong to any single conversation room, like "a new chat started").
  socket.join(`user:${userId}`);

  // Join a room per conversation this user belongs to, so messages sent
  // in those conversations reach this socket.
  const conversationIds = await conversationModel.listConversationIdsForUser(userId);
  conversationIds.forEach((id) => socket.join(`conversation:${id}`));

  await setOnlineStatus(userId, true);
  await broadcastPresence(userId, true);

  // A newly created conversation needs its room joined on the fly,
  // since it didn't exist when this socket first connected.
  socket.on('conversation:join', async ({ conversationId }, ack) => {
    const allowed = await conversationModel.isParticipant(conversationId, userId);
    if (!allowed) return ack?.({ error: 'Not a participant of this conversation.' });
    socket.join(`conversation:${conversationId}`);
    ack?.({ joined: true });
  });

  socket.on('message:send', async ({ conversationId, content }, ack) => {
    try {
      if (!content || !content.trim()) {
        return ack?.({ error: 'Message cannot be empty.' });
      }
      if (content.length > 5000) {
        return ack?.({ error: 'Message is too long.' });
      }

      const allowed = await conversationModel.isParticipant(conversationId, userId);
      if (!allowed) return ack?.({ error: 'Not a participant of this conversation.' });

      const message = await messageModel.createMessage({
        conversationId,
        senderId: userId,
        content: content.trim(),
      });
      await conversationModel.touchConversation(conversationId);

      const sender = await userModel.findById(userId);
      const payload = {
        ...message,
        sender_name: sender.full_name,
        sender_avatar: sender.avatar_url,
      };

      io.to(`conversation:${conversationId}`).emit('message:new', payload);
      ack?.({ message: payload });
    } catch (err) {
      console.error('message:send error:', err.message);
      ack?.({ error: 'Failed to send message.' });
    }
  });

  socket.on('message:read', async ({ conversationId }) => {
    try {
      const allowed = await conversationModel.isParticipant(conversationId, userId);
      if (!allowed) return;
      await messageModel.markAllRead(conversationId, userId);
      io.to(`conversation:${conversationId}`).emit('message:read', { conversationId, userId });
    } catch (err) {
      console.error('message:read error:', err.message);
    }
  });

  // Ephemeral — not stored anywhere, just relayed to whoever else is
  // currently in the conversation room.
  socket.on('typing', ({ conversationId, isTyping }) => {
    socket.to(`conversation:${conversationId}`).emit('typing', { conversationId, userId, isTyping });
  });

  socket.on('disconnect', async () => {
    // A user can have multiple tabs/devices open — only mark them
    // offline once their LAST socket disconnects.
    const remainingSockets = await io.in(`user:${userId}`).fetchSockets();
    if (remainingSockets.length === 0) {
      await setOnlineStatus(userId, false);
      await broadcastPresence(userId, false);
    }
  });
}

async function setOnlineStatus(userId, isOnline) {
  await pool.query(
    `UPDATE users SET is_online = $1, last_seen_at = CASE WHEN $1 = FALSE THEN now() ELSE last_seen_at END WHERE id = $2`,
    [isOnline, userId]
  );
}

// Tells everyone sharing a conversation with this user that their
// online/offline status changed.
async function broadcastPresence(userId, isOnline) {
  const conversationIds = await conversationModel.listConversationIdsForUser(userId);
  conversationIds.forEach((id) => {
    io.to(`conversation:${id}`).emit('presence:update', { userId, isOnline });
  });
}

function getIO() {
  if (!io) throw new Error('Socket.io has not been initialized yet.');
  return io;
}

// Used by REST controllers (group create/add/remove) to immediately put
// a user's existing browser tabs into — or out of — a conversation's
// room, without waiting for them to reconnect or refresh.
async function addUserToConversationRoom(userId, conversationId) {
  await getIO().in(`user:${userId}`).socketsJoin(`conversation:${conversationId}`);
}

async function removeUserFromConversationRoom(userId, conversationId) {
  await getIO().in(`user:${userId}`).socketsLeave(`conversation:${conversationId}`);
}

// Tells a specific user's open tabs "something about your conversation
// list changed" — the frontend responds by refetching it.
function notifyConversationsChanged(userId) {
  getIO().to(`user:${userId}`).emit('conversation:updated', {});
}

function emitToConversation(conversationId, event, payload) {
  getIO().to(`conversation:${conversationId}`).emit(event, payload);
}

module.exports = {
  initSocket,
  getIO,
  addUserToConversationRoom,
  removeUserFromConversationRoom,
  notifyConversationsChanged,
  emitToConversation,
};
