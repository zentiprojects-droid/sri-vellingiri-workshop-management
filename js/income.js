/* ==========================================================================
   js/income.js
   Income Management: Record Advances, Partial/Final Payments, Direct Sales
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const CATEGORIES = [
    'Borewell Drilling Charges',
    'Pipe Sales',
    'Material Sales',
    'Installation Charges',
    'Repair Services',
    'Other Income'
  ];
  const PAYMENT_METHODS = ['Cash', 'UPI', 'Bank Transfer', 'Other'];
  const PAYMENT_TYPES = ['Advance', 'Partial', 'Final', 'Direct Sale'];

  let state = { query: '', category: '', method: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('income');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter((i) => {
        const cust = SVW.Storage.getById('customers', i.customerId);
        return (
          i.id.toLowerCase().includes(q) ||
          (i.description && i.description.toLowerCase().includes(q)) ||
          (i.jobId && i.jobId.toLowerCase().includes(q)) ||
          (i.invoiceId && i.invoiceId.toLowerCase().includes(q)) ||
          (cust && cust.name.toLowerCase().includes(q))
        );
      });
    }
    if (state.category) list = list.filter((i) => i.category === state.category);
    if (state.method) list = list.filter((i) => i.method === state.method);

    const totalAll = SVW.Storage.getAll('income').reduce((s, r) => s + (Number(r.amount) || 0), 0);
    const filteredTotal = list.reduce((s, r) => s + (Number(r.amount) || 0), 0);

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Income &amp; Receipts</h1>' +
      '<p class="module-subtitle">Record customer advances, invoice settlements, drilling payments, and direct pipe sales</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="inc-add-btn">' + UI.icon('plus') + 'Record Income</button>' +
      '</div>' +
      '</div>' +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Recorded Income</div><div class="summary-pill-value" style="color:var(--success);">' + UI.formatCurrency(totalAll) + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Filtered Total (' + list.length + ' txns)</div><div class="summary-pill-value">' + UI.formatCurrency(filteredTotal) + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="inc-search" placeholder="Search txn, customer, job, invoice..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="inc-cat-filter" style="width:190px;">' +
      '<option value="">All Categories</option>' +
      CATEGORIES.map((c) => '<option value="' + c + '"' + (state.category === c ? ' selected' : '') + '>' + c + '</option>').join('') +
      '</select>' +
      '<select class="form-control" id="inc-method-filter" style="width:150px;">' +
      '<option value="">All Methods</option>' +
      PAYMENT_METHODS.map((m) => '<option value="' + m + '"' + (state.method === m ? ' selected' : '') + '>' + m + '</option>').join('') +
      '</select>' +
      '</div>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Txn ID</th><th>Date</th><th>Customer</th><th>Category &amp; Type</th><th>Job / Invoice</th><th>Method</th><th>Description</th><th class="text-right">Amount</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((i) => {
              const cust = SVW.Storage.getById('customers', i.customerId);
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(i.id) + '</td>' +
                '<td>' + UI.formatDate(i.date) + '</td>' +
                '<td><strong>' + UI.esc(cust ? cust.name : 'Walk-in / Direct') + '</strong></td>' +
                '<td><div>' + UI.esc(i.category) + '</div><span class="badge badge-neutral">' + UI.esc(i.paymentType || 'Payment') + '</span></td>' +
                '<td class="mono">' + UI.esc([i.jobId, i.invoiceId].filter(Boolean).join(' / ') || '—') + '</td>' +
                '<td>' + UI.esc(i.method) + (i.referenceNo ? '<div style="font-size:11px;color:var(--text-secondary);">' + UI.esc(i.referenceNo) + '</div>' : '') + '</td>' +
                '<td>' + UI.esc(i.description || '—') + '</td>' +
                '<td class="text-right"><strong style="color:var(--success);">' + UI.formatCurrency(i.amount) + '</strong></td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-secondary" data-edit-inc="' + UI.esc(i.id) + '">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-inc="' + UI.esc(i.id) + '">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('arrowDownCircle', 'No income records found', 'Record payments received from customers or direct pipe sales.', '<button class="btn btn-primary" id="inc-empty-add">Record Income</button>')) +
      '</div>';

    document.getElementById('inc-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('inc-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('inc-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('inc-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };
    document.getElementById('inc-cat-filter').onchange = (e) => {
      state.category = e.target.value;
      render();
    };
    document.getElementById('inc-method-filter').onchange = (e) => {
      state.method = e.target.value;
      render();
    };

    root.querySelectorAll('[data-edit-inc]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-inc'));
    });
    root.querySelectorAll('[data-del-inc]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Income Record', 'Delete this payment transaction? Invoice and job balances will recalculate automatically.', () => {
          SVW.Storage.remove('income', b.getAttribute('data-del-inc'));
          SVW.UI.toast('Income transaction deleted.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
  }

  function openForm(incomeId, presets, onDone) {
    const UI = SVW.UI;
    const existing = incomeId ? SVW.Storage.getById('income', incomeId) : null;
    const pre = presets || {};
    const jobs = SVW.Storage.getAll('jobs');
    const invoices = SVW.Storage.getAll('invoices');

    const selCust = existing ? existing.customerId : pre.customerId || '';
    const selJob = existing ? existing.jobId : pre.jobId || '';
    const selInv = existing ? existing.invoiceId : pre.invoiceId || '';

    UI.openModal({
      title: existing ? 'Edit Income (' + existing.id + ')' : 'Record Income / Payment',
      body:
        '<form id="income-form" class="form-grid">' +
        '<div class="form-group"><label class="form-label">Customer</label><select class="form-control" name="customerId" id="incf-cust">' + UI.customerOptions(selCust) + '</select></div>' +
        '<div class="form-group"><label class="form-label">Income Category</label><select class="form-control" name="category">' +
        CATEGORIES.map((c) => '<option value="' + c + '"' + ((existing ? existing.category : pre.category || 'Borewell Drilling Charges') === c ? ' selected' : '') + '>' + c + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Related Job (Optional)</label><select class="form-control" name="jobId" id="incf-job">' +
        '<option value="">-- None --</option>' +
        jobs.map((j) => '<option value="' + UI.esc(j.id) + '"' + (j.id === selJob ? ' selected' : '') + '>' + UI.esc(j.id + ' - ' + (j.village || j.siteLocation)) + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Related Invoice (Optional)</label><select class="form-control" name="invoiceId" id="incf-inv">' +
        '<option value="">-- None --</option>' +
        invoices.map((inv) => '<option value="' + UI.esc(inv.id) + '"' + (inv.id === selInv ? ' selected' : '') + '>' + UI.esc(inv.invoiceNumber) + ' (' + UI.formatCurrency(SVW.Calc.calcInvoiceMetrics(inv).totalAmount) + ')</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Amount (₹) <span class="req">*</span></label><input type="number" step="0.01" min="0.01" class="form-control" name="amount" required value="' + UI.esc(existing ? existing.amount : pre.amount || '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Payment Date <span class="req">*</span></label><input type="date" class="form-control" name="date" required value="' + UI.esc(existing ? existing.date : UI.todayISO()) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Payment Type</label><select class="form-control" name="paymentType">' +
        PAYMENT_TYPES.map((t) => '<option value="' + t + '"' + ((existing ? existing.paymentType : pre.paymentType || 'Partial') === t ? ' selected' : '') + '>' + t + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Payment Method</label><select class="form-control" name="method">' +
        PAYMENT_METHODS.map((m) => '<option value="' + m + '"' + ((existing ? existing.method : 'Cash') === m ? ' selected' : '') + '>' + m + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Reference / UPI / Receipt #</label><input type="text" class="form-control" name="referenceNo" value="' + UI.esc(existing ? existing.referenceNo : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Description</label><input type="text" class="form-control" name="description" value="' + UI.esc(existing ? existing.description : pre.description || '') + '" /></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="incf-cancel">Cancel</button>' +
        '<button type="submit" form="income-form" class="btn btn-primary">' + (existing ? 'Update Payment' : 'Save Income') + '</button>',
      onOpen: () => {
        document.getElementById('incf-job').onchange = (e) => {
          const j = SVW.Storage.getById('jobs', e.target.value);
          if (j && !document.getElementById('incf-cust').value) {
            document.getElementById('incf-cust').value = j.customerId;
          }
        };
        document.getElementById('incf-inv').onchange = (e) => {
          const inv = SVW.Storage.getById('invoices', e.target.value);
          if (inv) {
            document.getElementById('incf-cust').value = inv.customerId;
            if (inv.jobId) document.getElementById('incf-job').value = inv.jobId;
          }
        };
        document.getElementById('incf-cancel').onclick = UI.closeModal;
        document.getElementById('income-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            customerId: fd.get('customerId') || '',
            category: fd.get('category'),
            jobId: fd.get('jobId') || '',
            invoiceId: fd.get('invoiceId') || '',
            amount: Number(fd.get('amount')) || 0,
            date: fd.get('date') || UI.todayISO(),
            paymentType: fd.get('paymentType'),
            method: fd.get('method'),
            referenceNo: String(fd.get('referenceNo') || '').trim(),
            description: String(fd.get('description') || '').trim()
          };
          if (payload.amount <= 0) {
            UI.toast('Please enter a valid positive amount.', 'warning');
            return;
          }
          if (existing) {
            SVW.Storage.update('income', existing.id, payload);
            UI.toast('Income transaction updated.', 'success');
          } else {
            SVW.Storage.create('income', payload);
            UI.toast('Income recorded successfully.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
          if (typeof onDone === 'function') onDone();
        };
      }
    });
  }

  SVW.Income = {
    render,
    openForm
  };
})(window);
