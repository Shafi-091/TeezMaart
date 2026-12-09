const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const saleItemSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true
    },
    sale_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Sale',
      required: true,
      index: true
    },
    variant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: false,
      default: null
    },
    product_name: {
      type: String,
      required: true
    },
    variant_label: {
      type: String,
      required: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    },
    returned_qty: {
      type: Number,
      default: 0,
      min: 0
    },
    unit_price: {
      type: Number,
      required: true,
      min: 0
    },
    line_total: {
      type: Number,
      required: true,
      min: 0
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'sale_items'
  }
);

module.exports = mongoose.model('SaleItem', saleItemSchema);
