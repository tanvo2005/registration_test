const mongoose = require('mongoose');

/**
 * Connect to MongoDB Atlas using Mongoose.
 * Enforces database name 'registration_test' per SRS Section 5.
 */
async function connectDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    console.error('[DB] MONGODB_URI is not configured in environment variables.');
    return false;
  }

  try {
    await mongoose.connect(uri, {
      dbName: 'registration_test',
      serverSelectionTimeoutMS: 5000,
    });
    console.log('[DB] Connected to MongoDB database: registration_test');
    return true;
  } catch (error) {
    // Do not log MONGODB_URI or credentials
    console.error('[DB] MongoDB connection failed:', error.message);
    return false;
  }
}

function isDatabaseConnected() {
  return mongoose.connection.readyState === 1;
}

mongoose.connection.on('disconnected', () => {
  console.warn('[DB] MongoDB disconnected.');
});

mongoose.connection.on('reconnected', () => {
  console.log('[DB] MongoDB reconnected.');
});

module.exports = {
  connectDatabase,
  isDatabaseConnected,
};
