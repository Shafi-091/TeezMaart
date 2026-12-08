const express = require('express');
const mongoose = require('mongoose');
const authRoutes = require('./authRoutes');
const shopRoutes = require('./shopRoutes');
const productRoutes = require('./productRoutes');
const saleRoutes = require('./saleRoutes');
const customerRoutes = require('./customerRoutes');
const expenseRoutes = require('./expenseRoutes');
const staffRoutes = require('./staffRoutes');

const router = express.Router();

router.get('/health', (_req, res) => {
  const dbState = mongoose.connection.readyState;
  res.json({
    ok: dbState === 1,
    database: dbState === 1 ? 'connected' : 'disconnected'
  });
});

router.use('/auth', authRoutes);
router.use('/shop', shopRoutes);
router.use('/products', productRoutes);
router.use('/sales', saleRoutes);
router.use('/customers', customerRoutes);
router.use('/expenses', expenseRoutes);
router.use('/staff', staffRoutes);

module.exports = router;
