const EventEmitter = require('events');

class AppEventEmitter extends EventEmitter {}

const appEvents = new AppEventEmitter();

// Event listeners for audit and observability
appEvents.on('user:registered', (user) => {
  console.log(`[Event:EventEmitter] User registered -> ${user.username} (${user.email})`);
});

appEvents.on('user:login', (user) => {
  console.log(`[Event:EventEmitter] User login -> ${user.username} (${user.email})`);
});

appEvents.on('note:created', (note) => {
  console.log(`[Event:EventEmitter] Note created -> "${note.title}" by owner ${note.owner}`);
});

appEvents.on('note:updated', (note) => {
  console.log(`[Event:EventEmitter] Note updated -> ID: ${note._id}`);
});

appEvents.on('note:deleted', (noteId) => {
  console.log(`[Event:EventEmitter] Note deleted -> ID: ${noteId}`);
});

appEvents.on('chat:message', (chatData) => {
  console.log(`[Event:EventEmitter] Chat dispatched in [${chatData.room}] by ${chatData.username}`);
});

module.exports = appEvents;
