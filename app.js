(function () {
  'use strict';

  // Определяем API так же, как в React-версии.
  // Для локального запуска на 127.0.0.1 — http://localhost:4173/api
  // Для продакшена — /api
  var isLocal = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  var API = isLocal ? 'http://localhost:4173/api' : '/api';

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
  function hideStatus() { statusEl.hidden = true; statusEl.textContent = ''; }

  form.addEventListener('submit', async function (e) {
    e.preventDefault();
    hideStatus();

    if (!form.reportValidity()) return;
    if (!form.elements.consent.checked) {
      showStatus('Подтвердите согласие на обработку персональных данных.', false);
      return;
    }

    var payload = {
      name: form.elements.name.value.trim(),
      phone: form.elements.phone.value.trim(),
      occasion: form.elements.occasion.value,
      budget: form.elements.budget.value,
      note: form.elements.note.value.trim(),
    };

    submitBtn.disabled = true;
    submitBtn.textContent = 'Отправляем…';

    try {
      var r = await fetch(API + '/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      var data = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(data.error || 'Не удалось отправить заявку');

      showStatus('Спасибо. Мы получили заявку и скоро свяжемся с вами.', true);
      form.reset();
    } catch (err) {
      showStatus((err && err.message ? err.message : 'Ошибка') + '. Проверьте, запущен ли сервер приложения.', false);
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Получить подборку →';
    }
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
  var adminError = document.getElementById('admin-error');
  var kpiTotal = document.getElementById('kpi-total');
  var kpiToday = document.getElementById('kpi-today');
  var kpiBudget = document.getElementById('kpi-budget');
  var kpiRange = document.getElementById('kpi-range');
  var analyticsRows = document.getElementById('analytics-rows');
  var leadTbody = document.getElementById('lead-tbody');
  var leadEmpty = document.getElementById('lead-empty');

  var TOKEN_KEY = 'sweet-omsk-admin';
  var token = sessionStorage.getItem(TOKEN_KEY) || '';
  var leadsCache = [];

  function showAdminError(msg) {
    adminError.hidden = false;
    adminError.textContent = msg;
  }
  function clearAdminError() {
    adminError.hidden = true;
    adminError.textContent = '';
  }

  function setView() {
    if (token) {
      loginForm.hidden = true;
      panelBody.hidden = false;
    } else {
      loginForm.hidden = false;
      panelBody.hidden = true;
    }
  }

  async function loadLeads() {
    if (!token) return;
    clearAdminError();
    try {
      var r = await fetch(API + '/leads?range=' + encodeURIComponent(rangeSelect.value), {
        headers: { Authorization: 'Bearer ' + token },
      });
      if (r.status === 401) {
        token = '';
        sessionStorage.removeItem(TOKEN_KEY);
        setView();
        throw new Error('Сессия завершена. Войдите снова.');
      }
      if (!r.ok) throw new Error('Не удалось загрузить заявки');
      leadsCache = await r.json();
      renderLeads();
    } catch (err) {
      showAdminError(err.message || 'Ошибка');
    }
  }

  function renderLeads() {
    var q = queryInput.value.trim().toLowerCase();
    var filtered = leadsCache.filter(function (x) {
      return ((x.name || '') + ' ' + (x.phone || '') + ' ' + (x.occasion || '') + ' ' + (x.budget || '') + ' ' + (x.note || ''))
        .toLowerCase().indexOf(q) !== -1;
    });

    var total = leadsCache.length;
    var todayStr = new Date().toDateString();
    var today = leadsCache.filter(function (x) {
      return new Date(x.created_at).toDateString() === todayStr;
    }).length;

    var budgetsMap = {};
    leadsCache.forEach(function (x) { budgetsMap[x.budget] = (budgetsMap[x.budget] || 0) + 1; });
    var budgets = Object.entries(budgetsMap).sort(function (a, b) { return b[1] - a[1]; });

    kpiTotal.textContent = total;
    kpiToday.textContent = today;
    kpiBudget.textContent = budgets.length ? budgets[0][0] : '—';
    kpiRange.textContent = rangeSelect.value === 'all' ? 'Всё время' : rangeSelect.value + ' дней';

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
    filtered.forEach(function (x) {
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

    leadEmpty.hidden = filtered.length > 0;
  }

  async function removeLead(id) {
    if (!confirm('Удалить эту заявку?')) return;
    clearAdminError();
    var r = await fetch(API + '/leads/' + id, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer ' + token },
    });
    if (r.ok) loadLeads();
    else showAdminError('Не удалось удалить заявку');
  }

  async function exportCsv() {
    clearAdminError();
    var r = await fetch(API + '/leads/export', {
      headers: { Authorization: 'Bearer ' + token },
    });
    if (!r.ok) { showAdminError('Не удалось выгрузить CSV'); return; }
    var blob = await r.blob();
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'sweet-omsk-zayavki.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // ---- Логин ----
  loginForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    loginError.hidden = true;
    try {
      var r = await fetch(API + '/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: passwordInput.value }),
      });
      var data = await r.json().catch(function () { return {}; });
      if (!r.ok) throw new Error(data.error || 'Не удалось войти');
      token = data.token;
      sessionStorage.setItem(TOKEN_KEY, token);
      passwordInput.value = '';
      setView();
      loadLeads();
    } catch (err) {
      loginError.hidden = false;
      loginError.textContent = err.message;
    }
  });

  logoutBtn.addEventListener('click', function () {
    token = '';
    sessionStorage.removeItem(TOKEN_KEY);
    setView();
  });

  rangeSelect.addEventListener('change', loadLeads);
  queryInput.addEventListener('input', renderLeads);
  exportBtn.addEventListener('click', exportCsv);

  // ---- Открытие/закрытие панели ----
  function openAdmin() {
    backdrop.hidden = false;
    document.body.style.overflow = 'hidden';
    setView();
    if (token) loadLeads();
    else passwordInput.focus();
  }
  function closeAdmin() {
    backdrop.hidden = true;
    document.body.style.overflow = '';
    clearAdminError();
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