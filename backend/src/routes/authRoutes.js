const express = require('express');
const {
  login,
  registerShopOwner,
  getMe,
  updateMe,
  forgotPassword,
  resetPassword
} = require('../controllers/authController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/login', login);
router.post('/register', registerShopOwner);
router.post('/forgot-password', forgotPassword);
router.post('/reset-password', resetPassword);

router.get('/me', authenticate, getMe);
router.patch('/me', authenticate, updateMe);
router.post('/update-password', authenticate, resetPassword);

module.exports = router;
