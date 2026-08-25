const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth.middleware');
const { downloadFile } = require('../controllers/file.controller');

router.get('/:fileId/download', requireAuth, downloadFile);

module.exports = router;
