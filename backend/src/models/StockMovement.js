const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const stockMovementSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true
    },
    variant_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ProductVariant',
      required: true
    },
    performed_by: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    movement_type: {
      type: String,
      enum: [
        'Stock In',
        'Stock Out',
        'Damaged',
        'Adjustment',
        'Sale',
        'Opening Stock',
        'Return',
        'Cancel'
      ],
      required: true
    },
    quantity_delta: {
      type: Number,
      required: true
    },
    reason: {
      type: String,
      default: '',
      trim: true
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'stock_movements'
  }
);

stockMovementSchema.index({ shop_id: 1, created_at: -1 });

module.exports = mongoose.model('StockMovement', stockMovementSchema);
