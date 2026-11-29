const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET || 'istanbul-university-mis-alumni-jwt-secret-2026';
const TOKEN_EXPIRY = '7d';

function generateToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role || 'user',
    },
    JWT_SECRET,
    { expiresIn: TOKEN_EXPIRY }
  );
}

function verifyToken(token) {
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch {
    return null;
  }
}

// 1) Authenticate Middleware: populates req.user and res.locals.currentUser
async function authenticate(req, res, next) {
  let token = null;

  // Check HTTP-only cookie first
  if (req.cookies && req.cookies.token) {
    token = req.cookies.token;
  } else if (req.headers.authorization) {
    const parts = req.headers.authorization.split(' ');
    if (parts.length === 2 && parts[0].toLowerCase() === 'bearer') {
      token = parts[1];
    } else {
      token = req.headers.authorization;
    }
  }

  if (!token) {
    req.user = null;
    res.locals.currentUser = null;
    return next();
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    req.user = null;
    res.locals.currentUser = null;
    return next();
  }

  try {
    const user = await User.find(decoded.id);
    if (user) {
      req.user = User.sanitize(user);
      res.locals.currentUser = req.user;
    } else {
      req.user = null;
      res.locals.currentUser = null;
    }
  } catch {
    req.user = null;
    res.locals.currentUser = null;
  }

  next();
}

// 2) Require Authentication
function requireAuth(req, res, next) {
  if (req.user) {
    return next();
  }

  const isApi = req.originalUrl.startsWith('/api') || (req.headers.accept && req.headers.accept.includes('application/json'));
  if (isApi) {
    return res.status(401).json({
      error: 'Unauthorized',
      message: 'You must be logged in to access this resource.',
    });
  }

  return res.redirect('/login?returnTo=' + encodeURIComponent(req.originalUrl || '/'));
}

// 3) Require Admin Role
function requireAdmin(req, res, next) {
  const isApi = req.originalUrl.startsWith('/api') || (req.headers.accept && req.headers.accept.includes('application/json'));

  if (!req.user) {
    if (isApi) {
      return res.status(401).json({
        error: 'Unauthorized',
        message: 'Authentication required.',
      });
    }
    return res.redirect('/login?returnTo=' + encodeURIComponent(req.originalUrl || '/admin'));
  }

  if (req.user.role !== 'admin') {
    if (isApi) {
      return res.status(403).json({
        error: 'Forbidden',
        message: 'Administrator privileges are required to access this resource.',
      });
    }
    return res.status(403).render('404', {
      title: '403 Forbidden',
      message: 'Access Denied',
      reason: 'You do not have administrative privileges to access the Admin Panel.',
      redirectUrl: '/',
    });
  }

  next();
}

module.exports = {
  JWT_SECRET,
  generateToken,
  verifyToken,
  authenticate,
  requireAuth,
  requireAdmin,
};
