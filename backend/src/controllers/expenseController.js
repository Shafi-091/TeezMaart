const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { Expense } = require('../models');

const addExpense = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const userId = req.user._id;

  const expense = await Expense.create({
    shop_id: shopId,
    recorded_by: userId,
    title: String(req.body.title || '').trim(),
    category: req.body.category,
    amount: Number(req.body.amount),
    payment_method: req.body.payment_method || req.body.payment,
    expense_date: req.body.expense_date || req.body.date,
    notes: String(req.body.notes || '').trim()
  });

  res.status(201).json({ expense: expense.toJSON() });
});

const updateExpense = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const expenseId = req.params.id;

  const expense = await Expense.findOneAndUpdate(
    { _id: expenseId, shop_id: shopId },
    {
      title: String(req.body.title || '').trim(),
      category: req.body.category,
      amount: Number(req.body.amount),
      payment_method: req.body.payment_method || req.body.payment,
      expense_date: req.body.expense_date || req.body.date,
      notes: String(req.body.notes || '').trim()
    },
    { new: true, runValidators: true }
  );

  if (!expense) {
    throw new ApiError(404, 'Expense not found.');
  }

  res.json({ expense: expense.toJSON() });
});

const deleteExpense = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const expenseId = req.params.id;

  const deleted = await Expense.findOneAndDelete({ _id: expenseId, shop_id: shopId });
  if (!deleted) {
    throw new ApiError(404, 'Expense not found.');
  }

  res.json({ ok: true });
});

module.exports = {
  addExpense,
  updateExpense,
  deleteExpense
};
