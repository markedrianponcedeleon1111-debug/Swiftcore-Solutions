const express = require('express');
const router = express.Router();

const { requireAuth } = require('../middleware/auth.middleware');
const { getProfile, listDevices, revokeDevice, searchUsers } = require('../controllers/user.controller');

router.use(requireAuth); // every route below requires a logged-in user

router.get('/search', searchUsers);
router.get('/me', getProfile);
router.get('/me/devices', listDevices);
router.delete('/me/devices/:deviceId', revokeDevice);

module.exports = router;
