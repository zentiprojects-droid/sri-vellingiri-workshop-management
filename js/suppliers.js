/* ==========================================================================
   js/suppliers.js
   Supplier Management: Directory, Purchase History, Payables & Payments
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  let state = { query: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('suppliers');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter(
        (s) =>
          s.id.toLowerCase().includes(q) ||
          s.name.toLowerCase().includes(q) ||
          (s.productsSupplied && s.productsSupplied.toLowerCase().includes(q)) ||
          (s.contactNumber && s.contactNumber.toLowerCase().includes(q))
      );
    }

    const allSup = SVW.Storage.getAll('suppliers');
    const totalPayable = allSup.reduce(
      (sum, s) => sum + SVW.Calc.calcSupplierMetrics(s.id).outstandingPayment,
      0
    );

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Supplier Management</h1>' +
      '<p class="module-subtitle">Manage pipe &amp; hardware suppliers, stock purchases, and outstanding payables</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="sup-add-btn">' + UI.icon('plus') + 'Add Supplier</button>' +
      '</div>' +
      '</div>' +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Suppliers</div><div class="summary-pill-value">' + allSup.length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Outstanding Payables</div><div class="summary-pill-value" style="color:var(--warning);">' + UI.formatCurrency(totalPayable) + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="sup-search" placeholder="Search supplier, products, phone..." value="' + UI.esc(state.query) + '" /></div>' +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">' + list.length + ' supplier(s)</span>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>ID</th><th>Supplier Name</th><th>Contact &amp; Address</th><th>Products Supplied</th><th class="text-right">Total Purchases</th><th class="text-right">Paid</th><th class="text-right">Outstanding</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((s) => {
              const m = SVW.Calc.calcSupplierMetrics(s.id);
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(s.id) + '</td>' +
                '<td><strong>' + UI.esc(s.name) + '</strong></td>' +
                '<td><div>' + UI.esc(s.contactNumber || '—') + '</div><div style="font-size:12px;color:var(--text-secondary);">' + UI.esc(s.address || '') + '</div></td>' +
                '<td>' + UI.esc(s.productsSupplied || '—') + '</td>' +
                '<td class="text-right">' + UI.formatCurrency(m.totalPurchaseAmount) + '</td>' +
                '<td class="text-right" style="color:var(--success);">' + UI.formatCurrency(m.totalPaid) + '</td>' +
                '<td class="text-right"><strong style="color:' + (m.outstandingPayment > 0 ? 'var(--danger)' : 'var(--text-main)') + ';">' + UI.formatCurrency(m.outstandingPayment) + '</strong></td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-primary" data-view-sup="' + UI.esc(s.id) + '">Ledger</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-sup="' + UI.esc(s.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-sup="' + UI.esc(s.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('truck', 'No suppliers added', 'Add your pipe and hardware suppliers to link stock purchases.', '<button class="btn btn-primary" id="sup-empty-add">Add Supplier</button>')) +
      '</div>';

    document.getElementById('sup-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('sup-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('sup-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('sup-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };

    root.querySelectorAll('[data-view-sup]').forEach((b) => {
      b.onclick = () => openLedger(b.getAttribute('data-view-sup'));
    });
    root.querySelectorAll('[data-edit-sup]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-sup'));
    });
    root.querySelectorAll('[data-del-sup]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Supplier', 'Delete this supplier record?', () => {
          SVW.Storage.remove('suppliers', b.getAttribute('data-del-sup'));
          SVW.UI.toast('Supplier deleted.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
  }

  function openForm(supId) {
    const UI = SVW.UI;
    const existing = supId ? SVW.Storage.getById('suppliers', supId) : null;

    UI.openModal({
      title: existing ? 'Edit Supplier (' + existing.id + ')' : 'Add Supplier',
      body:
        '<form id="sup-form" class="form-grid">' +
        '<div class="form-group"><label class="form-label">Supplier Name <span class="req">*</span></label><input type="text" class="form-control" name="name" required value="' + UI.esc(existing ? existing.name : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Contact Number <span class="req">*</span></label><input type="tel" class="form-control" name="contactNumber" required value="' + UI.esc(existing ? existing.contactNumber : '') + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Address</label><input type="text" class="form-control" name="address" value="' + UI.esc(existing ? existing.address : '') + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Products Supplied</label><input type="text" class="form-control" name="productsSupplied" placeholder="PVC Pipes, Casing Pipes, DTH Bits..." value="' + UI.esc(existing ? existing.productsSupplied : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Opening Balance (₹)</label><input type="number" min="0" step="0.01" class="form-control" name="openingBalance" value="' + UI.esc(existing ? existing.openingBalance : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Notes</label><input type="text" class="form-control" name="notes" value="' + UI.esc(existing ? existing.notes : '') + '" /></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="sup-cancel">Cancel</button>' +
        '<button type="submit" form="sup-form" class="btn btn-primary">' + (existing ? 'Update Supplier' : 'Save Supplier') + '</button>',
      onOpen: () => {
        document.getElementById('sup-cancel').onclick = UI.closeModal;
        document.getElementById('sup-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            name: String(fd.get('name') || '').trim(),
            contactNumber: String(fd.get('contactNumber') || '').trim(),
            address: String(fd.get('address') || '').trim(),
            productsSupplied: String(fd.get('productsSupplied') || '').trim(),
            openingBalance: Math.max(0, Number(fd.get('openingBalance')) || 0),
            notes: String(fd.get('notes') || '').trim()
          };
          if (!payload.name || !payload.contactNumber) {
            UI.toast('Supplier Name and Contact Number are required.', 'warning');
            return;
          }
          if (existing) {
            SVW.Storage.update('suppliers', existing.id, payload);
            UI.toast('Supplier updated.', 'success');
          } else {
            SVW.Storage.create('suppliers', payload);
            UI.toast('Supplier added.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  function openLedger(supId) {
    const UI = SVW.UI;
    const s = SVW.Storage.getById('suppliers', supId);
    if (!s) return;

    const m = SVW.Calc.calcSupplierMetrics(s.id);
    const purchases = SVW.Storage.getAll('inventoryLogs').filter(
      (l) => l.supplierId === s.id && l.type === 'Stock In'
    );
    const payments = SVW.Storage.getAll('expenses').filter((e) => e.supplierId === s.id);

    UI.openModal({
      title: 'Supplier Ledger — ' + s.name + ' (' + s.id + ')',
      size: 'lg',
      body:
        '<div class="detail-grid" style="margin-bottom:16px;">' +
        '<div class="detail-item"><div class="detail-label">Contact</div><div class="detail-value">' + UI.esc(s.contactNumber) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Total Purchases</div><div class="detail-value">' + UI.formatCurrency(m.totalPurchaseAmount) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Total Paid</div><div class="detail-value" style="color:var(--success);">' + UI.formatCurrency(m.totalPaid) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Outstanding Payable</div><div class="detail-value" style="color:var(--danger);">' + UI.formatCurrency(m.outstandingPayment) + '</div></div>' +
        '</div>' +
        '<div class="form-section-title">Stock Purchase History (' + purchases.length + ')</div>' +
        (purchases.length
          ? '<div class="table-responsive" style="margin-bottom:14px;"><table class="data-table"><thead><tr><th>Date</th><th>Product</th><th class="text-right">Qty</th><th class="text-right">Total Value</th></tr></thead><tbody>' +
            purchases
              .map((p) => {
                const prod = SVW.Storage.getById('inventory', p.productId);
                return '<tr><td>' + UI.formatDate(p.date) + '</td><td>' + UI.esc(prod ? prod.name : p.productId) + '</td><td class="text-right">' + p.quantityDelta + '</td><td class="text-right">' + UI.formatCurrency(p.totalValue) + '</td></tr>';
              })
              .join('') +
            '</tbody></table></div>'
          : '<p class="form-hint" style="margin-bottom:14px;">No inventory stock-in records linked to this supplier.</p>') +
        '<div class="form-section-title" style="display:flex;justify-content:space-between;align-items:center;"><span>Payments Made (' + payments.length + ')</span><button type="button" class="btn btn-xs btn-primary" id="sup-pay-btn">+ Record Supplier Payment</button></div>' +
        (payments.length
          ? '<div class="table-responsive"><table class="data-table"><thead><tr><th>Expense ID</th><th>Date</th><th>Method</th><th>Description</th><th class="text-right">Amount</th></tr></thead><tbody>' +
            payments.map((e) => '<tr><td class="mono">' + UI.esc(e.id) + '</td><td>' + UI.formatDate(e.date) + '</td><td>' + UI.esc(e.method) + '</td><td>' + UI.esc(e.description || '—') + '</td><td class="text-right" style="font-weight:600;">' + UI.formatCurrency(e.amount) + '</td></tr>').join('') +
            '</tbody></table></div>'
          : '<p class="form-hint">No payments logged for this supplier yet.</p>'),
      footer: '<button type="button" class="btn btn-primary" id="supl-close">Close</button>',
      onOpen: () => {
        document.getElementById('supl-close').onclick = UI.closeModal;
        document.getElementById('sup-pay-btn').onclick = () => {
          if (SVW.Expenses) {
            SVW.Expenses.openForm(
              null,
              { category: 'Pipe Purchases', supplierId: s.id, amount: m.outstandingPayment },
              () => openLedger(s.id)
            );
          }
        };
      }
    });
  }

  SVW.Suppliers = {
    render,
    openForm,
    openLedger
  };
})(window);
