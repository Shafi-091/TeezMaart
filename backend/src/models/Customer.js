const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const customerSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Customer name is required'],
      trim: true
    },
    phone: {
      type: String,
      default: '',
      trim: true
    },
    phone_normalized: {
      type: String,
      default: ''
    },
    address: {
      type: String,
      default: '',
      trim: true
    },
    email: {
      type: String,
      default: '',
      trim: true
    },
    customer_tag: {
      type: String,
      enum: ['Walk-in', 'New', 'Regular', 'VIP'],
      default: 'New'
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'customers'
  }
);

customerSchema.pre('save', function normalizePhone(next) {
  this.phone_normalized = String(this.phone || '').replace(/\s+/g, '');
  next();
});

customerSchema.index(
  { shop_id: 1, phone_normalized: 1 },
  {
    unique: true,
    partialFilterExpression: { phone_normalized: { $gt: '' } }
  }
);

module.exports = mongoose.model('Customer', customerSchema);
