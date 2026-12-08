(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderDataTable(container, options) {
    const { escapeHtml } = TSmart.utils;
    const {
      columns = [],
      rows = [],
      emptyTitle = 'No matching records',
      emptyDescription = 'Try adjusting your search or filter selection.',
      emptyIcon = 'inbox',
      footerText = '',
      pageSize = 12,
      onAction
    } = options;

    let sortKey = options.initialSortKey || null;
    let sortDir = options.initialSortDir || 'asc';
    let currentPage = 1;

    function getSortedRows() {
      if (!sortKey) return rows;
      return [...rows].sort((a, b) => {
        const av = a[sortKey];
        const bv = b[sortKey];
        if (typeof av === 'number' && typeof bv === 'number') {
          return sortDir === 'asc' ? av - bv : bv - av;
        }
        return sortDir === 'asc'
          ? String(av ?? '').localeCompare(String(bv ?? ''))
          : String(bv ?? '').localeCompare(String(av ?? ''));
      });
    }

    function draw() {
      const sortedRows = getSortedRows();
      const totalRows = sortedRows.length;
      const totalPages = Math.max(1, Math.ceil(totalRows / pageSize));
      if (currentPage > totalPages) currentPage = totalPages;
      const startIdx = (currentPage - 1) * pageSize;
      const pageRows = sortedRows.slice(startIdx, startIdx + pageSize);

      const headHtml = columns
        .map((col) => {
          const sortable = Boolean(col.sortable);
          const isSorted = sortKey === col.key;
          const sortIcon = isSorted
            ? sortDir === 'asc'
              ? 'arrow-up'
              : 'arrow-down'
            : 'arrow-up-down';
          return `
            <th
              class="${sortable ? 'sortable' : ''}"
              data-sort-key="${sortable ? escapeHtml(col.key) : ''}"
              style="${col.align ? `text-align:${escapeHtml(col.align)};` : ''}"
            >
              <span class="th-sort-inner">
                <span>${escapeHtml(col.label)}</span>
                ${sortable ? `<i data-lucide="${sortIcon}"></i>` : ''}
              </span>
            </th>
          `;
        })
        .join('');

      let bodyHtml = '';
      if (pageRows.length === 0) {
        bodyHtml = `
          <tr>
            <td colspan="${columns.length}">
              <div class="empty-state">
                <i data-lucide="${escapeHtml(emptyIcon)}"></i>
                <div class="empty-state-title">${escapeHtml(emptyTitle)}</div>
                <div class="empty-state-desc">${escapeHtml(emptyDescription)}</div>
              </div>
            </td>
          </tr>
        `;
      } else {
        bodyHtml = pageRows
          .map((row) => {
            const cells = columns
              .map((col) => {
                const content =
                  typeof col.render === 'function'
                    ? col.render(row)
                    : escapeHtml(row[col.key]);
                return `<td style="${col.align ? `text-align:${escapeHtml(col.align)};` : ''}">${content}</td>`;
              })
              .join('');
            return `<tr>${cells}</tr>`;
          })
          .join('');
      }

      const defaultSummary =
        totalRows === 0
          ? '0 entries'
          : `Showing ${startIdx + 1}–${startIdx + pageRows.length} of ${totalRows}`;
      const summary = footerText || defaultSummary;

      const paginationHtml =
        totalPages > 1
          ? `
            <div style="display:inline-flex;align-items:center;gap:6px;">
              <button type="button" class="btn btn-secondary btn-sm" data-page-nav="prev" ${currentPage <= 1 ? 'disabled' : ''}>Prev</button>
              <span class="tabular-nums" style="font-size:12px;">Page ${currentPage} of ${totalPages}</span>
              <button type="button" class="btn btn-secondary btn-sm" data-page-nav="next" ${currentPage >= totalPages ? 'disabled' : ''}>Next</button>
            </div>
          `
          : '';

      container.innerHTML = `
        <div class="table-card">
          <div class="table-scroll">
            <table class="data-table">
              <thead><tr>${headHtml}</tr></thead>
              <tbody>${bodyHtml}</tbody>
            </table>
          </div>
          <div class="table-footer">
            <span>${escapeHtml(summary)}</span>
            ${paginationHtml}
          </div>
        </div>
      `;

      TSmart.icons.refresh(container);

      container.querySelectorAll('th.sortable').forEach((th) => {
        th.addEventListener('click', () => {
          const key = th.dataset.sortKey;
          if (!key) return;
          if (sortKey === key) {
            sortDir = sortDir === 'asc' ? 'desc' : 'asc';
          } else {
            sortKey = key;
            sortDir = 'asc';
          }
          currentPage = 1;
          draw();
        });
      });

      const prevBtn = container.querySelector('[data-page-nav="prev"]');
      const nextBtn = container.querySelector('[data-page-nav="next"]');
      if (prevBtn) {
        prevBtn.addEventListener('click', () => {
          if (currentPage > 1) {
            currentPage -= 1;
            draw();
          }
        });
      }
      if (nextBtn) {
        nextBtn.addEventListener('click', () => {
          if (currentPage < totalPages) {
            currentPage += 1;
            draw();
          }
        });
      }

      if (typeof onAction === 'function') {
        container.querySelectorAll('[data-row-action]').forEach((btn) => {
          btn.addEventListener('click', () => {
            onAction(btn.dataset.rowAction, btn.dataset.rowId);
          });
        });
      }
    }

    draw();
  }

  TSmart.DataTable = {
    render: renderDataTable
  };
})(window);
