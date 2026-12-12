/* ==========================================================================
   js/customers.js
   Customer Management: CRUD, Search, Filter, Profile with Work & Payment History
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const CUSTOMER_TYPES = ['Agricultural', 'Residential', 'Commercial', 'Industrial', 'Government'];
  let state = { query: '', type: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('customers');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter(
        (c) =>
          (c.id && c.id.toLowerCase().includes(q)) ||
          (c.name && c.name.toLowerCase().includes(q)) ||
          (c.mobile && c.mobile.toLowerCase().includes(q)) ||
          (c.village && c.village.toLowerCase().includes(q)) ||
          (c.district && c.district.toLowerCase().includes(q))
      );
    }
    if (state.type) {
      list = list.filter((c) => c.customerType === state.type);
    }

    const allCustomers = SVW.Storage.getAll('customers');
    const totalOutstanding = allCustomers.reduce(
      (sum, c) => sum + SVW.Calc.calcCustomerMetrics(c.id).outstandingBalance,
      0
    );

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Customer Management</h1>' +
      '<p class="module-subtitle">Manage clients, drilling sites, work history, and outstanding balances</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="cust-add-btn">' + UI.icon('plus') + 'Add Customer</button>' +
      '</div>' +
      '</div>' +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Customers</div><div class="summary-pill-value">' + allCustomers.length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Agricultural Clients</div><div class="summary-pill-value">' + allCustomers.filter((c) => c.customerType === 'Agricultural').length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Residential &amp; Commercial</div><div class="summary-pill-value">' + allCustomers.filter((c) => ['Residential', 'Commercial', 'Industrial'].includes(c.customerType)).length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Outstanding Balance</div><div class="summary-pill-value" style="color:var(--warning);">' + UI.formatCurrency(totalOutstanding) + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="cust-search" placeholder="Search name, phone, village, ID..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="cust-filter-type" style="width:170px;">' +
      '<option value="">All Customer Types</option>' +
      CUSTOMER_TYPES.map((t) => '<option value="' + t + '"' + (state.type === t ? ' selected' : '') + '>' + t + '</option>').join('') +
      '</select>' +
      '</div>' +
      '<div class="toolbar-group"><span style="font-size:12.5px;color:var(--text-secondary);">Showing ' + list.length + ' record(s)</span></div>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Customer ID</th><th>Name &amp; Contact</th><th>Village / District</th><th>Type</th><th class="text-center">Jobs</th><th class="text-right">Invoiced</th><th class="text-right">Paid</th><th class="text-right">Outstanding</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((c) => {
              const m = SVW.Calc.calcCustomerMetrics(c.id);
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(c.id) + '</td>' +
                '<td><strong>' + UI.esc(c.name) + '</strong><div style="font-size:12px;color:var(--text-secondary);">' + UI.esc(c.mobile) + (c.altPhone ? ' / ' + UI.esc(c.altPhone) : '') + '</div></td>' +
                '<td>' + UI.esc([c.village, c.district].filter(Boolean).join(', ') || '—') + '</td>' +
                '<td><span class="badge badge-neutral">' + UI.esc(c.customerType) + '</span></td>' +
                '<td class="text-center"><span class="badge badge-primary">' + m.jobCount + '</span></td>' +
                '<td class="text-right">' + UI.formatCurrency(m.invoicedTotal) + '</td>' +
                '<td class="text-right" style="color:var(--success);">' + UI.formatCurrency(m.paymentsReceived) + '</td>' +
                '<td class="text-right"><strong style="color:' + (m.outstandingBalance > 0 ? 'var(--danger)' : 'var(--text-main)') + ';">' + UI.formatCurrency(m.outstandingBalance) + '</strong></td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-secondary" data-view-cust="' + UI.esc(c.id) + '" title="View Profile">' + UI.icon('eye') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-cust="' + UI.esc(c.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-cust="' + UI.esc(c.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('users', 'No customers found', 'Add a new customer to start managing borewell jobs and billing.', '<button class="btn btn-primary" id="cust-empty-add">Add Customer</button>')) +
      '</div>';

    document.getElementById('cust-add-btn').onclick = () => openForm();
    const emptyAdd = document.getElementById('cust-empty-add');
    if (emptyAdd) emptyAdd.onclick = () => openForm();

    const searchEl = document.getElementById('cust-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('cust-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };

    document.getElementById('cust-filter-type').onchange = (e) => {
      state.type = e.target.value;
      render();
    };

    root.querySelectorAll('[data-view-cust]').forEach((b) => {
      b.onclick = () => openProfile(b.getAttribute('data-view-cust'));
    });
    root.querySelectorAll('[data-edit-cust]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-cust'));
    });
    root.querySelectorAll('[data-del-cust]').forEach((b) => {
      b.onclick = () => deleteCustomer(b.getAttribute('data-del-cust'));
    });
  }

  function openForm(customerId, onSaved) {
    const UI = SVW.UI;
    const existing = customerId ? SVW.Storage.getById('customers', customerId) : null;

    UI.openModal({
      title: existing ? 'Edit Customer (' + existing.id + ')' : 'Add New Customer',
      body:
        '<form id="customer-form" class="form-grid">' +
        '<div class="form-group"><label class="form-label">Customer Name <span class="req">*</span></label><input type="text" class="form-control" name="name" required value="' + UI.esc(existing ? existing.name : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Customer Type</label><select class="form-control" name="customerType">' +
        CUSTOMER_TYPES.map((t) => '<option value="' + t + '"' + ((existing ? existing.customerType : 'Agricultural') === t ? ' selected' : '') + '>' + t + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Mobile Number <span class="req">*</span></label><input type="tel" class="form-control" name="mobile" required value="' + UI.esc(existing ? existing.mobile : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Alternative Phone</label><input type="tel" class="form-control" name="altPhone" value="' + UI.esc(existing ? existing.altPhone : '') + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Address</label><input type="text" class="form-control" name="address" value="' + UI.esc(existing ? existing.address : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Village / Town</label><input type="text" class="form-control" name="village" value="' + UI.esc(existing ? existing.village : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">District</label><input type="text" class="form-control" name="district" value="' + UI.esc(existing ? existing.district : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Default Site Location</label><input type="text" class="form-control" name="siteLocation" value="' + UI.esc(existing ? existing.siteLocation : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Registration Date</label><input type="date" class="form-control" name="registrationDate" value="' + UI.esc(existing ? existing.registrationDate : UI.todayISO()) + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Notes</label><textarea class="form-control" name="notes">' + UI.esc(existing ? existing.notes : '') + '</textarea></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="cust-cancel-btn">Cancel</button>' +
        '<button type="submit" form="customer-form" class="btn btn-primary">' + (existing ? 'Update Customer' : 'Save Customer') + '</button>',
      onOpen: () => {
        document.getElementById('cust-cancel-btn').onclick = UI.closeModal;
        document.getElementById('customer-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            name: String(fd.get('name') || '').trim(),
            customerType: fd.get('customerType'),
            mobile: String(fd.get('mobile') || '').trim(),
            altPhone: String(fd.get('altPhone') || '').trim(),
            address: String(fd.get('address') || '').trim(),
            village: String(fd.get('village') || '').trim(),
            district: String(fd.get('district') || '').trim(),
            siteLocation: String(fd.get('siteLocation') || '').trim(),
            registrationDate: fd.get('registrationDate') || UI.todayISO(),
            notes: String(fd.get('notes') || '').trim()
          };
          if (!payload.name || !payload.mobile) {
            UI.toast('Customer Name and Mobile Number are required.', 'warning');
            return;
          }
          let saved;
          if (existing) {
            saved = SVW.Storage.update('customers', existing.id, payload);
            UI.toast('Customer updated successfully.', 'success');
          } else {
            saved = SVW.Storage.create('customers', payload);
            UI.toast('Customer ' + saved.id + ' added.', 'success');
          }
          UI.closeModal();
          if (typeof onSaved === 'function') onSaved(saved);
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  function openProfile(customerId) {
    const UI = SVW.UI;
    const c = SVW.Storage.getById('customers', customerId);
    if (!c) return;

    const m = SVW.Calc.calcCustomerMetrics(c.id);
    const jobs = SVW.Storage.getAll('jobs').filter((j) => j.customerId === c.id);
    const sites = SVW.Storage.getAll('sites').filter((s) => s.customerId === c.id);
    const payments = SVW.Storage.getAll('income').filter((i) => i.customerId === c.id);

    UI.openModal({
      title: 'Customer Profile — ' + c.name + ' (' + c.id + ')',
      size: 'lg',
      body:
        '<div class="detail-grid" style="margin-bottom:16px;">' +
        '<div class="detail-item"><div class="detail-label">Mobile / Alt</div><div class="detail-value">' + UI.esc(c.mobile) + (c.altPhone ? ' / ' + UI.esc(c.altPhone) : '') + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Location</div><div class="detail-value">' + UI.esc([c.village, c.district].filter(Boolean).join(', ') || '—') + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Total Invoiced</div><div class="detail-value">' + UI.formatCurrency(m.invoicedTotal) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Payments Received</div><div class="detail-value" style="color:var(--success);">' + UI.formatCurrency(m.paymentsReceived) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Outstanding Balance</div><div class="detail-value" style="color:' + (m.outstandingBalance > 0 ? 'var(--danger)' : 'var(--success)') + ';">' + UI.formatCurrency(m.outstandingBalance) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Registered On</div><div class="detail-value">' + UI.formatDate(c.registrationDate) + '</div></div>' +
        '</div>' +
        (c.address || c.notes ? '<p style="font-size:12.5px;color:var(--text-secondary);margin-bottom:14px;"><strong>Address:</strong> ' + UI.esc(c.address || '—') + '<br/><strong>Notes:</strong> ' + UI.esc(c.notes || '—') + '</p>' : '') +
        '<div class="form-section-title">Drilling Sites (' + sites.length + ')</div>' +
        (sites.length
          ? '<div class="table-responsive" style="margin-bottom:14px;"><table class="data-table"><thead><tr><th>Site ID</th><th>Location</th><th>Visit Date</th><th>Status</th></tr></thead><tbody>' +
            sites.map((s) => '<tr><td class="mono">' + UI.esc(s.id) + '</td><td>' + UI.esc(s.borewellLocation || s.address) + ' (' + UI.esc(s.village) + ')</td><td>' + UI.formatDate(s.visitDate) + '</td><td>' + UI.statusBadge(s.status) + '</td></tr>').join('') +
            '</tbody></table></div>'
          : '<p class="form-hint" style="margin-bottom:14px;">No separate drilling sites recorded.</p>') +
        '<div class="form-section-title">Borewell Work History (' + jobs.length + ')</div>' +
        (jobs.length
          ? '<div class="table-responsive" style="margin-bottom:14px;"><table class="data-table"><thead><tr><th>Job ID</th><th>Date</th><th>Site</th><th>Depth</th><th class="text-right">Job Value</th><th>Status</th></tr></thead><tbody>' +
            jobs
              .map((j) => {
                const jm = SVW.Calc.calcJobMetrics(j);
                return '<tr><td class="mono">' + UI.esc(j.id) + '</td><td>' + UI.formatDate(j.jobDate) + '</td><td>' + UI.esc(j.village || j.siteLocation) + '</td><td>' + j.finalDepth + ' ft</td><td class="text-right">' + UI.formatCurrency(jm.jobRevenue) + '</td><td>' + UI.statusBadge(j.status) + '</td></tr>';
              })
              .join('') +
            '</tbody></table></div>'
          : '<p class="form-hint" style="margin-bottom:14px;">No borewell jobs yet for this customer.</p>') +
        '<div class="form-section-title">Payment History (' + payments.length + ')</div>' +
        (payments.length
          ? '<div class="table-responsive"><table class="data-table"><thead><tr><th>Txn ID</th><th>Date</th><th>Category</th><th>Job / Invoice</th><th>Method</th><th class="text-right">Amount</th></tr></thead><tbody>' +
            payments
              .map((p) => '<tr><td class="mono">' + UI.esc(p.id) + '</td><td>' + UI.formatDate(p.date) + '</td><td>' + UI.esc(p.category) + '</td><td class="mono">' + UI.esc([p.jobId, p.invoiceId].filter(Boolean).join(' / ') || '—') + '</td><td>' + UI.esc(p.method) + '</td><td class="text-right" style="color:var(--success);font-weight:600;">' + UI.formatCurrency(p.amount) + '</td></tr>')
              .join('') +
            '</tbody></table></div>'
          : '<p class="form-hint">No payment transactions recorded yet.</p>'),
      footer:
        '<button type="button" class="btn btn-secondary" id="prof-new-site-btn">Add Site</button>' +
        '<button type="button" class="btn btn-primary" id="prof-new-job-btn">Create Job for Customer</button>' +
        '<button type="button" class="btn btn-secondary" id="prof-close-btn">Close</button>',
      onOpen: () => {
        document.getElementById('prof-close-btn').onclick = UI.closeModal;
        document.getElementById('prof-new-site-btn').onclick = () => {
          UI.closeModal();
          if (SVW.Sites) SVW.Sites.openForm(null, c.id);
        };
        document.getElementById('prof-new-job-btn').onclick = () => {
          UI.closeModal();
          if (SVW.Jobs) SVW.Jobs.openForm(null, { customerId: c.id });
        };
      }
    });
  }

  function deleteCustomer(customerId) {
    const jobs = SVW.Storage.getAll('jobs').filter((j) => j.customerId === customerId);
    const msg = jobs.length
      ? 'This customer has ' + jobs.length + ' linked borewell job(s). Deleting the customer will NOT delete historical jobs, but they will show "Unknown Customer". Continue?'
      : 'Are you sure you want to delete this customer record?';
    SVW.UI.confirmDialog('Delete Customer', msg, () => {
      SVW.Storage.remove('customers', customerId);
      SVW.UI.toast('Customer deleted.', 'success');
      SVW.App.refreshCurrentView();
    });
  }

  SVW.Customers = {
    render,
    openForm,
    openProfile
  };
})(window);
