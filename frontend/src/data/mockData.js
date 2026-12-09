(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  const initialState = {
    auth: {
      session: null,
      profile: null
    },
    isSyncing: false,
    staff: [],
    catalogProducts: [],
    products: [],
    customers: [],
    sales: [],
    stockLogs: [],
    expenses: [],
    notifications: [],
    shop: {
      id: null,
      name: 'T SMART',
      tagline: '',
      phone: '',
      email: '',
      address: '',
      logoUrl: '',
      currency: '₹',
      taxRate: 5,
      invoicePrefix: 'TSM-',
      nextInvoiceSeq: 1001,
      defaultReceiptFormat: '80mm',
      defaultDiscountPercent: 0,
      enableGst: true,
      taxInclusive: false,
      taxMode: 'cgst_sgst',
      lowStockThreshold: 8,
      allowNegativeStock: false,
      printAutoReceipt: false,
      customSizes: ['S', 'M', 'L', 'XL', 'XXL'],
      customColors: ['Black', 'White', 'Navy', 'Gray', 'Olive', 'Sand', 'Maroon']
    },
    user: {
      id: null,
      name: '',
      initials: 'TS',
      role: 'Owner',
      roleKey: 'owner',
      email: ''
    },
    posCart: [],
    heldBills: [],
    posClientBillKey: '',
    posManualPrice: '',
    posDiscount: 0,
    posPayment: 'UPI',
    posCustomerId: ''
  };

  TSmart.store = initialState;

  TSmart.utils = {
    escapeHtml(value) {
      if (value === null || value === undefined) return '';
      return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },
    formatMoney(amount) {
      const symbol = TSmart.store.shop.currency || '₹';
      const num = Number(amount) || 0;
      return `${symbol}${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    },
    localDateIso(input) {
      const d = input ? new Date(input) : new Date();
      if (Number.isNaN(d.getTime())) return '';
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${y}-${m}-${day}`;
    },
    formatLocalDateTime(input) {
      const d = input ? new Date(input) : new Date();
      if (Number.isNaN(d.getTime())) return String(input || '');
      const datePart = TSmart.utils.localDateIso(d);
      const hh = String(d.getHours()).padStart(2, '0');
      const mm = String(d.getMinutes()).padStart(2, '0');
      return `${datePart} ${hh}:${mm}`;
    },
    getStockStatus(qty, customThreshold) {
      const parsedCustom =
        customThreshold !== null && customThreshold !== undefined && customThreshold !== ''
          ? Number(customThreshold)
          : null;
      const threshold =
        parsedCustom !== null && !Number.isNaN(parsedCustom)
          ? parsedCustom
          : Number(TSmart.store.shop.lowStockThreshold) || 8;
      if (qty <= 0) return { label: 'Out of Stock', badge: 'badge-danger', key: 'out' };
      if (qty <= threshold) return { label: 'Low Stock', badge: 'badge-warning', key: 'low' };
      return { label: 'In Stock', badge: 'badge-success', key: 'in' };
    },
    downloadCsv(filename, headers, rows) {
      const escapeCell = (val) => {
        const str = String(val ?? '');
        if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
        return str;
      };
      const csv = [
        headers.map(escapeCell).join(','),
        ...rows.map((row) => row.map(escapeCell).join(','))
      ].join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    },
    showToast(message) {
      const root = document.getElementById('toast-root');
      if (!root) return;
      const el = document.createElement('div');
      el.className = 'toast';
      el.innerHTML = `<i data-lucide="check-circle-2" style="width:16px;height:16px;color:#60A5FA;"></i><span>${TSmart.utils.escapeHtml(message)}</span>`;
      root.appendChild(el);
      TSmart.icons.refresh(el);
      setTimeout(() => {
        el.remove();
      }, 2800);
    }
  };
})(window);
