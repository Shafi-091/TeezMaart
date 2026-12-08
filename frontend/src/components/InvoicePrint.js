(function (global) {
  const TSmart = (global.TSmart = global.TSmart || {});

  function parseVariantLabel(label) {
    const parts = String(label || '').split('·').map((s) => s.trim());
    return {
      color: parts[0] || '—',
      size: parts[1] || '—'
    };
  }

  function buildInvoiceMarkup(sale, format = '80mm') {
    const shop = TSmart.store.shop;
    const { escapeHtml, formatMoney } = TSmart.utils;
    const items = sale.items || [];
    const taxRate = shop.enableGst ? Number(shop.taxRate) || 0 : 0;
    const taxMode = shop.taxMode || 'cgst_sgst';
    const taxNum = Number(sale.tax) || 0;
    const halfGst = taxNum / 2;
    const taxTypeLabel = shop.taxInclusive ? 'Incl.' : 'Excl.';

    if (format === 'a4') {
      return `
        <div class="invoice-sheet invoice-a4">
          <div class="inv-a4-header">
            <div style="display:flex;align-items:center;gap:14px;">
              ${
                shop.logoUrl
                  ? `<img src="${escapeHtml(shop.logoUrl)}" alt="${escapeHtml(shop.name)}" class="inv-logo-a4" />`
                  : `<div class="inv-logo-fallback">T</div>`
              }
              <div>
                <div class="inv-shop-name">${escapeHtml(shop.name)}</div>
                <div class="inv-meta-line">${escapeHtml(shop.address || '')}</div>
                <div class="inv-meta-line">${escapeHtml(shop.phone || '')}${shop.email ? ` · ${escapeHtml(shop.email)}` : ''}</div>
              </div>
            </div>
            <div style="text-align:right;">
              <div class="inv-badge">TAX INVOICE</div>
              <div style="font-weight:700;font-size:15px;margin-top:6px;">${escapeHtml(sale.id)}</div>
              <div class="inv-meta-line">${escapeHtml(sale.date)}</div>
            </div>
          </div>

          <div class="inv-a4-parties">
            <div>
              <div class="inv-label">Billed To</div>
              <div style="font-weight:600;">${escapeHtml(sale.customer || 'Walk-in Customer')}</div>
              ${sale.customerPhone && sale.customerPhone !== '—' ? `<div class="inv-meta-line">${escapeHtml(sale.customerPhone)}</div>` : ''}
            </div>
            <div style="text-align:right;">
              <div class="inv-label">Payment Method</div>
              <div style="font-weight:600;">${escapeHtml(sale.payment)}</div>
              <div class="inv-meta-line">Status: ${escapeHtml(sale.status || 'Paid')}</div>
            </div>
          </div>

          <table class="inv-a4-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Product</th>
                <th>Color</th>
                <th>Size</th>
                <th style="text-align:center;">Qty</th>
                <th style="text-align:right;">Price</th>
                <th style="text-align:right;">Total</th>
              </tr>
            </thead>
            <tbody>
              ${items
                .map((it, idx) => {
                  const parsed = it.color ? { color: it.color, size: it.size } : parseVariantLabel(it.variantLabel);
                  return `
                    <tr>
                      <td>${idx + 1}</td>
                      <td><strong>${escapeHtml(it.productName)}</strong></td>
                      <td>${escapeHtml(parsed.color)}</td>
                      <td>${escapeHtml(parsed.size)}</td>
                      <td style="text-align:center;" class="tabular-nums">${it.quantity}</td>
                      <td style="text-align:right;" class="tabular-nums">${formatMoney(it.unitPrice)}</td>
                      <td style="text-align:right;" class="tabular-nums"><strong>${formatMoney(it.lineTotal)}</strong></td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>

          <div class="inv-a4-totals">
            <div class="inv-total-row"><span>Subtotal</span><span class="tabular-nums">${formatMoney(sale.subtotal)}</span></div>
            <div class="inv-total-row"><span>Discount (${Number(sale.discountPercent) || 0}%)</span><span class="tabular-nums">-${formatMoney(sale.discountAmount || 0)}</span></div>
            ${
              taxRate > 0
                ? taxMode === 'igst'
                  ? `<div class="inv-total-row"><span>IGST (${taxRate}% ${taxTypeLabel})</span><span class="tabular-nums">${formatMoney(taxNum.toFixed(2))}</span></div>`
                  : `
                    <div class="inv-total-row"><span>CGST (${(taxRate / 2).toFixed(1)}% ${taxTypeLabel})</span><span class="tabular-nums">${formatMoney(halfGst.toFixed(2))}</span></div>
                    <div class="inv-total-row"><span>SGST (${(taxRate / 2).toFixed(1)}% ${taxTypeLabel})</span><span class="tabular-nums">${formatMoney(halfGst.toFixed(2))}</span></div>
                  `
                : `<div class="inv-total-row"><span>Tax / GST (0%)</span><span class="tabular-nums">${formatMoney(0)}</span></div>`
            }
            <div class="inv-total-row inv-grand-total"><span>Grand Total</span><span class="tabular-nums">${formatMoney(sale.total)}</span></div>
          </div>

          <div class="inv-a4-footer">Thank you for shopping at ${escapeHtml(shop.name)}!</div>
        </div>
      `;
    }

    const is58 = format === '58mm';
    return `
      <div class="invoice-sheet invoice-thermal ${is58 ? 'thermal-58' : 'thermal-80'}">
        <div class="thermal-center">
          ${
            shop.logoUrl
              ? `<img src="${escapeHtml(shop.logoUrl)}" alt="${escapeHtml(shop.name)}" class="inv-logo-thermal" />`
              : ''
          }
          <div class="thermal-shop-name">${escapeHtml(shop.name)}</div>
          ${shop.address ? `<div class="thermal-sub">${escapeHtml(shop.address)}</div>` : ''}
          ${shop.phone ? `<div class="thermal-sub">Ph: ${escapeHtml(shop.phone)}</div>` : ''}
        </div>

        <div class="thermal-divider"></div>
        <div class="thermal-meta">
          <div><span>Inv:</span> <strong>${escapeHtml(sale.id)}</strong></div>
          <div><span>Date:</span> ${escapeHtml(sale.date)}</div>
          <div><span>Customer:</span> ${escapeHtml(sale.customer || 'Walk-in Customer')}</div>
          <div><span>Payment:</span> ${escapeHtml(sale.payment)}</div>
        </div>
        <div class="thermal-divider"></div>

        <table class="thermal-table">
          <thead>
            <tr>
              <th>Item</th>
              <th style="text-align:center;">Qty</th>
              <th style="text-align:right;">Amt</th>
            </tr>
          </thead>
          <tbody>
            ${items
              .map((it) => {
                const parsed = it.color ? { color: it.color, size: it.size } : parseVariantLabel(it.variantLabel);
                return `
                  <tr>
                    <td>
                      <div style="font-weight:600;">${escapeHtml(it.productName)}</div>
                      <div style="font-size:10px;color:#475569;">${escapeHtml(parsed.color)} / ${escapeHtml(parsed.size)} @ ${formatMoney(it.unitPrice)}</div>
                    </td>
                    <td style="text-align:center;" class="tabular-nums">${it.quantity}</td>
                    <td style="text-align:right;" class="tabular-nums">${formatMoney(it.lineTotal)}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>

        <div class="thermal-divider"></div>
        <div class="thermal-totals">
          <div><span>Subtotal</span><span class="tabular-nums">${formatMoney(sale.subtotal)}</span></div>
          ${
            Number(sale.discountAmount) > 0
              ? `<div><span>Discount (${Number(sale.discountPercent) || 0}%)</span><span class="tabular-nums">-${formatMoney(sale.discountAmount)}</span></div>`
              : ''
          }
          ${
            taxRate > 0
              ? taxMode === 'igst'
                ? `<div><span>IGST (${taxRate}% ${taxTypeLabel})</span><span class="tabular-nums">${formatMoney(taxNum.toFixed(2))}</span></div>`
                : `
                  <div><span>CGST (${(taxRate / 2).toFixed(1)}%)</span><span class="tabular-nums">${formatMoney(halfGst.toFixed(2))}</span></div>
                  <div><span>SGST (${(taxRate / 2).toFixed(1)}%)</span><span class="tabular-nums">${formatMoney(halfGst.toFixed(2))}</span></div>
                `
              : `<div><span>GST</span><span class="tabular-nums">${formatMoney(0)}</span></div>`
          }
          <div class="thermal-grand"><span>TOTAL</span><span class="tabular-nums">${formatMoney(sale.total)}</span></div>
        </div>
        <div class="thermal-divider"></div>
        <div class="thermal-center thermal-sub" style="margin-top:6px;">Thank you for visiting!</div>
      </div>
    `;
  }

  function printFormattedInvoice(sale, format = '80mm') {
    const pageRule =
      format === '58mm'
        ? '@page { size: 58mm auto; margin: 2mm; }'
        : format === '80mm'
        ? '@page { size: 80mm auto; margin: 3mm; }'
        : '@page { size: A4; margin: 12mm; }';

    const markup = buildInvoiceMarkup(sale, format);
    const win = global.open('', '_blank', 'width=820,height=720');
    if (!win) {
      TSmart.utils.showToast('Allow pop-ups to print or download PDF.');
      return;
    }

    win.document.open();
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>Invoice ${TSmart.utils.escapeHtml(sale.id)}</title>
        <style>
          ${pageRule}
          body { margin: 0; padding: 12px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #0F172A; }
          .tabular-nums { font-variant-numeric: tabular-nums; }
          .invoice-thermal { margin: 0 auto; font-size: 11.5px; line-height: 1.4; }
          .thermal-58 { width: 54mm; font-size: 10.5px; }
          .thermal-80 { width: 74mm; }
          .thermal-center { text-align: center; }
          .inv-logo-thermal { max-width: 44px; max-height: 44px; object-fit: contain; margin-bottom: 4px; }
          .thermal-shop-name { font-size: 14px; font-weight: 700; }
          .thermal-sub { font-size: 10.5px; color: #475569; }
          .thermal-divider { border-top: 1px dashed #94A3B8; margin: 7px 0; }
          .thermal-meta div { display: flex; justify-content: space-between; gap: 6px; font-size: 10.5px; }
          .thermal-table { width: 100%; border-collapse: collapse; }
          .thermal-table th { text-align: left; font-size: 10px; border-bottom: 1px solid #CBD5E1; padding: 3px 0; }
          .thermal-table td { padding: 4px 0; vertical-align: top; }
          .thermal-totals div { display: flex; justify-content: space-between; padding: 2px 0; }
          .thermal-grand { font-size: 13.5px; font-weight: 700; border-top: 1px solid #0F172A; margin-top: 4px; padding-top: 4px !important; }
          .invoice-a4 { max-width: 740px; margin: 0 auto; font-size: 13px; }
          .inv-a4-header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #0F172A; padding-bottom: 14px; }
          .inv-logo-a4 { width: 54px; height: 54px; object-fit: cover; border-radius: 8px; }
          .inv-logo-fallback { width: 48px; height: 48px; border-radius: 10px; background: #2563EB; color: #fff; font-weight: 700; font-size: 20px; display: flex; align-items: center; justify-content: center; }
          .inv-shop-name { font-size: 18px; font-weight: 700; }
          .inv-meta-line { font-size: 12px; color: #475569; }
          .inv-badge { display: inline-block; padding: 3px 9px; background: #EFF6FF; color: #2563EB; font-weight: 700; font-size: 11px; border-radius: 999px; }
          .inv-a4-parties { display: flex; justify-content: space-between; margin: 16px 0; padding: 12px; background: #F8FAFC; border-radius: 8px; }
          .inv-label { font-size: 11px; text-transform: uppercase; color: #64748B; font-weight: 600; margin-bottom: 3px; }
          .inv-a4-table { width: 100%; border-collapse: collapse; margin-top: 8px; }
          .inv-a4-table th { text-align: left; padding: 9px 8px; background: #F1F5F9; font-size: 11.5px; border-bottom: 1px solid #CBD5E1; }
          .inv-a4-table td { padding: 9px 8px; border-bottom: 1px solid #E2E8F0; }
          .inv-a4-totals { width: 260px; margin-left: auto; margin-top: 16px; }
          .inv-total-row { display: flex; justify-content: space-between; padding: 4px 0; }
          .inv-grand-total { font-size: 16px; font-weight: 700; border-top: 2px solid #0F172A; margin-top: 6px; padding-top: 8px; }
          .inv-a4-footer { text-align: center; margin-top: 26px; font-size: 12px; color: #64748B; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        ${markup}
        <script>
          window.onload = function () {
            setTimeout(function () { window.print(); }, 180);
          };
        </script>
      </body>
      </html>
    `);
    win.document.close();
  }

  function openInvoiceModal(sale) {
    let activeFormat = TSmart.store.shop.defaultReceiptFormat || '80mm';

    const modal = TSmart.forms.openModal({
      title: `Invoice · ${sale.id}`,
      size: 'lg',
      cancelLabel: 'Close',
      hideSubmit: true,
      bodyHtml: `
        <div style="display:flex;flex-direction:column;gap:14px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
            <div class="tabs-row" style="border-bottom:none;padding-bottom:0;">
              <button type="button" class="tab-btn ${activeFormat === '80mm' ? 'active' : ''}" data-inv-fmt="80mm">80mm Thermal</button>
              <button type="button" class="tab-btn ${activeFormat === '58mm' ? 'active' : ''}" data-inv-fmt="58mm">58mm Thermal</button>
              <button type="button" class="tab-btn ${activeFormat === 'a4' ? 'active' : ''}" data-inv-fmt="a4">A4 Invoice</button>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="btn btn-secondary btn-sm" id="inv-pdf-btn">
                <i data-lucide="file-down"></i>
                <span>Download PDF</span>
              </button>
              <button type="button" class="btn btn-primary btn-sm" id="inv-print-btn">
                <i data-lucide="printer"></i>
                <span>Print Receipt</span>
              </button>
            </div>
          </div>

          <div id="inv-preview-stage" class="inv-preview-stage"></div>
        </div>
      `
    });

    const stage = modal.root.querySelector('#inv-preview-stage');
    function drawPreview() {
      stage.innerHTML = buildInvoiceMarkup(sale, activeFormat);
    }

    modal.root.querySelectorAll('[data-inv-fmt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeFormat = btn.dataset.invFmt;
        modal.root.querySelectorAll('[data-inv-fmt]').forEach((b) => b.classList.toggle('active', b === btn));
        drawPreview();
      });
    });

    modal.root.querySelector('#inv-print-btn').addEventListener('click', () => {
      printFormattedInvoice(sale, activeFormat);
    });

    modal.root.querySelector('#inv-pdf-btn').addEventListener('click', () => {
      TSmart.utils.showToast('Choose "Save as PDF" in the print dialog.');
      printFormattedInvoice(sale, activeFormat === 'a4' ? 'a4' : activeFormat);
    });

    drawPreview();
    TSmart.icons.refresh(modal.root);
  }

  TSmart.invoice = {
    buildInvoiceMarkup,
    printFormattedInvoice,
    openInvoiceModal
  };
})(window);
