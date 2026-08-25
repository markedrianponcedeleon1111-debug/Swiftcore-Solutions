const express = require('express');
const router = express.Router();

const { requireAuth, requireAdmin } = require('../middleware/auth.middleware');
const controller = require('../controllers/admin.controller');

// Both checks matter: requireAuth confirms who you are, requireAdmin
// confirms your role — read from the database record, never from
// anything the client sends. This is the actual enforcement; nothing
// on the frontend is trusted to gate access to these routes.
router.use(requireAuth, requireAdmin);

router.get('/stats', controller.getStats);

router.get('/users', controller.listUsers);
router.patch('/users/:userId', controller.updateUser);

router.get('/conversations', controller.listConversations);
router.delete('/conversations/:conversationId', controller.deleteConversation);

router.get('/files', controller.listFiles);
router.delete('/files/:fileId', controller.deleteFile);

router.get('/activity-logs', controller.listActivityLogs);

router.get('/settings', controller.getSettings);
router.patch('/settings', controller.updateSettings);

module.exports = router;
