/* The moving part of the richer look:
   film    a short opening made in Remotion, once a day on each device, and from More whenever someone wants it
   reveal  the tree comes out of the dark generation by generation when it opens
   light   a band of light now and then passes over the gold, and a few sparks drift up
   All of it stays out of the way: nothing here can be tapped, everything stops the moment someone moves the tree,
   and nothing runs for people who ask their phone for less motion. */
(() => {
'use strict';
const FT = window.FT, root = document.documentElement, calm = matchMedia('(prefers-reduced-motion:reduce)');
const work = document.querySelector('.work'), viewport = document.getElementById('viewport'), phone = () => innerWidth < 760;
const ar = () => (window.FTLang && FTLang.ar) || root.lang === 'ar';

/* ---------- the opening film ---------- */
let filming = null;
function film(asked) {
  if (filming) return filming;
  root.classList.remove('film-wait');
  const box = document.createElement('div'), v = document.createElement('video'), skip = document.createElement('button');
  box.id = 'film'; v.muted = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', ''); v.preload = 'auto'; v.disablePictureInPicture = true;
  v.src = 'art/film-' + (innerWidth > innerHeight * .95 ? 'wide' : 'tall') + '.mp4?v=62';
  skip.type = 'button'; skip.textContent = ar() ? 'تخطي' : 'Skip'; box.append(v, skip); document.body.append(box);
  filming = new Promise(done => {
    let over = false; const end = () => {
      if (over) return; over = true; clearTimeout(slow); clearTimeout(late);
      try { localStorage.setItem('ft-film', new Date().toDateString()); } catch (e) {}
      reveal(); box.classList.add('out'); setTimeout(() => { v.pause(); v.removeAttribute('src'); box.remove(); filming = null; done(); }, 1050);
    };
    /* a slow connection never keeps anyone waiting for a film */
    const slow = setTimeout(() => { if (v.readyState < 3 || v.paused) end(); }, asked ? 9000 : 4200), late = setTimeout(end, 14000);
    v.addEventListener('playing', () => box.classList.add('on'), { once: true });
    v.addEventListener('ended', end); v.addEventListener('error', end); skip.addEventListener('click', end); box.addEventListener('keydown', e => { if (e.key === 'Escape') end(); });
    const go = v.play(); if (go) go.catch(end); skip.focus({ preventScroll: true });
  });
  return filming;
}

/* ---------- where the tree is on the page right now ---------- */
function frameOf(cv, dpr) {
  const w = work.getBoundingClientRect(), r = viewport.getBoundingClientRect();
  Object.assign(cv.style, { left: r.left - w.left + 'px', top: r.top - w.top + 'px', width: r.width + 'px', height: r.height + 'px' });
  const W = Math.max(1, Math.round(r.width * dpr)), H = Math.max(1, Math.round(r.height * dpr)); if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const s = FT.view.stage.getBoundingClientRect(); return { kx: W / r.width, ky: H / r.height, w: r.width, h: r.height, ox: s.left - r.left, oy: s.top - r.top, sw: s.width, sh: s.height };
}
/* draws the part of a whole-tree picture that is inside the window */
function part(c, pic, f, L) {
  const x0 = Math.max(0, -f.ox), y0 = Math.max(0, -f.oy), x1 = Math.min(f.sw, f.w - f.ox), y1 = Math.min(f.sh, f.h - f.oy); if (x1 <= x0 || y1 <= y0) return;
  const kx = pic.width / f.sw, ky = pic.height / f.sh; c.drawImage(pic, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0 + f.ox, y0 + f.oy, x1 - x0, y1 - y0);
}
function full(c, V, f) {
  part(c, V.cv, f, V.L);
  if (!V.sharp.hidden && V.sharpBox && V.sharp.width > 2) { const b = V.sharpBox, z = V.zoom; c.drawImage(V.sharp, b.x * z + f.ox, b.y * z + f.oy, b.w * z, b.h * z); }
}

/* ---------- the tree comes out of the dark, generation by generation ---------- */
const ease = t => 1 - Math.pow(1 - t, 3), back = t => { const k = 1.35, u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; }, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let showing = null;
function reveal(tries) {
  if (calm.matches || showing) return;
  const V = FT.view;
  if (!FT.tree || !V.painted || !V.bg || V.stage.hidden || V.cv.width < 20) { if ((tries || 0) < 40) setTimeout(() => reveal((tries || 0) + 1), 100); return; }
  if (document.querySelector('#gate:not([hidden])') || document.hidden) return;
  const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.className = 'lux-reveal'; work.append(cv);
  const dpr = Math.min(devicePixelRatio || 1, phone() ? 1.5 : 1.25), L = V.L;
  let f = frameOf(cv, dpr); const z = V.zoom, sx = viewport.scrollLeft, sy = viewport.scrollTop;
  const seen = L.members.filter(m => { const x = m.x * z + f.ox, y = m.y * z + f.oy; return x + m.w * z > -20 && x < f.w + 20 && y + m.h * z > -20 && y < f.h + 20; });
  const ys = [...new Set(L.members.map(m => Math.round(m.py / 40)))].sort((a, b) => a - b), step = Math.min(330, 1500 / Math.max(1, ys.length)), mid = f.w / 2;
  const plan = seen.map(m => ({ m, t: 260 + ys.indexOf(Math.round(m.py / 40)) * step + Math.min(330, Math.abs(m.cx * z + f.ox - mid) * .5) }));
  const last = Math.max(700, ...plan.map(p => p.t)) + 620, t0 = performance.now(); let raf = 0;
  const stop = () => { if (!showing) return; showing = null; cancelAnimationFrame(raf); cv.style.transition = 'opacity .22s'; cv.style.opacity = 0; setTimeout(() => cv.remove(), 240); ['wheel', 'pointerdown', 'touchstart', 'keydown'].forEach(k => removeEventListener(k, stop, true)); };
  ['wheel', 'pointerdown', 'touchstart', 'keydown'].forEach(k => addEventListener(k, stop, { capture: true, passive: true }));
  showing = stop;
  const rowBottom = i => { const r = L.members.filter(m => Math.round(m.py / 40) === ys[i]); return Math.max(...r.map(m => m.y + m.h)); };
  const stops = ys.map((_, i) => rowBottom(i)), draw = now => {
    const t = now - t0, V2 = FT.view; if (t > last || V2.L !== L || Math.abs(V2.zoom - z) > .0001 || viewport.scrollLeft !== sx || viewport.scrollTop !== sy) { stop(); return; }
    f = frameOf(cv, dpr); c.setTransform(f.kx, 0, 0, f.ky, 0, 0); c.clearRect(0, 0, f.w, f.h);
    part(c, V2.bg, f, L);
    /* branches grow down to the next generation just before it appears */
    const k = clamp((t - 120) / step, 0, ys.length), i = Math.min(ys.length - 1, Math.floor(k)), top = i ? stops[i - 1] : 0, cut = (top + (stops[i] - top) * ease(clamp(k - i, 0, 1))) * z + f.oy + 30;
    c.save(); c.beginPath(); c.rect(0, 0, f.w, Math.max(0, k >= ys.length ? f.h : cut)); c.clip(); full(c, V2, f); c.restore();
    plan.forEach(p => {
      const a = clamp((t - p.t) / 520, 0, 1); if (a >= 1) return;
      const m = p.m, X = (m.x - 14) * z, Y = (m.py - 24) * z, W = (m.w + 28) * z, H = (m.y + m.h - m.py + 40) * z, kx = V2.bg.width / f.sw, ky = V2.bg.height / f.sh, gx = V2.cv.width / f.sw, gy = V2.cv.height / f.sh;
      const x0 = Math.max(0, X), y0 = Math.max(0, Y), x1 = Math.min(f.sw, X + W), y1 = Math.min(f.sh, Y + H); if (x1 <= x0 || y1 <= y0) return;
      c.drawImage(V2.bg, x0 * kx, y0 * ky, (x1 - x0) * kx, (y1 - y0) * ky, x0 + f.ox, y0 + f.oy, x1 - x0, y1 - y0);
      if (a <= 0) return; const s = .72 + .28 * back(a), cx = (x0 + x1) / 2 + f.ox, cy = (y0 + y1) / 2 + f.oy; c.save(); c.globalAlpha = Math.min(1, a * 1.7); c.translate(cx, cy); c.scale(s, s);
      c.drawImage(V2.cv, x0 * gx, y0 * gy, (x1 - x0) * gx, (y1 - y0) * gy, -(x1 - x0) / 2, -(y1 - y0) / 2, x1 - x0, y1 - y0);
      /* a flash of gold as each frame lands */
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = .55 * Math.sin(Math.PI * a); const g = c.createRadialGradient(0, 0, 0, 0, 0, W * .8); g.addColorStop(0, 'rgba(255,190,90,.7)'); g.addColorStop(1, 'rgba(255,150,40,0)'); c.fillStyle = g; c.fillRect(-W, -H, W * 2, H * 2); c.restore();
    });
    raf = requestAnimationFrame(draw);
  };
  raf = requestAnimationFrame(draw);
}

/* ---------- light and sparks ---------- */
const sky = document.createElement('canvas'), k2 = sky.getContext('2d'); sky.className = 'lux-layer'; sky.setAttribute('aria-hidden', 'true'); work.append(sky);
const spark = document.createElement('canvas'); spark.width = spark.height = 48; { const q = spark.getContext('2d'), g = q.createRadialGradient(24, 24, 0, 24, 24, 24); g.addColorStop(0, 'rgba(255,240,200,1)'); g.addColorStop(.16, 'rgba(255,196,100,.95)'); g.addColorStop(.4, 'rgba(255,140,40,.3)'); g.addColorStop(1, 'rgba(255,110,10,0)'); q.fillStyle = g; q.fillRect(0, 0, 48, 48); }
let bits = [], lit = null, sweep = 0, nextSweep = 0, awake = 0, running = false, prev = 0, box = null;
const mk = first => ({ x: Math.random(), y: first ? Math.random() : 1.04, v: .012 + Math.random() * .03, w: Math.random() * 6.3, a: .25 + Math.random() * .6, s: 3 + Math.random() * 9 });
/* the gold inside the window: the picture without the photographs, so light never washes over a face */
function catchGold() {
  const V = FT.view; if (!V.painted || V.stage.hidden) return null;
  const r = phone() ? .75 : .6, a = document.createElement('canvas'); a.width = Math.round(box.w * r); a.height = Math.round(box.h * r); if (a.width < 40 || a.height < 40) return null;
  const c = a.getContext('2d'); c.scale(a.width / box.w, a.height / box.h); full(c, V, box); c.globalCompositeOperation = 'multiply'; full(c, V, box);
  c.globalCompositeOperation = 'destination-out'; c.fillStyle = '#000'; V.L.members.forEach(m => { const z = V.zoom; c.fillRect((m.px + 10) * z + box.ox, (m.py + 10) * z + box.oy, (m.pw - 20) * z, (m.ph - 20) * z); });
  return { a, sl: viewport.scrollLeft, st: viewport.scrollTop, z: V.zoom, ox: box.ox, oy: box.oy, L: V.L };
}
function tick(now) {
  if (!running) return; requestAnimationFrame(tick);
  if (now - prev < 32) return; const dt = Math.min(.1, (now - prev) / 1000); prev = now;
  const busy = sky.hidden || document.hidden || showing || filming || !FT.tree;
  if (busy || now - awake > (phone() ? 26000 : 180000)) { if (now - awake > (phone() ? 26000 : 180000)) { running = false; k2.clearRect(0, 0, sky.width, sky.height); } return; }
  const dpr = Math.min(devicePixelRatio || 1, 1.25); box = frameOf(sky, dpr); k2.setTransform(box.kx, 0, 0, box.ky, 0, 0); k2.clearRect(0, 0, box.w, box.h);
  const V = FT.view;
  if (!sweep && now > nextSweep && V.painted) { lit = catchGold(); if (lit) sweep = now; nextSweep = now + 11000; }
  if (sweep) {
    const p = (now - sweep) / 2100;
    if (p >= 1 || !lit || lit.sl !== viewport.scrollLeft || lit.st !== viewport.scrollTop || lit.z !== V.zoom || lit.L !== V.L || Math.abs(lit.ox - box.ox) > .3 || Math.abs(lit.oy - box.oy) > .3) { sweep = 0; lit = null; }
    else {
      const d = box.h * .55, x = -d - 160 + (box.w + 2 * d + 320) * (p < .5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
      k2.save(); k2.drawImage(lit.a, 0, 0, box.w, box.h); k2.globalCompositeOperation = 'destination-in'; const g = k2.createLinearGradient(x - 170, 0, x + 170, box.h * .35); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(.5, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); k2.fillStyle = g; k2.fillRect(0, 0, box.w, box.h); k2.restore();
    }
  }
  const want = phone() ? 12 : 26; while (bits.length < want) bits.push(mk(true));
  bits.forEach((b, i) => { b.y -= b.v * dt; b.w += dt * 1.1; if (b.y < -.05) bits[i] = mk(false); const f = Math.min(1, (1.04 - b.y) * 4) * Math.min(1, (b.y + .05) * 5); k2.globalAlpha = b.a * f * (.6 + .4 * Math.sin(b.w * 2.3)); const s = b.s; k2.drawImage(spark, b.x * box.w + Math.sin(b.w) * 16 - s, b.y * box.h - s, s * 2, s * 2); }); k2.globalAlpha = 1;
}
/* while the tree is being moved or zoomed the light waits, so moving stays smooth */
let rest = 0; const still = () => { sky.hidden = true; sweep = 0; lit = null; clearTimeout(rest); rest = setTimeout(() => { sky.hidden = false; }, 420); };
viewport.addEventListener('scroll', still, { passive: true }); addEventListener('wheel', still, { capture: true, passive: true });
function wake() { if (calm.matches) return; awake = performance.now(); if (!running) { running = true; prev = 0; nextSweep = Math.max(nextSweep, awake + 1600); requestAnimationFrame(tick); } }
['pointerdown', 'pointermove', 'touchstart', 'keydown', 'wheel'].forEach(k => addEventListener(k, wake, { capture: true, passive: true })); document.addEventListener('visibilitychange', () => { if (!document.hidden) wake(); });

/* someone has just come in through the sign-in page */
let shut = null; FT.on('ui', () => { const g = document.getElementById('gate'), is = !!g && !g.hidden; if (shut && !is && !filming) reveal(); shut = is; });
/* another tree is opened: it comes in the same way */
FT.on('turn', () => { if (!calm.matches) setTimeout(() => reveal(), 60); });
window.LUX = { film, reveal, wake };
if (root.classList.contains('film-wait')) film(); else reveal();
wake();
})();
