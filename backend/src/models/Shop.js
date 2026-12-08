const mongoose = require('mongoose');
const { baseSchemaOptions } = require('./schemaOptions');

const shopSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Shop name is required'],
      trim: true
    },
    owner_user_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    phone: {
      type: String,
      default: '',
      trim: true
    },
    email: {
      type: String,
      default: '',
      trim: true
    },
    address: {
      type: String,
      default: '',
      trim: true
    },
    logo_url: {
      type: String,
      default: '',
      trim: true
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'shops'
  }
);

module.exports = mongoose.model('Shop', shopSchema);
