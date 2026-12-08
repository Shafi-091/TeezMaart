const express = require('express');
const { manageStaff } = require('../controllers/staffController');
const { authenticate, requireOwner } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, requireOwner);

router.post('/', manageStaff);

module.exports = router;
