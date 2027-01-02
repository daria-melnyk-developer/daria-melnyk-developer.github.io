/* Daria Melnyk — site behaviour: language switch, reveal on scroll and the three interactive app scenes. */
(() => {
  'use strict';

  // App Store link for WattNow. Set it once the app's App Store ID is known; while it's null the badge stays hidden.
  const WATTNOW_APP_STORE = 'https://apps.apple.com/app/id6834900654';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  /* ---------------- Language ---------------- */
  const dict = window.I18N;
  const stored = localStorage.getItem('lang');
  const urlLang = new URLSearchParams(location.search).get('lang');
  let lang = urlLang || stored || ((navigator.language || 'en').toLowerCase().startsWith('uk') ? 'uk' : 'en');
  if (!dict[lang]) lang = 'en';

  const t = (key, vars = {}) => {
    const s = (dict[lang] && dict[lang][key]) ?? dict.en[key] ?? key;
    return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  };

  const listeners = [];
  function applyLang() {
    document.documentElement.lang = lang;
    $$('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-html]').forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
    $$('[data-i18n-label]').forEach(el => el.setAttribute('aria-label', t(el.dataset.i18nLabel)));
    $$('[data-src-en]').forEach(img => { img.src = img.dataset[lang === 'uk' ? 'srcUk' : 'srcEn']; });
    $$('.lang button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    listeners.forEach(fn => fn());
    if (window.Scene) window.Scene.remeasure();
  }
  $$('.lang button').forEach(b => b.addEventListener('click', () => {
    lang = b.dataset.lang;
    localStorage.setItem('lang', lang);
    applyLang();
  }));

  /* ---------------- Top bar: solid once the page is scrolled ---------------- */
  const onScroll = () => document.documentElement.classList.toggle('scrolled', window.scrollY > 8);
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------- Reveal on scroll ---------------- */
  const io = new IntersectionObserver(entries => entries.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12 });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------------- The phone stages of WattNow and Readly ---------------- */
  // The phone on the stage faces the visitor. Dragging spins it all the way round; let go, and it comes back to face them
  function spinnable(stage) {
    const phone = $('.phone', stage), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    for (let z = 2; z < 17; z += 2) {
      const edge = document.createElement('i');
      edge.className = 'phone-edge';
      edge.style.transform = `translateZ(${-z}px)`;
      phone.prepend(edge);
    }
    let ry = 0, rx = 0, speed = 0, last = null, spin = 0;
    const turn = () => {
      stage.style.setProperty('--ry', ry.toFixed(2) + 'deg');
      stage.style.setProperty('--rx', rx.toFixed(2) + 'deg');
    };
    const settle = () => {
      const front = Math.round((ry + speed * 12) / 360) * 360;
      speed = speed * .9 + (front - ry) * .003;
      ry += speed;
      rx *= .9;
      if (Math.abs(front - ry) < .05 && Math.abs(speed) < .05) { ry = rx = speed = 0; turn(); return; }
      turn();
      spin = requestAnimationFrame(settle);
    };
    stage.addEventListener('pointerdown', e => {
      if (e.button) return;
      cancelAnimationFrame(spin);
      speed = 0;
      last = { x: e.clientX, y: e.clientY };
      stage.setPointerCapture(e.pointerId);
      stage.classList.add('dragging');
    });
    stage.addEventListener('pointermove', e => {
      if (!last) return;
      speed = Math.max(-14, Math.min(14, (e.clientX - last.x) * .5));
      ry += (e.clientX - last.x) * .5;
      if (e.pointerType === 'mouse') rx = Math.max(-24, Math.min(24, rx - (e.clientY - last.y) * .2));
      last = { x: e.clientX, y: e.clientY };
      stage.classList.add('spun');
      turn();
    });
    const release = () => {
      if (!last) return;
      last = null;
      stage.classList.remove('dragging');
      if (still) { ry = rx = speed = 0; turn(); } else spin = requestAnimationFrame(settle);
    };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    new IntersectionObserver((entries, obs) => {
      if (!entries[0].isIntersecting) return;
      obs.disconnect();
      stage.classList.add('in');
    }, { threshold: 0.35 }).observe(stage);
  }

  /* ---------------- Sound: a light switch, only after the visitor turns it on ---------------- */
  const Sound = (() => {
    const btn = $('#sound');
    let on = localStorage.getItem('sound') === 'on';
    let ac = null;
    const ctx = () => (ac ||= new (window.AudioContext || window.webkitAudioContext)());
    function sync() {
      if (!btn) return;
      btn.setAttribute('aria-pressed', String(on));
      btn.setAttribute('aria-label', t('sound'));
      btn.title = t('sound');
    }
    function click(at) {
      // Two short noise bursts through a band-pass filter: the snap of a wall switch
      const c = ctx(), len = Math.floor(c.sampleRate * 0.03);
      const buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 6);
      [0, 0.045].forEach((off, k) => {
        const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
        src.buffer = buf; bp.type = 'bandpass'; bp.frequency.value = k ? 1800 : 2600; bp.Q.value = 1.4;
        g.gain.value = k ? 0.35 : 0.6;
        src.connect(bp).connect(g).connect(c.destination);
        src.start(at + off);
      });
    }
    function hum(at, down) {
      // The fridge and the router going quiet, or waking up again
      const c = ctx(), o = c.createOscillator(), g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(down ? 100 : 45, at);
      o.frequency.exponentialRampToValueAtTime(down ? 38 : 100, at + 0.9);
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(0.08, at + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 1);
      o.connect(g).connect(c.destination);
      o.start(at); o.stop(at + 1.05);
    }
    function play(down) {
      if (!on) return;
      const c = ctx();
      if (c.state === 'suspended') c.resume();
      const now = c.currentTime + 0.02;
      click(now);
      hum(now + 0.05, down);
    }
    btn && btn.addEventListener('click', () => {
      on = !on;
      localStorage.setItem('sound', on ? 'on' : 'off');
      sync();
      if (on) play(false);
    });
    listeners.push(sync);
    return { play };
  })();

  /* ---------------- Chapter clocks: a dial beside the digits ---------------- */
  // When a chapter comes into view, the hands run from the previous chapter's time to this one, then the clock ticks on
  (function clocks() {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const marks = Array.from({ length: 60 }, (_, i) =>
      `<line class="${i % 15 === 0 ? 'big' : i % 5 === 0 ? 'mid' : ''}" x1="50" x2="50" y1="5.5" y2="${i % 15 === 0 ? 13 : i % 5 === 0 ? 10.5 : 7.5}" transform="rotate(${i * 6} 50 50)"/>`).join('');
    const SWEEP = 2200;
    let previous = 18 * 60;
    $$('[data-chapter]').forEach(chapter => {
      const digits = $('.clock', chapter), [h, m] = digits.textContent.split(':').map(Number);
      const from = previous, to = h * 60 + m + (h * 60 + m < from ? 1440 : 0);
      previous = h * 60 + m;
      const dial = document.createElement('span');
      dial.className = 'dial';
      dial.setAttribute('aria-hidden', 'true');
      dial.innerHTML = `<svg viewBox="0 0 100 100">${marks}<line class="hour" x1="50" y1="54" x2="50" y2="27"/><line class="minute" x1="50" y1="56" x2="50" y2="14"/><line class="second" x1="50" y1="60" x2="50" y2="11"/><circle cx="50" cy="50" r="3"/></svg>`;
      chapter.prepend(dial);
      const hour = $('.hour', dial), minute = $('.minute', dial), second = $('.second', dial);
      let now = still ? to : from;
      const show = time => {
        now = time;
        hour.style.transform = `rotate(${time / 2}deg)`;
        minute.style.transform = `rotate(${time * 6}deg)`;
        const t = Math.floor(time) % 1440;
        digits.textContent = `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
      };
      show(now);
      listeners.push(() => show(now));
      if (still) return;
      let state = 'waiting', visible = false, seconds = 0, timer = 0;
      const tick = () => { seconds++; second.style.transform = `rotate(${seconds * 6}deg)`; show(to + seconds / 60); };
      const go = () => { clearInterval(timer); if (visible) timer = setInterval(tick, 1000); };
      const sweep = start => time => {
        const k = Math.max(0, Math.min(1, (time - start) / SWEEP)), eased = k < .5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2;
        show(from + (to - from) * eased);
        if (k < 1) requestAnimationFrame(sweep(start)); else { state = 'ticking'; go(); }
      };
      new IntersectionObserver(([entry]) => {
        visible = entry.isIntersecting;
        if (state === 'ticking') go();
        else if (visible && state === 'waiting') { state = 'sweeping'; requestAnimationFrame(sweep(performance.now())); }
      }, { threshold: .6 }).observe(chapter);
    });
  })();

  /* ---------------- WattNow: power outage simulation ---------------- */
  (function wattnow() {
    const section = $('#wattnow');
    if (!section) return;
    if (WATTNOW_APP_STORE) { const a = $('#w-appstore'); a.href = WATTNOW_APP_STORE; a.hidden = false; }

    const CAPACITY_KWH = 5.12;      // Marstek Venus E
    const LOAD_W = 410;             // house load on the backup output
    const RESERVE = .12;            // the station keeps this charge, so the app doesn't count it
    // The outage runs fast until the moment on the phone's screenshots (61 %, 1 h 12 min without power) and stops there,
    // so the card and the phone show the same numbers. Change these together with the screenshots
    const SHOT = { charge: .61, elapsed: 72 * 60 };
    const REWIND_S = 3;             // real seconds from the start of the outage to that moment
    const ring = $('#w-ring'), C = 2 * Math.PI * 50;
    const toast = $('#w-toast');
    let outage = false, charge = 1, chargeAtStart = 1, simElapsed = 0, lastTick = 0, toastTimer = 0, raf = 0;

    const fmtDur = sec => {
      sec = Math.max(0, Math.round(sec));
      const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
      if (hh) return `${hh} ${t('unit.h')} ${mm} ${t('unit.m')}`;
      if (mm) return `${mm} ${t('unit.m')} ${String(ss).padStart(2, '0')} ${t('unit.s')}`;
      return `${ss} ${t('unit.s')}`;
    };

    function render() {
      const pct = Math.round(charge * 100);
      ring.style.strokeDashoffset = String(C * (1 - charge));
      $('#w-pct').textContent = pct + '%';
      $('#w-kwh').textContent = (CAPACITY_KWH * charge).toFixed(2).replace('.', lang === 'uk' ? ',' : '.') + ' ' + t('unit.kwh');
      $('#w-grid-w').textContent = (outage ? 0 : LOAD_W) + ' ' + t('unit.w');
      $('#w-home-w').textContent = LOAD_W + ' ' + t('unit.w');
      $('#w-backup').textContent = LOAD_W + ' ' + t('unit.w');
      $('#w-out').textContent = outage ? fmtDur(simElapsed) : '—';
      const hoursLeft = (CAPACITY_KWH * (charge - RESERVE) * 1000) / LOAD_W;
      $('#w-left').textContent = outage ? '≈ ' + fmtDur(hoursLeft * 3600) : '—';
      $('#w-status').textContent = t(outage ? 'w.onBattery' : 'w.onGrid');
      $('#w-toggle-label').textContent = t(outage ? 'w.turnOn' : 'w.turnOff');
      const tag = section.querySelector('.tagline');
      tag.innerHTML = t(outage ? 'w.taglineOut' : 'w.tagline');
    }

    function notify(title, body) {
      $('#w-toast-title').textContent = title;
      $('#w-toast-body').textContent = body;
      toast.classList.remove('show');
      void toast.offsetWidth;
      toast.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('show'), 4200);
    }

    function tick(now) {
      if (!outage) return;
      const dt = Math.min(.25, (now - lastTick) / 1000);
      lastTick = now;
      simElapsed = Math.min(SHOT.elapsed, simElapsed + dt * SHOT.elapsed / REWIND_S);
      charge = chargeAtStart + (SHOT.charge - chargeAtStart) * simElapsed / SHOT.elapsed;
      render();
      if (simElapsed < SHOT.elapsed) raf = requestAnimationFrame(tick);
    }

    function recharge() {
      // After the power comes back the station charges up again, a bit faster than real life
      if (outage || charge >= 1) return;
      charge = Math.min(1, charge + .02);
      render();
      setTimeout(recharge, 120);
    }

    function setOutage(v) {
      if (v === outage) return;
      outage = v;
      if (window.Scene) window.Scene.setOutage(outage);
      Sound.play(outage);
      section.classList.toggle('outage', outage);
      if (outage) {
        simElapsed = 0;
        chargeAtStart = charge;
        lastTick = performance.now();
        notify(t('w.lostTitle'), t('w.lostBody', { pct: Math.round(charge * 100) }));
        raf = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(raf);
        notify(t('w.backTitle'), t('w.backBody', { dur: fmtDur(simElapsed) }));
        setTimeout(recharge, 600);
      }
      render();
    }

    let touched = false;
    $('#w-toggle').addEventListener('click', () => { touched = true; setOutage(!outage); });

    // The story: the WattNow chapter is lit, and the power goes out on its own when the next one, Readly at 22:30, comes
    // into view. Back at WattNow the light returns, unless the visitor has used the button
    new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !touched) setOutage(true); }, { threshold: 1 })
      .observe($('#readly .chapter'));
    new IntersectionObserver(([entry]) => { if (entry.isIntersecting && !touched) setOutage(false); }, { threshold: 0.3 })
      .observe($('.energy', section));

    listeners.push(render);

    spinnable($('#w-stage'));

    // The three looks on the stage phone. They change by themselves until the visitor chooses one or switches the power
    const looks = $('#w-looks'), stage = $('#w-stage'), buttons = $$('button', looks);
    const show = look => {
      looks.dataset.look = stage.dataset.look = look;
      buttons.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.look === look)));
    };
    let chosen = matchMedia('(prefers-reduced-motion: reduce)').matches, timer = 0;
    const stop = () => { chosen = true; clearInterval(timer); };
    buttons.forEach(b => b.addEventListener('click', () => { stop(); show(b.dataset.look); }));
    $('#w-toggle').addEventListener('click', stop);
    new IntersectionObserver(([entry]) => {
      clearInterval(timer);
      const order = buttons.map(b => b.dataset.look);
      if (entry.isIntersecting && !chosen) timer = setInterval(() => show(order[(order.indexOf(looks.dataset.look) + 1) % order.length]), 5000);
    }, { threshold: 0.3 }).observe(stage);
  })();

  /* ---------------- Heroes of Hire: wake the server early ---------------- */
  // It sleeps when nobody plays and needs up to half a minute to start. One small request at the visitor's first
  // move, and one more at the Heroes chapter, so the gates are open by the time they are clicked.
  (function wakeHeroes() {
    const link = $('.gate-btn'), section = $('#heroes');
    if (!link || !section) return;
    let last = 0;
    const wake = () => {
      if (last && Date.now() - last < 240000) return;
      last = Date.now();
      fetch(link.origin + '/actuator/health', { mode: 'no-cors', credentials: 'omit', cache: 'no-store' }).catch(() => {});
    };
    ['scroll', 'pointerdown', 'keydown'].forEach(type => addEventListener(type, wake, { once: true, passive: true }));
    new IntersectionObserver(([entry]) => { if (entry.isIntersecting) wake(); }).observe(section);
  })();

  /* ---------------- Readly: reading plan (same rules as ReadingPlanCalculator) ---------------- */
  (function readly() {
    const total = $('#r-total'), current = $('#r-current'), date = $('#r-date');
    if (!total) return;
    const DAY = 86400000;
    const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const today = startOfDay(new Date());
    date.value = iso(new Date(today.getTime() + 12 * DAY));
    date.min = iso(today);

    const fmtDate = (d, withWeekday) => d.toLocaleDateString(lang === 'uk' ? 'uk-UA' : 'en-US',
      withWeekday ? { weekday: 'short', day: 'numeric', month: 'short' } : { day: 'numeric', month: 'short' });

    // Nine pages are already read today, as on the phone beside the planner. The steps add to them, a typed page starts a new day
    let readToday = 9;

    // While a field is cleared for typing, the plan keeps using the old number shown as its hint
    const num = el => parseInt(el.value === '' ? el.placeholder : el.value, 10);
    function render() {
      const T = Math.max(1, Math.min(5000, num(total) || 1));
      const done = Math.max(0, Math.min(T, num(current) || 0));
      const ring = $('#r-ring'), C = 2 * Math.PI * 42;
      const frac = done / T;
      const show = (today, left = null) => { updateStage(done, T, frac, today); updateWidgets(done, T, frac, left); };
      ring.style.strokeDashoffset = String(C * (1 - frac));
      $('#r-pct').textContent = Math.round(frac * 100) + '%';

      const perDay = $('#r-perday');
      const remaining = T - done;

      if (remaining <= 0) {
        perDay.innerHTML = `${t('r.done')}`;
        show(t('r.finish'));
        return;
      }
      if (!date.value) {
        perDay.innerHTML = `${t('r.left', { n: remaining })}<small>${t('r.noDate')}</small>`;
        show('');
        return;
      }
      const [y, m, d] = date.value.split('-').map(Number);
      const target = new Date(y, m - 1, d);
      const remainingDays = Math.round((target - today) / DAY) + 1;
      if (remainingDays <= 0) {
        perDay.innerHTML = `${t('r.left', { n: remaining })}<small>${t('r.past')}</small>`;
        show('');
        return;
      }

      // ReadingGoalCalculator: the goal is set in the morning, so the pages read today count towards it
      const daily = Math.ceil((remaining + readToday) / remainingDays);
      perDay.innerHTML = `${daily === 1 ? t('r.perDayOne') : t('r.perDay', { n: daily })}<small>${t('r.until', { date: fmtDate(target) })} · ${t('r.left', { n: remaining })}</small>`;

      show(daily === 1 ? t('r.perDayOne') : t('r.perDay', { n: daily }), Math.max(0, daily - readToday));
    }

    // The reading room beside the planner: its shelf fills with the pages read, the two widgets show the same numbers,
    // and the phone goes through its screens until the visitor starts planning
    const stage = $('#r-stage'), bars = $('.rw-bars', stage), BARS = 56;
    const widgets = $('#r-widgets'), widgetBars = $('.rw-bars', widgets);
    [bars, widgetBars].forEach(box => {
      for (let i = 0; i < BARS; i++) {
        const bar = document.createElement('i');
        bar.style.height = (86 + Math.abs(Math.sin(i * 12.9898) * 43758.5453 % 1) * 14).toFixed(1) + '%';
        bar.style.transitionDelay = i * 9 + 'ms';
        box.appendChild(bar);
      }
    });
    const light = (box, frac) => {
      const lit = Math.round(frac * BARS);
      [...box.children].forEach((bar, i) => { bar.className = i < lit ? 'on' : ''; if (i === lit - 1 && frac < 1) bar.classList.add('now'); });
    };

    // Twenty weeks of reading days, Monday first: twelve in a row up to today, and two earlier ones
    const weekday = (today.getDay() + 6) % 7, now = 19 * 7 + weekday;
    for (let i = 0; i < 140; i++) {
      const day = document.createElement('i');
      if (i > now) day.className = 'later';
      else if (i > now - 12) day.className = i % 3 ? 'on' : 'on some';
      else if (i === 46 || i === 107) day.className = 'on';
      if (i === now) day.classList.add('today');
      $('.hw-days', widgets).appendChild(day);
    }

    // The Home Screen widgets under the text say what the app's own widgets would say for this plan
    function updateWidgets(done, T, frac, left) {
      const set = (key, text) => $$(`[data-rs=${key}]`, widgets).forEach(el => { el.textContent = text; });
      const pagesToday = n => t('r.today.' + new Intl.PluralRules(lang).select(n), { n });
      set('page', done);
      set('total', T);
      set('pct', Math.round(frac * 100) + '%');
      set('ofPages', t('r.ofPages', { n: done, total: T }));
      set('leftToday', done >= T ? t('r.finished') : left === null ? '' : left ? pagesToday(left) : t('r.todayDone'));
      set('oneLeft', pagesToday(1));
      set('streak', t('r.streak'));
      light(widgetBars, frac);
      widgets.style.setProperty('--done', frac.toFixed(3));
    }
    spinnable(stage);
    let seen = false, latest = null, screens = 0;
    function updateStage(...args) {
      latest = args;
      if (!seen) return;
      const [done, T, frac, today] = args;
      const set = (key, text) => $$(`[data-rs=${key}]`, stage).forEach(el => { el.textContent = text; });
      set('page', done);
      set('total', T);
      set('today', today);
      set('pct', Math.round(frac * 100) + '%');
      set('exact', (frac * 100).toLocaleString(lang === 'uk' ? 'uk-UA' : 'en-US', { maximumFractionDigits: 1 }) + '%');
      light(bars, frac);
      stage.style.setProperty('--done', frac.toFixed(3));
      stage.dataset.shelf = frac >= 1 ? 'full' : frac >= .5 ? 'half' : frac > 0 ? 'few' : 'empty';
    }
    const planned = () => {
      clearInterval(screens);
      screens = -1;
      stage.dataset.screen = num(current) >= num(total) ? 'history' : 'plan';
    };
    new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) { if (screens > 0) { clearInterval(screens); screens = 0; } return; }
      if (!seen) { seen = true; setTimeout(() => updateStage(...latest), 700); }
      if (!screens && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const order = ['today', 'plan', 'history'];
        screens = setInterval(() => { stage.dataset.screen = order[(order.indexOf(stage.dataset.screen) + 1) % 3]; }, 5000);
      }
    }, { threshold: .35 }).observe(stage);
    $$('[data-add]').forEach(b => b.addEventListener('click', () => {
      const page = num(current) || 0;
      current.value = Math.min(num(total) || 1, page + Number(b.dataset.add));
      readToday += Math.max(0, current.value - page);
      planned();
      render();
    }));

    [total, current, date].forEach(el => el.addEventListener('input', () => { if (el !== date) readToday = 0; planned(); render(); }));
    [total, current].forEach(el => {
      el.addEventListener('focus', () => { if (el.value !== '') { el.placeholder = el.value; el.value = ''; } });
      el.addEventListener('blur', () => { if (el.value === '') el.value = el.placeholder; el.placeholder = ''; render(); });
    });
    listeners.push(render);
  })();

  /* ---------------- Heroes of Hire: realm map and question card ---------------- */
  (function heroes() {
    const map = $('#h-map');
    if (!map) return;
    const topics = window.HOH_TOPICS;
    const card = $('#h-card');
    let current = 1, xp = 35, level = 3;

    // A painted castle that brightens as its topic is mastered, with a gold progress bar
    function castleArt(tp) {
      return `<span class="c-art" style="--m:${tp.mastery / 100}" aria-hidden="true">
        <img src="assets/img/heroes/castles/${tp.id}.jpg" alt="" width="480" height="320" loading="lazy">
        <i class="c-bar"><b style="width:${tp.mastery}%"></b></i>
      </span>`;
    }

    topics.forEach((tp, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'castle';
      b.dataset.i = i;
      b.innerHTML = castleArt(tp) + `<span class="c-name"></span>`;
      b.addEventListener('click', () => select(i));
      map.appendChild(b);
    });

    function renderSkills() {
      const list = $('#h-skills');
      list.innerHTML = '';
      topics.slice(0, 5).forEach(tp => {
        const li = document.createElement('li');
        li.innerHTML = `<span>${tp.name[lang]}</span><span class="bar"><i style="width:${tp.mastery}%"></i></span>`;
        list.appendChild(li);
      });
    }

    function renderStats() {
      $('#h-lvl').textContent = t('h.level', { n: level });
      $('#h-xp').textContent = `${xp} / 100 XP`;
      $('#h-xpbar').style.width = xp + '%';
    }

    function select(i) {
      current = i;
      const tp = topics[i];
      const wasFlipped = card.classList.contains('flipped');
      card.classList.remove('flipped');
      $$('.castle', map).forEach((b, j) => b.setAttribute('aria-pressed', String(j === i)));
      // Wait for the card to turn back before swapping the text, so the answer doesn't flash
      setTimeout(() => {
        $('#h-topic').textContent = tp.name[lang];
        $('#h-level').textContent = tp.level;
        $('#h-q').innerHTML = tp.q[lang];
        $('#h-a').innerHTML = tp.a[lang];
      }, wasFlipped ? 350 : 0);
    }

    function render() {
      $$('.castle', map).forEach((b, i) => { b.querySelector('.c-name').textContent = topics[i].name[lang]; });
      renderSkills();
      renderStats();
      select(current);
    }

    // On phones the card is taller than the screen: after it turns, make sure its first line is visible
    const showCardTop = () => { if (card.getBoundingClientRect().top < 84) card.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
    $('#h-reveal').addEventListener('click', () => { card.classList.add('flipped'); showCardTop(); });
    $('#h-back').addEventListener('click', () => card.classList.remove('flipped'));
    $('#h-next').addEventListener('click', () => { select((current + 1) % topics.length); showCardTop(); });
    $('#h-knew').addEventListener('click', e => {
      const tp = topics[current];
      tp.mastery = Math.min(100, tp.mastery + 15);
      xp += 10;
      if (xp >= 100) { xp -= 100; level += 1; }
      const pop = document.createElement('span');
      pop.className = 'xp-pop';
      pop.textContent = '+10 XP';
      const r = e.currentTarget.getBoundingClientRect(), host = card.getBoundingClientRect();
      pop.style.left = (r.left - host.left + r.width / 2 - 30) + 'px';
      pop.style.top = (r.top - host.top - 10) + 'px';
      card.appendChild(pop);
      setTimeout(() => pop.remove(), 1100);
      const btn = map.children[current];
      btn.innerHTML = castleArt(tp) + `<span class="c-name">${tp.name[lang]}</span>`;
      btn.setAttribute('aria-pressed', 'true');
      renderSkills();
      renderStats();
      setTimeout(() => select((current + 1) % topics.length), 900);
    });

    listeners.push(render);
  })();

  applyLang();
})();
