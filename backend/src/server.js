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

app.set('trust proxy', 1);

// --- Security & core middleware ---
app.use(helmet());

const allowedOrigins = [
  env.frontendUrl,
  'https://swiftcore-solutions.vercel.app',
];

app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }

    if (
      /^https:\/\/swiftcore-solutions-[a-z0-9-]+-swift-e752\.vercel\.app$/.test(origin)
    ) {
      return callback(null, true);
    }

    return callback(new Error('CORS origin not allowed'));
  },
  credentials: true,
  allowedHeaders: ['Content-Type', 'X-CSRF-Token', 'Authorization'],
}));

app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(morgan(env.nodeEnv === 'development' ? 'dev' : 'combined'));

// --- CSRF protection ---
app.use(ensureCsrfCookie);

// --- Rate limiting ---
app.use('/api', generalApiLimiter);
app.use('/api', verifyCsrfToken);

// --- API routes ---
app.use('/api', routes);

// --- 404 handler ---
app.use((req, res) => {
  res.status(404).json({ error: 'Not found' });
});

// --- Central error handler ---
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
