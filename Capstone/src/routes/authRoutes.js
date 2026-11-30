const express = require('express');
const router = express.Router();
const {
  register,
  login,
  getMe,
  getAllUsers,
  githubAuthRedirect,
  githubAuthCallback
} = require('../controllers/authController');
const { protect, authorize } = require('../middlewares/authMiddleware');

// Public authentication routes
router.post('/register', register);
router.post('/login', login);

// GitHub OAuth routes
router.get('/github', githubAuthRedirect);
router.get('/github/callback', githubAuthCallback);

// Protected routes (JWT required)
router.get('/me', protect, getMe);

// Admin-only route (RBAC demonstration)
router.get('/users', protect, authorize('admin'), getAllUsers);

module.exports = router;
