(function () {
  'use strict';

  // Пароль для входа в админку. Поменяйте на свой.
  var ADMIN_PASSWORD = 'admin';

  var STORAGE_KEY = 'sweet-omsk-leads';
  var AUTH_KEY = 'sweet-omsk-admin';

  // ---------- Хранилище заявок (localStorage) ----------
  function loadLeads() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch (e) { return []; }
  }
  function saveLeads(list) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
  }

  // ============================================================
  // ФОРМА ЗАЯВКИ
  // ============================================================
  var form = document.getElementById('lead-form');
  var statusEl = document.getElementById('form-status');
  var submitBtn = document.getElementById('submit-btn');

  function showStatus(msg, ok) {
    statusEl.hidden = false;
    statusEl.textContent = msg;
    statusEl.className = ok ? 'form-success' : 'form-error';
  }
  function hideStatus() {
    statusEl.hidden = true;
    statusEl.textContent = '';
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    hideStatus();

    if (!form.reportValidity()) return;
    if (!form.elements.consent.checked) {
      showStatus('Подтвердите согласие на обработку персональных данных.', false);
      return;
    }

    var lead = {
      id: Date.now() + '-' + Math.random().toString(36).slice(2, 8),
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      occasion: form.elements.occasion.value,
      budget: form.elements.budget.value,
      note: form.elements.note.value.trim(),
      created_at: new Date().toISOString()
    };

    var list = loadLeads();
    list.unshift(lead);
    saveLeads(list);

    showStatus('Спасибо. Мы получили заявку и скоро свяжемся с вами.', true);
    form.reset();
  });

  // ============================================================
  // АДМИНКА
  // ============================================================
  var backdrop = document.getElementById('admin-backdrop');
  var adminOpen = document.getElementById('admin-open');
  var adminClose = document.getElementById('admin-close');
  var loginForm = document.getElementById('admin-login');
  var loginError = document.getElementById('admin-login-error');
  var passwordInput = document.getElementById('admin-password');
  var panelBody = document.getElementById('admin-panel-body');
  var rangeSelect = document.getElementById('admin-range');
  var queryInput = document.getElementById('admin-query');
  var exportBtn = document.getElementById('admin-export');
  var logoutBtn = document.getElementById('admin-logout');
  var kpiTotal = document.getElementById('kpi-total');
  var kpiToday = document.getElementById('kpi-today');
  var kpiBudget = document.getElementById('kpi-budget');
  var kpiRange = document.getElementById('kpi-range');
  var analyticsRows = document.getElementById('analytics-rows');
  var leadTbody = document.getElementById('lead-tbody');
  var leadEmpty = document.getElementById('lead-empty');

  function isAuthed() { return sessionStorage.getItem(AUTH_KEY) === '1'; }
  function setView() {
    var authed = isAuthed();
    loginForm.hidden = authed;
    panelBody.hidden = !authed;
  }

  function renderLeads() {
    var all = loadLeads();

    // Фильтр по диапазону
    var rangeVal = rangeSelect.value;
    var rangeDays = rangeVal === 'all' ? null : parseInt(rangeVal, 10);
    var filtered = isAuthed() && rangeDays ? all.filter(function (x) {
      var diff = (Date.now() - new Date(x.created_at).getTime()) / (1000 * 60 * 60 * 24);
      return diff <= rangeDays;
    }) : all;

    // Поиск
    var q = queryInput.value.trim().toLowerCase();
    var shown = q ? filtered.filter(function (x) {
      return ((x.name || '') + ' ' + (x.phone || '') + ' ' + (x.occasion || '') + ' ' + (x.budget || '') + ' ' + (x.note || ''))
        .toLowerCase().indexOf(q) !== -1;
    }) : filtered;

    // KPI
    var total = filtered.length;
    var todayStr = new Date().toDateString();
    var today = filtered.filter(function (x) {
      return new Date(x.created_at).toDateString() === todayStr;
    }).length;

    var budgetsMap = {};
    filtered.forEach(function (x) { budgetsMap[x.budget] = (budgetsMap[x.budget] || 0) + 1; });
    var budgets = Object.keys(budgetsMap).map(function (k) { return [k, budgetsMap[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; });

    kpiTotal.textContent = total;
    kpiToday.textContent = today;
    kpiBudget.textContent = budgets.length ? budgets[0][0] : '—';
    kpiRange.textContent = rangeVal === 'all' ? 'Всё время' : rangeVal + ' дней';

    // Аналитика
    analyticsRows.innerHTML = '';
    if (!budgets.length) {
      analyticsRows.innerHTML = '<p class="empty">Заявок пока нет.</p>';
    } else {
      budgets.forEach(function (pair) {
        var row = document.createElement('div');
        row.className = 'barrow';
        var label = document.createElement('span');
        label.textContent = pair[0];
        var bar = document.createElement('div');
        var inner = document.createElement('i');
        inner.style.width = Math.max(7, pair[1] / total * 100) + '%';
        bar.appendChild(inner);
        var count = document.createElement('b');
        count.textContent = pair[1];
        row.appendChild(label);
        row.appendChild(bar);
        row.appendChild(count);
        analyticsRows.appendChild(row);
      });
    }

    // Таблица
    leadTbody.innerHTML = '';
    shown.forEach(function (x) {
      var tr = document.createElement('tr');

      var tdDate = document.createElement('td');
      tdDate.textContent = new Date(x.created_at).toLocaleString('ru-RU');

      var tdBuyer = document.createElement('td');
      var b = document.createElement('b'); b.textContent = x.name || '';
      var small = document.createElement('small'); small.textContent = x.phone || '';
      tdBuyer.appendChild(b);
      tdBuyer.appendChild(small);

      var tdOcc = document.createElement('td');
      tdOcc.textContent = x.occasion || '';
      var smallBudget = document.createElement('small'); smallBudget.textContent = x.budget || '';
      tdOcc.appendChild(smallBudget);

      var tdNote = document.createElement('td');
      tdNote.textContent = x.note || '—';

      var tdDelete = document.createElement('td');
      var delBtn = document.createElement('button');
      delBtn.className = 'delete-link';
      delBtn.type = 'button';
      delBtn.textContent = 'Удалить';
      delBtn.addEventListener('click', function () { removeLead(x.id); });
      tdDelete.appendChild(delBtn);

      tr.appendChild(tdDate);
      tr.appendChild(tdBuyer);
      tr.appendChild(tdOcc);
      tr.appendChild(tdNote);
      tr.appendChild(tdDelete);
      leadTbody.appendChild(tr);
    });

    leadEmpty.hidden = shown.length > 0;
  }

  function removeLead(id) {
    if (!confirm('Удалить эту заявку?')) return;
    var list = loadLeads().filter(function (x) { return x.id !== id; });
    saveLeads(list);
    renderLeads();
  }

  function exportCsv() {
    var list = loadLeads();
    var header = ['Дата', 'Имя', 'Телефон', 'Повод', 'Бюджет', 'Пожелания'];
    var rows = list.map(function (x) {
      return [
        new Date(x.created_at).toLocaleString('ru-RU'),
        x.name, x.phone, x.occasion, x.budget, x.note
      ].map(function (v) {
        return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
      }).join(',');
    });
    var csv = '\uFEFF' + header.join(',') + '\n' + rows.join('\n');
    var blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sweet-omsk-zayavki.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    loginError.hidden = true;
    if (passwordInput.value !== ADMIN_PASSWORD) {
      loginError.hidden = false;
      loginError.textContent = 'Неверный пароль';
      return;
    }
    sessionStorage.setItem(AUTH_KEY, '1');
    passwordInput.value = '';
    setView();
    renderLeads();
  });

  logoutBtn.addEventListener('click', function () {
    sessionStorage.removeItem(AUTH_KEY);
    setView();
  });

  rangeSelect.addEventListener('change', renderLeads);
  queryInput.addEventListener('input', renderLeads);
  exportBtn.addEventListener('click', exportCsv);

  function openAdmin() {
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    setView();
    if (isAuthed()) renderLeads();
    else passwordInput.focus();
  }
  function closeAdmin() {
    backdrop.hidden = true;
    document.body.style.overflow = '';
    loginError.hidden = true;
  }
  adminOpen.addEventListener('click', openAdmin);
  adminClose.addEventListener('click', closeAdmin);
  backdrop.addEventListener('mousedown', function (e) {
    if (e.target === backdrop) closeAdmin();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !backdrop.hidden) closeAdmin();
  });
})();