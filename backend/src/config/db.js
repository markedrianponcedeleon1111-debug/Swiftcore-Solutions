const { Pool } = require('pg');
const env = require('./env');

// Connection pool to PostgreSQL. Reused across the app instead of opening
// a new connection per request. Full schema is created in Phase 2.
const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: env.nodeEnv === 'production' ? { rejectUnauthorized: false } : false,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle PostgreSQL client', err);
});

module.exports = pool;
