'use strict';
(function () {
  var CLIENTS_KEY = 'cps_ar_clients';
  var INVOICES_KEY = 'cps_ar_invoices';

  function loadClients() { try { return JSON.parse(localStorage.getItem(CLIENTS_KEY) || '[]'); } catch (e) { return []; } }
  function saveClients(c) { localStorage.setItem(CLIENTS_KEY, JSON.stringify(c)); }
  function loadInvoices() { try { return JSON.parse(localStorage.getItem(INVOICES_KEY) || '[]'); } catch (e) { return []; } }
  function saveInvoices(i) { localStorage.setItem(INVOICES_KEY, JSON.stringify(i)); }
  function uid() { return 'id_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 8); }
  function money(n) { return '$' + (Number(n) || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
  function toast(msg) {
    var t = document.getElementById('toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(t._timer);
    t._timer = setTimeout(function () { t.classList.remove('show'); }, 2400);
  }

  function invoiceTotal(inv) {
    var t = 0; (inv.items || []).forEach(function (it) { t += (Number(it.qty)||0)*(Number(it.price)||0); }); return t;
  }

  function el(id) { return document.getElementById(id); }

  var editingInvoiceId = null;

  function renderAR() {
    var invoices = loadInvoices().sort(function (a, b) { return (b.createdAt || '').localeCompare(a.createdAt || ''); });
    var body = el('ar-invoices-body');
    var empty = el('ar-empty');
    var table = el('ar-invoices-table');
    if (!body) return;
    body.innerHTML = '';
    if (!invoices.length) {
      if (empty) empty.classList.remove('hidden');
      if (table) table.classList.add('hidden');
    } else {
      if (empty) empty.classList.add('hidden');
      if (table) table.classList.remove('hidden');
    }
    var openTotal = 0;
    invoices.forEach(function (inv) {
      var tot = invoiceTotal(inv);
      if (inv.status !== 'paid') openTotal += tot;
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + esc(inv.number || '') + '</td>' +
        '<td>' + esc(inv.clientName || '') + '</td>' +
        '<td>' + esc(inv.issued || '') + '</td>' +
        '<td>' + esc(inv.due || '') + '</td>' +
        '<td class="num">' + money(tot) + '</td>' +
        '<td><span class="status-pill ' + (inv.status === 'paid' ? 'paid' : 'open') + '">' + (inv.status === 'paid' ? 'Paid' : 'Open') + '</span></td>' +
        '<td class="actions">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="edit" data-id="' + inv.id + '">Edit</button> ' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="toggle" data-id="' + inv.id + '">' + (inv.status === 'paid' ? 'Mark unpaid' : 'Mark paid') + '</button> ' +
          '<button type="button" class="btn btn-ghost btn-sm danger" data-action="delete" data-id="' + inv.id + '">Delete</button>' +
        '</td>';
      body.appendChild(tr);
    });
    var summary = el('ar-summary');
    if (summary) {
      var openCount = invoices.filter(function (i) { return i.status !== 'paid'; }).length;
      summary.innerHTML = '<div class="prod-kpis">' +
        '<div class="prod-card"><div class="label">Open invoices</div><div class="value">' + openCount + '</div></div>' +
        '<div class="prod-card"><div class="label">Open balance</div><div class="value">' + money(openTotal) + '</div></div>' +
        '<div class="prod-card"><div class="label">Total invoices</div><div class="value">' + invoices.length + '</div></div>' +
        '</div>';
    }
    body.querySelectorAll('button[data-action]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-id');
        var action = btn.getAttribute('data-action');
        if (action === 'edit') openInvoiceEditor(id);
        else if (action === 'toggle') togglePaid(id);
        else if (action === 'delete') deleteInvoice(id);
      });
    });
  }

  function togglePaid(id) {
    var invoices = loadInvoices();
    var inv = invoices.find(function (i) { return i.id === id; });
    if (!inv) return;
    inv.status = (inv.status === 'paid') ? 'open' : 'paid';
    saveInvoices(invoices);
    renderAR();
    toast(inv.status === 'paid' ? 'Marked paid.' : 'Marked unpaid.');
  }

  function deleteInvoice(id) {
    if (!confirm('Delete this invoice?')) return;
    var invoices = loadInvoices().filter(function (i) { return i.id !== id; });
    saveInvoices(invoices);
    renderAR();
    toast('Invoice deleted.');
  }

  function populateClientSelect(selectedId) {
    var sel = el('inv-client');
    if (!sel) return;
    var clients = loadClients();
    sel.innerHTML = '';
    var placeholder = document.createElement('option');
    placeholder.value = '';
    placeholder.textContent = '-- select client --';
    sel.appendChild(placeholder);
    clients.forEach(function (c) {
      var opt = document.createElement('option');
      opt.value = c.id;
      opt.textContent = c.name;
      if (selectedId && c.id === selectedId) opt.selected = true;
      sel.appendChild(opt);
    });
    var addOpt = document.createElement('option');
    addOpt.value = '__new__';
    addOpt.textContent = '+ Add new client…';
    sel.appendChild(addOpt);
  }

  function onClientChange() {
    var sel = el('inv-client');
    if (!sel) return;
    if (sel.value === '__new__') {
      openClientEditor();
      sel.value = '';
      return;
    }
    var clients = loadClients();
    var c = clients.find(function (x) { return x.id === sel.value; });
    if (c) {
      if (el('inv-billing')) el('inv-billing').value = c.billing || '';
      if (el('inv-shipping')) el('inv-shipping').value = c.shipping || '';
    }
  }

  function openClientEditor() {
    var form = el('client-form');
    if (form) form.reset();
    var m = el('client-modal');
    if (m) m.classList.remove('hidden');
  }

  function closeClientEditor() {
    var m = el('client-modal');
    if (m) m.classList.add('hidden');
  }

  function openInvoiceEditor(id) {
    editingInvoiceId = id;
    var form = el('ar-invoice-form');
    if (form) form.reset();
    var itemsBody = el('inv-items-body');
    if (itemsBody) itemsBody.innerHTML = '';
    var totalEl = el('inv-total');
    if (totalEl) totalEl.textContent = '$0.00';

    if (id) {
      var inv = loadInvoices().find(function (i) { return i.id === id; });
      if (inv) {
        if (el('inv-number')) el('inv-number').value = inv.number || '';
        if (el('inv-issued')) el('inv-issued').value = inv.issued || '';
        if (el('inv-due')) el('inv-due').value = inv.due || '';
        if (el('inv-billing')) el('inv-billing').value = inv.billing || '';
        if (el('inv-shipping')) el('inv-shipping').value = inv.shipping || '';
        if (el('inv-notes')) el('inv-notes').value = inv.notes || '';
        if (el('inv-terms')) el('inv-terms').value = inv.terms || '';
        populateClientSelect(inv.clientId);
        (inv.items || []).forEach(function (it) { addItemRow(it.desc, it.qty, it.price); });
        recalcTotal();
      }
    } else {
      var invoices = loadInvoices();
      var nextNum = invoices.length + 1;
      if (el('inv-number')) el('inv-number').value = 'INV-' + String(nextNum).padStart(4, '0');
      var today = new Date().toISOString().slice(0, 10);
      if (el('inv-issued')) el('inv-issued').value = today;
      var d = new Date(); d.setDate(d.getDate() + 30);
      if (el('inv-due')) el('inv-due').value = d.toISOString().slice(0, 10);
      if (el('inv-terms')) el('inv-terms').value = 'Net 30. Payment due by the due date above.';
      populateClientSelect(null);
      addItemRow('', 1, 0);
    }
    var modal = el('ar-modal');
    if (modal) modal.classList.remove('hidden');
  }

  function closeInvoiceEditor() {
    var modal = el('ar-modal');
    if (modal) modal.classList.add('hidden');
    editingInvoiceId = null;
  }

  function addItemRow(desc, qty, price) {
    var tbody = el('inv-items-body');
    if (!tbody) return;
    var tr = document.createElement('tr');
    tr.innerHTML =
      '<td><input type="text" class="item-desc" value="' + esc(desc || '') + '" placeholder="Description"></td>' +
      '<td class="num"><input type="number" class="item-qty" min="0" step="1" value="' + (qty != null ? qty : 1) + '"></td>' +
      '<td class="num"><input type="number" class="item-price" min="0" step="0.01" value="' + (price != null ? price : 0) + '"></td>' +
      '<td class="num item-line">$0.00</td>' +
      '<td><button type="button" class="btn btn-ghost btn-sm danger item-remove">Remove</button></td>';
    tbody.appendChild(tr);
    tr.querySelectorAll('input').forEach(function (inp) { inp.addEventListener('input', recalcTotal); });
    var rm = tr.querySelector('.item-remove');
    if (rm) rm.addEventListener('click', function () { tr.remove(); recalcTotal(); });
    recalcTotal();
  }

  function recalcTotal() {
    var tbody = el('inv-items-body');
    if (!tbody) return;
    var rows = tbody.querySelectorAll('tr');
    var total = 0;
    rows.forEach(function (tr) {
      var qty = Number(tr.querySelector('.item-qty').value) || 0;
      var price = Number(tr.querySelector('.item-price').value) || 0;
      var line = qty * price;
      total += line;
      var lineEl = tr.querySelector('.item-line');
      if (lineEl) lineEl.textContent = money(line);
    });
    var tot = el('inv-total');
    if (tot) tot.textContent = money(total);
  }

  function collectInvoice() {
    var items = [];
    var tbody = el('inv-items-body');
    if (tbody) {
      tbody.querySelectorAll('tr').forEach(function (tr) {
        items.push({
          desc: tr.querySelector('.item-desc').value.trim(),
          qty: Number(tr.querySelector('.item-qty').value) || 0,
          price: Number(tr.querySelector('.item-price').value) || 0
        });
      });
    }
    var sel = el('inv-client');
    var clientId = sel ? sel.value : '';
    var clientName = '';
    if (clientId && clientId !== '__new__') {
      var c = loadClients().find(function (x) { return x.id === clientId; });
      if (c) clientName = c.name;
    }
    return {
      id: editingInvoiceId || uid(),
      number: el('inv-number') ? el('inv-number').value.trim() : '',
      clientId: clientId === '__new__' ? '' : clientId,
      clientName: clientName,
      billing: el('inv-billing') ? el('inv-billing').value.trim() : '',
      shipping: el('inv-shipping') ? el('inv-shipping').value.trim() : '',
      issued: el('inv-issued') ? el('inv-issued').value : '',
      due: el('inv-due') ? el('inv-due').value : '',
      items: items,
      notes: el('inv-notes') ? el('inv-notes').value.trim() : '',
      terms: el('inv-terms') ? el('inv-terms').value.trim() : '',
      status: 'open',
      createdAt: new Date().toISOString()
    };
  }

  function saveInvoice(inv) {
    var invoices = loadInvoices();
    var idx = invoices.findIndex(function (i) { return i.id === inv.id; });
    if (idx >= 0) {
      inv.status = invoices[idx].status || inv.status;
      inv.createdAt = invoices[idx].createdAt || inv.createdAt;
      invoices[idx] = inv;
    } else {
      invoices.push(inv);
    }
    saveInvoices(invoices);
  }

  function saveClient() {
    var name = el('client-name') ? el('client-name').value.trim() : '';
    if (!name) { toast('Client name required.'); return; }
    var client = {
      id: uid(),
      name: name,
      billing: el('client-billing') ? el('client-billing').value.trim() : '',
      shipping: el('client-shipping') ? el('client-shipping').value.trim() : ''
    };
    var clients = loadClients();
    clients.push(client);
    saveClients(clients);
    closeClientEditor();
    populateClientSelect(client.id);
    if (el('inv-billing')) el('inv-billing').value = client.billing;
    if (el('inv-shipping')) el('inv-shipping').value = client.shipping;
    toast('Client saved.');
  }

  // expose renderAR globally for app.js setView
  window.renderAR = renderAR;
  window.openInvoiceEditor = openInvoiceEditor;

  document.addEventListener('DOMContentLoaded', function () {
    var newInv = el('ar-new-invoice');
    if (newInv) newInv.addEventListener('click', function () { openInvoiceEditor(null); });
    var newClient = el('ar-new-client');
    if (newClient) newClient.addEventListener('click', function () { openClientEditor(); });

    var modalClose = el('ar-modal-close');
    if (modalClose) modalClose.addEventListener('click', closeInvoiceEditor);
    var cancelBtn = el('inv-cancel');
    if (cancelBtn) cancelBtn.addEventListener('click', closeInvoiceEditor);
    var addItem = el('inv-add-item');
    if (addItem) addItem.addEventListener('click', function () { addItemRow('', 1, 0); });

    var clientClose = el('client-modal-close');
    if (clientClose) clientClose.addEventListener('click', closeClientEditor);
    var clientCancel = el('client-cancel');
    if (clientCancel) clientCancel.addEventListener('click', closeClientEditor);

    var invClient = el('inv-client');
    if (invClient) invClient.addEventListener('change', onClientChange);

    var invForm = el('ar-invoice-form');
    if (invForm) invForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var inv = collectInvoice();
      if (!inv.number) { toast('Invoice number required.'); return; }
      saveInvoice(inv);
      closeInvoiceEditor();
      renderAR();
      toast('Invoice saved.');
    });

    var clientForm = el('client-form');
    if (clientForm) clientForm.addEventListener('submit', function (e) {
      e.preventDefault();
      saveClient();
    });

    var arModal = el('ar-modal');
    if (arModal) arModal.addEventListener('click', function (e) { if (e.target === arModal) closeInvoiceEditor(); });
    var clientModal = el('client-modal');
    if (clientModal) clientModal.addEventListener('click', function (e) { if (e.target === clientModal) closeClientEditor(); });
  });
})();
