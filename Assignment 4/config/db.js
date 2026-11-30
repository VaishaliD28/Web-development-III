const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');

const DATA_DIR = path.join(__dirname, '..', 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

let isMongoConnected = false;

async function connectDB() {
  const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/secure_connect_platform';
  try {
    // Attempt MongoDB connection with 2s timeout
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000
    });
    isMongoConnected = true;
    console.log('[database] Connected to MongoDB');
  } catch (err) {
    isMongoConnected = false;
    console.log('[database] MongoDB not available. Using local file-backed persistence (JSON Store).');
  }
}

function getDatabaseStatus() {
  return {
    isMongoConnected,
    type: isMongoConnected ? 'MongoDB' : 'LocalJSON'
  };
}

module.exports = {
  connectDB,
  getDatabaseStatus,
  DATA_DIR
};
