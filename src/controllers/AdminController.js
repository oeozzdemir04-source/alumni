const User = require('../models/User');
const Announcement = require('../models/Announcement');
const JobPosting = require('../models/JobPosting');
const { generateToken } = require('../middlewares/auth');

const AdminController = {
  // GET /admin
  async index(req, res, next) {
    try {
      const users = await User.all();
      const announcements = await Announcement.all();
      const jobs = await JobPosting.all();

      const totalAdmins = users.filter((u) => u.role === 'admin').length;
      const totalGraduates = users.filter((u) => u.role !== 'admin').length;

      res.render('admin/index', {
        title: 'Admin Control Center',
        users: users.map(User.sanitize),
        stats: {
          totalUsers: users.length,
          totalAdmins,
          totalGraduates,
          totalAnnouncements: announcements.length,
          totalJobs: jobs.length,
        },
      });
    } catch (err) {
      next(err);
    }
  },

  // POST /admin/users/:id/role
  async changeRole(req, res, next) {
    try {
      const id = req.params.id;
      const role = req.body.role;
      const { user, errors, notFound } = await User.updateRole(id, role);

      if (notFound) {
        return res.status(404).render('404', {
          title: 'User Not Found',
          message: 'Cannot update role',
          reason: `User #${id} was not found.`,
          redirectUrl: '/admin',
        });
      }

      if (errors) {
        return res.redirect(303, '/admin?error=' + encodeURIComponent(errors.join(', ')));
      }

      res.redirect(303, '/admin');
    } catch (err) {
      next(err);
    }
  },

  // POST /admin/users/:id/delete
  async deleteUser(req, res, next) {
    try {
      const id = req.params.id;
      await User.delete(id);
      res.redirect(303, '/admin');
    } catch (err) {
      next(err);
    }
  },

  // POST /admin/claim-admin -> "assign admin role to you" (Whiteboard Item 5)
  async claimAdmin(req, res, next) {
    try {
      if (!req.user) {
        return res.redirect('/login');
      }

      const { user } = await User.updateRole(req.user.id, 'admin');
      if (user) {
        const token = generateToken(user);
        res.cookie('token', token, {
          httpOnly: true,
          maxAge: 7 * 24 * 60 * 60 * 1000,
          sameSite: 'lax',
        });
      }
      res.redirect(303, '/admin');
    } catch (err) {
      next(err);
    }
  },

  // --- API Endpoints ---
  async apiListUsers(req, res, next) {
    try {
      const users = await User.all();
      res.json({
        total: users.length,
        users: users.map(User.sanitize),
      });
    } catch (err) {
      next(err);
    }
  },

  async apiUpdateRole(req, res, next) {
    try {
      const { role } = req.body;
      if (!role) {
        return res.status(400).json({ error: 'role is required' });
      }

      const { user, errors, notFound } = await User.updateRole(req.params.id, role);
      if (notFound) {
        return res.status(404).json({ error: 'User not found' });
      }
      if (errors) {
        return res.status(400).json({ errors });
      }

      res.json({
        message: 'Role updated successfully',
        user: User.sanitize(user),
      });
    } catch (err) {
      next(err);
    }
  },

  async apiDeleteUser(req, res, next) {
    try {
      const ok = await User.delete(req.params.id);
      if (!ok) {
        return res.status(404).json({ error: 'User not found' });
      }
      res.json({ message: 'User deleted successfully' });
    } catch (err) {
      next(err);
    }
  },
};

module.exports = AdminController;
