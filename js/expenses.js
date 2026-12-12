/* ==========================================================================
   js/expenses.js
   Expense Management: Fuel, Labour, Transport, Pipe Purchases, Maintenance
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const CATEGORIES = [
    'Fuel Expenses',
    'Labour Charges',
    'Transport Expenses',
    'Pipe Purchases',
    'Machine Maintenance',
    'Equipment Purchases',
    'Food and Travel',
    'Electricity',
    'Other Expenses'
  ];
  const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Other'];

  let state = { query: '', category: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('expenses');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter(
        (e) =>
          e.id.toLowerCase().includes(q) ||
          (e.description && e.description.toLowerCase().includes(q)) ||
          (e.jobId && e.jobId.toLowerCase().includes(q)) ||
          (e.receiptRef && e.receiptRef.toLowerCase().includes(q))
      );
    }
    if (state.category) list = list.filter((e) => e.category === state.category);

    const totalAll = SVW.Storage.getAll('expenses').reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const filteredTotal = list.reduce((s, r) => s + (Number(r.amount) || 0), 0);

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Expense Management</h1>' +
      '<p class="module-subtitle">Track fuel, labour bata, transport, supplier purchases, and machinery maintenance</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="exp-add-btn">' + UI.icon('plus') + 'Record Expense</button>' +
      '</div>' +
      '</div>' +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Recorded Expenses</div><div class="summary-pill-value" style="color:var(--danger);">' + UI.formatCurrency(totalAll) + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Filtered Total (' + list.length + ' entries)</div><div class="summary-pill-value">' + UI.formatCurrency(filteredTotal) + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="exp-search" placeholder="Search expense, job, receipt..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="exp-cat-filter" style="width:190px;">' +
      '<option value="">All Categories</option>' +
      CATEGORIES.map((c) => '<option value="' + c + '"' + (state.category === c ? ' selected' : '') + '>' + c + '</option>').join('') +
      '</select>' +
      '</div>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Expense ID</th><th>Date</th><th>Category</th><th>Related Job / Supplier</th><th>Method</th><th>Description</th><th class="text-right">Amount</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((e) => {
              const sup = e.supplierId ? SVW.Storage.getById('suppliers', e.supplierId) : null;
              const refs = [e.jobId, sup ? sup.name : ''].filter(Boolean).join(' • ') || 'Workshop General';
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(e.id) + '</td>' +
                '<td>' + UI.formatDate(e.date) + '</td>' +
                '<td><span class="badge badge-neutral">' + UI.esc(e.category) + '</span></td>' +
                '<td>' + UI.esc(refs) + '</td>' +
                '<td>' + UI.esc(e.method) + (e.receiptRef ? '<div style="font-size:11px;color:var(--text-secondary);">Ref: ' + UI.esc(e.receiptRef) + '</div>' : '') + '</td>' +
                '<td>' + UI.esc(e.description || '—') + '</td>' +
                '<td class="text-right"><strong style="color:var(--danger);">' + UI.formatCurrency(e.amount) + '</strong></td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-secondary" data-edit-exp="' + UI.esc(e.id) + '">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-exp="' + UI.esc(e.id) + '">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('arrowUpCircle', 'No expenses recorded', 'Log fuel, crew wages, transport, or workshop repair costs.', '<button class="btn btn-primary" id="exp-empty-add">Record Expense</button>')) +
      '</div>';

    document.getElementById('exp-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('exp-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('exp-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('exp-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };
    document.getElementById('exp-cat-filter').onchange = (e) => {
      state.category = e.target.value;
      render();
    };

    root.querySelectorAll('[data-edit-exp]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-exp'));
    });
    root.querySelectorAll('[data-del-exp]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Expense', 'Delete this expense record? Profit reports will recalculate.', () => {
          SVW.Storage.remove('expenses', b.getAttribute('data-del-exp'));
          SVW.UI.toast('Expense deleted.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
  }

  function openForm(expId, presets, onDone) {
    const UI = SVW.UI;
    const existing = expId ? SVW.Storage.getById('expenses', expId) : null;
    const pre = presets || {};
    const jobs = SVW.Storage.getAll('jobs');
    const suppliers = SVW.Storage.getAll('suppliers');
    const equipment = SVW.Storage.getAll('equipment');

    UI.openModal({
      title: existing ? 'Edit Expense (' + existing.id + ')' : 'Record Business Expense',
      body:
        '<form id="expense-form" class="form-grid">' +
        '<div class="form-group"><label class="form-label">Expense Category <span class="req">*</span></label><select class="form-control" name="category">' +
        CATEGORIES.map((c) => '<option value="' + c + '"' + ((existing ? existing.category : pre.category || 'Fuel Expenses') === c ? ' selected' : '') + '>' + c + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Amount (₹) <span class="req">*</span></label><input type="number" step="0.01" min="0.01" class="form-control" name="amount" required value="' + UI.esc(existing ? existing.amount : pre.amount || '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Date <span class="req">*</span></label><input type="date" class="form-control" name="date" required value="' + UI.esc(existing ? existing.date : UI.todayISO()) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Payment Method</label><select class="form-control" name="method">' +
        PAYMENT_METHODS.map((m) => '<option value="' + m + '"' + ((existing ? existing.method : 'Cash') === m ? ' selected' : '') + '>' + m + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Related Job (Optional)</label><select class="form-control" name="jobId">' +
        '<option value="">-- None --</option>' +
        jobs.map((j) => '<option value="' + UI.esc(j.id) + '"' + ((existing ? existing.jobId : pre.jobId || '') === j.id ? ' selected' : '') + '>' + UI.esc(j.id + ' - ' + (j.village || j.siteLocation)) + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Supplier (Optional)</label><select class="form-control" name="supplierId">' +
        '<option value="">-- None --</option>' +
        suppliers.map((s) => '<option value="' + UI.esc(s.id) + '"' + ((existing ? existing.supplierId : pre.supplierId || '') === s.id ? ' selected' : '') + '>' + UI.esc(s.name) + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Equipment (Optional)</label><select class="form-control" name="equipmentId">' +
        '<option value="">-- None --</option>' +
        equipment.map((eq) => '<option value="' + UI.esc(eq.id) + '"' + ((existing ? existing.equipmentId : pre.equipmentId || '') === eq.id ? ' selected' : '') + '>' + UI.esc(eq.name) + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Receipt Reference (Optional)</label><input type="text" class="form-control" name="receiptRef" value="' + UI.esc(existing ? existing.receiptRef : '') + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Description</label><textarea class="form-control" name="description">' + UI.esc(existing ? existing.description : pre.description || '') + '</textarea></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="expf-cancel">Cancel</button>' +
        '<button type="submit" form="expense-form" class="btn btn-primary">' + (existing ? 'Update Expense' : 'Save Expense') + '</button>',
      onOpen: () => {
        document.getElementById('expf-cancel').onclick = UI.closeModal;
        document.getElementById('expense-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            category: fd.get('category'),
            amount: Number(fd.get('amount')) || 0,
            date: fd.get('date') || UI.todayISO(),
            method: fd.get('method'),
            jobId: fd.get('jobId') || '',
            supplierId: fd.get('supplierId') || '',
            equipmentId: fd.get('equipmentId') || '',
            receiptRef: String(fd.get('receiptRef') || '').trim(),
            description: String(fd.get('description') || '').trim()
          };
          if (payload.amount <= 0) {
            UI.toast('Please enter a valid positive amount.', 'warning');
            return;
          }
          if (existing) {
            SVW.Storage.update('expenses', existing.id, payload);
            UI.toast('Expense updated.', 'success');
          } else {
            SVW.Storage.create('expenses', payload);
            UI.toast('Expense recorded.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
          if (typeof onDone === 'function') onDone();
        };
      }
    });
  }

  SVW.Expenses = {
    render,
    openForm
  };
})(window);
