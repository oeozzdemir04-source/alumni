const User = require('../models/User');
const JobPosting = require('../models/JobPosting');

const ProfileController = {
  // GET /profile
  async show(req, res, next) {
    try {
      const user = await User.find(req.user.id);
      if (!user) {
        return res.redirect('/login');
      }

      const myJobs = await JobPosting.all({ user_id: user.id });

      let success = null;
      if (req.query.updated === '1') {
        success = 'Profile updated successfully.';
      } else if (req.query.welcome === '1') {
        success = `Welcome ${user.name}! A confirmation email has been sent to ${user.email}.`;
      }

      res.render('profile/index', {
        title: 'My Profile',
        user: User.sanitize(user),
        myJobs,
        errors: [],
        success,
      });
    } catch (err) {
      next(err);
    }
  },

  // POST /profile
  async update(req, res, next) {
    try {
      const { name, department, graduation_year, password } = req.body;
      const updatePayload = { name, department, graduation_year };
      if (password && password.trim().length > 0) {
        updatePayload.password = password.trim();
      }

      const { user, errors } = await User.partialUpdate(req.user.id, updatePayload);
      if (errors) {
        const myJobs = await JobPosting.all({ user_id: req.user.id });
        return res.status(400).render('profile/index', {
          title: 'My Profile',
          user: { ...req.user, ...updatePayload },
          myJobs,
          errors,
          success: null,
        });
      }

      res.redirect(303, '/profile?updated=1');
    } catch (err) {
      next(err);
    }
  },
};

module.exports = ProfileController;
