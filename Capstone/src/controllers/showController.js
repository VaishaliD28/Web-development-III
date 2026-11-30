const Show = require('../models/Show');

// @desc    Get all shows with optional filters
// @route   GET /api/shows
// @access  Public
const getAllShows = async (req, res, next) => {
  try {
    const { category, language, search, status } = req.query;
    const filter = {};

    if (category) {
      filter.category = category;
    }
    if (language) {
      filter.language = language;
    }
    if (status) {
      filter.status = status;
    }
    if (search) {
      filter.title = { $regex: search, $options: 'i' };
    }

    const shows = await Show.find(filter);

    res.status(200).json({
      success: true,
      count: shows.length,
      shows
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single show details by ID
// @route   GET /api/shows/:id
// @access  Public
const getShowById = async (req, res, next) => {
  try {
    const show = await Show.findById(req.params.id);
    if (!show) {
      return res.status(404).json({
        success: false,
        message: `Show not found with id ${req.params.id}`
      });
    }

    res.status(200).json({
      success: true,
      show
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new show / event
// @route   POST /api/shows
// @access  Private (Admin only)
const createShow = async (req, res, next) => {
  try {
    const {
      title,
      description,
      category,
      language,
      genre,
      posterUrl,
      venue,
      showTime,
      ticketPrice,
      totalSeats
    } = req.body;

    if (!title || !description || !showTime || ticketPrice === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Please provide title, description, showTime and ticketPrice'
      });
    }

    const seatsCount = totalSeats ? parseInt(totalSeats, 10) : 60;

    const show = await Show.create({
      title,
      description,
      category: category || 'Movie',
      language: language || 'English',
      genre: Array.isArray(genre) ? genre : (genre ? genre.split(',').map((g) => g.trim()) : ['Entertainment']),
      posterUrl: posterUrl || 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=600&q=80',
      venue: venue || { name: 'PVR Cinemas IMAX', city: 'Bengaluru', screen: 'Audi 1' },
      showTime: new Date(showTime),
      ticketPrice: Number(ticketPrice),
      totalSeats: seatsCount,
      availableSeats: seatsCount,
      bookedSeats: [],
      status: 'ACTIVE',
      createdBy: req.user._id || req.user.id
    });

    res.status(201).json({
      success: true,
      message: 'Show created successfully',
      show
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update show details
// @route   PUT /api/shows/:id
// @access  Private (Admin only)
const updateShow = async (req, res, next) => {
  try {
    let show = await Show.findById(req.params.id);
    if (!show) {
      return res.status(404).json({
        success: false,
        message: `Show not found with id ${req.params.id}`
      });
    }

    const updatedShow = await Show.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      success: true,
      message: 'Show updated successfully',
      show: updatedShow
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete show
// @route   DELETE /api/shows/:id
// @access  Private (Admin only)
const deleteShow = async (req, res, next) => {
  try {
    const show = await Show.findById(req.params.id);
    if (!show) {
      return res.status(404).json({
        success: false,
        message: `Show not found with id ${req.params.id}`
      });
    }

    await Show.findByIdAndDelete(req.params.id);

    res.status(200).json({
      success: true,
      message: 'Show deleted successfully'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAllShows,
  getShowById,
  createShow,
  updateShow,
  deleteShow
};
