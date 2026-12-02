/* The story backdrop: a Kyiv block of flats from sunset to dawn.
   Scrolling moves the time of day; the WattNow demo can switch the block's power off (Scene.setOutage). */
(() => {
  'use strict';
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const scene = document.getElementById('scene');
  if (!scene) return;
  const SVG = 'http://www.w3.org/2000/svg';
  const GROUND = 640;

  /* ---------- Buildings and windows ---------- */
  // x, width, floors, columns, floor height. The panel block in the middle holds "our" flat.
  const buildings = [
    { x: 30, w: 150, floors: 5, cols: 3, fh: 40 },
    { x: 210, w: 300, floors: 7, cols: 6, fh: 42 },
    { x: 560, w: 480, floors: 9, cols: 10, fh: 46, main: true },
    { x: 1080, w: 210, floors: 11, cols: 4, fh: 40 },
    { x: 1400, w: 180, floors: 6, cols: 3, fh: 42 }
  ];
  // More houses beyond the edges of the view box, seen on wide windows
  (function addSides() {
    let r = 11;
    const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const [from, to] of [[-1500, 0], [1600, 3100]]) {
      let x = from + 10;
      while (x < to - 120) {
        const w = 130 + Math.round(rand() * 130);
        if (x + w > to - 10) break;
        const cols = Math.max(2, Math.round(w / 48));
        buildings.push({ x, w, floors: 4 + Math.round(rand() * 6), cols, fh: 40 + Math.round(rand() * 4) });
        x += w + 20 + Math.round(rand() * 40);
      }
    }
  })();
  const OUR = { building: 2, floor: 3, col: 6 }; // floor counted from the ground
  const warm = ['#ffd98a', '#ffe2a6', '#ffcf73', '#fff0cc', '#ffd98a', '#b9d4ff'];
  const group = document.getElementById('buildings');
  const windows = [];
  let ourWin, ourGlow;

  // Deterministic randomness, so the block looks the same on every visit
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const el = (name, attrs, parent = group) => {
    const n = document.createElementNS(SVG, name);
    for (const k in attrs) n.setAttribute(k, attrs[k]);
    parent.appendChild(n);
    return n;
  };


  // Our flat: a wide window with a person inside. Pose follows the chapter: phone, book, laptop.
  const poses = {};
  function buildOurFlat(x, y, W, h) {
    const H = h * 1.5, Y = y - h * 0.5;
    ourGlow = el('circle', { cx: x + W / 2, cy: Y + H / 2, r: 46, fill: '#ffd98a', filter: 'url(#glow)', class: 'our-glow' });
    ourWin = el('rect', { x, y: Y, width: W, height: H, rx: 2, class: 'win our' });
    el('rect', { x: x + W / 2 - 1, y: Y, width: 2, height: H, fill: '#1a1e2c', opacity: .55 }); // window frame
    const g = el('g', { transform: `translate(${x} ${Y})`, class: 'person' });
    const ink = '#0b0d15';
    const P = (name) => (poses[name] = el('g', { class: 'pose' }, g));
    // Shared body: head and shoulders, sitting a little left of centre
    const body = el('g', {}, g);
    el('circle', { cx: 26, cy: H - 21, r: 5, fill: ink }, body);
    el('path', { d: `M14 ${H} Q15 ${H - 13} 26 ${H - 14} Q37 ${H - 13} 38 ${H} Z`, fill: ink }, body);
    // Phone: a small bright screen at chest height
    const phone = P('phone');
    el('rect', { x: 30, y: H - 12, width: 4, height: 7, rx: 1, fill: '#ffe3a1' }, phone);
    // Book: an open book in front
    const book = P('book');
    el('path', { d: `M30 ${H - 8} l7 -3 l7 3 v4 l-7 -2 l-7 2 z`, fill: ink }, book);
    // Laptop: lid facing the person, with a violet glow on the face
    const laptop = P('laptop');
    el('path', { d: `M36 ${H - 2} l4 -12 h12 l-4 12 z`, fill: ink }, laptop);
    el('rect', { x: 34, y: H - 3, width: 20, height: 3, fill: ink }, laptop);
    el('circle', { cx: 30, cy: H - 21, r: 3, fill: '#a38eff', opacity: .55 }, laptop);
  }

  buildings.forEach((b, bi) => {
    const h = b.floors * b.fh + 26;
    const top = GROUND - h;
    el('rect', { x: b.x, y: top, width: b.w, height: h, fill: 'url(#nearGrad)' });
    el('rect', { x: b.x - 4, y: top - 6, width: b.w + 8, height: 8, fill: '#20253a' });
    if (b.main) {
      // Roof details and balcony lines of a typical panel block
      el('rect', { x: b.x + 60, y: top - 30, width: 46, height: 26, fill: '#191d2b' });
      el('rect', { x: b.x + 380, y: top - 22, width: 30, height: 18, fill: '#191d2b' });
      el('path', { d: `M${b.x + 120} ${top - 6} v-34 M${b.x + 112} ${top - 34} h16`, stroke: '#2a3048', 'stroke-width': 2 });
    }
    const gap = b.w / b.cols;
    const ww = Math.min(30, gap * 0.56), wh = b.fh * 0.5;
    for (let f = 0; f < b.floors; f++) {
      const y = GROUND - 14 - (f + 1) * b.fh + (b.fh - wh) / 2;
      if (b.main) el('rect', { x: b.x + 6, y: y + wh + 6, width: b.w - 12, height: 2, fill: '#262b3f' });
      for (let c = 0; c < b.cols; c++) {
        const x = b.x + c * gap + (gap - ww) / 2;
        const isOur = bi === OUR.building && f === OUR.floor && c === OUR.col;
        if (bi === OUR.building && f === OUR.floor && c === OUR.col + 1) continue; // taken by our wide window
        if (isOur) {
          buildOurFlat(x, y, gap + ww, wh);
          continue;
        }
        const r = el('rect', { x, y, width: ww, height: wh, rx: 2, class: 'win' });
        r.style.setProperty('--c', warm[Math.floor(rnd() * warm.length)]);
        r.style.transitionDelay = (rnd() * 0.9).toFixed(2) + 's';
        windows.push({ r, t: rnd(), on: null });
      }
    }
  });

  (function farSides() {
    const far = scene.querySelector('.far');
    let r = 5;
    const rand = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (const [from, to] of [[-1500, 0], [1600, 3100]]) {
      let d = `M${from} ${GROUND} `, x = from;
      while (x < to) {
        const w = 60 + rand() * 90, h = 120 + rand() * 170;
        d += `V${GROUND - h} h${w.toFixed(0)} `;
        x += w;
      }
      d += `V${GROUND} Z`;
      el('path', { d }, far);
    }
  })();

  // Portrait and normal windows: crop the sides and keep the full height.
  // Wide, short windows: show the whole height (the Motherland's sword included); the side houses fill the rest.
  const city = scene.querySelector('.city');
  function fit() {
    const r = city.getBoundingClientRect();
    const wide = r.width / r.height > 1600 / 640;
    city.setAttribute('preserveAspectRatio', wide ? 'xMidYMax meet' : 'xMidYMax slice');
    // Houses outside the view box are drawn only when they're needed; on phones they'd widen the page
    city.style.overflow = wide ? 'visible' : 'hidden';
  }
  fit();
  window.addEventListener('resize', fit);

  /* ---------- Time of day: one key frame per chapter ---------- */
  // sky top, sky bottom, night (stars and moon), lit windows share, our window colour, dawn glow
  const frames = [
    { sel: '.hero', sky1: '#161b40', sky2: '#a5523f', night: .35, lit: .72, our: '#ffd98a', dawn: 0, moonX: 78, moonY: 30, pose: null },
    { sel: '#wattnow', sky1: '#0a0e27', sky2: '#2a2452', night: .8, lit: .72, litOut: .02, our: '#ffd98a', ourOut: '#ffb020', dawn: 0, moonX: 66, moonY: 18, pose: 'phone' },
    { sel: '#readly', sky1: '#05070f', sky2: '#0f1a26', night: 1, lit: .03, our: '#ffcf7a', dawn: 0, moonX: 50, moonY: 12, pose: 'book' },
    { sel: '#heroes', sky1: '#04050c', sky2: '#171a38', night: 1, lit: .015, our: '#a38eff', dawn: 0, moonX: 34, moonY: 16, pose: 'laptop' },
    { sel: '#about', sky1: '#1a2346', sky2: '#d98a55', night: .12, lit: .4, our: '#ffe2a8', dawn: 1, moonX: 20, moonY: 34, pose: null }
  ];
  let outage = false;
  let anchors = [];
  function measure() {
    anchors = frames.map(f => {
      const s = document.querySelector(f.sel);
      if (!s) return 0;
      const r = s.getBoundingClientRect();
      return r.top + window.scrollY + Math.min(r.height * 0.35, window.innerHeight * 0.6);
    });
  }

  const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const mix = (a, b, t) => { const x = hex(a), y = hex(b); return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(',')})`; };
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = t => t * t * (3 - 2 * t);
  const val = (f, key) => (outage && f[key + 'Out'] !== undefined ? f[key + 'Out'] : f[key]);

  const sky = scene.querySelector('.sky'), dawn = scene.querySelector('.dawn-glow'), moon = scene.querySelector('.moon');
  let night = .35;

  function update() {
    const y = window.scrollY + window.innerHeight * 0.5;
    let i = 0;
    while (i < anchors.length - 1 && y >= anchors[i + 1]) i++;
    const a = frames[i], b = frames[Math.min(i + 1, frames.length - 1)];
    const span = anchors[i + 1] - anchors[i];
    const t = i === frames.length - 1 || !span ? 0 : smooth(Math.max(0, Math.min(1, (y - anchors[i]) / span)));

    sky.style.background = `linear-gradient(180deg, ${mix(a.sky1, b.sky1, t)} 0%, ${mix(a.sky2, b.sky2, t)} 100%)`;
    night = lerp(a.night, b.night, t);
    dawn.style.opacity = lerp(a.dawn, b.dawn, t);
    moon.style.opacity = night;
    moon.style.left = lerp(a.moonX, b.moonX, t) + '%';
    // On phones the text fills the upper half, so the moon stays close to the top edge
    const my = lerp(a.moonY, b.moonY, t);
    moon.style.top = (window.innerWidth < 720 ? 8 + my * .1 : my) + '%';

    const lit = lerp(val(a, 'lit'), val(b, 'lit'), t);
    for (const w of windows) {
      const on = w.t < lit;
      if (on !== w.on) { w.on = on; w.r.classList.toggle('on', on); }
    }
    const ourColor = mix(val(a, 'our'), val(b, 'our'), t);
    ourWin.style.fill = ourColor;
    ourGlow.setAttribute('fill', ourColor);

    const pose = (t < .5 ? a : b).pose;
    for (const name in poses) poses[name].classList.toggle('on', name === pose);
    scene.classList.toggle('someone-home', !!pose);
  }

  let queued = false;
  const schedule = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; update(); }); } };
  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', () => { measure(); schedule(); });
  window.addEventListener('load', () => { measure(); update(); });

  /* ---------- Stars ---------- */
  const canvas = document.getElementById('stars');
  const ctx = canvas.getContext('2d');
  const colors = ['#3ddc84', '#19c9c3', '#a38eff', '#e0b054', '#ffffff'];
  let cw, ch, stars = [];
  function resizeStars() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    cw = canvas.clientWidth; ch = canvas.clientHeight;
    canvas.width = cw * dpr; canvas.height = ch * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    stars = Array.from({ length: Math.round((cw * ch) / 7000) }, () => ({
      x: Math.random() * cw, y: Math.random() * ch * 0.7,
      r: Math.random() * 1.3 + .3,
      c: colors[Math.random() < .8 ? 4 : Math.floor(Math.random() * 4)],
      p: Math.random() * Math.PI * 2
    }));
  }
  let mx = 0, my = 0;
  window.addEventListener('pointermove', e => { mx = e.clientX / cw - .5; my = e.clientY / ch - .5; }, { passive: true });
  function drawStars(time) {
    ctx.clearRect(0, 0, cw, ch);
    if (night > 0.02) {
      for (const s of stars) {
        ctx.globalAlpha = night * (.35 + .65 * Math.abs(Math.sin(time / 1500 + s.p)));
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x + mx * s.r * 12, s.y + my * s.r * 12, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    if (!reduceMotion) requestAnimationFrame(drawStars);
  }
  resizeStars();
  window.addEventListener('resize', resizeStars);
  requestAnimationFrame(drawStars);

  measure();
  update();

  window.Scene = {
    setOutage(v) { outage = !!v; scene.classList.toggle('outage', outage); update(); },
    remeasure() { measure(); update(); }
  };
})();
