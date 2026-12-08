(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderSettingsPage(container) {
    let activeTab = 'shop';
    const f = TSmart.forms;

    function openAddStaffModal() {
      f.openModal({
        title: 'Add Shop Staff Member',
        submitLabel: 'Create Account',
        bodyHtml: `
          <div class="form-grid">
            ${f.renderInput({ name: 'full_name', label: 'Full Name', placeholder: 'e.g. Karthik Cashier', required: true, fullWidth: true })}
            ${f.renderInput({ name: 'email', label: 'Login Email', type: 'email', placeholder: 'cashier@yourshop.com', required: true, fullWidth: true })}
            ${f.renderInput({ name: 'password', label: 'Initial Password (min 6 chars)', type: 'password', required: true })}
            ${f.renderSelect({ name: 'role', label: 'Role', value: 'cashier', options: [{ value: 'cashier', label: 'Cashier (POS & Sales)' }, { value: 'owner', label: 'Co-Owner (Full Access)' }] })}
          </div>
        `,
        async onSubmit(values) {
          try {
            await TSmart.api.manageStaff({
              action: 'create_cashier',
              full_name: values.full_name,
              email: values.email,
              password: values.password,
              role: values.role
            });
            TSmart.utils.showToast('Staff account created.');
            draw();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Failed to add staff member.');
            return false;
          }
        }
      });
    }

    function draw() {
      const { shop, user, staff } = TSmart.store;
      const { escapeHtml } = TSmart.utils;

      container.innerHTML = `
        <div class="page-header-row">
          <div>
            <h2 style="font-size:18px;font-weight:650;">Settings</h2>
            <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Configure shop profile, billing, GST tax, inventory defaults, and staff roles.</p>
          </div>
        </div>

        <div class="card">
          <div class="card-body" style="display:flex;flex-direction:column;gap:18px;">
            <div class="tabs-row">
              <button type="button" class="tab-btn ${activeTab === 'shop' ? 'active' : ''}" data-tab="shop">Shop Profile</button>
              <button type="button" class="tab-btn ${activeTab === 'billing' ? 'active' : ''}" data-tab="billing">Billing</button>
              <button type="button" class="tab-btn ${activeTab === 'tax' ? 'active' : ''}" data-tab="tax">Tax / GST</button>
              <button type="button" class="tab-btn ${activeTab === 'inventory' ? 'active' : ''}" data-tab="inventory">Inventory</button>
              <button type="button" class="tab-btn ${activeTab === 'staff' ? 'active' : ''}" data-tab="staff">User Management</button>
              <button type="button" class="tab-btn ${activeTab === 'account' ? 'active' : ''}" data-tab="account">My Profile</button>
            </div>

            ${
              activeTab === 'staff'
                ? `
                  <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                    <div>
                      <div style="font-weight:600;font-size:14px;">Shop Users (${staff.length})</div>
                      <div style="font-size:12.5px;color:var(--text-muted);">Owners have full access. Cashiers handle Billing / POS, Sales History, and Customers.</div>
                    </div>
                    <button type="button" class="btn btn-primary btn-sm" id="add-staff-btn">
                      <i data-lucide="user-plus"></i>
                      <span>Add Cashier</span>
                    </button>
                  </div>
                  <div id="staff-table-wrap"></div>
                `
                : `
                  <form id="settings-form">
                    ${
                      activeTab === 'shop'
                        ? `
                          <div class="form-grid">
                            ${f.renderInput({ name: 'shopName', label: 'Shop Name', value: shop.name, required: true })}
                            ${f.renderInput({ name: 'phone', label: 'Phone Number', value: shop.phone })}
                            ${f.renderInput({ name: 'email', label: 'Shop Email', type: 'email', value: shop.email })}
                            ${f.renderInput({ name: 'address', label: 'Shop Address', value: shop.address, fullWidth: true })}
                            <div class="form-field full-width">
                              <label class="form-label">Shop Logo (Shown on Invoices)</label>
                              <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap;">
                                <div id="shop-logo-preview-wrap">
                                  ${
                                    shop.logoUrl
                                      ? `<img src="${escapeHtml(shop.logoUrl)}" alt="Logo" class="product-thumb" style="width:52px;height:52px;" />`
                                      : `<div class="product-thumb-fallback" style="width:52px;height:52px;"><i data-lucide="store"></i></div>`
                                  }
                                </div>
                                <input type="file" id="shop-logo-file" accept="image/*" class="form-control" style="max-width:290px;" />
                              </div>
                            </div>
                          </div>
                        `
                        : activeTab === 'billing'
                        ? `
                          <div class="form-grid" style="margin-bottom:14px;">
                            ${f.renderSelect({ name: 'currency', label: 'Currency Symbol', value: shop.currency, options: ['₹', '$', '€', '£'] })}
                            ${f.renderInput({ name: 'invoicePrefix', label: 'Invoice Prefix', value: shop.invoicePrefix, required: true })}
                            ${f.renderInput({ name: 'nextInvoiceSeq', label: 'Next Invoice Number', type: 'number', value: shop.nextInvoiceSeq, min: 1, required: true })}
                            ${f.renderSelect({
                              name: 'defaultReceiptFormat',
                              label: 'Default Receipt Format',
                              value: shop.defaultReceiptFormat,
                              options: [
                                { value: '80mm', label: '80mm Thermal Receipt' },
                                { value: '58mm', label: '58mm Thermal Receipt' },
                                { value: 'a4', label: 'A4 Tax Invoice' }
                              ]
                            })}
                            ${f.renderInput({ name: 'defaultDiscountPercent', label: 'Default Discount (%)', type: 'number', value: shop.defaultDiscountPercent, min: 0, max: 100 })}
                          </div>
                          <div style="border-top:1px solid var(--border);padding-top:6px;">
                            ${f.renderToggle({ name: 'printAutoReceipt', title: 'Auto-Print Receipt After Checkout', description: 'Automatically open print dialog after saving a POS bill.', checked: shop.printAutoReceipt })}
                          </div>
                        `
                        : activeTab === 'tax'
                        ? `
                          <div class="form-grid" style="margin-bottom:14px;">
                            ${f.renderInput({ name: 'taxRate', label: 'GST / Tax Rate (%)', type: 'number', value: shop.taxRate, min: 0, max: 100, step: '0.01' })}
                            ${f.renderSelect({
                              name: 'taxMode',
                              label: 'GST Breakdown Mode',
                              value: shop.taxMode,
                              options: [
                                { value: 'cgst_sgst', label: 'CGST + SGST (Intra-state split)' },
                                { value: 'igst', label: 'IGST (Single GST line)' }
                              ]
                            })}
                          </div>
                          <div style="border-top:1px solid var(--border);padding-top:6px;">
                            ${f.renderToggle({ name: 'enableGst', title: 'Enable GST Calculation', description: 'Apply configured GST rate to POS bills and invoices.', checked: shop.enableGst })}
                            ${f.renderToggle({ name: 'taxInclusive', title: 'Tax-Inclusive Product Pricing', description: 'When enabled, T-shirt selling prices already include GST.', checked: shop.taxInclusive })}
                          </div>
                        `
                        : activeTab === 'inventory'
                        ? `
                          <div class="form-grid" style="margin-bottom:14px;">
                            ${f.renderInput({ name: 'lowStockThreshold', label: 'Default Low-Stock Alert Quantity (pcs)', type: 'number', value: shop.lowStockThreshold, min: 0, required: true })}
                            ${f.renderInput({ name: 'customSizes', label: 'Default & Custom Sizes (comma-separated)', value: (shop.customSizes || []).join(', '), hint: 'Shown as quick chips when adding T-shirts.' })}
                            ${f.renderInput({ name: 'customColors', label: 'Default & Custom Colors (comma-separated)', value: (shop.customColors || []).join(', '), fullWidth: true })}
                          </div>
                          <div style="border-top:1px solid var(--border);padding-top:6px;">
                            ${f.renderToggle({ name: 'allowNegativeStock', title: 'Allow Negative Stock Billing', description: 'Permit POS checkout even when variant stock reaches 0 or below.', checked: shop.allowNegativeStock })}
                          </div>
                        `
                        : `
                          <div class="form-grid">
                            ${f.renderInput({ name: 'userName', label: 'Full Name', value: user.name, required: true })}
                            <div class="form-field">
                              <span class="form-label">Role</span>
                              <div style="padding:8px 0;"><span class="badge badge-blue">${escapeHtml(user.role)}</span></div>
                            </div>
                            <div class="form-field full-width">
                              <label class="form-label" for="field-userEmail">Login Email</label>
                              <input id="field-userEmail" type="email" class="form-control" value="${escapeHtml(user.email)}" disabled />
                              <span class="form-hint">Login email cannot be changed here.</span>
                            </div>
                          </div>
                        `
                    }

                    <div style="display:flex;justify-content:flex-end;margin-top:18px;padding-top:14px;border-top:1px solid var(--border);">
                      <button type="submit" class="btn btn-primary">
                        <i data-lucide="save"></i>
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </form>
                `
            }
          </div>
        </div>
      `;

      container.querySelectorAll('[data-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          activeTab = btn.dataset.tab;
          draw();
        });
      });

      if (activeTab === 'staff') {
        container.querySelector('#add-staff-btn').addEventListener('click', openAddStaffModal);
        TSmart.DataTable.render(container.querySelector('#staff-table-wrap'), {
          rows: staff,
          columns: [
            { key: 'full_name', label: 'Name', render: (r) => `<span style="font-weight:600;">${escapeHtml(r.full_name)}</span>` },
            { key: 'email', label: 'Email' },
            {
              key: 'role',
              label: 'Role',
              render: (r) => `<span class="badge ${r.role === 'owner' ? 'badge-blue' : 'badge-neutral'}">${escapeHtml(r.role)}</span>`
            },
            {
              key: 'is_active',
              label: 'Status',
              render: (r) => `<span class="badge ${r.is_active ? 'badge-success' : 'badge-danger'}">${r.is_active ? 'Active' : 'Disabled'}</span>`
            },
            {
              key: 'actions',
              label: 'Action',
              align: 'right',
              render: (r) =>
                r.id === user.id
                  ? `<span style="font-size:12px;color:var(--text-muted);">Current</span>`
                  : `<button type="button" class="btn btn-secondary btn-sm" data-row-action="toggle" data-row-id="${escapeHtml(r.id)}">${r.is_active ? 'Disable' : 'Enable'}</button>`
            }
          ],
          onAction(action, rowId) {
            if (action !== 'toggle') return;
            const member = staff.find((s) => s.id === rowId);
            if (!member) return;
            (async () => {
              try {
                await TSmart.api.manageStaff({ action: 'toggle_active', user_id: member.id, is_active: !member.is_active });
                TSmart.utils.showToast('Staff status updated.');
                draw();
              } catch (err) {
                TSmart.utils.showToast(err?.message || 'Could not update staff status.');
              }
            })();
          }
        });
      }

      let pendingLogoFile = null;
      const logoInput = container.querySelector('#shop-logo-file');
      if (logoInput) {
        logoInput.addEventListener('change', (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          pendingLogoFile = file;
          const reader = new FileReader();
          reader.onload = () => {
            container.querySelector('#shop-logo-preview-wrap').innerHTML =
              `<img src="${reader.result}" alt="Logo" class="product-thumb" style="width:52px;height:52px;" />`;
          };
          reader.readAsDataURL(file);
        });
      }

      const form = container.querySelector('#settings-form');
      if (form) {
        form.addEventListener('submit', async (e) => {
          e.preventDefault();
          const formData = new FormData(e.target);

          try {
            if (activeTab === 'shop') {
              let logoUrl = shop.logoUrl || '';
              if (pendingLogoFile) {
                logoUrl = await TSmart.api.uploadShopLogo(pendingLogoFile);
              }
              await TSmart.api.saveShopProfile({
                name: (formData.get('shopName') || '').trim(),
                phone: (formData.get('phone') || '').trim(),
                email: (formData.get('email') || '').trim(),
                address: (formData.get('address') || '').trim(),
                logoUrl
              });
              TSmart.Layout.syncBrandAndProfile();
            } else if (activeTab === 'billing') {
              await TSmart.api.saveShopSettings({
                currency: formData.get('currency') || '₹',
                invoicePrefix: (formData.get('invoicePrefix') || 'TSM-').trim(),
                nextInvoiceSeq: Math.max(1, Number(formData.get('nextInvoiceSeq')) || 1001),
                defaultReceiptFormat: formData.get('defaultReceiptFormat') || '80mm',
                defaultDiscountPercent: Math.min(100, Math.max(0, Number(formData.get('defaultDiscountPercent')) || 0)),
                printAutoReceipt: formData.get('printAutoReceipt') === 'on'
              });
            } else if (activeTab === 'tax') {
              await TSmart.api.saveShopSettings({
                taxRate: Math.min(100, Math.max(0, Number(formData.get('taxRate')) || 0)),
                taxMode: formData.get('taxMode') || 'cgst_sgst',
                enableGst: formData.get('enableGst') === 'on',
                taxInclusive: formData.get('taxInclusive') === 'on'
              });
            } else if (activeTab === 'inventory') {
              const parseList = (raw, fallback) => {
                const items = String(raw || '')
                  .split(',')
                  .map((s) => s.trim())
                  .filter(Boolean);
                return items.length > 0 ? Array.from(new Set(items)) : fallback;
              };
              await TSmart.api.saveShopSettings({
                lowStockThreshold: Math.max(0, Number(formData.get('lowStockThreshold')) || 8),
                allowNegativeStock: formData.get('allowNegativeStock') === 'on',
                customSizes: parseList(formData.get('customSizes'), ['S', 'M', 'L', 'XL', 'XXL']),
                customColors: parseList(formData.get('customColors'), ['Black', 'White', 'Navy'])
              });
            } else {
              await TSmart.api.updateProfileName((formData.get('userName') || '').trim());
              TSmart.Layout.syncBrandAndProfile();
            }
            TSmart.utils.showToast('Settings saved to database.');
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Could not save settings.');
          }
        });
      }

      TSmart.icons.refresh(container);
    }

    draw();
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.settings = renderSettingsPage;
})(window);
