const mongoose = require('mongoose');
const { createModel } = require('./storeAdapter');

const bookingSchema = new mongoose.Schema(
  {
    bookingReference: {
      type: String,
      unique: true,
      required: true
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    show: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Show',
      required: true
    },
    seatsBooked: {
      type: [String],
      required: true,
      validate: [val => val.length > 0, 'Must book at least one seat']
    },
    numberOfSeats: {
      type: Number,
      required: true
    },
    totalAmount: {
      type: Number,
      required: true,
      min: 0
    },
    bookingStatus: {
      type: String,
      enum: ['CONFIRMED', 'CANCELLED', 'PENDING'],
      default: 'CONFIRMED'
    },
    paymentMethod: {
      type: String,
      enum: ['CREDIT_CARD', 'DEBIT_CARD', 'UPI', 'NET_BANKING', 'MOCK_PAYMENT'],
      default: 'UPI'
    },
    paymentStatus: {
      type: String,
      enum: ['PAID', 'REFUNDED', 'FAILED'],
      default: 'PAID'
    },
    emailNotificationSent: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

const MongooseBooking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);

module.exports = createModel('Booking', 'bookings', MongooseBooking);
