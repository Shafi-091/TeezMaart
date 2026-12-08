const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const expenseSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true
    },
    recorded_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    expense_date: {
      type: String,
      required: true
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true
    },
    category: {
      type: String,
      enum: [
        'Rent',
        'Electricity',
        'Transport',
        'Packaging',
        'Other expenses',
        'Stock Purchase',
        'Utilities',
        'Marketing',
        'Other'
      ],
      required: true
    },
    amount: {
      type: Number,
      required: true,
      min: [0.01, 'Amount must be greater than zero']
    },
    payment_method: {
      type: String,
      enum: ['UPI', 'Cash', 'Card', 'Bank Transfer'],
      required: true
    },
    notes: {
      type: String,
      default: '',
      trim: true
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'expenses'
  }
);

expenseSchema.index({ shop_id: 1, expense_date: -1 });

module.exports = mongoose.model('Expense', expenseSchema);
