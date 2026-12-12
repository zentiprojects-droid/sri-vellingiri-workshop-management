/* ==========================================================================
   js/settings.js
   Business Settings, Tax & Prefix Config, Data Backup/Restore (JSON),
   Demo Data Controls, and Future Supabase Integration Architecture Info
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    const s = SVW.Storage.getSettings();
    const hasDemo = SVW.Storage.hasDemoData();

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">System Settings &amp; Data Management</h1>' +
      '<p class="module-subtitle">Configure business identity, billing defaults, backups, and demo data controls</p>' +
      '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:1.4fr 1fr;gap:18px;align-items:start;">' +
      '<div class="card">' +
      '<div class="card-header"><span class="card-title">Business &amp; Billing Configuration</span></div>' +
      '<div class="card-body">' +
      '<form id="settings-form" class="form-grid">' +
      '<div class="form-group"><label class="form-label">Business Name</label><input type="text" class="form-control" name="businessName" value="' + UI.esc(s.businessName) + '" required /></div>' +
      '<div class="form-group"><label class="form-label">Tagline</label><input type="text" class="form-control" name="tagline" value="' + UI.esc(s.tagline) + '" /></div>' +
      '<div class="form-group span-2"><label class="form-label">Business Address</label><input type="text" class="form-control" name="address" placeholder="Enter workshop address, street, city, PIN" value="' + UI.esc(s.address) + '" /></div>' +
      '<div class="form-group"><label class="form-label">Phone Number</label><input type="tel" class="form-control" name="phone" placeholder="Enter primary phone number" value="' + UI.esc(s.phone) + '" /></div>' +
      '<div class="form-group"><label class="form-label">Email Address</label><input type="email" class="form-control" name="email" placeholder="Enter business email address" value="' + UI.esc(s.email) + '" /></div>' +
      '<div class="form-group"><label class="form-label">GSTIN / Tax ID (Optional)</label><input type="text" class="form-control" name="gstin" placeholder="Optional GST / Registration ID" value="' + UI.esc(s.gstin) + '" /></div>' +
      '<div class="form-group"><label class="form-label">Business Logo Upload</label><input type="file" class="form-control" id="set-logo-file" accept="image/*" style="padding-top:6px;" />' +
      (s.logoDataUrl ? '<div style="margin-top:6px;display:flex;align-items:center;gap:8px;"><img src="' + s.logoDataUrl + '" alt="Logo" style="height:36px;border-radius:4px;border:1px solid var(--border-color);" /><button type="button" class="btn btn-xs btn-secondary" id="set-clear-logo">Remove Logo</button></div>' : '') +
      '</div>' +
      '<div class="form-group"><label class="form-label">Currency Symbol</label><input type="text" class="form-control" name="currencySymbol" value="' + UI.esc(s.currencySymbol || '₹') + '" /></div>' +
      '<div class="form-group"><label class="form-label">Default Drilling Rate / Foot (₹)</label><input type="number" min="0" step="0.5" class="form-control" name="defaultDrillingRate" value="' + UI.esc(s.defaultDrillingRate) + '" /></div>' +
      '<div class="form-group"><label class="form-label">Invoice Prefix</label><input type="text" class="form-control" name="invoicePrefix" value="' + UI.esc(s.invoicePrefix || 'INV-') + '" /></div>' +
      '<div class="form-group"><label class="form-label">Quotation Prefix</label><input type="text" class="form-control" name="quotationPrefix" value="' + UI.esc(s.quotationPrefix || 'QTN-') + '" /></div>' +
      '<div class="form-group"><label class="form-label">Low Stock Threshold</label><input type="number" min="0" class="form-control" name="lowStockThreshold" value="' + UI.esc(s.lowStockThreshold) + '" /></div>' +
      '<div class="form-group"><label class="form-label">Enable Default Tax on Quotes/Invoices</label><label style="display:flex;align-items:center;gap:6px;height:36px;font-size:13px;"><input type="checkbox" name="enableTax"' + (s.enableTax ? ' checked' : '') + ' /> Enable Optional Tax</label></div>' +
      '<div class="form-group"><label class="form-label">Default Tax Rate (%)</label><input type="number" min="0" step="0.1" class="form-control" name="defaultTaxRate" value="' + UI.esc(s.defaultTaxRate) + '" /></div>' +
      '<div class="form-group"><label class="form-label">Tax Label</label><input type="text" class="form-control" name="taxLabel" value="' + UI.esc(s.taxLabel || 'GST') + '" /></div>' +
      '<div class="form-group"><label class="form-label">Operator / Profile Name</label><input type="text" class="form-control" name="userName" value="' + UI.esc((s.activeUser && s.activeUser.name) || 'Workshop Admin') + '" /></div>' +
      '<div class="form-group"><label class="form-label">Profile Role Label</label><input type="text" class="form-control" name="userRole" value="' + UI.esc((s.activeUser && s.activeUser.role) || 'Owner / Admin') + '" /></div>' +
      '<div class="form-group span-2"><label class="form-label">Default Quotation / Invoice Terms</label><textarea class="form-control" name="termsAndConditions" rows="4">' + UI.esc(s.termsAndConditions) + '</textarea></div>' +
      '<div class="form-group span-2" style="align-items:flex-end;"><button type="submit" class="btn btn-primary">Save Settings</button></div>' +
      '</form>' +
      '</div></div>' +

      '<div style="display:flex;flex-direction:column;gap:16px;">' +
      '<div class="card">' +
      '<div class="card-header"><span class="card-title">Backup, Restore &amp; Data Controls</span></div>' +
      '<div class="card-body" style="display:flex;flex-direction:column;gap:10px;">' +
      '<p style="font-size:12.5px;color:var(--text-secondary);">All data is stored locally in your browser\'s LocalStorage. Export regular JSON backups for safety or transfer between devices.</p>' +
      '<button class="btn btn-primary" id="set-export-json">' + UI.icon('download') + 'Export Complete Backup (JSON)</button>' +
      '<label class="btn btn-secondary" style="cursor:pointer;"><span>Import &amp; Restore Backup (JSON)</span><input type="file" id="set-import-json" accept=".json,application/json" style="display:none;" /></label>' +
      '<hr style="border:none;border-top:1px solid var(--border-color);margin:4px 0;" />' +
      (hasDemo
        ? '<button class="btn btn-secondary" id="set-clear-demo">Clear Sample Demo Records Only</button>'
        : '<button class="btn btn-secondary" id="set-load-demo">Load Sample Demo Records</button>') +
      '<button class="btn btn-danger" id="set-reset-all">' + UI.icon('trash') + 'Reset Entire Database</button>' +
      '</div></div>' +

      '<div class="card">' +
      '<div class="card-header"><span class="card-title">Security &amp; Future Cloud Sync</span></div>' +
      '<div class="card-body" style="font-size:12.5px;color:var(--text-secondary);display:flex;flex-direction:column;gap:8px;">' +
      '<div><strong>Current Mode:</strong> Frontend LocalStorage Persistence (Single-device workspace).</div>' +
      '<div><strong>Note:</strong> LocalStorage does not enforce multi-user authentication or server-side permissions.</div>' +
      '<div><strong>Supabase Roadmap:</strong> Modular storage adapter in <code>js/storage.js</code> is ready for Supabase Authentication, PostgreSQL tables, Role-Based Access Control (Owner / Admin / Staff), and Row Level Security policies.</div>' +
      '</div></div>' +
      '</div>' +
      '</div>';

    // Logo upload
    document.getElementById('set-logo-file').onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (file.size > 512000) {
        UI.toast('Please choose a logo image under 500 KB.', 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        SVW.Storage.updateSettings({ logoDataUrl: reader.result });
        UI.toast('Business logo updated.', 'success');
        SVW.App.refreshCurrentView();
      };
      reader.readAsDataURL(file);
    };

    const clrLogo = document.getElementById('set-clear-logo');
    if (clrLogo) {
      clrLogo.onclick = () => {
        SVW.Storage.updateSettings({ logoDataUrl: '' });
        UI.toast('Logo removed.', 'success');
        SVW.App.refreshCurrentView();
      };
    }

    document.getElementById('settings-form').onsubmit = (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      SVW.Storage.updateSettings({
        businessName: String(fd.get('businessName') || '').trim() || 'Sri Vellingiri Workshop',
        tagline: String(fd.get('tagline') || '').trim(),
        address: String(fd.get('address') || '').trim(),
        phone: String(fd.get('phone') || '').trim(),
        email: String(fd.get('email') || '').trim(),
        gstin: String(fd.get('gstin') || '').trim(),
        currencySymbol: String(fd.get('currencySymbol') || '₹').trim(),
        defaultDrillingRate: Number(fd.get('defaultDrillingRate')) || 100,
        invoicePrefix: String(fd.get('invoicePrefix') || 'INV-').trim(),
        quotationPrefix: String(fd.get('quotationPrefix') || 'QTN-').trim(),
        lowStockThreshold: Number(fd.get('lowStockThreshold')) || 10,
        enableTax: fd.get('enableTax') === 'on',
        defaultTaxRate: Number(fd.get('defaultTaxRate')) || 0,
        taxLabel: String(fd.get('taxLabel') || 'GST').trim(),
        termsAndConditions: String(fd.get('termsAndConditions') || '').trim(),
        activeUser: {
          name: String(fd.get('userName') || 'Workshop Admin').trim(),
          role: String(fd.get('userRole') || 'Owner / Admin').trim()
        }
      });
      UI.toast('Settings saved successfully.', 'success');
      SVW.App.refreshCurrentView();
    };

    document.getElementById('set-export-json').onclick = () => {
      const json = SVW.Storage.exportJSON();
      UI.downloadFile('svw-backup-' + UI.todayISO() + '.json', json, 'application/json');
      UI.toast('Backup exported.', 'success');
    };

    document.getElementById('set-import-json').onchange = (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        const res = SVW.Storage.importJSON(reader.result);
        if (!res.ok) {
          UI.toast('Import failed: ' + res.error, 'danger');
          return;
        }
        UI.toast('Backup validated and restored successfully!', 'success');
        SVW.App.refreshCurrentView();
      };
      reader.readAsText(file);
    };

    const clearDemoBtn = document.getElementById('set-clear-demo');
    if (clearDemoBtn) clearDemoBtn.onclick = () => SVW.App.promptClearDemo();

    const loadDemoBtn = document.getElementById('set-load-demo');
    if (loadDemoBtn) {
      loadDemoBtn.onclick = () => {
        SVW.Storage.loadDemoData();
        UI.toast('Sample demo records loaded.', 'success');
        SVW.App.refreshCurrentView();
      };
    }

    document.getElementById('set-reset-all').onclick = () => {
      UI.confirmDialog(
        'Reset Entire Database',
        'WARNING: This permanently deletes ALL customers, borewell jobs, inventory, invoices, and financial records. Export a backup first! Are you sure?',
        () => {
          SVW.Storage.resetAllData();
          UI.toast('All records wiped. Fresh database initialized.', 'warning');
          SVW.App.refreshCurrentView();
        },
        'Yes, Wipe Everything',
        true
      );
    };
  }

  SVW.Settings = {
    render
  };
})(window);
