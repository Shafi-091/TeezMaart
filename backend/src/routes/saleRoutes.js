const express = require('express');
const {
  createPosSale,
  processSaleReturn,
  cancelSale
} = require('../controllers/saleController');
const { authenticate, requireOwner } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate);

router.post('/', createPosSale);
router.post('/:id/return', processSaleReturn);
router.post('/:id/cancel', requireOwner, cancelSale);

module.exports = router;
