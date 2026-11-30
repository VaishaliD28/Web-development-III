const app = require('../src/app');
const { connectDB } = require('../src/config/db');
require('../src/services/emailService');

let isConnected = false;

module.exports = async (req, res) => {
  if (!isConnected) {
    try {
      await connectDB();
      isConnected = true;
    } catch (err) {
      console.warn('[Vercel Serverless] DB connection fallback:', err.message);
    }
  }
  return app(req, res);
};
