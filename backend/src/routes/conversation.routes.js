const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth.middleware');
const { uploadSingleFile } = require('../middleware/upload.middleware');
const {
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
} = require('../controllers/conversation.controller');
const { uploadFile } = require('../controllers/file.controller');

router.use(requireAuth);

router.get('/', listConversations);
router.post('/', startDirectConversation);
router.post('/groups', createGroup);

router.get('/:conversationId/messages', getMessages);
router.post('/:conversationId/read', markRead);
router.post('/:conversationId/files', uploadSingleFile('file'), uploadFile);

router.get('/:conversationId/participants', listParticipants);
router.post('/:conversationId/participants', addParticipants);
router.delete('/:conversationId/participants/:userId', removeParticipant);
router.patch('/:conversationId/participants/:userId/role', setParticipantRole);

router.patch('/:conversationId', renameGroup);

module.exports = router;
