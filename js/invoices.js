/* ==========================================================================
   js/invoices.js
   Invoice & Billing Management: Auto-fill from Job, Payment Tracking (Income),
   Advance Payment Linking (Prevents Double-Counting), Print / Save PDF
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  let state = { query: '', status: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('invoices');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter((inv) => {
        const cust = SVW.Storage.getById('customers', inv.customerId);
        return (
          inv.invoiceNumber.toLowerCase().includes(q) ||
          (inv.jobId && inv.jobId.toLowerCase().includes(q)) ||
          (cust && cust.name.toLowerCase().includes(q))
        );
      });
    }
    if (state.status) {
      list = list.filter((inv) => SVW.Calc.calcInvoiceMetrics(inv).status === state.status);
    }

    const allInvs = SVW.Storage.getAll('invoices');
    let totalBilled = 0;
    let totalCollected = 0;
    let totalPending = 0;
    allInvs.forEach((inv) => {
      const m = SVW.Calc.calcInvoiceMetrics(inv);
      totalBilled += m.totalAmount;
      totalCollected += m.amountPaid;
      totalPending += m.remainingBalance;
    });

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Invoices &amp; Billing</h1>' +
      '<p class="module-subtitle">Generate customer invoices, track recorded payments, and print PDF bills</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="inv-bill-add-btn">' + UI.icon('plus') + 'Create Invoice</button>' +
      '</div>' +
      '</div>' +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Invoiced</div><div class="summary-pill-value">' + UI.formatCurrency(totalBilled) + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Payments Collected</div><div class="summary-pill-value" style="color:var(--success);">' + UI.formatCurrency(totalCollected) + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Remaining Balance</div><div class="summary-pill-value" style="color:var(--danger);">' + UI.formatCurrency(totalPending) + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="bill-search" placeholder="Search invoice #, job, customer..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="bill-status-filter" style="width:170px;">' +
      '<option value="">All Payment Status</option>' +
      '<option value="Unpaid"' + (state.status === 'Unpaid' ? ' selected' : '') + '>Unpaid</option>' +
      '<option value="Partially Paid"' + (state.status === 'Partially Paid' ? ' selected' : '') + '>Partially Paid</option>' +
      '<option value="Paid"' + (state.status === 'Paid' ? ' selected' : '') + '>Paid</option>' +
      '</select>' +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">' + list.length + ' invoice(s)</span>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Invoice #</th><th>Date</th><th>Customer</th><th>Job Ref</th><th class="text-right">Total Amount</th><th class="text-right">Amount Paid</th><th class="text-right">Balance</th><th>Status</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((inv) => {
              const cust = SVW.Storage.getById('customers', inv.customerId);
              const m = SVW.Calc.calcInvoiceMetrics(inv);
              return (
                '<tr>' +
                '<td class="mono"><strong>' + UI.esc(inv.invoiceNumber) + '</strong></td>' +
                '<td>' + UI.formatDate(inv.date) + '</td>' +
                '<td><strong>' + UI.esc(cust ? cust.name : 'Unknown') + '</strong></td>' +
                '<td class="mono">' + UI.esc(inv.jobId || '—') + '</td>' +
                '<td class="text-right"><strong>' + UI.formatCurrency(m.totalAmount) + '</strong></td>' +
                '<td class="text-right" style="color:var(--success);">' + UI.formatCurrency(m.amountPaid) + '</td>' +
                '<td class="text-right"><strong style="color:' + (m.remainingBalance > 0 ? 'var(--danger)' : 'var(--text-main)') + ';">' + UI.formatCurrency(m.remainingBalance) + '</strong></td>' +
                '<td>' + UI.statusBadge(m.status) + '</td>' +
                '<td class="text-right"><div class="row-actions">' +
                (m.remainingBalance > 0 ? '<button class="btn btn-xs btn-success" data-pay-bill="' + UI.esc(inv.id) + '" title="Record Payment">Pay</button>' : '') +
                '<button class="btn btn-xs btn-secondary" data-print-bill="' + UI.esc(inv.id) + '" title="Print / Save PDF">' + UI.icon('printer') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-bill="' + UI.esc(inv.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-bill="' + UI.esc(inv.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('receipt', 'No invoices generated yet', 'Create an invoice directly or generate one from a completed borewell job.', '<button class="btn btn-primary" id="bill-empty-add">Create Invoice</button>')) +
      '</div>';

    document.getElementById('inv-bill-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('bill-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('bill-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('bill-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };
    document.getElementById('bill-status-filter').onchange = (e) => {
      state.status = e.target.value;
      render();
    };

    root.querySelectorAll('[data-pay-bill]').forEach((b) => {
      b.onclick = () => openPaymentModal(b.getAttribute('data-pay-bill'));
    });
    root.querySelectorAll('[data-print-bill]').forEach((b) => {
      b.onclick = () => previewAndPrint(b.getAttribute('data-print-bill'));
    });
    root.querySelectorAll('[data-edit-bill]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-bill'));
    });
    root.querySelectorAll('[data-del-bill]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Invoice', 'Delete this invoice? Any already recorded payment transactions in Income will remain untouched.', () => {
          SVW.Storage.remove('invoices', b.getAttribute('data-del-bill'));
          SVW.UI.toast('Invoice deleted.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
  }

  function openForm(invoiceId, presetJobId) {
    const UI = SVW.UI;
    const settings = SVW.Storage.getSettings();
    const existing = invoiceId ? SVW.Storage.getById('invoices', invoiceId) : null;
    const jobs = SVW.Storage.getAll('jobs');

    const preJob = presetJobId ? SVW.Storage.getById('jobs', presetJobId) : null;
    const preJobMetrics = preJob ? SVW.Calc.calcJobMetrics(preJob) : null;

    const selCust = existing ? existing.customerId : preJob ? preJob.customerId : '';
    const selJob = existing ? existing.jobId : presetJobId || '';
    const initDrilling = existing ? existing.drillingCharges : preJobMetrics ? preJobMetrics.drillingCost : 0;
    const initMaterials = existing ? existing.materialCharges : preJobMetrics ? preJobMetrics.materialsBilled : 0;
    const initOther = existing ? existing.otherCharges : preJobMetrics ? preJobMetrics.additionalCharges : 0;
    const initDiscount = existing ? existing.discount : preJobMetrics ? preJobMetrics.discount : 0;

    const taxOnInit = existing ? Boolean(existing.taxEnabled) : Boolean(settings.enableTax);
    const taxRateInit = existing ? Number(existing.taxRate || 0) : Number(settings.defaultTaxRate || 0);

    UI.openModal({
      title: existing ? 'Edit Invoice (' + existing.invoiceNumber + ')' : 'Create Customer Invoice',
      size: 'lg',
      body:
        '<form id="bill-form">' +
        '<div class="form-grid-3">' +
        '<div class="form-group"><label class="form-label">Customer <span class="req">*</span></label><select class="form-control" name="customerId" id="bf-cust" required>' + UI.customerOptions(selCust) + '</select></div>' +
        '<div class="form-group"><label class="form-label">Borewell Job Reference</label><select class="form-control" name="jobId" id="bf-job">' +
        '<option value="">-- Direct / Material Invoice --</option>' +
        jobs.map((j) => '<option value="' + UI.esc(j.id) + '"' + (j.id === selJob ? ' selected' : '') + '>' + UI.esc(j.id + ' - ' + (j.village || j.siteLocation)) + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Invoice Date</label><input type="date" class="form-control" name="date" value="' + UI.esc(existing ? existing.date : UI.todayISO()) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Due Date</label><input type="date" class="form-control" name="dueDate" value="' + UI.esc(existing ? existing.dueDate : UI.todayISO()) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Drilling Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control bf-calc" name="drillingCharges" id="bf-drill" value="' + UI.esc(initDrilling) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Pipe &amp; Material Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control bf-calc" name="materialCharges" id="bf-mat" value="' + UI.esc(initMaterials) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Labour Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control bf-calc" name="labourCharges" id="bf-lab" value="' + UI.esc(existing ? existing.labourCharges : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Transport Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control bf-calc" name="transportCharges" id="bf-tr" value="' + UI.esc(existing ? existing.transportCharges : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Other Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control bf-calc" name="otherCharges" id="bf-oth" value="' + UI.esc(initOther) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Discount (₹)</label><input type="number" min="0" step="0.01" class="form-control bf-calc" name="discount" id="bf-disc" value="' + UI.esc(initDiscount) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Tax (Optional)</label><label style="display:flex;align-items:center;gap:6px;height:36px;font-size:13px;"><input type="checkbox" id="bf-tax-on" name="taxEnabled"' + (taxOnInit ? ' checked' : '') + ' /> Apply Tax (%)</label></div>' +
        '<div class="form-group"><label class="form-label">Tax Rate (%)</label><input type="number" min="0" step="0.1" class="form-control bf-calc" name="taxRate" id="bf-tax-rate" value="' + UI.esc(taxRateInit) + '" /></div>' +
        '</div>' +
        '<div class="detail-grid" style="margin:14px 0;">' +
        '<div class="detail-item"><div class="detail-label">Subtotal</div><div class="detail-value" id="bf-sub">₹0</div></div>' +
        '<div class="detail-item"><div class="detail-label">Tax Amount</div><div class="detail-value" id="bf-tax">₹0</div></div>' +
        '<div class="detail-item"><div class="detail-label">Invoice Total</div><div class="detail-value" id="bf-tot" style="color:var(--accent-primary);font-size:16px;">₹0</div></div>' +
        '</div>' +
        '<div class="form-group"><label class="form-label">Notes / Remarks</label><textarea class="form-control" name="notes">' + UI.esc(existing ? existing.notes : '') + '</textarea></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="bf-cancel">Cancel</button>' +
        '<button type="submit" form="bill-form" class="btn btn-primary">' + (existing ? 'Update Invoice' : 'Generate Invoice') + '</button>',
      onOpen: () => {
        const calcPreview = () => {
          const d = Number(document.getElementById('bf-drill').value) || 0;
          const m = Number(document.getElementById('bf-mat').value) || 0;
          const l = Number(document.getElementById('bf-lab').value) || 0;
          const t = Number(document.getElementById('bf-tr').value) || 0;
          const o = Number(document.getElementById('bf-oth').value) || 0;
          const disc = Number(document.getElementById('bf-disc').value) || 0;
          const sub = Math.max(0, d + m + l + t + o - disc);
          const taxOn = document.getElementById('bf-tax-on').checked;
          const rate = taxOn ? Math.max(0, Number(document.getElementById('bf-tax-rate').value) || 0) : 0;
          const taxAmt = SVW.Calc.round(sub * (rate / 100));
          const tot = SVW.Calc.round(sub + taxAmt);
          document.getElementById('bf-sub').textContent = UI.formatCurrency(sub);
          document.getElementById('bf-tax').textContent = UI.formatCurrency(taxAmt);
          document.getElementById('bf-tot').textContent = UI.formatCurrency(tot);
          return { taxOn, rate, taxAmt, tot };
        };

        document.getElementById('bf-job').onchange = (e) => {
          const j = SVW.Storage.getById('jobs', e.target.value);
          if (j) {
            const jm = SVW.Calc.calcJobMetrics(j);
            document.getElementById('bf-cust').value = j.customerId;
            document.getElementById('bf-drill').value = jm.drillingCost;
            document.getElementById('bf-mat').value = jm.materialsBilled;
            document.getElementById('bf-oth').value = jm.additionalCharges;
            document.getElementById('bf-disc').value = jm.discount;
            calcPreview();
          }
        };

        document.querySelectorAll('.bf-calc, #bf-tax-on').forEach((el) => {
          el.addEventListener('input', calcPreview);
          el.addEventListener('change', calcPreview);
        });
        calcPreview();

        document.getElementById('bf-cancel').onclick = UI.closeModal;
        document.getElementById('bill-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const sums = calcPreview();
          const payload = {
            customerId: fd.get('customerId'),
            jobId: fd.get('jobId') || '',
            date: fd.get('date') || UI.todayISO(),
            dueDate: fd.get('dueDate') || '',
            drillingCharges: Number(fd.get('drillingCharges')) || 0,
            materialCharges: Number(fd.get('materialCharges')) || 0,
            labourCharges: Number(fd.get('labourCharges')) || 0,
            transportCharges: Number(fd.get('transportCharges')) || 0,
            otherCharges: Number(fd.get('otherCharges')) || 0,
            discount: Number(fd.get('discount')) || 0,
            taxEnabled: sums.taxOn,
            taxRate: sums.rate,
            taxAmount: sums.taxAmt,
            totalAmount: sums.tot,
            notes: String(fd.get('notes') || '').trim()
          };
          if (!payload.customerId) {
            UI.toast('Please select a customer.', 'warning');
            return;
          }
          if (existing) {
            SVW.Storage.update('invoices', existing.id, payload);
            UI.toast('Invoice updated.', 'success');
          } else {
            const newId = SVW.Storage.generateId('invoices', settings.invoicePrefix || 'INV-');
            payload.id = newId;
            payload.invoiceNumber = newId;
            SVW.Storage.create('invoices', payload);
            // If job already has unlinked advance payments, inform user
            if (payload.jobId) {
              const unlinked = SVW.Storage.getAll('income').filter(
                (i) => i.jobId === payload.jobId && !i.invoiceId
              );
              if (unlinked.length) {
                unlinked.forEach((u) => {
                  SVW.Storage.update('income', u.id, { invoiceId: newId });
                });
                UI.toast('Invoice ' + newId + ' created and linked ' + unlinked.length + ' existing job advance(s) without duplication.', 'success');
              } else {
                UI.toast('Invoice ' + newId + ' created.', 'success');
              }
            } else {
              UI.toast('Invoice ' + newId + ' created.', 'success');
            }
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  function openPaymentModal(invoiceId) {
    const inv = SVW.Storage.getById('invoices', invoiceId);
    if (!inv) return;
    const m = SVW.Calc.calcInvoiceMetrics(inv);
    if (SVW.Income) {
      SVW.Income.openForm(null, {
        customerId: inv.customerId,
        jobId: inv.jobId || '',
        invoiceId: inv.id,
        category: 'Borewell Drilling Charges',
        paymentType: m.amountPaid > 0 ? 'Final' : 'Partial',
        amount: m.remainingBalance,
        description: 'Payment for Invoice ' + inv.invoiceNumber
      });
    }
  }

  function buildPrintableHtml(inv) {
    const UI = SVW.UI;
    const s = SVW.Storage.getSettings();
    const cust = SVW.Storage.getById('customers', inv.customerId);
    const job = inv.jobId ? SVW.Storage.getById('jobs', inv.jobId) : null;
    const m = SVW.Calc.calcInvoiceMetrics(inv);
    const payments = SVW.Storage.getAll('income').filter((i) => i.invoiceId === inv.id);

    return (
      '<div class="print-sheet">' +
      '<div class="print-doc-header">' +
      '<div>' +
      (s.logoDataUrl ? '<img src="' + s.logoDataUrl + '" alt="Logo" style="max-height:54px;margin-bottom:6px;" />' : '') +
      '<h2 style="font-size:20px;font-weight:800;color:#101827;">' + UI.esc(s.businessName || 'Sri Vellingiri Workshop') + '</h2>' +
      '<div style="font-size:12px;color:#475569;">' + UI.esc(s.address || 'Workshop Address (Configure in Settings)') + '</div>' +
      '<div style="font-size:12px;color:#475569;">' + UI.esc([s.phone, s.email, s.gstin ? 'GSTIN: ' + s.gstin : ''].filter(Boolean).join(' • ')) + '</div>' +
      '</div>' +
      '<div><div class="print-doc-title">INVOICE</div>' +
      '<div style="font-size:12.5px;text-align:right;margin-top:4px;"><strong># ' + UI.esc(inv.invoiceNumber) + '</strong><br/>Date: ' + UI.formatDate(inv.date) + '<br/>Status: <strong>' + UI.esc(m.status) + '</strong></div>' +
      '</div></div>' +
      '<div style="display:flex;justify-content:space-between;gap:16px;margin-bottom:16px;padding:12px;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:6px;">' +
      '<div><div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Billed To</div>' +
      '<div style="font-size:14px;font-weight:700;">' + UI.esc(cust ? cust.name : 'Customer') + '</div>' +
      '<div style="font-size:12.5px;color:#475569;">' + UI.esc(cust ? [cust.mobile, cust.address, cust.village, cust.district].filter(Boolean).join(', ') : '') + '</div></div>' +
      (job ? '<div style="text-align:right;font-size:12px;"><strong>Job Ref:</strong> ' + UI.esc(job.id) + '<br/><strong>Site:</strong> ' + UI.esc(job.village || job.siteLocation) + '<br/><strong>Depth:</strong> ' + job.finalDepth + ' ft</div>' : '') +
      '</div>' +
      '<table class="data-table" style="border:1px solid #E5E7EB;margin-bottom:14px;"><thead><tr><th>Particulars</th><th class="text-right">Amount</th></tr></thead><tbody>' +
      (inv.drillingCharges > 0 ? '<tr><td>Borewell Drilling Charges</td><td class="text-right">' + UI.formatCurrency(inv.drillingCharges) + '</td></tr>' : '') +
      (inv.materialCharges > 0 ? '<tr><td>Pipe &amp; Material Charges</td><td class="text-right">' + UI.formatCurrency(inv.materialCharges) + '</td></tr>' : '') +
      (inv.labourCharges > 0 ? '<tr><td>Labour Charges</td><td class="text-right">' + UI.formatCurrency(inv.labourCharges) + '</td></tr>' : '') +
      (inv.transportCharges > 0 ? '<tr><td>Transport Charges</td><td class="text-right">' + UI.formatCurrency(inv.transportCharges) + '</td></tr>' : '') +
      (inv.otherCharges > 0 ? '<tr><td>Other Charges</td><td class="text-right">' + UI.formatCurrency(inv.otherCharges) + '</td></tr>' : '') +
      (inv.discount > 0 ? '<tr><td>Discount</td><td class="text-right">-' + UI.formatCurrency(inv.discount) + '</td></tr>' : '') +
      (inv.taxEnabled ? '<tr><td>' + UI.esc(s.taxLabel || 'Tax') + ' (' + inv.taxRate + '%)</td><td class="text-right">' + UI.formatCurrency(m.taxAmount) + '</td></tr>' : '') +
      '<tr><td class="text-right"><strong>Total Invoice Amount</strong></td><td class="text-right"><strong>' + UI.formatCurrency(m.totalAmount) + '</strong></td></tr>' +
      '<tr><td class="text-right" style="color:#059669;">Amount Paid</td><td class="text-right" style="color:#059669;">' + UI.formatCurrency(m.amountPaid) + '</td></tr>' +
      '<tr><td class="text-right" style="font-size:15px;"><strong>Remaining Balance</strong></td><td class="text-right" style="font-size:15px;"><strong>' + UI.formatCurrency(m.remainingBalance) + '</strong></td></tr>' +
      '</tbody></table>' +
      (payments.length
        ? '<div style="font-size:12px;margin-bottom:12px;"><strong>Payment History:</strong> ' +
          payments.map((p) => UI.formatDate(p.date) + ' (' + p.method + ': ' + UI.formatCurrency(p.amount) + ')').join(' | ') +
          '</div>'
        : '') +
      (inv.notes ? '<div style="font-size:12px;color:#475569;"><strong>Notes:</strong> ' + UI.esc(inv.notes) + '</div>' : '') +
      '</div>'
    );
  }

  function previewAndPrint(invoiceId) {
    const inv = SVW.Storage.getById('invoices', invoiceId);
    if (!inv) return;
    const html = buildPrintableHtml(inv);
    SVW.UI.openModal({
      title: 'Invoice Preview — ' + inv.invoiceNumber,
      size: 'lg',
      body: html,
      footer:
        '<button type="button" class="btn btn-secondary" id="bp-close">Close</button>' +
        '<button type="button" class="btn btn-primary" id="bp-print">' + SVW.UI.icon('printer') + ' Print / Save as PDF</button>',
      onOpen: () => {
        document.getElementById('bp-close').onclick = SVW.UI.closeModal;
        document.getElementById('bp-print').onclick = () => SVW.UI.printHtml(html);
      }
    });
  }

  SVW.Invoices = {
    render,
    openForm
  };
})(window);
