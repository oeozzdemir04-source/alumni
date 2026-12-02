const User = require('../models/User');
const MailService = require('../services/MailService');
const { generateToken } = require('../middlewares/auth');

const ApiAuthController = {
  // POST /api/auth/register (Controller -> MailService -> MailtrapProvider)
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

      const mailDelivery = await MailService.sendWelcomeEmail(user);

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
        mail: {
          sent: mailDelivery.ok,
          provider: mailDelivery.provider,
          mode: mailDelivery.mode,
          messageId: mailDelivery.messageId,
        },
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

  // POST /api/auth/forgot-password (Controller -> MailService -> MailtrapProvider)
  async forgotPassword(req, res, next) {
    try {
      const { email } = req.body;
      if (!email) {
        return res.status(400).json({ error: 'Email is required' });
      }

      const result = await User.createPasswordResetToken(email);
      if (result.notFound) {
        return res.status(404).json({ error: 'User with that email was not found' });
      }

      const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const resetUrl = `${baseUrl}/reset-password/${result.token}`;
      const mailDelivery = await MailService.sendPasswordResetEmail(result.user, resetUrl, result.token);

      res.json({
        message: 'Password reset email dispatched',
        resetUrl,
        ...(mailDelivery.mode === 'local-sandbox' ? { resetToken: result.token } : {}),
        mail: {
          sent: mailDelivery.ok,
          provider: mailDelivery.provider,
          mode: mailDelivery.mode,
          messageId: mailDelivery.messageId,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // POST /api/auth/reset-password
  async resetPassword(req, res, next) {
    try {
      const { token, password } = req.body;
      if (!token || !password) {
        return res.status(400).json({ error: 'token and password are required' });
      }

      const result = await User.resetPasswordWithToken(token, password);
      if (result.errors) {
        return res.status(400).json({ errors: result.errors });
      }

      res.json({
        message: 'Password reset successful',
        user: User.sanitize(result.user),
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
