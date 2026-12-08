const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const shopSettingsSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      unique: true
    },
    tagline: { type: String, default: '', trim: true },
    currency: { type: String, default: '₹', trim: true },
    invoice_prefix: { type: String, default: 'TSM-', trim: true },
    next_invoice_seq: { type: Number, default: 1001, min: 1 },
    default_receipt_format: {
      type: String,
      enum: ['58mm', '80mm', 'a4'],
      default: '80mm'
    },
    default_discount_percent: { type: Number, default: 0, min: 0, max: 100 },
    tax_rate: { type: Number, default: 5.0, min: 0, max: 100 },
    enable_gst: { type: Boolean, default: true },
    tax_inclusive: { type: Boolean, default: false },
    tax_mode: {
      type: String,
      enum: ['cgst_sgst', 'igst'],
      default: 'cgst_sgst'
    },
    low_stock_threshold: { type: Number, default: 8, min: 0 },
    allow_negative_stock: { type: Boolean, default: false },
    print_auto_receipt: { type: Boolean, default: false },
    custom_sizes: {
      type: [String],
      default: ['S', 'M', 'L', 'XL', 'XXL']
    },
    custom_colors: {
      type: [String],
      default: ['Black', 'White', 'Navy', 'Gray', 'Olive', 'Sand', 'Maroon']
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'shop_settings'
  }
);

module.exports = mongoose.model('ShopSettings', shopSettingsSchema);
