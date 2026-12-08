const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { User } = require('../models');

const manageStaff = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const { action } = req.body;

  if (action === 'create_cashier') {
    const fullName = String(req.body.full_name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const role = req.body.role === 'owner' ? 'owner' : 'cashier';

    if (!fullName || !email || password.length < 6) {
      throw new ApiError(400, 'Name, valid email, and password (6+ chars) required.');
    }

    const exists = await User.findOne({ email });
    if (exists) {
      throw new ApiError(409, 'An account with this email already exists.');
    }

    const password_hash = await User.hashPassword(password);
    const created = await User.create({
      shop_id: shopId,
      full_name: fullName,
      email,
      password_hash,
      role,
      is_active: true
    });

    return res.status(201).json({ ok: true, user_id: created._id.toString() });
  }

  if (action === 'toggle_active' && req.body.user_id) {
    if (String(req.body.user_id) === req.user._id.toString()) {
      throw new ApiError(400, 'Cannot deactivate your own owner account.');
    }

    const target = await User.findOneAndUpdate(
      { _id: req.body.user_id, shop_id: shopId },
      { is_active: Boolean(req.body.is_active) },
      { new: true }
    );

    if (!target) {
      throw new ApiError(404, 'Staff member not found.');
    }

    return res.json({ ok: true });
  }

  throw new ApiError(400, 'Unsupported action.');
});

module.exports = { manageStaff };
