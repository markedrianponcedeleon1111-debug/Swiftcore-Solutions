const express = require('express');
const pool = require('../config/db');
const { CSRF_COOKIE_NAME } = require('../middleware/csrf.middleware');

const router = express.Router();

// Health check — confirms the API is running AND that it can reach
// the PostgreSQL database.
router.get('/health', async (req, res) => {
  let dbStatus = 'unreachable';

  try {
    const { rows } = await pool.query(
      "SELECT to_regclass('public.schema_migrations') AS migrations_table"
    );

    dbStatus = rows[0].migrations_table
      ? 'connected'
      : 'connected (no migrations run yet)';
  } catch (err) {
    dbStatus = `error: ${err.message}`;
  }

  res.json({
    status: 'ok',
    service: 'swiftcore-backend',
    database: dbStatus,
  });
});

// CSRF bootstrap endpoint.
// The browser receives the CSRF cookie and the frontend also receives
// the same token in JSON so it can send it back in X-CSRF-Token.
router.get('/csrf', (req, res) => {
  const token = req.cookies?.[CSRF_COOKIE_NAME];

  if (!token) {
    return res.status(500).json({
      error: 'CSRF token was not initialized.',
    });
  }

  res.json({ csrfToken: token });
});

// API routers
router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/conversations', require('./conversation.routes'));
router.use('/files', require('./file.routes'));
router.use('/admin', require('./admin.routes'));

module.exports = router;
