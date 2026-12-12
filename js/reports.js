/* ==========================================================================
   js/reports.js
   Reports & Business Analytics: 12 Operational & Financial Reports
   with Date-Range Filtering, CSV Export, and Print-Friendly Views
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});

  const REPORT_TYPES = [
    { id: 'daily', label: 'Daily Business Report' },
    { id: 'weekly', label: 'Weekly Business Report' },
    { id: 'monthly', label: 'Monthly Business Report' },
    { id: 'yearly', label: 'Yearly Business Report' },
    { id: 'customers', label: 'Customer Report' },
    { id: 'jobs', label: 'Borewell Job Report' },
    { id: 'inventory', label: 'Pipe Stock Report' },
    { id: 'income', label: 'Income Report' },
    { id: 'expenses', label: 'Expense Report' },
    { id: 'pnl', label: 'Profit and Loss Report' },
    { id: 'pending', label: 'Pending Payment Report' },
    { id: 'suppliers', label: 'Supplier Purchase Report' }
  ];

  let state = {
    type: 'pnl',
    from: '',
    to: ''
  };

  function getPeriodRange(reportType) {
    const now = new Date();
    const today = now.toISOString().slice(0, 10);
    if (reportType === 'daily') return { from: today, to: today };
    if (reportType === 'weekly') {
      const w = new Date(now);
      w.setDate(w.getDate() - 6);
      return { from: w.toISOString().slice(0, 10), to: today };
    }
    if (reportType === 'monthly') {
      const m = new Date(now.getFullYear(), now.getMonth(), 1);
      return { from: m.toISOString().slice(0, 10), to: today };
    }
    if (reportType === 'yearly') {
      const y = new Date(now.getFullYear(), 0, 1);
      return { from: y.toISOString().slice(0, 10), to: today };
    }
    return { from: state.from, to: state.to };
  }

  function buildReportData() {
    const UI = SVW.UI;
    const range = ['daily', 'weekly', 'monthly', 'yearly'].includes(state.type)
      ? getPeriodRange(state.type)
      : { from: state.from, to: state.to };
    const from = range.from;
    const to = range.to;

    if (['daily', 'weekly', 'monthly', 'yearly'].includes(state.type)) {
      const summary = SVW.Calc.calcBusinessSummary(from, to);
      const jobs = SVW.Storage.getAll('jobs').filter((j) => SVW.Calc.inDateRange(j.jobDate, from, to));
      const inc = SVW.Storage.getAll('income').filter((i) => SVW.Calc.inDateRange(i.date, from, to));
      const exp = SVW.Storage.getAll('expenses').filter((e) => SVW.Calc.inDateRange(e.date, from, to));
      return {
        title: REPORT_TYPES.find((r) => r.id === state.type).label,
        subtitle: (from || 'Start') + ' to ' + (to || 'Today'),
        kpis: [
          ['Jobs in Period', summary.totalJobs],
          ['Completed Jobs', summary.completedJobs],
          ['Income Received', UI.formatCurrency(summary.totalRevenue)],
          ['Expenses Paid', UI.formatCurrency(summary.totalExpenses)],
          ['Net Profit', UI.formatCurrency(summary.netProfit)]
        ],
        headers: ['Date', 'Type', 'Reference / Category', 'Details', 'Amount'],
        rows: [
          ...inc.map((i) => [i.date, 'Income', i.category, i.description || i.method, i.amount]),
          ...exp.map((e) => [e.date, 'Expense', e.category, e.description || e.method, -Number(e.amount)]),
          ...jobs.map((j) => [j.jobDate, 'Job', j.id + ' (' + j.status + ')', (j.village || j.siteLocation) + ' • ' + j.finalDepth + ' ft', SVW.Calc.calcJobMetrics(j).jobRevenue])
        ].sort((a, b) => String(b[0]).localeCompare(String(a[0])))
      };
    }

    if (state.type === 'customers') {
      const list = SVW.Storage.getAll('customers');
      return {
        title: 'Customer Report',
        subtitle: 'All registered customers and billing summary',
        headers: ['Customer ID', 'Name', 'Mobile', 'Village / District', 'Type', 'Jobs', 'Invoiced', 'Paid', 'Outstanding'],
        rows: list.map((c) => {
          const m = SVW.Calc.calcCustomerMetrics(c.id);
          return [
            c.id,
            c.name,
            c.mobile,
            [c.village, c.district].filter(Boolean).join(', '),
            c.customerType,
            m.jobCount,
            m.invoicedTotal,
            m.paymentsReceived,
            m.outstandingBalance
          ];
        })
      };
    }

    if (state.type === 'jobs') {
      const jobs = SVW.Storage.getAll('jobs').filter((j) => SVW.Calc.inDateRange(j.jobDate, from, to));
      return {
        title: 'Borewell Job Report',
        subtitle: from || to ? (from || 'Start') + ' to ' + (to || 'Today') : 'All Borewell Jobs',
        headers: ['Job ID', 'Date', 'Customer', 'Location', 'Depth (ft)', 'Rate', 'Revenue', 'Expenses', 'Profit', 'Status'],
        rows: jobs.map((j) => {
          const cust = SVW.Storage.getById('customers', j.customerId);
          const m = SVW.Calc.calcJobMetrics(j);
          return [
            j.id,
            j.jobDate,
            cust ? cust.name : 'Unknown',
            [j.siteLocation, j.village].filter(Boolean).join(', '),
            m.billableFeet,
            j.ratePerFoot,
            m.jobRevenue,
            m.jobExpenses,
            m.jobProfit,
            j.status
          ];
        })
      };
    }

    if (state.type === 'inventory') {
      const items = SVW.Storage.getAll('inventory');
      return {
        title: 'Pipe Stock Report',
        subtitle: 'Current inventory valuation and reorder status',
        headers: ['Product ID', 'Product Name', 'Category', 'Qty', 'Unit', 'Min Level', 'Buy Price', 'Stock Value', 'Status'],
        rows: items.map((p) => {
          const isLow = (Number(p.quantity) || 0) <= (Number(p.minStockLevel) || 0);
          return [
            p.id,
            p.name,
            p.category,
            p.quantity,
            p.unit,
            p.minStockLevel,
            p.purchasePrice,
            SVW.Calc.round((Number(p.quantity) || 0) * (Number(p.purchasePrice) || 0)),
            isLow ? 'LOW STOCK' : 'OK'
          ];
        })
      };
    }

    if (state.type === 'income') {
      const list = SVW.Storage.getAll('income').filter((i) => SVW.Calc.inDateRange(i.date, from, to));
      return {
        title: 'Income Report',
        subtitle: from || to ? (from || 'Start') + ' to ' + (to || 'Today') : 'All Income Receipts',
        headers: ['Txn ID', 'Date', 'Customer', 'Category', 'Type', 'Method', 'Job / Invoice', 'Amount'],
        rows: list.map((i) => {
          const cust = SVW.Storage.getById('customers', i.customerId);
          return [
            i.id,
            i.date,
            cust ? cust.name : 'Walk-in',
            i.category,
            i.paymentType || 'Payment',
            i.method,
            [i.jobId, i.invoiceId].filter(Boolean).join(' / ') || '—',
            i.amount
          ];
        })
      };
    }

    if (state.type === 'expenses') {
      const list = SVW.Storage.getAll('expenses').filter((e) => SVW.Calc.inDateRange(e.date, from, to));
      return {
        title: 'Expense Report',
        subtitle: from || to ? (from || 'Start') + ' to ' + (to || 'Today') : 'All Business Expenses',
        headers: ['Expense ID', 'Date', 'Category', 'Job Ref', 'Method', 'Description', 'Amount'],
        rows: list.map((e) => [e.id, e.date, e.category, e.jobId || '—', e.method, e.description || '—', e.amount])
      };
    }

    if (state.type === 'pending') {
      const invs = SVW.Storage.getAll('invoices').filter((inv) => SVW.Calc.calcInvoiceMetrics(inv).remainingBalance > 0.01);
      return {
        title: 'Pending Payment Report',
        subtitle: 'Unpaid and partially paid customer invoices',
        headers: ['Invoice #', 'Date', 'Customer', 'Phone', 'Job Ref', 'Total Amount', 'Amount Paid', 'Balance Due', 'Status'],
        rows: invs.map((inv) => {
          const cust = SVW.Storage.getById('customers', inv.customerId);
          const m = SVW.Calc.calcInvoiceMetrics(inv);
          return [
            inv.invoiceNumber,
            inv.date,
            cust ? cust.name : 'Unknown',
            cust ? cust.mobile : '—',
            inv.jobId || '—',
            m.totalAmount,
            m.amountPaid,
            m.remainingBalance,
            m.status
          ];
        })
      };
    }

    if (state.type === 'suppliers') {
      const sups = SVW.Storage.getAll('suppliers');
      return {
        title: 'Supplier Purchase Report',
        subtitle: 'Supplier-wise purchases, payments made, and outstanding payables',
        headers: ['Supplier ID', 'Supplier Name', 'Contact', 'Products Supplied', 'Total Purchases', 'Paid', 'Outstanding'],
        rows: sups.map((s) => {
          const m = SVW.Calc.calcSupplierMetrics(s.id);
          return [s.id, s.name, s.contactNumber, s.productsSupplied, m.totalPurchaseAmount, m.totalPaid, m.outstandingPayment];
        })
      };
    }

    // Default: Profit and Loss Report
    const incList = SVW.Storage.getAll('income').filter((i) => SVW.Calc.inDateRange(i.date, from, to));
    const expList = SVW.Storage.getAll('expenses').filter((e) => SVW.Calc.inDateRange(e.date, from, to));
    const incByCat = {};
    const expByCat = {};
    incList.forEach((i) => {
      incByCat[i.category] = (incByCat[i.category] || 0) + (Number(i.amount) || 0);
    });
    expList.forEach((e) => {
      expByCat[e.category] = (expByCat[e.category] || 0) + (Number(e.amount) || 0);
    });
    const totInc = incList.reduce((s, i) => s + (Number(i.amount) || 0), 0);
    const totExp = expList.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const net = SVW.Calc.round(totInc - totExp);

    return {
      title: 'Profit and Loss Report',
      subtitle: from || to ? (from || 'Start') + ' to ' + (to || 'Today') : 'All Time Financial Summary',
      kpis: [
        ['Total Income', UI.formatCurrency(totInc)],
        ['Total Expenses', UI.formatCurrency(totExp)],
        ['Business Net Profit', UI.formatCurrency(net)]
      ],
      headers: ['Section', 'Category', 'Amount (₹)'],
      rows: [
        ...Object.keys(incByCat).map((k) => ['Income', k, SVW.Calc.round(incByCat[k])]),
        ['Income Subtotal', 'All Income Categories', SVW.Calc.round(totInc)],
        ...Object.keys(expByCat).map((k) => ['Expense', k, -SVW.Calc.round(expByCat[k])]),
        ['Expense Subtotal', 'All Expense Categories', -SVW.Calc.round(totExp)],
        ['Net Result', 'Business Net Profit (Income - Expenses)', net]
      ]
    };
  }

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    const report = buildReportData();
    const isPresetPeriod = ['daily', 'weekly', 'monthly', 'yearly'].includes(state.type);

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Reports &amp; Business Analytics</h1>' +
      '<p class="module-subtitle">Generate operational &amp; financial reports with date filtering, CSV export &amp; print view</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-secondary" id="rep-csv-btn">' + UI.icon('download') + 'Export CSV</button>' +
      '<button class="btn btn-primary" id="rep-print-btn">' + UI.icon('printer') + 'Print Report</button>' +
      '</div>' +
      '</div>' +
      '<div class="card" style="margin-bottom:16px;">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<label style="font-size:12.5px;font-weight:600;color:var(--text-secondary);">Report:</label>' +
      '<select class="form-control" id="rep-type" style="width:230px;">' +
      REPORT_TYPES.map((r) => '<option value="' + r.id + '"' + (state.type === r.id ? ' selected' : '') + '>' + r.label + '</option>').join('') +
      '</select>' +
      (isPresetPeriod
        ? '<span class="badge badge-info">Auto Range: ' + UI.esc(report.subtitle) + '</span>'
        : '<input type="date" class="form-control" id="rep-from" value="' + UI.esc(state.from) + '" style="width:145px;" title="From Date" />' +
          '<input type="date" class="form-control" id="rep-to" value="' + UI.esc(state.to) + '" style="width:145px;" title="To Date" />' +
          '<button class="btn btn-sm btn-secondary" id="rep-clear-dates">Clear Dates</button>') +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">' + report.rows.length + ' row(s)</span>' +
      '</div></div>' +
      (report.kpis
        ? '<div class="summary-strip">' +
          report.kpis.map((k) => '<div class="summary-pill"><div class="summary-pill-label">' + UI.esc(k[0]) + '</div><div class="summary-pill-value">' + UI.esc(k[1]) + '</div></div>').join('') +
          '</div>'
        : '') +
      '<div class="card">' +
      '<div class="card-header"><div><div class="card-title">' + UI.esc(report.title) + '</div><div class="card-subtitle">' + UI.esc(report.subtitle) + '</div></div></div>' +
      (report.rows.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          report.headers.map((h) => '<th>' + UI.esc(h) + '</th>').join('') +
          '</tr></thead><tbody>' +
          report.rows
            .map(
              (r) =>
                '<tr>' +
                r
                  .map((cell, idx) => {
                    const h = report.headers[idx] || '';
                    const isCurrency = /amount|revenue|expense|profit|total|paid|balance|outstanding|purchase|value|rate/i.test(h) && typeof cell === 'number';
                    return '<td>' + (isCurrency ? UI.formatCurrency(cell) : UI.esc(cell)) + '</td>';
                  })
                  .join('') +
                '</tr>'
            )
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('barChart', 'No records match this report', 'Try adjusting your date range or adding business records.')) +
      '</div>';

    document.getElementById('rep-type').onchange = (e) => {
      state.type = e.target.value;
      render();
    };
    const fromEl = document.getElementById('rep-from');
    const toEl = document.getElementById('rep-to');
    if (fromEl) {
      fromEl.onchange = () => {
        state.from = fromEl.value;
        render();
      };
    }
    if (toEl) {
      toEl.onchange = () => {
        state.to = toEl.value;
        render();
      };
    }
    const clrBtn = document.getElementById('rep-clear-dates');
    if (clrBtn) {
      clrBtn.onclick = () => {
        state.from = '';
        state.to = '';
        render();
      };
    }

    document.getElementById('rep-csv-btn').onclick = () => {
      UI.exportCSV('svw-' + state.type + '-report-' + UI.todayISO() + '.csv', report.headers, report.rows);
      UI.toast('CSV report downloaded.', 'success');
    };

    document.getElementById('rep-print-btn').onclick = () => {
      const s = SVW.Storage.getSettings();
      const html =
        '<div class="print-sheet">' +
        '<div class="print-doc-header"><div><h2 style="font-size:18px;font-weight:800;">' + UI.esc(s.businessName) + '</h2><div style="font-size:12px;color:#475569;">' + UI.esc(report.title) + ' — ' + UI.esc(report.subtitle) + '</div></div><div style="font-size:12px;text-align:right;">Generated: ' + UI.formatDate(UI.todayISO()) + '</div></div>' +
        '<table class="data-table" style="border:1px solid #E5E7EB;"><thead><tr>' +
        report.headers.map((h) => '<th>' + UI.esc(h) + '</th>').join('') +
        '</tr></thead><tbody>' +
        report.rows
          .map(
            (r) =>
              '<tr>' +
              r
                .map((cell, idx) => {
                  const h = report.headers[idx] || '';
                  const isCurrency = /amount|revenue|expense|profit|total|paid|balance|outstanding|purchase|value|rate/i.test(h) && typeof cell === 'number';
                  return '<td>' + (isCurrency ? UI.formatCurrency(cell) : UI.esc(cell)) + '</td>';
                })
                .join('') +
              '</tr>'
          )
          .join('') +
        '</tbody></table></div>';
      UI.printHtml(html);
    };
  }

  SVW.Reports = {
    render
  };
})(window);
