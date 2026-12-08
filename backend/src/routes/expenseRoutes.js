const express = require('express');
const { addExpense, updateExpense, deleteExpense } = require('../controllers/expenseController');
const { authenticate, requireOwner } = require('../middleware/authMiddleware');

const router = express.Router();

router.use(authenticate, requireOwner);

router.post('/', addExpense);
router.put('/:id', updateExpense);
router.delete('/:id', deleteExpense);

module.exports = router;
