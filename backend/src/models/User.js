const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { baseSchemaOptions } = require('./schemaOptions');

const userSchema = new mongoose.Schema(
  {
    shop_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Shop',
      required: true,
      index: true
    },
    full_name: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true
    },
    password_hash: {
      type: String,
      required: true,
      select: false
    },
    role: {
      type: String,
      enum: ['owner', 'cashier'],
      required: true,
      default: 'cashier'
    },
    is_active: {
      type: Boolean,
      default: true
    },
    reset_token: {
      type: String,
      default: null,
      select: false
    },
    reset_token_expires: {
      type: Date,
      default: null,
      select: false
    }
  },
  {
    ...baseSchemaOptions,
    collection: 'users',
    toJSON: {
      ...baseSchemaOptions.toJSON,
      transform(_doc, ret) {
        ret.id = ret._id ? ret._id.toString() : ret.id;
        delete ret._id;
        delete ret.password_hash;
        delete ret.reset_token;
        delete ret.reset_token_expires;
        return ret;
      }
    }
  }
);

userSchema.methods.comparePassword = async function comparePassword(plainPassword) {
  return bcrypt.compare(String(plainPassword || ''), this.password_hash);
};

userSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(String(plainPassword || ''), salt);
};

module.exports = mongoose.model('User', userSchema);
