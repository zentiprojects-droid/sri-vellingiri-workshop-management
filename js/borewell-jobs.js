/* ==========================================================================
   js/borewell-jobs.js
   Borewell Job Management: Core Operational Module
   Includes Depth/Rate Calculation, Machine Assignment, Inventory Material
   Deduction, Job Expenses, Multi-Payment Tracking, Profit & Canvas Profile
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const JOB_STATUSES = ['Enquiry', 'Quotation Sent', 'Scheduled', 'In Progress', 'Completed', 'Cancelled'];
  const BOREWELL_TYPES = [
    '6.5 Inch Agricultural',
    '4.5 Inch Domestic',
    '6 Inch Commercial',
    '6.5 Inch Industrial',
    '8 Inch Industrial',
    'Re-bore / Flushing',
    'Other'
  ];
  const WATER_YIELDS = [
    'Not Checked',
    'Dry',
    'Low Yield (0.5-1 inch)',
    'Moderate Yield (1.5-2.5 inch)',
    'High Yield (3+ inch)'
  ];

  let state = { query: '', status: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('jobs');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter((j) => {
        const cust = SVW.Storage.getById('customers', j.customerId);
        return (
          j.id.toLowerCase().includes(q) ||
          (j.village && j.village.toLowerCase().includes(q)) ||
          (j.siteLocation && j.siteLocation.toLowerCase().includes(q)) ||
          (j.operatorName && j.operatorName.toLowerCase().includes(q)) ||
          (cust && (cust.name.toLowerCase().includes(q) || cust.mobile.toLowerCase().includes(q)))
        );
      });
    }
    if (state.status) {
      list = list.filter((j) => j.status === state.status);
    }

    const allJobs = SVW.Storage.getAll('jobs');
    const totalFeet = allJobs.reduce((s, j) => s + Math.max(0, (Number(j.finalDepth) || 0) - (Number(j.startingDepth) || 0)), 0);

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Borewell Job Management</h1>' +
      '<p class="module-subtitle">Track drilling operations, depth rates, rig assignment, materials, expenses &amp; job profitability</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="job-add-btn">' + UI.icon('plus') + 'New Borewell Job</button>' +
      '</div>' +
      '</div>' +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Jobs</div><div class="summary-pill-value">' + allJobs.length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">In Progress</div><div class="summary-pill-value" style="color:var(--accent-primary);">' + allJobs.filter((j) => j.status === 'In Progress').length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Completed</div><div class="summary-pill-value" style="color:var(--success);">' + allJobs.filter((j) => j.status === 'Completed').length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Footage Drilled</div><div class="summary-pill-value">' + totalFeet.toLocaleString('en-IN') + ' ft</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="job-search" placeholder="Search job ID, customer, village..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="job-status-filter" style="width:170px;">' +
      '<option value="">All Statuses</option>' +
      JOB_STATUSES.map((st) => '<option value="' + st + '"' + (state.status === st ? ' selected' : '') + '>' + st + '</option>').join('') +
      '</select>' +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">Showing ' + list.length + ' job(s)</span>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Job ID &amp; Date</th><th>Customer &amp; Site</th><th>Rig / Operator</th><th>Depth &amp; Rate</th><th class="text-right">Job Revenue</th><th class="text-right">Job Profit</th><th>Status</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((j) => {
              const cust = SVW.Storage.getById('customers', j.customerId);
              const m = SVW.Calc.calcJobMetrics(j);
              return (
                '<tr>' +
                '<td><strong class="mono">' + UI.esc(j.id) + '</strong><div style="font-size:12px;color:var(--text-secondary);">' + UI.formatDate(j.jobDate) + '</div></td>' +
                '<td><strong>' + UI.esc(cust ? cust.name : 'Unknown') + '</strong><div style="font-size:12px;color:var(--text-secondary);">' + UI.esc([j.siteLocation, j.village].filter(Boolean).join(', ') || '—') + '</div></td>' +
                '<td><div>' + UI.esc(j.machineDetails || 'Unassigned') + '</div><div style="font-size:12px;color:var(--text-secondary);">Op: ' + UI.esc(j.operatorName || '—') + '</div></td>' +
                '<td><div><strong>' + m.billableFeet + ' ft</strong> (' + UI.esc(j.diameterInches) + '")</div><div style="font-size:12px;color:var(--text-secondary);">@ ' + UI.formatCurrency(j.ratePerFoot) + '/ft</div></td>' +
                '<td class="text-right"><strong>' + UI.formatCurrency(m.jobRevenue) + '</strong><div style="font-size:11.5px;color:var(--success);">Paid: ' + UI.formatCurrency(m.paymentsReceived) + '</div></td>' +
                '<td class="text-right"><strong style="color:' + (m.jobProfit >= 0 ? 'var(--success)' : 'var(--danger)') + ';">' + UI.formatCurrency(m.jobProfit) + '</strong></td>' +
                '<td>' + UI.statusBadge(j.status) + '</td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-primary" data-view-job="' + UI.esc(j.id) + '" title="Manage Job / Materials / Payments">Manage</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-job="' + UI.esc(j.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-job="' + UI.esc(j.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('drill', 'No borewell jobs found', 'Create a new borewell drilling job to track depth, machinery, pipes, and profit.', '<button class="btn btn-primary" id="job-empty-add">New Borewell Job</button>')) +
      '</div>';

    document.getElementById('job-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('job-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('job-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('job-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };
    document.getElementById('job-status-filter').onchange = (e) => {
      state.status = e.target.value;
      render();
    };

    root.querySelectorAll('[data-view-job]').forEach((b) => {
      b.onclick = () => openDetail(b.getAttribute('data-view-job'));
    });
    root.querySelectorAll('[data-edit-job]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-job'));
    });
    root.querySelectorAll('[data-del-job]').forEach((b) => {
      b.onclick = () => deleteJob(b.getAttribute('data-del-job'));
    });
  }

  function openForm(jobId, presets) {
    const UI = SVW.UI;
    const settings = SVW.Storage.getSettings();
    const existing = jobId ? SVW.Storage.getById('jobs', jobId) : null;
    const pre = presets || {};
    const equipmentList = SVW.Storage.getAll('equipment');
    const selectedCust = existing ? existing.customerId : pre.customerId || '';

    const defaultRate = existing ? existing.ratePerFoot : pre.ratePerFoot || settings.defaultDrillingRate || 100;
    const defaultStartDepth = existing ? existing.startingDepth : pre.startingDepth || 0;
    const defaultFinalDepth = existing ? existing.finalDepth : pre.finalDepth || 0;
    const initCost = SVW.Calc.calcDrillingCost(defaultStartDepth, defaultFinalDepth, defaultRate).totalDrillingCost;

    UI.openModal({
      title: existing ? 'Edit Borewell Job (' + existing.id + ')' : 'Create New Borewell Job',
      size: 'lg',
      body:
        '<form id="job-form" class="form-grid-3">' +
        '<div class="form-group"><label class="form-label">Customer <span class="req">*</span></label><select class="form-control" name="customerId" id="jf-customer" required>' + UI.customerOptions(selectedCust) + '</select></div>' +
        '<div class="form-group"><label class="form-label">Site (Optional)</label><select class="form-control" name="siteId" id="jf-site"><option value="">-- Custom / Direct Site --</option></select></div>' +
        '<div class="form-group"><label class="form-label">Job Date <span class="req">*</span></label><input type="date" class="form-control" name="jobDate" required value="' + UI.esc(existing ? existing.jobDate : UI.todayISO()) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Site Location <span class="req">*</span></label><input type="text" class="form-control" name="siteLocation" id="jf-site-loc" required value="' + UI.esc(existing ? existing.siteLocation : pre.siteLocation || '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Village</label><input type="text" class="form-control" name="village" id="jf-village" value="' + UI.esc(existing ? existing.village : pre.village || '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">District</label><input type="text" class="form-control" name="district" id="jf-district" value="' + UI.esc(existing ? existing.district : pre.district || '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Borewell Type</label><select class="form-control" name="borewellType">' +
        BOREWELL_TYPES.map((t) => '<option value="' + t + '"' + ((existing ? existing.borewellType : pre.borewellType || '6.5 Inch Agricultural') === t ? ' selected' : '') + '>' + t + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Assigned Drilling Machine</label><select class="form-control" name="equipmentId" id="jf-equip">' +
        '<option value="">-- Select Equipment --</option>' +
        equipmentList.map((eq) => '<option value="' + UI.esc(eq.id) + '"' + ((existing ? existing.equipmentId : '') === eq.id ? ' selected' : '') + '>' + UI.esc(eq.name) + ' (' + UI.esc(eq.status) + ')</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Machine Details / Label</label><input type="text" class="form-control" name="machineDetails" id="jf-machine-details" value="' + UI.esc(existing ? existing.machineDetails : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Assigned Operator</label><input type="text" class="form-control" name="operatorName" value="' + UI.esc(existing ? existing.operatorName : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Job Status</label><select class="form-control" name="status">' +
        JOB_STATUSES.map((s) => '<option value="' + s + '"' + ((existing ? existing.status : 'Scheduled') === s ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Borewell Diameter (inches)</label><input type="number" step="0.5" min="1" class="form-control" name="diameterInches" value="' + UI.esc(existing ? existing.diameterInches : pre.diameterInches || 6.5) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Starting Depth (ft)</label><input type="number" min="0" step="1" class="form-control" name="startingDepth" id="jf-start-depth" value="' + UI.esc(defaultStartDepth) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Final Drilling Depth (ft)</label><input type="number" min="0" step="1" class="form-control" name="finalDepth" id="jf-final-depth" value="' + UI.esc(defaultFinalDepth) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Drilling Rate / Foot (₹)</label><input type="number" min="0" step="0.5" class="form-control" name="ratePerFoot" id="jf-rate" value="' + UI.esc(defaultRate) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Total Drilling Cost (₹)</label><input type="number" min="0" step="0.01" class="form-control" name="totalDrillingCost" id="jf-total-drill" value="' + UI.esc(existing ? existing.totalDrillingCost : initCost) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Additional Charges (₹)</label><input type="number" min="0" step="0.01" class="form-control" name="additionalCharges" value="' + UI.esc(existing ? existing.additionalCharges : pre.additionalCharges || 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Discount (₹)</label><input type="number" min="0" step="0.01" class="form-control" name="discount" value="' + UI.esc(existing ? existing.discount : pre.discount || 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Drilling Start Date</label><input type="date" class="form-control" name="startDate" value="' + UI.esc(existing ? existing.startDate : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Completion Date</label><input type="date" class="form-control" name="completionDate" value="' + UI.esc(existing ? existing.completionDate : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Water Availability</label><select class="form-control" name="waterAvailability">' +
        WATER_YIELDS.map((w) => '<option value="' + w + '"' + ((existing ? existing.waterAvailability : 'Not Checked') === w ? ' selected' : '') + '>' + w + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Water Strike Depth (ft)</label><input type="number" min="0" class="form-control" name="waterDepthFeet" value="' + UI.esc(existing ? existing.waterDepthFeet : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Casing Depth (ft)</label><input type="number" min="0" class="form-control" name="casingDepthFeet" value="' + UI.esc(existing ? existing.casingDepthFeet : 0) + '" /></div>' +
        '<div class="form-group span-3"><label class="form-label">Notes</label><textarea class="form-control" name="notes">' + UI.esc(existing ? existing.notes : pre.notes || '') + '</textarea></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="jf-cancel">Cancel</button>' +
        '<button type="submit" form="job-form" class="btn btn-primary">' + (existing ? 'Update Borewell Job' : 'Create Borewell Job') + '</button>',
      onOpen: () => {
        const custSel = document.getElementById('jf-customer');
        const siteSel = document.getElementById('jf-site');
        const equipSel = document.getElementById('jf-equip');

        const populateSites = (cid, chosenSiteId) => {
          const sites = SVW.Storage.getAll('sites').filter((s) => s.customerId === cid);
          siteSel.innerHTML =
            '<option value="">-- Custom / Direct Site --</option>' +
            sites.map((s) => '<option value="' + UI.esc(s.id) + '"' + (s.id === chosenSiteId ? ' selected' : '') + '>' + UI.esc(s.id + ' - ' + (s.borewellLocation || s.address)) + '</option>').join('');
        };
        populateSites(selectedCust, existing ? existing.siteId : pre.siteId || '');

        custSel.onchange = () => {
          const c = SVW.Storage.getById('customers', custSel.value);
          populateSites(custSel.value, '');
          if (c && !document.getElementById('jf-site-loc').value) {
            document.getElementById('jf-site-loc').value = c.siteLocation || c.address || '';
            document.getElementById('jf-village').value = c.village || '';
            document.getElementById('jf-district').value = c.district || '';
          }
        };

        siteSel.onchange = () => {
          const s = SVW.Storage.getById('sites', siteSel.value);
          if (s) {
            document.getElementById('jf-site-loc').value = s.borewellLocation || s.address || '';
            document.getElementById('jf-village').value = s.village || '';
            document.getElementById('jf-district').value = s.district || '';
          }
        };

        equipSel.onchange = () => {
          const eq = SVW.Storage.getById('equipment', equipSel.value);
          if (eq) {
            document.getElementById('jf-machine-details').value = eq.name + (eq.model ? ' (' + eq.model + ')' : '');
          }
        };

        const recalcDrilling = () => {
          const s = Number(document.getElementById('jf-start-depth').value) || 0;
          const f = Number(document.getElementById('jf-final-depth').value) || 0;
          const r = Number(document.getElementById('jf-rate').value) || 0;
          const res = SVW.Calc.calcDrillingCost(s, f, r);
          document.getElementById('jf-total-drill').value = res.totalDrillingCost;
        };
        document.getElementById('jf-start-depth').oninput = recalcDrilling;
        document.getElementById('jf-final-depth').oninput = recalcDrilling;
        document.getElementById('jf-rate').oninput = recalcDrilling;

        document.getElementById('jf-cancel').onclick = UI.closeModal;
        document.getElementById('job-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            customerId: fd.get('customerId'),
            siteId: fd.get('siteId') || '',
            jobDate: fd.get('jobDate') || UI.todayISO(),
            siteLocation: String(fd.get('siteLocation') || '').trim(),
            village: String(fd.get('village') || '').trim(),
            district: String(fd.get('district') || '').trim(),
            borewellType: fd.get('borewellType'),
            equipmentId: fd.get('equipmentId') || '',
            machineDetails: String(fd.get('machineDetails') || '').trim(),
            operatorName: String(fd.get('operatorName') || '').trim(),
            status: fd.get('status'),
            startingDepth: Number(fd.get('startingDepth')) || 0,
            finalDepth: Number(fd.get('finalDepth')) || 0,
            diameterInches: Number(fd.get('diameterInches')) || 6.5,
            ratePerFoot: Number(fd.get('ratePerFoot')) || 0,
            totalDrillingCost: Number(fd.get('totalDrillingCost')) || 0,
            additionalCharges: Number(fd.get('additionalCharges')) || 0,
            discount: Number(fd.get('discount')) || 0,
            startDate: fd.get('startDate') || '',
            completionDate: fd.get('completionDate') || '',
            waterAvailability: fd.get('waterAvailability'),
            waterDepthFeet: Number(fd.get('waterDepthFeet')) || 0,
            casingDepthFeet: Number(fd.get('casingDepthFeet')) || 0,
            notes: String(fd.get('notes') || '').trim()
          };
          if (!payload.customerId || !payload.siteLocation) {
            UI.toast('Customer and Site Location are required.', 'warning');
            return;
          }

          // Update equipment status if assigned to In Progress job
          if (payload.equipmentId && payload.status === 'In Progress') {
            SVW.Storage.update('equipment', payload.equipmentId, { status: 'In Use' });
          }

          let saved;
          if (existing) {
            saved = SVW.Storage.update('jobs', existing.id, payload);
            UI.toast('Borewell job ' + existing.id + ' updated.', 'success');
          } else {
            payload.materialsUsed = pre.materialsUsed || [];
            saved = SVW.Storage.create('jobs', payload);
            UI.toast('Borewell job ' + saved.id + ' created.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  function drawBorewellCanvas(canvas, job) {
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    // Sky / Surface
    ctx.fillStyle = '#E0F2FE';
    ctx.fillRect(0, 0, W, 38);
    // Soil / Top layer
    ctx.fillStyle = '#D6C7B2';
    ctx.fillRect(0, 38, W, 42);
    // Hard Rock / Strata
    ctx.fillStyle = '#E2E8F0';
    ctx.fillRect(0, 80, W, H - 80);

    const maxDepth = Math.max(100, Number(job.finalDepth) || 500);
    const topY = 38;
    const bottomY = H - 22;
    const scale = (bottomY - topY) / maxDepth;

    const casingDepth = Math.min(maxDepth, Math.max(0, Number(job.casingDepthFeet) || 0));
    const waterDepth = Math.min(maxDepth, Math.max(0, Number(job.waterDepthFeet) || 0));

    const boreX = W / 2 - 16;
    const boreW = 32;

    // Borewell Shaft
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(boreX, topY, boreW, bottomY - topY);

    // Casing Pipe
    if (casingDepth > 0) {
      const cH = casingDepth * scale;
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(boreX + 2, topY, boreW - 4, cH);
    }

    // Water Level Column
    if (waterDepth > 0 && waterDepth < maxDepth) {
      const wY = topY + waterDepth * scale;
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(boreX + 5, wY, boreW - 10, bottomY - wY);

      ctx.strokeStyle = '#0284C7';
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(20, wY);
      ctx.lineTo(W - 20, wY);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = '#0369A1';
      ctx.font = 'bold 11px Inter, sans-serif';
      ctx.fillText('Water Strike: ' + waterDepth + ' ft', 12, wY - 5);
    }

    // Labels
    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 11px Inter, sans-serif';
    ctx.fillText('Ground Level (0 ft)', 12, 32);
    if (casingDepth > 0) {
      ctx.fillStyle = '#1D4ED8';
      ctx.fillText('Casing: ' + casingDepth + ' ft', W - 110, topY + Math.max(16, casingDepth * scale));
    }
    ctx.fillStyle = '#0F172A';
    ctx.fillText('Final Depth: ' + (job.finalDepth || 0) + ' ft (' + (job.diameterInches || 6.5) + '")', 12, H - 6);
  }

  function openDetail(jobId) {
    const UI = SVW.UI;
    const job = SVW.Storage.getById('jobs', jobId);
    if (!job) return;

    const cust = SVW.Storage.getById('customers', job.customerId);
    const m = SVW.Calc.calcJobMetrics(job);
    const materials = Array.isArray(job.materialsUsed) ? job.materialsUsed : [];
    const jobExpenses = SVW.Storage.getAll('expenses').filter((e) => e.jobId === job.id);
    const jobPayments = SVW.Storage.getAll('income').filter((i) => i.jobId === job.id);
    const inventoryItems = SVW.Storage.getAll('inventory').filter((p) => (Number(p.quantity) || 0) > 0);

    UI.openModal({
      title: 'Borewell Job Workspace — ' + job.id + ' (' + (cust ? cust.name : 'Unknown') + ')',
      size: 'lg',
      body:
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;margin-bottom:14px;">' +
        '<div style="display:flex;align-items:center;gap:10px;">' + UI.statusBadge(job.status) +
        '<span style="font-size:12.5px;color:var(--text-secondary);">' + UI.esc(job.borewellType) + ' • ' + UI.esc(job.siteLocation) + (job.village ? ', ' + UI.esc(job.village) : '') + '</span></div>' +
        '<div style="display:flex;align-items:center;gap:6px;">' +
        '<select class="form-control" id="jd-status-select" style="width:155px;height:32px;">' +
        JOB_STATUSES.map((s) => '<option value="' + s + '"' + (job.status === s ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select>' +
        '<button class="btn btn-sm btn-secondary" id="jd-update-status-btn">Update Status</button>' +
        '</div></div>' +

        '<div style="display:grid;grid-template-columns:1.6fr 1fr;gap:16px;margin-bottom:16px;">' +
        '<div class="detail-grid">' +
        '<div class="detail-item"><div class="detail-label">Billable Footage</div><div class="detail-value">' + m.billableFeet + ' ft @ ' + UI.formatCurrency(job.ratePerFoot) + '/ft</div></div>' +
        '<div class="detail-item"><div class="detail-label">Drilling Cost</div><div class="detail-value">' + UI.formatCurrency(m.drillingCost) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Materials Billed</div><div class="detail-value">' + UI.formatCurrency(m.materialsBilled) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Total Job Revenue</div><div class="detail-value">' + UI.formatCurrency(m.jobRevenue) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Job Expenses (Mat + Exp)</div><div class="detail-value" style="color:var(--danger);">' + UI.formatCurrency(m.jobExpenses) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Net Job Profit</div><div class="detail-value" style="color:' + (m.jobProfit >= 0 ? 'var(--success)' : 'var(--danger)') + ';">' + UI.formatCurrency(m.jobProfit) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Payments Received</div><div class="detail-value" style="color:var(--success);">' + UI.formatCurrency(m.paymentsReceived) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Balance Due</div><div class="detail-value" style="color:var(--warning);">' + UI.formatCurrency(m.balanceRemaining) + '</div></div>' +
        '</div>' +
        '<div class="borewell-canvas-wrap"><div style="font-size:11.5px;font-weight:700;margin-bottom:6px;color:var(--text-secondary);">STRATA &amp; DEPTH PROFILE</div><canvas id="borewell-profile-canvas" width="280" height="200"></canvas></div>' +
        '</div>' +

        // Materials Used Section (Auto deducts inventory!)
        '<div class="form-section-title">Materials Used (Auto-Deducts Pipe Inventory)</div>' +
        '<form id="jd-add-material-form" style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px;">' +
        '<select class="form-control" id="jd-mat-prod" style="flex:2;min-width:200px;" required>' +
        '<option value="">-- Select Pipe / Material from Stock --</option>' +
        inventoryItems.map((p) => '<option value="' + UI.esc(p.id) + '">' + UI.esc(p.name) + ' (Avail: ' + p.quantity + ' ' + UI.esc(p.unit) + ' • ' + UI.formatCurrency(p.sellingPrice) + ')</option>').join('') +
        '</select>' +
        '<input type="number" step="0.01" min="0.01" class="form-control" id="jd-mat-qty" placeholder="Qty" style="width:100px;" required />' +
        '<button type="submit" class="btn btn-sm btn-primary">Add Material</button>' +
        '</form>' +
        (materials.length
          ? '<div class="table-responsive" style="margin-bottom:14px;"><table class="data-table"><thead><tr><th>Material</th><th>Qty</th><th class="text-right">Cost Price</th><th class="text-right">Billed Price</th><th class="text-right">Action</th></tr></thead><tbody>' +
            materials
              .map(
                (mu) =>
                  '<tr><td>' + UI.esc(mu.productName) + '</td><td>' + mu.quantity + ' ' + UI.esc(mu.unit) + '</td><td class="text-right">' + UI.formatCurrency(mu.totalCost) + '</td><td class="text-right">' + UI.formatCurrency(mu.totalBilled) + '</td><td class="text-right"><button type="button" class="btn btn-xs btn-secondary" data-rm-mat="' + UI.esc(mu.id) + '">Restore &amp; Remove</button></td></tr>'
              )
              .join('') +
            '</tbody></table></div>'
          : '<p class="form-hint" style="margin-bottom:14px;">No materials recorded on this job yet.</p>') +

        // Job Expenses Section
        '<div class="form-section-title" style="display:flex;justify-content:space-between;align-items:center;"><span>Job Expenses (' + UI.formatCurrency(m.loggedExpenses) + ')</span><button type="button" class="btn btn-xs btn-secondary" id="jd-add-exp-btn">+ Add Job Expense</button></div>' +
        (jobExpenses.length
          ? '<div class="table-responsive" style="margin-bottom:14px;"><table class="data-table"><thead><tr><th>Date</th><th>Category</th><th>Description</th><th class="text-right">Amount</th></tr></thead><tbody>' +
            jobExpenses.map((e) => '<tr><td>' + UI.formatDate(e.date) + '</td><td>' + UI.esc(e.category) + '</td><td>' + UI.esc(e.description || '—') + '</td><td class="text-right" style="color:var(--danger);">' + UI.formatCurrency(e.amount) + '</td></tr>').join('') +
            '</tbody></table></div>'
          : '<p class="form-hint" style="margin-bottom:14px;">No fuel/labour/transport expenses logged for this job.</p>') +

        // Job Payments Section
        '<div class="form-section-title" style="display:flex;justify-content:space-between;align-items:center;"><span>Job Payments (' + UI.formatCurrency(m.paymentsReceived) + ')</span><button type="button" class="btn btn-xs btn-success" id="jd-add-pay-btn">+ Record Payment</button></div>' +
        (jobPayments.length
          ? '<div class="table-responsive"><table class="data-table"><thead><tr><th>Txn ID</th><th>Date</th><th>Type</th><th>Method</th><th class="text-right">Amount</th></tr></thead><tbody>' +
            jobPayments.map((p) => '<tr><td class="mono">' + UI.esc(p.id) + '</td><td>' + UI.formatDate(p.date) + '</td><td>' + UI.esc(p.paymentType || 'Partial') + '</td><td>' + UI.esc(p.method) + '</td><td class="text-right" style="color:var(--success);font-weight:600;">' + UI.formatCurrency(p.amount) + '</td></tr>').join('') +
            '</tbody></table></div>'
          : '<p class="form-hint">No payments recorded against this job yet.</p>'),
      footer:
        '<button type="button" class="btn btn-secondary" id="jd-create-inv-btn">Generate Invoice</button>' +
        '<button type="button" class="btn btn-secondary" id="jd-edit-btn">Edit Details</button>' +
        '<button type="button" class="btn btn-primary" id="jd-close-btn">Done</button>',
      onOpen: () => {
        drawBorewellCanvas(document.getElementById('borewell-profile-canvas'), job);

        document.getElementById('jd-close-btn').onclick = UI.closeModal;
        document.getElementById('jd-edit-btn').onclick = () => openForm(job.id);
        document.getElementById('jd-create-inv-btn').onclick = () => {
          UI.closeModal();
          if (SVW.Invoices) SVW.Invoices.openForm(null, job.id);
        };

        document.getElementById('jd-update-status-btn').onclick = () => {
          const newStatus = document.getElementById('jd-status-select').value;
          const patch = { status: newStatus };
          if (newStatus === 'Completed' && !job.completionDate) {
            patch.completionDate = UI.todayISO();
          }
          SVW.Storage.update('jobs', job.id, patch);
          if (job.equipmentId) {
            SVW.Storage.update('equipment', job.equipmentId, {
              status: newStatus === 'In Progress' ? 'In Use' : 'Available'
            });
          }
          UI.toast('Job status updated to ' + newStatus, 'success');
          SVW.App.refreshCurrentView();
          openDetail(job.id);
        };

        document.getElementById('jd-add-material-form').onsubmit = (e) => {
          e.preventDefault();
          const prodId = document.getElementById('jd-mat-prod').value;
          const qty = Number(document.getElementById('jd-mat-qty').value);
          if (!prodId || qty <= 0) return;

          const prod = SVW.Storage.getById('inventory', prodId);
          if (!prod) return;
          if ((Number(prod.quantity) || 0) < qty) {
            UI.toast('Insufficient stock! Only ' + prod.quantity + ' ' + prod.unit + ' available.', 'danger');
            return;
          }

          // Deduct inventory atomically
          const prevQty = Number(prod.quantity) || 0;
          const newQty = SVW.Calc.round(prevQty - qty);
          SVW.Storage.update('inventory', prod.id, { quantity: newQty });
          SVW.Storage.create('inventoryLogs', {
            productId: prod.id,
            date: UI.todayISO(),
            type: 'Job Usage',
            quantityDelta: -qty,
            previousQty: prevQty,
            newQty: newQty,
            unitCost: Number(prod.purchasePrice) || 0,
            totalValue: SVW.Calc.round(qty * (Number(prod.purchasePrice) || 0)),
            supplierId: '',
            jobId: job.id,
            authorizedBy: SVW.Storage.getSettings().activeUser.name,
            reason: 'Used on Borewell Job ' + job.id
          });

          const updatedMaterials = (job.materialsUsed || []).slice();
          updatedMaterials.push({
            id: 'MU-' + Date.now(),
            productId: prod.id,
            productName: prod.name,
            quantity: qty,
            unit: prod.unit,
            purchasePrice: Number(prod.purchasePrice) || 0,
            sellingPrice: Number(prod.sellingPrice) || 0,
            totalCost: SVW.Calc.round(qty * (Number(prod.purchasePrice) || 0)),
            totalBilled: SVW.Calc.round(qty * (Number(prod.sellingPrice) || 0))
          });
          SVW.Storage.update('jobs', job.id, { materialsUsed: updatedMaterials });
          UI.toast('Material deducted from inventory and added to job.', 'success');
          SVW.App.refreshCurrentView();
          openDetail(job.id);
        };

        document.querySelectorAll('[data-rm-mat]').forEach((btn) => {
          btn.onclick = () => {
            const muId = btn.getAttribute('data-rm-mat');
            const target = (job.materialsUsed || []).find((x) => x.id === muId);
            if (!target) return;
            const prod = SVW.Storage.getById('inventory', target.productId);
            if (prod) {
              const prevQty = Number(prod.quantity) || 0;
              const newQty = SVW.Calc.round(prevQty + Number(target.quantity));
              SVW.Storage.update('inventory', prod.id, { quantity: newQty });
              SVW.Storage.create('inventoryLogs', {
                productId: prod.id,
                date: UI.todayISO(),
                type: 'Adjustment',
                quantityDelta: Number(target.quantity),
                previousQty: prevQty,
                newQty: newQty,
                unitCost: Number(prod.purchasePrice) || 0,
                totalValue: SVW.Calc.round(Number(target.quantity) * (Number(prod.purchasePrice) || 0)),
                supplierId: '',
                jobId: job.id,
                authorizedBy: SVW.Storage.getSettings().activeUser.name,
                reason: 'Removed from Borewell Job ' + job.id + ' (Stock Restored)'
              });
            }
            const remaining = (job.materialsUsed || []).filter((x) => x.id !== muId);
            SVW.Storage.update('jobs', job.id, { materialsUsed: remaining });
            UI.toast('Material removed and stock restored.', 'success');
            SVW.App.refreshCurrentView();
            openDetail(job.id);
          };
        });

        document.getElementById('jd-add-exp-btn').onclick = () => {
          if (SVW.Expenses) {
            SVW.Expenses.openForm(null, { jobId: job.id, equipmentId: job.equipmentId }, () => openDetail(job.id));
          }
        };

        document.getElementById('jd-add-pay-btn').onclick = () => {
          if (SVW.Income) {
            SVW.Income.openForm(
              null,
              { customerId: job.customerId, jobId: job.id, category: 'Borewell Drilling Charges', amount: m.balanceRemaining },
              () => openDetail(job.id)
            );
          }
        };
      }
    });
  }

  function deleteJob(jobId) {
    SVW.UI.confirmDialog(
      'Delete Borewell Job',
      'Delete job ' + jobId + '? Note: Any already-logged income/expenses will remain in accounts unless deleted separately.',
      () => {
        SVW.Storage.remove('jobs', jobId);
        SVW.UI.toast('Borewell job deleted.', 'success');
        SVW.App.refreshCurrentView();
      }
    );
  }

  SVW.Jobs = {
    render,
    openForm,
    openDetail
  };
})(window);
