const http = require('http');
const dotenv = require('dotenv');

dotenv.config();

const app = require('./src/app');
const { connectDB } = require('./src/config/db');
const { initSocket } = require('./src/services/socketService');
require('./src/services/emailService');

// Create HTTP Server
const server = http.createServer(app);

// Initialize Socket.IO Real-time Engine
initSocket(server);

// Connect to Database
connectDB();

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`=======================================================`);
    console.log(`  🎬 BOOK MY SHOW — Full Stack Capstone Server running`);
    console.log(`  🌐 URL: http://localhost:${PORT}`);
    console.log(`  ⚡ Socket.IO Real-Time Engine Active`);
    console.log(`  📧 Nodemailer Email Notification Service Ready`);
    console.log(`=======================================================`);
  });
}

module.exports = { app, server };
