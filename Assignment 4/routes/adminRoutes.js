const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Note = require('../models/Note');
const { authenticateToken, authorizeRoles } = require('../middleware/authMiddleware');

// Protect all admin routes with authentication and RBAC ('admin' role only)
router.use(authenticateToken);
router.use(authorizeRoles('admin'));

// GET /api/admin/users - List all users (admin only)
router.get('/users', async (req, res) => {
  try {
    const users = await User.find();
    // Exclude password hashes from response
    const sanitized = users.map((u) => ({
      id: u._id || u.id,
      username: u.username,
      email: u.email,
      role: u.role,
      createdAt: u.createdAt
    }));
    return res.status(200).json(sanitized);
  } catch (err) {
    console.error('Admin users error:', err);
    return res.status(500).json({
      message: 'Failed to retrieve users'
    });
  }
});

// GET /api/admin/notes - List all notes across all users (admin only)
router.get('/notes', async (req, res) => {
  try {
    const notes = await Note.find();
    return res.status(200).json(notes);
  } catch (err) {
    console.error('Admin notes error:', err);
    return res.status(500).json({
      message: 'Failed to retrieve all notes'
    });
  }
});

module.exports = router;
