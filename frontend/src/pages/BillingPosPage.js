(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function getHeldBillsKey() {
    return `tsmart_held_bills_v1_${TSmart.store.shop.id || 'default'}`;
  }

  function loadHeldBills() {
    try {
      const raw = global.localStorage && localStorage.getItem(getHeldBillsKey());
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveHeldBills(list) {
    TSmart.store.heldBills = list;
    try {
      if (global.localStorage) localStorage.setItem(getHeldBillsKey(), JSON.stringify(list));
    } catch (_) {}
  }

  function generateBillKey() {
    if (global.crypto && typeof global.crypto.randomUUID === 'function') {
      return global.crypto.randomUUID();
    }
    return `bill-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  }

  function renderBillingPosPage(container) {
    let searchQuery = '';
    let categoryFilter = 'all';
    let customerSearch = '';
    let isSubmitting = false;

    if (!TSmart.store.posClientBillKey) {
      TSmart.store.posClientBillKey = generateBillKey();
    }
    TSmart.store.heldBills = loadHeldBills();

    function getCatalogProducts() {
      if (TSmart.store.catalogProducts && TSmart.store.catalogProducts.length > 0) {
        return TSmart.store.catalogProducts.filter((p) => p.isActive);
      }
      const map = new Map();
      (TSmart.store.products || []).forEach((v) => {
        if (v.status === 'Archived') return;
        const key = v.productId || v.name;
        if (!map.has(key)) {
          map.set(key, {
            id: key,
            name: v.name,
            category: v.category,
            imageUrl: v.imageUrl || '',
            variants: [],
            totalStock: 0
          });
        }
        const entry = map.get(key);
        entry.variants.push(v);
        entry.totalStock += Number(v.stock) || 0;
      });
      return Array.from(map.values());
    }

    function addVariantToCart(variant, qtyToAdd = 1) {
      const allowNeg = Boolean(TSmart.store.shop.allowNegativeStock);
      const qty = Math.max(1, Number(qtyToAdd) || 1);
      const existing = TSmart.store.posCart.find((item) => item.productId === variant.id);
      const currentQty = existing ? existing.qty : 0;
      const nextQty = currentQty + qty;

      if (!allowNeg && nextQty > variant.stock) {
        TSmart.utils.showToast(`Only ${variant.stock} pcs available for ${variant.name} (${variant.color} / ${variant.size}).`);
        return false;
      }

      if (existing) {
        existing.qty = nextQty;
      } else {
        TSmart.store.posCart.push({ productId: variant.id, qty });
      }
      drawCart();
      return true;
    }

    function openVariantPicker(product) {
      const { escapeHtml, formatMoney } = TSmart.utils;
      const allowNeg = Boolean(TSmart.store.shop.allowNegativeStock);
      const variants = product.variants || [];
      if (variants.length === 0) return;

      if (variants.length === 1) {
        if (addVariantToCart(variants[0], 1)) {
          TSmart.utils.showToast(`Added ${product.name} (${variants[0].color} / ${variants[0].size})`);
        }
        return;
      }

      const colors = Array.from(new Set(variants.map((v) => v.color)));
      let pickedColor = colors[0];
      const sizesForColor = (c) => variants.filter((v) => v.color === c);
      let pickedSize = sizesForColor(pickedColor)[0]?.size || variants[0].size;

      const modal = TSmart.forms.openModal({
        title: `Select Size & Color · ${product.name}`,
        submitLabel: 'Add to Cart',
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div>
              <div class="form-label" style="margin-bottom:6px;">Color</div>
              <div id="picker-colors" class="chip-group"></div>
            </div>
            <div>
              <div class="form-label" style="margin-bottom:6px;">Size</div>
              <div id="picker-sizes" class="chip-group"></div>
            </div>
            <div style="display:flex;align-items:center;justify-content:space-between;padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--bg-subtle);">
              <div id="picker-variant-info" style="font-size:13px;"></div>
              <div class="form-field" style="width:95px;">
                <label class="form-label" for="picker-qty">Qty</label>
                <input id="picker-qty" name="qty" type="number" min="1" value="1" class="form-control" style="padding:6px 8px;" />
              </div>
            </div>
          </div>
        `,
        onSubmit(values) {
          const match = variants.find((v) => v.color === pickedColor && v.size === pickedSize);
          if (!match) {
            TSmart.utils.showToast('Selected color & size is unavailable.');
            return false;
          }
          const ok = addVariantToCart(match, Number(values.qty) || 1);
          if (!ok) return false;
        }
      });

      const root = modal.root;
      function drawPicker() {
        root.querySelector('#picker-colors').innerHTML = colors
          .map(
            (c) =>
              `<button type="button" class="chip-btn ${c === pickedColor ? 'active' : ''}" data-pick-color="${escapeHtml(c)}">${escapeHtml(c)}</button>`
          )
          .join('');

        const avail = sizesForColor(pickedColor);
        if (!avail.some((v) => v.size === pickedSize)) {
          pickedSize = avail[0]?.size || '';
        }

        root.querySelector('#picker-sizes').innerHTML = avail
          .map((v) => {
            const disabled = !allowNeg && v.stock <= 0;
            return `<button type="button" class="chip-btn ${v.size === pickedSize ? 'active' : ''}" data-pick-size="${escapeHtml(v.size)}" ${disabled ? 'disabled style="opacity:0.45;cursor:not-allowed;"' : ''}>${escapeHtml(v.size)} (${v.stock})</button>`;
          })
          .join('');

        const selected = avail.find((v) => v.size === pickedSize);
        const infoEl = root.querySelector('#picker-variant-info');
        if (selected) {
          infoEl.innerHTML = `
            <div style="font-weight:600;">${escapeHtml(selected.color)} / ${escapeHtml(selected.size)} · ${formatMoney(selected.sellingPrice)}</div>
            <div style="font-size:12px;color:var(--text-muted);">SKU: ${escapeHtml(selected.sku)} · Stock: ${selected.stock} pcs</div>
          `;
        } else {
          infoEl.textContent = 'Select a size';
        }

        root.querySelectorAll('[data-pick-color]').forEach((btn) => {
          btn.addEventListener('click', () => {
            pickedColor = btn.dataset.pickColor;
            drawPicker();
          });
        });
        root.querySelectorAll('[data-pick-size]').forEach((btn) => {
          btn.addEventListener('click', () => {
            pickedSize = btn.dataset.pickSize;
            drawPicker();
          });
        });
      }

      drawPicker();
    }

    function openHeldBillsModal() {
      const { escapeHtml, formatMoney } = TSmart.utils;
      const held = loadHeldBills();
      const body =
        held.length === 0
          ? `<div class="empty-state" style="padding:24px;"><div class="empty-state-title">No held bills</div><div class="empty-state-desc">Press Hold Bill (F8) to pause an active bill.</div></div>`
          : `
            <div style="display:flex;flex-direction:column;gap:10px;">
              ${held
                .map(
                  (hb) => `
                <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:11px 12px;border:1px solid var(--border);border-radius:9px;">
                  <div>
                    <div style="font-weight:600;font-size:13.5px;">${escapeHtml(hb.customerName || 'Walk-in')} · ${hb.items.length} line(s)</div>
                    <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(hb.savedAt)} · Est. ${formatMoney(hb.estimatedTotal)}</div>
                  </div>
                  <div style="display:flex;gap:6px;">
                    <button type="button" class="btn btn-primary btn-sm" data-resume-held="${escapeHtml(hb.id)}">Resume</button>
                    <button type="button" class="btn btn-danger-soft btn-sm" data-drop-held="${escapeHtml(hb.id)}">Discard</button>
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          `;

      const modal = TSmart.forms.openModal({
        title: `Held Bills (${held.length})`,
        cancelLabel: 'Close',
        hideSubmit: true,
        bodyHtml: body
      });

      modal.root.querySelectorAll('[data-resume-held]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = held.find((h) => h.id === btn.dataset.resumeHeld);
          if (!target) return;
          const activeVariantIds = new Set((TSmart.store.products || []).map((v) => v.id));
          const validItems = (target.items || []).filter((it) => activeVariantIds.has(it.productId));
          const heldManualPrice = Number(target.manualPrice) || 0;
          if (validItems.length === 0 && heldManualPrice <= 0) {
            TSmart.utils.showToast('Held bill items are no longer active in catalog.');
            return;
          }
          TSmart.store.posCart = validItems;
          TSmart.store.posManualPrice = heldManualPrice > 0 ? String(heldManualPrice) : '';
          TSmart.store.posCustomerId = target.customerId || TSmart.store.posCustomerId;
          TSmart.store.posDiscount = Number(target.discount) || 0;
          TSmart.store.posPayment = target.payment || 'UPI';
          TSmart.store.posClientBillKey = generateBillKey();
          saveHeldBills(held.filter((h) => h.id !== target.id));
          modal.close();
          container.querySelector('#pos-manual-price-input').value = TSmart.store.posManualPrice;
          container.querySelector('#pos-discount-input').value = String(TSmart.store.posDiscount);
          drawCustomerOptions();
          drawPaymentPills();
          drawCart();
          updateHeldBadge();
          TSmart.utils.showToast('Held bill resumed.');
        });
      });

      modal.root.querySelectorAll('[data-drop-held]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const next = held.filter((h) => h.id !== btn.dataset.dropHeld);
          saveHeldBills(next);
          modal.close();
          updateHeldBadge();
          openHeldBillsModal();
        });
      });
    }

    function updateHeldBadge() {
      const btn = container.querySelector('#pos-resume-btn');
      if (btn) {
        const count = (TSmart.store.heldBills || []).length;
        btn.querySelector('span').textContent = `Resume (${count})`;
      }
    }

    const catalog = getCatalogProducts();
    const categories = ['all', ...new Set(catalog.map((p) => p.category).filter(Boolean))];

    container.innerHTML = `
      <div class="pos-layout">
        <div style="display:flex;flex-direction:column;gap:12px;">
          <div class="filter-bar">
            <div class="filter-controls" style="width:100%;">
              <div class="search-input-wrap" style="max-width:none;">
                <i data-lucide="scan-barcode"></i>
                <input
                  id="pos-search-input"
                  type="search"
                  class="search-input"
                  placeholder="Search T-shirt or scan SKU barcode + Enter (/)"
                />
              </div>
              <span class="kbd-hint">F1 Search · F2 Pay · F8 Hold · F9 Resume</span>
            </div>
          </div>

          <div id="pos-category-chips" class="chip-group"></div>
          <div id="pos-product-grid" class="pos-products-grid"></div>
        </div>

        <aside class="card cart-card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Current Bill</h3>
              <p class="card-subtitle">Fast counter checkout</p>
            </div>
            <div style="display:flex;gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" id="pos-hold-btn" title="Hold bill (F8)">Hold</button>
              <button type="button" class="btn btn-secondary btn-sm" id="pos-resume-btn" title="Resume held bill (F9)"><span>Resume (0)</span></button>
              <button type="button" class="btn btn-ghost btn-sm" id="pos-clear-cart">Clear</button>
            </div>
          </div>

          <div class="card-body" style="display:flex;flex-direction:column;gap:12px;">
            <div class="form-field">
              <div style="display:flex;justify-content:space-between;align-items:center;">
                <label class="form-label" for="pos-customer-select">Customer (Optional)</label>
                <button type="button" class="dropdown-link-btn" id="pos-quick-customer-btn">+ Add Customer</button>
              </div>
              <input id="pos-customer-search" type="search" class="form-control" placeholder="Filter by mobile or name..." style="padding:6px 10px;font-size:12.5px;margin-bottom:6px;" />
              <select id="pos-customer-select" class="form-control"></select>
            </div>

            <div id="pos-cart-items" class="cart-items"></div>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;align-items:end;">
              <div class="form-field">
                <label class="form-label" for="pos-manual-price-input">Product Price (${TSmart.utils.escapeHtml(TSmart.store.shop.currency || '₹')})</label>
                <input id="pos-manual-price-input" type="number" min="0" step="0.01" placeholder="0" class="form-control" value="${TSmart.utils.escapeHtml(TSmart.store.posManualPrice ?? '')}" />
              </div>
              <div class="form-field">
                <label class="form-label" for="pos-discount-input">Discount (%)</label>
                <input id="pos-discount-input" type="number" min="0" max="100" step="0.01" class="form-control" value="${TSmart.store.posDiscount}" />
              </div>
            </div>

            <div>
              <div class="form-label" style="margin-bottom:6px;">Payment</div>
              <div class="payment-pills" id="pos-payment-pills"></div>
            </div>

            <div id="pos-summary" class="summary-rows"></div>

            <button type="button" class="btn btn-primary" id="pos-complete-btn" style="width:100%;padding:10px 14px;">
              <i data-lucide="check-circle-2"></i>
              <span>Complete Billing (F2)</span>
            </button>
          </div>
        </aside>
      </div>
    `;

    function drawCategoryChips() {
      const wrap = container.querySelector('#pos-category-chips');
      const { escapeHtml } = TSmart.utils;
      wrap.innerHTML = categories
        .map(
          (c) =>
            `<button type="button" class="chip-btn ${categoryFilter === c ? 'active' : ''}" data-pos-cat="${escapeHtml(c)}">${escapeHtml(c === 'all' ? 'All T-Shirts' : c)}</button>`
        )
        .join('');
      wrap.querySelectorAll('[data-pos-cat]').forEach((btn) => {
        btn.addEventListener('click', () => {
          categoryFilter = btn.dataset.posCat;
          drawCategoryChips();
          drawProducts();
        });
      });
    }

    function drawCustomerOptions() {
      const select = container.querySelector('#pos-customer-select');
      const { escapeHtml } = TSmart.utils;
      const q = customerSearch.trim().toLowerCase();
      const list = (TSmart.store.customers || []).filter(
        (c) => !q || c.name.toLowerCase().includes(q) || (c.phone || '').toLowerCase().includes(q)
      );

      select.innerHTML =
        `<option value="">Walk-in / No Customer Selected</option>` +
        list
          .map(
            (c) =>
              `<option value="${escapeHtml(c.id)}" ${c.id === TSmart.store.posCustomerId ? 'selected' : ''}>${escapeHtml(c.name)}${c.phone && c.phone !== '—' ? ` (${escapeHtml(c.phone)})` : ''}</option>`
          )
          .join('');
    }

    function drawProducts() {
      const grid = container.querySelector('#pos-product-grid');
      const { escapeHtml, formatMoney } = TSmart.utils;
      const allowNeg = Boolean(TSmart.store.shop.allowNegativeStock);
      const activeCatalog = getCatalogProducts();

      const filtered = activeCatalog.filter((p) => {
        const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
        const matchesSearch =
          !searchQuery ||
          p.name.toLowerCase().includes(searchQuery) ||
          p.category.toLowerCase().includes(searchQuery) ||
          (p.variants || []).some(
            (v) =>
              v.sku.toLowerCase().includes(searchQuery) ||
              v.color.toLowerCase().includes(searchQuery) ||
              v.size.toLowerCase().includes(searchQuery)
          );
        return matchesCat && matchesSearch;
      });

      if (filtered.length === 0) {
        grid.innerHTML = `
          <div class="card empty-state" style="grid-column:1 / -1;">
            <i data-lucide="shirt"></i>
            <div class="empty-state-title">No matching T-shirts</div>
            <div class="empty-state-desc">Try clearing search or category filters.</div>
          </div>
        `;
        TSmart.icons.refresh(grid);
        return;
      }

      grid.innerHTML = filtered
        .map((p) => {
          const prices = (p.variants || []).map((v) => v.sellingPrice);
          const minPrice = prices.length ? Math.min(...prices) : 0;
          const maxPrice = prices.length ? Math.max(...prices) : 0;
          const colorsCount = new Set((p.variants || []).map((v) => v.color)).size;
          const sizesLabel = Array.from(new Set((p.variants || []).map((v) => v.size))).join('/');
          const outOfStock = !allowNeg && p.totalStock <= 0;

          return `
            <button type="button" class="pos-item-card" data-open-product="${escapeHtml(p.id)}" ${outOfStock ? 'disabled' : ''}>
              <div style="display:flex;align-items:center;gap:10px;">
                ${
                  p.imageUrl
                    ? `<img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.name)}" class="pos-card-img" />`
                    : `<div class="product-thumb-fallback" style="width:44px;height:44px;"><i data-lucide="shirt"></i></div>`
                }
                <div style="min-width:0;flex:1;">
                  <div class="pos-item-title">${escapeHtml(p.name)}</div>
                  <div class="pos-item-meta">${escapeHtml(p.category)}</div>
                </div>
              </div>
              <div class="pos-item-meta">${colorsCount} color(s) · ${escapeHtml(sizesLabel)}</div>
              <div class="pos-item-bottom">
                <span class="pos-item-price tabular-nums">${minPrice === maxPrice ? formatMoney(minPrice) : `${formatMoney(minPrice)}+`}</span>
                <span class="badge ${p.totalStock <= 0 ? 'badge-danger' : 'badge-success'} tabular-nums">${p.totalStock} pcs</span>
              </div>
            </button>
          `;
        })
        .join('');

      TSmart.icons.refresh(grid);

      grid.querySelectorAll('[data-open-product]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const prod = activeCatalog.find((x) => x.id === btn.dataset.openProduct);
          if (prod) openVariantPicker(prod);
        });
      });
    }

    function drawPaymentPills() {
      const wrap = container.querySelector('#pos-payment-pills');
      const modes = ['Cash', 'UPI', 'Card'];
      wrap.innerHTML = modes
        .map(
          (m) =>
            `<button type="button" class="payment-pill ${TSmart.store.posPayment === m ? 'active' : ''}" data-pay="${m}">${m}</button>`
        )
        .join('');
      wrap.querySelectorAll('[data-pay]').forEach((btn) => {
        btn.addEventListener('click', () => {
          TSmart.store.posPayment = btn.dataset.pay;
          drawPaymentPills();
        });
      });
    }

    function drawCart() {
      const itemsWrap = container.querySelector('#pos-cart-items');
      const summaryWrap = container.querySelector('#pos-summary');
      const { escapeHtml, formatMoney } = TSmart.utils;
      const allowNeg = Boolean(TSmart.store.shop.allowNegativeStock);
      const cart = TSmart.store.posCart;

      if (cart.length === 0) {
        itemsWrap.innerHTML = `<div style="padding:18px 8px;text-align:center;color:var(--text-muted);font-size:13px;">Cart is empty. Select a T-shirt, scan barcode, or enter Product Price below.</div>`;
      } else {
        itemsWrap.innerHTML = cart
          .map((line) => {
            const p = TSmart.store.products.find((x) => x.id === line.productId);
            if (!p) return '';
            const unitPrice = line.customPrice !== undefined ? Number(line.customPrice) : Number(p.sellingPrice);
            return `
              <div class="cart-line">
                <div style="min-width:0;flex:1;">
                  <div style="font-weight:600;font-size:13px;">${escapeHtml(p.name)}</div>
                  <div style="font-size:11.5px;color:var(--text-muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
                    <span>${escapeHtml(p.color)} · Size ${escapeHtml(p.size)}</span>
                    <input type="number" min="0" step="0.01" value="${unitPrice}" data-price-input="${escapeHtml(p.id)}" title="Edit unit price" style="width:68px;padding:2px 5px;border:1px solid var(--border);border-radius:5px;font-size:11.5px;font-weight:600;" />
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px;">
                  <div class="qty-stepper">
                    <button type="button" data-qty-delta="-1" data-pid="${escapeHtml(p.id)}">-</button>
                    <input type="number" min="1" value="${line.qty}" data-qty-input="${escapeHtml(p.id)}" style="width:36px;text-align:center;border:none;font-size:12.5px;font-weight:600;" />
                    <button type="button" data-qty-delta="1" data-pid="${escapeHtml(p.id)}">+</button>
                  </div>
                  <span class="tabular-nums" style="font-weight:600;min-width:54px;text-align:right;">${formatMoney(unitPrice * line.qty)}</span>
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:4px;" data-remove-pid="${escapeHtml(p.id)}" title="Remove item">
                    <i data-lucide="x" style="width:14px;height:14px;color:var(--danger);"></i>
                  </button>
                </div>
              </div>
            `;
          })
          .join('');
      }

      TSmart.icons.refresh(itemsWrap);

      itemsWrap.querySelectorAll('[data-qty-delta]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const pid = btn.dataset.pid;
          const delta = Number(btn.dataset.qtyDelta);
          const idx = TSmart.store.posCart.findIndex((i) => i.productId === pid);
          if (idx === -1) return;
          const prod = TSmart.store.products.find((p) => p.id === pid);
          const nextQty = TSmart.store.posCart[idx].qty + delta;
          if (nextQty <= 0) {
            TSmart.store.posCart.splice(idx, 1);
          } else if (allowNeg || (prod && nextQty <= prod.stock)) {
            TSmart.store.posCart[idx].qty = nextQty;
          } else {
            TSmart.utils.showToast(`Max available stock is ${prod?.stock ?? 0} pcs`);
          }
          drawCart();
        });
      });

      itemsWrap.querySelectorAll('[data-qty-input]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const pid = inp.dataset.qtyInput;
          const idx = TSmart.store.posCart.findIndex((i) => i.productId === pid);
          if (idx === -1) return;
          const prod = TSmart.store.products.find((p) => p.id === pid);
          const val = Math.max(1, Number(inp.value) || 1);
          if (!allowNeg && prod && val > prod.stock) {
            TSmart.store.posCart[idx].qty = Math.max(1, prod.stock);
            TSmart.utils.showToast(`Adjusted to available stock (${prod.stock} pcs)`);
          } else {
            TSmart.store.posCart[idx].qty = val;
          }
          drawCart();
        });
      });

      itemsWrap.querySelectorAll('[data-price-input]').forEach((inp) => {
        inp.addEventListener('change', () => {
          const pid = inp.dataset.priceInput;
          const idx = TSmart.store.posCart.findIndex((i) => i.productId === pid);
          if (idx === -1) return;
          const val = Math.max(0, Number(inp.value) || 0);
          TSmart.store.posCart[idx].customPrice = val;
          drawCart();
        });
      });

      itemsWrap.querySelectorAll('[data-remove-pid]').forEach((btn) => {
        btn.addEventListener('click', () => {
          TSmart.store.posCart = TSmart.store.posCart.filter((i) => i.productId !== btn.dataset.removePid);
          drawCart();
        });
      });

      const cartItemsTotal = cart.reduce((sum, item) => {
        const p = TSmart.store.products.find((x) => x.id === item.productId);
        if (!p) return sum;
        const unitPrice = item.customPrice !== undefined ? Number(item.customPrice) : Number(p.sellingPrice);
        return sum + unitPrice * item.qty;
      }, 0);
      const manualPrice = Math.max(0, Number(TSmart.store.posManualPrice) || 0);
      const grossItems = Math.round((cartItemsTotal + manualPrice) * 100) / 100;
      const discountPct = Math.min(100, Math.max(0, Number(TSmart.store.posDiscount) || 0));
      const discountAmt = Math.round(grossItems * (discountPct / 100) * 100) / 100;
      const afterDiscount = Math.max(0, Math.round((grossItems - discountAmt) * 100) / 100);
      const taxRate = TSmart.store.shop.enableGst ? Number(TSmart.store.shop.taxRate) || 0 : 0;
      const taxInclusive = Boolean(TSmart.store.shop.taxInclusive);

      let subtotal = grossItems;
      let taxAmt = 0;
      let grandTotal = afterDiscount;

      if (taxRate > 0 && taxInclusive) {
        grandTotal = afterDiscount;
        subtotal = Math.round((afterDiscount / (1 + taxRate / 100)) * 100) / 100;
        taxAmt = Math.round((grandTotal - subtotal) * 100) / 100;
      } else {
        taxAmt = Math.round(((afterDiscount * taxRate) / 100) * 100) / 100;
        grandTotal = Math.round((afterDiscount + taxAmt) * 100) / 100;
      }

      const taxLabel = taxRate > 0 ? `${TSmart.store.shop.taxMode === 'igst' ? 'IGST' : 'CGST+SGST'} (${taxRate}%${taxInclusive ? ' Incl.' : ''})` : 'GST (0%)';

      summaryWrap.innerHTML = `
        <div class="summary-row"><span>Subtotal</span><span class="tabular-nums">${formatMoney(subtotal)}</span></div>
        <div class="summary-row"><span>Discount (${discountPct}%)</span><span class="tabular-nums">-${formatMoney(discountAmt)}</span></div>
        <div class="summary-row"><span>Total After Discount</span><span class="tabular-nums">${formatMoney(afterDiscount)}</span></div>
        <div class="summary-row"><span>${taxLabel}</span><span class="tabular-nums">${formatMoney(taxAmt)}</span></div>
        <div class="summary-row total"><span>Grand Total</span><span class="tabular-nums">${formatMoney(grandTotal)}</span></div>
      `;
    }

    async function completeBilling() {
      if (isSubmitting) return;
      const activeIds = new Set((TSmart.store.products || []).map((p) => p.id));
      TSmart.store.posCart = (TSmart.store.posCart || []).filter((item) => activeIds.has(item.productId));
      const manualPrice = Math.max(0, Number(TSmart.store.posManualPrice) || 0);
      const billItems = TSmart.store.posCart.map((item) => ({
        productId: item.productId,
        qty: item.qty,
        ...(item.customPrice !== undefined ? { unitPrice: item.customPrice } : {})
      }));
      if (manualPrice > 0) {
        billItems.push({
          productId: null,
          qty: 1,
          unitPrice: manualPrice,
          productName: 'Custom Item',
          variantLabel: 'Manual Price'
        });
      }
      if (billItems.length === 0) {
        drawCart();
        TSmart.utils.showToast('Enter a product price or add a T-shirt to complete billing.');
        return;
      }

      isSubmitting = true;
      const btn = container.querySelector('#pos-complete-btn');
      btn.disabled = true;
      btn.querySelector('span').textContent = 'Saving Bill...';

      try {
        const result = await TSmart.api.createPosSale({
          customerId: TSmart.store.posCustomerId || null,
          discountPercent: TSmart.store.posDiscount,
          paymentMethod: TSmart.store.posPayment,
          items: billItems,
          clientBillKey: TSmart.store.posClientBillKey
        });

        TSmart.store.posCart = [];
        TSmart.store.posManualPrice = '';
        TSmart.store.posDiscount = Number(TSmart.store.shop.defaultDiscountPercent) || 0;
        TSmart.store.posClientBillKey = generateBillKey();
        container.querySelector('#pos-manual-price-input').value = '';
        container.querySelector('#pos-discount-input').value = String(TSmart.store.posDiscount);
        drawProducts();
        drawCart();
        TSmart.utils.showToast(`Invoice ${result?.rpcResult?.invoice_number || ''} completed.`);

        if (result?.sale) {
          if (TSmart.store.shop.printAutoReceipt) {
            TSmart.invoice.printFormattedInvoice(result.sale, TSmart.store.shop.defaultReceiptFormat || '80mm');
          } else {
            TSmart.invoice.openInvoiceModal(result.sale);
          }
        }
      } catch (err) {
        TSmart.utils.showToast(err?.message || 'Failed to complete billing.');
      } finally {
        isSubmitting = false;
        btn.disabled = false;
        btn.querySelector('span').textContent = 'Complete Billing (F2)';
      }
    }

    const searchInput = container.querySelector('#pos-search-input');
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim().toLowerCase();
      drawProducts();
    });

    // Barcode scanner / quick SKU Enter support
    searchInput.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter') return;
      const code = searchInput.value.trim().toLowerCase();
      if (!code) return;
      const exactVariant = (TSmart.store.products || []).find((v) => v.sku.toLowerCase() === code);
      if (exactVariant) {
        e.preventDefault();
        if (addVariantToCart(exactVariant, 1)) {
          TSmart.utils.showToast(`Scanned: ${exactVariant.name} (${exactVariant.color}/${exactVariant.size})`);
          searchInput.value = '';
          searchQuery = '';
          drawProducts();
        }
      }
    });

    container.querySelector('#pos-customer-search').addEventListener('input', (e) => {
      customerSearch = e.target.value;
      drawCustomerOptions();
    });

    container.querySelector('#pos-customer-select').addEventListener('change', (e) => {
      TSmart.store.posCustomerId = e.target.value;
    });

    container.querySelector('#pos-quick-customer-btn').addEventListener('click', () => {
      const f = TSmart.forms;
      f.openModal({
        title: 'Quick Add Customer',
        submitLabel: 'Save & Select',
        bodyHtml: `
          <div class="form-grid">
            ${f.renderInput({ name: 'name', label: 'Customer Name', required: true, fullWidth: true })}
            ${f.renderInput({ name: 'phone', label: 'Mobile Number', required: true })}
            ${f.renderInput({ name: 'address', label: 'Address (Optional)' })}
          </div>
        `,
        async onSubmit(values) {
          try {
            await TSmart.api.addCustomer({
              name: values.name.trim(),
              phone: values.phone.trim(),
              address: (values.address || '').trim(),
              tag: 'New'
            });
            const latest = TSmart.store.customers[0];
            if (latest) TSmart.store.posCustomerId = latest.id;
            drawCustomerOptions();
            TSmart.utils.showToast('Customer added.');
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Could not add customer.');
            return false;
          }
        }
      });
    });

    container.querySelector('#pos-manual-price-input').addEventListener('input', (e) => {
      TSmart.store.posManualPrice = e.target.value;
      drawCart();
    });

    container.querySelector('#pos-discount-input').addEventListener('input', (e) => {
      TSmart.store.posDiscount = Number(e.target.value) || 0;
      drawCart();
    });

    container.querySelector('#pos-clear-cart').addEventListener('click', () => {
      TSmart.store.posCart = [];
      TSmart.store.posManualPrice = '';
      TSmart.store.posClientBillKey = generateBillKey();
      container.querySelector('#pos-manual-price-input').value = '';
      drawCart();
    });

    container.querySelector('#pos-hold-btn').addEventListener('click', () => {
      const manualPrice = Math.max(0, Number(TSmart.store.posManualPrice) || 0);
      if (TSmart.store.posCart.length === 0 && manualPrice <= 0) {
        TSmart.utils.showToast('Cart is empty.');
        return;
      }
      const customer = TSmart.store.customers.find((c) => c.id === TSmart.store.posCustomerId);
      const subtotal =
        TSmart.store.posCart.reduce((sum, item) => {
          const p = TSmart.store.products.find((x) => x.id === item.productId);
          if (!p) return sum;
          const unitPrice = item.customPrice !== undefined ? Number(item.customPrice) : Number(p.sellingPrice);
          return sum + unitPrice * item.qty;
        }, 0) + manualPrice;
      const held = loadHeldBills();
      held.unshift({
        id: `hold-${Date.now()}`,
        customerId: TSmart.store.posCustomerId || '',
        customerName: customer?.name || 'Walk-in Customer',
        items: [...TSmart.store.posCart],
        manualPrice,
        discount: TSmart.store.posDiscount,
        payment: TSmart.store.posPayment,
        estimatedTotal: subtotal,
        savedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      });
      saveHeldBills(held);
      TSmart.store.posCart = [];
      TSmart.store.posManualPrice = '';
      TSmart.store.posDiscount = 0;
      TSmart.store.posClientBillKey = generateBillKey();
      container.querySelector('#pos-manual-price-input').value = '';
      container.querySelector('#pos-discount-input').value = '0';
      drawCart();
      updateHeldBadge();
      TSmart.utils.showToast('Bill placed on hold.');
    });

    container.querySelector('#pos-resume-btn').addEventListener('click', openHeldBillsModal);
    container.querySelector('#pos-complete-btn').addEventListener('click', completeBilling);

    // Keyboard shortcuts active while on POS route
    const onKeyDown = (e) => {
      if (!document.body.contains(container)) {
        global.removeEventListener('keydown', onKeyDown);
        return;
      }
      if (e.key === 'F1' || (e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA')) {
        e.preventDefault();
        searchInput.focus();
      } else if (e.key === 'F2' || (e.ctrlKey && e.key === 'Enter')) {
        e.preventDefault();
        completeBilling();
      } else if (e.key === 'F8') {
        e.preventDefault();
        container.querySelector('#pos-hold-btn').click();
      } else if (e.key === 'F9') {
        e.preventDefault();
        openHeldBillsModal();
      }
    };
    global.addEventListener('keydown', onKeyDown);

    drawCategoryChips();
    drawCustomerOptions();
    drawPaymentPills();
    drawProducts();
    drawCart();
    updateHeldBadge();
    TSmart.icons.refresh(container);
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.billing = renderBillingPosPage;
})(window);
