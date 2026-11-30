/* ══════════════════════════════════════════════════════════
   THE CITY IS WAITING — cinematic countdown for HAMZA
   Dependency-free: runs from file:// or any static host.
   ══════════════════════════════════════════════════════════ */
(() => {
'use strict';

/* ───────────── CONFIG (edit here) ───────────── */
const TARGET = Date.parse('2026-12-08T00:00:00+05:00');   // Dec 8, 2026 · 12:00 AM PKT (UTC+5)

// Shown ONLY when the countdown reaches zero. Edit freely.
const REVEAL = {
  eyebrow:   'MISSION COMPLETE',
  title:     'HAPPY BIRTHDAY, HAMZA',
  message:   'Your birthday message goes here. Edit REVEAL in js/main.js.',
  signature: '— YOUR NAME'
};

/* ───────────── Helpers ───────────── */
const $  = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const rand = (a, b) => a + Math.random() * (b - a);
const wait = ms => new Promise(r => setTimeout(r, ms));
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const LOW = innerWidth < 700 || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 2;
const root = document.documentElement;
if (LOW) root.classList.add('low');
if (reduce) root.classList.add('reduce');

const el = {
  world: $('#world'), cam: $('#cam'), roof: $('#roof'), roofFrame: $('#roof-frame'),
  logo: $('#logo'), vLogo: $('#v-logo'), vRoof: $('#v-roof'), vRain: $('#v-rain'),
  sweep: $('#logo-sweep'), mist: $('#mist'), rain: $('#rain'), flash: $('#flash'),
  tCity: $('.t-city'), tDate: $('.t-date'), skip: $('#skip'), sound: $('#sound'),
  soundLabel: $('#sound-label'), loader: $('#loader'), enter: $('#enter'),
  bar: $('#ld-bar'), status: $('#ld-status'), reveal: $('#reveal')
};

function opacity(node, to, ms = 1000, ease = 'ease') {
  node.style.transition = `opacity ${ms}ms ${ease}`;
  requestAnimationFrame(() => { node.style.opacity = to; });
}

/* ───────────── Sound design ─────────────
   Plain <audio> elements: works on file:// and respects autoplay rules
   (nothing plays until the visitor presses ENTER).                      */
const Sound = {
  on: true,
  ch: {},
  defs: { drone: true, wind: true, rain: true, thunder: false, braam: false, whoosh: false },
  init() {
    for (const [name, loop] of Object.entries(this.defs)) {
      const a = new Audio();
      a.preload = 'auto'; a.loop = loop; a.src = `assets/audio/${name}.mp3`;
      this.ch[name] = { el: a, vol: 0, raf: 0, timer: 0 };
    }
  },
  apply(c) { c.el.volume = Math.max(0, Math.min(1, c.vol * (this.on ? 1 : 0))); },
  set(name, v) { const c = this.ch[name]; c.vol = v; this.apply(c); },
  play(name, v = 0) {
    const c = this.ch[name]; this.set(name, v);
    const p = c.el.play(); if (p && p.catch) p.catch(() => {});
  },
  fade(name, to, ms, stopAtZero = false) {
    const c = this.ch[name], from = c.vol, t0 = performance.now();
    cancelAnimationFrame(c.raf);
    const step = now => {
      const k = Math.min(1, (now - t0) / ms);
      this.set(name, from + (to - from) * k);
      if (k < 1) c.raf = requestAnimationFrame(step);
      else if (stopAtZero && to === 0) c.el.pause();
    };
    c.raf = requestAnimationFrame(step);
  },
  thunder(power = 1) {
    const c = this.ch.thunder;
    try { c.el.currentTime = rand(0, 44); } catch (e) {}
    this.play('thunder', Math.min(1, .62 * power + .12));
    clearTimeout(c.timer);
    c.timer = setTimeout(() => this.fade('thunder', 0, 2600, true), rand(3800, 6200));
  },
  toggle() {
    this.on = !this.on;
    Object.values(this.ch).forEach(c => this.apply(c));
    el.sound.setAttribute('aria-pressed', String(this.on));
    el.soundLabel.textContent = this.on ? 'SOUND ON' : 'SOUND OFF';
    try { localStorage.setItem('hz-sound', this.on ? '1' : '0'); } catch (e) {}
  }
};
Sound.init();
try { if (localStorage.getItem('hz-sound') === '0') { Sound.on = false; el.sound.setAttribute('aria-pressed', 'false'); el.soundLabel.textContent = 'SOUND OFF'; } } catch (e) {}
el.sound.addEventListener('click', () => Sound.toggle());

/* ───────────── Procedural fog (tileable fbm noise) ───────────── */
function makeFog(size, seed) {
  let s = seed;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'), img = ctx.createImageData(size, size);
  const octaves = [4, 8, 16, 32].map(n => {
    const g = new Float32Array(n * n); for (let i = 0; i < g.length; i++) g[i] = rnd();
    return { n, g };
  });
  const sm = t => t * t * (3 - 2 * t);
  const sample = (o, x, y) => {
    const fx = x * o.n, fy = y * o.n, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = sm(fx - x0), ty = sm(fy - y0);
    const at = (i, j) => o.g[((j % o.n + o.n) % o.n) * o.n + ((i % o.n + o.n) % o.n)];
    const a = at(x0, y0), b = at(x0 + 1, y0), cc = at(x0, y0 + 1), d = at(x0 + 1, y0 + 1);
    return (a + (b - a) * tx) + ((cc + (d - cc) * tx) - (a + (b - a) * tx)) * ty;
  };
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let v = 0, amp = .5, tot = 0;
    for (const o of octaves) { v += sample(o, x / size, y / size) * amp; tot += amp; amp *= .5; }
    v /= tot;
    const a = Math.max(0, Math.min(1, (v - .36) * 2.6));
    const i = (y * size + x) * 4;
    img.data[i] = 150; img.data[i + 1] = 170; img.data[i + 2] = 192; img.data[i + 3] = a * a * 255;
  }
  ctx.putImageData(img, 0, 0);
  return `url(${c.toDataURL('image/png')})`;
}
function makeGrain() {
  const c = document.createElement('canvas'); c.width = c.height = 160;
  const ctx = c.getContext('2d'), img = ctx.createImageData(160, 160);
  for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  return `url(${c.toDataURL('image/png')})`;
}
try {
  $('.fog-a').style.backgroundImage = makeFog(LOW ? 128 : 256, 7);
  $('.fog-b').style.backgroundImage = makeFog(LOW ? 128 : 256, 91);
  $('#grain').style.backgroundImage = makeGrain();
} catch (e) { /* fog is decorative */ }

/* ───────────── Rain (foreground particles) ───────────── */
const rc = el.rain, rx = rc.getContext('2d');
let W = 0, H = 0, drops = [], rainLive = false;
const newDrop = init => {
  const near = Math.random() < .3;
  return { x: rand(-100, W + 100), y: init ? rand(0, H) : -50, l: near ? rand(26, 56) : rand(10, 24), v: near ? rand(1500, 2000) : rand(850, 1200), near };
};
function sizeRain() {
  const dpr = Math.min(devicePixelRatio || 1, 1.5);
  W = innerWidth; H = innerHeight;
  rc.width = W * dpr; rc.height = H * dpr; rx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const n = (LOW || reduce) ? 0 : Math.min(240, Math.floor(W * H / 9000));
  drops = Array.from({ length: n }, () => newDrop(true));
}
const SLANT = .2;
function drawRain(dt) {
  rx.clearRect(0, 0, W, H);
  for (const near of [false, true]) {
    rx.strokeStyle = near ? 'rgba(205,222,240,.30)' : 'rgba(170,195,225,.16)';
    rx.lineWidth = near ? 1.3 : .8;
    rx.beginPath();
    for (const d of drops) {
      if (d.near !== near) continue;
      d.y += d.v * dt; d.x -= d.v * dt * SLANT;
      if (d.y > H + 60) Object.assign(d, newDrop(false), { x: rand(0, W + 200) });
      rx.moveTo(d.x, d.y); rx.lineTo(d.x + d.l * SLANT, d.y - d.l);
    }
    rx.stroke();
  }
}

/* ───────────── Parallax + main render loop ───────────── */
const layers = $$('.p').map(n => ({ n, d: +n.dataset.depth }));
let mx = 0, my = 0, cx = 0, cy = 0, lastMove = 0, last = performance.now();
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  mx = (e.clientX / innerWidth - .5) * 2; my = (e.clientY / innerHeight - .5) * 2; lastMove = performance.now();
}, { passive: true });
function loop(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  if (!reduce) {
    const idle = now - lastMove > 4000;
    const tx = idle ? Math.sin(now / 9000) * .5 : mx, ty = idle ? Math.cos(now / 11000) * .25 : my;
    cx += (tx - cx) * .05; cy += (ty - cy) * .05;
    for (const l of layers) l.n.style.transform = `translate3d(${(-cx * l.d).toFixed(2)}px,${(-cy * l.d * .55).toFixed(2)}px,0)`;
  }
  if (rainLive && drops.length) drawRain(dt);
  requestAnimationFrame(loop);
}
sizeRain();
addEventListener('resize', sizeRain);
requestAnimationFrame(loop);

document.addEventListener('visibilitychange', () => {
  if (document.hidden) { el.vRain.pause(); }
  else if (rainLive) { el.vRain.play().catch(() => {}); }
});

/* ───────────── Lightning ───────────── */
function lightning(power = 1, thunder = true) {
  const p = Math.min(1.4, power);
  if (!reduce) {
    el.flash.animate([
      { opacity: 0 }, { opacity: .5 * p, offset: .06 }, { opacity: .1 * p, offset: .16 },
      { opacity: .9 * p, offset: .26 }, { opacity: .18 * p, offset: .45 }, { opacity: .34 * p, offset: .55 }, { opacity: 0 }
    ], { duration: 900, easing: 'linear' });
  }
  if (thunder) setTimeout(() => Sound.thunder(power), rand(300, 1100));
}
let stormTimer = 0;
function ambientStorm() {
  clearTimeout(stormTimer);
  stormTimer = setTimeout(() => {
    if (!document.hidden && !document.body.classList.contains('reveal')) lightning(rand(.3, .6));
    ambientStorm();
  }, rand(14000, 28000));
}

/* ───────────── Loader ───────────── */
async function preload() {
  const jobs = [];
  const race = (p, ms = 14000) => Promise.race([p, wait(ms)]);
  const img = src => new Promise(res => { const i = new Image(); i.onload = i.onerror = res; i.src = src; if (i.complete) res(); });
  const vid = v => new Promise(res => {
    if (v.readyState >= 3) return res();
    v.addEventListener('canplay', res, { once: true });
    v.addEventListener('error', res, { once: true });
    v.querySelectorAll('source').forEach(s => s.addEventListener('error', () => {}));
    try { v.load(); } catch (e) { res(); }
  });
  const aud = c => new Promise(res => {
    if (c.el.readyState >= 3) return res();
    c.el.addEventListener('canplaythrough', res, { once: true });
    c.el.addEventListener('error', res, { once: true });
  });
  jobs.push(img('assets/img/gotham-wide.jpg'), img('assets/img/signal.jpg'), img('assets/img/logo-poster.jpg'));
  jobs.push(vid(el.vLogo), vid(el.vRoof), vid(el.vRain));
  Object.values(Sound.ch).forEach(c => jobs.push(aud(c)));
  jobs.push(document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve());
  let done = 0;
  const tracked = jobs.map(j => race(j).then(() => { done++; el.bar.style.width = (done / jobs.length * 100) + '%'; }));
  await Promise.all([...tracked, wait(1800)]);
  el.status.textContent = 'TRANSMISSION READY';
  el.enter.disabled = false; el.enter.classList.add('ready');
}
preload();

/* ───────────── Intro timeline ───────────── */
let timers = [];
const at = (ms, fn) => timers.push(setTimeout(fn, ms));
let introRunning = false, mainShown = false, finished = false;

function startAtmosphere(fogOn = true) {
  rainLive = true;
  el.vRain.play().catch(() => {});
  if (fogOn) el.mist.classList.add('on');
}

function startIntro() {
  introRunning = true;
  el.skip.classList.add('show');
  Sound.play('drone', 0); Sound.fade('drone', .55, 4200);

  // SCENE 1 — black, rumble, captions
  at(900,  () => el.tCity.classList.add('in'));
  at(2700, () => el.tDate.classList.add('in'));
  at(4300, () => { el.tCity.classList.replace('in', 'out'); el.tDate.classList.replace('in', 'out'); });

  // SCENE 2 — logo reveal (provided footage, 1.2×)
  at(3900, () => {
    el.vLogo.currentTime = 0; el.vLogo.playbackRate = 1.2;
    el.vLogo.play().catch(() => {});
    opacity(el.vLogo, 1, 1800);
    el.vLogo.animate([{ transform: 'scale(.96)' }, { transform: 'scale(1.1)' }], { duration: 11000, easing: 'linear', fill: 'forwards' });
  });
  at(10300, () => Sound.play('braam', .9));
  at(10600, () => { el.sweep.classList.add('go'); });
  at(12100, () => opacity(el.vLogo, 0, 1500));
  at(12300, () => Sound.play('whoosh', .8));

  // SCENE 3 — over Gotham, camera drifts down through the storm
  at(12500, () => {
    opacity(el.world, 1, 2400);
    startAtmosphere();
    opacity(el.vRain, .55, 3000); opacity(el.rain, 1, 3000);
    Sound.play('rain', 0); Sound.fade('rain', .38, 4000);
    Sound.play('wind', 0); Sound.fade('wind', .22, 4000);
    Sound.fade('drone', .32, 3000);
    el.cam.animate([
      { transform: 'scale(1.42) translateY(-6%) rotate(.8deg)' },
      { transform: 'scale(1.03) translateY(0) rotate(0deg)' }
    ], { duration: 8200, easing: 'cubic-bezier(.16,.6,.2,1)', fill: 'forwards' });
  });
  at(16200, () => lightning(1));

  // SCENE 4 — the rooftop
  at(19300, () => lightning(1.25));
  at(19450, () => {
    el.world.classList.add('dim');
    el.roof.style.transition = 'none'; el.roof.style.opacity = 1;
    el.vRoof.currentTime = 0; el.vRoof.play().catch(() => {});
    el.roofFrame.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.17)' }], { duration: 10500, easing: 'linear', fill: 'forwards' });
    Sound.fade('wind', .34, 3000);
  });
  at(23600, () => lightning(.55));

  // SCENE 5 — the Bat-Signal ignites; fade into the main page
  at(25000, () => { el.world.classList.add('signal-on'); lightning(.8); });
  at(26200, () => { el.world.classList.remove('dim'); opacity(el.roof, 0, 2600); });
  at(28800, () => finishIntro());
}

function finishIntro() {
  if (mainShown) return;
  introRunning = false;
  timers.forEach(clearTimeout); timers = [];
  el.skip.classList.remove('show');
  settleScene();
  showMain(false);
}

function skipIntro() {
  if (!introRunning) return;
  introRunning = false;
  timers.forEach(clearTimeout); timers = [];
  el.skip.classList.remove('show');
  [el.vLogo, el.world, el.cam, el.roofFrame].forEach(n => n.getAnimations && n.getAnimations().forEach(a => a.cancel()));
  el.vLogo.pause(); el.vLogo.style.transition = 'none'; el.vLogo.style.opacity = 0;
  el.tCity.className = 't-city'; el.tDate.className = 't-date';
  el.sweep.classList.remove('go');
  el.world.style.transition = 'opacity 1.6s ease'; el.world.style.opacity = 1;
  el.world.classList.remove('dim');
  startAtmosphere();
  el.vRain.style.transition = 'opacity 3s ease'; el.vRain.style.opacity = .55; el.rain.style.opacity = 1;
  settleScene();
  showMain(true);
}

// Common end-state of the scene: signal lit, ambience beds running, slow camera breathing.
function settleScene() {
  el.world.classList.add('signal-on');
  el.roof.style.transition = 'opacity 1.5s ease'; el.roof.style.opacity = 0; el.vRoof.pause();
  Sound.play('drone', Sound.ch.drone.vol || 0); Sound.fade('drone', .3, 3000);
  Sound.play('rain', Sound.ch.rain.vol || 0); Sound.fade('rain', .34, 3000);
  Sound.play('wind', Sound.ch.wind.vol || 0); Sound.fade('wind', .16, 3000);
  if (!reduce) {
    el.cam.getAnimations().forEach(a => a.cancel());
    el.cam.animate([{ transform: 'scale(1.03)' }, { transform: 'scale(1.075)' }], { duration: 36000, easing: 'ease-in-out', direction: 'alternate', iterations: Infinity });
  }
}

/* ───────────── Main page reveal ───────────── */
function showMain(fast) {
  if (mainShown) return;
  mainShown = true;
  document.body.classList.add('main');
  const k = fast ? .45 : 1;
  $$('.rv').forEach(n => setTimeout(() => n.classList.add('in'), (+n.dataset.d || 0) * k + 300));
  setTimeout(ambientStorm, 9000);
  if (finished) setTimeout(revealBirthday, 800);
}

/* ───────────── Countdown (exact, timezone-safe) ───────────── */
const out = Object.fromEntries($$('.num').map(n => [n.dataset.u, n]));
const prev = {};
const pad = n => String(n).padStart(2, '0');
function paint(key, val) {
  const text = pad(val);
  if (prev[key] === text) return;
  prev[key] = text; out[key].textContent = text;
  if (key !== 'seconds' || !reduce) { out[key].classList.remove('tick'); void out[key].offsetWidth; out[key].classList.add('tick'); }
}
function render(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  paint('days', Math.floor(s / 86400));
  paint('hours', Math.floor(s % 86400 / 3600));
  paint('minutes', Math.floor(s % 3600 / 60));
  paint('seconds', s % 60);
}
let cdTimer = 0;
function tick() {
  const diff = TARGET - Date.now();
  if (diff <= 0) { render(0); finish(); return; }
  render(diff);
  cdTimer = setTimeout(tick, 1000 - (Date.now() % 1000) + 10);   // re-sync to the wall-clock second every tick
}
function finish() {
  clearTimeout(cdTimer);
  finished = true;
  if (mainShown) revealBirthday();
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !finished) { clearTimeout(cdTimer); tick(); } });
tick();

/* ───────────── Birthday reveal (placeholder content) ───────────── */
function revealBirthday() {
  if (document.body.classList.contains('reveal')) return;
  clearTimeout(stormTimer);
  lightning(1.5);
  const cd = $('#countdown');
  cd.style.transition = 'opacity 1.2s ease'; cd.style.opacity = 0;
  $$('.center .rv').forEach(n => { n.style.transition = 'opacity 1.2s ease'; n.style.opacity = 0; });
  setTimeout(() => {
    el.reveal.innerHTML = '';
    [['r-eyebrow', 'p', REVEAL.eyebrow], ['r-title', 'h2', REVEAL.title], ['r-msg', 'p', REVEAL.message], ['r-sig', 'p', REVEAL.signature]]
      .forEach(([cls, tag, text], i) => {
        const n = document.createElement(tag); n.className = cls + ' rv'; n.textContent = text; el.reveal.appendChild(n);
        setTimeout(() => n.classList.add('in'), 300 + i * 1400);
      });
    document.body.classList.add('reveal');
    el.world.classList.remove('signal-on'); el.world.classList.add('signal-max');
    Sound.fade('drone', .5, 3000);
  }, 1300);
}

/* ───────────── Entry gate ───────────── */
el.enter.addEventListener('click', () => {
  el.enter.disabled = true;
  // Unlock media playback inside the user gesture.
  [el.vLogo, el.vRoof].forEach(v => { v.play().then(() => { v.pause(); v.currentTime = 0; }).catch(() => {}); });
  Object.values(Sound.ch).forEach(c => { if (!c.el.loop) return; });
  el.loader.classList.add('gone');
  setTimeout(() => el.loader.remove(), 2000);
  if (reduce) { el.world.style.opacity = 1; startAtmosphere(false); settleScene(); showMain(true); return; }
  setTimeout(startIntro, 700);
});
el.skip.addEventListener('click', skipIntro);
addEventListener('keydown', e => { if (e.key === 'Escape') skipIntro(); });

})();
