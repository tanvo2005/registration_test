require('dotenv').config();

const app = require('./src/app');
const { connectDatabase } = require('./src/config/database');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  // Attempt MongoDB connection; server still boots so /health reports degraded state instead of crashing
  await connectDatabase();

  app.listen(PORT, () => {
    console.log(`[SERVER] Listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
  });
}

// Graceful handling of unexpected rejections without leaking secrets
process.on('unhandledRejection', (reason) => {
  console.error('[PROCESS] Unhandled promise rejection:', reason instanceof Error ? reason.message : 'Unknown');
});

startServer();
