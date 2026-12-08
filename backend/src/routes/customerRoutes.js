const express = require('express');
const { addCustomer, updateCustomer } = require('../controllers/customerController');
const { authenticate } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.post('/', addCustomer);
router.put('/:id', updateCustomer);

module.exports = router;
