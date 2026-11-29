const User = require('../models/User');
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

  // POST /register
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

      const token = generateToken(user);
      res.cookie('token', token, {
        httpOnly: true,
        maxAge: 7 * 24 * 60 * 60 * 1000,
        sameSite: 'lax',
      });

      res.redirect(303, '/profile');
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
          form: { email },
          returnTo,
        });
      }

      const user = await User.findByEmail(email);
      if (!user || !User.verifyPassword(user, password)) {
        return res.status(401).render('auth/login', {
          title: 'Sign In',
          errors: ['Invalid email address or password.'],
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

  // GET or POST /logout
  logout(req, res) {
    res.clearCookie('token');
    res.redirect(303, '/');
  },
};

module.exports = AuthController;
