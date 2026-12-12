/* ==========================================================================
   js/site-management.js
   Site Management: Track multiple customer drilling sites, inspections & GPS
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const SITE_STATUSES = ['Pending Visit', 'Surveyed', 'Approved', 'Drilling Active', 'Completed', 'On Hold'];
  let state = { query: '', status: '' };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    let list = SVW.Storage.getAll('sites');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter((s) => {
        const cust = SVW.Storage.getById('customers', s.customerId);
        return (
          s.id.toLowerCase().includes(q) ||
          (s.village && s.village.toLowerCase().includes(q)) ||
          (s.address && s.address.toLowerCase().includes(q)) ||
          (s.borewellLocation && s.borewellLocation.toLowerCase().includes(q)) ||
          (cust && cust.name.toLowerCase().includes(q))
        );
      });
    }
    if (state.status) {
      list = list.filter((s) => s.status === state.status);
    }

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Site Management</h1>' +
      '<p class="module-subtitle">Manage customer drilling sites, survey visits, and borewell point locations</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-primary" id="site-add-btn">' + UI.icon('plus') + 'Add Drilling Site</button>' +
      '</div>' +
      '</div>' +
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="site-search" placeholder="Search site, customer, village..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="site-status-filter" style="width:170px;">' +
      '<option value="">All Statuses</option>' +
      SITE_STATUSES.map((st) => '<option value="' + st + '"' + (state.status === st ? ' selected' : '') + '>' + st + '</option>').join('') +
      '</select>' +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">' + list.length + ' site(s)</span>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Site ID</th><th>Customer</th><th>Borewell Point / Address</th><th>Village &amp; District</th><th>GPS Coordinates</th><th>Visit Date</th><th>Status</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((s) => {
              const cust = SVW.Storage.getById('customers', s.customerId);
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(s.id) + '</td>' +
                '<td><strong>' + UI.esc(cust ? cust.name : 'Unknown') + '</strong></td>' +
                '<td><div>' + UI.esc(s.borewellLocation || '—') + '</div><div style="font-size:12px;color:var(--text-secondary);">' + UI.esc(s.address || '') + '</div></td>' +
                '<td>' + UI.esc([s.village, s.district].filter(Boolean).join(', ') || '—') + '</td>' +
                '<td class="mono">' + (s.gpsLocation ? UI.esc(s.gpsLocation) : '<span style="color:var(--text-muted);">Not supplied</span>') + '</td>' +
                '<td>' + UI.formatDate(s.visitDate) + '</td>' +
                '<td>' + UI.statusBadge(s.status) + '</td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-primary" data-job-site="' + UI.esc(s.id) + '" title="Create Borewell Job">Job</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-site="' + UI.esc(s.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-site="' + UI.esc(s.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('mapPin', 'No drilling sites recorded', 'Add site inspection records for customers with multiple borewell points.', '<button class="btn btn-primary" id="site-empty-add">Add Drilling Site</button>')) +
      '</div>';

    document.getElementById('site-add-btn').onclick = () => openForm();
    const emptyBtn = document.getElementById('site-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('site-search');
    searchEl.oninput = () => {
      state.query = searchEl.value;
      render();
      const ref = document.getElementById('site-search');
      ref.focus();
      ref.setSelectionRange(ref.value.length, ref.value.length);
    };
    document.getElementById('site-status-filter').onchange = (e) => {
      state.status = e.target.value;
      render();
    };

    root.querySelectorAll('[data-edit-site]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-site'));
    });
    root.querySelectorAll('[data-del-site]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Site', 'Delete this site record?', () => {
          SVW.Storage.remove('sites', b.getAttribute('data-del-site'));
          SVW.UI.toast('Site deleted.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
    root.querySelectorAll('[data-job-site]').forEach((b) => {
      b.onclick = () => {
        const s = SVW.Storage.getById('sites', b.getAttribute('data-job-site'));
        if (s && SVW.Jobs) {
          SVW.Jobs.openForm(null, {
            customerId: s.customerId,
            siteId: s.id,
            siteLocation: s.borewellLocation || s.address,
            village: s.village,
            district: s.district
          });
        }
      };
    });
  }

  function openForm(siteId, presetCustomerId) {
    const UI = SVW.UI;
    const existing = siteId ? SVW.Storage.getById('sites', siteId) : null;
    const selectedCustomer = existing ? existing.customerId : presetCustomerId || '';

    UI.openModal({
      title: existing ? 'Edit Site (' + existing.id + ')' : 'Add Drilling Site',
      body:
        '<form id="site-form" class="form-grid">' +
        '<div class="form-group"><label class="form-label">Customer <span class="req">*</span></label><select class="form-control" name="customerId" required>' + UI.customerOptions(selectedCustomer) + '</select></div>' +
        '<div class="form-group"><label class="form-label">Site Status</label><select class="form-control" name="status">' +
        SITE_STATUSES.map((st) => '<option value="' + st + '"' + ((existing ? existing.status : 'Pending Visit') === st ? ' selected' : '') + '>' + st + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group span-2"><label class="form-label">Site Address <span class="req">*</span></label><input type="text" class="form-control" name="address" required value="' + UI.esc(existing ? existing.address : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Village / Town</label><input type="text" class="form-control" name="village" value="' + UI.esc(existing ? existing.village : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">District</label><input type="text" class="form-control" name="district" value="' + UI.esc(existing ? existing.district : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Borewell Point / Location</label><input type="text" class="form-control" name="borewellLocation" placeholder="e.g. North-East Corner near Pump Shed" value="' + UI.esc(existing ? existing.borewellLocation : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">GPS Location (Optional)</label><input type="text" class="form-control" name="gpsLocation" placeholder="Lat, Lng (only if supplied)" value="' + UI.esc(existing ? existing.gpsLocation : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Site Visit Date</label><input type="date" class="form-control" name="visitDate" value="' + UI.esc(existing ? existing.visitDate : UI.todayISO()) + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Site Inspection Notes</label><textarea class="form-control" name="inspectionNotes">' + UI.esc(existing ? existing.inspectionNotes : '') + '</textarea></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="site-cancel-btn">Cancel</button>' +
        '<button type="submit" form="site-form" class="btn btn-primary">' + (existing ? 'Update Site' : 'Save Site') + '</button>',
      onOpen: () => {
        document.getElementById('site-cancel-btn').onclick = UI.closeModal;
        document.getElementById('site-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            customerId: fd.get('customerId'),
            status: fd.get('status'),
            address: String(fd.get('address') || '').trim(),
            village: String(fd.get('village') || '').trim(),
            district: String(fd.get('district') || '').trim(),
            borewellLocation: String(fd.get('borewellLocation') || '').trim(),
            gpsLocation: String(fd.get('gpsLocation') || '').trim(),
            visitDate: fd.get('visitDate') || UI.todayISO(),
            inspectionNotes: String(fd.get('inspectionNotes') || '').trim()
          };
          if (!payload.customerId || !payload.address) {
            UI.toast('Customer and Site Address are required.', 'warning');
            return;
          }
          if (existing) {
            SVW.Storage.update('sites', existing.id, payload);
            UI.toast('Site updated.', 'success');
          } else {
            SVW.Storage.create('sites', payload);
            UI.toast('Drilling site created.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  SVW.Sites = {
    render,
    openForm
  };
})(window);
