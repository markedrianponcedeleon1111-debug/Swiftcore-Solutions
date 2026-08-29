const path = require('path');
const crypto = require('crypto');

const conversationModel = require('../models/conversation.model');
const messageModel = require('../models/message.model');
const fileModel = require('../models/file.model');
const { maxBytesForCategory } = require('../config/uploads');
const { supabase, storageBucket } = require('../config/supabase');
const { emitToConversation } = require('../realtime/socket');
const { logActivity } = require('../utils/activityLogger');

async function uploadFile(req, res, next) {
  try {
    const { conversationId } = req.params;

    if (!req.file) {
      return res.status(400).json({ error: 'No file was uploaded.' });
    }

    if (!supabase) {
      return res.status(503).json({
        error: 'File storage is temporarily unavailable. Please try again shortly.',
      });
    }

    const allowed = await conversationModel.isParticipant(conversationId, req.user.id);
    if (!allowed) {
      return res.status(403).json({ error: 'Not a participant of this conversation.' });
    }

    // The overall multer limit already caught anything absurdly large;
    // this catches, e.g., a 30MB "image" that snuck under the ceiling
    // but is over the image-specific limit.
    const category = req.uploadCategory;
    const maxBytes = maxBytesForCategory(category);
    if (req.file.size > maxBytes) {
      return res.status(413).json({
        error: `This ${category} exceeds the ${Math.round(maxBytes / (1024 * 1024))}MB limit.`,
      });
    }

    // Object keys are server-generated and scoped to the conversation. The
    // original filename is only metadata; it is never trusted as a path.
    const ext = path.extname(req.file.originalname).toLowerCase();
    const storagePath = `conversations/${conversationId}/${crypto.randomUUID()}${ext}`;
    const { error: uploadError } = await supabase.storage
      .from(storageBucket)
      .upload(storagePath, req.file.buffer, {
        contentType: req.file.mimetype,
        upsert: false,
      });
    if (uploadError) {
      console.error('Supabase upload failed:', uploadError.message);
      return res.status(503).json({
        error: 'File storage is temporarily unavailable. Please try again shortly.',
      });
    }

    // messages.content stores the original filename purely so
    // conversation-list previews ("📎 vacation.jpg") work without an
    // extra join — the full file metadata lives in the files table.
    const message = await messageModel.createMessage({
      conversationId,
      senderId: req.user.id,
      content: req.file.originalname,
      messageType: 'file',
    });

    const file = await fileModel.createFile({
      messageId: message.id,
      uploaderId: req.user.id,
      fileName: req.file.originalname,
      fileType: req.file.mimetype,
      fileCategory: category,
      fileSize: req.file.size,
      storageUrl: storagePath,
    });

    await conversationModel.touchConversation(conversationId);

    const payload = {
      ...message,
      sender_name: req.user.full_name,
      sender_avatar: req.user.avatar_url,
      file: {
        id: file.id,
        name: file.file_name,
        type: file.file_type,
        category: file.file_category,
        size: file.file_size,
      },
    };

    emitToConversation(conversationId, 'message:new', payload);

    await logActivity({
      userId: req.user.id,
      action: 'file_shared',
      metadata: { conversationId, category, sizeBytes: file.file_size },
      ipAddress: req.ip,
    });

    return res.status(201).json({ message: payload });
  } catch (err) {
    next(err);
  }
}

async function downloadFile(req, res, next) {
  try {
    const { fileId } = req.params;
    const file = await fileModel.getById(fileId);
    if (!file) return res.status(404).json({ error: 'File not found.' });

    if (!supabase) {
      return res.status(503).json({
        error: 'File storage is temporarily unavailable. Please try again shortly.',
      });
    }

    // Same rule as everything else in messaging: only participants of
    // the conversation this file was shared in can access it — except
    // admins, who need to be able to review any file for moderation.
    const allowed =
      req.user.role === 'admin' ||
      (await conversationModel.isParticipant(file.conversation_id, req.user.id));
    if (!allowed) return res.status(403).json({ error: 'You do not have access to this file.' });

    // The bucket stays private. Only this authenticated route can issue a
    // short-lived link, and only after checking conversation membership.
    const { data, error } = await supabase.storage
      .from(storageBucket)
      .createSignedUrl(file.storage_url, 60);
    if (error || !data?.signedUrl) {
      if (error?.statusCode === '404') {
        return res.status(404).json({ error: 'This file is no longer available.' });
      }
      throw error || new Error('Could not create a file download link.');
    }

    return res.redirect(302, data.signedUrl);
  } catch (err) {
    next(err);
  }
}

module.exports = { uploadFile, downloadFile };
