(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  const PRESET_CATEGORIES = [
    'Oversized T-shirt',
    'Regular Fit T-shirt',
    'Printed T-shirt',
    'Plain Cotton T-shirt',
    'Polo T-shirt'
  ];
  const PRESET_SIZES = ['S', 'M', 'L', 'XL', 'XXL'];
  const PRESET_COLORS = ['Black', 'White', 'Navy', 'Gray', 'Olive', 'Sand', 'Maroon'];

  function makeSkuPart(text, len = 3) {
    return String(text || 'TEE')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, len) || 'TEE';
  }

  function renderProductsPage(container) {
    let query = '';
    let categoryFilter = 'all';
    let statusFilter = 'active';
    const isOwner = TSmart.auth ? TSmart.auth.isOwner() : true;

    function getCatalogRows() {
      if (TSmart.store.catalogProducts && TSmart.store.catalogProducts.length > 0) {
        return TSmart.store.catalogProducts;
      }
      // Group flat fallback products by name if running without live DB sync
      const map = new Map();
      (TSmart.store.products || []).forEach((v) => {
        const key = v.productId || v.name;
        if (!map.has(key)) {
          map.set(key, {
            id: v.productId || key,
            name: v.name,
            category: v.category,
            description: v.description || '',
            imageUrl: v.imageUrl || '',
            isActive: v.status !== 'Archived',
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

    function openDetailsModal(product) {
      const { escapeHtml, formatMoney, getStockStatus } = TSmart.utils;
      const rowsHtml = (product.variants || [])
        .map((v) => {
          const st = getStockStatus(v.stock, v.lowStockAlertQty);
          const alertQty = v.lowStockAlertQty ?? TSmart.store.shop.lowStockThreshold;
          return `
            <tr>
              <td><strong>${escapeHtml(v.color)}</strong> · Size ${escapeHtml(v.size)}</td>
              <td><code>${escapeHtml(v.sku)}</code></td>
              <td class="tabular-nums">${formatMoney(v.costPrice)}</td>
              <td class="tabular-nums"><strong>${formatMoney(v.sellingPrice)}</strong></td>
              <td class="tabular-nums">${v.mrp ? formatMoney(v.mrp) : '—'}</td>
              <td class="tabular-nums"><span class="badge ${st.badge}">${v.stock} pcs</span></td>
              <td class="tabular-nums">${alertQty} pcs</td>
            </tr>
          `;
        })
        .join('');

      TSmart.forms.openModal({
        title: product.name,
        size: 'lg',
        cancelLabel: 'Close',
        hideSubmit: true,
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div style="display:flex;gap:16px;align-items:flex-start;flex-wrap:wrap;">
              ${
                product.imageUrl
                  ? `<img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.name)}" style="width:92px;height:92px;border-radius:10px;object-fit:cover;border:1px solid var(--border);" />`
                  : `<div class="product-thumb-fallback" style="width:92px;height:92px;border-radius:10px;"><i data-lucide="shirt" style="width:32px;height:32px;"></i></div>`
              }
              <div style="flex:1;min-width:220px;">
                <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                  <span class="badge badge-blue">${escapeHtml(product.category)}</span>
                  <span class="badge ${product.isActive ? 'badge-success' : 'badge-neutral'}">${product.isActive ? 'Active' : 'Archived'}</span>
                  <span class="badge badge-neutral tabular-nums">${product.totalStock} total pcs</span>
                </div>
                <p style="font-size:13px;color:var(--text-secondary);margin-top:8px;">
                  ${escapeHtml(product.description || 'No description added.')}
                </p>
              </div>
            </div>

            <div>
              <div style="font-weight:600;font-size:13.5px;margin-bottom:8px;">Variant Stock & Pricing (${product.variants.length})</div>
              <div style="overflow-x:auto;border:1px solid var(--border);border-radius:8px;">
                <table class="variant-matrix-table">
                  <thead>
                    <tr>
                      <th>Color / Size</th>
                      <th>SKU</th>
                      <th>Cost</th>
                      <th>Selling</th>
                      <th>MRP</th>
                      <th>Stock</th>
                      <th>Alert At</th>
                    </tr>
                  </thead>
                  <tbody>${rowsHtml}</tbody>
                </table>
              </div>
            </div>
          </div>
        `
      });
    }

    function openDeleteArchiveModal(product) {
      const { escapeHtml } = TSmart.utils;
      TSmart.forms.openModal({
        title: `Archive or Delete "${product.name}"`,
        submitLabel: 'Confirm',
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:12px;font-size:13.5px;">
            <p style="color:var(--text-secondary);">
              Choose whether to archive this T-shirt (keeps past sales receipts intact) or permanently delete it (allowed if it has no past sales).
            </p>
            <label style="display:flex;align-items:flex-start;gap:9px;padding:10px;border:1px solid var(--border);border-radius:8px;cursor:pointer;">
              <input type="radio" name="removeMode" value="archive" checked style="margin-top:3px;" />
              <span>
                <strong>Archive Product</strong><br />
                <span style="font-size:12px;color:var(--text-muted);">Hides from Billing / POS and active catalog, preserves sales history.</span>
              </span>
            </label>
            <label style="display:flex;align-items:flex-start;gap:9px;padding:10px;border:1px solid var(--border);border-radius:8px;cursor:pointer;">
              <input type="radio" name="removeMode" value="delete" style="margin-top:3px;" />
              <span>
                <strong>Delete Permanently</strong><br />
                <span style="font-size:12px;color:var(--text-muted);">Removes product and variants permanently (automatically archives if billed before).</span>
              </span>
            </label>
          </div>
        `,
        async onSubmit(values) {
          const archiveOnly = values.removeMode !== 'delete';
          try {
            const result = await TSmart.api.deleteOrArchiveProduct(product.id, archiveOnly);
            TSmart.utils.showToast(
              result === 'deleted'
                ? `${product.name} deleted.`
                : `${product.name} archived.`
            );
            drawPage();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Could not update product.');
            return false;
          }
        }
      });
    }

    function openProductEditorModal(existingProduct) {
      const { escapeHtml } = TSmart.utils;
      const isEdit = Boolean(existingProduct);
      const baseName = existingProduct?.name || '';
      const existingCategory = existingProduct?.category || PRESET_CATEGORIES[0];
      const existingVariants = existingProduct?.variants || [];

      const customCategories = Array.from(
        new Set([...PRESET_CATEGORIES, ...getCatalogRows().map((p) => p.category).filter(Boolean)])
      );

      const defaultSizes = TSmart.store.shop.customSizes && TSmart.store.shop.customSizes.length
        ? TSmart.store.shop.customSizes
        : PRESET_SIZES;
      const defaultColors = TSmart.store.shop.customColors && TSmart.store.shop.customColors.length
        ? TSmart.store.shop.customColors
        : PRESET_COLORS;

      let availableSizes = Array.from(new Set([...defaultSizes, ...existingVariants.map((v) => v.size)]));
      let availableColors = Array.from(new Set([...defaultColors, ...existingVariants.map((v) => v.color)]));

      let selectedSizes = existingVariants.length
        ? Array.from(new Set(existingVariants.map((v) => v.size)))
        : ['M', 'L'];
      let selectedColors = existingVariants.length
        ? Array.from(new Set(existingVariants.map((v) => v.color)))
        : ['Black', 'White'];

      let defaults = {
        costPrice: existingVariants[0]?.costPrice ?? 250,
        sellingPrice: existingVariants[0]?.sellingPrice ?? 699,
        mrp: existingVariants[0]?.mrp ?? 899,
        stock: 10,
        lowStockAlertQty: existingVariants[0]?.lowStockAlertQty ?? TSmart.store.shop.lowStockThreshold ?? 8
      };

      // Keyed by `${color}__${size}`
      const matrixMap = new Map();
      existingVariants.forEach((v) => {
        matrixMap.set(`${v.color}__${v.size}`, {
          id: v.id,
          color: v.color,
          size: v.size,
          sku: v.sku,
          costPrice: v.costPrice,
          sellingPrice: v.sellingPrice,
          mrp: v.mrp ?? '',
          stock: v.stock,
          lowStockAlertQty: v.lowStockAlertQty ?? ''
        });
      });

      let pendingImageFile = null;
      let currentImageUrl = existingProduct?.imageUrl || '';

      const modal = TSmart.forms.openModal({
        title: isEdit ? `Edit Product · ${existingProduct.name}` : 'Add New T-Shirt Product',
        size: 'xl',
        submitLabel: isEdit ? 'Save Changes' : 'Save Product & Variants',
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:16px;">
            <div class="form-grid">
              <div class="form-field">
                <label class="form-label" for="prod-name-input">Product Name <span class="required-mark">*</span></label>
                <input id="prod-name-input" name="name" class="form-control" value="${escapeHtml(baseName)}" placeholder="e.g. Oversized T-shirt" required />
              </div>

              <div class="form-field">
                <label class="form-label" for="prod-cat-select">Category <span class="required-mark">*</span></label>
                <div style="display:flex;gap:6px;">
                  <select id="prod-cat-select" name="category" class="form-control">
                    ${customCategories
                      .map((c) => `<option value="${escapeHtml(c)}" ${c === existingCategory ? 'selected' : ''}>${escapeHtml(c)}</option>`)
                      .join('')}
                  </select>
                  <button type="button" class="btn btn-secondary btn-sm" id="add-custom-cat-btn" title="Add custom category">+ Custom</button>
                </div>
              </div>

              <div class="form-field full-width">
                <label class="form-label">Product Image</label>
                <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                  <div id="prod-img-preview-wrap">
                    ${
                      currentImageUrl
                        ? `<img src="${escapeHtml(currentImageUrl)}" alt="Preview" class="product-thumb" style="width:56px;height:56px;" />`
                        : `<div class="product-thumb-fallback" style="width:56px;height:56px;"><i data-lucide="image"></i></div>`
                    }
                  </div>
                  <input type="file" id="prod-img-file" accept="image/*" class="form-control" style="max-width:300px;" />
                  <span class="form-hint">PNG/JPG/WebP uploaded securely to shop storage.</span>
                </div>
              </div>

              <div class="form-field full-width">
                <label class="form-label" for="prod-desc-input">Description (Optional)</label>
                <textarea id="prod-desc-input" name="description" class="form-control" rows="2" placeholder="240 GSM combed cotton, relaxed fit...">${escapeHtml(existingProduct?.description || '')}</textarea>
              </div>
            </div>

            <div style="border-top:1px solid var(--border);padding-top:14px;display:flex;flex-direction:column;gap:12px;">
              <div>
                <div class="form-label" style="margin-bottom:6px;">Colors (select or add custom)</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  <div id="color-chips" class="chip-group"></div>
                  <div style="display:flex;gap:5px;">
                    <input type="text" id="custom-color-input" class="form-control" placeholder="Add color" style="width:120px;padding:5px 8px;font-size:12.5px;" />
                    <button type="button" class="btn btn-secondary btn-sm" id="add-color-btn">Add</button>
                  </div>
                </div>
              </div>

              <div>
                <div class="form-label" style="margin-bottom:6px;">Sizes (select or add custom)</div>
                <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;">
                  <div id="size-chips" class="chip-group"></div>
                  <div style="display:flex;gap:5px;">
                    <input type="text" id="custom-size-input" class="form-control" placeholder="Add size" style="width:110px;padding:5px 8px;font-size:12.5px;" />
                    <button type="button" class="btn btn-secondary btn-sm" id="add-size-btn">Add</button>
                  </div>
                </div>
              </div>
            </div>

            <div style="background:var(--bg-subtle);border:1px solid var(--border);border-radius:9px;padding:12px;">
              <div style="font-weight:600;font-size:12.5px;margin-bottom:8px;">Quick Fill Defaults for Variants</div>
              <div style="display:grid;grid-template-columns:repeat(6,minmax(0,1fr));gap:8px;align-items:end;">
                <div><label class="form-label">Cost</label><input id="def-cost" type="number" min="0" class="variant-matrix-input" value="${defaults.costPrice}" /></div>
                <div><label class="form-label">Selling *</label><input id="def-selling" type="number" min="0" class="variant-matrix-input" value="${defaults.sellingPrice}" /></div>
                <div><label class="form-label">MRP</label><input id="def-mrp" type="number" min="0" class="variant-matrix-input" value="${defaults.mrp}" /></div>
                <div><label class="form-label">Opening Stock</label><input id="def-stock" type="number" min="0" class="variant-matrix-input" value="${defaults.stock}" /></div>
                <div><label class="form-label">Low Alert</label><input id="def-alert" type="number" min="0" class="variant-matrix-input" value="${defaults.lowStockAlertQty}" /></div>
                <button type="button" class="btn btn-secondary btn-sm" id="apply-defaults-btn">Apply All</button>
              </div>
            </div>

            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                <span class="form-label">Size & Color Variant Stock Matrix (<span id="variant-count-label">0</span>)</span>
                <span class="form-hint">${isEdit ? 'Use Stock Management to add/reduce stock on existing variants.' : 'Each color + size maintains its own stock.'}</span>
              </div>
              <div style="overflow-x:auto;border:1px solid var(--border);border-radius:8px;max-height:240px;overflow-y:auto;">
                <table class="variant-matrix-table">
                  <thead>
                    <tr>
                      <th>Variant</th>
                      <th style="width:145px;">SKU *</th>
                      <th style="width:82px;">Cost</th>
                      <th style="width:85px;">Selling *</th>
                      <th style="width:80px;">MRP</th>
                      <th style="width:80px;">Stock</th>
                      <th style="width:76px;">Alert</th>
                    </tr>
                  </thead>
                  <tbody id="variant-matrix-body"></tbody>
                </table>
              </div>
            </div>
          </div>
        `,
        async onSubmit(values) {
          syncMatrixInputsToMap();
          const activeRows = [];
          selectedColors.forEach((color) => {
            selectedSizes.forEach((size) => {
              const row = matrixMap.get(`${color}__${size}`);
              if (row) activeRows.push(row);
            });
          });

          if (activeRows.length === 0) {
            TSmart.utils.showToast('Select at least one color and one size.');
            return false;
          }

          try {
            let finalImageUrl = currentImageUrl;
            if (pendingImageFile) {
              finalImageUrl = await TSmart.api.uploadProductImage(pendingImageFile);
            }

            await TSmart.api.saveProductWithVariants({
              productId: existingProduct?.id || null,
              name: values.name.trim(),
              category: values.category,
              description: (values.description || '').trim(),
              imageUrl: finalImageUrl,
              variants: activeRows
            });
            TSmart.utils.showToast(isEdit ? 'Product updated.' : 'Product and variants saved.');
            drawPage();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Failed to save product.');
            return false;
          }
        }
      });

      const root = modal.root;
      const nameInput = root.querySelector('#prod-name-input');
      const matrixBody = root.querySelector('#variant-matrix-body');

      function ensureVariantRow(color, size) {
        const key = `${color}__${size}`;
        if (!matrixMap.has(key)) {
          const prefix = makeSkuPart(nameInput.value || existingCategory, 3);
          const sku = `${prefix}-${makeSkuPart(color, 3)}-${makeSkuPart(size, 3)}`;
          matrixMap.set(key, {
            id: null,
            color,
            size,
            sku,
            costPrice: Number(root.querySelector('#def-cost').value) || 0,
            sellingPrice: Number(root.querySelector('#def-selling').value) || 0,
            mrp: root.querySelector('#def-mrp').value,
            stock: Number(root.querySelector('#def-stock').value) || 0,
            lowStockAlertQty: root.querySelector('#def-alert').value
          });
        }
        return matrixMap.get(key);
      }

      function syncMatrixInputsToMap() {
        matrixBody.querySelectorAll('tr[data-vkey]').forEach((tr) => {
          const entry = matrixMap.get(tr.dataset.vkey);
          if (!entry) return;
          entry.sku = tr.querySelector('[data-field="sku"]').value.trim();
          entry.costPrice = Number(tr.querySelector('[data-field="costPrice"]').value) || 0;
          entry.sellingPrice = Number(tr.querySelector('[data-field="sellingPrice"]').value) || 0;
          entry.mrp = tr.querySelector('[data-field="mrp"]').value;
          const stockEl = tr.querySelector('[data-field="stock"]');
          if (!stockEl.disabled) {
            entry.stock = Math.max(0, Number(stockEl.value) || 0);
          }
          entry.lowStockAlertQty = tr.querySelector('[data-field="lowStockAlertQty"]').value;
        });
      }

      function renderChips() {
        const colorWrap = root.querySelector('#color-chips');
        colorWrap.innerHTML = availableColors
          .map(
            (c) =>
              `<button type="button" class="chip-btn ${selectedColors.includes(c) ? 'active' : ''}" data-pick-color="${escapeHtml(c)}">${escapeHtml(c)}</button>`
          )
          .join('');
        colorWrap.querySelectorAll('[data-pick-color]').forEach((btn) => {
          btn.addEventListener('click', () => {
            syncMatrixInputsToMap();
            const val = btn.dataset.pickColor;
            if (selectedColors.includes(val)) {
              if (selectedColors.length > 1) selectedColors = selectedColors.filter((x) => x !== val);
            } else {
              selectedColors.push(val);
            }
            renderChips();
            renderMatrix();
          });
        });

        const sizeWrap = root.querySelector('#size-chips');
        sizeWrap.innerHTML = availableSizes
          .map(
            (s) =>
              `<button type="button" class="chip-btn ${selectedSizes.includes(s) ? 'active' : ''}" data-pick-size="${escapeHtml(s)}">${escapeHtml(s)}</button>`
          )
          .join('');
        sizeWrap.querySelectorAll('[data-pick-size]').forEach((btn) => {
          btn.addEventListener('click', () => {
            syncMatrixInputsToMap();
            const val = btn.dataset.pickSize;
            if (selectedSizes.includes(val)) {
              if (selectedSizes.length > 1) selectedSizes = selectedSizes.filter((x) => x !== val);
            } else {
              selectedSizes.push(val);
            }
            renderChips();
            renderMatrix();
          });
        });
      }

      function renderMatrix() {
        const combos = [];
        selectedColors.forEach((color) => {
          selectedSizes.forEach((size) => {
            combos.push(ensureVariantRow(color, size));
          });
        });

        root.querySelector('#variant-count-label').textContent = String(combos.length);
        matrixBody.innerHTML = combos
          .map((row) => {
            const key = `${row.color}__${row.size}`;
            const lockStock = Boolean(row.id);
            return `
              <tr data-vkey="${escapeHtml(key)}">
                <td><strong>${escapeHtml(row.color)}</strong> / ${escapeHtml(row.size)}</td>
                <td><input class="variant-matrix-input" data-field="sku" value="${escapeHtml(row.sku)}" required /></td>
                <td><input type="number" min="0" class="variant-matrix-input" data-field="costPrice" value="${escapeHtml(row.costPrice)}" /></td>
                <td><input type="number" min="0" class="variant-matrix-input" data-field="sellingPrice" value="${escapeHtml(row.sellingPrice)}" required /></td>
                <td><input type="number" min="0" class="variant-matrix-input" data-field="mrp" value="${escapeHtml(row.mrp)}" placeholder="—" /></td>
                <td><input type="number" min="0" class="variant-matrix-input" data-field="stock" value="${escapeHtml(row.stock)}" ${lockStock ? 'disabled title="Adjust existing stock from Stock Management"' : ''} /></td>
                <td><input type="number" min="0" class="variant-matrix-input" data-field="lowStockAlertQty" value="${escapeHtml(row.lowStockAlertQty)}" placeholder="8" /></td>
              </tr>
            `;
          })
          .join('');
      }

      root.querySelector('#add-custom-cat-btn').addEventListener('click', () => {
        const custom = global.prompt('Enter custom T-shirt category:');
        if (!custom || !custom.trim()) return;
        const select = root.querySelector('#prod-cat-select');
        const opt = document.createElement('option');
        opt.value = custom.trim();
        opt.textContent = custom.trim();
        opt.selected = true;
        select.appendChild(opt);
      });

      root.querySelector('#add-color-btn').addEventListener('click', () => {
        const inp = root.querySelector('#custom-color-input');
        const val = inp.value.trim();
        if (!val) return;
        if (!availableColors.includes(val)) availableColors.push(val);
        if (!selectedColors.includes(val)) selectedColors.push(val);
        inp.value = '';
        syncMatrixInputsToMap();
        renderChips();
        renderMatrix();
      });

      root.querySelector('#add-size-btn').addEventListener('click', () => {
        const inp = root.querySelector('#custom-size-input');
        const val = inp.value.trim().toUpperCase();
        if (!val) return;
        if (!availableSizes.includes(val)) availableSizes.push(val);
        if (!selectedSizes.includes(val)) selectedSizes.push(val);
        inp.value = '';
        syncMatrixInputsToMap();
        renderChips();
        renderMatrix();
      });

      root.querySelector('#apply-defaults-btn').addEventListener('click', () => {
        syncMatrixInputsToMap();
        const c = Number(root.querySelector('#def-cost').value) || 0;
        const s = Number(root.querySelector('#def-selling').value) || 0;
        const m = root.querySelector('#def-mrp').value;
        const st = Math.max(0, Number(root.querySelector('#def-stock').value) || 0);
        const al = root.querySelector('#def-alert').value;
        selectedColors.forEach((color) => {
          selectedSizes.forEach((size) => {
            const row = ensureVariantRow(color, size);
            row.costPrice = c;
            row.sellingPrice = s;
            row.mrp = m;
            if (!row.id) row.stock = st;
            row.lowStockAlertQty = al;
          });
        });
        renderMatrix();
      });

      root.querySelector('#prod-img-file').addEventListener('change', (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        pendingImageFile = file;
        const reader = new FileReader();
        reader.onload = () => {
          root.querySelector('#prod-img-preview-wrap').innerHTML =
            `<img src="${reader.result}" alt="Preview" class="product-thumb" style="width:56px;height:56px;" />`;
        };
        reader.readAsDataURL(file);
      });

      renderChips();
      renderMatrix();
      TSmart.icons.refresh(root);
    }

    function drawPage() {
      const catalog = getCatalogRows();
      const categories = ['all', ...new Set([...PRESET_CATEGORIES, ...catalog.map((p) => p.category).filter(Boolean)])];

      container.innerHTML = `
        <div class="page-header-row">
          <div>
            <h2 style="font-size:18px;font-weight:650;">T-Shirt Catalog</h2>
            <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Manage T-shirts with separate stock for every size and color combination.</p>
          </div>
          ${
            isOwner
              ? `
            <div class="page-header-actions">
              <button type="button" class="btn btn-primary btn-sm" id="add-product-btn">
                <i data-lucide="plus"></i>
                <span>Add Product</span>
              </button>
            </div>
          `
              : ''
          }
        </div>

        <div id="products-filter-bar"></div>
        <div id="products-table-wrap"></div>
      `;

      TSmart.SearchFilterBar.render(container.querySelector('#products-filter-bar'), {
        searchPlaceholder: 'Search product name, SKU, or color...',
        searchValue: query,
        filters: [
          {
            key: 'category',
            label: 'Category',
            value: categoryFilter,
            options: categories.map((c) => ({ value: c, label: c === 'all' ? 'All Categories' : c }))
          },
          {
            key: 'status',
            label: 'Status',
            value: statusFilter,
            options: [
              { value: 'active', label: 'Active Products' },
              { value: 'archived', label: 'Archived' },
              { value: 'all', label: 'All Products' }
            ]
          }
        ],
        onChange({ search, filters }) {
          query = search.trim().toLowerCase();
          categoryFilter = filters.category;
          statusFilter = filters.status;
          drawTable();
        }
      });

      const addBtn = container.querySelector('#add-product-btn');
      if (addBtn) addBtn.addEventListener('click', () => openProductEditorModal(null));

      drawTable();
      TSmart.icons.refresh(container);
    }

    function drawTable() {
      const { escapeHtml, formatMoney, getStockStatus } = TSmart.utils;
      const catalog = getCatalogRows();

      const filtered = catalog.filter((p) => {
        const matchesStatus =
          statusFilter === 'all' ||
          (statusFilter === 'active' && p.isActive) ||
          (statusFilter === 'archived' && !p.isActive);
        const matchesCategory = categoryFilter === 'all' || p.category === categoryFilter;
        const matchesQuery =
          !query ||
          p.name.toLowerCase().includes(query) ||
          (p.description || '').toLowerCase().includes(query) ||
          (p.variants || []).some(
            (v) =>
              v.sku.toLowerCase().includes(query) ||
              v.color.toLowerCase().includes(query) ||
              v.size.toLowerCase().includes(query)
          );
        return matchesStatus && matchesCategory && matchesQuery;
      });

      TSmart.DataTable.render(container.querySelector('#products-table-wrap'), {
        rows: filtered,
        initialSortKey: 'name',
        emptyTitle: 'No T-shirt products found',
        emptyDescription: isOwner ? 'Click "Add Product" to create your first T-shirt with size & color variants.' : 'Try adjusting your search or category filter.',
        columns: [
          {
            key: 'name',
            label: 'Product',
            sortable: true,
            render: (r) => `
              <div style="display:flex;align-items:center;gap:11px;">
                ${
                  r.imageUrl
                    ? `<img src="${escapeHtml(r.imageUrl)}" alt="${escapeHtml(r.name)}" class="product-thumb" />`
                    : `<div class="product-thumb-fallback"><i data-lucide="shirt"></i></div>`
                }
                <div>
                  <div style="font-weight:600;">${escapeHtml(r.name)}</div>
                  <div style="font-size:12px;color:var(--text-muted);">${r.variants.length} variant${r.variants.length === 1 ? '' : 's'}</div>
                </div>
              </div>
            `
          },
          { key: 'category', label: 'Category', sortable: true, render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.category)}</span>` },
          {
            key: 'variants',
            label: 'Colors & Sizes',
            render: (r) => {
              const colors = Array.from(new Set(r.variants.map((v) => v.color))).join(', ');
              const sizes = Array.from(new Set(r.variants.map((v) => v.size))).join(', ');
              return `
                <div style="font-size:12.5px;">${escapeHtml(colors || '—')}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">Sizes: ${escapeHtml(sizes || '—')}</div>
              `;
            }
          },
          {
            key: 'price',
            label: 'Selling Price',
            align: 'right',
            render: (r) => {
              const prices = r.variants.map((v) => v.sellingPrice);
              if (!prices.length) return '—';
              const min = Math.min(...prices);
              const max = Math.max(...prices);
              return `<span class="tabular-nums" style="font-weight:600;">${min === max ? formatMoney(min) : `${formatMoney(min)} – ${formatMoney(max)}`}</span>`;
            }
          },
          {
            key: 'totalStock',
            label: 'Total Stock',
            sortable: true,
            render: (r) => {
              const hasLow = r.variants.some((v) => getStockStatus(v.stock, v.lowStockAlertQty).key !== 'in');
              return `
                <span class="badge ${r.totalStock <= 0 ? 'badge-danger' : hasLow ? 'badge-warning' : 'badge-success'} tabular-nums">
                  ${r.totalStock} pcs
                </span>
              `;
            }
          },
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => `
              <div style="display:inline-flex;gap:6px;">
                <button type="button" class="btn btn-secondary btn-sm" data-row-action="view" data-row-id="${escapeHtml(r.id)}">View</button>
                ${
                  isOwner
                    ? r.isActive
                      ? `
                        <button type="button" class="btn btn-secondary btn-sm" data-row-action="edit" data-row-id="${escapeHtml(r.id)}">Edit</button>
                        <button type="button" class="btn btn-danger-soft btn-sm" data-row-action="remove" data-row-id="${escapeHtml(r.id)}">Archive</button>
                      `
                      : `<button type="button" class="btn btn-primary btn-sm" data-row-action="restore" data-row-id="${escapeHtml(r.id)}">Restore</button>`
                    : ''
                }
              </div>
            `
          }
        ],
        onAction(action, rowId) {
          const prod = catalog.find((x) => x.id === rowId);
          if (!prod) return;
          if (action === 'view') openDetailsModal(prod);
          if (action === 'edit' && isOwner) openProductEditorModal(prod);
          if (action === 'remove' && isOwner) openDeleteArchiveModal(prod);
          if (action === 'restore' && isOwner) {
            (async () => {
              try {
                await TSmart.api.restoreProduct(prod.id);
                TSmart.utils.showToast(`${prod.name} restored.`);
                drawPage();
              } catch (err) {
                TSmart.utils.showToast(err?.message || 'Could not restore product.');
              }
            })();
          }
        }
      });
    }

    drawPage();
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.products = renderProductsPage;
})(window);
