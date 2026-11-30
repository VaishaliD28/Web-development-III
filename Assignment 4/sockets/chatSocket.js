const appEvents = require('../events/eventEmitter');

function initChatSocket(io) {
  io.on('connection', (socket) => {
    // Exact format from Fig 3
    console.log(`User connected: ${socket.id}`);

    // Room joining handler
    const handleJoin = (room) => {
      const roomName = room || 'general';
      socket.join(roomName);
      // Exact format from Fig 3
      console.log(`${socket.id} joined room ${roomName}`);

      io.to(roomName).emit('room:joined', {
        socketId: socket.id,
        room: roomName,
        message: `${socket.id} joined room ${roomName}`
      });
    };

    socket.on('join', handleJoin);
    socket.on('joinRoom', handleJoin);

    // Chat message handler
    const handleMessage = (data) => {
      let room = 'general';
      let username = 'Anonymous';
      let message = '';

      if (typeof data === 'string') {
        message = data;
      } else if (typeof data === 'object' && data !== null) {
        room = data.room || 'general';
        username = data.username || 'Anonymous';
        message = data.message || '';
      }

      // Exact format from Fig 3: [general] Aditi: Hey team, backend is ready 🚀
      console.log(`[${room}] ${username}: ${message}`);

      // Broadcast message to everyone in the room
      io.to(room).emit('chat message', {
        room,
        username,
        message,
        timestamp: new Date().toISOString()
      });

      // Emit event through Node.js EventEmitter
      appEvents.emit('chat:message', { room, username, message });
    };

    socket.on('chat message', handleMessage);
    socket.on('chatMessage', handleMessage);
    socket.on('message', handleMessage);

    socket.on('disconnect', () => {
      // Socket disconnect handler
    });
  });
}

module.exports = initChatSocket;
