const fs = require('fs');
const path = require('path');
const os = require('os');
const mongoose = require('mongoose');

const isServerless = Boolean(process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME);
const BUNDLED_DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DATA_DIR = isServerless ? path.join(os.tmpdir(), 'bookmyshow-data') : BUNDLED_DATA_DIR;

try {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
} catch (_) {}

let isConnected = false;

const connectDB = async () => {
  const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/bookmyshow';
  try {
    const conn = await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 2500
    });
    isConnected = true;
    console.log(`[Database] MongoDB Connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (error) {
    isConnected = false;
    console.log('[Database] MongoDB not reachable at', mongoUri);
    console.log('[Database] Activating JSON-Store persistent fallback for offline/standalone execution.');
  }
};

const getStatus = () => ({
  connected: isConnected,
  type: isConnected ? 'MongoDB / Mongoose' : 'Local JSON Store (Offline Mode)',
  dataDir: DATA_DIR
});

module.exports = {
  connectDB,
  getStatus,
  DATA_DIR
};
