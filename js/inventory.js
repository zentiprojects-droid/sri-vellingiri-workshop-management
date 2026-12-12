/* ==========================================================================
   js/inventory.js
   Pipe Inventory Management: Categories, Stock In/Out, Authorized Adjustment,
   Low Stock Alerts, History Log, and Negative Stock Prevention
   ========================================================================== */

(function (global) {
  'use strict';

  const SVW = (global.SVW = global.SVW || {});
  const CATEGORIES = [
    'PVC Pipes',
    'Casing Pipes',
    'Borewell Pipes',
    'GI Pipes',
    'HDPE Pipes',
    'Pump Accessories',
    'Couplings',
    'Pipe Fittings',
    'Other Materials'
  ];
  const UNITS = ['Piece', 'Feet', 'Meter', 'Set', 'Kg'];

  let state = { tab: 'stock', query: '', category: '', lowStockOnly: false };

  function render() {
    const root = document.getElementById('main-content');
    const UI = SVW.UI;
    const invStats = SVW.Calc.calcInventoryValue();
    let list = SVW.Storage.getAll('inventory');

    if (state.query) {
      const q = state.query.toLowerCase();
      list = list.filter(
        (p) =>
          p.id.toLowerCase().includes(q) ||
          p.name.toLowerCase().includes(q) ||
          (p.pipeMaterial && p.pipeMaterial.toLowerCase().includes(q)) ||
          (p.diameterSize && p.diameterSize.toLowerCase().includes(q))
      );
    }
    if (state.category) {
      list = list.filter((p) => p.category === state.category);
    }
    if (state.lowStockOnly) {
      list = list.filter((p) => (Number(p.quantity) || 0) <= (Number(p.minStockLevel) || 0));
    }

    const logs = SVW.Storage.getAll('inventoryLogs');

    root.innerHTML =
      '<div class="module-header">' +
      '<div>' +
      '<h1 class="module-title">Pipe &amp; Material Inventory</h1>' +
      '<p class="module-subtitle">Manage casing pipes, column pipes, fittings, low-stock alerts &amp; movement history</p>' +
      '</div>' +
      '<div class="module-actions">' +
      '<button class="btn btn-secondary" id="inv-stock-in-btn">' + UI.icon('arrowDownCircle') + 'Stock In</button>' +
      '<button class="btn btn-secondary" id="inv-stock-out-btn">' + UI.icon('arrowUpCircle') + 'Stock Out</button>' +
      '<button class="btn btn-primary" id="inv-add-btn">' + UI.icon('plus') + 'Add Product</button>' +
      '</div>' +
      '</div>' +
      '<div class="summary-strip">' +
      '<div class="summary-pill"><div class="summary-pill-label">Total Products</div><div class="summary-pill-value">' + invStats.totalItems + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Stock Value (Cost)</div><div class="summary-pill-value">' + UI.formatCurrency(invStats.purchaseValue) + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Stock Value (Selling)</div><div class="summary-pill-value" style="color:var(--accent-primary);">' + UI.formatCurrency(invStats.sellingValue) + '</div></div>' +
      '<div class="summary-pill"><div class="summary-pill-label">Low Stock Alerts</div><div class="summary-pill-value" style="color:' + (invStats.lowStockCount > 0 ? 'var(--danger)' : 'var(--success)') + ';">' + invStats.lowStockCount + '</div></div>' +
      '</div>' +
      '<div class="tabs">' +
      '<button class="tab-btn ' + (state.tab === 'stock' ? 'active' : '') + '" data-inv-tab="stock">Current Stock (' + SVW.Storage.getAll('inventory').length + ')</button>' +
      '<button class="tab-btn ' + (state.tab === 'history' ? 'active' : '') + '" data-inv-tab="history">Inventory History (' + logs.length + ')</button>' +
      '</div>' +
      (state.tab === 'stock' ? renderStockTab(list, UI) : renderHistoryTab(logs, UI));

    bindEvents();
  }

  function renderStockTab(list, UI) {
    return (
      '<div class="card">' +
      '<div class="toolbar">' +
      '<div class="toolbar-group">' +
      '<div class="search-input-wrap">' + UI.icon('search') + '<input type="text" class="form-control" id="inv-search" placeholder="Search product, size, material..." value="' + UI.esc(state.query) + '" /></div>' +
      '<select class="form-control" id="inv-cat-filter" style="width:180px;">' +
      '<option value="">All Categories</option>' +
      CATEGORIES.map((c) => '<option value="' + c + '"' + (state.category === c ? ' selected' : '') + '>' + c + '</option>').join('') +
      '</select>' +
      '<label style="display:inline-flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;cursor:pointer;">' +
      '<input type="checkbox" id="inv-low-only"' + (state.lowStockOnly ? ' checked' : '') + ' /> Low Stock Only' +
      '</label>' +
      '</div>' +
      '<span style="font-size:12.5px;color:var(--text-secondary);">' + list.length + ' item(s)</span>' +
      '</div>' +
      (list.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>ID</th><th>Product Name &amp; Specs</th><th>Category</th><th class="text-right">Available Qty</th><th class="text-right">Min Level</th><th class="text-right">Buy Price</th><th class="text-right">Sell Price</th><th>Supplier</th><th class="text-right">Actions</th>' +
          '</tr></thead><tbody>' +
          list
            .map((p) => {
              const sup = SVW.Storage.getById('suppliers', p.supplierId);
              const isLow = (Number(p.quantity) || 0) <= (Number(p.minStockLevel) || 0);
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(p.id) + '</td>' +
                '<td><strong>' + UI.esc(p.name) + '</strong><div style="font-size:12px;color:var(--text-secondary);">' + UI.esc([p.pipeMaterial, p.diameterSize, p.lengthPerPiece ? p.lengthPerPiece + ' len' : ''].filter(Boolean).join(' • ')) + '</div></td>' +
                '<td><span class="badge badge-neutral">' + UI.esc(p.category) + '</span></td>' +
                '<td class="text-right"><span class="badge ' + (isLow ? 'badge-danger' : 'badge-success') + '">' + p.quantity + ' ' + UI.esc(p.unit) + '</span></td>' +
                '<td class="text-right">' + p.minStockLevel + ' ' + UI.esc(p.unit) + '</td>' +
                '<td class="text-right">' + UI.formatCurrency(p.purchasePrice) + '</td>' +
                '<td class="text-right">' + UI.formatCurrency(p.sellingPrice) + '</td>' +
                '<td>' + UI.esc(sup ? sup.name : '—') + '</td>' +
                '<td class="text-right"><div class="row-actions">' +
                '<button class="btn btn-xs btn-secondary" data-stock-in="' + UI.esc(p.id) + '" title="Stock In">+In</button>' +
                '<button class="btn btn-xs btn-secondary" data-stock-out="' + UI.esc(p.id) + '" title="Stock Out">-Out</button>' +
                '<button class="btn btn-xs btn-secondary" data-edit-inv="' + UI.esc(p.id) + '" title="Edit">' + UI.icon('edit') + '</button>' +
                '<button class="btn btn-xs btn-secondary" data-del-inv="' + UI.esc(p.id) + '" title="Delete">' + UI.icon('trash') + '</button>' +
                '</div></td></tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('layers', 'No inventory items found', 'Add pipes, casing, couplings, or accessories to track stock.', '<button class="btn btn-primary" id="inv-empty-add">Add Product</button>')) +
      '</div>'
    );
  }

  function renderHistoryTab(logs, UI) {
    return (
      '<div class="card">' +
      (logs.length
        ? '<div class="table-responsive"><table class="data-table"><thead><tr>' +
          '<th>Log ID</th><th>Date</th><th>Product</th><th>Type</th><th class="text-right">Delta</th><th class="text-right">New Qty</th><th class="text-right">Value</th><th>Reference / Reason</th>' +
          '</tr></thead><tbody>' +
          logs
            .map((l) => {
              const prod = SVW.Storage.getById('inventory', l.productId);
              const badgeCls = l.type === 'Stock In' ? 'badge-success' : l.type === 'Adjustment' ? 'badge-warning' : 'badge-info';
              return (
                '<tr>' +
                '<td class="mono">' + UI.esc(l.id) + '</td>' +
                '<td>' + UI.formatDate(l.date) + '</td>' +
                '<td><strong>' + UI.esc(prod ? prod.name : l.productId) + '</strong></td>' +
                '<td><span class="badge ' + badgeCls + '">' + UI.esc(l.type) + '</span></td>' +
                '<td class="text-right"><strong style="color:' + (l.quantityDelta >= 0 ? 'var(--success)' : 'var(--danger)') + ';">' + (l.quantityDelta >= 0 ? '+' : '') + l.quantityDelta + '</strong></td>' +
                '<td class="text-right">' + l.newQty + '</td>' +
                '<td class="text-right">' + UI.formatCurrency(l.totalValue) + '</td>' +
                '<td>' + UI.esc(l.reason || '—') + (l.authorizedBy ? ' <span style="font-size:11.5px;color:var(--text-secondary);">(' + UI.esc(l.authorizedBy) + ')</span>' : '') + '</td>' +
                '</tr>'
              );
            })
            .join('') +
          '</tbody></table></div>'
        : UI.emptyState('layers', 'No inventory movements yet', 'Stock In, Stock Out, and Borewell Job material deductions appear here.')) +
      '</div>'
    );
  }

  function bindEvents() {
    document.getElementById('inv-add-btn').onclick = () => openForm();
    document.getElementById('inv-stock-in-btn').onclick = () => openStockModal(null, 'Stock In');
    document.getElementById('inv-stock-out-btn').onclick = () => openStockModal(null, 'Stock Out');

    document.querySelectorAll('[data-inv-tab]').forEach((b) => {
      b.onclick = () => {
        state.tab = b.getAttribute('data-inv-tab');
        render();
      };
    });

    const emptyBtn = document.getElementById('inv-empty-add');
    if (emptyBtn) emptyBtn.onclick = () => openForm();

    const searchEl = document.getElementById('inv-search');
    if (searchEl) {
      searchEl.oninput = () => {
        state.query = searchEl.value;
        render();
        const ref = document.getElementById('inv-search');
        ref.focus();
        ref.setSelectionRange(ref.value.length, ref.value.length);
      };
    }

    const catEl = document.getElementById('inv-cat-filter');
    if (catEl) {
      catEl.onchange = () => {
        state.category = catEl.value;
        render();
      };
    }

    const lowEl = document.getElementById('inv-low-only');
    if (lowEl) {
      lowEl.onchange = () => {
        state.lowStockOnly = lowEl.checked;
        render();
      };
    }

    document.querySelectorAll('[data-stock-in]').forEach((b) => {
      b.onclick = () => openStockModal(b.getAttribute('data-stock-in'), 'Stock In');
    });
    document.querySelectorAll('[data-stock-out]').forEach((b) => {
      b.onclick = () => openStockModal(b.getAttribute('data-stock-out'), 'Stock Out');
    });
    document.querySelectorAll('[data-edit-inv]').forEach((b) => {
      b.onclick = () => openForm(b.getAttribute('data-edit-inv'));
    });
    document.querySelectorAll('[data-del-inv]').forEach((b) => {
      b.onclick = () => {
        SVW.UI.confirmDialog('Delete Product', 'Remove this product from inventory?', () => {
          SVW.Storage.remove('inventory', b.getAttribute('data-del-inv'));
          SVW.UI.toast('Product removed.', 'success');
          SVW.App.refreshCurrentView();
        });
      };
    });
  }

  function openForm(productId) {
    const UI = SVW.UI;
    const existing = productId ? SVW.Storage.getById('inventory', productId) : null;
    const suppliers = SVW.Storage.getAll('suppliers');
    const defaultMin = SVW.Storage.getSettings().lowStockThreshold || 10;

    UI.openModal({
      title: existing ? 'Edit Product (' + existing.id + ')' : 'Add Inventory Product',
      size: 'lg',
      body:
        '<form id="inv-form" class="form-grid-3">' +
        '<div class="form-group span-2"><label class="form-label">Product Name <span class="req">*</span></label><input type="text" class="form-control" name="name" required value="' + UI.esc(existing ? existing.name : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Category</label><select class="form-control" name="category">' +
        CATEGORIES.map((c) => '<option value="' + c + '"' + ((existing ? existing.category : 'PVC Pipes') === c ? ' selected' : '') + '>' + c + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Pipe Material</label><input type="text" class="form-control" name="pipeMaterial" placeholder="e.g. uPVC, HDPE, GI" value="' + UI.esc(existing ? existing.pipeMaterial : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Diameter / Size</label><input type="text" class="form-control" name="diameterSize" placeholder="e.g. 7 inch" value="' + UI.esc(existing ? existing.diameterSize : '') + '" /></div>' +
        '<div class="form-group"><label class="form-label">Length per Piece</label><input type="number" step="0.01" min="0" class="form-control" name="lengthPerPiece" value="' + UI.esc(existing ? existing.lengthPerPiece : 20) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Unit</label><select class="form-control" name="unit">' +
        UNITS.map((u) => '<option value="' + u + '"' + ((existing ? existing.unit : 'Feet') === u ? ' selected' : '') + '>' + u + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Available Quantity</label><input type="number" step="0.01" min="0" class="form-control" name="quantity" value="' + UI.esc(existing ? existing.quantity : 0) + '"' + (existing ? ' readonly title="Use Stock In / Stock Out to change quantity"' : '') + ' /></div>' +
        '<div class="form-group"><label class="form-label">Minimum Stock Level</label><input type="number" step="0.01" min="0" class="form-control" name="minStockLevel" value="' + UI.esc(existing ? existing.minStockLevel : defaultMin) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Purchase Price (₹)</label><input type="number" step="0.01" min="0" class="form-control" name="purchasePrice" value="' + UI.esc(existing ? existing.purchasePrice : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Selling Price (₹)</label><input type="number" step="0.01" min="0" class="form-control" name="sellingPrice" value="' + UI.esc(existing ? existing.sellingPrice : 0) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Primary Supplier</label><select class="form-control" name="supplierId">' +
        '<option value="">-- Select Supplier --</option>' +
        suppliers.map((s) => '<option value="' + UI.esc(s.id) + '"' + ((existing ? existing.supplierId : '') === s.id ? ' selected' : '') + '>' + UI.esc(s.name) + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Purchase Date</label><input type="date" class="form-control" name="purchaseDate" value="' + UI.esc(existing ? existing.purchaseDate : UI.todayISO()) + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Notes</label><input type="text" class="form-control" name="notes" value="' + UI.esc(existing ? existing.notes : '') + '" /></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="inv-cancel-btn">Cancel</button>' +
        '<button type="submit" form="inv-form" class="btn btn-primary">' + (existing ? 'Update Product' : 'Save Product') + '</button>',
      onOpen: () => {
        document.getElementById('inv-cancel-btn').onclick = UI.closeModal;
        document.getElementById('inv-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const payload = {
            name: String(fd.get('name') || '').trim(),
            category: fd.get('category'),
            pipeMaterial: String(fd.get('pipeMaterial') || '').trim(),
            diameterSize: String(fd.get('diameterSize') || '').trim(),
            lengthPerPiece: Number(fd.get('lengthPerPiece')) || 0,
            unit: fd.get('unit'),
            quantity: Math.max(0, Number(fd.get('quantity')) || 0),
            minStockLevel: Math.max(0, Number(fd.get('minStockLevel')) || 0),
            purchasePrice: Math.max(0, Number(fd.get('purchasePrice')) || 0),
            sellingPrice: Math.max(0, Number(fd.get('sellingPrice')) || 0),
            supplierId: fd.get('supplierId') || '',
            purchaseDate: fd.get('purchaseDate') || UI.todayISO(),
            notes: String(fd.get('notes') || '').trim()
          };
          if (!payload.name) {
            UI.toast('Product Name is required.', 'warning');
            return;
          }
          if (existing) {
            delete payload.quantity; // preserve controlled stock movements
            SVW.Storage.update('inventory', existing.id, payload);
            UI.toast('Product updated.', 'success');
          } else {
            const saved = SVW.Storage.create('inventory', payload);
            if (saved.quantity > 0) {
              SVW.Storage.create('inventoryLogs', {
                productId: saved.id,
                date: payload.purchaseDate,
                type: 'Stock In',
                quantityDelta: saved.quantity,
                previousQty: 0,
                newQty: saved.quantity,
                unitCost: payload.purchasePrice,
                totalValue: SVW.Calc.round(saved.quantity * payload.purchasePrice),
                supplierId: payload.supplierId,
                jobId: '',
                authorizedBy: SVW.Storage.getSettings().activeUser.name,
                reason: 'Opening stock added on product creation'
              });
            }
            UI.toast('Product ' + saved.id + ' added.', 'success');
          }
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  function openStockModal(productId, initialType) {
    const UI = SVW.UI;
    const products = SVW.Storage.getAll('inventory');
    const suppliers = SVW.Storage.getAll('suppliers');
    const mode = initialType || 'Stock In';

    UI.openModal({
      title: 'Inventory Stock Movement',
      body:
        '<form id="stock-move-form" class="form-grid">' +
        '<div class="form-group"><label class="form-label">Movement Type</label><select class="form-control" name="type" id="sm-type">' +
        '<option value="Stock In"' + (mode === 'Stock In' ? ' selected' : '') + '>Stock In (Purchase / Return)</option>' +
        '<option value="Stock Out"' + (mode === 'Stock Out' ? ' selected' : '') + '>Stock Out (Manual Issue / Sale)</option>' +
        '<option value="Adjustment"' + (mode === 'Adjustment' ? ' selected' : '') + '>Authorized Stock Adjustment</option>' +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Date</label><input type="date" class="form-control" name="date" value="' + UI.todayISO() + '" /></div>' +
        '<div class="form-group span-2"><label class="form-label">Product <span class="req">*</span></label><select class="form-control" name="productId" id="sm-prod" required>' +
        '<option value="">-- Select Product --</option>' +
        products.map((p) => '<option value="' + UI.esc(p.id) + '"' + (p.id === productId ? ' selected' : '') + '>' + UI.esc(p.name) + ' (Avail: ' + p.quantity + ' ' + UI.esc(p.unit) + ')</option>').join('') +
        '</select></div>' +
        '<div class="form-group"><label class="form-label">Quantity <span class="req">*</span></label><input type="number" step="0.01" min="0.01" class="form-control" name="qty" id="sm-qty" required /></div>' +
        '<div class="form-group" id="sm-cost-wrap"><label class="form-label">Unit Purchase Price (₹)</label><input type="number" step="0.01" min="0" class="form-control" name="unitCost" id="sm-unit-cost" value="0" /></div>' +
        '<div class="form-group" id="sm-sup-wrap"><label class="form-label">Supplier (For Stock In)</label><select class="form-control" name="supplierId" id="sm-sup">' +
        '<option value="">-- Optional Supplier --</option>' +
        suppliers.map((s) => '<option value="' + UI.esc(s.id) + '">' + UI.esc(s.name) + '</option>').join('') +
        '</select></div>' +
        '<div class="form-group" id="sm-paid-wrap"><label class="form-label">Amount Paid Now to Supplier (₹)</label><input type="number" step="0.01" min="0" class="form-control" name="paidNow" id="sm-paid" value="0" /><span class="form-hint">If &gt; 0, logs a Pipe Purchase expense automatically</span></div>' +
        '<div class="form-group span-2" id="sm-adj-wrap" style="display:none;"><label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:600;color:var(--danger);"><input type="checkbox" id="sm-allow-neg" name="allowNegative" /> Authorize negative stock override (requires manager sign-off)</label></div>' +
        '<div class="form-group"><label class="form-label">Authorized By</label><input type="text" class="form-control" name="authorizedBy" value="' + UI.esc(SVW.Storage.getSettings().activeUser.name) + '" /></div>' +
        '<div class="form-group"><label class="form-label">Reason / Bill Ref</label><input type="text" class="form-control" name="reason" placeholder="Invoice #, damage note, etc." /></div>' +
        '</form>',
      footer:
        '<button type="button" class="btn btn-secondary" id="sm-cancel">Cancel</button>' +
        '<button type="submit" form="stock-move-form" class="btn btn-primary">Apply Stock Update</button>',
      onOpen: () => {
        const typeEl = document.getElementById('sm-type');
        const prodEl = document.getElementById('sm-prod');
        const syncVisibility = () => {
          const isIn = typeEl.value === 'Stock In';
          const isAdj = typeEl.value === 'Adjustment';
          document.getElementById('sm-sup-wrap').style.display = isIn ? 'flex' : 'none';
          document.getElementById('sm-paid-wrap').style.display = isIn ? 'flex' : 'none';
          document.getElementById('sm-cost-wrap').style.display = isIn ? 'flex' : 'none';
          document.getElementById('sm-adj-wrap').style.display = isAdj ? 'flex' : 'none';
        };
        const syncProdCost = () => {
          const p = SVW.Storage.getById('inventory', prodEl.value);
          if (p) {
            document.getElementById('sm-unit-cost').value = p.purchasePrice || 0;
            if (p.supplierId) document.getElementById('sm-sup').value = p.supplierId;
          }
        };
        typeEl.onchange = syncVisibility;
        prodEl.onchange = syncProdCost;
        syncVisibility();
        syncProdCost();

        document.getElementById('sm-cancel').onclick = UI.closeModal;
        document.getElementById('stock-move-form').onsubmit = (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const type = fd.get('type');
          const pId = fd.get('productId');
          const qty = Number(fd.get('qty')) || 0;
          const prod = SVW.Storage.getById('inventory', pId);
          if (!prod || qty <= 0) {
            UI.toast('Select a valid product and positive quantity.', 'warning');
            return;
          }

          const prevQty = Number(prod.quantity) || 0;
          const delta = type === 'Stock In' ? qty : -qty;
          const newQty = SVW.Calc.round(prevQty + delta);
          const allowNeg = type === 'Adjustment' && document.getElementById('sm-allow-neg').checked;

          if (newQty < 0 && !allowNeg) {
            UI.toast('Blocked: Available stock is ' + prevQty + ' ' + prod.unit + '. Negative stock requires an authorized adjustment.', 'danger');
            return;
          }

          const unitCost = type === 'Stock In' ? Math.max(0, Number(fd.get('unitCost')) || prod.purchasePrice) : Number(prod.purchasePrice) || 0;
          const totalVal = SVW.Calc.round(qty * unitCost);
          const supId = type === 'Stock In' ? fd.get('supplierId') || '' : '';
          const authBy = String(fd.get('authorizedBy') || '').trim();
          const reason = String(fd.get('reason') || '').trim() || type;

          if (type === 'Adjustment' && !authBy) {
            UI.toast('Authorized By name is required for adjustments.', 'warning');
            return;
          }

          SVW.Storage.update('inventory', prod.id, {
            quantity: newQty,
            purchasePrice: type === 'Stock In' && unitCost > 0 ? unitCost : prod.purchasePrice,
            purchaseDate: type === 'Stock In' ? fd.get('date') : prod.purchaseDate
          });

          const log = SVW.Storage.create('inventoryLogs', {
            productId: prod.id,
            date: fd.get('date') || UI.todayISO(),
            type,
            quantityDelta: delta,
            previousQty: prevQty,
            newQty,
            unitCost,
            totalValue: totalVal,
            supplierId: supId,
            jobId: '',
            authorizedBy: authBy,
            reason
          });

          const paidNow = type === 'Stock In' ? Math.max(0, Number(fd.get('paidNow')) || 0) : 0;
          if (type === 'Stock In' && paidNow > 0) {
            SVW.Storage.create('expenses', {
              category: 'Pipe Purchases',
              jobId: '',
              supplierId: supId,
              equipmentId: '',
              inventoryLogId: log.id,
              amount: paidNow,
              date: fd.get('date') || UI.todayISO(),
              method: 'Bank Transfer',
              receiptRef: reason,
              description: 'Stock purchase: ' + qty + ' ' + prod.unit + ' of ' + prod.name
            });
          }

          UI.toast('Inventory updated (' + prod.name + ': ' + newQty + ' ' + prod.unit + ').', 'success');
          UI.closeModal();
          SVW.App.refreshCurrentView();
        };
      }
    });
  }

  SVW.Inventory = {
    render,
    openForm,
    openStockModal
  };
})(window);
