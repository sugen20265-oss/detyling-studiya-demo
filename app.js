/* Глянец – учебный прототип: данные, калькулятор, запись (демо), редактор цен */
(() => {
  'use strict';

  // ============================================================
  // 1. ДАННЫЕ (один источник правды для карточек, калькулятора и записи)
  // ============================================================
  const STORAGE_KEY = 'glyanets_demo_prices_v1';

  const DEFAULT_PRICES = Object.freeze({
    wash: 3000,
    interior: 7000,
    polish: 12000,
    ceramic: 25000
  });

  const CLASSES = Object.freeze({
    sedan: { label: 'Седан / хэтчбек', coeff: 1 },
    suv: { label: 'Кроссовер / SUV', coeff: 1.2 },
    minivan: { label: 'Минивэн / внедорожник', coeff: 1.35 }
  });

  const SERVICES = [
    {
      id: 'wash',
      priceKey: 'wash',
      name: 'Детейлинг-мойка',
      duration: '1–2 часа',
      desc: 'Аккуратная ручная мойка кузова и дисков, сушка микрофиброй, уход за шинами.',
      includes: ['Ручная мойка кузова и стёкол', 'Диски, арки и пороги', 'Сушка микрофиброй', 'Чернение шин'],
      icon: 'wash'
    },
    {
      id: 'interior',
      priceKey: 'interior',
      name: 'Химчистка салона',
      duration: '4–6 часов',
      desc: 'Глубокая чистка текстиля, кожи и пластика, устранение запахов и разводов.',
      includes: ['Пылесос и экстрактор', 'Потолок, сиденья и ковры', 'Пластик, кожа, стекла изнутри', 'Уходовый состав для пластика'],
      icon: 'interior'
    },
    {
      id: 'polish',
      priceKey: 'polish',
      name: 'Полировка кузова',
      duration: '6–10 часов',
      desc: 'Убираем мелкие риски и возвращаем глубину цвета в несколько этапов.',
      includes: ['Абразивная и финишная полировка', 'Проход по кромкам и трудным зонам', 'Удаление следов водного камня', 'Финальная протирка и осмотр'],
      icon: 'polish'
    },
    {
      id: 'ceramic',
      priceKey: 'ceramic',
      name: 'Керамическое покрытие',
      duration: '1–2 дня',
      desc: 'Защитный состав для кузова: гидрофобный эффект и более лёгкая мойка.',
      includes: ['Подготовка и обезжиривание кузова', 'Нанесение керамического состава', 'Сушка в боксе', 'Памятка по уходу за покрытием'],
      icon: 'ceramic'
    }
  ];

  const SERVICE_BY_ID = Object.fromEntries(SERVICES.map((s) => [s.id, s]));
  const TIME_SLOTS = ['10:00', '12:00', '14:00', '16:00', '18:00', '20:00'];
  const BUSY_SLOT_BY_DAY = [2, 0, 4, 1, 3];

  const ICONS = {
    wash: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3s6 6.1 6 10.5A6 6 0 016 13.5C6 9.1 12 3 12 3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9.4 13.8a2.6 2.6 0 002.6 2.6" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>',
    interior: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 20v-3.2a1.8 1.8 0 011.8-1.8h8.4a1.8 1.8 0 011.8 1.8V20M7.2 15V6.8A2.3 2.3 0 019.5 4.5h5A2.3 2.3 0 0116.8 6.8V15M4 20h16M10 8h4" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    polish: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.2 6.3 6.3 2.2-6.3 2.2L12 20l-2.2-6.3L3.5 11.5l6.3-2.2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><circle cx="19" cy="5" r="1.4" fill="currentColor"/></svg>',
    ceramic: '<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l7.5 3.8v5.1c0 4.2-3 7.3-7.5 8.6-4.5-1.3-7.5-4.4-7.5-8.6V6.8L12 3z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/><path d="M9 12.2l2.1 2.1 3.9-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>'
  };

  // ============================================================
  // 2. УТИЛИТЫ
  // ============================================================
  const $ = (id) => document.getElementById(id);
  const nf = new Intl.NumberFormat('ru-RU');
  const fmt = (n) => nf.format(Math.max(0, Math.round(n))) + '\u00A0₽';
  const fmtRange = (from, to) => fmt(from) + ' – ' + fmt(to);
  const coeffStr = (c) => String(c).replace('.', ',');
  const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

  function loadPrices() {
    const out = { ...DEFAULT_PRICES };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return out;
      const parsed = JSON.parse(raw);
      for (const s of SERVICES) {
        const v = parsed ? Number(parsed[s.priceKey]) : NaN;
        if (Number.isFinite(v) && v >= 0 && v <= 1000000) out[s.priceKey] = Math.round(v);
      }
    } catch (err) { /* localStorage может быть отключён – работаем на значениях по умолчанию */ }
    return out;
  }

  function savePrices() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.prices)); } catch (err) { /* пропускаем */ }
  }

  const state = {
    prices: loadPrices(),
    calc: { classId: 'suv', serviceIds: new Set(['interior', 'polish']) },
    booking: null,
    lastFocus: null,
    lastFocusDrawer: null
  };

  function computeEstimate(classId, serviceIds) {
    const cls = CLASSES[classId] || CLASSES.sedan;
    const lines = [];
    let base = 0;
    let total = 0;
    for (const s of SERVICES) {
      if (!serviceIds || !serviceIds.has(s.id)) continue;
      const b = state.prices[s.priceKey];
      base += b;
      const price = Math.round((b * cls.coeff) / 10) * 10;
      total += price;
      lines.push({ id: s.id, name: s.name, base: b, price });
    }
    const from = Math.round(total / 100) * 100;
    const to = Math.round((from * 1.1) / 100) * 100;
    return { cls, lines, base, total: from, from, to };
  }

  function buildDates() {
    const months = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
    const days = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
    const now = new Date();
    const base = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const out = [];
    for (let i = 0; i < 5; i++) {
      const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
      const label = i === 0 ? 'Сегодня' : i === 1 ? 'Завтра' : days[d.getDay()];
      out.push({ label, day: d.getDate(), month: months[d.getMonth()] });
    }
    return out;
  }
  const datesList = buildDates();

  let toastTimer = null;
  function showToast(message, ms = 2400) {
    const toast = $('toast');
    if (!toast) return;
    toast.textContent = message;
    toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toast.hidden = true; }, ms);
  }

  // ============================================================
  // 3. КАРТОЧКИ УСЛУГ
  // ============================================================
  function renderServices() {
    const grid = $('priceGrid');
    if (!grid) return;
    grid.innerHTML = SERVICES.map((s) => {
      const base = state.prices[s.priceKey];
      const items = s.includes.map((i) => `<li>${escapeHtml(i)}</li>`).join('');
      return `<article class="service-card">
        <div class="service-card__top">
          <span class="service-icon" aria-hidden="true">${ICONS[s.icon] || ''}</span>
          <span class="service-card__tag">${escapeHtml(s.duration)}</span>
        </div>
        <h3>${escapeHtml(s.name)}</h3>
        <p>${escapeHtml(s.desc)}</p>
        <ul>${items}</ul>
        <div class="service-card__foot">
          <div class="service-card__price">
            <span>База, седан</span>
            <strong>от ${fmt(base)}</strong>
          </div>
          <button class="btn btn--primary btn--sm" type="button" data-book-service="${s.id}">Записаться</button>
        </div>
      </article>`;
    }).join('');
  }

  // ============================================================
  // 4. КАЛЬКУЛЯТОР
  // ============================================================
  function renderCalcControls() {
    const classesEl = $('calcClasses');
    const servicesEl = $('calcServices');
    if (!classesEl || !servicesEl) return;

    classesEl.innerHTML = Object.entries(CLASSES).map(([id, c]) => {
      const on = state.calc.classId === id;
      return `<button type="button" class="seg-btn ${on ? 'is-active' : ''}" role="radio" aria-checked="${on}" data-calc-class="${id}">
        <strong>${escapeHtml(c.label)}</strong>
        <small>коэффициент × ${coeffStr(c.coeff)}</small>
      </button>`;
    }).join('');

    const cls = CLASSES[state.calc.classId] || CLASSES.sedan;
    servicesEl.innerHTML = SERVICES.map((s) => {
      const base = state.prices[s.priceKey];
      const price = Math.round((base * cls.coeff) / 10) * 10;
      const checked = state.calc.serviceIds.has(s.id);
      return `<label class="pick">
        <input type="checkbox" data-calc-service="${s.id}" ${checked ? 'checked' : ''}>
        <span class="box" aria-hidden="true"></span>
        <span class="pick__name">
          <strong>${escapeHtml(s.name)}</strong>
          <small>базовая цена ${fmt(base)} · ${escapeHtml(s.duration)}</small>
        </span>
        <span class="pick__price">${fmt(price)}</span>
      </label>`;
    }).join('');
  }

  function updateCalcPricesUI() {
    const cls = CLASSES[state.calc.classId] || CLASSES.sedan;
    document.querySelectorAll('#calcClasses .seg-btn').forEach((btn) => {
      const on = btn.dataset.calcClass === state.calc.classId;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    document.querySelectorAll('#calcServices .pick').forEach((label) => {
      const cb = label.querySelector('input[data-calc-service]');
      if (!cb) return;
      const s = SERVICE_BY_ID[cb.dataset.calcService];
      if (!s) return;
      const base = state.prices[s.priceKey];
      const price = Math.round((base * cls.coeff) / 10) * 10;
      const priceEl = label.querySelector('.pick__price');
      const smallEl = label.querySelector('.pick__name small');
      if (priceEl) priceEl.textContent = fmt(price);
      if (smallEl) smallEl.textContent = `базовая цена ${fmt(base)} · ${s.duration}`;
    });
  }

  function renderCalcResult() {
    const el = $('calcResult');
    if (!el) return;
    const est = computeEstimate(state.calc.classId, state.calc.serviceIds);
    if (!est.lines.length) {
      el.innerHTML = `<div class="res-head">
          <span class="res-label">Ориентировочная стоимость</span>
          <span class="res-chip">демо-расчёт</span>
        </div>
        <div class="res-price res-price--empty">Выберите хотя бы одну услугу</div>
        <p class="res-empty-text">Отметьте услуги слева – калькулятор покажет диапазон с учётом класса автомобиля.</p>
        <button class="btn btn--primary btn--lg btn--block" type="button" disabled>Записаться с этим расчётом</button>
        <p class="res-foot">Учебный прототип · заявки не отправляются</p>`;
      return;
    }
    const lines = est.lines.map((l) => `<li><span>${escapeHtml(l.name)} × ${coeffStr(est.cls.coeff)}</span><strong>${fmt(l.price)}</strong></li>`).join('');
    el.innerHTML = `<div class="res-head">
        <span class="res-label">Ориентировочная стоимость</span>
        <span class="res-chip">демо-расчёт</span>
      </div>
      <div class="res-price" aria-live="polite">${fmtRange(est.from, est.to)}</div>
      <p class="res-sub">${escapeHtml(est.cls.label)} · коэффициент × ${coeffStr(est.cls.coeff)}</p>
      <ul class="res-list">${lines}</ul>
      <div class="res-total"><span>База с классом</span><strong>${fmt(est.total)}</strong></div>
      <p class="res-note">Диапазон: запас +10% на состояние автомобиля. Точная стоимость – после осмотра.</p>
      <button class="btn btn--primary btn--lg btn--block" type="button" data-calc-book>Записаться с этим расчётом</button>
      <p class="res-foot">В демо форма учебная · в реальном проекте – виджет Yclients или Dikidi</p>`;
  }

  function applyPriceChanges() {
    renderServices();
    updateCalcPricesUI();
    renderCalcResult();
    if (isBookingOpen() && state.booking) renderBooking();
  }

  // ============================================================
  // 5. ЗАПИСЬ (ДЕМО)
  // ============================================================
  const modal = $('bookingModal');
  const modalDialog = modal ? modal.querySelector('.modal__dialog') : null;
  const nameInput = $('bmName');
  const phoneInput = $('bmPhone');
  const consentInput = $('bmConsent');

  function isBookingOpen() {
    return !!modal && modal.getAttribute('aria-hidden') === 'false';
  }

  function syncScrollLock() {
    const drawerEl = $('studyDrawer');
    const drawerOpen = !!drawerEl && !drawerEl.hidden;
    document.body.classList.toggle('no-scroll', isBookingOpen() || drawerOpen);
  }

  function currentSelection() {
    return {
      classId: state.calc.classId,
      serviceIds: new Set(state.calc.serviceIds)
    };
  }

  function openBooking(prefill) {
    if (!modal || !state) return;
    closeNav();
    const classId = prefill && CLASSES[prefill.classId] ? prefill.classId : state.calc.classId;
    const sourceIds = prefill && prefill.serviceIds ? prefill.serviceIds : state.calc.serviceIds;
    state.booking = {
      step: 1,
      classId,
      serviceIds: new Set(sourceIds),
      dateIndex: 0,
      time: null,
      name: '',
      phone: ''
    };
    if (nameInput) nameInput.value = '';
    if (phoneInput) phoneInput.value = '';
    if (consentInput) consentInput.checked = false;
    clearErrors();
    state.lastFocus = document.activeElement;
    modal.setAttribute('aria-hidden', 'false');
    renderBooking();
    syncScrollLock();
    requestAnimationFrame(() => {
      const closeBtn = modal.querySelector('.modal__head .icon-btn');
      if (closeBtn) closeBtn.focus();
    });
  }

  function closeBooking() {
    if (!isBookingOpen()) return;
    modal.setAttribute('aria-hidden', 'true');
    state.booking = null;
    syncScrollLock();
    const target = state.lastFocus;
    state.lastFocus = null;
    if (target && document.contains(target) && typeof target.focus === 'function') target.focus();
  }

  function clearErrors() {
    ['bmNameErr', 'bmPhoneErr', 'bmConsentErr'].forEach((id) => {
      const el = $(id);
      if (el) { el.hidden = true; el.textContent = ''; }
    });
  }

  function setError(id, message) {
    const el = $(id);
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
  }

  function renderBooking() {
    const b = state.booking;
    if (!b || !modal) return;
    const step = b.step;

    modal.querySelectorAll('#bmProgress [data-step-dot]').forEach((li) => {
      const n = Number(li.dataset.stepDot);
      li.classList.toggle('is-done', n < step);
      li.classList.toggle('is-active', n === step);
      if (n === step) li.setAttribute('aria-current', 'step');
      else li.removeAttribute('aria-current');
    });

    modal.querySelectorAll('.bm-step').forEach((sec) => {
      sec.hidden = Number(sec.dataset.step) !== step;
    });

    if (step === 1) renderBmStep1(b);
    else if (step === 2) renderBmStep2(b);
    else if (step === 3) renderBmStep3(b);
    else if (step === 4) renderBmStep4(b);
  }

  function renderBmStep1(b) {
    const cls = CLASSES[b.classId] || CLASSES.sedan;
    const est = computeEstimate(b.classId, b.serviceIds);

    $('bmServiceList').innerHTML = SERVICES.map((s) => {
      const price = Math.round((state.prices[s.priceKey] * cls.coeff) / 10) * 10;
      const checked = b.serviceIds.has(s.id);
      return `<label class="pick">
        <input type="checkbox" data-bm-service="${s.id}" ${checked ? 'checked' : ''}>
        <span class="box" aria-hidden="true"></span>
        <span class="pick__name">
          <strong>${escapeHtml(s.name)}</strong>
          <small>${escapeHtml(s.duration)}</small>
        </span>
        <span class="pick__price">${fmt(price)}</span>
      </label>`;
    }).join('');

    $('bmClassList').innerHTML = Object.entries(CLASSES).map(([id, c]) => {
      const on = b.classId === id;
      return `<button type="button" class="seg-btn ${on ? 'is-active' : ''}" role="radio" aria-checked="${on}" data-bm-class="${id}">
        <strong>${escapeHtml(c.label)}</strong>
        <small>× ${coeffStr(c.coeff)}</small>
      </button>`;
    }).join('');

    $('bmEstimate').innerHTML = b.serviceIds.size
      ? `<span>Ориентировочно · ${escapeHtml(cls.label)}</span><strong>${fmtRange(est.from, est.to)}</strong>`
      : `<span>Отметьте хотя бы одну услугу</span><strong>–</strong>`;
    $('bmNext1').disabled = b.serviceIds.size === 0;
  }

  function renderBmStep2(b) {
    $('bmDates').innerHTML = datesList.map((d, i) => {
      const on = b.dateIndex === i;
      return `<button type="button" class="date-chip ${on ? 'is-active' : ''}" data-bm-date="${i}" aria-pressed="${on}">
        <span>${d.label}</span>
        <strong>${d.day}</strong>
        <small>${d.month}</small>
      </button>`;
    }).join('');

    const busyIdx = BUSY_SLOT_BY_DAY[b.dateIndex % BUSY_SLOT_BY_DAY.length];
    $('bmTimes').innerHTML = TIME_SLOTS.map((t, i) => {
      const isBusy = i === busyIdx;
      const active = b.time === t;
      return `<button type="button" class="time-chip ${active ? 'is-active' : ''} ${isBusy ? 'is-busy' : ''}" data-bm-time="${t}" ${isBusy ? 'disabled aria-disabled="true" title="Занято в демо-расписании"' : ''} aria-pressed="${active}">${t}</button>`;
    }).join('');

    $('bmNext2').disabled = !b.time;
  }

  function summaryRows(b, withContact) {
    const est = computeEstimate(b.classId, b.serviceIds);
    const cls = CLASSES[b.classId] || CLASSES.sedan;
    const names = SERVICES.filter((s) => b.serviceIds.has(s.id)).map((s) => s.name).join(', ') || '–';
    const date = datesList[b.dateIndex] || datesList[0];
    const when = `${date.label}, ${date.day} ${date.month}${b.time ? ', ' + b.time : ''}`;
    const rows = [];
    if (withContact) {
      rows.push(`<div class="bm-summary__row"><span>Имя</span><strong>${escapeHtml(b.name)}</strong></div>`);
      rows.push(`<div class="bm-summary__row"><span>Телефон</span><strong>${escapeHtml(b.phone)}</strong></div>`);
    }
    rows.push(`<div class="bm-summary__row"><span>Услуги</span><strong>${escapeHtml(names)}</strong></div>`);
    rows.push(`<div class="bm-summary__row"><span>Класс авто</span><strong>${escapeHtml(cls.label)}</strong></div>`);
    rows.push(`<div class="bm-summary__row"><span>Когда</span><strong>${escapeHtml(when)}</strong></div>`);
    rows.push(`<div class="bm-summary__row bm-summary__row--total"><span>Ориентир</span><strong>${fmtRange(est.from, est.to)}</strong></div>`);
    return rows.join('');
  }

  function renderBmStep3(b) {
    $('bmSummary').innerHTML = summaryRows(b, false);
  }

  function renderBmStep4(b) {
    $('bmDoneSummary').innerHTML = summaryRows(b, true);
  }

  function formatPhoneInput(raw) {
    let d = String(raw).replace(/\D/g, '');
    if (!d) return '';
    if (d[0] === '8') d = '7' + d.slice(1);
    if (d[0] !== '7') d = '7' + d;
    d = d.slice(0, 11);
    let out = '+7';
    if (d.length > 1) out += ' (' + d.slice(1, 4);
    if (d.length >= 4) out += ') ' + d.slice(4, 7);
    if (d.length >= 7) out += '-' + d.slice(7, 9);
    if (d.length >= 9) out += '-' + d.slice(9, 11);
    return out;
  }

  function bindBooking() {
    if (!modal) return;

    $('bmServiceList').addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-bm-service]');
      if (!cb || !state.booking) return;
      const id = cb.dataset.bmService;
      if (cb.checked) state.booking.serviceIds.add(id);
      else state.booking.serviceIds.delete(id);
      renderBooking();
    });

    $('bmClassList').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bm-class]');
      if (!btn || !state.booking) return;
      state.booking.classId = btn.dataset.bmClass;
      renderBooking();
    });

    $('bmDates').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bm-date]');
      if (!btn || !state.booking) return;
      state.booking.dateIndex = Number(btn.dataset.bmDate);
      state.booking.time = null;
      renderBooking();
    });

    $('bmTimes').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-bm-time]');
      if (!btn || btn.disabled || !state.booking) return;
      state.booking.time = btn.dataset.bmTime;
      renderBooking();
    });

    $('bmNext1').addEventListener('click', () => {
      const b = state.booking;
      if (!b || !b.serviceIds.size) return;
      b.step = 2;
      renderBooking();
      const firstDate = modal.querySelector('[data-bm-date].is-active');
      if (firstDate) firstDate.focus();
    });

    $('bmBack2').addEventListener('click', () => {
      if (!state.booking) return;
      state.booking.step = 1;
      renderBooking();
    });

    $('bmNext2').addEventListener('click', () => {
      const b = state.booking;
      if (!b || !b.time) return;
      clearErrors();
      b.step = 3;
      renderBooking();
      requestAnimationFrame(() => { if (nameInput) nameInput.focus(); });
    });

    $('bmBack3').addEventListener('click', () => {
      if (!state.booking) return;
      state.booking.step = 2;
      renderBooking();
    });

    $('bmSubmit').addEventListener('click', () => {
      const b = state.booking;
      if (!b || !nameInput || !phoneInput || !consentInput) return;
      clearErrors();
      let ok = true;
      const name = nameInput.value.trim();
      if (name.length < 2) {
        setError('bmNameErr', 'Укажите имя – минимум 2 буквы.');
        ok = false;
      }
      const digits = phoneInput.value.replace(/\D/g, '');
      if (!(digits.length === 11 && digits[0] === '7')) {
        setError('bmPhoneErr', 'Введите телефон в формате +7 (900) 000-00-00.');
        ok = false;
      }
      if (!consentInput.checked) {
        setError('bmConsentErr', 'Нужно согласие на обработку данных. В демо это просто галочка – данные никуда не уходят.');
        ok = false;
      }
      if (!ok) return;
      b.name = name;
      b.phone = formatPhoneInput(phoneInput.value);
      b.step = 4;
      renderBooking();
      requestAnimationFrame(() => {
        const doneBtn = modal.querySelector('.bm-step[data-step="4"] [data-close-modal]');
        if (doneBtn) doneBtn.focus();
      });
    });

    modal.addEventListener('click', (e) => {
      if (e.target.closest('[data-close-modal]')) closeBooking();
    });

    if (nameInput) nameInput.addEventListener('input', () => {
      const el = $('bmNameErr');
      if (el) el.hidden = true;
    });
    if (phoneInput) {
      phoneInput.addEventListener('input', () => {
        phoneInput.value = formatPhoneInput(phoneInput.value);
        const el = $('bmPhoneErr');
        if (el) el.hidden = true;
      });
    }
    if (consentInput) consentInput.addEventListener('change', () => {
      const el = $('bmConsentErr');
      if (el) el.hidden = true;
    });
  }

  // ============================================================
  // 6. СЛАЙДЕР «ДО / ПОСЛЕ» И ФИЛЬТР ГАЛЕРЕИ
  // ============================================================
  function bindCompare() {
    const range = $('compareRange');
    const stage = document.querySelector('.compare__stage');
    if (!range || !stage) return;
    const apply = () => stage.style.setProperty('--pos', range.value + '%');
    range.addEventListener('input', apply);
    apply();
  }

  function bindGallery() {
    const filters = $('galleryFilters');
    const grid = $('galleryGrid');
    if (!filters || !grid) return;
    filters.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-filter]');
      if (!btn) return;
      filters.querySelectorAll('.chip-btn').forEach((b) => {
        const on = b === btn;
        b.classList.toggle('is-active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      const filter = btn.dataset.filter;
      grid.querySelectorAll('.work').forEach((card) => {
        card.hidden = !(filter === 'all' || card.dataset.cat === filter);
      });
    });
  }

  // ============================================================
  // 7. УЧЕБНЫЙ РЕЖИМ (ШТОРКА): КАК УСТРОЕНО + РЕДАКТОР ЦЕН
  // ============================================================
  const drawer = $('studyDrawer');
  const drawerOverlay = $('drawerOverlay');

  function setDrawerTab(tabName) {
    if (!drawer) return;
    drawer.querySelectorAll('.tab').forEach((tab) => {
      const on = tab.dataset.tab === tabName;
      tab.classList.toggle('is-active', on);
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    drawer.querySelectorAll('[data-panel]').forEach((panel) => {
      panel.hidden = panel.dataset.panel !== tabName;
    });
    if (tabName === 'prices') {
      syncPriceInputs();
      const status = $('pricesStatus');
      if (status) status.textContent = '';
    }
  }

  function openDrawer(tabName) {
    if (!drawer || !drawerOverlay) return;
    if (isBookingOpen()) return;
    state.lastFocusDrawer = document.activeElement;
    drawer.hidden = false;
    drawerOverlay.hidden = false;
    setDrawerTab(tabName || 'howto');
    syncScrollLock();
    requestAnimationFrame(() => {
      const closeBtn = $('drawerClose');
      if (closeBtn) closeBtn.focus();
    });
  }

  function closeDrawer() {
    if (!drawer || drawer.hidden) return;
    drawer.hidden = true;
    if (drawerOverlay) drawerOverlay.hidden = true;
    syncScrollLock();
    const target = state.lastFocusDrawer;
    state.lastFocusDrawer = null;
    if (target && document.contains(target) && typeof target.focus === 'function') target.focus();
  }

  function syncPriceInputs() {
    document.querySelectorAll('[data-price-input]').forEach((inp) => {
      const key = inp.dataset.priceInput;
      if (key in state.prices) inp.value = state.prices[key];
    });
  }

  function bindDrawer() {
    if (!drawer || !drawerOverlay) return;

    document.querySelectorAll('.js-open-study').forEach((btn) => {
      btn.addEventListener('click', () => openDrawer('howto'));
    });
    document.querySelectorAll('.js-open-study-prices').forEach((btn) => {
      btn.addEventListener('click', () => openDrawer('prices'));
    });
    const closeBtn = $('drawerClose');
    if (closeBtn) closeBtn.addEventListener('click', closeDrawer);
    drawerOverlay.addEventListener('click', closeDrawer);

    drawer.querySelectorAll('.tab').forEach((tab) => {
      tab.addEventListener('click', () => setDrawerTab(tab.dataset.tab));
    });
    drawer.querySelectorAll('[data-goto-tab]').forEach((btn) => {
      btn.addEventListener('click', () => setDrawerTab(btn.dataset.gotoTab));
    });

    const status = $('pricesStatus');
    let statusTimer = null;
    const flashStatus = (text) => {
      if (!status) return;
      status.textContent = text;
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => { status.textContent = ''; }, 3200);
    };

    document.querySelectorAll('[data-price-input]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.dataset.priceInput;
        if (!(key in state.prices)) return;
        const v = inp.valueAsNumber;
        if (!Number.isFinite(v)) return;
        state.prices[key] = Math.min(1000000, Math.max(0, Math.round(v)));
        savePrices();
        applyPriceChanges();
        flashStatus('Готово: новые цены уже в карточках, калькуляторе и записи');
      });
      inp.addEventListener('blur', () => {
        const key = inp.dataset.priceInput;
        if (key in state.prices) inp.value = state.prices[key];
      });
    });

    const resetBtn = $('pricesReset');
    if (resetBtn) resetBtn.addEventListener('click', () => {
      state.prices = { ...DEFAULT_PRICES };
      try { localStorage.removeItem(STORAGE_KEY); } catch (err) { /* пропускаем */ }
      syncPriceInputs();
      applyPriceChanges();
      flashStatus('Возвращены цены из примера');
      showToast('Цены сброшены к значениям из примера');
    });
  }

  // ============================================================
  // 8. МЕНЮ, ОБЩИЕ ОБРАБОТЧИКИ, КЛАВИАТУРА
  // ============================================================
  function closeNav() {
    const nav = $('mainNav');
    const burger = $('burger');
    if (!nav || !burger) return;
    nav.classList.remove('is-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Открыть меню');
  }

  function bindNav() {
    const nav = $('mainNav');
    const burger = $('burger');
    if (!nav || !burger) return;
    burger.addEventListener('click', () => {
      const open = nav.classList.toggle('is-open');
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Закрыть меню' : 'Открыть меню');
    });
    nav.addEventListener('click', (e) => {
      if (e.target.closest('a') || e.target.closest('.js-book')) closeNav();
    });
    document.addEventListener('click', (e) => {
      if (!nav.classList.contains('is-open')) return;
      if (e.target.closest('#mainNav') || e.target.closest('#burger')) return;
      closeNav();
    });
  }

  function trapFocus(e, container) {
    if (e.key !== 'Tab') return;
    const nodes = container.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
    const focusables = Array.from(nodes).filter((el) => !el.hidden && el.offsetParent !== null);
    if (!focusables.length) { e.preventDefault(); return; }
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function bindKeyboard() {
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (isBookingOpen()) { e.preventDefault(); closeBooking(); return; }
        if (drawer && !drawer.hidden) { e.preventDefault(); closeDrawer(); return; }
        closeNav();
        return;
      }
      if (e.key === 'Tab') {
        if (isBookingOpen() && modalDialog) trapFocus(e, modalDialog);
        else if (drawer && !drawer.hidden) trapFocus(e, drawer);
      }
    });
  }

  function bindGlobalClicks() {
    document.addEventListener('click', (e) => {
      const bookBtn = e.target.closest('.js-book');
      if (bookBtn) {
        openBooking(currentSelection());
      }
    });

    const priceGrid = $('priceGrid');
    if (priceGrid) priceGrid.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-book-service]');
      if (!btn) return;
      openBooking({ classId: state.calc.classId, serviceIds: new Set([btn.dataset.bookService]) });
    });

    const calcResult = $('calcResult');
    if (calcResult) calcResult.addEventListener('click', (e) => {
      if (e.target.closest('[data-calc-book]')) {
        openBooking(currentSelection());
      }
    });

    const calcClasses = $('calcClasses');
    if (calcClasses) calcClasses.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-calc-class]');
      if (!btn) return;
      state.calc.classId = btn.dataset.calcClass;
      updateCalcPricesUI();
      renderCalcResult();
    });

    const calcServices = $('calcServices');
    if (calcServices) calcServices.addEventListener('change', (e) => {
      const cb = e.target.closest('input[data-calc-service]');
      if (!cb) return;
      const id = cb.dataset.calcService;
      if (cb.checked) state.calc.serviceIds.add(id);
      else state.calc.serviceIds.delete(id);
      renderCalcResult();
    });
  }

  // ============================================================
  // 9. СТАРТ
  // ============================================================
  function init() {
    renderServices();
    renderCalcControls();
    renderCalcResult();
    bindGlobalClicks();
    bindBooking();
    bindDrawer();
    bindCompare();
    bindGallery();
    bindNav();
    bindKeyboard();
    syncPriceInputs();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
