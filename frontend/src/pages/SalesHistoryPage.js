(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderSalesHistoryPage(container) {
    let query = '';
    let paymentFilter = 'all';
    let statusFilter = 'all';
    let dateMode = 'all';
    const todayNow = TSmart.utils.localDateIso();
    let fromDate = todayNow.slice(0, 7) + '-01';
    let toDate = todayNow;
    const isOwner = TSmart.auth ? TSmart.auth.isOwner() : true;

    function openReturnModal(sale) {
      const f = TSmart.forms;
      const { escapeHtml, formatMoney } = TSmart.utils;
      const returnableItems = (sale.items || []).filter((it) => (it.quantity - (it.returnedQty || 0)) > 0);

      if (returnableItems.length === 0) {
        TSmart.utils.showToast('All items on this invoice have already been returned.');
        return;
      }

      const itemsHtml = returnableItems
        .map((it) => {
          const maxQty = it.quantity - (it.returnedQty || 0);
          return `
            <tr>
              <td>
                <div style="font-weight:600;">${escapeHtml(it.productName)}</div>
                <div style="font-size:11.5px;color:var(--text-muted);">${escapeHtml(it.variantLabel)} · ${formatMoney(it.unitPrice)}</div>
              </td>
              <td style="text-align:center;" class="tabular-nums">${maxQty}</td>
              <td style="width:90px;">
                <input
                  type="number"
                  min="0"
                  max="${maxQty}"
                  value="${maxQty}"
                  class="variant-matrix-input"
                  data-return-item-id="${escapeHtml(it.id)}"
                />
              </td>
            </tr>
          `;
        })
        .join('');

      const modal = f.openModal({
        title: `Return Items · ${sale.id}`,
        size: 'lg',
        submitLabel: 'Confirm Return & Restore Stock',
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:12px;font-size:13.5px;">
            <p style="color:var(--text-secondary);">
              Choose item quantities to return for invoice <strong>${escapeHtml(sale.id)}</strong>. Returned pieces are immediately added back to variant stock.
            </p>
            <div style="overflow-x:auto;border:1px solid var(--border);border-radius:8px;">
              <table class="variant-matrix-table">
                <thead>
                  <tr>
                    <th>T-Shirt Variant</th>
                    <th style="text-align:center;">Returnable</th>
                    <th>Return Qty</th>
                  </tr>
                </thead>
                <tbody>${itemsHtml}</tbody>
              </table>
            </div>
            ${f.renderInput({
              name: 'reason',
              label: 'Return Reason',
              value: 'Size exchange / customer return',
              required: true,
              fullWidth: true
            })}
          </div>
        `,
        async onSubmit(values) {
          const selected = [];
          modal.root.querySelectorAll('[data-return-item-id]').forEach((inp) => {
            const qty = Math.max(0, Number(inp.value) || 0);
            if (qty > 0) {
              selected.push({ sale_item_id: inp.dataset.returnItemId, quantity: qty });
            }
          });

          if (selected.length === 0) {
            TSmart.utils.showToast('Enter at least 1 item quantity to return.');
            return false;
          }

          try {
            await TSmart.api.processSaleReturn(sale.dbId, values.reason.trim(), selected);
            TSmart.utils.showToast(`Return processed for ${sale.id}. Stock restored.`);
            drawPage();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Could not process return.');
            return false;
          }
        }
      });
    }

    function openCancelModal(sale) {
      const f = TSmart.forms;
      f.openModal({
        title: `Cancel Bill · ${sale.id}`,
        submitLabel: 'Cancel Bill & Log Audit',
        bodyHtml: `
          <div style="display:flex;flex-direction:column;gap:12px;font-size:13.5px;">
            <div style="padding:10px 12px;border-radius:8px;background:var(--danger-soft);color:var(--danger);font-size:12.5px;">
              Owner permission required. Cancelling restores stock to inventory and preserves an audit record.
            </div>
            <div style="padding:10px;background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;">
              <strong>${TSmart.utils.escapeHtml(sale.customer)}</strong> · ${TSmart.utils.formatMoney(sale.total)}
            </div>
            ${f.renderInput({
              name: 'reason',
              label: 'Cancellation Reason',
              placeholder: 'e.g. Wrong billing entry / customer cancelled at counter',
              required: true,
              fullWidth: true
            })}
          </div>
        `,
        async onSubmit(values) {
          try {
            await TSmart.api.cancelSale(sale.dbId, values.reason.trim());
            TSmart.utils.showToast(`Bill ${sale.id} cancelled and audited.`);
            drawPage();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Cancellation failed.');
            return false;
          }
        }
      });
    }

    function drawPage() {
      const cancelledBills = (TSmart.store.sales || []).filter((s) => s.status === 'Cancelled');

      container.innerHTML = `
        <div class="page-header-row">
          <div>
            <h2 style="font-size:18px;font-weight:650;">Sales History</h2>
            <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Search invoices by date, payment mode, or status, print receipts, and process returns.</p>
          </div>
          <div class="page-header-actions">
            <a href="#/billing" class="btn btn-primary btn-sm">
              <i data-lucide="plus"></i>
              <span>New Bill</span>
            </a>
          </div>
        </div>

        <div class="filter-bar">
          <div class="filter-controls">
            <div class="search-input-wrap">
              <i data-lucide="search"></i>
              <input id="sales-search" type="search" class="search-input" value="${TSmart.utils.escapeHtml(query)}" placeholder="Search invoice #, customer, or T-shirt..." />
            </div>
            <select id="sales-payment-filter" class="filter-select" aria-label="Filter by payment">
              <option value="all" ${paymentFilter === 'all' ? 'selected' : ''}>All Payments</option>
              <option value="Cash" ${paymentFilter === 'Cash' ? 'selected' : ''}>Cash</option>
              <option value="UPI" ${paymentFilter === 'UPI' ? 'selected' : ''}>UPI</option>
              <option value="Card" ${paymentFilter === 'Card' ? 'selected' : ''}>Card</option>
            </select>
            <select id="sales-status-filter" class="filter-select" aria-label="Filter by status">
              <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="Paid" ${statusFilter === 'Paid' ? 'selected' : ''}>Paid</option>
              <option value="Returned" ${statusFilter === 'Returned' ? 'selected' : ''}>Returned</option>
              <option value="Cancelled" ${statusFilter === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
            <select id="sales-date-mode" class="filter-select" aria-label="Filter by date">
              <option value="all" ${dateMode === 'all' ? 'selected' : ''}>All Dates</option>
              <option value="today" ${dateMode === 'today' ? 'selected' : ''}>Today</option>
              <option value="7d" ${dateMode === '7d' ? 'selected' : ''}>Last 7 Days</option>
              <option value="month" ${dateMode === 'month' ? 'selected' : ''}>This Month</option>
              <option value="custom" ${dateMode === 'custom' ? 'selected' : ''}>Custom Range</option>
            </select>
            <input id="sales-from-date" type="date" class="filter-select" value="${TSmart.utils.escapeHtml(fromDate)}" style="display:${dateMode === 'custom' ? '' : 'none'};" aria-label="From date" />
            <input id="sales-to-date" type="date" class="filter-select" value="${TSmart.utils.escapeHtml(toDate)}" style="display:${dateMode === 'custom' ? '' : 'none'};" aria-label="To date" />
            <button type="button" class="btn btn-ghost btn-sm" id="sales-reset-btn">
              <i data-lucide="rotate-ccw"></i>
              <span>Reset</span>
            </button>
          </div>
        </div>

        <div id="sales-table-wrap"></div>

        ${
          cancelledBills.length > 0
            ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Cancelled Bill Audit History</h3>
                <p class="card-subtitle">Bills cancelled with owner permission and stock restoration</p>
              </div>
            </div>
            <div id="cancelled-audit-wrap"></div>
          </div>
        `
            : ''
        }
      `;

      const searchEl = container.querySelector('#sales-search');
      const payEl = container.querySelector('#sales-payment-filter');
      const statusEl = container.querySelector('#sales-status-filter');
      const dateEl = container.querySelector('#sales-date-mode');
      const fromEl = container.querySelector('#sales-from-date');
      const toEl = container.querySelector('#sales-to-date');

      searchEl.addEventListener('input', (e) => {
        query = e.target.value.trim().toLowerCase();
        drawTable();
      });
      payEl.addEventListener('change', (e) => {
        paymentFilter = e.target.value;
        drawTable();
      });
      statusEl.addEventListener('change', (e) => {
        statusFilter = e.target.value;
        drawTable();
      });
      dateEl.addEventListener('change', (e) => {
        dateMode = e.target.value;
        fromEl.style.display = dateMode === 'custom' ? '' : 'none';
        toEl.style.display = dateMode === 'custom' ? '' : 'none';
        drawTable();
      });
      fromEl.addEventListener('change', (e) => {
        fromDate = e.target.value;
        drawTable();
      });
      toEl.addEventListener('change', (e) => {
        toDate = e.target.value;
        drawTable();
      });
      container.querySelector('#sales-reset-btn').addEventListener('click', () => {
        query = '';
        paymentFilter = 'all';
        statusFilter = 'all';
        dateMode = 'all';
        drawPage();
      });

      drawTable();

      if (cancelledBills.length > 0) {
        const { escapeHtml, formatMoney } = TSmart.utils;
        const wrap = container.querySelector('#cancelled-audit-wrap');
        TSmart.DataTable.render(wrap, {
          rows: cancelledBills,
          pageSize: 6,
          columns: [
            { key: 'id', label: 'Invoice #', render: (r) => `<strong>${escapeHtml(r.id)}</strong>` },
            { key: 'cancelledAt', label: 'Cancelled At', render: (r) => escapeHtml(r.cancelledAt || r.date) },
            { key: 'customer', label: 'Customer' },
            { key: 'total', label: 'Amount', align: 'right', render: (r) => `<span class="tabular-nums">${formatMoney(r.total)}</span>` },
            { key: 'cancelReason', label: 'Audit Reason', render: (r) => escapeHtml(r.cancelReason || 'Cancelled by owner') }
          ]
        });
        const nested = wrap.querySelector('.table-card');
        if (nested) {
          nested.style.border = 'none';
          nested.style.boxShadow = 'none';
          nested.style.borderRadius = '0';
        }
      }

      TSmart.icons.refresh(container);
    }

    function drawTable() {
      const { escapeHtml, formatMoney } = TSmart.utils;
      const todayIso = TSmart.utils.localDateIso();
      const monthIso = todayIso.slice(0, 7);
      const weekStart = TSmart.utils.localDateIso(Date.now() - 6 * 86400000);

      const filtered = (TSmart.store.sales || []).filter((s) => {
        const iso = s.isoDate || s.date.slice(0, 10);
        const matchesQuery =
          !query ||
          s.id.toLowerCase().includes(query) ||
          s.customer.toLowerCase().includes(query) ||
          (s.itemSummary || '').toLowerCase().includes(query);
        const matchesPayment = paymentFilter === 'all' || s.payment === paymentFilter;
        const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
        const matchesDate =
          dateMode === 'all' ||
          (dateMode === 'today' && iso === todayIso) ||
          (dateMode === '7d' && iso >= weekStart) ||
          (dateMode === 'month' && iso.startsWith(monthIso)) ||
          (dateMode === 'custom' && (!fromDate || iso >= fromDate) && (!toDate || iso <= toDate));
        return matchesQuery && matchesPayment && matchesStatus && matchesDate;
      });

      TSmart.DataTable.render(container.querySelector('#sales-table-wrap'), {
        rows: filtered,
        initialSortKey: 'date',
        initialSortDir: 'desc',
        columns: [
          { key: 'id', label: 'Invoice #', sortable: true, render: (r) => `<span style="font-weight:600;">${escapeHtml(r.id)}</span>` },
          { key: 'date', label: 'Date', sortable: true },
          { key: 'customer', label: 'Customer', sortable: true },
          { key: 'itemsCount', label: 'Items', align: 'center', sortable: true, render: (r) => `<span class="tabular-nums">${r.itemsCount}</span>` },
          { key: 'total', label: 'Total Amount', align: 'right', sortable: true, render: (r) => `<span class="tabular-nums" style="font-weight:600;">${formatMoney(r.total)}</span>` },
          { key: 'payment', label: 'Payment Method', render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.payment)}</span>` },
          {
            key: 'status',
            label: 'Payment Status',
            render: (r) => {
              const cls =
                r.status === 'Paid'
                  ? 'badge-success'
                  : r.status === 'Cancelled'
                  ? 'badge-danger'
                  : 'badge-warning';
              return `<span class="badge ${cls}">${escapeHtml(r.status)}</span>`;
            }
          },
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) => {
              const canReturn =
                (r.status === 'Paid' || r.status === 'Returned') &&
                (r.items || []).some((it) => it.quantity - (it.returnedQty || 0) > 0);
              return `
                <div style="display:inline-flex;gap:5px;flex-wrap:wrap;justify-content:flex-end;">
                  <button type="button" class="btn btn-secondary btn-sm" data-row-action="view" data-row-id="${escapeHtml(r.id)}">View</button>
                  <button type="button" class="btn btn-secondary btn-sm" data-row-action="print" data-row-id="${escapeHtml(r.id)}">Print / PDF</button>
                  ${
                    canReturn
                      ? `<button type="button" class="btn btn-secondary btn-sm" data-row-action="return" data-row-id="${escapeHtml(r.id)}">Return</button>`
                      : ''
                  }
                  ${
                    r.status === 'Paid' && isOwner
                      ? `<button type="button" class="btn btn-danger-soft btn-sm" data-row-action="cancel" data-row-id="${escapeHtml(r.id)}">Cancel</button>`
                      : ''
                  }
                </div>
              `;
            }
          }
        ],
        onAction(action, rowId) {
          const sale = (TSmart.store.sales || []).find((x) => x.id === rowId);
          if (!sale) return;
          if (action === 'view' || action === 'print') TSmart.invoice.openInvoiceModal(sale);
          if (action === 'return') openReturnModal(sale);
          if (action === 'cancel' && isOwner) openCancelModal(sale);
        }
      });
    }

    drawPage();
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.sales = renderSalesHistoryPage;
})(window);
