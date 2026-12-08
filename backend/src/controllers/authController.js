const crypto = require('crypto');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signAuthToken } = require('../utils/jwt');
const { Shop, User, ShopSettings, Customer } = require('../models');

async function buildSessionPayload(user) {
  const [shop, settings] = await Promise.all([
    Shop.findById(user.shop_id),
    ShopSettings.findOne({ shop_id: user.shop_id })
  ]);

  return {
    profile: user.toJSON(),
    shop: shop ? shop.toJSON() : null,
    settings: settings ? settings.toJSON() : null
  };
}

const login = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!email || !password) {
    throw new ApiError(400, 'Email and password are required.');
  }

  const user = await User.findOne({ email }).select('+password_hash');
  if (!user) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  if (!user.is_active) {
    throw new ApiError(403, 'Your account has been disabled. Contact the shop owner.');
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signAuthToken(user);
  const payload = await buildSessionPayload(user);

  res.json({
    token,
    ...payload
  });
});

const registerShopOwner = asyncHandler(async (req, res) => {
  const shopName = String(req.body.shopName || req.body.shop_name || '').trim();
  const fullName = String(req.body.fullName || req.body.full_name || '').trim();
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');

  if (!shopName) {
    throw new ApiError(400, 'Shop name is required.');
  }
  if (!fullName) {
    throw new ApiError(400, 'Owner name is required.');
  }
  if (!email) {
    throw new ApiError(400, 'Owner email is required.');
  }
  if (password.length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters.');
  }

  const existingUser = await User.findOne({ email });
  if (existingUser) {
    throw new ApiError(409, 'An account with this email already exists.');
  }

  const password_hash = await User.hashPassword(password);

  const shop = await Shop.create({
    name: shopName,
    email
  });

  const user = await User.create({
    shop_id: shop._id,
    full_name: fullName,
    email,
    password_hash,
    role: 'owner',
    is_active: true
  });

  shop.owner_user_id = user._id;
  await shop.save();

  await ShopSettings.create({ shop_id: shop._id });
  await Customer.create({
    shop_id: shop._id,
    name: 'Walk-in Customer',
    phone: '',
    email: '',
    customer_tag: 'Walk-in'
  });

  const token = signAuthToken(user);
  const payload = await buildSessionPayload(user);

  res.status(201).json({
    token,
    ...payload
  });
});

const getMe = asyncHandler(async (req, res) => {
  const payload = await buildSessionPayload(req.user);
  res.json(payload);
});

const updateMe = asyncHandler(async (req, res) => {
  const fullName = String(req.body.full_name || req.body.fullName || '').trim();
  if (!fullName) {
    throw new ApiError(400, 'Full name is required.');
  }

  req.user.full_name = fullName;
  await req.user.save();

  const payload = await buildSessionPayload(req.user);
  res.json(payload);
});

const forgotPassword = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase();
  if (!email) {
    throw new ApiError(400, 'Email is required.');
  }

  const user = await User.findOne({ email });
  if (user) {
    const rawToken = crypto.randomBytes(24).toString('hex');
    user.reset_token = rawToken;
    user.reset_token_expires = new Date(Date.now() + 60 * 60 * 1000);
    await user.save();
  }

  res.json({
    ok: true,
    message: 'If an account exists for that email, password reset instructions have been prepared.'
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const newPassword = String(req.body.password || '');
  const token = String(req.body.token || '').trim();

  if (newPassword.length < 6) {
    throw new ApiError(400, 'Password must be at least 6 characters.');
  }

  if (req.user) {
    req.user.password_hash = await User.hashPassword(newPassword);
    await req.user.save();
    return res.json({ ok: true, message: 'Password updated.' });
  }

  if (!token) {
    throw new ApiError(400, 'Reset token or active session is required.');
  }

  const user = await User.findOne({
    reset_token: token,
    reset_token_expires: { $gt: new Date() }
  }).select('+reset_token +reset_token_expires');

  if (!user) {
    throw new ApiError(400, 'Invalid or expired reset token.');
  }

  user.password_hash = await User.hashPassword(newPassword);
  user.reset_token = null;
  user.reset_token_expires = null;
  await user.save();

  return res.json({ ok: true, message: 'Password updated.' });
});

module.exports = {
  login,
  registerShopOwner,
  getMe,
  updateMe,
  forgotPassword,
  resetPassword
};
