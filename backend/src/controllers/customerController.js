const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { Customer } = require('../models');

const addCustomer = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const name = String(req.body.name || '').trim();
  const cleanPhone = String(req.body.phone || '').trim();
  const address = String(req.body.address || '').trim();
  const email = String(req.body.email || '').trim();
  const tag = String(req.body.customer_tag || req.body.tag || 'New').trim();

  if (!name) {
    throw new ApiError(400, 'Customer name is required.');
  }

  if (cleanPhone) {
    const normalized = cleanPhone.replace(/\s+/g, '');
    const dup = await Customer.findOne({ shop_id: shopId, phone_normalized: normalized });
    if (dup) {
      throw new ApiError(409, `Customer "${dup.name}" already uses mobile ${cleanPhone}.`);
    }
  }

  const customer = await Customer.create({
    shop_id: shopId,
    name,
    phone: cleanPhone,
    address,
    email,
    customer_tag: tag
  });

  res.status(201).json({ customer: customer.toJSON() });
});

const updateCustomer = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const customerId = req.params.id;
  const name = String(req.body.name || '').trim();
  const cleanPhone = String(req.body.phone || '').trim();
  const address = String(req.body.address || '').trim();
  const email = String(req.body.email || '').trim();
  const tag = String(req.body.customer_tag || req.body.tag || 'Regular').trim();

  if (!name) {
    throw new ApiError(400, 'Customer name is required.');
  }

  const customer = await Customer.findOne({ _id: customerId, shop_id: shopId });
  if (!customer) {
    throw new ApiError(404, 'Customer not found.');
  }

  if (cleanPhone) {
    const normalized = cleanPhone.replace(/\s+/g, '');
    const dup = await Customer.findOne({
      shop_id: shopId,
      phone_normalized: normalized,
      _id: { $ne: customer._id }
    });
    if (dup) {
      throw new ApiError(409, `Another customer "${dup.name}" already uses mobile ${cleanPhone}.`);
    }
  }

  customer.name = name;
  customer.phone = cleanPhone;
  customer.address = address;
  customer.email = email;
  customer.customer_tag = tag;
  await customer.save();

  res.json({ customer: customer.toJSON() });
});

module.exports = {
  addCustomer,
  updateCustomer
};
