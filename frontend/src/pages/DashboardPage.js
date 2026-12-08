(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderDashboardPage(container) {
    let dateRange = 'today';
    const isOwner = TSmart.auth ? TSmart.auth.isOwner() : true;

    function draw() {
      const { sales, products, catalogProducts, customers, expenses, shop } = TSmart.store;
      const { formatMoney, escapeHtml, getStockStatus } = TSmart.utils;

      const todayIso = TSmart.utils.localDateIso();
      const monthIso = todayIso.slice(0, 7);
      const weekStart = TSmart.utils.localDateIso(Date.now() - 6 * 86400000);

      const paidSales = sales.filter((s) => s.status === 'Paid');
      const todayPaid = paidSales.filter((s) => (s.isoDate || s.date.slice(0, 10)) === todayIso);
      const monthPaid = paidSales.filter((s) => (s.isoDate || s.date.slice(0, 10)).startsWith(monthIso));

      const todayRevenue = todayPaid.reduce((sum, s) => sum + s.total, 0);
      const monthRevenue = monthPaid.reduce((sum, s) => sum + s.total, 0);

      const activeCatalogCount =
        catalogProducts && catalogProducts.length > 0
          ? catalogProducts.filter((p) => p.isActive).length
          : new Set(products.map((p) => p.productId || p.name)).size;
      const totalVariants = products.length;
      const totalPieces = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
      const stockCostValue = products.reduce((sum, p) => sum + Math.max(0, Number(p.stock) || 0) * (Number(p.costPrice) || 0), 0);
      const nonWalkinCustomers = customers.filter((c) => c.tag !== 'Walk-in').length;
      const lowStockItems = products.filter((p) => getStockStatus(p.stock, p.lowStockAlertQty).key !== 'in');

      const filterByRange = (isoDate) => {
        if (dateRange === 'today') return isoDate === todayIso;
        if (dateRange === '7d') return isoDate >= weekStart;
        if (dateRange === 'month') return String(isoDate || '').startsWith(monthIso);
        return true;
      };

      const filteredSales = sales.filter((s) => filterByRange(s.isoDate || s.date.slice(0, 10)));
      const filteredExpenses = expenses.filter((e) => filterByRange(e.date));

      container.innerHTML = `
        <div class="page-header-row">
          <div>
            <h2 style="font-size:18px;font-weight:650;">Shop Overview</h2>
            <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Live metrics from your T-shirt shop database.</p>
          </div>
          <div class="page-header-actions">
            <select id="dash-date-filter" class="filter-select" aria-label="Dashboard activity date filter">
              <option value="today" ${dateRange === 'today' ? 'selected' : ''}>Today</option>
              <option value="7d" ${dateRange === '7d' ? 'selected' : ''}>Last 7 Days</option>
              <option value="month" ${dateRange === 'month' ? 'selected' : ''}>This Month</option>
              <option value="all" ${dateRange === 'all' ? 'selected' : ''}>All Records</option>
            </select>
            <a href="#/billing" class="btn btn-primary btn-sm">
              <i data-lucide="receipt"></i>
              <span>Open Billing / POS</span>
            </a>
          </div>
        </div>

        <section class="kpi-grid">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Today's Sales</div>
              <div class="kpi-value tabular-nums">${formatMoney(todayRevenue)}</div>
              <div class="kpi-note">${todayPaid.length} bill${todayPaid.length === 1 ? '' : 's'} today</div>
            </div>
            <span class="kpi-icon"><i data-lucide="indian-rupee"></i></span>
          </div>

          <div class="kpi-card">
            <div>
              <div class="kpi-label">Sales This Month</div>
              <div class="kpi-value tabular-nums">${formatMoney(monthRevenue)}</div>
              <div class="kpi-note">${monthPaid.length} paid bills in ${monthIso}</div>
            </div>
            <span class="kpi-icon success"><i data-lucide="trending-up"></i></span>
          </div>

          <div class="kpi-card">
            <div>
              <div class="kpi-label">Catalog & Stock Value</div>
              <div class="kpi-value tabular-nums">${formatMoney(stockCostValue)}</div>
              <div class="kpi-note">${activeCatalogCount} products (${totalVariants} variants · ${totalPieces} pcs)</div>
            </div>
            <span class="kpi-icon"><i data-lucide="shirt"></i></span>
          </div>

          <div class="kpi-card">
            <div>
              <div class="kpi-label">Customers & Alerts</div>
              <div class="kpi-value tabular-nums">${customers.length} <span style="font-size:13px;font-weight:500;color:var(--text-muted);">(${nonWalkinCustomers} saved)</span></div>
              <div class="kpi-note">${lowStockItems.length} low/out-of-stock variants</div>
            </div>
            <span class="kpi-icon ${lowStockItems.length > 0 ? 'warning' : 'success'}"><i data-lucide="users"></i></span>
          </div>
        </section>

        <section class="two-col-grid">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Sales</h3>
                <p class="card-subtitle">Latest invoices for selected period</p>
              </div>
              <a href="#/sales" class="btn btn-ghost btn-sm">View all</a>
            </div>
            <div id="dashboard-recent-sales"></div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Low-Stock Products</h3>
                <p class="card-subtitle">Variants at or below alert threshold (${shop.lowStockThreshold} pcs default)</p>
              </div>
              ${isOwner ? `<a href="#/stock" class="btn btn-ghost btn-sm">Restock</a>` : ''}
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:9px;max-height:280px;overflow-y:auto;">
              ${
                lowStockItems.length === 0
                  ? `<div class="empty-state" style="padding:20px;"><i data-lucide="check-circle-2"></i><div class="empty-state-title">Stock levels healthy</div><div class="empty-state-desc">No T-shirt variants are below alert quantity.</div></div>`
                  : lowStockItems
                      .slice(0, 8)
                      .map((item) => {
                        const st = getStockStatus(item.stock, item.lowStockAlertQty);
                        return `
                          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:9px 11px;border:1px solid var(--border);border-radius:9px;">
                            <div>
                              <div style="font-weight:600;font-size:13px;">${escapeHtml(item.name)}</div>
                              <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(item.color)} / ${escapeHtml(item.size)} · ${escapeHtml(item.sku)}</div>
                            </div>
                            <span class="badge ${st.badge} tabular-nums">${item.stock} left</span>
                          </div>
                        `;
                      })
                      .join('')
              }
            </div>
          </div>
        </section>

        ${
          isOwner
            ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Recent Expenses</h3>
                <p class="card-subtitle">Shop expenses recorded in selected period</p>
              </div>
              <a href="#/expenses" class="btn btn-ghost btn-sm">Manage expenses</a>
            </div>
            <div id="dashboard-recent-expenses"></div>
          </div>
        `
            : ''
        }
      `;

      TSmart.DataTable.render(container.querySelector('#dashboard-recent-sales'), {
        rows: filteredSales.slice(0, 6),
        pageSize: 6,
        emptyTitle: 'No sales in this period',
        emptyDescription: 'Completed POS bills will appear here.',
        columns: [
          { key: 'id', label: 'Invoice #', render: (r) => `<span style="font-weight:600;">${escapeHtml(r.id)}</span>` },
          { key: 'customer', label: 'Customer' },
          { key: 'payment', label: 'Mode', render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.payment)}</span>` },
          { key: 'status', label: 'Status', render: (r) => `<span class="badge ${r.status === 'Paid' ? 'badge-success' : 'badge-warning'}">${escapeHtml(r.status)}</span>` },
          { key: 'total', label: 'Amount', align: 'right', render: (r) => `<span class="tabular-nums" style="font-weight:600;">${formatMoney(r.total)}</span>` }
        ]
      });

      const nestedSales = container.querySelector('#dashboard-recent-sales .table-card');
      if (nestedSales) {
        nestedSales.style.border = 'none';
        nestedSales.style.boxShadow = 'none';
        nestedSales.style.borderRadius = '0';
      }

      if (isOwner) {
        TSmart.DataTable.render(container.querySelector('#dashboard-recent-expenses'), {
          rows: filteredExpenses.slice(0, 5),
          pageSize: 5,
          emptyTitle: 'No expenses in this period',
          emptyDescription: 'Recorded shop expenses will appear here.',
          columns: [
            { key: 'date', label: 'Date' },
            { key: 'title', label: 'Expense' },
            { key: 'category', label: 'Category', render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.category)}</span>` },
            { key: 'amount', label: 'Amount', align: 'right', render: (r) => `<span class="tabular-nums" style="font-weight:600;">${formatMoney(r.amount)}</span>` }
          ]
        });

        const nestedExp = container.querySelector('#dashboard-recent-expenses .table-card');
        if (nestedExp) {
          nestedExp.style.border = 'none';
          nestedExp.style.boxShadow = 'none';
          nestedExp.style.borderRadius = '0';
        }
      }

      container.querySelector('#dash-date-filter').addEventListener('change', (e) => {
        dateRange = e.target.value;
        draw();
      });

      TSmart.icons.refresh(container);
    }

    draw();
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.dashboard = renderDashboardPage;
})(window);
