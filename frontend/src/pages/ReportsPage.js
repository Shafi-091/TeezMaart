(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderReportsPage(container) {
    const todayIso = TSmart.utils.localDateIso();
    let periodMode = 'monthly';
    let fromDate = todayIso.slice(0, 7) + '-01';
    let toDate = todayIso;

    function getDateBounds() {
      const today = TSmart.utils.localDateIso();
      if (periodMode === 'daily') return { start: today, end: today, label: `Daily (${today})` };
      if (periodMode === 'weekly') {
        const start = TSmart.utils.localDateIso(Date.now() - 6 * 86400000);
        return { start, end: today, label: `Weekly (${start} to ${today})` };
      }
      if (periodMode === 'monthly') {
        const start = `${today.slice(0, 7)}-01`;
        return { start, end: today, label: `Monthly (${today.slice(0, 7)})` };
      }
      return {
        start: fromDate || '1970-01-01',
        end: toDate || today,
        label: `${fromDate || 'Start'} to ${toDate || today}`
      };
    }

    function draw() {
      const { sales, expenses, products, shop } = TSmart.store;
      const { formatMoney, escapeHtml, getStockStatus } = TSmart.utils;
      const bounds = getDateBounds();

      const inRange = (d) => (!bounds.start || d >= bounds.start) && (!bounds.end || d <= bounds.end);

      const rangeSales = sales.filter((s) => inRange(s.isoDate || s.date.slice(0, 10)));
      const paidSales = rangeSales.filter((s) => s.status === 'Paid');
      const returnedSales = rangeSales.filter((s) => s.status === 'Returned' || s.status === 'Refunded');
      const rangeExpenses = expenses.filter((e) => inRange(e.date));

      const grossSales = paidSales.reduce((sum, s) => sum + s.subtotal + s.tax, 0);
      const totalDiscounts = paidSales.reduce((sum, s) => sum + (s.discountAmount || 0), 0);
      const returnedValue = returnedSales.reduce((sum, s) => sum + s.total, 0);
      const netSales = paidSales.reduce((sum, s) => sum + s.total, 0);
      const totalTax = paidSales.reduce((sum, s) => sum + (s.tax || 0), 0);
      const totalExpenses = rangeExpenses.reduce((sum, e) => sum + e.amount, 0);

      // Build variant cost lookup for COGS and product-wise sales from actual sale_items
      const costByVariantId = {};
      products.forEach((v) => {
        costByVariantId[v.id] = Number(v.costPrice) || 0;
      });

      let totalCogs = 0;
      const productPerfMap = new Map();
      paidSales.forEach((sale) => {
        (sale.items || []).forEach((it) => {
          const activeQty = Math.max(0, (it.quantity || 0) - (it.returnedQty || 0));
          if (activeQty <= 0) return;
          const unitCost = costByVariantId[it.variantId] || 0;
          totalCogs += unitCost * activeQty;

          const key = it.productName;
          if (!productPerfMap.has(key)) {
            productPerfMap.set(key, { name: key, units: 0, revenue: 0, cost: 0 });
          }
          const entry = productPerfMap.get(key);
          entry.units += activeQty;
          entry.revenue += (it.unitPrice || 0) * activeQty;
          entry.cost += unitCost * activeQty;
        });
      });

      const productPerfRows = Array.from(productPerfMap.values()).sort((a, b) => b.units - a.units);
      const estimatedProfit = netSales - totalTax - totalCogs - totalExpenses;

      const paymentBreakdown = ['UPI', 'Cash', 'Card'].map((mode) => {
        const list = paidSales.filter((s) => s.payment === mode);
        return {
          label: mode,
          count: list.length,
          amount: list.reduce((sum, s) => sum + s.total, 0)
        };
      });

      const expenseCatsMap = new Map();
      rangeExpenses.forEach((e) => {
        expenseCatsMap.set(e.category, (expenseCatsMap.get(e.category) || 0) + e.amount);
      });
      const expenseSummary = Array.from(expenseCatsMap.entries()).map(([category, amount]) => ({ category, amount }));

      const totalStockPieces = products.reduce((sum, p) => sum + (Number(p.stock) || 0), 0);
      const stockValueCost = products.reduce((sum, p) => sum + Math.max(0, Number(p.stock) || 0) * (Number(p.costPrice) || 0), 0);
      const stockValueRetail = products.reduce((sum, p) => sum + Math.max(0, Number(p.stock) || 0) * (Number(p.sellingPrice) || 0), 0);
      const lowStockReport = products.filter((p) => getStockStatus(p.stock, p.lowStockAlertQty).key !== 'in');

      container.innerHTML = `
        <div class="page-header-row">
          <div>
            <h2 style="font-size:18px;font-weight:650;">Shop Reports</h2>
            <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Calculated from actual sales, variant costs, returns, and expenses (${escapeHtml(bounds.label)}).</p>
          </div>
          <div class="page-header-actions">
            <select id="rep-period-mode" class="filter-select" aria-label="Report period">
              <option value="daily" ${periodMode === 'daily' ? 'selected' : ''}>Daily (Today)</option>
              <option value="weekly" ${periodMode === 'weekly' ? 'selected' : ''}>Weekly (7 Days)</option>
              <option value="monthly" ${periodMode === 'monthly' ? 'selected' : ''}>Monthly</option>
              <option value="custom" ${periodMode === 'custom' ? 'selected' : ''}>Custom Range</option>
            </select>
            <input id="rep-from-date" type="date" class="filter-select" value="${escapeHtml(fromDate)}" style="display:${periodMode === 'custom' ? '' : 'none'};" aria-label="From date" />
            <input id="rep-to-date" type="date" class="filter-select" value="${escapeHtml(toDate)}" style="display:${periodMode === 'custom' ? '' : 'none'};" aria-label="To date" />
            <button type="button" class="btn btn-secondary btn-sm" id="rep-csv-btn">
              <i data-lucide="download"></i>
              <span>Export CSV</span>
            </button>
            <button type="button" class="btn btn-secondary btn-sm" id="rep-print-btn">
              <i data-lucide="printer"></i>
              <span>Print / PDF</span>
            </button>
          </div>
        </div>

        <section class="kpi-grid">
          <div class="kpi-card">
            <div>
              <div class="kpi-label">Gross Sales (Before Disc.)</div>
              <div class="kpi-value tabular-nums">${formatMoney(grossSales)}</div>
              <div class="kpi-note">Discounts: -${formatMoney(totalDiscounts)} · Returns: ${formatMoney(returnedValue)}</div>
            </div>
            <span class="kpi-icon"><i data-lucide="trending-up"></i></span>
          </div>

          <div class="kpi-card">
            <div>
              <div class="kpi-label">Net Collected Sales</div>
              <div class="kpi-value tabular-nums">${formatMoney(netSales)}</div>
              <div class="kpi-note">${paidSales.length} paid bills · GST: ${formatMoney(totalTax)}</div>
            </div>
            <span class="kpi-icon success"><i data-lucide="receipt"></i></span>
          </div>

          <div class="kpi-card">
            <div>
              <div class="kpi-label">Expenses & COGS</div>
              <div class="kpi-value tabular-nums">${formatMoney(totalExpenses + totalCogs)}</div>
              <div class="kpi-note">Cost: ${formatMoney(totalCogs)} · Expenses: ${formatMoney(totalExpenses)}</div>
            </div>
            <span class="kpi-icon warning"><i data-lucide="wallet"></i></span>
          </div>

          <div class="kpi-card">
            <div>
              <div class="kpi-label">Estimated Profit</div>
              <div class="kpi-value tabular-nums" style="color:${estimatedProfit >= 0 ? 'var(--success)' : 'var(--danger)'};">${formatMoney(estimatedProfit)}</div>
              <div class="kpi-note">Net ex-tax minus COGS & expenses</div>
            </div>
            <span class="kpi-icon ${estimatedProfit >= 0 ? 'success' : 'warning'}"><i data-lucide="badge-indian-rupee"></i></span>
          </div>
        </section>

        <section class="equal-two-col">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Payment Method Summary</h3>
                <p class="card-subtitle">Paid bills breakdown</p>
              </div>
            </div>
            <div class="card-body mini-bars">
              ${paymentBreakdown
                .map((row) => {
                  const pct = netSales > 0 ? Math.round((row.amount / netSales) * 100) : 0;
                  return `
                    <div class="bar-row">
                      <div class="bar-row-top">
                        <span style="font-weight:600;">${row.label} (${row.count} bills)</span>
                        <span class="tabular-nums">${formatMoney(row.amount)} (${pct}%)</span>
                      </div>
                      <div class="bar-track"><div class="bar-fill" style="width:${pct}%;"></div></div>
                    </div>
                  `;
                })
                .join('')}
            </div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Expense Summary & Stock Valuation</h3>
                <p class="card-subtitle">${shop.name} · Current inventory snapshot</p>
              </div>
            </div>
            <div class="card-body" style="display:flex;flex-direction:column;gap:10px;font-size:13px;">
              <div style="display:flex;justify-content:space-between;padding:8px 10px;background:var(--bg-subtle);border-radius:8px;">
                <span>Current Stock (${totalStockPieces} pcs)</span>
                <strong class="tabular-nums">Cost ${formatMoney(stockValueCost)} · Retail ${formatMoney(stockValueRetail)}</strong>
              </div>
              ${
                expenseSummary.length === 0
                  ? `<p style="color:var(--text-muted);">No expenses logged in selected period.</p>`
                  : expenseSummary
                      .map(
                        (ex) => `
                    <div style="display:flex;justify-content:space-between;padding:4px 2px;border-bottom:1px solid var(--border);">
                      <span>${escapeHtml(ex.category)}</span>
                      <strong class="tabular-nums">${formatMoney(ex.amount)}</strong>
                    </div>
                  `
                      )
                      .join('')
              }
            </div>
          </div>
        </section>

        <section class="equal-two-col">
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Product-Wise & Best-Selling T-Shirts</h3>
                <p class="card-subtitle">Sorted by units sold in selected period</p>
              </div>
            </div>
            <div id="rep-product-perf"></div>
          </div>

          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Low-Stock Report (${lowStockReport.length})</h3>
                <p class="card-subtitle">Variants at or below alert threshold</p>
              </div>
            </div>
            <div id="rep-low-stock"></div>
          </div>
        </section>
      `;

      TSmart.DataTable.render(container.querySelector('#rep-product-perf'), {
        rows: productPerfRows,
        pageSize: 8,
        emptyTitle: 'No product sales in period',
        emptyDescription: 'Billed T-shirts will be ranked here.',
        columns: [
          { key: 'name', label: 'T-Shirt' },
          { key: 'units', label: 'Units Sold', align: 'center', render: (r) => `<span class="tabular-nums">${r.units}</span>` },
          { key: 'revenue', label: 'Revenue', align: 'right', render: (r) => `<span class="tabular-nums" style="font-weight:600;">${formatMoney(r.revenue)}</span>` },
          { key: 'profit', label: 'Gross Margin', align: 'right', render: (r) => `<span class="tabular-nums">${formatMoney(r.revenue - r.cost)}</span>` }
        ]
      });

      TSmart.DataTable.render(container.querySelector('#rep-low-stock'), {
        rows: lowStockReport,
        pageSize: 8,
        emptyTitle: 'No low-stock items',
        emptyDescription: 'All variants are above alert quantity.',
        columns: [
          { key: 'name', label: 'T-Shirt', render: (r) => `${escapeHtml(r.name)} (${escapeHtml(r.color)}/${escapeHtml(r.size)})` },
          { key: 'sku', label: 'SKU' },
          {
            key: 'stock',
            label: 'Stock',
            align: 'right',
            render: (r) => {
              const st = getStockStatus(r.stock, r.lowStockAlertQty);
              return `<span class="badge ${st.badge} tabular-nums">${r.stock} pcs</span>`;
            }
          }
        ]
      });

      ['#rep-product-perf .table-card', '#rep-low-stock .table-card'].forEach((sel) => {
        const el = container.querySelector(sel);
        if (el) {
          el.style.border = 'none';
          el.style.boxShadow = 'none';
          el.style.borderRadius = '0';
        }
      });

      container.querySelector('#rep-period-mode').addEventListener('change', (e) => {
        periodMode = e.target.value;
        draw();
      });
      container.querySelector('#rep-from-date').addEventListener('change', (e) => {
        fromDate = e.target.value;
        draw();
      });
      container.querySelector('#rep-to-date').addEventListener('change', (e) => {
        toDate = e.target.value;
        draw();
      });

      container.querySelector('#rep-csv-btn').addEventListener('click', () => {
        const rows = productPerfRows.map((p) => [
          bounds.label,
          p.name,
          p.units,
          p.revenue.toFixed(2),
          p.cost.toFixed(2),
          (p.revenue - p.cost).toFixed(2)
        ]);
        rows.push(['SUMMARY', 'Net Sales / Expenses / Est. Profit', paidSales.length, netSales.toFixed(2), totalExpenses.toFixed(2), estimatedProfit.toFixed(2)]);
        TSmart.utils.downloadCsv(
          `tsmart-report-${bounds.start}-to-${bounds.end}.csv`,
          ['Period', 'Product / Summary', 'Units / Bills', 'Revenue', 'Cost / Expenses', 'Margin / Profit'],
          rows
        );
        TSmart.utils.showToast('Report CSV downloaded.');
      });

      container.querySelector('#rep-print-btn').addEventListener('click', () => {
        global.print();
      });

      TSmart.icons.refresh(container);
    }

    draw();
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.reports = renderReportsPage;
})(window);
