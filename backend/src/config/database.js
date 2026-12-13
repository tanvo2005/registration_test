const mongoose = require('mongoose');
const User = require('../models/User');
const EmailOTP = require('../models/EmailOTP');

/**
 * Redact MongoDB URIs or embedded credentials before writing any log message (P08).
 */
function sanitizeDbError(message) {
  return String(message || 'Unknown database error').replace(
    /mongodb(\+srv)?:\/\/[^\s]+/gi,
    'mongodb://<redacted>'
  );
}

/**
 * Connect to MongoDB Atlas using Mongoose.
 * Uses the database name specified in MONGODB_URI (e.g. registration_test_staging)
 * instead of hard-coding 'registration_test' (P03).
 */
async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri || !uri.trim()) {
    console.error('[DB] MONGODB_URI is not configured in environment variables.');
    return false;
  }

  try {
    const connectOptions = {
      serverSelectionTimeoutMS: 10000,
      autoIndex: true,
    };

    if (process.env.MONGODB_DB_NAME && process.env.MONGODB_DB_NAME.trim()) {
      connectOptions.dbName = process.env.MONGODB_DB_NAME.trim();
    }

    await mongoose.connect(uri, connectOptions);
    console.log(`[DB] Connected to MongoDB database: ${mongoose.connection.name}`);

    try {
      await Promise.all([User.syncIndexes(), EmailOTP.syncIndexes()]);
      console.log('[DB] Synchronized indexes for users and email_otps.');
    } catch (indexError) {
      console.error('[DB] Index synchronization failed:', sanitizeDbError(indexError.message));
    }

    return true;
  } catch (error) {
    // Security: never log MONGODB_URI or credentials
    console.error('[DB] MongoDB connection failed:', sanitizeDbError(error.message));
    return false;
  }
}

function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

mongoose.connection.on('error', (error) => {
  console.error('[DB] MongoDB runtime error:', sanitizeDbError(error && error.message));
});

mongoose.connection.on('disconnected', () => {
  console.warn('[DB] MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('[DB] MongoDB reconnected.');
});

module.exports = {
  connectDatabase,
  isDatabaseConnected,
  sanitizeDbError,
};
