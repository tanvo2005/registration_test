const path = require('path');
const mongoose = require('mongoose');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

function sanitizeError(message) {
  return String(message || 'Unknown error').replace(
    /mongodb(\+srv)?:\/\/[^\s]+/gi,
    'mongodb://<redacted>'
  );
}

async function checkDatabase() {
  const uri = process.env.MONGODB_URI;

  if (!uri || !uri.trim()) {
    console.error('DB ERROR: Thiếu biến môi trường MONGODB_URI trong backend/.env.');
    process.exit(1);
  }

  try {
    const connectOptions = { serverSelectionTimeoutMS: 10000 };
    if (process.env.MONGODB_DB_NAME && process.env.MONGODB_DB_NAME.trim()) {
      connectOptions.dbName = process.env.MONGODB_DB_NAME.trim();
    }

    await mongoose.connect(uri, connectOptions);
    await mongoose.connection.db.admin().ping();
    console.log(`DB OK (database: ${mongoose.connection.name})`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('DB ERROR:', sanitizeError(error && error.message));
    console.error('Gợi ý: Kiểm tra MONGODB_URI trong backend/.env, Network Access (IP Allowlist) và Database Access trên MongoDB Atlas.');
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  }
}

checkDatabase();
