const User = require('../models/User');
const MailService = require('../services/MailService');
const { generateToken } = require('../middlewares/auth');

const AuthController = {
  // GET /register
  showRegister(req, res) {
    if (req.user) {
      return res.redirect(req.user.role === 'admin' ? '/admin' : '/profile');
    }
    res.render('auth/register', {
      title: 'Register Alumni Account',
      errors: [],
      form: {},
    });
  },

  // POST /register (Controller -> MailService -> MailtrapProvider)
  async register(req, res, next) {
    try {
      const { name, email, password, graduation_year, department } = req.body;
      const { user, errors } = await User.create(
        {
          name,
          email,
          password,
          graduation_year,
          department,
          role: 'user',
        },
        { requirePassword: true }
      );

      if (errors) {
        return res.status(400).render('auth/register', {
          title: 'Register Alumni Account',
          errors,
          form: req.body,
        });
      }

      // Send Welcome Email via MailService -> MailtrapProvider
      await MailService.sendWelcomeEmail(user);

      const token = generateToken(user);
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax',
      });

      res.redirect(303, '/profile?welcome=1');
    } catch (err) {
      next(err);
    }
  },

  // GET /login
  showLogin(req, res) {
    if (req.user) {
      return res.redirect(req.user.role === 'admin' ? '/admin' : '/profile');
    }
    res.render('auth/login', {
      title: 'Sign In',
      errors: [],
      success: req.query.reset === '1' ? 'Your password has been updated. You can now sign in with your new password.' : null,
      form: {},
      returnTo: req.query.returnTo || '',
    });
  },

  // POST /login
  async login(req, res, next) {
    try {
      const { email, password, returnTo } = req.body;
      if (!email || !password) {
        return res.status(400).render('auth/login', {
          title: 'Sign In',
          errors: ['Please enter both your email and password.'],
          success: null,
          form: { email },
          returnTo,
        });
      }

      const user = await User.findByEmail(email);
      if (!user || !User.verifyPassword(user, password)) {
        return res.status(401).render('auth/login', {
          title: 'Sign In',
          errors: ['Invalid email address or password.'],
          success: null,
          form: { email },
          returnTo,
        });
      }

      const token = generateToken(user);
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax',
      });

      const destination = returnTo && returnTo.startsWith('/') && !returnTo.startsWith('//')
        ? returnTo
        : (user.role === 'admin' ? '/admin' : '/profile');

      res.redirect(303, destination);
    } catch (err) {
      next(err);
    }
  },

  // GET /forgot-password
  showForgotPassword(req, res) {
    res.render('auth/forgot-password', {
      title: 'Reset Password',
      errors: [],
      success: null,
      resetPreviewUrl: null,
      form: {},
    });
  },

  // POST /forgot-password (Controller -> MailService -> MailtrapProvider)
  async forgotPassword(req, res, next) {
    try {
      const email = (req.body.email || '').trim();
      if (!email) {
        return res.status(400).render('auth/forgot-password', {
          title: 'Reset Password',
          errors: ['Please enter your registered email address.'],
          success: null,
          resetPreviewUrl: null,
          form: { email },
        });
      }

      const result = await User.createPasswordResetToken(email);
      if (result.notFound) {
        return res.status(404).render('auth/forgot-password', {
          title: 'Reset Password',
          errors: ['No alumni account was found with that email address.'],
          success: null,
          resetPreviewUrl: null,
          form: { email },
        });
      }

      const baseUrl = process.env.APP_URL || `${req.protocol}://${req.get('host')}`;
      const resetUrl = `${baseUrl}/reset-password/${result.token}`;

      const mailResult = await MailService.sendPasswordResetEmail(result.user, resetUrl, result.token);

      res.render('auth/forgot-password', {
        title: 'Reset Password',
        errors: mailResult.ok ? [] : [`Email delivery warning: ${mailResult.error}`],
        success: `Password reset email has been dispatched to ${result.user.email} via ${mailResult.provider} (${mailResult.mode}).`,
        resetPreviewUrl: mailResult.mode === 'local-sandbox' ? `/reset-password/${result.token}` : null,
        form: { email },
      });
    } catch (err) {
      next(err);
    }
  },

  // GET /reset-password/:token
  async showResetPassword(req, res, next) {
    try {
      const token = req.params.token;
      const user = await User.findByResetToken(token);

      if (!user) {
        return res.status(400).render('auth/reset-password', {
          title: 'Reset Password',
          token,
          validToken: false,
          errors: ['This password reset link is invalid or has expired. Please request a new one.'],
        });
      }

      res.render('auth/reset-password', {
        title: 'Choose New Password',
        token,
        validToken: true,
        userEmail: user.email,
        errors: [],
      });
    } catch (err) {
      next(err);
    }
  },

  // POST /reset-password/:token
  async resetPassword(req, res, next) {
    try {
      const token = req.params.token;
      const { password, confirmPassword } = req.body;

      if (confirmPassword !== undefined && password !== confirmPassword) {
        const user = await User.findByResetToken(token);
        return res.status(400).render('auth/reset-password', {
          title: 'Choose New Password',
          token,
          validToken: !!user,
          userEmail: user ? user.email : '',
          errors: ['Passwords do not match.'],
        });
      }

      const result = await User.resetPasswordWithToken(token, password);
      if (result.errors) {
        return res.status(400).render('auth/reset-password', {
          title: 'Choose New Password',
          token,
          validToken: !result.invalidToken,
          userEmail: '',
          errors: result.errors,
        });
      }

      res.redirect(303, '/login?reset=1');
    } catch (err) {
      next(err);
    }
  },

  // GET or POST /logout
  logout(req, res) {
    res.clearCookie('token');
    res.redirect(303, '/');
  },
};

module.exports = AuthController;
