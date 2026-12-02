const express = require('express');
const AuthController = require('../controllers/AuthController');
const router = express.Router();

router.get('/register', AuthController.showRegister);
router.post('/register', AuthController.register);

router.get('/login', AuthController.showLogin);
router.post('/login', AuthController.login);

router.get('/forgot-password', AuthController.showForgotPassword);
router.post('/forgot-password', AuthController.forgotPassword);

router.get('/reset-password/:token', AuthController.showResetPassword);
router.post('/reset-password/:token', AuthController.resetPassword);

router.get('/logout', AuthController.logout);
router.post('/logout', AuthController.logout);

module.exports = router;
