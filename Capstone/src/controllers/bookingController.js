const Booking = require('../models/Booking');
const Show = require('../models/Show');
const appEvents = require('../utils/eventEmitter');

function generateBookingRef() {
  const time = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `BMS-${time}-${rand}`;
}

// @desc    Create a new ticket booking
// @route   POST /api/bookings
// @access  Private (User or Admin)
const createBooking = async (req, res, next) => {
  try {
    const { showId, seatsBooked, paymentMethod } = req.body;

    if (!showId || !seatsBooked || !Array.isArray(seatsBooked) || seatsBooked.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid showId and an array of seats to book'
      });
    }

    // Find the show
    const show = await Show.findById(showId);
    if (!show) {
      return res.status(404).json({
        success: false,
        message: `Show not found with id ${showId}`
      });
    }

    if (show.status !== 'ACTIVE') {
      return res.status(400).json({
        success: false,
        message: `This show is currently ${show.status} and cannot be booked`
      });
    }

    // Check for seat collisions
    const currentBookedSeats = show.bookedSeats || [];
    const conflictingSeats = seatsBooked.filter((seat) => currentBookedSeats.includes(seat));

    if (conflictingSeats.length > 0) {
      return res.status(400).json({
        success: false,
        message: `The following seat(s) are already booked: ${conflictingSeats.join(', ')}`,
        conflictingSeats
      });
    }

    // Check available capacity
    if (show.availableSeats < seatsBooked.length) {
      return res.status(400).json({
        success: false,
        message: `Not enough seats available. Requested: ${seatsBooked.length}, Available: ${show.availableSeats}`
      });
    }

    const totalAmount = seatsBooked.length * show.ticketPrice;
    const bookingReference = generateBookingRef();

    // Create the booking record
    const booking = await Booking.create({
      bookingReference,
      user: req.user._id || req.user.id,
      show: show._id || show.id,
      seatsBooked,
      numberOfSeats: seatsBooked.length,
      totalAmount,
      bookingStatus: 'CONFIRMED',
      paymentMethod: paymentMethod || 'UPI',
      paymentStatus: 'PAID',
      emailNotificationSent: true
    });

    // Update the show's booked seats and available seat count
    const updatedBookedSeats = [...currentBookedSeats, ...seatsBooked];
    const newAvailableCount = Math.max(0, show.totalSeats - updatedBookedSeats.length);

    await Show.findByIdAndUpdate(show._id || show.id, {
      $set: {
        bookedSeats: updatedBookedSeats,
        availableSeats: newAvailableCount
      }
    });

    // Fire application events (Decoupled architecture)
    // 1. Email confirmation event (Nodemailer)
    appEvents.emit('booking:created', {
      booking,
      show,
      user: req.user
    });

    // 2. Real-time Socket.IO seat map and notification update
    appEvents.emit('seats:updated', {
      showId: show._id || show.id,
      bookedSeats: updatedBookedSeats,
      availableSeats: newAvailableCount,
      showTitle: show.title,
      seatsBookedNow: seatsBooked,
      user: req.user
    });

    res.status(201).json({
      success: true,
      message: 'Tickets booked successfully! Confirmation email dispatched.',
      booking: {
        ...booking,
        show: {
          id: show._id || show.id,
          title: show.title,
          venue: show.venue,
          showTime: show.showTime,
          ticketPrice: show.ticketPrice
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current user's bookings
// @route   GET /api/bookings/my
// @access  Private (User)
const getMyBookings = async (req, res, next) => {
  try {
    const userId = req.user._id || req.user.id;
    const bookings = await Booking.find({ user: userId })
      .populate('show')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single booking details by ID
// @route   GET /api/bookings/:id
// @access  Private
const getBookingById = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id)
      .populate('user')
      .populate('show');

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: `Booking not found with id ${req.params.id}`
      });
    }

    const bookingUserId = booking.user && (booking.user._id || booking.user.id || booking.user);
    const requesterId = req.user._id || req.user.id;

    if (String(bookingUserId) !== String(requesterId) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You do not have permission to view this booking'
      });
    }

    res.status(200).json({
      success: true,
      booking
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Cancel booking and release seats
// @route   PATCH /api/bookings/:id/cancel
// @access  Private
const cancelBooking = async (req, res, next) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({
        success: false,
        message: `Booking not found with id ${req.params.id}`
      });
    }

    const bookingUserId = booking.user && (booking.user._id || booking.user.id || booking.user);
    const requesterId = req.user._id || req.user.id;

    if (String(bookingUserId) !== String(requesterId) && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Forbidden: You can only cancel your own bookings'
      });
    }

    if (booking.bookingStatus === 'CANCELLED') {
      return res.status(400).json({
        success: false,
        message: 'This booking is already cancelled'
      });
    }

    // Release seats on the show
    const showId = booking.show && (booking.show._id || booking.show.id || booking.show);
    const show = await Show.findById(showId);

    if (show) {
      const remainingBookedSeats = (show.bookedSeats || []).filter(
        (seat) => !booking.seatsBooked.includes(seat)
      );
      const updatedAvailable = Math.min(show.totalSeats, show.totalSeats - remainingBookedSeats.length);

      await Show.findByIdAndUpdate(showId, {
        $set: {
          bookedSeats: remainingBookedSeats,
          availableSeats: updatedAvailable
        }
      });

      // Emit real-time notification that seats are freed
      appEvents.emit('booking:cancelled', {
        showId: show._id || show.id,
        availableSeats: updatedAvailable,
        bookedSeats: remainingBookedSeats,
        showTitle: show.title
      });
    }

    // Update booking status
    const updatedBooking = await Booking.findByIdAndUpdate(
      booking._id || booking.id,
      {
        $set: {
          bookingStatus: 'CANCELLED',
          paymentStatus: 'REFUNDED'
        }
      },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully. Refund initiated and seats released.',
      booking: updatedBooking
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all bookings (Admin only)
// @route   GET /api/bookings
// @access  Private (Admin only)
const getAllBookings = async (req, res, next) => {
  try {
    const bookings = await Booking.find({})
      .populate('user')
      .populate('show')
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: bookings.length,
      bookings
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  createBooking,
  getMyBookings,
  getBookingById,
  cancelBooking,
  getAllBookings
};
