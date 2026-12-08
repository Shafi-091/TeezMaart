(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderStockManagementPage(container) {
    let query = '';
    let levelFilter = 'all';
    let categoryFilter = 'all';
    let logTypeFilter = 'all';

    function openStockActionModal(defaultProductId, defaultType = 'Stock In') {
      const f = TSmart.forms;
      const variants = TSmart.store.products || [];
      if (variants.length === 0) {
        TSmart.utils.showToast('Add a T-shirt product first before updating stock.');
        return;
      }

      const productOptions = variants.map((p) => ({
        value: p.id,
        label: `${p.name} (${p.color} / ${p.size}) — Current: ${p.stock} pcs`
      }));

      const modal = f.openModal({
        title: 'Update Variant Stock',
        submitLabel: 'Save Stock Update',
        bodyHtml: `
          <div class="form-grid">
            ${f.renderSelect({ name: 'productId', label: 'T-Shirt Variant (Color & Size)', value: defaultProductId || productOptions[0]?.value, options: productOptions, required: true, fullWidth: true })}
            ${f.renderSelect({
              name: 'type',
              label: 'Action Type',
              value: defaultType,
              options: [
                { value: 'Stock In', label: 'Add Stock (Stock In)' },
                { value: 'Stock Out', label: 'Reduce Stock (Stock Out)' },
                { value: 'Damaged', label: 'Damaged Stock' },
                { value: 'Adjustment', label: 'Stock Adjustment (Set Exact Count)' }
              ],
              required: true
            })}
            <div class="form-field">
              <label class="form-label" id="stock-qty-label" for="field-qty">Quantity (pcs) <span class="required-mark">*</span></label>
              <input id="field-qty" name="qty" type="number" min="0" class="form-control" value="${defaultType === 'Adjustment' ? 0 : 10}" required />
              <span class="form-hint" id="stock-qty-hint">Enter pieces to add or deduct.</span>
            </div>
            ${f.renderInput({
              name: 'reason',
              label: 'Reason / Note',
              value: defaultType === 'Damaged' ? 'Damaged / defective piece' : defaultType === 'Adjustment' ? 'Physical shelf count' : 'Shop stock update',
              placeholder: 'e.g. New batch arrived, damaged piece, shelf count',
              required: true,
              fullWidth: true
            })}
          </div>
        `,
        async onSubmit(values) {
          try {
            await TSmart.api.adjustVariantStock({
              variantId: values.productId,
              type: values.type,
              qty: Number(values.qty),
              reason: values.reason.trim()
            });
            TSmart.utils.showToast('Stock updated and logged in database.');
            renderOverview();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Stock adjustment failed.');
            return false;
          }
        }
      });

      const typeSelect = modal.root.querySelector('#field-type');
      const variantSelect = modal.root.querySelector('#field-productId');
      const qtyInput = modal.root.querySelector('#field-qty');
      const qtyLabel = modal.root.querySelector('#stock-qty-label');
      const qtyHint = modal.root.querySelector('#stock-qty-hint');
      const reasonInput = modal.root.querySelector('#field-reason');

      function syncFieldCopy() {
        const t = typeSelect.value;
        const selected = variants.find((v) => v.id === variantSelect.value);
        if (t === 'Adjustment') {
          qtyLabel.innerHTML = 'New Counted Stock (pcs) <span class="required-mark">*</span>';
          qtyHint.textContent = `Current stock is ${selected?.stock ?? 0} pcs. Enter exact shelf count.`;
          qtyInput.min = '0';
          qtyInput.value = String(selected?.stock ?? 0);
          reasonInput.value = 'Physical shelf count adjustment';
        } else {
          qtyLabel.innerHTML = 'Quantity (pcs) <span class="required-mark">*</span>';
          qtyHint.textContent =
            t === 'Stock In'
              ? 'Pieces to add to current stock.'
              : t === 'Damaged'
              ? 'Damaged pieces to remove from stock.'
              : 'Pieces to deduct from current stock.';
          qtyInput.min = '1';
          if (Number(qtyInput.value) <= 0) qtyInput.value = '1';
          if (t === 'Damaged') reasonInput.value = 'Damaged / defective piece';
          else if (t === 'Stock Out') reasonInput.value = 'Manual stock out';
          else reasonInput.value = 'Restock arrived';
        }
      }

      typeSelect.addEventListener('change', syncFieldCopy);
      variantSelect.addEventListener('change', syncFieldCopy);
      syncFieldCopy();
    }

    function renderOverview() {
      const variants = TSmart.store.products || [];
      const { getStockStatus, escapeHtml } = TSmart.utils;
      const totalPieces = variants.reduce((s, p) => s + p.stock, 0);
      const lowVariants = variants.filter((p) => getStockStatus(p.stock, p.lowStockAlertQty).key === 'low');
      const outVariants = variants.filter((p) => getStockStatus(p.stock, p.lowStockAlertQty).key === 'out');
      const alertVariants = [...outVariants, ...lowVariants];
      const categories = ['all', ...new Set(variants.map((v) => v.category).filter(Boolean))];

      container.innerHTML = `
        <div class="page-header-row">
          <div>
            <h2 style="font-size:18px;font-weight:650;">Stock Management</h2>
            <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Track stock per size & color, record damaged pieces, and handle quick adjustments.</p>
          </div>
          <div class="page-header-actions">
            <button type="button" class="btn btn-primary btn-sm" id="stock-add-btn">
              <i data-lucide="plus"></i>
              <span>Add Stock</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="stock-reduce-btn">
              <i data-lucide="minus"></i>
              <span>Reduce</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="stock-damaged-btn">
              <i data-lucide="shield-alert"></i>
              <span>Damaged</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="stock-adjust-btn">
              <i data-lucide="sliders-horizontal"></i>
              <span>Adjust</span>
            </button>
          </div>
        </div>

        <section class="kpi-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Total Pieces in Stock</div>
              <div class="kpi-value tabular-nums">${totalPieces} pcs</div>
              <div class="kpi-note">Across ${variants.length} size/color variants</div>
            </div>
            <span class="kpi-icon success"><i data-lucide="boxes"></i></span>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Low Stock Alerts</div>
              <div class="kpi-value tabular-nums">${lowVariants.length}</div>
              <div class="kpi-note">At or below alert limit</div>
            </div>
            <span class="kpi-icon warning"><i data-lucide="alert-triangle"></i></span>
          </div>
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Out of Stock</div>
              <div class="kpi-value tabular-nums">${outVariants.length}</div>
              <div class="kpi-note">0 pieces left</div>
            </div>
            <span class="kpi-icon warning"><i data-lucide="package-x"></i></span>
          </div>
        </section>

        ${
          alertVariants.length > 0
            ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Low-Stock Alerts (${alertVariants.length})</h3>
                <p class="card-subtitle">Variants needing immediate restock</p>
              </div>
            </div>
            <div class="card-body" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:10px;">
              ${alertVariants
                .slice(0, 6)
                .map((v) => {
                  const st = getStockStatus(v.stock, v.lowStockAlertQty);
                  return `
                    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:9px;">
                      <div style="min-width:0;">
                        <div style="font-weight:600;font-size:13px;">${escapeHtml(v.name)}</div>
                        <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(v.color)} / ${escapeHtml(v.size)} · <span class="badge ${st.badge}">${v.stock} left</span></div>
                      </div>
                      <button type="button" class="btn btn-primary btn-sm" data-restock-id="${escapeHtml(v.id)}">Restock</button>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>
        `
            : ''
        }

        <div id="stock-filter-bar"></div>
        <div id="stock-table-wrap"></div>

        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">Stock History</h3>
              <p class="card-subtitle">Audit trail of additions, sales, damaged pieces, and adjustments</p>
            </div>
            <select id="stock-log-type-filter" class="filter-select" aria-label="Filter stock history">
              <option value="all">All Movements</option>
              <option value="Stock In">Stock In</option>
              <option value="Stock Out">Stock Out</option>
              <option value="Damaged">Damaged</option>
              <option value="Adjustment">Adjustment</option>
              <option value="Sale">Sale</option>
              <option value="Return">Return</option>
              <option value="Cancel">Cancel</option>
              <option value="Opening Stock">Opening Stock</option>
            </select>
          </div>
          <div id="stock-logs-wrap"></div>
        </div>
      `;

      TSmart.SearchFilterBar.render(container.querySelector('#stock-filter-bar'), {
        searchPlaceholder: 'Search SKU, T-shirt name, or color...',
        searchValue: query,
        filters: [
          {
            key: 'category',
            label: 'Category',
            value: categoryFilter,
            options: categories.map((c) => ({ value: c, label: c === 'all' ? 'All Categories' : c }))
          },
          {
            key: 'level',
            label: 'Stock Level',
            value: levelFilter,
            options: [
              { value: 'all', label: 'All Levels' },
              { value: 'low', label: 'Low Stock' },
              { value: 'out', label: 'Out of Stock' },
              { value: 'in', label: 'In Stock' }
            ]
          }
        ],
        onChange({ search, filters }) {
          query = search.trim().toLowerCase();
          categoryFilter = filters.category;
          levelFilter = filters.level;
          drawStockTable();
        }
      });

      container.querySelector('#stock-add-btn').addEventListener('click', () => openStockActionModal(null, 'Stock In'));
      container.querySelector('#stock-reduce-btn').addEventListener('click', () => openStockActionModal(null, 'Stock Out'));
      container.querySelector('#stock-damaged-btn').addEventListener('click', () => openStockActionModal(null, 'Damaged'));
      container.querySelector('#stock-adjust-btn').addEventListener('click', () => openStockActionModal(null, 'Adjustment'));

      container.querySelectorAll('[data-restock-id]').forEach((btn) => {
        btn.addEventListener('click', () => openStockActionModal(btn.dataset.restockId, 'Stock In'));
      });

      const logFilter = container.querySelector('#stock-log-type-filter');
      logFilter.value = logTypeFilter;
      logFilter.addEventListener('change', (e) => {
        logTypeFilter = e.target.value;
        drawLogsTable();
      });

      drawStockTable();
      drawLogsTable();
      TSmart.icons.refresh(container);
    }

    function drawStockTable() {
      const { escapeHtml, getStockStatus } = TSmart.utils;
      const filtered = (TSmart.store.products || []).filter((p) => {
        const matchesQuery =
          !query ||
          p.name.toLowerCase().includes(query) ||
          p.sku.toLowerCase().includes(query) ||
          p.color.toLowerCase().includes(query);
        const matchesCat = categoryFilter === 'all' || p.category === categoryFilter;
        const st = getStockStatus(p.stock, p.lowStockAlertQty).key;
        const matchesLevel = levelFilter === 'all' || st === levelFilter;
        return matchesQuery && matchesCat && matchesLevel;
      });

      TSmart.DataTable.render(container.querySelector('#stock-table-wrap'), {
        rows: filtered,
        initialSortKey: 'stock',
        columns: [
          { key: 'sku', label: 'SKU', sortable: true, render: (r) => `<code style="font-weight:600;">${escapeHtml(r.sku)}</code>` },
          {
            key: 'name',
            label: 'T-Shirt',
            sortable: true,
            render: (r) => `
              <div style="font-weight:600;">${escapeHtml(r.name)}</div>
              <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.category)}</div>
            `
          },
          { key: 'size', label: 'Color & Size', render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.color)} / ${escapeHtml(r.size)}</span>` },
          {
            key: 'stock',
            label: 'Current Stock',
            sortable: true,
            render: (r) => {
              const st = getStockStatus(r.stock, r.lowStockAlertQty);
              return `<span class="badge ${st.badge} tabular-nums">${r.stock} pcs · ${st.label}</span>`;
            }
          },
          {
            key: 'lowStockAlertQty',
            label: 'Alert At',
            align: 'center',
            render: (r) => `<span class="tabular-nums">${r.lowStockAlertQty ?? TSmart.store.shop.lowStockThreshold} pcs</span>`
          },
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => `
              <div style="display:inline-flex;gap:6px;">
                <button type="button" class="btn btn-secondary btn-sm" data-row-action="add" data-row-id="${escapeHtml(r.id)}">+ Add</button>
                <button type="button" class="btn btn-secondary btn-sm" data-row-action="adjust" data-row-id="${escapeHtml(r.id)}">Update</button>
              </div>
            `
          }
        ],
        onAction(action, rowId) {
          if (action === 'add') openStockActionModal(rowId, 'Stock In');
          if (action === 'adjust') openStockActionModal(rowId, 'Adjustment');
        }
      });
    }

    function drawLogsTable() {
      const { escapeHtml } = TSmart.utils;
      const wrap = container.querySelector('#stock-logs-wrap');
      const rows = (TSmart.store.stockLogs || []).filter(
        (m) => logTypeFilter === 'all' || m.type === logTypeFilter
      );

      TSmart.DataTable.render(wrap, {
        rows,
        columns: [
          { key: 'date', label: 'Date & Time' },
          {
            key: 'product',
            label: 'T-Shirt Variant',
            render: (r) => `
              <div style="font-weight:550;">${escapeHtml(r.product)}</div>
              <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(r.sku)}</div>
            `
          },
          {
            key: 'type',
            label: 'Type',
            render: (r) => {
              const cls =
                r.type === 'Stock In' || r.type === 'Opening Stock' || r.type === 'Return'
                  ? 'badge-success'
                  : r.type === 'Damaged' || r.type === 'Stock Out'
                  ? 'badge-danger'
                  : r.type === 'Sale'
                  ? 'badge-blue'
                  : 'badge-warning';
              return `<span class="badge ${cls}">${escapeHtml(r.type)}</span>`;
            }
          },
          {
            key: 'qty',
            label: 'Change',
            align: 'right',
            render: (r) => {
              const signed = r.delta !== undefined ? r.delta : r.type === 'Stock In' ? r.qty : -r.qty;
              const prefix = signed > 0 ? '+' : '';
              return `<span class="tabular-nums" style="font-weight:600;color:${signed >= 0 ? 'var(--success)' : 'var(--danger)'};">${prefix}${signed}</span>`;
            }
          },
          { key: 'reason', label: 'Reason' },
          { key: 'performedBy', label: 'By', render: (r) => escapeHtml(r.performedBy || 'Owner') }
        ]
      });
      const nested = wrap.querySelector('.table-card');
      if (nested) {
        nested.style.border = 'none';
        nested.style.boxShadow = 'none';
        nested.style.borderRadius = '0';
      }
    }

    renderOverview();
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.stock = renderStockManagementPage;
})(window);
