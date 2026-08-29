require('dotenv').config();

const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:3000',
  databaseUrl: process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  sessionSecret: process.env.SESSION_SECRET,
  sessionCookieName: process.env.SESSION_COOKIE_NAME || 'swiftcore_session',
  sessionTokenTtl: process.env.SESSION_TOKEN_TTL || '1d',
  refreshCookieName: process.env.REFRESH_COOKIE_NAME || 'swiftcore_refresh',
  refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS || 30),
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseStorageBucket: process.env.SUPABASE_STORAGE_BUCKET || 'swiftcore-files',
  supabaseServiceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
};

// Fail fast rather than silently starting with an undefined secret —
// a server that boots with JWT_SECRET=undefined would still "work" but
// every session it issues would be forgeable. In development, only warn,
// since a fresh checkout may not have .env configured yet.
const REQUIRED_IN_PRODUCTION = [
  'databaseUrl',
  'jwtSecret',
  'sessionSecret',
  'supabaseUrl',
  'supabaseServiceRoleKey',
];
const missing = REQUIRED_IN_PRODUCTION.filter((key) => !config[key]);

if (missing.length > 0) {
  const message = `Missing required environment variables: ${missing.join(', ')}`;
  if (config.nodeEnv === 'production') {
    throw new Error(message);
  } else {
    console.warn(`⚠ ${message} — set these in backend/.env before deploying.`);
  }
}

module.exports = config;
