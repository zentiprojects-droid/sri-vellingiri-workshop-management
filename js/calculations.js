/* ==========================================================================
   js/calculations.js
   Centralized Financial & Operational Calculation Engine
   Guarantees consistent numbers across Dashboard, Jobs, Invoices & Reports.
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});

  function round(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return 0;
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function inDateRange(dateStr, from, to) {
    if (!from && !to) return true;
    if (!dateStr) return false;
    const d = String(dateStr).slice(0, 10);
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  }

  function calcDrillingCost(startingDepth, finalDepth, ratePerFoot) {
    const start = Math.max(0, Number(startingDepth) || 0);
    const end = Math.max(0, Number(finalDepth) || 0);
    const rate = Math.max(0, Number(ratePerFoot) || 0);
    const billableFeet = Math.max(0, end - start);
    return {
      billableFeet: round(billableFeet),
      totalDrillingCost: round(billableFeet * rate)
    };
  }

  function calcJobMetrics(job) {
    if (!job) {
      return {
        billableFeet: 0,
        drillingCost: 0,
        materialsBilled: 0,
        materialsCost: 0,
        additionalCharges: 0,
        discount: 0,
        jobRevenue: 0,
        loggedExpenses: 0,
        jobExpenses: 0,
        jobProfit: 0,
        paymentsReceived: 0,
        balanceRemaining: 0
      };
    }

    const drilling = calcDrillingCost(job.startingDepth, job.finalDepth, job.ratePerFoot);
    const drillingCost =
      job.totalDrillingCost !== undefined && job.totalDrillingCost !== null
        ? round(job.totalDrillingCost)
        : drilling.totalDrillingCost;

    const materials = Array.isArray(job.materialsUsed) ? job.materialsUsed : [];
    let materialsBilled = 0;
    let materialsCost = 0;
    materials.forEach((m) => {
      const qty = Math.max(0, Number(m.quantity) || 0);
      const sell = Number(m.sellingPrice) || 0;
      const buy = Number(m.purchasePrice) || 0;
      materialsBilled += m.totalBilled !== undefined ? Number(m.totalBilled) : qty * sell;
      materialsCost += m.totalCost !== undefined ? Number(m.totalCost) : qty * buy;
    });

    const additionalCharges = Math.max(0, Number(job.additionalCharges) || 0);
    const discount = Math.max(0, Number(job.discount) || 0);
    const jobRevenue = round(Math.max(0, drillingCost + materialsBilled + additionalCharges - discount));

    // Logged job expenses (Fuel, Labour, Transport, Other)
    const allExpenses = SVW.Storage.getAll('expenses');
    const loggedExpenses = round(
      allExpenses
        .filter((e) => e.jobId === job.id)
        .reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
    );

    const jobExpenses = round(materialsCost + loggedExpenses);
    const jobProfit = round(jobRevenue - jobExpenses);

    // Payments received against this job (Income table is single source of truth)
    const allIncome = SVW.Storage.getAll('income');
    const paymentsReceived = round(
      allIncome
        .filter((inc) => inc.jobId === job.id)
        .reduce((sum, inc) => sum + (Number(inc.amount) || 0), 0)
    );

    const balanceRemaining = round(Math.max(0, jobRevenue - paymentsReceived));

    return {
      billableFeet: drilling.billableFeet,
      drillingCost: round(drillingCost),
      materialsBilled: round(materialsBilled),
      materialsCost: round(materialsCost),
      additionalCharges: round(additionalCharges),
      discount: round(discount),
      jobRevenue,
      loggedExpenses,
      jobExpenses,
      jobProfit,
      paymentsReceived,
      balanceRemaining
    };
  }

  function calcInvoiceMetrics(invoice) {
    if (!invoice) {
      return {
        subtotal: 0,
        taxAmount: 0,
        totalAmount: 0,
        amountPaid: 0,
        remainingBalance: 0,
        status: 'Unpaid'
      };
    }

    const drilling = Math.max(0, Number(invoice.drillingCharges) || 0);
    const material = Math.max(0, Number(invoice.materialCharges) || 0);
    const labour = Math.max(0, Number(invoice.labourCharges) || 0);
    const transport = Math.max(0, Number(invoice.transportCharges) || 0);
    const other = Math.max(0, Number(invoice.otherCharges) || 0);
    const discount = Math.max(0, Number(invoice.discount) || 0);

    const subtotal = round(Math.max(0, drilling + material + labour + transport + other - discount));
    const taxRate = invoice.taxEnabled ? Math.max(0, Number(invoice.taxRate) || 0) : 0;
    const taxAmount = round(subtotal * (taxRate / 100));
    const totalAmount = round(subtotal + taxAmount);

    // Only count actual recorded Income transactions linked to this invoice
    const allIncome = SVW.Storage.getAll('income');
    const amountPaid = round(
      allIncome
        .filter((inc) => inc.invoiceId === invoice.id)
        .reduce((sum, inc) => sum + (Number(inc.amount) || 0), 0)
    );

    const remainingBalance = round(Math.max(0, totalAmount - amountPaid));
    let status = 'Unpaid';
    if (amountPaid > 0 && remainingBalance <= 0.01) {
      status = 'Paid';
    } else if (amountPaid > 0) {
      status = 'Partially Paid';
    }

    return {
      subtotal,
      taxAmount,
      totalAmount,
      amountPaid,
      remainingBalance,
      status
    };
  }

  function calcCustomerMetrics(customerId) {
    const jobs = SVW.Storage.getAll('jobs').filter((j) => j.customerId === customerId);
    const invoices = SVW.Storage.getAll('invoices').filter((inv) => inv.customerId === customerId);
    const payments = SVW.Storage.getAll('income').filter((inc) => inc.customerId === customerId);
    const sites = SVW.Storage.getAll('sites').filter((s) => s.customerId === customerId);

    const invoicedTotal = round(
      invoices.reduce((sum, inv) => sum + calcInvoiceMetrics(inv).totalAmount, 0)
    );
    const paymentsReceived = round(
      payments.reduce((sum, inc) => sum + (Number(inc.amount) || 0), 0)
    );
    const outstandingBalance = round(Math.max(0, invoicedTotal - paymentsReceived));
    const advanceCredit = round(Math.max(0, paymentsReceived - invoicedTotal));

    const totalJobValue = round(
      jobs.reduce((sum, j) => sum + calcJobMetrics(j).jobRevenue, 0)
    );

    return {
      jobCount: jobs.length,
      siteCount: sites.length,
      invoiceCount: invoices.length,
      invoicedTotal,
      paymentsReceived,
      outstandingBalance,
      advanceCredit,
      totalJobValue
    };
  }

  function calcSupplierMetrics(supplierId) {
    const supplier = SVW.Storage.getById('suppliers', supplierId);
    const opening = supplier ? Math.max(0, Number(supplier.openingBalance) || 0) : 0;

    const logs = SVW.Storage.getAll('inventoryLogs').filter(
      (l) => l.supplierId === supplierId && l.type === 'Stock In'
    );
    const stockPurchases = round(
      logs.reduce((sum, l) => sum + (Number(l.totalValue) || 0), 0)
    );

    const totalPurchaseAmount = round(opening + stockPurchases);

    const paidExpenses = SVW.Storage.getAll('expenses').filter((e) => e.supplierId === supplierId);
    const totalPaid = round(
      paidExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
    );

    const outstandingPayment = round(Math.max(0, totalPurchaseAmount - totalPaid));

    return {
      purchaseCount: logs.length,
      totalPurchaseAmount,
      totalPaid,
      outstandingPayment
    };
  }

  function calcInventoryValue() {
    const items = SVW.Storage.getAll('inventory');
    let purchaseVal = 0;
    let sellingVal = 0;
    let lowStockCount = 0;
    items.forEach((item) => {
      const qty = Math.max(0, Number(item.quantity) || 0);
      purchaseVal += qty * (Number(item.purchasePrice) || 0);
      sellingVal += qty * (Number(item.sellingPrice) || 0);
      if (qty <= (Number(item.minStockLevel) || 0)) {
        lowStockCount++;
      }
    });
    return {
      totalItems: items.length,
      purchaseValue: round(purchaseVal),
      sellingValue: round(sellingVal),
      lowStockCount
    };
  }

  function calcBusinessSummary(dateFrom, dateTo) {
    const customers = SVW.Storage.getAll('customers');
    const allJobs = SVW.Storage.getAll('jobs');
    const filteredJobs = allJobs.filter((j) => inDateRange(j.jobDate, dateFrom, dateTo));

    const completedJobs = filteredJobs.filter((j) => j.status === 'Completed').length;
    const ongoingJobs = filteredJobs.filter((j) => j.status === 'In Progress').length;
    const pendingJobs = filteredJobs.filter((j) =>
      ['Enquiry', 'Quotation Sent', 'Scheduled'].includes(j.status)
    ).length;
    const cancelledJobs = filteredJobs.filter((j) => j.status === 'Cancelled').length;

    const filteredIncome = SVW.Storage.getAll('income').filter((i) =>
      inDateRange(i.date, dateFrom, dateTo)
    );
    const filteredExpenses = SVW.Storage.getAll('expenses').filter((e) =>
      inDateRange(e.date, dateFrom, dateTo)
    );

    const totalRevenue = round(
      filteredIncome.reduce((sum, i) => sum + (Number(i.amount) || 0), 0)
    );
    const totalExpenses = round(
      filteredExpenses.reduce((sum, e) => sum + (Number(e.amount) || 0), 0)
    );
    const netProfit = round(totalRevenue - totalExpenses);

    // Pending customer payments across all invoices (optionally filtered by invoice date if needed,
    // but receivables are normally current outstanding across invoices)
    const allInvoices = SVW.Storage.getAll('invoices');
    const pendingCustomerPayments = round(
      allInvoices.reduce((sum, inv) => sum + calcInvoiceMetrics(inv).remainingBalance, 0)
    );

    const invStats = calcInventoryValue();

    return {
      totalCustomers: customers.length,
      totalJobs: filteredJobs.length,
      completedJobs,
      ongoingJobs,
      pendingJobs,
      cancelledJobs,
      totalRevenue,
      totalExpenses,
      netProfit,
      pendingCustomerPayments,
      totalInventoryValue: invStats.purchaseValue,
      lowStockCount: invStats.lowStockCount
    };
  }

  SVW.Calc = {
    round,
    inDateRange,
    calcDrillingCost,
    calcJobMetrics,
    calcInvoiceMetrics,
    calcCustomerMetrics,
    calcSupplierMetrics,
    calcInventoryValue,
    calcBusinessSummary
  };
})(window);
