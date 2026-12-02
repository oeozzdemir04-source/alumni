const express = require('express');
const ApiUserController = require('../controllers/ApiUserController');
const ApiAnnouncementController = require('../controllers/ApiAnnouncementController');
const ApiJobPostingController = require('../controllers/ApiJobPostingController');
const ApiAuthController = require('../controllers/ApiAuthController');
const AdminController = require('../controllers/AdminController');
const ApiExternalServiceController = require('../controllers/ApiExternalServiceController');
const { requireAuth, requireAdmin } = require('../middlewares/auth');

const router = express.Router();

router.get('/health', (req, res) => res.json({ status: 'ok' }));

// Auth API (Week 07 & Week 08 Mail Integration)
router.post('/auth/register', ApiAuthController.register);
router.post('/auth/login', ApiAuthController.login);
router.post('/auth/forgot-password', ApiAuthController.forgotPassword);
router.post('/auth/reset-password', ApiAuthController.resetPassword);
router.get('/auth/me', requireAuth, ApiAuthController.me);
router.post('/auth/logout', ApiAuthController.logout);

// Admin API (Week 07 & Week 08 Mail Test - protected by requireAdmin)
router.get('/admin/users', requireAdmin, AdminController.apiListUsers);
router.patch('/admin/users/:id/role', requireAdmin, AdminController.apiUpdateRole);
router.delete('/admin/users/:id', requireAdmin, AdminController.apiDeleteUser);
router.post('/admin/mail-test', requireAdmin, AdminController.apiMailTest);

// External Services API (Week 08: Controller -> Service -> Provider)
router.get('/services/status', ApiExternalServiceController.status);
router.get('/services/weather', ApiExternalServiceController.weather);

// Users API
router.post('/users', ApiUserController.create);
router.get('/users', ApiUserController.list);
router.get('/users/:id', ApiUserController.get);
router.put('/users/:id', ApiUserController.replace);
router.patch('/users/:id', ApiUserController.update);
router.delete('/users/:id', ApiUserController.delete);

// Announcements API
router.post('/announcements', ApiAnnouncementController.create);
router.get('/announcements', ApiAnnouncementController.list);
router.get('/announcements/:id', ApiAnnouncementController.get);
router.put('/announcements/:id', ApiAnnouncementController.replace);
router.patch('/announcements/:id', ApiAnnouncementController.update);
router.delete('/announcements/:id', ApiAnnouncementController.delete);

// Job Postings API (Week 06)
router.get('/jobs', ApiJobPostingController.list);
router.post('/jobs', ApiJobPostingController.create);
router.get('/jobs/:id', ApiJobPostingController.get);
router.put('/jobs/:id', ApiJobPostingController.replace);
router.patch('/jobs/:id', ApiJobPostingController.update);
router.delete('/jobs/:id', ApiJobPostingController.delete);

// Nested user jobs endpoint: POST /api/users/:userId/jobs, GET /api/users/:userId/jobs
router.get('/users/:userId/jobs', ApiJobPostingController.listByUser);
router.post('/users/:userId/jobs', ApiJobPostingController.createForUser);

// Route to verify 5xx Guardian & error logging in logs/error.logs
router.get('/test-error', (req, res, next) => {
  next(new Error('Simulated internal server error for 5xx Guardian testing'));
});

module.exports = router;
