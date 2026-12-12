/* ==========================================================================
   js/app.js
   Application Router, Global Search, Notifications, Quick Actions & Shell Sync
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  let currentRoute = 'dashboard';

  function getModulesMap() {
    return {
      dashboard: SVW.Dashboard,
      customers: SVW.Customers,
      jobs: SVW.Jobs,
      sites: SVW.Sites,
      inventory: SVW.Inventory,
      equipment: SVW.Equipment,
      suppliers: SVW.Suppliers,
      income: SVW.Income,
      expenses: SVW.Expenses,
      quotations: SVW.Quotations,
      invoices: SVW.Invoices,
      reports: SVW.Reports,
      settings: SVW.Settings
    };
  }

  function navigate(route) {
    const modules = getModulesMap();
    if (!modules[route]) {
      route = 'dashboard';
    }
    currentRoute = route;

    document.querySelectorAll('.nav-item').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-route') === route);
    });

    closeMobileSidebar();
    closeAllDropdowns();

    const mod = modules[route];
    if (mod && typeof mod.render === 'function') {
      mod.render();
    } else {
      document.getElementById('main-content').innerHTML =
        '<div class="card"><div class="card-body">Module "' +
        SVW.UI.esc(route) +
        '" is loading...</div></div>';
    }
    SVW.UI.hydrateIcons(document.getElementById('main-content'));
    refreshShellIndicators();
  }

  function refreshCurrentView() {
    navigate(currentRoute);
  }

  function refreshShellIndicators() {
    const settings = SVW.Storage.getSettings();
    const bName = settings.businessName || 'Sri Vellingiri Workshop';

    document.getElementById('sidebar-business-name').textContent = bName;
    document.getElementById('header-business-name').textContent = bName;
    document.getElementById('footer-business-name').textContent = bName;

    const logoContainer = document.getElementById('sidebar-brand-logo');
    if (settings.logoDataUrl) {
      logoContainer.innerHTML = '<img src="' + settings.logoDataUrl + '" alt="Logo" />';
    } else {
      logoContainer.innerHTML = '<img src="assets/icons/favicon.svg" alt="Workshop Logo" />';
    }

    const activeUser = settings.activeUser || { name: 'Workshop Admin', role: 'Owner / Admin' };
    document.getElementById('profile-name').textContent = activeUser.name || 'Workshop Admin';
    document.getElementById('profile-role').textContent = activeUser.role || 'Owner / Admin';
    const initials = (activeUser.name || 'SV')
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || '')
      .join('')
      .toUpperCase();
    document.getElementById('profile-avatar').textContent = initials || 'SV';

    const hasDemo = SVW.Storage.hasDemoData();
    document.getElementById('demo-mode-pill').style.display = hasDemo ? 'inline-flex' : 'none';
    const clearDemoMenuBtn = document.getElementById('menu-clear-demo-btn');
    if (clearDemoMenuBtn) {
      clearDemoMenuBtn.style.display = hasDemo ? 'flex' : 'none';
    }

    // Active jobs badge
    const activeJobs = SVW.Storage.getAll('jobs').filter((j) =>
      ['Enquiry', 'Quotation Sent', 'Scheduled', 'In Progress'].includes(j.status)
    ).length;
    const jobBadge = document.getElementById('nav-badge-jobs');
    if (jobBadge) jobBadge.textContent = activeJobs;

    // Low stock badge
    const lowStock = SVW.Calc.calcInventoryValue().lowStockCount;
    const stockBadge = document.getElementById('nav-badge-lowstock');
    if (stockBadge) {
      stockBadge.style.display = lowStock > 0 ? 'inline-block' : 'none';
      stockBadge.textContent = lowStock;
    }

    updateNotifications();
  }

  function updateNotifications() {
    const alerts = [];
    const today = SVW.UI.todayISO();

    // 1. Low stock items
    SVW.Storage.getAll('inventory').forEach((item) => {
      if ((Number(item.quantity) || 0) <= (Number(item.minStockLevel) || 0)) {
        alerts.push({
          color: 'var(--danger)',
          title: 'Low Stock: ' + item.name,
          sub: item.quantity + ' ' + item.unit + ' remaining (Min: ' + item.minStockLevel + ')',
          route: 'inventory'
        });
      }
    });

    // 2. Unpaid / Partially paid invoices
    SVW.Storage.getAll('invoices').forEach((inv) => {
      const m = SVW.Calc.calcInvoiceMetrics(inv);
      if (m.remainingBalance > 0.01) {
        const cust = SVW.Storage.getById('customers', inv.customerId);
        alerts.push({
          color: 'var(--warning)',
          title: 'Pending Payment: ' + inv.invoiceNumber,
          sub: (cust ? cust.name : 'Customer') + ' • Balance ' + SVW.UI.formatCurrency(m.remainingBalance),
          route: 'invoices'
        });
      }
    });

    // 3. Equipment due for service
    SVW.Storage.getAll('equipment').forEach((eq) => {
      if (eq.nextServiceDate && eq.nextServiceDate <= today && eq.status !== 'Out of Service') {
        alerts.push({
          color: 'var(--info)',
          title: 'Service Due: ' + eq.name,
          sub: 'Next service date was ' + SVW.UI.formatDate(eq.nextServiceDate),
          route: 'equipment'
        });
      }
    });

    const countEl = document.getElementById('notif-count');
    const listEl = document.getElementById('notification-list');
    if (countEl) {
      countEl.style.display = alerts.length > 0 ? 'flex' : 'none';
      countEl.textContent = alerts.length;
    }
    if (listEl) {
      listEl.innerHTML = alerts.length
        ? alerts
            .map(
              (a, idx) =>
                '<div class="notif-item" data-notif-route="' +
                SVW.UI.esc(a.route) +
                '" data-idx="' +
                idx +
                '">' +
                '<span class="notif-dot" style="background:' +
                a.color +
                ';"></span>' +
                '<div><div style="font-weight:600;font-size:12.5px;">' +
                SVW.UI.esc(a.title) +
                '</div><div style="font-size:11.5px;color:var(--text-secondary);">' +
                SVW.UI.esc(a.sub) +
                '</div></div></div>'
            )
            .join('')
        : '<div style="padding:14px;font-size:12.5px;color:var(--text-secondary);">No pending operational alerts.</div>';

      listEl.querySelectorAll('[data-notif-route]').forEach((el) => {
        el.onclick = () => {
          navigate(el.getAttribute('data-notif-route'));
        };
      });
    }
  }

  function handleGlobalSearch(query) {
    const panel = document.getElementById('global-search-results');
    const q = String(query || '').trim().toLowerCase();
    if (!q) {
      panel.classList.remove('open');
      panel.innerHTML = '';
      return;
    }

    const hits = [];
    SVW.Storage.getAll('customers').forEach((c) => {
      if (
        (c.name && c.name.toLowerCase().includes(q)) ||
        (c.mobile && c.mobile.toLowerCase().includes(q)) ||
        (c.village && c.village.toLowerCase().includes(q)) ||
        c.id.toLowerCase().includes(q)
      ) {
        hits.push({ type: 'Customer', title: c.name, sub: c.id + ' • ' + c.mobile, route: 'customers' });
      }
    });

    SVW.Storage.getAll('jobs').forEach((j) => {
      if (
        j.id.toLowerCase().includes(q) ||
        (j.village && j.village.toLowerCase().includes(q)) ||
        (j.siteLocation && j.siteLocation.toLowerCase().includes(q))
      ) {
        hits.push({
          type: 'Job',
          title: j.id + ' — ' + (j.village || j.siteLocation),
          sub: j.status + ' • ' + j.finalDepth + ' ft',
          route: 'jobs'
        });
      }
    });

    SVW.Storage.getAll('inventory').forEach((p) => {
      if (p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q) || p.id.toLowerCase().includes(q)) {
        hits.push({
          type: 'Pipe / Stock',
          title: p.name,
          sub: p.quantity + ' ' + p.unit + ' available',
          route: 'inventory'
        });
      }
    });

    SVW.Storage.getAll('invoices').forEach((inv) => {
      if (inv.invoiceNumber.toLowerCase().includes(q)) {
        hits.push({
          type: 'Invoice',
          title: inv.invoiceNumber,
          sub: SVW.UI.formatDate(inv.date),
          route: 'invoices'
        });
      }
    });

    SVW.Storage.getAll('quotations').forEach((qt) => {
      if (qt.quotationNumber.toLowerCase().includes(q)) {
        hits.push({
          type: 'Quotation',
          title: qt.quotationNumber,
          sub: qt.status,
          route: 'quotations'
        });
      }
    });

    if (!hits.length) {
      panel.innerHTML =
        '<div style="padding:14px;font-size:12.5px;color:var(--text-secondary);">No matching records found.</div>';
    } else {
      panel.innerHTML = hits
        .slice(0, 10)
        .map(
          (h) =>
            '<div class="search-result-item" data-search-route="' +
            SVW.UI.esc(h.route) +
            '">' +
            '<div><div style="font-weight:600;font-size:13px;">' +
            SVW.UI.esc(h.title) +
            '</div><div style="font-size:11.5px;color:var(--text-secondary);">' +
            SVW.UI.esc(h.sub) +
            '</div></div>' +
            '<span class="badge badge-neutral">' +
            SVW.UI.esc(h.type) +
            '</span></div>'
        )
        .join('');
      panel.querySelectorAll('[data-search-route]').forEach((item) => {
        item.onclick = () => {
          panel.classList.remove('open');
          document.getElementById('global-search-input').value = '';
          navigate(item.getAttribute('data-search-route'));
        };
      });
    }
    panel.classList.add('open');
  }

  function closeAllDropdowns() {
    document.querySelectorAll('.dropdown-menu.open').forEach((m) => m.classList.remove('open'));
  }

  function closeMobileSidebar() {
    document.getElementById('sidebar').classList.remove('open');
    document.getElementById('sidebar-backdrop').classList.remove('open');
  }

  function promptClearDemo() {
    SVW.UI.confirmDialog(
      'Clear Sample Demo Data',
      'This will remove all pre-loaded sample demo records while keeping any real customers, jobs, inventory, or transactions you created.',
      () => {
        SVW.Storage.clearDemoData();
        SVW.UI.toast('Sample demo records cleared. Ready for live business data!', 'success');
        refreshCurrentView();
      },
      'Clear Demo Data',
      true
    );
  }

  function init() {
    SVW.UI.hydrateIcons(document);

    // Current formatted date in header
    const now = new Date();
    document.getElementById('header-current-date').textContent = now.toLocaleDateString('en-IN', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });

    // Sidebar navigation
    document.querySelectorAll('#sidebar-nav .nav-item').forEach((btn) => {
      btn.addEventListener('click', () => {
        navigate(btn.getAttribute('data-route'));
      });
    });

    // Mobile drawer
    document.getElementById('mobile-menu-btn').addEventListener('click', () => {
      document.getElementById('sidebar').classList.add('open');
      document.getElementById('sidebar-backdrop').classList.add('open');
    });
    document.getElementById('sidebar-backdrop').addEventListener('click', closeMobileSidebar);

    // Modal close handlers
    document.getElementById('modal-close-btn').addEventListener('click', SVW.UI.closeModal);
    document.getElementById('modal-backdrop').addEventListener('click', (e) => {
      if (e.target.id === 'modal-backdrop') SVW.UI.closeModal();
    });

    // Dropdown toggles
    const toggleMenu = (btnId, menuId) => {
      document.getElementById(btnId).addEventListener('click', (e) => {
        e.stopPropagation();
        const menu = document.getElementById(menuId);
        const wasOpen = menu.classList.contains('open');
        closeAllDropdowns();
        if (!wasOpen) menu.classList.add('open');
      });
    };
    toggleMenu('quick-actions-btn', 'quick-actions-menu');
    toggleMenu('notification-btn', 'notification-panel');
    toggleMenu('profile-btn', 'profile-menu');

    document.addEventListener('click', (e) => {
      if (!e.target.closest('.quick-actions-wrap') && !e.target.closest('.notification-wrap') && !e.target.closest('.profile-wrap')) {
        closeAllDropdowns();
      }
      if (!e.target.closest('.header-search')) {
        document.getElementById('global-search-results').classList.remove('open');
      }
    });

    // Quick Actions
    document.querySelectorAll('[data-quick]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAllDropdowns();
        const action = btn.getAttribute('data-quick');
        if (action === 'new-job' && SVW.Jobs) SVW.Jobs.openForm();
        else if (action === 'new-customer' && SVW.Customers) SVW.Customers.openForm();
        else if (action === 'new-quotation' && SVW.Quotations) SVW.Quotations.openForm();
        else if (action === 'new-invoice' && SVW.Invoices) SVW.Invoices.openForm();
        else if (action === 'new-income' && SVW.Income) SVW.Income.openForm();
        else if (action === 'new-expense' && SVW.Expenses) SVW.Expenses.openForm();
        else if (action === 'stock-in' && SVW.Inventory) SVW.Inventory.openStockModal(null, 'Stock In');
      });
    });

    // Profile menu actions
    document.querySelectorAll('[data-profile-action]').forEach((btn) => {
      btn.addEventListener('click', () => {
        closeAllDropdowns();
        const act = btn.getAttribute('data-profile-action');
        if (act === 'settings') navigate('settings');
        else if (act === 'backup') {
          const json = SVW.Storage.exportJSON();
          SVW.UI.downloadFile('svw-backup-' + SVW.UI.todayISO() + '.json', json, 'application/json');
          SVW.UI.toast('JSON backup downloaded.', 'success');
        } else if (act === 'clear-demo') {
          promptClearDemo();
        }
      });
    });

    // Global Search
    const searchInput = document.getElementById('global-search-input');
    searchInput.addEventListener('input', () => handleGlobalSearch(searchInput.value));

    navigate('dashboard');
  }

  document.addEventListener('DOMContentLoaded', init);

  SVW.App = {
    navigate,
    refreshCurrentView,
    refreshShellIndicators,
    promptClearDemo
  };
})(window);
