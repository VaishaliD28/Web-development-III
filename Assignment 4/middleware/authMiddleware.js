const jwt = require('jsonwebtoken');

function extractToken(req) {
  let token = null;

  // 1. Authorization header: "Bearer <token>" or "<token>"
  const authHeader = req.headers['authorization'];
  if (authHeader) {
    if (authHeader.startsWith('Bearer ')) {
      token = authHeader.substring(7).trim();
    } else {
      token = authHeader.trim();
    }
  }

  // 2. x-access-token header
  if (!token && req.headers['x-access-token']) {
    token = req.headers['x-access-token'];
  }

  // 3. Cookie header: "token=<token>"
  if (!token && req.headers['cookie']) {
    const match = req.headers['cookie'].match(/(?:^|;\s*)token=([^;]+)/);
    if (match) {
      token = match[1];
    }
  }

  return token;
}

// Authentication Middleware
function authenticateToken(req, res, next) {
  const token = extractToken(req);

  // Return 403 Forbidden with exact message matching Fig 2 when token is absent
  if (!token) {
    return res.status(403).json({
      message: 'No token provided'
    });
  }

  const secret = process.env.JWT_SECRET || 'supersecretjwtkey12345';

  try {
    const decoded = jwt.verify(token, secret);
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({
      message: 'Invalid or expired token'
    });
  }
}

// Role-Based Access Control (RBAC) Middleware
function authorizeRoles(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Access forbidden: insufficient permissions'
      });
    }
    next();
  };
}

module.exports = {
  authenticateToken,
  authorizeRoles
};
