const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');

const authRoutes = require('./routes/authRoutes');
const { isDatabaseConnected } = require('./config/database');
const appConfig = require('./config/appConfig');
const {
  getAllowedOrigins,
  csrfOriginProtection,
} = require('./middleware/securityMiddleware');
const {
  notFoundHandler,
  errorHandler,
} = require('./middleware/errorMiddleware');

const app = express();

// Configure reverse proxy hop count (P12): 1 for local/direct Render, 2 for Netlify proxy -> Render
app.set('trust proxy', appConfig.getTrustProxyHops());

// Security HTTP headers
app.use(helmet());

// Strict CORS configuration: allow only configured frontend origins with credentials
const allowedOrigins = getAllowedOrigins();
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no Origin header (e.g. health checks, Postman, curl)
      if (!origin) {
        return callback(null, true);
      }
      const normalized = origin.replace(/\/+$/, '');
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(new Error('CORS_ORIGIN_NOT_ALLOWED'));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Requested-With'],
  })
);

// Body & cookie parsers with safe payload size limit
app.use(express.json({ limit: '16kb' }));
app.use(cookieParser());

// Health check endpoint for Render
app.get('/health', (_req, res) => {
  const dbConnected = isDatabaseConnected();
  const statusCode = dbConnected ? 200 : 503;

  return res.status(statusCode).json({
    success: dbConnected,
    message: dbConnected ? 'Service is healthy' : 'Database unavailable',
    data: {
      status: dbConnected ? 'ok' : 'degraded',
      database: dbConnected ? 'connected' : 'disconnected',
      timestamp: new Date().toISOString(),
    },
  });
});

// Test-only mailbox (MAIL_MODE=mailbox); routes do not exist otherwise (404)
if (appConfig.isMailboxMode()) {
  const devMailbox = require('./routes/devMailboxRoutes');
  app.use('/dev/mailbox', devMailbox.pageRouter);
}

// CSRF protection for state-changing API requests
app.use('/api/v1', csrfOriginProtection);

// Public runtime config so the frontend can render the right version
app.get('/api/v1/config', (_req, res) => {
  res.status(200).json({
    success: true,
    version: appConfig.getAppVersion(),
    otpResendCooldownSeconds: appConfig.getOtpResendCooldownSeconds(),
    otpMaxAttempts: appConfig.getOtpMaxAttempts(),
  });
});

if (appConfig.isMailboxMode()) {
  app.use('/api/v1/dev/mailbox', require('./routes/devMailboxRoutes').apiRouter);
}

// Auth API routes
app.use('/api/v1/auth', authRoutes);

// v3 role-based routes; not registered in v1/v2 (404)
if (appConfig.getAppVersion() === 'v3') {
  app.use('/api/v1', require('./routes/roleRoutes'));
}

// 404 & centralized error handler
app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
