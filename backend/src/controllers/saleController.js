const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const {
  ShopSettings,
  Customer,
  Product,
  ProductVariant,
  Sale,
  SaleItem,
  StockMovement
} = require('../models');

function round2(n) {
  return Math.round((Number(n) + Number.EPSILON) * 100) / 100;
}

const createPosSale = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const userId = req.user._id;

  const customerId = req.body.customer_id || null;
  const discountPct = Math.min(100, Math.max(0, Number(req.body.discount_percent) || 0));
  const paymentMethod = String(req.body.payment_method || '').trim();
  const items = req.body.items;
  const clientBillKey = req.body.client_bill_key ? String(req.body.client_bill_key).trim() : null;

  if (clientBillKey) {
    const existing = await Sale.findOne({ shop_id: shopId, client_bill_key: clientBillKey });
    if (existing) {
      return res.json({
        sale_id: existing._id.toString(),
        invoice_number: existing.invoice_number,
        total_amount: existing.total_amount
      });
    }
  }

  if (!['UPI', 'Cash', 'Card'].includes(paymentMethod)) {
    throw new ApiError(400, 'Invalid payment method.');
  }

  if (!Array.isArray(items) || items.length === 0) {
    throw new ApiError(400, 'At least one item is required.');
  }

  if (customerId) {
    const custExists = await Customer.exists({ _id: customerId, shop_id: shopId });
    if (!custExists) {
      throw new ApiError(400, 'Customer does not belong to your shop.');
    }
  }

  const settings = await ShopSettings.findOne({ shop_id: shopId });
  if (!settings) {
    throw new ApiError(404, 'Shop settings not found.');
  }

  let grossItems = 0;
  const resolvedItems = [];

  for (const item of items) {
    const qty = Math.floor(Number(item.quantity));
    if (!qty || qty <= 0) {
      throw new ApiError(400, 'Item quantity must be positive.');
    }

    if (!item.variant_id) {
      const unitPrice = round2(item.unit_price);
      if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
        throw new ApiError(400, 'Product price must be greater than zero.');
      }
      const lineTotal = round2(unitPrice * qty);
      grossItems = round2(grossItems + lineTotal);

      resolvedItems.push({
        variant: null,
        productName: String(item.product_name || 'Custom Item').trim() || 'Custom Item',
        variantLabel: String(item.variant_label || 'Manual Price').trim() || 'Manual Price',
        unitPrice,
        qty,
        lineTotal
      });
      continue;
    }

    const variant = await ProductVariant.findOne({ _id: item.variant_id, shop_id: shopId });
    if (!variant) {
      throw new ApiError(404, 'Product variant not found or archived.');
    }

    const product = await Product.findOne({ _id: variant.product_id, shop_id: shopId });
    if (!product || !product.is_active) {
      throw new ApiError(400, 'Product variant not found or archived.');
    }

    if (!settings.allow_negative_stock && variant.stock_qty < qty) {
      throw new ApiError(
        400,
        `Insufficient stock for ${product.name} (${variant.color} / ${variant.size}): ${variant.stock_qty} available`
      );
    }

    const overridePrice = item.unit_price !== undefined ? round2(item.unit_price) : null;
    const unitPrice = overridePrice !== null && Number.isFinite(overridePrice) && overridePrice >= 0
      ? overridePrice
      : variant.selling_price;
    const lineTotal = round2(unitPrice * qty);
    grossItems = round2(grossItems + lineTotal);

    resolvedItems.push({
      variant,
      productName: product.name,
      variantLabel: `${variant.color} · ${variant.size}`,
      unitPrice,
      qty,
      lineTotal
    });
  }

  const discountAmt = round2((grossItems * discountPct) / 100);
  const afterDiscount = Math.max(0, round2(grossItems - discountAmt));
  const taxRate = settings.enable_gst ? Number(settings.tax_rate) || 0 : 0;

  let subtotal = 0;
  let taxAmt = 0;
  let total = 0;

  if (taxRate > 0 && settings.tax_inclusive) {
    total = afterDiscount;
    subtotal = round2(afterDiscount / (1 + taxRate / 100));
    taxAmt = round2(total - subtotal);
  } else {
    subtotal = grossItems;
    taxAmt = round2((afterDiscount * taxRate) / 100);
    total = round2(afterDiscount + taxAmt);
  }

  const salesCount = await Sale.countDocuments({ shop_id: shopId });
  const seq = Math.max(Number(settings.next_invoice_seq) || 1001, salesCount + 1001);
  const invoiceNo = `${settings.invoice_prefix || 'TSM-'}${seq}`;

  settings.next_invoice_seq = seq + 1;
  await settings.save();

  const sale = await Sale.create({
    shop_id: shopId,
    invoice_number: invoiceNo,
    customer_id: customerId || null,
    cashier_user_id: userId,
    subtotal,
    discount_percent: discountPct,
    discount_amount: discountAmt,
    tax_amount: taxAmt,
    total_amount: total,
    payment_method: paymentMethod,
    status: 'Paid',
    client_bill_key: clientBillKey || null
  });

  for (const entry of resolvedItems) {
    await SaleItem.create({
      shop_id: shopId,
      sale_id: sale._id,
      variant_id: entry.variant ? entry.variant._id : null,
      product_name: entry.productName,
      variant_label: entry.variantLabel,
      quantity: entry.qty,
      unit_price: entry.unitPrice,
      line_total: entry.lineTotal
    });

    if (entry.variant) {
      await ProductVariant.updateOne(
        { _id: entry.variant._id, shop_id: shopId },
        { $inc: { stock_qty: -entry.qty } }
      );

      await StockMovement.create({
        shop_id: shopId,
        variant_id: entry.variant._id,
        performed_by: userId,
        movement_type: 'Sale',
        quantity_delta: -entry.qty,
        reason: `POS Bill ${invoiceNo}`
      });
    }
  }

  return res.status(201).json({
    sale_id: sale._id.toString(),
    invoice_number: invoiceNo,
    total_amount: total
  });
});

const processSaleReturn = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const userId = req.user._id;
  const saleId = req.params.id;
  const reason = String(req.body.reason || '').trim();
  const reqItems = req.body.items;

  const sale = await Sale.findOne({ _id: saleId, shop_id: shopId });
  if (!sale) {
    throw new ApiError(404, 'Sale invoice not found.');
  }

  if (!['Paid', 'Returned'].includes(sale.status)) {
    throw new ApiError(400, 'Cancelled or refunded bills cannot be returned.');
  }

  let anyReturned = false;

  if (!Array.isArray(reqItems) || reqItems.length === 0) {
    const saleItems = await SaleItem.find({ sale_id: sale._id, shop_id: shopId });
    for (const item of saleItems) {
      const remaining = item.quantity - item.returned_qty;
      if (remaining > 0) {
        anyReturned = true;
        item.returned_qty = item.quantity;
        await item.save();

        if (item.variant_id) {
          await ProductVariant.updateOne(
            { _id: item.variant_id, shop_id: shopId },
            { $inc: { stock_qty: remaining } }
          );

          await StockMovement.create({
            shop_id: shopId,
            variant_id: item.variant_id,
            performed_by: userId,
            movement_type: 'Return',
            quantity_delta: remaining,
            reason: `${reason || 'Sales return'} (${sale.invoice_number})`
          });
        }
      }
    }
  } else {
    for (const reqItem of reqItems) {
      const retQty = Math.floor(Number(reqItem.quantity) || 0);
      if (retQty <= 0) continue;

      const item = await SaleItem.findOne({
        _id: reqItem.sale_item_id,
        sale_id: sale._id,
        shop_id: shopId
      });
      if (!item) {
        throw new ApiError(404, 'Sale item not found on invoice.');
      }

      const remaining = item.quantity - item.returned_qty;
      if (retQty > remaining) {
        throw new ApiError(400, `Return quantity exceeds remaining quantity (${remaining} left).`);
      }

      anyReturned = true;
      item.returned_qty += retQty;
      await item.save();

      if (item.variant_id) {
        await ProductVariant.updateOne(
          { _id: item.variant_id, shop_id: shopId },
          { $inc: { stock_qty: retQty } }
        );

        await StockMovement.create({
          shop_id: shopId,
          variant_id: item.variant_id,
          performed_by: userId,
          movement_type: 'Return',
          quantity_delta: retQty,
          reason: `${reason || 'Item return'} (${sale.invoice_number})`
        });
      }
    }
  }

  if (!anyReturned) {
    throw new ApiError(400, 'All items on this invoice have already been returned.');
  }

  sale.status = 'Returned';
  await sale.save();

  res.json({ invoice_number: sale.invoice_number });
});

const cancelSale = asyncHandler(async (req, res) => {
  const shopId = req.user.shop_id;
  const userId = req.user._id;
  const saleId = req.params.id;
  const cleanReason = String(req.body.reason || '').trim() || 'Cancelled by owner';

  const sale = await Sale.findOne({ _id: saleId, shop_id: shopId });
  if (!sale) {
    throw new ApiError(404, 'Bill not found in your shop.');
  }

  if (sale.status !== 'Paid') {
    throw new ApiError(400, `Only Paid bills can be cancelled (current status: ${sale.status}).`);
  }

  sale.status = 'Cancelled';
  sale.cancel_reason = cleanReason;
  sale.cancelled_by = userId;
  sale.cancelled_at = new Date();
  await sale.save();

  const saleItems = await SaleItem.find({ sale_id: sale._id, shop_id: shopId });
  for (const item of saleItems) {
    if (!item.variant_id) continue;
    await ProductVariant.updateOne(
      { _id: item.variant_id, shop_id: shopId },
      { $inc: { stock_qty: item.quantity } }
    );

    await StockMovement.create({
      shop_id: shopId,
      variant_id: item.variant_id,
      performed_by: userId,
      movement_type: 'Cancel',
      quantity_delta: item.quantity,
      reason: `Bill cancelled (${sale.invoice_number}): ${cleanReason}`
    });
  }

  res.json({ invoice_number: sale.invoice_number });
});

module.exports = {
  createPosSale,
  processSaleReturn,
  cancelSale
};
