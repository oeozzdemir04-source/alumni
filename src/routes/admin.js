const express = require('express');
const AdminController = require('../controllers/AdminController');
const { requireAdmin } = require('../middlewares/auth');
const router = express.Router();

// Apply requireAdmin to all web admin routes
router.use(requireAdmin);

router.get('/', AdminController.index);
router.post('/mail-test', AdminController.sendMailTest);
router.post('/users/:id/role', AdminController.changeRole);
router.post('/users/:id/delete', AdminController.deleteUser);
router.post('/claim-admin', AdminController.claimAdmin);

module.exports = router;
