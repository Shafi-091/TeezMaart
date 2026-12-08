(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function renderInput({
    name,
    label,
    type = 'text',
    value = '',
    placeholder = '',
    required = false,
    min,
    step,
    hint = '',
    fullWidth = false
  }) {
    const { escapeHtml } = TSmart.utils;
    return `
      <div class="form-field ${fullWidth ? 'full-width' : ''}">
        <label class="form-label" for="field-${escapeHtml(name)}">
          ${escapeHtml(label)}${required ? ' <span class="required-mark">*</span>' : ''}
        </label>
        <input
          id="field-${escapeHtml(name)}"
          name="${escapeHtml(name)}"
          type="${escapeHtml(type)}"
          class="form-control"
          value="${escapeHtml(value)}"
          placeholder="${escapeHtml(placeholder)}"
          ${required ? 'required' : ''}
          ${min !== undefined ? `min="${escapeHtml(min)}"` : ''}
          ${step !== undefined ? `step="${escapeHtml(step)}"` : ''}
        />
        ${hint ? `<span class="form-hint">${escapeHtml(hint)}</span>` : ''}
      </div>
    `;
  }

  function renderSelect({
    name,
    label,
    value = '',
    options = [],
    required = false,
    fullWidth = false
  }) {
    const { escapeHtml } = TSmart.utils;
    const optsHtml = options
      .map((opt) => {
        const val = typeof opt === 'object' ? opt.value : opt;
        const text = typeof opt === 'object' ? opt.label : opt;
        const selected = String(val) === String(value) ? 'selected' : '';
        return `<option value="${escapeHtml(val)}" ${selected}>${escapeHtml(text)}</option>`;
      })
      .join('');

    return `
      <div class="form-field ${fullWidth ? 'full-width' : ''}">
        <label class="form-label" for="field-${escapeHtml(name)}">
          ${escapeHtml(label)}${required ? ' <span class="required-mark">*</span>' : ''}
        </label>
        <select id="field-${escapeHtml(name)}" name="${escapeHtml(name)}" class="form-control" ${required ? 'required' : ''}>
          ${optsHtml}
        </select>
      </div>
    `;
  }

  function renderTextarea({ name, label, value = '', placeholder = '', rows = 3, fullWidth = true }) {
    const { escapeHtml } = TSmart.utils;
    return `
      <div class="form-field ${fullWidth ? 'full-width' : ''}">
        <label class="form-label" for="field-${escapeHtml(name)}">${escapeHtml(label)}</label>
        <textarea
          id="field-${escapeHtml(name)}"
          name="${escapeHtml(name)}"
          class="form-control"
          rows="${rows}"
          placeholder="${escapeHtml(placeholder)}"
        >${escapeHtml(value)}</textarea>
      </div>
    `;
  }

  function renderToggle({ name, title, description = '', checked = false }) {
    const { escapeHtml } = TSmart.utils;
    return `
      <div class="toggle-row">
        <div>
          <div style="font-weight:600;font-size:13.5px;color:var(--text-primary);">${escapeHtml(title)}</div>
          ${description ? `<div style="font-size:12.5px;color:var(--text-muted);margin-top:2px;">${escapeHtml(description)}</div>` : ''}
        </div>
        <label class="switch">
          <input type="checkbox" name="${escapeHtml(name)}" ${checked ? 'checked' : ''} />
          <span class="switch-slider"></span>
        </label>
      </div>
    `;
  }

  function openModal({ title, bodyHtml, submitLabel = 'Save', cancelLabel = 'Cancel', hideSubmit = false, size = 'md', onSubmit }) {
    const root = document.getElementById('modal-root');
    if (!root) return;
    const { escapeHtml } = TSmart.utils;
    const sizeClass = size === 'xl' ? 'modal-card-xl' : size === 'lg' ? 'modal-card-lg' : '';

    root.innerHTML = `
      <div class="modal-backdrop" id="active-modal-backdrop" role="dialog" aria-modal="true">
        <div class="modal-card ${sizeClass}">
          <div class="modal-header">
            <h2 class="modal-title">${escapeHtml(title)}</h2>
            <button type="button" class="icon-btn" id="modal-close-btn" aria-label="Close modal">
              <i data-lucide="x"></i>
            </button>
          </div>
          <form id="modal-form">
            <div class="modal-body">${bodyHtml}</div>
            <div class="modal-footer">
              <button type="button" class="btn btn-secondary" id="modal-cancel-btn">${escapeHtml(cancelLabel)}</button>
              ${hideSubmit ? '' : `<button type="submit" class="btn btn-primary">${escapeHtml(submitLabel)}</button>`}
            </div>
          </form>
        </div>
      </div>
    `;
    TSmart.icons.refresh(root);

    const close = () => {
      root.innerHTML = '';
    };

    root.querySelector('#modal-close-btn').addEventListener('click', close);
    root.querySelector('#modal-cancel-btn').addEventListener('click', close);
    root.querySelector('#active-modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'active-modal-backdrop') close();
    });

    const form = root.querySelector('#modal-form');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (typeof onSubmit === 'function') {
        const formData = new FormData(form);
        const values = Object.fromEntries(formData.entries());
        const shouldClose = await onSubmit(values, close, form);
        if (shouldClose !== false) close();
      } else {
        close();
      }
    });
    return { root, form, close };
  }

  TSmart.forms = {
    renderInput,
    renderSelect,
    renderTextarea,
    renderToggle,
    openModal
  };
})(window);
