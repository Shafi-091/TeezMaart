(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  const EXPENSE_CATEGORIES = ['Rent', 'Electricity', 'Transport', 'Packaging', 'Other expenses'];

  function renderExpensesPage(container) {
    let query = '';
    let categoryFilter = 'all';
    let periodMode = 'all';
    const todayStr = TSmart.utils.localDateIso();
    let dailyDate = todayStr;
    let monthlyMonth = todayStr.slice(0, 7);
    const isOwner = TSmart.auth ? TSmart.auth.isOwner() : true;

    function openExpenseModal(existingExpense) {
      const f = TSmart.forms;
      const isEdit = Boolean(existingExpense);
      const e = existingExpense || {
        title: '',
        category: 'Packaging',
        amount: 500,
        payment: 'UPI',
        date: TSmart.utils.localDateIso(),
        notes: ''
      };

      const catOptions = Array.from(new Set([...EXPENSE_CATEGORIES, e.category].filter(Boolean)));

      f.openModal({
        title: isEdit ? `Edit Expense · ${e.title}` : 'Add Shop Expense',
        submitLabel: isEdit ? 'Update Expense' : 'Save Expense',
        bodyHtml: `
          <div class="form-grid">
            ${f.renderInput({ name: 'title', label: 'Expense Title', value: e.title, placeholder: 'e.g. Carry bags & packaging tape', required: true, fullWidth: true })}
            ${f.renderSelect({ name: 'category', label: 'Category', value: e.category, options: catOptions })}
            ${f.renderInput({ name: 'amount', label: 'Amount', type: 'number', value: e.amount, min: 1, required: true })}
            ${f.renderSelect({ name: 'payment', label: 'Paid Via', value: e.payment, options: ['Cash', 'UPI', 'Card', 'Bank Transfer'] })}
            ${f.renderInput({ name: 'date', label: 'Expense Date', type: 'date', value: e.date, required: true })}
            ${f.renderTextarea({ name: 'notes', label: 'Notes (Optional)', value: e.notes === '—' ? '' : e.notes, placeholder: 'Bill or vendor note', rows: 2 })}
          </div>
        `,
        async onSubmit(values) {
          try {
            const payload = {
              date: values.date || TSmart.utils.localDateIso(),
              title: values.title.trim(),
              category: values.category,
              amount: Number(values.amount) || 0,
              payment: values.payment,
              notes: (values.notes || '').trim()
            };
            if (isEdit) {
              await TSmart.api.updateExpense(existingExpense.id, payload);
              TSmart.utils.showToast('Expense updated.');
            } else {
              await TSmart.api.addExpense(payload);
              TSmart.utils.showToast('Expense saved.');
            }
            drawTable();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Could not save expense.');
            return false;
          }
        }
      });
    }

    function openDeleteExpenseModal(expense) {
      const { escapeHtml, formatMoney } = TSmart.utils;
      TSmart.forms.openModal({
        title: 'Delete Expense',
        submitLabel: 'Delete Permanently',
        bodyHtml: `
          <div style="font-size:13.5px;display:flex;flex-direction:column;gap:10px;">
            <p style="color:var(--text-secondary);">Are you sure you want to delete this expense entry? Only shop owners have permission to delete expenses.</p>
            <div style="padding:10px;background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;">
              <strong>${escapeHtml(expense.title)}</strong> · ${formatMoney(expense.amount)} (${escapeHtml(expense.date)})
            </div>
          </div>
        `,
        async onSubmit() {
          try {
            await TSmart.api.deleteExpense(expense.id);
            TSmart.utils.showToast('Expense deleted.');
            drawTable();
          } catch (err) {
            TSmart.utils.showToast(err?.message || 'Permission denied or delete failed.');
            return false;
          }
        }
      });
    }

    container.innerHTML = `
      <div class="page-header-row">
        <div>
          <h2 style="font-size:18px;font-weight:650;">Expense Management</h2>
          <p style="font-size:13px;color:var(--text-muted);margin-top:2px;">Track rent, electricity, transport, packaging, and other daily shop expenses.</p>
        </div>
        ${
          isOwner
            ? `
          <div class="page-header-actions">
            <button type="button" class="btn btn-primary btn-sm" id="add-expense-btn">
              <i data-lucide="plus"></i>
              <span>Add Expense</span>
            </button>
          </div>
        `
            : ''
        }
      </div>

      <div class="filter-bar">
        <div class="filter-controls">
          <div class="search-input-wrap">
            <i data-lucide="search"></i>
            <input id="exp-search" type="search" class="search-input" placeholder="Search expense title or notes..." />
          </div>
          <select id="exp-cat-filter" class="filter-select" aria-label="Filter by category">
            <option value="all">All Categories</option>
            ${EXPENSE_CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
          </select>
          <select id="exp-period-mode" class="filter-select" aria-label="Period filter">
            <option value="all">All Dates</option>
            <option value="daily">Daily Filter</option>
            <option value="monthly">Monthly Filter</option>
          </select>
          <input id="exp-daily-input" type="date" class="filter-select" value="${dailyDate}" style="display:none;" aria-label="Select date" />
          <input id="exp-monthly-input" type="month" class="filter-select" value="${monthlyMonth}" style="display:none;" aria-label="Select month" />
          <button type="button" class="btn btn-ghost btn-sm" id="exp-reset-btn">
            <i data-lucide="rotate-ccw"></i>
            <span>Reset</span>
          </button>
        </div>
      </div>

      <div id="expenses-table-wrap"></div>
    `;

    function drawTable() {
      const { escapeHtml, formatMoney } = TSmart.utils;
      const filtered = (TSmart.store.expenses || []).filter((e) => {
        const matchesQuery =
          !query ||
          e.title.toLowerCase().includes(query) ||
          (e.notes || '').toLowerCase().includes(query);
        const matchesCat = categoryFilter === 'all' || e.category === categoryFilter;
        const matchesPeriod =
          periodMode === 'all' ||
          (periodMode === 'daily' && e.date === dailyDate) ||
          (periodMode === 'monthly' && String(e.date || '').startsWith(monthlyMonth));
        return matchesQuery && matchesCat && matchesPeriod;
      });

      const totalFiltered = filtered.reduce((sum, e) => sum + e.amount, 0);

      TSmart.DataTable.render(container.querySelector('#expenses-table-wrap'), {
        rows: filtered,
        initialSortKey: 'date',
        initialSortDir: 'desc',
        footerText: `Showing ${filtered.length} expenses · Total: ${formatMoney(totalFiltered)}`,
        columns: [
          { key: 'date', label: 'Date', sortable: true },
          {
            key: 'title',
            label: 'Expense',
            sortable: true,
            render: (r) => `
              <div style="font-weight:600;">${escapeHtml(r.title)}</div>
              <div style="font-size:12px;color:var(--text-muted);">${escapeHtml(r.notes || '—')}</div>
            `
          },
          { key: 'category', label: 'Category', render: (r) => `<span class="badge badge-neutral">${escapeHtml(r.category)}</span>` },
          { key: 'payment', label: 'Paid Via' },
          { key: 'amount', label: 'Amount', align: 'right', sortable: true, render: (r) => `<span class="tabular-nums" style="font-weight:600;">${formatMoney(r.amount)}</span>` },
          {
            key: 'actions',
            label: 'Actions',
            align: 'right',
            render: (r) =>
              isOwner
                ? `
                  <div style="display:inline-flex;gap:6px;">
                    <button type="button" class="btn btn-secondary btn-sm" data-row-action="edit" data-row-id="${escapeHtml(r.id)}">Edit</button>
                    <button type="button" class="btn btn-danger-soft btn-sm" data-row-action="delete" data-row-id="${escapeHtml(r.id)}">Delete</button>
                  </div>
                `
                : `<span style="font-size:12px;color:var(--text-muted);">Owner only</span>`
          }
        ],
        onAction(action, rowId) {
          if (!isOwner) return;
          const exp = (TSmart.store.expenses || []).find((x) => x.id === rowId);
          if (!exp) return;
          if (action === 'edit') openExpenseModal(exp);
          if (action === 'delete') openDeleteExpenseModal(exp);
        }
      });
    }

    const searchEl = container.querySelector('#exp-search');
    const catEl = container.querySelector('#exp-cat-filter');
    const modeEl = container.querySelector('#exp-period-mode');
    const dayEl = container.querySelector('#exp-daily-input');
    const monthEl = container.querySelector('#exp-monthly-input');

    searchEl.addEventListener('input', (e) => {
      query = e.target.value.trim().toLowerCase();
      drawTable();
    });
    catEl.addEventListener('change', (e) => {
      categoryFilter = e.target.value;
      drawTable();
    });
    modeEl.addEventListener('change', (e) => {
      periodMode = e.target.value;
      dayEl.style.display = periodMode === 'daily' ? '' : 'none';
      monthEl.style.display = periodMode === 'monthly' ? '' : 'none';
      drawTable();
    });
    dayEl.addEventListener('change', (e) => {
      dailyDate = e.target.value;
      drawTable();
    });
    monthEl.addEventListener('change', (e) => {
      monthlyMonth = e.target.value;
      drawTable();
    });
    container.querySelector('#exp-reset-btn').addEventListener('click', () => {
      query = '';
      categoryFilter = 'all';
      periodMode = 'all';
      searchEl.value = '';
      catEl.value = 'all';
      modeEl.value = 'all';
      dayEl.style.display = 'none';
      monthEl.style.display = 'none';
      drawTable();
    });

    const addBtn = container.querySelector('#add-expense-btn');
    if (addBtn) addBtn.addEventListener('click', () => openExpenseModal(null));

    drawTable();
    TSmart.icons.refresh(container);
  }

  TSmart.pages = TSmart.pages || {};
  TSmart.pages.expenses = renderExpensesPage;
})(window);
