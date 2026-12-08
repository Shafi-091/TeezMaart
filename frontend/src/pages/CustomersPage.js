(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderCustomersPage(container) {
    let query = '';
    let tagFilter = 'all';

    function openCustomerModal(existingCustomer) {
      const f = TSmart.forms;
      const isEdit = Boolean(existingCustomer);
      const c = existingCustomer || { name: '', phone: '', address: '', tag: 'New' };

      f.openModal({
        title: isEdit ? `Edit Customer · ${c.name}` : 'Add Customer',
        submitLabel: isEdit ? 'Update Customer' : 'Save Customer',
        bodyHtml: `
          <div class="form-grid">
            ${f.renderInput({ name: 'name', label: 'Customer Name', value: c.name, placeholder: 'e.g. Priya Sharma', required: true, fullWidth: true })}
            ${f.renderInput({ name: 'phone', label: 'Mobile Number', value: c.phone === '—' ? '' : c.phone, placeholder: 'e.g. 98765 12345', required: true })}
            ${f.renderSelect({ name: 'tag', label: 'Group', value: c.tag || 'New', options: ['New', 'Regular', 'VIP', 'Walk-in'] })}
            ${f.renderTextarea({ name: 'address', label: 'Address (Optional)', value: c.address || '', placeholder: 'Street / locality (optional)', rows: 2 })}
          </div>
        `,
        async onSubmit(values) {
          try {
            const payload = {
              name: values.name.trim(),
              phone: values.phone.trim(),
              address: (values.address || '').trim(),
              tag: values.tag
            };
            if (isEdit) {
              await TSmart.api.updateCustomer(existingCustomer.id, payload);
              TSmart.utils.showToast('Customer updated.');
            } else {
              await TSmart.api.addCustomer(payload);
              TSmart.utils.showToast(`Customer ${payload.name} saved.`);
            }
            drawTable();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Could not save customer.');
            return false;
          }
        }
      });
    }

    function openPurchaseHistoryModal(customer) {
      const { escapeHtml, formatMoney } = TSmart.utils;
      const matchingSales = (TSmart.store.sales || []).filter(
        (s) => (s.customerId && s.customerId === customer.id) || s.customer === customer.name
      );
      const totalPaid = matchingSales
        .filter((s) => s.status === 'Paid')
        .reduce((sum, s) => sum + s.total, 0);

      const modal = TSmart.forms.openModal({
        title: `Purchase History · ${customer.name}`,
        size: 'lg',
        cancelLabel: 'Close',
        hideSubmit: true,
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:14px;">
            <div class="equal-two-col">
              <div style="padding:12px;border:1px solid var(--border);border-radius:9px;background:var(--bg-subtle);">
                <div style="font-size:12px;color:var(--text-muted);">Mobile & Address</div>
                <div style="font-weight:600;margin-top:2px;">${escapeHtml(customer.phone || '—')}</div>
                <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${escapeHtml(customer.address || 'No address saved')}</div>
              </div>
              <div style="padding:12px;border:1px solid var(--border);border-radius:9px;background:var(--bg-subtle);">
                <div style="font-size:12px;color:var(--text-muted);">Total Purchases</div>
                <div class="tabular-nums" style="font-size:18px;font-weight:700;color:var(--primary);margin-top:2px;">${formatMoney(matchingSales.length > 0 ? totalPaid : customer.totalSpent)}</div>
                <div style="font-size:12px;color:var(--text-secondary);margin-top:2px;">${matchingSales.length} invoice(s)</div>
              </div>
            </div>

            <div id="cust-history-table"></div>
          </div>
        `
      });

      TSmart.DataTable.render(modal.root.querySelector('#cust-history-table'), {
        rows: matchingSales,
        emptyTitle: 'No purchases yet',
        emptyDescription: 'Invoices billed to this customer will appear here.',
        columns: [
          { key: 'id', label: 'Invoice #', render: (r) => `<strong>${escapeHtml(r.id)}</strong>` },
          { key: 'date', label: 'Date' },
          { key: 'itemsCount', label: 'Items', align: 'center', render: (r) => `<span class="tabular-nums">${r.itemsCount}</span>` },
          { key: 'status', label: 'Status', render: (r) => `<span class="badge ${r.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${escapeHtml(r.status)}</span>` },
          { key: 'total', label: 'Total', align: 'right', render: (r) => `<span class="tabular-nums" style="font-weight:600;">${formatMoney(r.total)}</span>` },
          {
            key: 'actions',
            label: 'Invoice',
            align: 'right',
            render: (r) => `<button type="button" class="btn btn-secondary btn-sm" data-row-action="open-inv" data-row-id="${escapeHtml(r.id)}">View</button>`
          }
        ],
        onAction(action, rowId) {
          if (action !== 'open-inv') return;
          const sale = matchingSales.find((s) => s.id === rowId);
          if (sale) TSmart.invoice.openInvoiceModal(sale);
        }
      });
    }

    container.innerHTML = `
      <div class="page-header-row">
        <div>
          <h2 style="font-size:18px;font-weight:650;">Customers</h2>
          <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Keep track of walk-ins, mobile numbers, and purchase totals.</p>
        </div>
        <div class="page-header-actions">
          <button type="button" class="btn btn-primary btn-sm" id="add-customer-btn">
            <i data-lucide="user-plus"></i>
            <span>Add Customer</span>
          </button>
        </div>
      </div>

      <div id="customers-filter-bar"></div>
      <div id="customers-table-wrap"></div>
    `;

    TSmart.SearchFilterBar.render(container.querySelector('#customers-filter-bar'), {
      searchPlaceholder: 'Search customer name, mobile number, or address...',
      filters: [
        {
          key: 'tag',
          label: 'Group',
          value: 'all',
          options: [
            { value: 'all', label: 'All Customers' },
            { value: 'VIP', label: 'VIP' },
            { value: 'Regular', label: 'Regular' },
            { value: 'New', label: 'New' },
            { value: 'Walk-in', label: 'Walk-in' }
          ]
        }
      ],
      onChange({ search, filters }) {
        query = search.trim().toLowerCase();
        tagFilter = filters.tag;
        drawTable();
      }
    });

    function drawTable() {
      const { escapeHtml, formatMoney } = TSmart.utils;
      const filtered = (TSmart.store.customers || []).filter((c) => {
        const matchesQuery =
          !query ||
          c.name.toLowerCase().includes(query) ||
          (c.phone || '').toLowerCase().includes(query) ||
          (c.address || '').toLowerCase().includes(query);
        const matchesTag = tagFilter === 'all' || c.tag === tagFilter;
        return matchesQuery && matchesTag;
      });

      TSmart.DataTable.render(container.querySelector('#customers-table-wrap'), {
        rows: filtered,
        initialSortKey: 'totalSpent',
        initialSortDir: 'desc',
        columns: [
          {
            key: 'name',
            label: 'Customer Name',
            sortable: true,
            render: (r) => `
              <div style="font-weight:600;">${escapeHtml(r.name)}</div>
              <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.address || 'No address')}</div>
            `
          },
          { key: 'phone', label: 'Mobile Number' },
          {
            key: 'tag',
            label: 'Group',
            render: (r) => {
              const cls = r.tag === 'VIP' ? 'badge-blue' : r.tag === 'Regular' ? 'badge-success' : 'badge-neutral';
              return `<span class="badge ${cls}">${escapeHtml(r.tag)}</span>`;
            }
          },
          { key: 'orders', label: 'Orders', align: 'center', sortable: true, render: (r) => `<span class="tabular-nums">${r.orders}</span>` },
          { key: 'totalSpent', label: 'Total Purchases', align: 'right', sortable: true, render: (r) => `<span class="tabular-nums" style="font-weight:600;">${formatMoney(r.totalSpent)}</span>` },
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => `
              <div style="display:inline-flex;gap:6px;">
                <button type="button" class="btn btn-secondary btn-sm" data-row-action="history" data-row-id="${escapeHtml(r.id)}">History</button>
                <button type="button" class="btn btn-secondary btn-sm" data-row-action="edit" data-row-id="${escapeHtml(r.id)}">Edit</button>
              </div>
            `
          }
        ],
        onAction(action, rowId) {
          const customer = (TSmart.store.customers || []).find((c) => c.id === rowId);
          if (!customer) return;
          if (action === 'edit') openCustomerModal(customer);
          if (action === 'history') openPurchaseHistoryModal(customer);
        }
      });
    }

    container.querySelector('#add-customer-btn').addEventListener('click', () => openCustomerModal(null));
    drawTable();
    TSmart.icons.refresh(container);
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.customers = renderCustomersPage;
})(window);
