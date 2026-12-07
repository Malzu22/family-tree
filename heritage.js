/* Faint emblems from Iraq's story, drawn into the empty spaces of the poster: the shrines of Imam Hussein in Karbala
   and Imam Ali in Najaf (peace be upon them), the Ishtar Gate, a ziggurat, a lamassu and a few lines of cuneiform.
   They are line drawings in the gold of the tree, kept few and quiet, and they never sit behind a person or a branch. */
(() => {
'use strict';

/* ---------- drawing: each emblem is drawn in a box of its own units (w by 100), bottom on the ground ---------- */
const TAU = Math.PI * 2;
/* the stepped battlements of Babylon along a wall top, from x0 to x1 at height y */
function crenel(c, x0, x1, y, s) {
  const n = Math.max(1, Math.round((x1 - x0) / (s * 2))), d = (x1 - x0) / n;
  c.moveTo(x0, y);
  for (let i = 0; i < n; i++) {
    const a = x0 + i * d, m = d * .16;
    c.lineTo(a + m, y); c.lineTo(a + m, y - s * .45); c.lineTo(a + m * 2, y - s * .45); c.lineTo(a + m * 2, y - s * .9);
    c.lineTo(a + d - m * 2, y - s * .9); c.lineTo(a + d - m * 2, y - s * .45); c.lineTo(a + d - m, y - s * .45); c.lineTo(a + d - m, y);
  }
  c.lineTo(x1, y);
}
function rosette(c, x, y, r) {
  c.moveTo(x + r, y); c.arc(x, y, r, 0, TAU);
  for (let i = 0; i < 8; i++) { const a = i * TAU / 8; c.moveTo(x + Math.cos(a) * r * .35, y + Math.sin(a) * r * .35); c.lineTo(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8); }
}
/* a striding lion of the processional way, as a simple glyph; dir 1 walks right */
function beast(c, x, y, s, dir) {
  const X = v => x + v * s * dir, Y = v => y + v * s;
  c.moveTo(X(-1), Y(-.15)); c.quadraticCurveTo(X(-.2), Y(-.42), X(.62), Y(-.3));
  c.quadraticCurveTo(X(.95), Y(-.55), X(1.12), Y(-.3)); c.lineTo(X(1.02), Y(-.12)); c.quadraticCurveTo(X(.8), Y(-.1), X(.7), Y(.02));
  c.lineTo(X(.72), Y(.5)); c.moveTo(X(.5), Y(.06)); c.lineTo(X(.42), Y(.5));
  c.moveTo(X(-.62), Y(.04)); c.lineTo(X(-.55), Y(.5)); c.moveTo(X(-.86), Y(.02)); c.lineTo(X(-.98), Y(.5));
  c.moveTo(X(-.6), Y(.05)); c.quadraticCurveTo(X(0), Y(.14), X(.62), Y(.02));
  c.moveTo(X(-1), Y(-.15)); c.quadraticCurveTo(X(-1.3), Y(-.1), X(-1.32), Y(-.5)); c.quadraticCurveTo(X(-1.3), Y(-.62), X(-1.2), Y(-.58));
}
function gate(c, w) {
  const p = new Path2D(), d = new Path2D();
  /* wings, towers and the wall between them, with the arch of the gate */
  const wall = (x0, x1, top) => { crenel(p, x0, x1, top, 5); p.lineTo(x1, 100); p.lineTo(x0, 100); p.closePath(); };
  wall(0, 20, 44); wall(w - 20, w, 44); wall(40, w - 40, 30); wall(18, 42, 12); wall(w - 42, w - 18, 12);
  const m = w / 2;
  d.moveTo(m - 11, 100); d.lineTo(m - 11, 66); d.arc(m, 66, 11, Math.PI, 0); d.lineTo(m + 11, 100);
  d.moveTo(m - 15, 100); d.lineTo(m - 15, 66); d.arc(m, 66, 15, Math.PI, 0); d.lineTo(m + 15, 100);
  /* glazed bands of rosettes and lions */
  [[18, 42], [w - 42, w - 18]].forEach(([a, b]) => {
    [28, 50, 72].forEach(y => { d.moveTo(a + 2, y); d.lineTo(b - 2, y); });
    beast(d, (a + b) / 2, 41, 6.4, a < m ? 1 : -1); beast(d, (a + b) / 2, 63, 6.4, a < m ? 1 : -1);
    for (let k = 0; k < 3; k++) rosette(d, a + 5 + k * ((b - a - 10) / 2), 84, 2.6);
  });
  for (let x = 47; x <= w - 47; x += (w - 94) / 5) rosette(d, x, 40, 2.6);
  d.moveTo(42, 46); d.lineTo(w - 42, 46);
  beast(d, m - 21, 54, 4.2, 1); beast(d, m + 21, 54, 4.2, -1);
  return [{ fill: p, line: d }];
}
function ziggurat(c, w) {
  const p = new Path2D(), d = new Path2D(), m = w / 2;
  const tier = (bw, tw, y0, y1) => { p.moveTo(m - bw / 2, y0); p.lineTo(m - tw / 2, y1); p.lineTo(m + tw / 2, y1); p.lineTo(m + bw / 2, y0); p.closePath(); };
  tier(w - 6, w - 26, 100, 64); tier(w * .62, w * .55, 64, 40); tier(w * .36, w * .31, 40, 22);
  p.rect(m - 11, 8, 22, 14);
  /* the great stair in the middle and the two that climb to meet it */
  d.moveTo(m - 9, 100); d.lineTo(m - 5, 22); d.moveTo(m + 9, 100); d.lineTo(m + 5, 22);
  for (let y = 96; y > 24; y -= 6) { const k = (100 - y) / 78, h = 9 - k * 4; d.moveTo(m - h, y); d.lineTo(m + h, y); }
  d.moveTo(14, 100); d.lineTo(m - 10, 64); d.moveTo(w - 14, 100); d.lineTo(m + 10, 64);
  /* the buttresses in the brick faces */
  for (let i = 1; i < 6; i++) { const x = 13 + i * (w * .38 - 13) / 6; d.moveTo(x, 98); d.lineTo(x + 1.5, 68); d.moveTo(w - x, 98); d.lineTo(w - x - 1.5, 68); }
  d.moveTo(m - 4, 22); d.lineTo(m - 4, 14); d.arc(m, 14, 4, Math.PI, 0); d.lineTo(m + 4, 22);
  return [{ fill: p, line: d }];
}
function lamassu(c, w) {
  const far = new Path2D(), body = new Path2D(), wing = new Path2D(), head = new Path2D(), d = new Path2D(), hd = new Path2D(), wd = new Path2D();
  /* the plinth and the far legs */
  far.rect(2, 93, w - 4, 7);
  far.moveTo(41, 70); far.lineTo(41, 93); far.lineTo(49, 93); far.lineTo(49, 72); far.closePath();
  far.moveTo(95, 70); far.lineTo(97, 93); far.lineTo(105, 93); far.lineTo(104, 70); far.closePath();
  /* the bull: deep chest to the left, straight back, round haunch, four legs with hooves */
  body.moveTo(30, 46); body.bezierCurveTo(18, 52, 18, 66, 24, 72); body.lineTo(24, 90); body.lineTo(22, 93); body.lineTo(34, 93); body.lineTo(33, 76);
  body.quadraticCurveTo(60, 80, 84, 76); body.lineTo(84, 90); body.lineTo(82, 93); body.lineTo(94, 93); body.lineTo(93, 74);
  body.bezierCurveTo(100, 76, 104, 72, 108, 66); body.bezierCurveTo(114, 56, 112, 46, 104, 44); body.quadraticCurveTo(66, 40, 30, 46); body.closePath();
  d.moveTo(108, 50); d.bezierCurveTo(116, 58, 117, 72, 113, 84); d.moveTo(113, 84); d.quadraticCurveTo(118, 86, 115, 91); d.quadraticCurveTo(111, 88, 113, 84);
  for (let i = 0; i < 5; i++) { d.moveTo(46 + i * 9, 62); d.quadraticCurveTo(50 + i * 9, 58, 54 + i * 9, 62); }
  d.moveTo(24, 88); d.lineTo(34, 88); d.moveTo(84, 88); d.lineTo(94, 88);
  /* the wing, rising from the shoulder and sweeping back to a point */
  wing.moveTo(34, 50); wing.bezierCurveTo(36, 30, 52, 16, 76, 10); wing.quadraticCurveTo(100, 4, 118, 4);
  wing.lineTo(112, 10); wing.lineTo(115, 13); wing.lineTo(108, 19); wing.lineTo(111, 22); wing.lineTo(103, 28); wing.lineTo(106, 31); wing.lineTo(97, 37); wing.lineTo(99, 40);
  wing.quadraticCurveTo(66, 44, 34, 50); wing.closePath();
  for (let i = 1; i <= 3; i++) { const t = i / 4; wd.moveTo(36 + t * 10, 48 - t * 30); wd.bezierCurveTo(56, 40 - i * 7, 80, 34 - i * 8, 112 - i * 1.5, 8 + (3 - i) * 8); }
  for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { const x = 42 + k * 6 + r * 3, y = 42 - r * 7 - k * .6; wd.moveTo(x - 2.6, y); wd.quadraticCurveTo(x, y + 3.2, x + 2.6, y); }
  /* the man's head: the horned crown, the face looking out, the long curled beard and hair */
  head.moveTo(15, 9); head.quadraticCurveTo(23, 5, 32, 9); head.lineTo(31, 22); head.lineTo(16, 22); head.closePath();
  head.moveTo(16, 22); head.lineTo(31, 22); head.lineTo(34, 36); head.lineTo(33, 48); head.bezierCurveTo(30, 54, 26, 58, 22, 58);
  head.lineTo(15, 56); head.lineTo(15, 38); head.lineTo(13, 35); head.lineTo(11.5, 30.5); head.lineTo(14, 29.5); head.lineTo(14, 26); head.closePath();
  hd.moveTo(14.5, 13); hd.quadraticCurveTo(23, 10, 31.5, 13); hd.moveTo(15, 17); hd.quadraticCurveTo(19, 14, 23, 17); hd.quadraticCurveTo(27, 14, 31, 17);
  hd.moveTo(16, 27); hd.lineTo(19.5, 27); hd.moveTo(15, 34); hd.lineTo(19, 34.5);
  hd.moveTo(26, 23); hd.quadraticCurveTo(29, 30, 26, 36);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { const x = 17.5 + k * 4, y = 40 + i * 4.2; hd.moveTo(x + 1.5, y); hd.arc(x, y, 1.5, 0, TAU); }
  for (let i = 0; i < 3; i++) { const y = 40 + i * 5; hd.moveTo(30 + 1.3, y); hd.arc(30, y, 1.3, 0, TAU); }
  return [{ fill: far }, { fill: body, line: d }, { fill: wing, line: wd }, { fill: head, line: hd }];
}
/* the holy shrines: the golden dome on its drum over the sanctuary, two minarets at its corners,
   and in front the courtyard wall with its arches and the great gateway (the iwan) */
function shrine(c, w, najaf) {
  const m = w / 2, L = [];
  const dw = najaf ? 20 : 17, dt = najaf ? 34 : 32, sb = najaf ? 38 : 34, apex = najaf ? 8 : 4;
  /* sanctuary, drum and dome */
  const back = new Path2D(), bd = new Path2D();
  back.rect(m - sb, 50, sb * 2, 28);
  back.rect(m - dw, dt, dw * 2, 50 - dt);
  for (let k = -1.5; k <= 1.5; k++) { const x = m + k * dw * .46; bd.moveTo(x - 2.3, 48); bd.lineTo(x - 2.3, dt + 7); bd.arc(x, dt + 7, 2.3, Math.PI, 0); bd.lineTo(x + 2.3, 48); }
  const dome = new Path2D(), dd = new Path2D(), bu = najaf ? 1.3 : 1.16;
  dome.moveTo(m - dw, dt);
  dome.bezierCurveTo(m - dw * bu * 1.12, dt - (najaf ? 14 : 12), m - dw * (najaf ? 1 : .8), apex + (najaf ? 6 : 9), m, apex);
  dome.bezierCurveTo(m + dw * (najaf ? 1 : .8), apex + (najaf ? 6 : 9), m + dw * bu * 1.12, dt - (najaf ? 14 : 12), m + dw, dt); dome.closePath();
  [-.55, 0, .55].forEach(k => { dd.moveTo(m + k * dw * 1.05, dt); dd.quadraticCurveTo(m + k * dw * 1.2, (dt + apex) / 2, m, apex + 1); });
  dd.moveTo(m - dw * 1.08, dt - 4); dd.quadraticCurveTo(m, dt - 6, m + dw * 1.08, dt - 4);
  dd.moveTo(m, apex); dd.lineTo(m, apex - 5); dd.moveTo(m + 1.4, apex - 6.4); dd.arc(m, apex - 6.4, 1.4, 0, TAU);
  L.push({ fill: back, line: bd }, { fill: dome, line: dd });
  /* the minarets */
  const gal = najaf ? 22 : 20;
  [m - sb + 4, m + sb - 4].forEach(x => {
    const mn = new Path2D(), md = new Path2D();
    mn.moveTo(x - 4, 78); mn.lineTo(x - 3.3, gal + 4); mn.lineTo(x - 5.4, gal + 2); mn.lineTo(x - 5.4, gal); mn.lineTo(x - 2.7, gal); mn.lineTo(x - 2.5, gal - 9);
    mn.quadraticCurveTo(x - 3.6, gal - 14, x, gal - 17); mn.quadraticCurveTo(x + 3.6, gal - 14, x + 2.5, gal - 9); mn.lineTo(x + 2.7, gal); mn.lineTo(x + 5.4, gal); mn.lineTo(x + 5.4, gal + 2);
    mn.lineTo(x + 3.3, gal + 4); mn.lineTo(x + 4, 78); mn.closePath();
    md.moveTo(x, gal - 17); md.lineTo(x, gal - 21); [gal + 14, gal + 30, gal + 46].forEach(y => { md.moveTo(x - 3.5, y); md.lineTo(x + 3.5, y); });
    L.push({ fill: mn, line: md });
  });
  /* the courtyard wall and its arches */
  const wall = new Path2D(), wd = new Path2D(), wt = najaf ? 78 : 76, iw = najaf ? 18 : 12, it = najaf ? 46 : 62;
  wall.rect(4, wt, w - 8, 100 - wt);
  for (let x = 9; x + 8 < w - 4; x += 10.5) {
    if (Math.abs(x + 4 - m) < iw + 5) continue;
    wd.moveTo(x, 98); wd.lineTo(x, wt + 10); wd.quadraticCurveTo(x + 1, wt + 5, x + 4, wt + 3.5); wd.quadraticCurveTo(x + 7, wt + 5, x + 8, wt + 10); wd.lineTo(x + 8, 98);
  }
  L.push({ fill: wall, line: wd });
  /* the great gateway */
  const iwan = new Path2D(), id = new Path2D(), ai = iw - (najaf ? 5 : 4), ah = it + (najaf ? 10 : 6);
  iwan.rect(m - iw, it, iw * 2, 100 - it);
  id.moveTo(m - ai, 100); id.lineTo(m - ai, ah + 12); id.quadraticCurveTo(m - ai + 1, ah + 2, m, ah); id.quadraticCurveTo(m + ai - 1, ah + 2, m + ai, ah + 12); id.lineTo(m + ai, 100);
  id.moveTo(m - iw + 2, it + 4); id.lineTo(m + iw - 2, it + 4);
  if (najaf) { id.moveTo(m - iw + 2, it + 4); id.lineTo(m - iw + 2, 100); id.moveTo(m + iw - 2, it + 4); id.lineTo(m + iw - 2, 100); }
  L.push({ fill: iwan, line: id });
  return L;
}
/* a few lines of cuneiform, wedges pressed into clay */
function cuneiform(c, w, seed) {
  const d = new Path2D(), p = new Path2D();
  let s = seed || 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  const wedge = (x, y, a, len) => {
    const ca = Math.cos(a), sa = Math.sin(a), hx = x + ca * 5, hy = y + sa * 5;
    p.moveTo(x - sa * 3.2, y + ca * 3.2); p.lineTo(x + sa * 3.2, y - ca * 3.2); p.lineTo(hx, hy); p.closePath();
    d.moveTo(hx, hy); d.lineTo(x + ca * len, y + sa * len);
  };
  for (let row = 0; row < 3; row++) {
    let x = 6 + r() * 6; const y = 22 + row * 30;
    while (x < w - 14) {
      const k = r();
      if (k < .45) { wedge(x, y - 12, Math.PI / 2, 22); x += 10; }
      else if (k < .8) { wedge(x, y, 0, 16); x += 22; }
      else { wedge(x + 6, y, Math.PI * .78, 0.1); x += 12; }
    }
  }
  return [{ fill: p, line: d, solid: true }];
}
const KINDS = {
  karbala: { a: 1.22, make: (c, w) => shrine(c, w, false), cap: 'كربلاء' },
  najaf: { a: 1.32, make: (c, w) => shrine(c, w, true), cap: 'النجف' },
  gate: { a: 1.34, make: gate },
  ziggurat: { a: 1.7, make: ziggurat },
  lamassu: { a: 1.2, make: lamassu },
  cune: { a: .9, make: (c, w, e) => cuneiform(c, w, e.seed), small: true }
};

/* draw one emblem: drawn whole on a little canvas of its own, back to front, so nearer parts hide what is behind them,
   then laid on the poster faintly, like an engraving in the stone */
const DARK = 'rgb(16,12,6)';
function draw(c, e, gold, alpha) {
  const K = KINDS[e.kind]; if (!K) return;
  const t = c.getTransform(), k = Math.max(.25, Math.hypot(t.a, t.b)), s = e.h / 100, w = e.w / s, capH = K.cap ? 20 : 0;
  const ow = Math.ceil(e.w * k) + 4, oh = Math.ceil((e.h + capH * s) * k) + 4;
  if (ow * oh > 9e6 || ow < 2 || oh < 2) return;
  const o = document.createElement('canvas'); o.width = ow; o.height = oh;
  const x = o.getContext('2d'); x.translate(2, 2); x.scale(s * k, s * k);
  x.lineJoin = 'round'; x.lineCap = 'round';
  const g = typeof gold === 'string' ? gold : '#d9b25f', lw = 1.2 + .5 / Math.max(.35, s * k);
  K.make(x, w, e).forEach(l => {
    x.fillStyle = l.solid ? g : DARK; x.fill(l.fill);
    x.strokeStyle = g; x.globalAlpha = 1; x.lineWidth = lw; if (!l.solid) x.stroke(l.fill);
    if (l.line) { x.globalAlpha = .75; x.lineWidth = lw * .75; x.stroke(l.line); x.globalAlpha = 1; }
  });
  if (K.cap) { x.fillStyle = g; x.textAlign = 'center'; x.textBaseline = 'top'; x.direction = 'rtl'; x.font = '700 12px Amiri, "Noto Naskh Arabic", serif'; x.fillText(K.cap, w / 2, 103); }
  c.save(); c.globalAlpha = alpha; c.drawImage(o, e.x - 2 / k, e.y - 2 / k, ow / k, oh / k); c.restore();
}

/* ---------- where they go: the emptiest places, well apart, never over a person, a title or a branch ---------- */
let memo = { key: '', out: [] };
function place(L, cardH) {
  if (!L || !L.members || !L.members.length) return [];
  const key = [L.W, L.H, L.title && [L.title.x, L.title.y, L.title.w, L.title.h].map(Math.round).join(',')]
    .concat(L.members.map(m => [m.x, m.y, m.w, m.h].map(Math.round).join(','))).concat((L.subtitles || []).map(t => Math.round(t.x) + ',' + Math.round(t.y))).join('|');
  if (memo.key === key) return memo.out;
  const S = 8, gw = Math.ceil(L.W / S), gh = Math.ceil(L.H / S), cv = document.createElement('canvas');
  cv.width = gw; cv.height = gh;
  const x = cv.getContext('2d'); x.scale(1 / S, 1 / S); x.fillStyle = '#000'; x.strokeStyle = '#000';
  const box = (a, b, w, h, pad) => x.fillRect(a - pad, b - pad, w + pad * 2, h + pad * 2);
  L.members.forEach(m => box(m.x, m.y, m.w, m.h, 34));
  if (L.title) box(L.title.x, L.title.y, L.title.w, L.title.h, 44);
  (L.subtitles || []).forEach(t => box(t.x, t.y, t.w, t.h, 34));
  x.lineWidth = 56; x.lineCap = 'round'; x.lineJoin = 'round';
  if (L.wire) x.stroke(L.wire);
  (L.links || []).forEach(k => { if (!k.pts || !k.pts.length) return; x.beginPath(); k.pts.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); });
  /* the gold cracks in the corners */
  const cs = Math.min(L.W, L.H) * .17;
  [[0, 0], [L.W - cs, 0], [0, L.H - cs], [L.W - cs, L.H - cs]].forEach(q => x.fillRect(q[0], q[1], cs, cs));
  const px = x.getImageData(0, 0, gw, gh).data, sat = new Int32Array((gw + 1) * (gh + 1));
  for (let j = 0; j < gh; j++) { let row = 0; for (let i = 0; i < gw; i++) { row += px[(j * gw + i) * 4 + 3] > 10 ? 1 : 0; sat[(j + 1) * (gw + 1) + i + 1] = sat[j * (gw + 1) + i + 1] + row; } }
  const busy = (a, b, w, h) => {
    const i0 = Math.max(0, Math.floor(a / S)), j0 = Math.max(0, Math.floor(b / S)), i1 = Math.min(gw, Math.ceil((a + w) / S)), j1 = Math.min(gh, Math.ceil((b + h) / S));
    if (a < 0 || b < 0 || a + w > L.W || b + h > L.H) return true;
    return sat[j1 * (gw + 1) + i1] - sat[j0 * (gw + 1) + i1] - sat[j1 * (gw + 1) + i0] + sat[j0 * (gw + 1) + i0] > 0;
  };
  const edge = 46, out = [], ch = cardH || 172, spread = Math.max(360, Math.sqrt(L.W * L.H) * .26);
  const fit = (kind, hMax, hMin, apart, limitClear) => {
    const K = KINDS[kind], cap = K.cap ? 18 : 0;
    for (let h = hMax; h >= hMin; h -= 12) {
      const w = h * K.a, hh = h + cap * h / 100; let best = null;
      for (let b = edge; b + hh <= L.H - edge; b += 16) for (let a = edge; a + w <= L.W - edge; a += 16) {
        if (busy(a, b, w, hh)) continue;
        const cx = a + w / 2, cy = b + hh / 2;
        const far = out.length ? Math.min(...out.map(e => Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy))) : 2000;
        if (far < apart) continue;
        let cl = 0; while (cl < limitClear && !busy(a - cl - 16, b - cl - 16, w + cl * 2 + 32, hh + cl * 2 + 32)) cl += 16;
        const score = cl * 3 + Math.min(far, 900) - Math.abs(cx - L.W / 2) * .04;
        if (!best || score > best.score) best = { x: a, y: b, w, h, score };
      }
      if (best) return { kind, x: best.x, y: best.y, w: best.w, h: best.h };
    }
    return null;
  };
  ['karbala', 'najaf', 'gate', 'ziggurat', 'lamassu'].forEach(k => {
    if (out.filter(e => !KINDS[e.kind].small).length >= 5) return;
    const e = fit(k, Math.round(ch * 1.35), Math.round(ch * .72), spread, 96); if (e) out.push(e);
  });
  for (let n = 0; n < 2; n++) { const e = fit('cune', 84, 56, Math.max(260, spread * .7), 48); if (e) { e.seed = 11 + n * 29; out.push(e); } }
  memo = { key, out };
  return out;
}

window.FTH = { place, draw, kinds: Object.keys(KINDS) };
})();
