const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  Shop,
  ShopSettings,
  Product,
  ProductVariant,
  Customer,
  Sale,
  SaleItem,
  StockMovement,
  User,
  Expense
} = require('../models');

const syncAllShopData = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const isOwner = req.user.role === 'owner';

  const [
    products,
    variants,
    customers,
    sales,
    stockMovements,
    staff,
    expenses
  ] = await Promise.all([
    Product.find({ shop_id: shopId }).sort({ created_at: -1 }),
    ProductVariant.find({ shop_id: shopId }).sort({ created_at: 1 }),
    Customer.find({ shop_id: shopId }).sort({ created_at: -1 }),
    Sale.find({ shop_id: shopId })
      .sort({ created_at: -1 })
      .limit(300)
      .populate('customer_id', 'name phone'),
    StockMovement.find({ shop_id: shopId })
      .sort({ created_at: -1 })
      .limit(150)
      .populate('performed_by', 'full_name')
      .populate({
        path: 'variant_id',
        select: 'sku size color product_id',
        populate: { path: 'product_id', select: 'name' }
      }),
    User.find({ shop_id: shopId }).sort({ created_at: 1 }),
    isOwner ? Expense.find({ shop_id: shopId }).sort({ expense_date: -1, created_at: -1 }) : Promise.resolve([])
  ]);

  const saleIds = sales.map((s) => s._id);
  const saleItems = saleIds.length
    ? await SaleItem.find({ shop_id: shopId, sale_id: { $in: saleIds } })
    : [];

  const variantsByProduct = {};
  variants.forEach((v) => {
    const pid = v.product_id.toString();
    if (!variantsByProduct[pid]) variantsByProduct[pid] = [];
    variantsByProduct[pid].push(v.toJSON());
  });

  const formattedProducts = products.map((p) => {
    const pJson = p.toJSON();
    pJson.product_variants = variantsByProduct[pJson.id] || [];
    return pJson;
  });

  const itemsBySale = {};
  saleItems.forEach((item) => {
    const sid = item.sale_id.toString();
    if (!itemsBySale[sid]) itemsBySale[sid] = [];
    itemsBySale[sid].push(item.toJSON());
  });

  const formattedSales = sales.map((s) => {
    const sJson = s.toJSON();
    const cust = s.customer_id && typeof s.customer_id === 'object' ? s.customer_id : null;
    return {
      ...sJson,
      customer_id: cust ? cust._id.toString() : s.customer_id ? s.customer_id.toString() : null,
      customers: cust ? { name: cust.name, phone: cust.phone } : null,
      sale_items: itemsBySale[sJson.id] || []
    };
  });

  const formattedMovements = stockMovements.map((m) => {
    const mJson = m.toJSON();
    const performer = m.performed_by && typeof m.performed_by === 'object' ? m.performed_by : null;
    const variant = m.variant_id && typeof m.variant_id === 'object' ? m.variant_id : null;
    const prod = variant && variant.product_id && typeof variant.product_id === 'object' ? variant.product_id : null;

    return {
      ...mJson,
      users: performer ? { full_name: performer.full_name } : null,
      product_variants: variant
        ? {
            sku: variant.sku,
            size: variant.size,
            color: variant.color,
            products: prod ? { name: prod.name } : null
          }
        : null
    };
  });

  res.json({
    products: formattedProducts,
    customers: customers.map((c) => c.toJSON()),
    sales: formattedSales,
    stockMovements: formattedMovements,
    staff: staff.map((u) => u.toJSON()),
    expenses: expenses.map((e) => e.toJSON())
  });
});

const updateShopProfile = asyncHandler(async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    throw new ApiError(400, 'Shop name is required.');
  }

  const shop = await Shop.findByIdAndUpdate(
    req.user.shop_id,
    {
      name,
      phone: String(req.body.phone || '').trim(),
      email: String(req.body.email || '').trim(),
      address: String(req.body.address || '').trim(),
      logo_url: String(req.body.logo_url ?? req.body.logoUrl ?? '').trim()
    },
    { new: true, runValidators: true }
  );

  if (!shop) {
    throw new ApiError(404, 'Shop not found.');
  }

  res.json({ shop: shop.toJSON() });
});

const updateShopSettings = asyncHandler(async (req, res) => {
  const existing = await ShopSettings.findOne({ shop_id: req.user.shop_id });
  if (!existing) {
    throw new ApiError(404, 'Shop settings not found.');
  }

  const fields = [
    'tagline',
    'currency',
    'invoice_prefix',
    'next_invoice_seq',
    'default_receipt_format',
    'default_discount_percent',
    'tax_rate',
    'enable_gst',
    'tax_inclusive',
    'tax_mode',
    'low_stock_threshold',
    'allow_negative_stock',
    'print_auto_receipt',
    'custom_sizes',
    'custom_colors'
  ];

  fields.forEach((key) => {
    if (req.body[key] !== undefined) {
      existing[key] = req.body[key];
    }
  });

  await existing.save();
  res.json({ settings: existing.toJSON() });
});

const uploadImage = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'No image file provided.');
  }

  const shopFolder = String(req.user.shop_id);
  const baseUrl = `${req.protocol}://${req.get('host')}`;
  const publicUrl = `${baseUrl}/uploads/${shopFolder}/${req.file.filename}`;

  res.status(201).json({ url: publicUrl });
});

module.exports = {
  syncAllShopData,
  updateShopProfile,
  updateShopSettings,
  uploadImage
};
