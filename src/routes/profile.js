const express = require('express');
const ProfileController = require('../controllers/ProfileController');
const { requireAuth } = require('../middlewares/auth');
const router = express.Router();

router.use(requireAuth);

router.get('/', ProfileController.show);
router.post('/', ProfileController.update);

module.exports = router;
