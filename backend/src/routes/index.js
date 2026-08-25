const express = require('express');
const pool = require('../config/db');
const router = express.Router();

// Health check — confirms the API is running AND that it can reach
// the PostgreSQL database (checks the migrations table exists).
router.get('/health', async (req, res) => {
  let dbStatus = 'unreachable';
  try {
    const { rows } = await pool.query(
      "SELECT to_regclass('public.schema_migrations') AS migrations_table"
    );
    dbStatus = rows[0].migrations_table ? 'connected' : 'connected (no migrations run yet)';
  } catch (err) {
    dbStatus = `error: ${err.message}`;
  }

  res.json({ status: 'ok', service: 'swiftcore-backend', database: dbStatus });
});

// Future routers will be mounted here as phases are built:
router.use('/auth', require('./auth.routes'));
router.use('/users', require('./user.routes'));
router.use('/conversations', require('./conversation.routes'));
router.use('/files', require('./file.routes'));
router.use('/admin', require('./admin.routes'));

module.exports = router;
