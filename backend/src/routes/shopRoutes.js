const express = require('express');
const {
  syncAllShopData,
  updateShopProfile,
  updateShopSettings,
  uploadImage
} = require('../controllers/shopController');
const { authenticate, requireOwner } = require('../middleware/authMiddleware');
const { uploadImageMiddleware } = require('../utils/upload');

const router = express.Router();

router.use(authenticate);

router.get('/sync', syncAllShopData);
router.put('/profile', requireOwner, updateShopProfile);
router.put('/settings', requireOwner, updateShopSettings);
router.post('/upload', requireOwner, uploadImageMiddleware.single('file'), uploadImage);

module.exports = router;
