const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const appEvents = require('../events/eventEmitter');

// POST /api/auth/signup
router.post('/signup', async (req, res) => {
  try {
    const { username, email, password, role } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({
        message: 'Username, email, and password are required'
      });
    }

    // Check if user already exists
    const existing = await User.findOne({ email });
    if (existing) {
      return res.status(400).json({
        message: 'User with this email already exists'
      });
    }

    // Create user
    const newUser = await User.create({
      username,
      email,
      password,
      role: role || 'user'
    });

    const userId = (newUser._id || newUser.id).toString();

    // Emit signup event via EventEmitter
    appEvents.emit('user:registered', {
      id: userId,
      username: newUser.username,
      email: newUser.email,
      role: newUser.role
    });

    // Exact response matching Fig 1
    return res.status(201).json({
      message: 'User registered',
      id: userId,
      username: newUser.username,
      email: newUser.email
    });
  } catch (err) {
    console.error('Signup error:', err);
    return res.status(500).json({
      message: 'Internal server error during registration'
    });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        message: 'Email and password are required'
      });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(400).json({
        message: 'Invalid email or password'
      });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({
        message: 'Invalid email or password'
      });
    }

    const userId = (user._id || user.id).toString();
    const secret = process.env.JWT_SECRET || 'supersecretjwtkey12345';
    const expiresIn = process.env.JWT_EXPIRES_IN || '24h';

    // Generate JWT token containing id, username, email, role
    const token = jwt.sign(
      {
        id: userId,
        username: user.username,
        email: user.email,
        role: user.role || 'user'
      },
      secret,
      { expiresIn }
    );

    // Emit login event via EventEmitter
    appEvents.emit('user:login', {
      id: userId,
      username: user.username,
      email: user.email,
      role: user.role
    });

    // Exact response matching Fig 1
    return res.status(200).json({
      message: 'Login successful',
      token
    });
  } catch (err) {
    console.error('Login error:', err);
    return res.status(500).json({
      message: 'Internal server error during login'
    });
  }
});

module.exports = router;
