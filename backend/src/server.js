const express = require('express');
const http = require('http');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');

const env = require('./config/env');
const routes = require('./routes');
const { initSocket } = require('./realtime/socket');
const { ensureCsrfCookie, verifyCsrfToken } = require('./middleware/csrf.middleware');
const { generalApiLimiter } = require('./middleware/rateLimiters');

const app = express();

// Needed so req.ip reflects the real client IP when running behind
// a reverse proxy (Railway, Render, etc.) — required for rate limiting
// and activity logs to record correct IP addresses.
app.set('trust proxy', 1);

// --- Security & core middleware ---
app.use(helmet());
app.use(cors({
  origin: env.frontendUrl,
  credentials: true,
  allowedHeaders: ['Content-Type', 'X-CSRF-Token'],
}));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));

// --- CSRF protection ---
// Every response gets a CSRF cookie; every mutating /api request must
// echo it back as a header, or it's rejected. See csrf.middleware.js
// for why this actually stops forged cross-site requests.
app.use(ensureCsrfCookie);

// --- Rate limiting ---
// A broad ceiling on all API traffic; auth routes layer their own
// tighter limiters on top of this in auth.routes.js.
app.use('/api', generalApiLimiter);
app.use('/api', verifyCsrfToken);

// --- API routes ---
app.use('/api', routes);

// --- 404 handler ---
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// --- Central error handler ---
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: env.nodeEnv === 'production' ? 'Internal server error' : err.message,
  });
});

const httpServer = http.createServer(app);
initSocket(httpServer);

httpServer.listen(env.port, () => {
  console.log(`Swiftcore backend (HTTP + WebSocket) running on http://localhost:${env.port}`);
});
