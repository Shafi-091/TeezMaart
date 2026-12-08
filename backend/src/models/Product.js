const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const productSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true
    },
    name: {
      type: String,
      required: [true, 'Product name is required'],
      trim: true
    },
    category: {
      type: String,
      default: 'Oversized T-shirt',
      trim: true
    },
    description: {
      type: String,
      default: '',
      trim: true
    },
    image_url: {
      type: String,
      default: '',
      trim: true
    },
    is_active: {
      type: Boolean,
      default: true
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'products'
  }
);

module.exports = mongoose.model('Product', productSchema);
