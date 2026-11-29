const User = require('../models/User');
const { generateToken } = require('../middlewares/auth');

const ApiAuthController = {
  // POST /api/auth/register
  async register(req, res, next) {
    try {
      const { name, email, password, graduation_year, department, role } = req.body;
      const { user, errors } = await User.create(
        {
          name,
          email,
          password,
          graduation_year,
          department,
          role: role || 'user',
        },
        { requirePassword: true }
      );

      if (errors) {
        return res.status(400).json({ errors });
      }

      const token = generateToken(user);
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax',
      });

      res.status(201).json({
        message: 'Registration successful',
        token,
        user: User.sanitize(user),
      });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/login
  async login(req, res, next) {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required' });
      }

      const user = await User.findByEmail(email);
      if (!user || !User.verifyPassword(user, password)) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const token = generateToken(user);
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax',
      });

      res.json({
        message: 'Login successful',
        token,
        user: User.sanitize(user),
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /api/auth/me
  async me(req, res) {
    if (!req.user) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Not logged in' });
    }
    res.json({ user: req.user });
  },

  // POST /api/auth/logout
  logout(req, res) {
    res.clearCookie('token');
    res.json({ message: 'Logged out successfully' });
  },
};

module.exports = ApiAuthController;
