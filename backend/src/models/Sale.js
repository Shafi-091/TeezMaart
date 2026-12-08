const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const saleSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true
    },
    invoice_number: {
      type: String,
      required: true,
      trim: true
    },
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null
    },
    cashier_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    subtotal: { type: Number, default: 0, min: 0 },
    discount_percent: { type: Number, default: 0, min: 0, max: 100 },
    discount_amount: { type: Number, default: 0, min: 0 },
    tax_amount: { type: Number, default: 0, min: 0 },
    total_amount: { type: Number, default: 0, min: 0 },
    payment_method: {
      type: String,
      enum: ['UPI', 'Cash', 'Card'],
      required: true
    },
    status: {
      type: String,
      enum: ['Paid', 'Returned', 'Cancelled', 'Refunded'],
      default: 'Paid'
    },
    client_bill_key: {
      type: String,
      default: null
    },
    cancel_reason: {
      type: String,
      default: ''
    },
    cancelled_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    cancelled_at: {
      type: Date,
      default: null
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'sales'
  }
);

saleSchema.index({ shop_id: 1, invoice_number: 1 }, { unique: true });
saleSchema.index({ shop_id: 1, created_at: -1 });
saleSchema.index(
  { shop_id: 1, client_bill_key: 1 },
  {
    unique: true,
    partialFilterExpression: { client_bill_key: { $type: 'string', $gt: '' } }
  }
);

module.exports = mongoose.model('Sale', saleSchema);
