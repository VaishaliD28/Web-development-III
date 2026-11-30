const { Server } = require('socket.io');
const appEvents = require('../utils/eventEmitter');

let io = null;

function initSocket(server) {
  io = new Server(server, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST']
    }
  });

  io.on('connection', (socket) => {
    console.log(`[Socket.IO] Client connected: ${socket.id}`);

    // Join show room for live seat availability synchronization
    socket.on('join-show', (showId) => {
      const room = `show:${showId}`;
      socket.join(room);
      console.log(`[Socket.IO] Client ${socket.id} joined show room: ${room}`);
      socket.emit('room:joined', { room, message: `Connected to live updates for show ${showId}` });
    });

    // Leave show room
    socket.on('leave-show', (showId) => {
      const room = `show:${showId}`;
      socket.leave(room);
      console.log(`[Socket.IO] Client ${socket.id} left show room: ${room}`);
    });

    // Real-Time Community / Live Event Chat
    socket.on('chat:join', ({ username, room = 'general' }) => {
      socket.join(`chat:${room}`);
      socket.emit('chat:system', {
        sender: 'System',
        text: `Welcome to the live chat room [${room}], ${username}!`,
        timestamp: new Date().toISOString()
      });
      socket.to(`chat:${room}`).emit('chat:system', {
        sender: 'System',
        text: `${username} joined the chat.`,
        timestamp: new Date().toISOString()
      });
    });

    socket.on('chat:message', ({ username, text, room = 'general' }) => {
      const messagePayload = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
        sender: username || 'Anonymous',
        text,
        room,
        timestamp: new Date().toISOString()
      };
      // Broadcast to everyone in the chat room
      io.to(`chat:${room}`).emit('chat:message', messagePayload);
    });

    socket.on('disconnect', () => {
      console.log(`[Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  // Listen to application-level EventEmitter events and broadcast to Socket.IO clients
  appEvents.on('seats:updated', (payload) => {
    if (!io) return;
    const { showId, bookedSeats, availableSeats, showTitle, seatsBookedNow, user } = payload;

    // 1. Send targeted seat update to clients watching this specific show
    io.to(`show:${showId}`).emit('seats:updated', {
      showId,
      bookedSeats,
      availableSeats,
      timestamp: new Date().toISOString()
    });

    // 2. Global notification ticker broadcast to all connected clients
    io.emit('live-notification', {
      type: 'BOOKING_ACTIVITY',
      title: 'New Tickets Booked!',
      message: `${user ? user.name : 'A user'} just booked ${seatsBookedNow.length} seat(s) for "${showTitle}"`,
      showId,
      showTitle,
      seatsCount: seatsBookedNow.length,
      timestamp: new Date().toISOString()
    });
  });

  appEvents.on('booking:cancelled', (payload) => {
    if (!io) return;
    const { showId, availableSeats, bookedSeats, showTitle } = payload;
    io.to(`show:${showId}`).emit('seats:updated', {
      showId,
      bookedSeats,
      availableSeats,
      timestamp: new Date().toISOString()
    });

    io.emit('live-notification', {
      type: 'BOOKING_CANCELLED',
      title: 'Seats Released!',
      message: `Seats were just released and are now available for "${showTitle}"!`,
      showId,
      timestamp: new Date().toISOString()
    });
  });

  return io;
}

function getIO() {
  if (!io) {
    throw new Error('Socket.IO is not initialized!');
  }
  return io;
}

module.exports = {
  initSocket,
  getIO
};
