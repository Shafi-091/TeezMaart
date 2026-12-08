const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const productVariantSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true
    },
    product_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true
    },
    sku: {
      type: String,
      required: true,
      trim: true
    },
    size: {
      type: String,
      required: true,
      trim: true
    },
    color: {
      type: String,
      required: true,
      trim: true
    },
    cost_price: {
      type: Number,
      default: 0,
      min: 0
    },
    selling_price: {
      type: Number,
      required: true,
      min: 0
    },
    mrp: {
      type: Number,
      default: null,
      min: 0
    },
    stock_qty: {
      type: Number,
      default: 0
    },
    low_stock_alert_qty: {
      type: Number,
      default: null,
      min: 0
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'product_variants'
  }
);

productVariantSchema.index({ shop_id: 1, sku: 1 }, { unique: true });
productVariantSchema.index({ product_id: 1, size: 1, color: 1 }, { unique: true });
productVariantSchema.index({ shop_id: 1, product_id: 1 });

module.exports = mongoose.model('ProductVariant', productVariantSchema);
