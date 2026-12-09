(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  let inFlightSync = null;

  function requireShopContext() {
    const token = TSmart.apiClient.getToken();
    const shopId = TSmart.store.auth.profile?.shop_id;
    if (!token || !shopId) {
      throw new Error('Not authenticated to an active shop.');
    }
    return { shopId, userId: TSmart.store.auth.profile.id };
  }

  function rebuildLowStockNotifications() {
    const { getStockStatus } = TSmart.utils;
    const lowItems = (TSmart.store.products || []).filter(
      (v) => getStockStatus(v.stock, v.lowStockAlertQty).key !== 'in'
    );
    const alerts = lowItems.slice(0, 8).map((v) => ({
      id: `low-${v.id}`,
      title:
        v.stock <= 0
          ? `Out of stock: ${v.name} (${v.color}, ${v.size})`
          : `Low stock: ${v.name} (${v.color}, ${v.size}) — ${v.stock} left`,
      time: `SKU ${v.sku}`,
      type: 'warning',
      unread: true
    }));
    TSmart.store.notifications =
      alerts.length > 0
        ? alerts
        : [
            {
              id: 'ok-1',
              title: 'All T-shirt variants are above low-stock alert levels.',
              time: 'Just now',
              type: 'success',
              unread: false
            }
          ];
    if (TSmart.Layout && typeof TSmart.Layout.renderNotifications === 'function') {
      TSmart.Layout.renderNotifications();
    }
  }

  async function syncAllShopData() {
    if (inFlightSync) return inFlightSync;
    TSmart.store.isSyncing = true;

    inFlightSync = (async () => {
      try {
        requireShopContext();
        const data = await TSmart.apiClient.get('/shop/sync');

        const catalogProducts = (data.products || []).map((p) => {
          const variants = (p.product_variants || []).map((v) => ({
            id: v.id,
            productId: p.id,
            sku: v.sku,
            name: p.name,
            category: p.category,
            description: p.description || '',
            imageUrl: p.image_url || '',
            size: v.size,
            color: v.color,
            costPrice: Number(v.cost_price) || 0,
            sellingPrice: Number(v.selling_price) || 0,
            mrp: v.mrp !== null && v.mrp !== undefined ? Number(v.mrp) : null,
            stock: Number(v.stock_qty) || 0,
            lowStockAlertQty:
              v.low_stock_alert_qty !== null && v.low_stock_alert_qty !== undefined
                ? Number(v.low_stock_alert_qty)
                : null,
            status: p.is_active ? 'Active' : 'Archived'
          }));
          return {
            id: p.id,
            name: p.name,
            category: p.category || 'Oversized T-shirt',
            description: p.description || '',
            imageUrl: p.image_url || '',
            isActive: Boolean(p.is_active),
            createdAt: p.created_at,
            variants,
            totalStock: variants.reduce((sum, v) => sum + v.stock, 0)
          };
        });

        TSmart.store.catalogProducts = catalogProducts;
        TSmart.store.products = catalogProducts.filter((p) => p.isActive).flatMap((p) => p.variants);

        const { localDateIso, formatLocalDateTime } = TSmart.utils;

        const salesByCustomer = {};
        (data.sales || []).forEach((s) => {
          if (!s.customer_id || s.status !== 'Paid') return;
          if (!salesByCustomer[s.customer_id]) {
            salesByCustomer[s.customer_id] = { orders: 0, totalSpent: 0, lastVisit: localDateIso(s.created_at) };
          }
          salesByCustomer[s.customer_id].orders += 1;
          salesByCustomer[s.customer_id].totalSpent += Number(s.total_amount) || 0;
        });

        TSmart.store.customers = (data.customers || []).map((c) => {
          const stats = salesByCustomer[c.id] || {
            orders: 0,
            totalSpent: 0,
            lastVisit: localDateIso(c.created_at)
          };
          return {
            id: c.id,
            name: c.name,
            phone: c.phone || '—',
            address: c.address || '',
            email: c.email || '—',
            tag: c.customer_tag,
            orders: stats.orders,
            totalSpent: stats.totalSpent,
            lastVisit: stats.lastVisit
          };
        });

        if (
          TSmart.store.customers.length > 0 &&
          !TSmart.store.customers.some((c) => c.id === TSmart.store.posCustomerId)
        ) {
          const walkIn = TSmart.store.customers.find((c) => c.tag === 'Walk-in');
          TSmart.store.posCustomerId = walkIn ? walkIn.id : '';
        }

        TSmart.store.sales = (data.sales || []).map((s) => {
          const items = (s.sale_items || []).map((i) => ({
            id: i.id,
            variantId: i.variant_id,
            productName: i.product_name,
            variantLabel: i.variant_label,
            quantity: Number(i.quantity) || 0,
            returnedQty: Number(i.returned_qty) || 0,
            unitPrice: Number(i.unit_price) || 0,
            lineTotal: Number(i.line_total) || 0
          }));
          return {
            id: s.invoice_number,
            dbId: s.id,
            customerId: s.customer_id || null,
            date: formatLocalDateTime(s.created_at),
            isoDate: localDateIso(s.created_at),
            customer: s.customers?.name || 'Walk-in Customer',
            customerPhone: s.customers?.phone || '—',
            itemsCount: items.reduce((sum, i) => sum + i.quantity, 0),
            itemSummary: items.map((i) => `${i.productName} (${i.variantLabel}) x${i.quantity}`).join(', '),
            items,
            subtotal: Number(s.subtotal) || 0,
            discountPercent: Number(s.discount_percent) || 0,
            discountAmount: Number(s.discount_amount) || 0,
            tax: Number(s.tax_amount) || 0,
            total: Number(s.total_amount) || 0,
            payment: s.payment_method,
            status: s.status,
            cancelReason: s.cancel_reason || '',
            cancelledAt: s.cancelled_at ? formatLocalDateTime(s.cancelled_at) : ''
          };
        });

        TSmart.store.stockLogs = (data.stockMovements || []).map((m) => ({
          id: m.id,
          date: formatLocalDateTime(m.created_at),
          sku: m.product_variants?.sku || '',
          product: `${m.product_variants?.products?.name || 'T-Shirt'} (${m.product_variants?.color || ''}, ${m.product_variants?.size || ''})`,
          type: m.movement_type,
          delta: Number(m.quantity_delta) || 0,
          qty: Math.abs(Number(m.quantity_delta) || 0),
          reason: m.reason || '',
          performedBy: m.users?.full_name || 'Staff'
        }));

        TSmart.store.expenses = (data.expenses || []).map((e) => ({
          id: e.id,
          date: e.expense_date,
          title: e.title,
          category: e.category,
          amount: Number(e.amount) || 0,
          payment: e.payment_method,
          notes: e.notes || '—'
        }));

        TSmart.store.staff = data.staff || [];
        rebuildLowStockNotifications();
      } finally {
        TSmart.store.isSyncing = false;
        inFlightSync = null;
      }
    })();

    return inFlightSync;
  }

  async function uploadImageFile(file) {
    if (file && file.size > 5 * 1024 * 1024) {
      throw new Error('Image must be under 5 MB.');
    }
    requireShopContext();
    const formData = new FormData();
    formData.append('file', file);
    const res = await TSmart.apiClient.post('/shop/upload', formData);
    return res?.url || '';
  }

  async function uploadProductImage(file) {
    return uploadImageFile(file);
  }

  async function uploadShopLogo(file) {
    return uploadImageFile(file);
  }

  async function saveProductWithVariants({ productId, name, category, description, imageUrl, variants }) {
    requireShopContext();
    const res = await TSmart.apiClient.post('/products/upsert', {
      product_id: productId || null,
      name,
      category,
      description: description || '',
      image_url: imageUrl || '',
      variants: variants.map((v) => ({
        id: v.id || null,
        sku: v.sku,
        size: v.size,
        color: v.color,
        cost_price: Number(v.costPrice) || 0,
        selling_price: Number(v.sellingPrice) || 0,
        mrp: v.mrp !== '' && v.mrp !== null && v.mrp !== undefined ? Number(v.mrp) : null,
        stock_qty: Math.max(0, Number(v.stock) || 0),
        low_stock_alert_qty:
          v.lowStockAlertQty !== '' && v.lowStockAlertQty !== null && v.lowStockAlertQty !== undefined
            ? Math.max(0, Number(v.lowStockAlertQty))
            : null
      }))
    });
    await syncAllShopData();
    return res?.product_id;
  }

  async function deleteOrArchiveProduct(productId, archiveOnly = false) {
    requireShopContext();
    const res = await TSmart.apiClient.post(`/products/${productId}/delete-or-archive`, {
      archive_only: Boolean(archiveOnly)
    });
    await syncAllShopData();
    return res?.result;
  }

  async function restoreProduct(productId) {
    requireShopContext();
    await TSmart.apiClient.post(`/products/${productId}/restore`, {});
    await syncAllShopData();
  }

  async function createPosSale({ customerId, discountPercent, paymentMethod, items, clientBillKey }) {
    requireShopContext();
    const created = await TSmart.apiClient.post('/sales', {
      customer_id: customerId || null,
      discount_percent: Number(discountPercent) || 0,
      payment_method: paymentMethod,
      items: items.map((i) => ({
        variant_id: i.productId || null,
        quantity: i.qty,
        ...(i.unitPrice !== undefined ? { unit_price: Number(i.unitPrice) } : {}),
        ...(i.productName ? { product_name: i.productName } : {}),
        ...(i.variantLabel ? { variant_label: i.variantLabel } : {})
      })),
      client_bill_key: clientBillKey || null
    });
    await syncAllShopData();
    const matchedSale = TSmart.store.sales.find(
      (s) => s.id === created?.invoice_number || s.dbId === created?.sale_id
    );
    return { rpcResult: created, sale: matchedSale };
  }

  async function processSaleReturn(saleId, reason = 'Customer return', items = null) {
    requireShopContext();
    const res = await TSmart.apiClient.post(`/sales/${saleId}/return`, {
      reason,
      items
    });
    await syncAllShopData();
    return res?.invoice_number;
  }

  async function cancelSale(saleId, reason = 'Cancelled by owner') {
    requireShopContext();
    const res = await TSmart.apiClient.post(`/sales/${saleId}/cancel`, {
      reason
    });
    await syncAllShopData();
    return res?.invoice_number;
  }

  async function adjustVariantStock({ variantId, type, qty, reason }) {
    requireShopContext();
    await TSmart.apiClient.post(`/products/variants/${variantId}/adjust-stock`, {
      movement_type: type,
      quantity: Number(qty),
      reason
    });
    await syncAllShopData();
  }

  async function addCustomer({ name, phone, address, email, tag }) {
    requireShopContext();
    await TSmart.apiClient.post('/customers', {
      name,
      phone: String(phone || '').trim(),
      address: address || '',
      email: email || '',
      customer_tag: tag || 'New'
    });
    await syncAllShopData();
  }

  async function updateCustomer(customerId, { name, phone, address, email, tag }) {
    requireShopContext();
    await TSmart.apiClient.put(`/customers/${customerId}`, {
      name,
      phone: String(phone || '').trim(),
      address: address || '',
      email: email || '',
      customer_tag: tag || 'Regular'
    });
    await syncAllShopData();
  }

  async function addExpense({ title, category, amount, payment, date, notes }) {
    requireShopContext();
    await TSmart.apiClient.post('/expenses', {
      title,
      category,
      amount: Number(amount),
      payment_method: payment,
      expense_date: date,
      notes: notes || ''
    });
    await syncAllShopData();
  }

  async function updateExpense(expenseId, { title, category, amount, payment, date, notes }) {
    requireShopContext();
    await TSmart.apiClient.put(`/expenses/${expenseId}`, {
      title,
      category,
      amount: Number(amount),
      payment_method: payment,
      expense_date: date,
      notes: notes || ''
    });
    await syncAllShopData();
  }

  async function deleteExpense(expenseId) {
    requireShopContext();
    await TSmart.apiClient.del(`/expenses/${expenseId}`);
    await syncAllShopData();
  }

  async function saveShopProfile(values) {
    requireShopContext();
    await TSmart.apiClient.put('/shop/profile', {
      name: values.name,
      phone: values.phone,
      email: values.email,
      address: values.address,
      logo_url: values.logoUrl ?? ''
    });
    await TSmart.auth.loadCurrentSessionProfile();
  }

  async function saveShopSettings(values) {
    requireShopContext();
    const updatePayload = {
      currency: values.currency ?? TSmart.store.shop.currency,
      invoice_prefix: values.invoicePrefix ?? TSmart.store.shop.invoicePrefix,
      next_invoice_seq: Number(values.nextInvoiceSeq) || TSmart.store.shop.nextInvoiceSeq || 1001,
      default_receipt_format: values.defaultReceiptFormat ?? TSmart.store.shop.defaultReceiptFormat ?? '80mm',
      default_discount_percent: Number(values.defaultDiscountPercent ?? TSmart.store.shop.defaultDiscountPercent) || 0,
      tax_rate: Number(values.taxRate ?? TSmart.store.shop.taxRate) || 0,
      low_stock_threshold: Number(values.lowStockThreshold ?? TSmart.store.shop.lowStockThreshold) || 8,
      enable_gst: values.enableGst !== undefined ? Boolean(values.enableGst) : Boolean(TSmart.store.shop.enableGst),
      tax_inclusive:
        values.taxInclusive !== undefined ? Boolean(values.taxInclusive) : Boolean(TSmart.store.shop.taxInclusive),
      tax_mode: values.taxMode ?? TSmart.store.shop.taxMode ?? 'cgst_sgst',
      allow_negative_stock:
        values.allowNegativeStock !== undefined
          ? Boolean(values.allowNegativeStock)
          : Boolean(TSmart.store.shop.allowNegativeStock),
      print_auto_receipt:
        values.printAutoReceipt !== undefined
          ? Boolean(values.printAutoReceipt)
          : Boolean(TSmart.store.shop.printAutoReceipt),
      custom_sizes: values.customSizes ?? TSmart.store.shop.customSizes,
      custom_colors: values.customColors ?? TSmart.store.shop.customColors
    };
    await TSmart.apiClient.put('/shop/settings', updatePayload);
    await TSmart.auth.loadCurrentSessionProfile();
    rebuildLowStockNotifications();
  }

  async function updateProfileName(fullName) {
    requireShopContext();
    await TSmart.apiClient.patch('/auth/me', {
      full_name: String(fullName || '').trim()
    });
    await TSmart.auth.loadCurrentSessionProfile();
  }

  async function manageStaff(payload) {
    requireShopContext();
    const data = await TSmart.apiClient.post('/staff', payload);
    await syncAllShopData();
    return data;
  }

  TSmart.api = {
    syncAllShopData,
    uploadProductImage,
    uploadShopLogo,
    saveProductWithVariants,
    deleteOrArchiveProduct,
    restoreProduct,
    createPosSale,
    processSaleReturn,
    cancelSale,
    adjustVariantStock,
    addCustomer,
    updateCustomer,
    addExpense,
    updateExpense,
    deleteExpense,
    saveShopProfile,
    saveShopSettings,
    updateProfileName,
    manageStaff
  };
})(window);
