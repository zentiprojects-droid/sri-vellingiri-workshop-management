/* ==========================================================================
   js/equipment.js
   Tools & Machinery Management: Register, Status, Service Reminders,
   Maintenance / Repair Logs (linked to Expenses), and Job Usage History
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const MACHINE_TYPES = [
    'Hydraulic Drilling Rig',
    'Compressor Unit',
    'DTH Hammer & Bits',
    'Support Truck',
    'Welding & Workshop Tool',
    'Pump Testing Unit',
    'Other'
  ];
  const STATUSES = ['Available', 'In Use', 'Under Maintenance', 'Out of Service'];
  const CONDITIONS = ['Excellent', 'Good', 'Fair', 'Needs Repair'];

  let state = { query: '', status: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    const today = UI.todayISO();
    let list = SVW.Storage.getAll('equipment');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter(
        (e) =>
          e.id.toLowerCase().includes(q) ||
          e.name.toLowerCase().includes(q) ||
          (e.model && e.model.toLowerCase().includes(q)) ||
          (e.serialNumber && e.serialNumber.toLowerCase().includes(q))
      );
    }
    if (state.status) {
      list = list.filter((e) => e.status === state.status);
    }

    const allEq = SVW.Storage.getAll('equipment');
    const dueService = allEq.filter(
      (e) => e.nextServiceDate && e.nextServiceDate <= today && e.status !== 'Out of Service'
    );

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Tools &amp; Machinery</h1>' +
      '<p class="module-subtitle">Drilling rigs, compressors, DTH hammers, service schedules &amp; repair tracking</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="eq-add-btn">' + UI.icon('plus') + 'Add Equipment</button>' +
      '</div>' +
      '</div>' +
      (dueService.length
        ? '<div class="alert alert-warning"><div><strong>Service Reminder:</strong> ' +
          dueService.map((d) => UI.esc(d.name) + ' (due ' + UI.formatDate(d.nextServiceDate) + ')').join(', ') +
          '</div></div>'
        : '') +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Equipment</div><div class="summary-pill-value">' + allEq.length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Available</div><div class="summary-pill-value" style="color:var(--success);">' + allEq.filter((e) => e.status === 'Available').length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">In Use on Site</div><div class="summary-pill-value" style="color:var(--accent-primary);">' + allEq.filter((e) => e.status === 'In Use').length + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Service Due / Maintenance</div><div class="summary-pill-value" style="color:var(--warning);">' + dueService.length + '</div></div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="eq-search" placeholder="Search name, model, serial..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="eq-status-filter" style="width:180px;">' +
      '<option value="">All Statuses</option>' +
      STATUSES.map((s) => '<option value="' + s + '"' + (state.status === s ? ' selected' : '') + '>' + s + '</option>').join('') +
      '</select>' +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">' + list.length + ' unit(s)</span>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>ID</th><th>Equipment &amp; Model</th><th>Type</th><th>Condition</th><th>Last / Next Service</th><th>Status</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((eq) => {
              const isOverdue = eq.nextServiceDate && eq.nextServiceDate <= today;
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(eq.id) + '</td>' +
                '<td><strong>' + UI.esc(eq.name) + '</strong><div style="font-size:12px;color:var(--text-secondary);">' + UI.esc([eq.model, eq.serialNumber].filter(Boolean).join(' • ') || '—') + '</div></td>' +
                '<td>' + UI.esc(eq.machineType) + '</td>' +
                '<td>' + UI.esc(eq.condition) + '</td>' +
                '<td><div>Last: ' + UI.formatDate(eq.maintenanceDate) + '</div><div style="font-size:12px;color:' + (isOverdue ? 'var(--danger);font-weight:600;' : 'var(--text-secondary);') + '">Next: ' + UI.formatDate(eq.nextServiceDate) + '</div></td>' +
                '<td>' + UI.statusBadge(eq.status) + '</td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-primary" data-view-eq="' + UI.esc(eq.id) + '">Logs</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-eq="' + UI.esc(eq.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-eq="' + UI.esc(eq.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('wrench', 'No equipment registered', 'Add your drilling rigs, compressors, and workshop tools.', '<button class="btn btn-primary" id="eq-empty-add">Add Equipment</button>')) +
      '</div>';

    document.getElementById('eq-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('eq-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('eq-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('eq-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };
    document.getElementById('eq-status-filter').onchange = (e) => {
      state.status = e.target.value;
      render();
    };

    root.querySelectorAll('[data-view-eq]').forEach((b) => {
      b.onclick = () => openDetail(b.getAttribute('data-view-eq'));
    });
    root.querySelectorAll('[data-edit-eq]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-eq'));
    });
    root.querySelectorAll('[data-del-eq]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Equipment', 'Remove this equipment from register?', () => {
          SVW.Storage.remove('equipment', b.getAttribute('data-del-eq'));
          SVW.UI.toast('Equipment deleted.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
  }

  function openForm(eqId) {
    const UI = SVW.UI;
    const existing = eqId ? SVW.Storage.getById('equipment', eqId) : null;

    UI.openModal({
      title: existing ? 'Edit Equipment (' + existing.id + ')' : 'Add Machinery / Tool',
      size: 'lg',
      body:
        '<form id="eq-form" class="form-grid-3">' +
        '<div class="form-group span-2"><label class="form-label">Equipment Name <span class="req">*</span></label><input type="text" class="form-control" name="name" required value="' + UI.esc(existing ? existing.name : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Machine Type</label><select class="form-control" name="machineType">' +
        MACHINE_TYPES.map((t) => '<option value="' + t + '"' + ((existing ? existing.machineType : 'Hydraulic Drilling Rig') === t ? ' selected' : '') + '>' + t + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Model</label><input type="text" class="form-control" name="model" value="' + UI.esc(existing ? existing.model : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Serial Number</label><input type="text" class="form-control" name="serialNumber" value="' + UI.esc(existing ? existing.serialNumber : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Equipment Status</label><select class="form-control" name="status">' +
        STATUSES.map((s) => '<option value="' + s + '"' + ((existing ? existing.status : 'Available') === s ? ' selected' : '') + '>' + s + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Purchase Date</label><input type="date" class="form-control" name="purchaseDate" value="' + UI.esc(existing ? existing.purchaseDate : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Purchase Cost (₹)</label><input type="number" min="0" step="0.01" class="form-control" name="purchaseCost" value="' + UI.esc(existing ? existing.purchaseCost : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Current Condition</label><select class="form-control" name="condition">' +
        CONDITIONS.map((c) => '<option value="' + c + '"' + ((existing ? existing.condition : 'Good') === c ? ' selected' : '') + '>' + c + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Last Maintenance Date</label><input type="date" class="form-control" name="maintenanceDate" value="' + UI.esc(existing ? existing.maintenanceDate : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Next Service Date</label><input type="date" class="form-control" name="nextServiceDate" value="' + UI.esc(existing ? existing.nextServiceDate : '') + '" /></div>' +
        '<div class="form-group span-3"><label class="form-label">Notes</label><textarea class="form-control" name="notes">' + UI.esc(existing ? existing.notes : '') + '</textarea></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="eq-cancel">Cancel</button>' +
        '<button type="submit" form="eq-form" class="btn btn-primary">' + (existing ? 'Update Equipment' : 'Save Equipment') + '</button>',
      onOpen: () => {
        document.getElementById('eq-cancel').onclick = UI.closeModal;
        document.getElementById('eq-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            name: String(fd.get('name') || '').trim(),
            machineType: fd.get('machineType'),
            model: String(fd.get('model') || '').trim(),
            serialNumber: String(fd.get('serialNumber') || '').trim(),
            status: fd.get('status'),
            purchaseDate: fd.get('purchaseDate') || '',
            purchaseCost: Number(fd.get('purchaseCost')) || 0,
            condition: fd.get('condition'),
            maintenanceDate: fd.get('maintenanceDate') || '',
            nextServiceDate: fd.get('nextServiceDate') || '',
            notes: String(fd.get('notes') || '').trim()
          };
          if (!payload.name) {
            UI.toast('Equipment Name is required.', 'warning');
            return;
          }
          if (existing) {
            SVW.Storage.update('equipment', existing.id, payload);
            UI.toast('Equipment updated.', 'success');
          } else {
            SVW.Storage.create('equipment', payload);
            UI.toast('Equipment registered.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  function openDetail(eqId) {
    const UI = SVW.UI;
    const eq = SVW.Storage.getById('equipment', eqId);
    if (!eq) return;

    const logs = SVW.Storage.getAll('equipmentLogs').filter((l) => l.equipmentId === eq.id);
    const jobs = SVW.Storage.getAll('jobs').filter((j) => j.equipmentId === eq.id);
    const repairExpenses = SVW.Storage.getAll('expenses').filter((e) => e.equipmentId === eq.id);
    const totalRepairCost = repairExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);

    UI.openModal({
      title: eq.name + ' (' + eq.id + ') — Maintenance & Usage',
      size: 'lg',
      body:
        '<div class="detail-grid" style="margin-bottom:16px;">' +
        '<div class="detail-item"><div class="detail-label">Model / Serial</div><div class="detail-value">' + UI.esc([eq.model, eq.serialNumber].filter(Boolean).join(' / ') || '—') + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Status</div><div class="detail-value">' + UI.statusBadge(eq.status) + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Jobs Assigned</div><div class="detail-value">' + jobs.length + '</div></div>' +
        '<div class="detail-item"><div class="detail-label">Total Logged Expenses</div><div class="detail-value" style="color:var(--danger);">' + UI.formatCurrency(totalRepairCost) + '</div></div>' +
        '</div>' +
        '<div class="form-section-title">Log Maintenance / Repair Entry</div>' +
        '<form id="eq-log-form" class="form-grid-3" style="margin-bottom:16px;">' +
        '<div class="form-group"><label class="form-label">Date</label><input type="date" class="form-control" name="date" value="' + UI.todayISO() + '" required /></div>' +
        '<div class="form-group"><label class="form-label">Type</label><select class="form-control" name="type"><option>Routine Service</option><option>Repair</option><option>Inspection</option><option>Part Replacement</option></select></div>' +
        '<div class="form-group"><label class="form-label">Cost (₹)</label><input type="number" min="0" step="0.01" class="form-control" name="cost" value="0" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Work Description</label><input type="text" class="form-control" name="description" required placeholder="Oil change, bit sharpening, hose fix..." /></div>' +
        '<div class="form-group"><label class="form-label">Next Service Date</label><input type="date" class="form-control" name="nextServiceDate" value="' + UI.esc(eq.nextServiceDate || '') + '" /></div>' +
        '<div class="form-group span-2"><label style="display:flex;align-items:center;gap:6px;font-size:12.5px;"><input type="checkbox" name="logExpense" checked /> Also record cost in Expenses (Machine Maintenance)</label></div>' +
        '<div class="form-group" style="justify-content:flex-end;"><button type="submit" class="btn btn-sm btn-primary">Add Log</button></div>' +
        '</form>' +
        '<div class="form-section-title">Maintenance History (' + logs.length + ')</div>' +
        (logs.length
          ? '<div class="table-responsive" style="margin-bottom:14px;"><table class="data-table"><thead><tr><th>Date</th><th>Type</th><th>Description</th><th class="text-right">Cost</th></tr></thead><tbody>' +
            logs.map((l) => '<tr><td>' + UI.formatDate(l.date) + '</td><td>' + UI.esc(l.type) + '</td><td>' + UI.esc(l.description) + '</td><td class="text-right">' + UI.formatCurrency(l.cost) + '</td></tr>').join('') +
            '</tbody></table></div>'
          : '<p class="form-hint" style="margin-bottom:14px;">No maintenance records yet.</p>') +
        '<div class="form-section-title">Equipment Usage History (Borewell Jobs: ' + jobs.length + ')</div>' +
        (jobs.length
          ? '<div class="table-responsive"><table class="data-table"><thead><tr><th>Job ID</th><th>Date</th><th>Site</th><th>Depth</th><th>Status</th></tr></thead><tbody>' +
            jobs.map((j) => '<tr><td class="mono">' + UI.esc(j.id) + '</td><td>' + UI.formatDate(j.jobDate) + '</td><td>' + UI.esc(j.village || j.siteLocation) + '</td><td>' + j.finalDepth + ' ft</td><td>' + UI.statusBadge(j.status) + '</td></tr>').join('') +
            '</tbody></table></div>'
          : '<p class="form-hint">Not assigned to any borewell jobs yet.</p>'),
      footer: '<button type="button" class="btn btn-primary" id="eqd-close">Close</button>',
      onOpen: () => {
        document.getElementById('eqd-close').onclick = UI.closeModal;
        document.getElementById('eq-log-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const cost = Math.max(0, Number(fd.get('cost')) || 0);
          const date = fd.get('date') || UI.todayISO();
          const desc = String(fd.get('description') || '').trim();
          const nextDate = fd.get('nextServiceDate') || '';
          const shouldLogExp = fd.get('logExpense') === 'on';

          let expenseId = '';
          if (shouldLogExp && cost > 0) {
            const exp = SVW.Storage.create('expenses', {
              category: 'Machine Maintenance',
              jobId: '',
              supplierId: '',
              equipmentId: eq.id,
              amount: cost,
              date,
              method: 'Cash',
              receiptRef: '',
              description: eq.name + ': ' + desc
            });
            expenseId = exp.id;
          }

          SVW.Storage.create('equipmentLogs', {
            equipmentId: eq.id,
            date,
            type: fd.get('type'),
            description: desc,
            cost,
            expenseId,
            nextServiceDate: nextDate,
            performedBy: SVW.Storage.getSettings().activeUser.name
          });

          SVW.Storage.update('equipment', eq.id, {
            maintenanceDate: date,
            nextServiceDate: nextDate || eq.nextServiceDate
          });

          UI.toast('Maintenance log saved.', 'success');
          SVW.App.refreshCurrentView();
          openDetail(eq.id);
        };
      }
    });
  }

  SVW.Equipment = {
    render,
    openForm,
    openDetail
  };
})(window);
