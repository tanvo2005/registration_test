require('dotenv').config();

const mongoose = require('mongoose');
const app = require('./src/app');
const { connectDatabase, sanitizeDbError } = require('./src/config/database');

const PORT = Number(process.env.PORT) || 5000;
let server = null;
let isShuttingDown = false;

async function startServer() {
  // Attempt MongoDB connection; server still boots so /health reports degraded state instead of crashing
  await connectDatabase();

  server = app.listen(PORT, () => {
    console.log(`[SERVER] Listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

/**
 * Graceful shutdown for Render redeploys / sleep signals (P08).
 */
async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;
  console.log(`[SERVER] Received ${signal}. Shutting down gracefully...`);

  const forceTimer = setTimeout(() => {
    console.error('[SERVER] Forced shutdown after timeout.');
    process.exit(1);
  }, 10000);
  forceTimer.unref();

  try {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    clearTimeout(forceTimer);
    console.log('[SERVER] Shutdown complete.');
    process.exit(0);
  } catch (error) {
    console.error('[SERVER] Error during shutdown:', sanitizeDbError(error && error.message));
    process.exit(1);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Graceful handling of unexpected rejections without leaking secrets
process.on('unhandledRejection', (reason) => {
  console.error(
    '[PROCESS] Unhandled promise rejection:',
    sanitizeDbError(reason instanceof Error ? reason.message : 'Unknown')
  );
});

startServer();
