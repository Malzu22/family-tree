/* The emblems from Mohammed's background picture: the shrine of Imam Hussein in Karbala (peace be upon him), the Ishtar
   Gate of Babylon, a lamassu, the ziggurat of Ur and two groups of cuneiform. Each is a piece cut from his picture
   (art/em-*.webp); this file only decides where they go: the emptiest places of the tree, well apart, never over a
   person, a title, a branch or the gold ring. */
(() => {
'use strict';

/* width over height of each piece, as cut */
const KINDS = {
  /* the shrine of Imam Hussein takes the highest free place, near the top of the tree */
  shrine: { a: 1.926, top: true },
  gate: { a: 1.873 },
  lam: { a: 1.257 },
  zig: { a: 2.076 },
  cuneL: { a: .731, small: true },
  cuneR: { a: .341, small: true }
};

let memo = { key: '', out: [] };
/* ring: the gold ring picture, stretched over the whole tree as the background draws it.
   plain: the quiet ground, with no ring and no cracks to keep clear of, and only the four emblems */
function place(L, cardH, ring, plain) {
  if (!L || !L.members || !L.members.length) return [];
  const key = [L.W, L.H, ring ? 1 : 0, plain ? 1 : 0, L.title && [L.title.x, L.title.y, L.title.w, L.title.h].map(Math.round).join(',')]
    .concat(L.members.map(m => [m.x, m.y, m.w, m.h].map(Math.round).join(','))).concat((L.subtitles || []).map(t => Math.round(t.x) + ',' + Math.round(t.y))).join('|');
  if (memo.key === key) return memo.out;
  const S = 8, gw = Math.ceil(L.W / S), gh = Math.ceil(L.H / S), cv = document.createElement('canvas');
  cv.width = gw; cv.height = gh;
  const x = cv.getContext('2d');
  /* the gold ring first: its bright strokes are no place for an emblem */
  if (ring) x.drawImage(ring, 0, 0, gw, gh);
  x.scale(1 / S, 1 / S); x.fillStyle = '#000'; x.strokeStyle = '#000';
  const box = (a, b, w, h, pad) => x.fillRect(a - pad, b - pad, w + pad * 2, h + pad * 2);
  L.members.forEach(m => box(m.x, m.y, m.w, m.h, plain ? 58 : 30));
  if (L.title) box(L.title.x, L.title.y, L.title.w, L.title.h, plain ? 70 : 40);
  (L.subtitles || []).forEach(t => box(t.x, t.y, t.w, t.h, 30));
  x.lineWidth = plain ? 90 : 50; x.lineCap = 'round'; x.lineJoin = 'round';
  if (L.wire) x.stroke(L.wire);
  (L.links || []).forEach(k => { if (!k.pts || !k.pts.length) return; x.beginPath(); k.pts.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.stroke(); });
  /* the gold cracks in the corners */
  const cs = Math.min(L.W, L.H) * .15;
  if (!plain) [[0, 0], [L.W - cs, 0], [0, L.H - cs], [L.W - cs, L.H - cs]].forEach(q => x.fillRect(q[0], q[1], cs, cs));
  const px = x.getImageData(0, 0, gw, gh).data, sat = new Int32Array((gw + 1) * (gh + 1));
  for (let j = 0; j < gh; j++) { let row = 0; for (let i = 0; i < gw; i++) { row += px[(j * gw + i) * 4 + 3] > 70 ? 1 : 0; sat[(j + 1) * (gw + 1) + i + 1] = sat[j * (gw + 1) + i + 1] + row; } }
  const busy = (a, b, w, h) => {
    if (a < 0 || b < 0 || a + w > L.W || b + h > L.H) return true;
    const i0 = Math.max(0, Math.floor(a / S)), j0 = Math.max(0, Math.floor(b / S)), i1 = Math.min(gw, Math.ceil((a + w) / S)), j1 = Math.min(gh, Math.ceil((b + h) / S));
    return sat[j1 * (gw + 1) + i1] - sat[j0 * (gw + 1) + i1] - sat[j1 * (gw + 1) + i0] + sat[j0 * (gw + 1) + i0] > 0;
  };
  const edge = 40, out = [], ch = cardH || 172, spread = Math.max(340, Math.sqrt(L.W * L.H) * .25);
  const fit = (kind, hMax, hMin, apart, limitClear) => {
    const K = KINDS[kind]; let best = null;
    for (let h = hMax; h >= hMin; h -= 10) {
      const w = h * K.a; if (!K.top) best = null;
      for (let b = edge; b + h <= L.H - edge; b += 12) for (let a = edge; a + w <= L.W - edge; a += 12) {
        if (busy(a, b, w, h)) continue;
        const cx = a + w / 2, cy = b + h / 2;
        const far = out.length ? Math.min(...out.map(e => Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy))) : 2000;
        if (far < apart) continue;
        let cl = 0; while (cl < limitClear && !busy(a - cl - 12, b - cl - 12, w + cl * 2 + 24, h + cl * 2 + 24)) cl += 12;
        const score = cl * 3 + Math.min(far, 900) - Math.abs(cx - L.W / 2) * .04 + (K.top ? h * 4 - cy / L.H * 900 : 0);
        if (!best || score > best.score) best = { x: a, y: b, w, h, score };
      }
      if (best && !K.top) return { kind, x: best.x, y: best.y, w: best.w, h: best.h };
    }
    return best ? { kind, x: best.x, y: best.y, w: best.w, h: best.h } : null;
  };
  ['shrine', 'gate', 'lam', 'zig'].forEach(k => { const e = fit(k, Math.round(ch * 1.1), Math.round(ch * .62), spread, 84); if (e) out.push(e); });
  if (!plain) ['cuneL', 'cuneR'].forEach(k => { const e = fit(k, Math.round(ch * .5), Math.round(ch * .34), Math.max(220, spread * .6), 36); if (e) out.push(e); });
  memo = { key, out };
  return out;
}

function draw(c, e, img, alpha) {
  if (!img) return;
  c.save(); c.globalAlpha = alpha; c.drawImage(img, e.x, e.y, e.w, e.h); c.restore();
}

window.FTH = { place, draw, kinds: Object.keys(KINDS) };
})();
