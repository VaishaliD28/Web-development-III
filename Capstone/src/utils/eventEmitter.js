const EventEmitter = require('events');

class AppEventEmitter extends EventEmitter {}

const appEvents = new AppEventEmitter();

// Increase max listeners if many socket or email handlers attach
appEvents.setMaxListeners(25);

module.exports = appEvents;
