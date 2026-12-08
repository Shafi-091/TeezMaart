const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { Product, ProductVariant, SaleItem, StockMovement } = require('../models');

const upsertProductWithVariants = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const userId = req.user._id;

  const productId = req.body.product_id || null;
  const name = String(req.body.name || '').trim();
  const category = String(req.body.category || '').trim() || 'Oversized T-shirt';
  const description = String(req.body.description || '').trim();
  const imageUrl = String(req.body.image_url || '').trim();
  const variants = req.body.variants;

  if (!name) {
    throw new ApiError(400, 'Product name is required.');
  }
  if (!Array.isArray(variants) || variants.length === 0) {
    throw new ApiError(400, 'At least one size/color variant is required.');
  }

  let product;
  if (!productId) {
    product = await Product.create({
      shop_id: shopId,
      name,
      category,
      description,
      image_url: imageUrl,
      is_active: true
    });
  } else {
    product = await Product.findOneAndUpdate(
      { _id: productId, shop_id: shopId },
      { name, category, description, image_url: imageUrl },
      { new: true, runValidators: true }
    );
    if (!product) {
      throw new ApiError(404, 'Product not found in your shop.');
    }
  }

  for (const item of variants) {
    const variantId = item.id || null;
    const sku = String(item.sku || '').trim();
    const size = String(item.size || '').trim();
    const color = String(item.color || '').trim();
    const costPrice = Number(item.cost_price) || 0;
    const sellingPrice = Number(item.selling_price) || 0;
    const mrp = item.mrp !== '' && item.mrp !== null && item.mrp !== undefined ? Number(item.mrp) : null;
    const stockQty = Math.max(0, Math.floor(Number(item.stock_qty) || 0));
    const lowStockAlertQty =
      item.low_stock_alert_qty !== '' && item.low_stock_alert_qty !== null && item.low_stock_alert_qty !== undefined
        ? Math.max(0, Math.floor(Number(item.low_stock_alert_qty)))
        : null;

    if (!sku || !size || !color) {
      throw new ApiError(400, 'SKU, size, and color are required for every variant.');
    }

    if (variantId) {
      await ProductVariant.findOneAndUpdate(
        { _id: variantId, product_id: product._id, shop_id: shopId },
        {
          sku,
          size,
          color,
          cost_price: costPrice,
          selling_price: sellingPrice,
          mrp,
          low_stock_alert_qty: lowStockAlertQty
        },
        { runValidators: true }
      );
    } else {
      const existingCombo = await ProductVariant.findOne({
        product_id: product._id,
        size,
        color
      });

      let savedVariant;
      if (existingCombo) {
        existingCombo.sku = sku;
        existingCombo.cost_price = costPrice;
        existingCombo.selling_price = sellingPrice;
        existingCombo.mrp = mrp;
        existingCombo.low_stock_alert_qty = lowStockAlertQty;
        savedVariant = await existingCombo.save();
      } else {
        savedVariant = await ProductVariant.create({
          shop_id: shopId,
          product_id: product._id,
          sku,
          size,
          color,
          cost_price: costPrice,
          selling_price: sellingPrice,
          mrp,
          stock_qty: stockQty,
          low_stock_alert_qty: lowStockAlertQty
        });

        if (stockQty > 0) {
          const hasMovements = await StockMovement.exists({
            shop_id: shopId,
            variant_id: savedVariant._id
          });
          if (!hasMovements) {
            await StockMovement.create({
              shop_id: shopId,
              variant_id: savedVariant._id,
              performed_by: userId,
              movement_type: 'Opening Stock',
              quantity_delta: stockQty,
              reason: 'Initial product stock'
            });
          }
        }
      }
    }
  }

  res.json({ product_id: product._id.toString() });
});

const deleteOrArchiveProduct = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const productId = req.params.id;
  const archiveOnly = Boolean(req.body?.archive_only);

  const product = await Product.findOne({ _id: productId, shop_id: shopId });
  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  const variants = await ProductVariant.find({ product_id: product._id, shop_id: shopId }).select('_id');
  const variantIds = variants.map((v) => v._id);

  const hasSales = variantIds.length
    ? Boolean(await SaleItem.exists({ shop_id: shopId, variant_id: { $in: variantIds } }))
    : false;

  if (archiveOnly || hasSales) {
    product.is_active = false;
    await product.save();
    return res.json({ result: 'archived' });
  }

  if (variantIds.length > 0) {
    await StockMovement.deleteMany({ shop_id: shopId, variant_id: { $in: variantIds } });
    await ProductVariant.deleteMany({ _id: { $in: variantIds }, shop_id: shopId });
  }
  await Product.deleteOne({ _id: product._id, shop_id: shopId });

  return res.json({ result: 'deleted' });
});

const restoreProduct = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const productId = req.params.id;

  const product = await Product.findOneAndUpdate(
    { _id: productId, shop_id: shopId },
    { is_active: true },
    { new: true }
  );
  if (!product) {
    throw new ApiError(404, 'Product not found.');
  }

  res.json({ ok: true });
});

const adjustVariantStock = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const userId = req.user._id;
  const variantId = req.params.variantId;
  const movementType = String(req.body.movement_type || '').trim();
  const quantity = req.body.quantity !== undefined ? Number(req.body.quantity) : null;
  const reason = String(req.body.reason || '').trim();

  if (!['Stock In', 'Stock Out', 'Damaged', 'Adjustment'].includes(movementType)) {
    throw new ApiError(400, 'Invalid movement type.');
  }

  const variant = await ProductVariant.findOne({ _id: variantId, shop_id: shopId });
  if (!variant) {
    throw new ApiError(404, 'Variant not found in your shop.');
  }

  const currentStock = variant.stock_qty;
  let delta = 0;
  let newStock = currentStock;

  if (movementType === 'Adjustment') {
    if (quantity === null || Number.isNaN(quantity) || quantity < 0) {
      throw new ApiError(400, 'Adjusted stock count cannot be negative.');
    }
    const targetQty = Math.floor(quantity);
    delta = targetQty - currentStock;
    if (delta === 0) {
      return res.json({ stock_qty: currentStock });
    }
    newStock = targetQty;
  } else {
    if (quantity === null || Number.isNaN(quantity) || quantity <= 0) {
      throw new ApiError(400, 'Quantity must be greater than zero.');
    }
    const qtyInt = Math.floor(quantity);
    delta = movementType === 'Stock In' ? qtyInt : -qtyInt;
    newStock = currentStock + delta;
    if (newStock < 0) {
      throw new ApiError(400, `Insufficient stock (current: ${currentStock}).`);
    }
  }

  variant.stock_qty = newStock;
  await variant.save();

  await StockMovement.create({
    shop_id: shopId,
    variant_id: variant._id,
    performed_by: userId,
    movement_type: movementType,
    quantity_delta: delta,
    reason: reason || movementType
  });

  return res.json({ stock_qty: newStock });
});

module.exports = {
  upsertProductWithVariants,
  deleteOrArchiveProduct,
  restoreProduct,
  adjustVariantStock
};
