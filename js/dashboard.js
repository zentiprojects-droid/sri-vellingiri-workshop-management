/* ==========================================================================
   js/dashboard.js
   Executive Business Dashboard: 10 KPIs, 5 Chart.js Charts, Date Range Filter,
   and 5 Live Activity Feeds (All Computed Dynamically from Records)
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const charts = {};
  let filterState = {
    preset: 'all',
    from: '',
    to: ''
  };

  function destroyCharts() {
    Object.keys(charts).forEach((k) => {
      if (charts[k]) {
        charts[k].destroy();
        delete charts[k];
      }
    });
  }

  function applyPreset(preset) {
    filterState.preset = preset;
    const now = new Date();
    const to = now.toISOString().slice(0, 10);
    if (preset === 'all') {
      filterState.from = '';
      filterState.to = '';
    } else if (preset === 'today') {
      filterState.from = to;
      filterState.to = to;
    } else if (preset === 'month') {
      const start = new Date(now.getFullYear(), now.getMonth(), 1);
      filterState.from = start.toISOString().slice(0, 10);
      filterState.to = to;
    } else if (preset === '30d') {
      const start = new Date(now);
      start.setDate(start.getDate() - 30);
      filterState.from = start.toISOString().slice(0, 10);
      filterState.to = to;
    } else if (preset === 'year') {
      const start = new Date(now.getFullYear(), 0, 1);
      filterState.from = start.toISOString().slice(0, 10);
      filterState.to = to;
    }
  }

  function buildMonthlySeries(from, to) {
    const income = SVW.Storage.getAll('income').filter((r) => SVW.Calc.inDateRange(r.date, from, to));
    const expenses = SVW.Storage.getAll('expenses').filter((r) => SVW.Calc.inDateRange(r.date, from, to));

    const monthMap = {};
    const addKey = (dateStr) => {
      if (!dateStr) return null;
      const key = String(dateStr).slice(0, 7);
      if (!monthMap[key]) {
        monthMap[key] = { revenue: 0, expense: 0 };
      }
      return key;
    };

    // Ensure at least last 6 months appear cleanly if range is 'all'
    if (!from && !to) {
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.toISOString().slice(0, 7);
        monthMap[key] = { revenue: 0, expense: 0 };
      }
    }

    income.forEach((i) => {
      const k = addKey(i.date);
      if (k) monthMap[k].revenue += Number(i.amount) || 0;
    });

    expenses.forEach((e) => {
      const k = addKey(e.date);
      if (k) monthMap[k].expense += Number(e.amount) || 0;
    });

    const keys = Object.keys(monthMap).sort();
    const labels = keys.map((k) => {
      const parts = k.split('-');
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, 1);
      return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
    });

    const revenues = keys.map((k) => SVW.Calc.round(monthMap[k].revenue));
    const expenseVals = keys.map((k) => SVW.Calc.round(monthMap[k].expense));
    const profits = keys.map((k) => SVW.Calc.round(monthMap[k].revenue - monthMap[k].expense));

    return { labels, revenues, expenseVals, profits };
  }

  function renderCharts(summary, from, to) {
    destroyCharts();
    if (typeof global.Chart === 'undefined') {
      return;
    }

    const series = buildMonthlySeries(from, to);
    const commonGrid = { color: '#F1F5F9' };
    const commonFont = { family: 'Inter, sans-serif', size: 11 };

    // 1. Monthly Revenue Chart
    const revCtx = document.getElementById('chart-monthly-revenue');
    if (revCtx) {
      charts.rev = new global.Chart(revCtx, {
        type: 'bar',
        data: {
          labels: series.labels,
          datasets: [
            {
              label: 'Revenue (₹)',
              data: series.revenues,
              backgroundColor: '#2563EB',
              borderRadius: 6,
              maxBarThickness: 36
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, grid: commonGrid, ticks: { font: commonFont } },
            x: { grid: { display: false }, ticks: { font: commonFont } }
          }
        }
      });
    }

    // 2. Monthly Expenses Chart
    const expCtx = document.getElementById('chart-monthly-expenses');
    if (expCtx) {
      charts.exp = new global.Chart(expCtx, {
        type: 'bar',
        data: {
          labels: series.labels,
          datasets: [
            {
              label: 'Expenses (₹)',
              data: series.expenseVals,
              backgroundColor: '#DC2626',
              borderRadius: 6,
              maxBarThickness: 36
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            y: { beginAtZero: true, grid: commonGrid, ticks: { font: commonFont } },
            x: { grid: { display: false }, ticks: { font: commonFont } }
          }
        }
      });
    }

    // 3. Profit Analysis
    const profitCtx = document.getElementById('chart-profit-analysis');
    if (profitCtx) {
      charts.profit = new global.Chart(profitCtx, {
        type: 'line',
        data: {
          labels: series.labels,
          datasets: [
            {
              label: 'Revenue',
              data: series.revenues,
              borderColor: '#2563EB',
              backgroundColor: 'rgba(37,99,235,0.08)',
              tension: 0.3,
              fill: false
            },
            {
              label: 'Net Profit',
              data: series.profits,
              borderColor: '#059669',
              backgroundColor: 'rgba(5,150,105,0.12)',
              tension: 0.3,
              fill: true
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { position: 'bottom', labels: { boxWidth: 12, font: commonFont } } },
          scales: {
            y: { grid: commonGrid, ticks: { font: commonFont } },
            x: { grid: { display: false }, ticks: { font: commonFont } }
          }
        }
      });
    }

    // 4. Borewell Jobs Status Chart
    const jobsCtx = document.getElementById('chart-jobs-status');
    if (jobsCtx) {
      const jobs = SVW.Storage.getAll('jobs').filter((j) => SVW.Calc.inDateRange(j.jobDate, from, to));
      const statuses = ['Enquiry', 'Quotation Sent', 'Scheduled', 'In Progress', 'Completed', 'Cancelled'];
      const counts = statuses.map((s) => jobs.filter((j) => j.status === s).length);
      charts.jobs = new global.Chart(jobsCtx, {
        type: 'doughnut',
        data: {
          labels: statuses,
          datasets: [
            {
              data: counts,
              backgroundColor: ['#D97706', '#38BDF8', '#0284C7', '#2563EB', '#059669', '#94A3B8'],
              borderWidth: 1
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: commonFont } } }
        }
      });
    }

    // 5. Inventory Overview (Value by Category)
    const invCtx = document.getElementById('chart-inventory-overview');
    if (invCtx) {
      const items = SVW.Storage.getAll('inventory');
      const catTotals = {};
      items.forEach((it) => {
        const cat = it.category || 'Other Materials';
        const val = (Number(it.quantity) || 0) * (Number(it.purchasePrice) || 0);
        catTotals[cat] = (catTotals[cat] || 0) + val;
      });
      const labels = Object.keys(catTotals);
      const values = labels.map((l) => SVW.Calc.round(catTotals[l]));
      charts.inv = new global.Chart(invCtx, {
        type: 'bar',
        data: {
          labels: labels.length ? labels : ['No Stock'],
          datasets: [
            {
              label: 'Stock Value (₹)',
              data: values.length ? values : [0],
              backgroundColor: '#38BDF8',
              borderRadius: 5
            }
          ]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { beginAtZero: true, grid: commonGrid, ticks: { font: commonFont } },
            y: { grid: { display: false }, ticks: { font: commonFont } }
          }
        }
      });
    }
  }

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    const summary = SVW.Calc.calcBusinessSummary(filterState.from, filterState.to);
    const hasDemo = SVW.Storage.hasDemoData();

    const customers = SVW.Storage.getAll('customers').slice(0, 5);
    const latestJobs = SVW.Storage.getAll('jobs').slice(0, 5);
    const recentPayments = SVW.Storage.getAll('income').slice(0, 5);
    const latestExpenses = SVW.Storage.getAll('expenses').slice(0, 5);
    const lowStockItems = SVW.Storage.getAll('inventory').filter(
      (i) => (Number(i.quantity) || 0) <= (Number(i.minStockLevel) || 0)
    );

    const demoBanner = hasDemo
      ? '<div class="alert alert-warning">' +
        '<div><strong>Sample Demo Data Active:</strong> You are currently viewing pre-loaded sample borewell records. When ready for live operations, clear demo records cleanly without losing any real entries you added.</div>' +
        '<button class="btn btn-sm btn-secondary" id="dash-clear-demo-btn">Clear Demo Data</button>' +
        '</div>'
      : '';

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Operations Dashboard</h1>' +
      '<p class="module-subtitle">Real-time drilling, pipe inventory, and financial overview</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-secondary" id="dash-new-quote-btn">' +
      UI.icon('fileText') +
      'New Quotation</button>' +
      '<button class="btn btn-primary" id="dash-new-job-btn">' +
      UI.icon('plus') +
      'New Borewell Job</button>' +
      '</div>' +
      '</div>' +
      demoBanner +
      '<div class="dashboard-filter-bar">' +
      '<div class="toolbar-group">' +
      '<span style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">Date Range:</span>' +
      '<select class="form-control" id="dash-date-preset" style="width:160px;">' +
      '<option value="all"' + (filterState.preset === 'all' ? ' selected' : '') + '>All Time</option>' +
      '<option value="today"' + (filterState.preset === 'today' ? ' selected' : '') + '>Today</option>' +
      '<option value="month"' + (filterState.preset === 'month' ? ' selected' : '') + '>This Month</option>' +
      '<option value="30d"' + (filterState.preset === '30d' ? ' selected' : '') + '>Last 30 Days</option>' +
      '<option value="year"' + (filterState.preset === 'year' ? ' selected' : '') + '>This Year</option>' +
      '<option value="custom"' + (filterState.preset === 'custom' ? ' selected' : '') + '>Custom Range</option>' +
      '</select>' +
      '<input type="date" class="form-control" id="dash-date-from" value="' + UI.esc(filterState.from) + '" style="width:145px;" title="From Date" />' +
      '<input type="date" class="form-control" id="dash-date-to" value="' + UI.esc(filterState.to) + '" style="width:145px;" title="To Date" />' +
      '</div>' +
      '<div class="toolbar-group">' +
      '<button class="btn btn-sm btn-secondary" id="dash-reset-filter">Reset Filter</button>' +
      '</div>' +
      '</div>' +
      '<div class="kpi-grid">' +
      kpiCard('Total Customers', summary.totalCustomers, 'Registered clients', 'users', '') +
      kpiCard('Total Borewell Jobs', summary.totalJobs, 'In selected period', 'drill', 'sky') +
      kpiCard('Completed Jobs', summary.completedJobs, 'Drilling finished', 'check', 'green') +
      kpiCard('Ongoing Jobs', summary.ongoingJobs, 'Rig currently on site', 'wrench', '') +
      kpiCard('Pending Jobs', summary.pendingJobs, 'Enquiry / Quote / Scheduled', 'alert', 'amber') +
      kpiCard('Total Revenue', UI.formatCurrency(summary.totalRevenue), 'Actual income received', 'arrowDownCircle', 'green') +
      kpiCard('Total Expenses', UI.formatCurrency(summary.totalExpenses), 'Fuel, labour & purchases', 'arrowUpCircle', 'red') +
      kpiCard('Net Profit', UI.formatCurrency(summary.netProfit), 'Revenue minus expenses', 'barChart', summary.netProfit >= 0 ? 'green' : 'red') +
      kpiCard('Pending Payments', UI.formatCurrency(summary.pendingCustomerPayments), 'Unpaid invoice balances', 'receipt', 'amber') +
      kpiCard('Inventory Value', UI.formatCurrency(summary.totalInventoryValue), summary.lowStockCount + ' low-stock items', 'layers', 'sky') +
      '</div>' +
      '<div class="charts-grid-top">' +
      chartCard('Monthly Revenue', 'Actual payments received', 'chart-monthly-revenue') +
      chartCard('Monthly Expenses', 'Workshop & site expenses', 'chart-monthly-expenses') +
      '</div>' +
      '<div class="charts-grid-bottom">' +
      chartCard('Profit Analysis', 'Revenue vs Net Profit trend', 'chart-profit-analysis') +
      chartCard('Borewell Jobs Status', 'Breakdown by stage', 'chart-jobs-status') +
      chartCard('Inventory Overview', 'Stock value by category', 'chart-inventory-overview') +
      '</div>' +
      '<div class="activities-grid">' +
      '<div class="card">' +
      '<div class="card-header"><span class="card-title">Latest Borewell Jobs</span><button class="btn btn-xs btn-secondary" data-nav="jobs">View All</button></div>' +
      '<div class="activity-list">' +
      (latestJobs.length
        ? latestJobs
            .map((j) => {
              const cust = SVW.Storage.getById('customers', j.customerId);
              return (
                '<div class="activity-row">' +
                '<div><div class="activity-primary">' + UI.esc(j.id) + ' — ' + UI.esc(cust ? cust.name : 'Unknown') + '</div>' +
                '<div class="activity-secondary">' + UI.esc(j.village || j.siteLocation) + ' • ' + j.finalDepth + ' ft</div></div>' +
                '<div>' + UI.statusBadge(j.status) + '</div>' +
                '</div>'
              );
            })
            .join('')
        : '<div class="activity-row"><span class="activity-secondary">No borewell jobs recorded yet.</span></div>') +
      '</div></div>' +
      '<div class="card">' +
      '<div class="card-header"><span class="card-title">Low-Stock Materials</span><button class="btn btn-xs btn-secondary" data-nav="inventory">Manage Stock</button></div>' +
      '<div class="activity-list">' +
      (lowStockItems.length
        ? lowStockItems
            .slice(0, 5)
            .map(
              (it) =>
                '<div class="activity-row">' +
                '<div><div class="activity-primary">' + UI.esc(it.name) + '</div>' +
                '<div class="activity-secondary">' + UI.esc(it.category) + ' • Min: ' + it.minStockLevel + ' ' + UI.esc(it.unit) + '</div></div>' +
                '<span class="badge badge-danger">' + it.quantity + ' ' + UI.esc(it.unit) + '</span>' +
                '</div>'
            )
            .join('')
        : '<div class="activity-row"><span class="activity-secondary">All inventory items are above minimum stock levels.</span></div>') +
      '</div></div>' +
      '<div class="card">' +
      '<div class="card-header"><span class="card-title">Recent Payments (Income)</span><button class="btn btn-xs btn-secondary" data-nav="income">View All</button></div>' +
      '<div class="activity-list">' +
      (recentPayments.length
        ? recentPayments
            .map((inc) => {
              const cust = SVW.Storage.getById('customers', inc.customerId);
              return (
                '<div class="activity-row">' +
                '<div><div class="activity-primary">' + UI.esc(cust ? cust.name : inc.category) + '</div>' +
                '<div class="activity-secondary">' + UI.formatDate(inc.date) + ' • ' + UI.esc(inc.method) + '</div></div>' +
                '<strong style="color:var(--success);">+' + UI.formatCurrency(inc.amount) + '</strong>' +
                '</div>'
              );
            })
            .join('')
        : '<div class="activity-row"><span class="activity-secondary">No payments recorded yet.</span></div>') +
      '</div></div>' +
      '<div class="card">' +
      '<div class="card-header"><span class="card-title">Latest Expenses</span><button class="btn btn-xs btn-secondary" data-nav="expenses">View All</button></div>' +
      '<div class="activity-list">' +
      (latestExpenses.length
        ? latestExpenses
            .map(
              (exp) =>
                '<div class="activity-row">' +
                '<div><div class="activity-primary">' + UI.esc(exp.category) + '</div>' +
                '<div class="activity-secondary">' + UI.formatDate(exp.date) + ' • ' + UI.esc(exp.description || exp.method) + '</div></div>' +
                '<strong style="color:var(--danger);">-' + UI.formatCurrency(exp.amount) + '</strong>' +
                '</div>'
            )
            .join('')
        : '<div class="activity-row"><span class="activity-secondary">No expenses recorded yet.</span></div>') +
      '</div></div>' +
      '<div class="card card-full">' +
      '<div class="card-header"><span class="card-title">Recently Added Customers</span><button class="btn btn-xs btn-secondary" data-nav="customers">View All</button></div>' +
      '<div class="table-responsive"><table class="data-table"><thead><tr><th>ID</th><th>Customer Name</th><th>Mobile</th><th>Village / District</th><th>Type</th><th>Registered</th></tr></thead><tbody>' +
      (customers.length
        ? customers
            .map(
              (c) =>
                '<tr><td class="mono">' + UI.esc(c.id) + '</td><td><strong>' + UI.esc(c.name) + '</strong></td><td>' + UI.esc(c.mobile) + '</td><td>' + UI.esc([c.village, c.district].filter(Boolean).join(', ') || '—') + '</td><td><span class="badge badge-neutral">' + UI.esc(c.customerType) + '</span></td><td>' + UI.formatDate(c.registrationDate) + '</td></tr>'
            )
            .join('')
        : '<tr><td colspan="6" class="text-center" style="color:var(--text-secondary);">No customers yet.</td></tr>') +
      '</tbody></table></div></div>' +
      '</div>';

    bindEvents();
    renderCharts(summary, filterState.from, filterState.to);
  }

  function kpiCard(label, value, meta, iconName, colorCls) {
    return (
      '<div class="kpi-card">' +
      '<div class="kpi-top"><span class="kpi-label">' +
      SVW.UI.esc(label) +
      '</span><div class="kpi-icon ' +
      colorCls +
      '">' +
      SVW.UI.icon(iconName) +
      '</div></div>' +
      '<div class="kpi-value">' +
      SVW.UI.esc(value) +
      '</div>' +
      '<div class="kpi-meta">' +
      SVW.UI.esc(meta) +
      '</div>' +
      '</div>'
    );
  }

  function chartCard(title, subtitle, canvasId) {
    return (
      '<div class="card">' +
      '<div class="card-header"><div><div class="card-title">' +
      SVW.UI.esc(title) +
      '</div><div class="card-subtitle">' +
      SVW.UI.esc(subtitle) +
      '</div></div></div>' +
      '<div class="card-body"><div class="chart-box"><canvas id="' +
      canvasId +
      '"></canvas></div></div>' +
      '</div>'
    );
  }

  function bindEvents() {
    const presetEl = document.getElementById('dash-date-preset');
    const fromEl = document.getElementById('dash-date-from');
    const toEl = document.getElementById('dash-date-to');

    if (presetEl) {
      presetEl.onchange = () => {
        if (presetEl.value !== 'custom') {
          applyPreset(presetEl.value);
          render();
        } else {
          filterState.preset = 'custom';
        }
      };
    }

    const onCustomDate = () => {
      filterState.preset = 'custom';
      filterState.from = fromEl.value;
      filterState.to = toEl.value;
      render();
    };
    if (fromEl) fromEl.onchange = onCustomDate;
    if (toEl) toEl.onchange = onCustomDate;

    const resetBtn = document.getElementById('dash-reset-filter');
    if (resetBtn) {
      resetBtn.onclick = () => {
        applyPreset('all');
        render();
      };
    }

    const clearDemoBtn = document.getElementById('dash-clear-demo-btn');
    if (clearDemoBtn) {
      clearDemoBtn.onclick = () => SVW.App.promptClearDemo();
    }

    const newJobBtn = document.getElementById('dash-new-job-btn');
    if (newJobBtn) {
      newJobBtn.onclick = () => {
        if (SVW.Jobs && SVW.Jobs.openForm) SVW.Jobs.openForm();
      };
    }

    const newQuoteBtn = document.getElementById('dash-new-quote-btn');
    if (newQuoteBtn) {
      newQuoteBtn.onclick = () => {
        if (SVW.Quotations && SVW.Quotations.openForm) SVW.Quotations.openForm();
      };
    }

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.onclick = () => SVW.App.navigate(btn.getAttribute('data-nav'));
    });
  }

  SVW.Dashboard = {
    render
  };
})(window);
