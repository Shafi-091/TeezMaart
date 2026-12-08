(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function createSearchFilterBar(container, config) {
    const { escapeHtml } = TSmart.utils;
    const {
      searchPlaceholder = 'Search...',
      searchValue = '',
      filters = [],
      rightHtml = '',
      onChange
    } = config;

    const filterHtml = filters
      .map((f) => {
        const opts = f.options
          .map((opt) => {
            const val = typeof opt === 'object' ? opt.value : opt;
            const label = typeof opt === 'object' ? opt.label : opt;
            const selected = String(val) === String(f.value) ? 'selected' : '';
            return `<option value="${escapeHtml(val)}" ${selected}>${escapeHtml(label)}</option>`;
          })
          .join('');
        return `<select class="filter-select" data-filter-key="${escapeHtml(f.key)}" aria-label="${escapeHtml(f.label || f.key)}">${opts}</select>`;
      })
      .join('');

    container.innerHTML = `
      <div class="filter-bar">
        <div class="filter-controls">
          <div class="search-input-wrap">
            <i data-lucide="search"></i>
            <input
              type="search"
              class="search-input"
              data-role="search"
              value="${escapeHtml(searchValue)}"
              placeholder="${escapeHtml(searchPlaceholder)}"
            />
          </div>
          ${filterHtml}
          <button type="button" class="btn btn-ghost btn-sm" data-role="reset" title="Reset filters">
            <i data-lucide="rotate-ccw"></i>
            <span>Reset</span>
          </button>
        </div>
        ${rightHtml ? `<div class="filter-right">${rightHtml}</div>` : ''}
      </div>
    `;

    TSmart.icons.refresh(container);

    const state = {
      search: searchValue,
      filters: Object.fromEntries(filters.map((f) => [f.key, f.value || 'all']))
    };

    const searchInput = container.querySelector('[data-role="search"]');
    searchInput.addEventListener('input', (e) => {
      state.search = e.target.value;
      onChange({ ...state });
    });

    container.querySelectorAll('[data-filter-key]').forEach((select) => {
      select.addEventListener('change', (e) => {
        state.filters[select.dataset.filterKey] = e.target.value;
        onChange({ ...state });
      });
    });

    container.querySelector('[data-role="reset"]').addEventListener('click', () => {
      state.search = '';
      searchInput.value = '';
      container.querySelectorAll('[data-filter-key]').forEach((select) => {
        const def = select.options[0] ? select.options[0].value : 'all';
        select.value = def;
        state.filters[select.dataset.filterKey] = def;
      });
      onChange({ ...state });
    });
  }

  TSmart.SearchFilterBar = {
    render: createSearchFilterBar
  };
})(window);
