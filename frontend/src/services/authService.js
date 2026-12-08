(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  const OWNER_ONLY_ROUTES = ['expenses', 'settings', 'stock', 'reports'];

  function initialsFromName(name) {
    return (
      String(name || 'TS')
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || '')
        .join('') || 'TS'
    );
  }

  function applySessionPayload(data) {
    const profile = data?.profile || null;
    const shop = data?.shop || null;
    const settings = data?.settings || null;
    const token = TSmart.apiClient.getToken();

    TSmart.store.auth.session = token ? { access_token: token } : null;
    TSmart.store.auth.profile = profile;

    if (!profile || !profile.is_active) {
      return { session: TSmart.store.auth.session, profile: null };
    }

    if (shop) {
      TSmart.store.shop.id = shop.id;
      TSmart.store.shop.name = shop.name;
      TSmart.store.shop.phone = shop.phone || '';
      TSmart.store.shop.email = shop.email || '';
      TSmart.store.shop.address = shop.address || '';
      TSmart.store.shop.logoUrl = shop.logo_url || '';
      TSmart.store.shop.ownerUserId = shop.owner_user_id;
    }

    if (settings) {
      TSmart.store.shop.tagline = settings.tagline || '';
      TSmart.store.shop.currency = settings.currency || '₹';
      TSmart.store.shop.invoicePrefix = settings.invoice_prefix || 'TSM-';
      TSmart.store.shop.nextInvoiceSeq = Number(settings.next_invoice_seq) || 1001;
      TSmart.store.shop.defaultReceiptFormat = settings.default_receipt_format || '80mm';
      TSmart.store.shop.defaultDiscountPercent = Number(settings.default_discount_percent) || 0;
      TSmart.store.shop.taxRate = Number(settings.tax_rate) || 0;
      TSmart.store.shop.enableGst = Boolean(settings.enable_gst);
      TSmart.store.shop.taxInclusive = Boolean(settings.tax_inclusive);
      TSmart.store.shop.taxMode = settings.tax_mode || 'cgst_sgst';
      TSmart.store.shop.allowNegativeStock = Boolean(settings.allow_negative_stock);
      TSmart.store.shop.lowStockThreshold = Number(settings.low_stock_threshold) || 8;
      TSmart.store.shop.printAutoReceipt = Boolean(settings.print_auto_receipt);
      if (Array.isArray(settings.custom_sizes) && settings.custom_sizes.length > 0) {
        TSmart.store.shop.customSizes = settings.custom_sizes;
      }
      if (Array.isArray(settings.custom_colors) && settings.custom_colors.length > 0) {
        TSmart.store.shop.customColors = settings.custom_colors;
      }
      if (!TSmart.store.posCart.length) {
        TSmart.store.posDiscount = TSmart.store.shop.defaultDiscountPercent;
      }
    }

    TSmart.store.user = {
      id: profile.id,
      name: profile.full_name,
      initials: initialsFromName(profile.full_name),
      role: profile.role === 'owner' ? 'Owner' : 'Cashier',
      roleKey: profile.role,
      email: profile.email
    };

    return { session: TSmart.store.auth.session, profile };
  }

  async function loadCurrentSessionProfile() {
    const token = TSmart.apiClient.getToken();
    if (!token) {
      TSmart.store.auth.session = null;
      TSmart.store.auth.profile = null;
      return null;
    }

    try {
      const data = await TSmart.apiClient.get('/auth/me');
      return applySessionPayload(data);
    } catch (err) {
      if (err.status === 401 || err.status === 403) {
        TSmart.apiClient.setToken('');
        TSmart.store.auth.session = null;
        TSmart.store.auth.profile = null;
        return null;
      }
      throw err;
    }
  }

  async function login(email, password) {
    const data = await TSmart.apiClient.post('/auth/login', {
      email: String(email || '').trim(),
      password: String(password || '')
    });
    TSmart.apiClient.setToken(data.token);
    return applySessionPayload(data);
  }

  async function registerShopOwner({ shopName, fullName, email, password }) {
    const data = await TSmart.apiClient.post('/auth/register', {
      shopName: String(shopName || '').trim(),
      fullName: String(fullName || '').trim(),
      email: String(email || '').trim(),
      password: String(password || '')
    });
    TSmart.apiClient.setToken(data.token);
    applySessionPayload(data);
    return { needsEmailConfirm: false };
  }

  async function logout() {
    TSmart.apiClient.setToken('');
    TSmart.store.auth.session = null;
    TSmart.store.auth.profile = null;
    TSmart.store.catalogProducts = [];
    TSmart.store.products = [];
    TSmart.store.customers = [];
    TSmart.store.sales = [];
    TSmart.store.stockLogs = [];
    TSmart.store.expenses = [];
    TSmart.store.staff = [];
    TSmart.store.notifications = [];
    TSmart.store.posCart = [];
    TSmart.store.posCustomerId = '';
    TSmart.store.posClientBillKey = '';
  }

  async function requestPasswordReset(email) {
    await TSmart.apiClient.post('/auth/forgot-password', {
      email: String(email || '').trim()
    });
  }

  async function updatePassword(newPassword, token) {
    if (token) {
      await TSmart.apiClient.post('/auth/reset-password', {
        password: String(newPassword || ''),
        token
      });
    } else {
      await TSmart.apiClient.post('/auth/update-password', {
        password: String(newPassword || '')
      });
    }
  }

  function isAuthenticated() {
    return Boolean(TSmart.store.auth.session && TSmart.store.auth.profile && TSmart.store.auth.profile.is_active);
  }

  function isOwner() {
    return TSmart.store.auth.profile?.role === 'owner';
  }

  function canAccessRoute(route) {
    if (!isAuthenticated()) return false;
    if (OWNER_ONLY_ROUTES.includes(route) && !isOwner()) return false;
    return true;
  }

  TSmart.auth = {
    OWNER_ONLY_ROUTES,
    loadCurrentSessionProfile,
    login,
    registerShopOwner,
    logout,
    requestPasswordReset,
    updatePassword,
    isAuthenticated,
    isOwner,
    canAccessRoute
  };
})(window);
