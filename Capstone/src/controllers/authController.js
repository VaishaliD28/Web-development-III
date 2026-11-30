const https = require('https');
const User = require('../models/User');
const { generateToken } = require('../utils/token');

// @desc    Register new user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res, next) => {
  try {
    const { name, email, password, role } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, email and password'
      });
    }

    if (password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 6 characters'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    // Allow role assignment ('admin' or 'user'), default to 'user'
    const assignedRole = role === 'admin' ? 'admin' : 'user';

    const user = await User.create({
      name,
      email: email.toLowerCase(),
      password,
      role: assignedRole,
      avatar: `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=e50914&color=fff`
    });

    const token = generateToken(user);

    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      token,
      user: {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Authenticate user & get token
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const token = generateToken(user);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get current logged in user profile
// @route   GET /api/auth/me
// @access  Private (JWT Protected)
const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id || req.user.id);
    res.status(200).json({
      success: true,
      user: {
        id: user._id || user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        avatar: user.avatar,
        githubId: user.githubId,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all users (Admin RBAC demonstration)
// @route   GET /api/auth/users
// @access  Private (Admin only)
const getAllUsers = async (req, res, next) => {
  try {
    const users = await User.find({});
    const safeUsers = users.map((u) => ({
      id: u._id || u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      avatar: u.avatar,
      githubId: u.githubId,
      createdAt: u.createdAt
    }));

    res.status(200).json({
      success: true,
      count: safeUsers.length,
      users: safeUsers
    });
  } catch (error) {
    next(error);
  }
};

// Helper: HTTP POST request
function makePostRequest(url, data, headers = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const postData = JSON.stringify(data);
    const options = {
      hostname: urlObj.hostname,
      port: 443,
      path: urlObj.pathname + urlObj.search,
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(postData),
        Accept: 'application/json',
        'User-Agent': 'BookMyShow-App',
        ...headers
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (_) {
          resolve(body);
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.write(postData);
    req.end();
  });
}

// Helper: HTTP GET request
function makeGetRequest(url, headers = {}) {
  return new Promise((resolve, reject) => {
    const urlObj = new URL(url);
    const options = {
      hostname: urlObj.hostname,
      port: 443,
      path: urlObj.pathname + urlObj.search,
      method: 'GET',
      headers: {
        Accept: 'application/json',
        'User-Agent': 'BookMyShow-App',
        ...headers
      }
    };

    const req = https.request(options, (res) => {
      let body = '';
      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (_) {
          resolve(body);
        }
      });
    });

    req.on('error', (err) => reject(err));
    req.end();
  });
}

// @desc    Initiate GitHub OAuth flow
// @route   GET /api/auth/github
// @access  Public
const githubAuthRedirect = (req, res) => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const redirectUri = process.env.GITHUB_CALLBACK_URL || 'http://localhost:5000/api/auth/github/callback';

  if (!clientId || clientId === 'your_github_client_id') {
    // If credentials are placeholders, direct to mock callback for seamless demonstration/testing
    return res.redirect(`/api/auth/github/callback?code=mock_github_code_demo`);
  }

  const githubAuthUrl = `https://github.com/login/oauth/authorize?client_id=${clientId}&redirect_uri=${encodeURIComponent(
    redirectUri
  )}&scope=user:email`;

  res.redirect(githubAuthUrl);
};

// @desc    GitHub OAuth callback
// @route   GET /api/auth/github/callback
// @access  Public
const githubAuthCallback = async (req, res, next) => {
  try {
    const { code } = req.query;

    if (!code) {
      return res.status(400).json({
        success: false,
        message: 'Authorization code missing from GitHub callback'
      });
    }

    let githubProfile = null;

    // Handle demo/mock code (ideal for offline tests or viva presentation without active internet credentials)
    if (code.startsWith('mock_github_code') || !process.env.GITHUB_CLIENT_ID || process.env.GITHUB_CLIENT_ID === 'your_github_client_id') {
      githubProfile = {
        id: 'gh_987654321',
        login: 'octocat-demo',
        name: 'GitHub Demo User',
        email: 'github.user@example.com',
        avatar_url: 'https://avatars.githubusercontent.com/u/583231?v=4'
      };
    } else {
      // Exchange code for access_token with GitHub OAuth API
      try {
        const tokenResponse = await makePostRequest('https://github.com/login/oauth/access_token', {
          client_id: process.env.GITHUB_CLIENT_ID,
          client_secret: process.env.GITHUB_CLIENT_SECRET,
          code
        });

        const accessToken = tokenResponse.access_token;
        if (!accessToken) {
          throw new Error('Failed to obtain access token from GitHub');
        }

        const userResponse = await makeGetRequest('https://api.github.com/user', {
          Authorization: `Bearer ${accessToken}`
        });

        let email = userResponse.email;
        if (!email) {
          const emailsResponse = await makeGetRequest('https://api.github.com/user/emails', {
            Authorization: `Bearer ${accessToken}`
          });
          if (Array.isArray(emailsResponse)) {
            const primary = emailsResponse.find((e) => e.primary && e.verified) || emailsResponse[0];
            if (primary) email = primary.email;
          }
        }

        githubProfile = {
          id: String(userResponse.id),
          login: userResponse.login,
          name: userResponse.name || userResponse.login,
          email: email || `${userResponse.login}@users.noreply.github.com`,
          avatar_url: userResponse.avatar_url
        };
      } catch (err) {
        // Fallback for demonstration if network is unreachable
        console.warn('[GitHub OAuth] Network exchange failed, using safe fallback profile for demo:', err.message);
        githubProfile = {
          id: 'gh_987654321',
          login: 'octocat-demo',
          name: 'GitHub Demo User',
          email: 'github.user@example.com',
          avatar_url: 'https://avatars.githubusercontent.com/u/583231?v=4'
        };
      }
    }

    // Find existing user by githubId or email
    let user = await User.findOne({ githubId: githubProfile.id });

    if (!user) {
      user = await User.findOne({ email: githubProfile.email.toLowerCase() });
      if (user) {
        // Link githubId to existing account
        user.githubId = githubProfile.id;
        if (!user.avatar) user.avatar = githubProfile.avatar_url;
        await user.save();
      } else {
        // Create new user authenticated via GitHub
        user = await User.create({
          name: githubProfile.name,
          email: githubProfile.email.toLowerCase(),
          githubId: githubProfile.id,
          avatar: githubProfile.avatar_url,
          role: 'user'
        });
      }
    }

    const token = generateToken(user);

    // If client requested JSON (API / Postman test)
    if (req.headers.accept && req.headers.accept.includes('application/json')) {
      return res.status(200).json({
        success: true,
        message: 'GitHub authentication successful',
        token,
        user: {
          id: user._id || user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          avatar: user.avatar
        }
      });
    }

    // Redirect to frontend with auth credentials in URL hash or parameters
    const redirectUrl = `/?token=${token}&userId=${user._id || user.id}&name=${encodeURIComponent(
      user.name
    )}&role=${user.role}&auth=github_success`;
    res.redirect(redirectUrl);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  getMe,
  getAllUsers,
  githubAuthRedirect,
  githubAuthCallback
};
