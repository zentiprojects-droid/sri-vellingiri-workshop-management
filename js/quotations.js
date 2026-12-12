/* ==========================================================================
   js/quotations.js
   Quotation Management: Dynamic Estimates, Optional Tax, Print/PDF,
   and One-Click Conversion of Accepted Quotations to Borewell Jobs
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const QUOTE_STATUSES = ['Draft', 'Sent', 'Accepted', 'Rejected', 'Converted'];
  let state = { query: '', status: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('quotations');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter((qt) => {
        const cust = SVW.Storage.getById('customers', qt.customerId);
        return (
          qt.quotationNumber.toLowerCase().includes(q) ||
          (cust && cust.name.toLowerCase().includes(q))
        );
      });
    }
    if (state.status) list = list.filter((qt) => qt.status === state.status);

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Quotation Management</h1>' +
      '<p class="module-subtitle">Prepare drilling &amp; casing estimates, print PDFs, and convert accepted quotes to jobs</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="qtn-add-btn">' + UI.icon('plus') + 'Create Quotation</button>' +
      '</div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="qtn-search" placeholder="Search quote #, customer..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="qtn-status-filter" style="width:160px;">' +
      '<option value="">All Statuses</option>' +
      QUOTE_STATUSES.map((s) => '<option value="' + s + '"' + (state.status === s ? ' selected' : '') + '>' + s + '</option>').join('') +
      '</select>' +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">' + list.length + ' quotation(s)</span>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Quote #</th><th>Date / Validity</th><th>Customer</th><th>Depth &amp; Rate</th><th class="text-right">Estimated Total</th><th>Status</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((qt) => {
              const cust = SVW.Storage.getById('customers', qt.customerId);
              const canConvert = qt.status !== 'Converted' && qt.status !== 'Rejected';
              return (
                '<tr>' +
                '<td class="mono"><strong>' + UI.esc(qt.quotationNumber) + '</strong></td>' +
                '<td><div>' + UI.formatDate(qt.date) + '</div><div style="font-size:11.5px;color:var(--text-secondary);">Valid: ' + UI.formatDate(qt.validityDate) + '</div></td>' +
                '<td><strong>' + UI.esc(cust ? cust.name : 'Unknown') + '</strong></td>' +
                '<td>' + qt.estimatedDepth + ' ft @ ' + UI.formatCurrency(qt.drillingRate) + '/ft</td>' +
                '<td class="text-right"><strong>' + UI.formatCurrency(qt.finalAmount) + '</strong></td>' +
                '<td>' + UI.statusBadge(qt.status) + (qt.convertedJobId ? '<div class="mono" style="font-size:11px;color:var(--text-secondary);">' + UI.esc(qt.convertedJobId) + '</div>' : '') + '</td>' +
                '<td class="text-right"><div class="row-actions">' +
                (canConvert ? '<button class="btn btn-xs btn-success" data-convert-qtn="' + UI.esc(qt.id) + '" title="Convert to Borewell Job">To Job</button>' : '') +
                '<button class="btn btn-xs btn-secondary" data-print-qtn="' + UI.esc(qt.id) + '" title="Print / Save PDF">' + UI.icon('printer') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-qtn="' + UI.esc(qt.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-qtn="' + UI.esc(qt.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('fileText', 'No quotations created yet', 'Generate professional drilling estimates and convert accepted quotes into borewell jobs.', '<button class="btn btn-primary" id="qtn-empty-add">Create Quotation</button>')) +
      '</div>';

    document.getElementById('qtn-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('qtn-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('qtn-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('qtn-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };
    document.getElementById('qtn-status-filter').onchange = (e) => {
      state.status = e.target.value;
      render();
    };

    root.querySelectorAll('[data-convert-qtn]').forEach((b) => {
      b.onclick = () => convertToJob(b.getAttribute('data-convert-qtn'));
    });
    root.querySelectorAll('[data-print-qtn]').forEach((b) => {
      b.onclick = () => previewAndPrint(b.getAttribute('data-print-qtn'));
    });
    root.querySelectorAll('[data-edit-qtn]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-qtn'));
    });
    root.querySelectorAll('[data-del-qtn]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Quotation', 'Delete this quotation?', () => {
          SVW.Storage.remove('quotations', b.getAttribute('data-del-qtn'));
          SVW.UI.toast('Quotation deleted.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
  }

  function openForm(qtnId) {
    const UI = SVW.UI;
    const settings = SVW.Storage.getSettings();
    const existing = qtnId ? SVW.Storage.getById('quotations', qtnId) : null;
    const inventory = SVW.Storage.getAll('inventory');
    let pipeLines = existing && Array.isArray(existing.pipeMaterials) ? existing.pipeMaterials.map((x) => Object.assign({}, x)) : [];

    const validDateDefault = (() => {
      const d = new Date();
      d.setDate(d.getDate() + 15);
      return d.toISOString().slice(0, 10);
    })();

    const taxEnabledInit = existing ? Boolean(existing.taxEnabled) : Boolean(settings.enableTax);
    const taxRateInit = existing ? Number(existing.taxRate || 0) : Number(settings.defaultTaxRate || 0);

    UI.openModal({
      title: existing ? 'Edit Quotation (' + existing.quotationNumber + ')' : 'Create New Quotation',
      size: 'lg',
      body:
        '<form id="qtn-form">' +
        '<div class="form-grid-3">' +
        '<div class="form-group"><label class="form-label">Customer <span class="req">*</span></label><select class="form-control" name="customerId" id="qf-cust" required>' + UI.customerOptions(existing ? existing.customerId : '') + '</select></div>' +
        '<div class="form-group"><label class="form-label">Site (Optional)</label><select class="form-control" name="siteId" id="qf-site"><option value="">-- Customer Primary Site --</option></select></div>' +
        '<div class="form-group"><label class="form-label">Status</label><select class="form-control" name="status">' +
        QUOTE_STATUSES.map((s) => '<option value="' + s + '"' + ((existing ? existing.status : 'Sent') === s ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Quotation Date</label><input type="date" class="form-control" name="date" value="' + UI.esc(existing ? existing.date : UI.todayISO()) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Valid Until</label><input type="date" class="form-control" name="validityDate" value="' + UI.esc(existing ? existing.validityDate : validDateDefault) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Borewell Type</label><input type="text" class="form-control" name="borewellType" value="' + UI.esc(existing ? existing.borewellType : '6.5 Inch Agricultural') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Est. Drilling Depth (ft)</label><input type="number" min="0" class="form-control" name="estimatedDepth" id="qf-depth" value="' + UI.esc(existing ? existing.estimatedDepth : 500) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Drilling Rate / Foot (₹)</label><input type="number" min="0" step="0.5" class="form-control" name="drillingRate" id="qf-rate" value="' + UI.esc(existing ? existing.drillingRate : settings.defaultDrillingRate || 100) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Diameter (inches)</label><input type="number" step="0.5" min="1" class="form-control" name="diameterInches" value="' + UI.esc(existing ? existing.diameterInches : 6.5) + '" /></div>' +
        '</div>' +

        '<div class="form-section-title">Estimated Pipe &amp; Material Items</div>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px;">' +
        '<select class="form-control" id="qf-mat-sel" style="flex:2;min-width:200px;">' +
        '<option value="">-- Select Material from Inventory --</option>' +
        inventory.map((p) => '<option value="' + UI.esc(p.id) + '">' + UI.esc(p.name) + ' (' + UI.formatCurrency(p.sellingPrice) + '/' + UI.esc(p.unit) + ')</option>').join('') +
        '</select>' +
        '<input type="number" min="1" step="0.5" class="form-control" id="qf-mat-qty" placeholder="Qty" value="60" style="width:90px;" />' +
        '<button type="button" class="btn btn-sm btn-secondary" id="qf-add-mat-btn">+ Add Item</button>' +
        '</div>' +
        '<div id="qf-mat-list" style="margin-bottom:12px;"></div>' +

        '<div class="form-grid-3">' +
        '<div class="form-group"><label class="form-label">Labour Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control qf-calc" name="labourCharges" id="qf-labour" value="' + UI.esc(existing ? existing.labourCharges : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Transport Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control qf-calc" name="transportCharges" id="qf-transport" value="' + UI.esc(existing ? existing.transportCharges : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Additional Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control qf-calc" name="additionalCharges" id="qf-add" value="' + UI.esc(existing ? existing.additionalCharges : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Discount (₹)</label><input type="number" min="0" step="0.01" class="form-control qf-calc" name="discount" id="qf-disc" value="' + UI.esc(existing ? existing.discount : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Tax Configuration (Optional)</label><label style="display:flex;align-items:center;gap:6px;height:36px;font-size:13px;"><input type="checkbox" id="qf-tax-on" name="taxEnabled"' + (taxEnabledInit ? ' checked' : '') + ' /> Apply Tax (%)</label></div>' +
        '<div class="form-group"><label class="form-label">Tax Rate (%)</label><input type="number" min="0" step="0.1" class="form-control qf-calc" name="taxRate" id="qf-tax-rate" value="' + UI.esc(taxRateInit) + '" /></div>' +
        '</div>' +

        '<div class="detail-grid" style="margin:12px 0;">' +
        '<div class="detail-item"><div class="detail-label">Est. Drilling</div><div class="detail-value" id="qf-sum-drill">₹0</div></div>' +
        '<div class="detail-item"><div class="detail-label">Pipes &amp; Materials</div><div class="detail-value" id="qf-sum-mat">₹0</div></div>' +
        '<div class="detail-item"><div class="detail-label">Tax Amount</div><div class="detail-value" id="qf-sum-tax">₹0</div></div>' +
        '<div class="detail-item"><div class="detail-label">Final Estimated Total</div><div class="detail-value" id="qf-sum-total" style="color:var(--accent-primary);font-size:16px;">₹0</div></div>' +
        '</div>' +

        '<div class="form-group"><label class="form-label">Terms &amp; Conditions</label><textarea class="form-control" name="terms">' + UI.esc(existing ? existing.terms : settings.termsAndConditions) + '</textarea></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="qf-cancel">Cancel</button>' +
        '<button type="submit" form="qtn-form" class="btn btn-primary">' + (existing ? 'Update Quotation' : 'Save Quotation') + '</button>',
      onOpen: () => {
        const custSel = document.getElementById('qf-cust');
        const siteSel = document.getElementById('qf-site');
        const loadSites = (cid, chosen) => {
          const sites = SVW.Storage.getAll('sites').filter((s) => s.customerId === cid);
          siteSel.innerHTML =
            '<option value="">-- Customer Primary Site --</option>' +
            sites.map((s) => '<option value="' + UI.esc(s.id) + '"' + (s.id === chosen ? ' selected' : '') + '>' + UI.esc(s.id + ' - ' + (s.borewellLocation || s.address)) + '</option>').join('');
        };
        loadSites(custSel.value, existing ? existing.siteId : '');
        custSel.onchange = () => loadSites(custSel.value, '');

        const computeTotals = () => {
          const drill = SVW.Calc.round(
            (Number(document.getElementById('qf-depth').value) || 0) *
              (Number(document.getElementById('qf-rate').value) || 0)
          );
          const mat = SVW.Calc.round(pipeLines.reduce((s, l) => s + (Number(l.amount) || 0), 0));
          const lab = Number(document.getElementById('qf-labour').value) || 0;
          const tr = Number(document.getElementById('qf-transport').value) || 0;
          const add = Number(document.getElementById('qf-add').value) || 0;
          const disc = Number(document.getElementById('qf-disc').value) || 0;
          const subtotal = Math.max(0, drill + mat + lab + tr + add - disc);
          const taxOn = document.getElementById('qf-tax-on').checked;
          const taxRate = taxOn ? Math.max(0, Number(document.getElementById('qf-tax-rate').value) || 0) : 0;
          const taxAmt = SVW.Calc.round(subtotal * (taxRate / 100));
          const finalAmt = SVW.Calc.round(subtotal + taxAmt);

          document.getElementById('qf-sum-drill').textContent = UI.formatCurrency(drill);
          document.getElementById('qf-sum-mat').textContent = UI.formatCurrency(mat);
          document.getElementById('qf-sum-tax').textContent = UI.formatCurrency(taxAmt);
          document.getElementById('qf-sum-total').textContent = UI.formatCurrency(finalAmt);

          return { subtotal, taxAmt, finalAmt, taxOn, taxRate };
        };

        const renderPipeLines = () => {
          const box = document.getElementById('qf-mat-list');
          if (!pipeLines.length) {
            box.innerHTML = '<p class="form-hint">No pipe materials added yet.</p>';
          } else {
            box.innerHTML =
              '<table class="data-table"><thead><tr><th>Material</th><th>Qty</th><th class="text-right">Rate</th><th class="text-right">Amount</th><th></th></tr></thead><tbody>' +
              pipeLines
                .map(
                  (l, idx) =>
                    '<tr><td>' + UI.esc(l.name) + '</td><td>' + l.quantity + ' ' + UI.esc(l.unit) + '</td><td class="text-right">' + UI.formatCurrency(l.rate) + '</td><td class="text-right">' + UI.formatCurrency(l.amount) + '</td><td class="text-right"><button type="button" class="btn btn-xs btn-secondary" data-rm-ql="' + idx + '">Remove</button></td></tr>'
                )
                .join('') +
              '</tbody></table>';
            box.querySelectorAll('[data-rm-ql]').forEach((b) => {
              b.onclick = () => {
                pipeLines.splice(Number(b.getAttribute('data-rm-ql')), 1);
                renderPipeLines();
                computeTotals();
              };
            });
          }
        };

        document.getElementById('qf-add-mat-btn').onclick = () => {
          const pid = document.getElementById('qf-mat-sel').value;
          const qty = Number(document.getElementById('qf-mat-qty').value) || 0;
          const p = SVW.Storage.getById('inventory', pid);
          if (!p || qty <= 0) return;
          pipeLines.push({
            productId: p.id,
            name: p.name,
            quantity: qty,
            unit: p.unit,
            rate: Number(p.sellingPrice) || 0,
            amount: SVW.Calc.round(qty * (Number(p.sellingPrice) || 0))
          });
          renderPipeLines();
          computeTotals();
        };

        document.querySelectorAll('#qf-depth, #qf-rate, .qf-calc, #qf-tax-on').forEach((el) => {
          el.addEventListener('input', computeTotals);
          el.addEventListener('change', computeTotals);
        });

        renderPipeLines();
        computeTotals();

        document.getElementById('qf-cancel').onclick = UI.closeModal;
        document.getElementById('qtn-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const sums = computeTotals();
          const payload = {
            customerId: fd.get('customerId'),
            siteId: fd.get('siteId') || '',
            status: fd.get('status'),
            date: fd.get('date') || UI.todayISO(),
            validityDate: fd.get('validityDate') || '',
            borewellType: String(fd.get('borewellType') || '').trim(),
            estimatedDepth: Number(fd.get('estimatedDepth')) || 0,
            drillingRate: Number(fd.get('drillingRate')) || 0,
            diameterInches: Number(fd.get('diameterInches')) || 6.5,
            startingDepth: 0,
            pipeMaterials: pipeLines,
            labourCharges: Number(fd.get('labourCharges')) || 0,
            transportCharges: Number(fd.get('transportCharges')) || 0,
            additionalCharges: Number(fd.get('additionalCharges')) || 0,
            discount: Number(fd.get('discount')) || 0,
            taxEnabled: sums.taxOn,
            taxRate: sums.taxRate,
            taxAmount: sums.taxAmt,
            subtotal: sums.subtotal,
            finalAmount: sums.finalAmt,
            terms: String(fd.get('terms') || '').trim()
          };
          if (!payload.customerId) {
            UI.toast('Please select a customer.', 'warning');
            return;
          }
          if (existing) {
            SVW.Storage.update('quotations', existing.id, payload);
            UI.toast('Quotation updated.', 'success');
          } else {
            const newId = SVW.Storage.generateId('quotations', settings.quotationPrefix || 'QTN-');
            payload.id = newId;
            payload.quotationNumber = newId;
            payload.convertedJobId = '';
            SVW.Storage.create('quotations', payload);
            UI.toast('Quotation ' + newId + ' created.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  function convertToJob(qtnId) {
    const qt = SVW.Storage.getById('quotations', qtnId);
    if (!qt || qt.status === 'Converted') return;
    const cust = SVW.Storage.getById('customers', qt.customerId);
    const site = qt.siteId ? SVW.Storage.getById('sites', qt.siteId) : null;

    SVW.UI.confirmDialog(
      'Convert Quotation to Borewell Job',
      'Create a Scheduled Borewell Job from quotation ' + qt.quotationNumber + '?',
      () => {
        const drillingCost = SVW.Calc.calcDrillingCost(0, qt.estimatedDepth, qt.drillingRate).totalDrillingCost;
        const job = SVW.Storage.create('jobs', {
          customerId: qt.customerId,
          siteId: qt.siteId || '',
          jobDate: SVW.UI.todayISO(),
          siteLocation: site ? site.borewellLocation || site.address : cust ? cust.siteLocation || cust.address : 'Customer Site',
          village: site ? site.village : cust ? cust.village : '',
          district: site ? site.district : cust ? cust.district : '',
          borewellType: qt.borewellType || '6.5 Inch Agricultural',
          equipmentId: '',
          machineDetails: '',
          operatorName: '',
          status: 'Scheduled',
          startingDepth: 0,
          finalDepth: qt.estimatedDepth,
          diameterInches: qt.diameterInches || 6.5,
          ratePerFoot: qt.drillingRate,
          totalDrillingCost: drillingCost,
          additionalCharges: (Number(qt.labourCharges) || 0) + (Number(qt.transportCharges) || 0) + (Number(qt.additionalCharges) || 0),
          discount: Number(qt.discount) || 0,
          startDate: '',
          completionDate: '',
          waterAvailability: 'Not Checked',
          waterDepthFeet: 0,
          casingDepthFeet: 0,
          materialsUsed: [],
          notes: 'Converted from Quotation ' + qt.quotationNumber
        });
        SVW.Storage.update('quotations', qt.id, { status: 'Converted', convertedJobId: job.id });
        SVW.UI.toast('Converted to Borewell Job ' + job.id + '!', 'success');
        SVW.App.navigate('jobs');
      },
      'Convert to Job',
      false
    );
  }

  function buildPrintableHtml(qt) {
    const UI = SVW.UI;
    const s = SVW.Storage.getSettings();
    const cust = SVW.Storage.getById('customers', qt.customerId);
    const drillAmt = SVW.Calc.round((Number(qt.estimatedDepth) || 0) * (Number(qt.drillingRate) || 0));

    return (
      '<div class="print-sheet">' +
      '<div class="print-doc-header">' +
      '<div>' +
      (s.logoDataUrl ? '<img src="' + s.logoDataUrl + '" alt="Logo" style="max-height:54px;margin-bottom:6px;" />' : '') +
      '<h2 style="font-size:20px;font-weight:800;color:#101827;">' + UI.esc(s.businessName || 'Sri Vellingiri Workshop') + '</h2>' +
      '<div style="font-size:12px;color:#475569;">' + UI.esc(s.address || 'Workshop Address (Configure in Settings)') + '</div>' +
      '<div style="font-size:12px;color:#475569;">' + UI.esc([s.phone, s.email, s.gstin ? 'GSTIN: ' + s.gstin : ''].filter(Boolean).join(' • ')) + '</div>' +
      '</div>' +
      '<div><div class="print-doc-title">QUOTATION</div>' +
      '<div style="font-size:12.5px;text-align:right;margin-top:4px;"><strong># ' + UI.esc(qt.quotationNumber) + '</strong><br/>Date: ' + UI.formatDate(qt.date) + '<br/>Valid Until: ' + UI.formatDate(qt.validityDate) + '</div>' +
      '</div></div>' +
      '<div style="margin-bottom:16px;padding:12px;background:#F8FAFC;border:1px solid #E5E7EB;border-radius:6px;">' +
      '<div style="font-size:11px;font-weight:700;color:#64748B;text-transform:uppercase;">Prepared For</div>' +
      '<div style="font-size:14px;font-weight:700;">' + UI.esc(cust ? cust.name : 'Customer') + '</div>' +
      '<div style="font-size:12.5px;color:#475569;">' + UI.esc(cust ? [cust.mobile, cust.address, cust.village, cust.district].filter(Boolean).join(', ') : '') + '</div>' +
      '</div>' +
      '<table class="data-table" style="border:1px solid #E5E7EB;margin-bottom:16px;"><thead><tr><th>Description</th><th class="text-right">Qty / Feet</th><th class="text-right">Rate</th><th class="text-right">Amount</th></tr></thead><tbody>' +
      '<tr><td><strong>Borewell Drilling (' + UI.esc(qt.borewellType) + ', ' + qt.diameterInches + '")</strong></td><td class="text-right">' + qt.estimatedDepth + ' ft</td><td class="text-right">' + UI.formatCurrency(qt.drillingRate) + '</td><td class="text-right">' + UI.formatCurrency(drillAmt) + '</td></tr>' +
      (qt.pipeMaterials || []).map((m) => '<tr><td>' + UI.esc(m.name) + '</td><td class="text-right">' + m.quantity + ' ' + UI.esc(m.unit) + '</td><td class="text-right">' + UI.formatCurrency(m.rate) + '</td><td class="text-right">' + UI.formatCurrency(m.amount) + '</td></tr>').join('') +
      (qt.labourCharges > 0 ? '<tr><td colspan="3">Labour Charges</td><td class="text-right">' + UI.formatCurrency(qt.labourCharges) + '</td></tr>' : '') +
      (qt.transportCharges > 0 ? '<tr><td colspan="3">Transport Charges</td><td class="text-right">' + UI.formatCurrency(qt.transportCharges) + '</td></tr>' : '') +
      (qt.additionalCharges > 0 ? '<tr><td colspan="3">Additional Charges</td><td class="text-right">' + UI.formatCurrency(qt.additionalCharges) + '</td></tr>' : '') +
      (qt.discount > 0 ? '<tr><td colspan="3">Discount</td><td class="text-right">-' + UI.formatCurrency(qt.discount) + '</td></tr>' : '') +
      (qt.taxEnabled ? '<tr><td colspan="3">' + UI.esc(s.taxLabel || 'Tax') + ' (' + qt.taxRate + '%)</td><td class="text-right">' + UI.formatCurrency(qt.taxAmount) + '</td></tr>' : '') +
      '<tr><td colspan="3" class="text-right" style="font-size:15px;"><strong>Estimated Total</strong></td><td class="text-right" style="font-size:16px;"><strong>' + UI.formatCurrency(qt.finalAmount) + '</strong></td></tr>' +
      '</tbody></table>' +
      (qt.terms ? '<div style="font-size:12px;color:#475569;white-space:pre-line;"><strong>Terms &amp; Conditions:</strong><br/>' + UI.esc(qt.terms) + '</div>' : '') +
      '</div>'
    );
  }

  function previewAndPrint(qtnId) {
    const qt = SVW.Storage.getById('quotations', qtnId);
    if (!qt) return;
    const html = buildPrintableHtml(qt);
    SVW.UI.openModal({
      title: 'Quotation Preview — ' + qt.quotationNumber,
      size: 'lg',
      body: html,
      footer:
        '<button type="button" class="btn btn-secondary" id="qp-close">Close</button>' +
        '<button type="button" class="btn btn-primary" id="qp-print">' + SVW.UI.icon('printer') + ' Print / Save as PDF</button>',
      onOpen: () => {
        document.getElementById('qp-close').onclick = SVW.UI.closeModal;
        document.getElementById('qp-print').onclick = () => SVW.UI.printHtml(html);
      }
    });
  }

  SVW.Quotations = {
    render,
    openForm
  };
})(window);
