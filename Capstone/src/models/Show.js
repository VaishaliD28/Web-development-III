const mongoose = require('mongoose');
const { createModel } = require('./storeAdapter');

const showSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Please provide show title'],
      trim: true
    },
    description: {
      type: String,
      required: [true, 'Please provide show description']
    },
    category: {
      type: String,
      required: [true, 'Please specify category'],
      enum: ['Movie', 'Concert', 'Play', 'Sports', 'Comedy'],
      default: 'Movie'
    },
    language: {
      type: String,
      default: 'English'
    },
    genre: {
      type: [String],
      default: ['Drama']
    },
    posterUrl: {
      type: String,
      default: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=80'
    },
    venue: {
      name: { type: String, required: true, default: 'PVR Cinemas IMAX' },
      city: { type: String, required: true, default: 'Bengaluru' },
      screen: { type: String, default: 'Audi 1' }
    },
    showTime: {
      type: Date,
      required: [true, 'Please specify show time']
    },
    ticketPrice: {
      type: Number,
      required: [true, 'Please specify ticket price'],
      min: [0, 'Ticket price cannot be negative']
    },
    totalSeats: {
      type: Number,
      default: 60
    },
    availableSeats: {
      type: Number,
      default: 60
    },
    bookedSeats: {
      type: [String],
      default: []
    },
    status: {
      type: String,
      enum: ['UPCOMING', 'ACTIVE', 'CANCELLED', 'COMPLETED'],
      default: 'ACTIVE'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }
  },
  {
    timestamps: true
  }
);

const MongooseShow = mongoose.models.Show || mongoose.model('Show', showSchema);

module.exports = createModel('Show', 'shows', MongooseShow);
