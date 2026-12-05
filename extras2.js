/* More extras: birthday and anniversary cards, the family journey map, and the slideshow for gatherings. */
(() => {
'use strict';
const FT = window.FT, LNG = window.FTLang, KIN = window.FTKin, X = window.FTX;
const $ = id => document.getElementById(id), el = X.el, btn = X.btn, P = X.P;
const EN_FULL = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const still = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const enName = p => p.name.trim() || p.ar.trim() || p.role.trim(), arName = p => p.ar.trim() || p.name.trim() || p.role.trim();

/* ---------- cards ---------- */
function cover(c, ph, p, x, y, w, h) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (ph && ph.img) {
    const s = Math.max(w / ph.img.naturalWidth, h / ph.img.naturalHeight) * (p.z || 1), dw = ph.img.naturalWidth * s, dh = ph.img.naturalHeight * s;
    c.drawImage(ph.img, x - (dw - w) * (p.fx == null ? .5 : p.fx), y - (dh - h) * (p.fy == null ? .3 : p.fy), dw, dh);
  } else {
    c.fillStyle = '#1c1916'; c.fillRect(x, y, w, h);
    c.fillStyle = 'rgba(' + FT.theme.a + ',.55)'; c.font = '700 ' + Math.round(h * .42) + 'px ' + FT.FD; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText((arName(p) && LNG.ar ? arName(p) : enName(p) || '?').trim().charAt(0).toUpperCase(), x + w / 2, y + h / 2);
  }
  c.restore();
}
function line(c, text, y, weight, size, fam, maxW, fill) {
  if (!text) return;
  let s = size; c.font = weight + ' ' + s + 'px ' + fam;
  while (s > 18 && c.measureText(text).width > maxW) { s -= 2; c.font = weight + ' ' + s + 'px ' + fam; }
  c.direction = /[\u0600-\u06ff]/.test(text) ? 'rtl' : 'ltr';
  c.fillStyle = fill; c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.fillText(text, 540, y);
}
function drawCard(kind, id, zimg) {
  const P0 = FT.tree.people, T = FT.theme, A = FT.paint, cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.width = 1080; cv.height = 1350;
  const rnd = A.mulberry(13 + id.length * 97 + id.charCodeAt(0));
  /* black stone, gold leaf and kintsugi veins, like the family's zodiac painting */
  c.fillStyle = T.bg; c.fillRect(0, 0, 1080, 1350);
  if (A.art.paper) { const pat = c.createPattern(A.art.paper, 'repeat'); try { pat.setTransform(new DOMMatrix().scale(1.6)); } catch (e) {} c.globalAlpha = .8; c.fillStyle = pat; c.fillRect(0, 0, 1080, 1350); c.globalAlpha = 1; }
  const glow = c.createRadialGradient(540, 560, 60, 540, 560, 820); glow.addColorStop(0, 'rgba(' + T.glow + ',.22)'); glow.addColorStop(1, 'rgba(' + T.glow + ',0)'); c.fillStyle = glow; c.fillRect(0, 0, 1080, 1350);
  c.save(); c.strokeStyle = A.leaf(c); c.lineCap = 'round'; c.lineJoin = 'round';
  [[0, 0, .75], [1080, 0, 2.4], [0, 1350, -.75], [1080, 1350, 3.9]].forEach(k => { for (let i = 0; i < 2; i++) A.crack(c, k[0], k[1], k[2] + (rnd() - .5) * .9, 110 + rnd() * 120, 2.6 + rnd() * 1.4, rnd, 0); });
  c.restore();
  c.fillStyle = A.leaf(c); A.brushFrame(c, 44, 44, 992, 1262, 8, rnd);
  const gold = A.leaf(c), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const next = q => { let d = new Date(today.getFullYear(), q.m - 1, q.d || 1); if (d < today) d = new Date(today.getFullYear() + 1, q.m - 1, q.d || 1); return d; };
  const frame = (pid, x, y, w, h) => {
    c.save(); c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 30; c.fillStyle = '#080706'; c.fillRect(x, y, w, h); c.restore();
    cover(c, FT.photos[pid], P0[pid], x, y, w, h);
    c.fillStyle = A.leaf(c); A.brushFrame(c, x - 12, y - 12, w + 24, h + 24, 14, rnd);
  };
  let en = '', ar = '', sub = '', subAr = '', name = '';
  if (kind === 'wedding') {
    const b = P0[id], aId = FT.primaryOf(id), a = P0[aId], q = FT.dp(b.wed), n = q.y ? next(q).getFullYear() - q.y : 0;
    line(c, 'HAPPY ANNIVERSARY', 176, 700, 66, FT.FD, 900, gold); line(c, 'ذكرى زواج سعيدة', 262, 700, 60, 'Amiri,' + FT.FS, 900, gold);
    frame(aId, 118, 340, 396, 454); frame(id, 566, 340, 396, 454);
    en = enName(a) + ' & ' + enName(b); ar = arName(a) + ' و' + arName(b); name = en;
    sub = (n > 0 ? n + (n === 1 ? ' year' : ' years') + ' · ' : '') + EN_FULL[q.m - 1] + (q.d ? ' ' + q.d : '') + (q.y ? ', ' + q.y : '');
    subAr = (n > 0 ? LNG.arNum(n) + ' ' + (n > 10 ? 'عامًا' : n > 2 ? 'أعوام' : n === 2 ? 'عامان' : 'عام') + ' · ' : '') + (q.d ? LNG.arNum(q.d) + ' ' : '') + LNG.arMonths[q.m - 1] + (q.y ? ' ' + LNG.arNum(q.y) : '');
    line(c, en, 910, 600, 62, FT.FS, 940, T.name); line(c, ar, 988, 700, 54, 'Amiri,' + FT.FS, 940, T.name);
    line(c, sub, 1080, 500, 36, FT.FS, 900, T.role); line(c, subAr, 1134, 400, 34, 'Amiri,' + FT.FS, 900, T.role);
  } else {
    const p = P0[id], q = FT.dp(p.born), n = q.y ? next(q).getFullYear() - q.y : 0, z = LNG.zodiac(q.m, q.d);
    line(c, 'HAPPY BIRTHDAY', 132, 700, 70, FT.FD, 900, gold); line(c, 'عيد ميلاد سعيد', 208, 700, 58, 'Amiri,' + FT.FS, 900, gold);
    /* the person inside the ensō, their zodiac figure beneath */
    if (A.art.enso) c.drawImage(A.art.enso, 540 - 284, 548 - 284, 568, 568);
    frame(id, 335, 300, 410, 470);
    if (zimg) { const hh = 170, ww = Math.min(360, hh * zimg.naturalWidth / zimg.naturalHeight), h2 = ww * zimg.naturalHeight / zimg.naturalWidth; c.drawImage(zimg, 540 - ww / 2, 985 - h2, ww, h2); }
    en = enName(p); ar = p.ar.trim(); name = en;
    sub = (n > 0 && n < 125 ? 'Turning ' + n + ' · ' : '') + EN_FULL[q.m - 1] + ' ' + q.d + (z ? ' · ' + z.en : '');
    subAr = (n > 0 && n < 125 ? 'يبلغ ' + LNG.arNum(n) + ' · ' : '') + LNG.arNum(q.d) + ' ' + LNG.arMonths[q.m - 1] + (z ? ' · برج ' + z.ar : '');
    line(c, en, 1062, 600, 64, FT.FS, 940, T.name); if (ar && ar !== en) line(c, ar, 1134, 700, 54, 'Amiri,' + FT.FS, 940, T.name);
    line(c, sub, 1200, 500, 34, FT.FS, 900, T.role); line(c, subAr, 1250, 400, 32, 'Amiri,' + FT.FS, 900, T.role);
  }
  line(c, (FT.tree.title || '').toUpperCase(), 1300, 600, 22, FT.FD, 900, 'rgba(' + T.a + ',.7)');
  return { cv, name };
}
const zodiacPic = z => new Promise(res => { if (!z) { res(null); return; } const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = 'art/zodiac/' + z.key + '.webp'; });
function card(kind, id) {
  if (!FT.tree || !FT.tree.people[id]) return;
  const q = FT.dp(FT.tree.people[id].born);
  let blob = null, url = '', fileName = 'Card.png';
  zodiacPic(kind === 'wedding' ? null : LNG.zodiac(q.m, q.d)).then(zimg => {
    if (!FT.tree || !FT.tree.people[id]) return;
    const made = drawCard(kind, id, zimg);
    fileName = (kind === 'wedding' ? 'Anniversary ' : 'Birthday ') + made.name.replace(/[^\p{L}\p{N} ._-]/gu, '').trim() + '.png';
    made.cv.toBlob(b => { blob = b; if (b) url = URL.createObjectURL(b); X.repaint(); }, 'image/png');
  });
  X.show(() => kind === 'wedding' ? P('Anniversary card', 'بطاقة ذكرى الزواج') : P('Birthday card', 'بطاقة عيد ميلاد'), box => {
    if (!blob) { box.append(el('p', { class: 'muted', text: P('Making the card…', 'جارٍ إنشاء البطاقة…') })); return; }
    const file = (() => { try { return new File([blob], fileName, { type: 'image/png' }); } catch (e) { return null; } })();
    const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    box.append(el('img', { id: 'card-img', src: url, alt: P('The card', 'البطاقة') }),
      el('div', { class: 'row', style: 'justify-content:center' },
        canShare ? btn(P('Share', 'مشاركة'), () => { navigator.share({ files: [file] }).catch(() => {}); }, 'gilt') : null,
        btn(P('Download', 'تنزيل'), () => FT.download(blob, fileName), canShare ? '' : 'gilt')),
      el('p', { class: 'muted', style: 'text-align:center', text: P('Share sends it straight to WhatsApp or Messages. You can also press and hold the card to save it.', 'المشاركة ترسلها مباشرة إلى واتساب أو الرسائل. يمكنك أيضًا الضغط مطوّلًا على البطاقة لحفظها.') }));
  });
}

/* a quiet strip on the day itself */
const bar = el('div', { class: 'today', id: 'x-today' }); bar.hidden = true; document.querySelector('.bar').after(bar);
let hiddenDay = ''; try { hiddenDay = sessionStorage.getItem('ft-today-hidden') || ''; } catch (e) {}
function today() {
  const d = new Date(), key = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(), ev = [];
  if (FT.tree && FT.canRead() && hiddenDay !== key) Object.keys(FT.tree.people).forEach(id => {
    const p = FT.tree.people[id], q = FT.dp(p.born), w = FT.dp(p.wed);
    if (!p.pet && !p.dead && q.m === d.getMonth() + 1 && q.d === d.getDate()) ev.push({ kind: 'birthday', id, text: P('Today is ' + FT.label(p) + '’s birthday.', 'اليوم عيد ميلاد ' + FT.label(p) + '.') });
    const a = p.isPartner ? FT.primaryOf(id) : null;
    if (a && !p.dead && !(FT.tree.people[a] && FT.tree.people[a].dead) && w.m === d.getMonth() + 1 && w.d === d.getDate()) ev.push({ kind: 'wedding', id, text: P('Today is the anniversary of ' + FT.label(FT.tree.people[a]) + ' and ' + FT.label(p) + '.', 'اليوم ذكرى زواج ' + FT.label(FT.tree.people[a]) + ' و' + FT.label(p) + '.') });
  });
  /* family events today and memories from this date, from extras3.js */
  if (FT.tree && FT.canRead() && hiddenDay !== key && window.FTX3) window.FTX3.todayExtras().forEach(x => ev.push(x));
  const sig = key + LNG.lang + ev.map(e => e.kind + e.id + e.text).join('|');
  if (bar.dataset.sig === sig) return; bar.dataset.sig = sig; bar.textContent = ''; bar.hidden = !ev.length;
  ev.slice(0, 4).forEach(e => bar.append(el('span', { keep: true, text: e.text }), e.act ? btn(e.act, e.fn, 'gilt') : btn(P('Make a card', 'أنشئ بطاقة'), () => card(e.kind, e.id), 'gilt')));
  if (ev.length) bar.append(btn(P('Hide', 'إخفاء'), () => { hiddenDay = key; try { sessionStorage.setItem('ft-today-hidden', key); } catch (e) {} bar.dataset.sig = ''; today(); }));
}
function bdayButtons() {
  document.querySelectorAll('#bday-list li[data-id]').forEach(li => {
    if (li.querySelector('.x-card')) return; const id = li.dataset.id;
    li.style.display = 'flex'; li.style.gap = '8px'; li.append(el('button', { class: 'btn x-card', type: 'button', text: P('Card', 'بطاقة'), onclick: () => card('birthday', id) }));
  });
}

/* ---------- journeys on the map ---------- */
const STATES = { alabama: 'AL', alaska: 'AK', arizona: 'AZ', arkansas: 'AR', california: 'CA', colorado: 'CO', connecticut: 'CT', delaware: 'DE', florida: 'FL', georgia: 'GA', hawaii: 'HI', idaho: 'ID', illinois: 'IL', indiana: 'IN', iowa: 'IA', kansas: 'KS', kentucky: 'KY', louisiana: 'LA', maine: 'ME', maryland: 'MD', massachusetts: 'MA', michigan: 'MI', minnesota: 'MN', mississippi: 'MS', missouri: 'MO', montana: 'MT', nebraska: 'NE', nevada: 'NV', 'new hampshire': 'NH', 'new jersey': 'NJ', 'new mexico': 'NM', 'new york': 'NY', 'north carolina': 'NC', 'north dakota': 'ND', ohio: 'OH', oklahoma: 'OK', oregon: 'OR', pennsylvania: 'PA', 'rhode island': 'RI', 'south carolina': 'SC', 'south dakota': 'SD', tennessee: 'TN', texas: 'TX', utah: 'UT', vermont: 'VT', virginia: 'VA', washington: 'WA', 'west virginia': 'WV', wisconsin: 'WI', wyoming: 'WY' };
const ALIAS = { maysan: 'al amarah', misan: 'al amarah', amarah: 'al amarah', amara: 'al amarah', 'al amara': 'al amarah', babil: 'al hillah', babylon: 'al hillah', hillah: 'al hillah', hilla: 'al hillah', kut: 'al kut', wasit: 'al kut', diwaniyah: 'ad diwaniyah', qadisiyah: 'ad diwaniyah',
  fallujah: 'al fallujah', anbar: 'ramadi', 'dhi qar': 'nasiriyah', nineveh: 'mosul', ninawa: 'mosul', duhok: 'dihok', dohuk: 'dihok', sulaymaniyah: 'as sulaymaniyah', slemani: 'as sulaymaniyah', muthanna: 'as samawah', samawah: 'as samawah', diyala: 'baqubah', arbil: 'erbil', hawler: 'erbil', basra: 'basrah' };
let lands = null;
function where(text) {
  let at = FT.locate(text); if (at) return at;
  const geo = FT.geo, parts = text.split(','), first = FT.norm(parts[0]), rest = parts.slice(1).join(',');
  if (ALIAS[first]) { at = (rest && FT.locate(ALIAS[first] + ',' + rest)) || FT.locate(ALIAS[first]); if (at) return at; }
  if (!lands) {
    lands = { usa: 'US', us: 'US', america: 'US', 'united states': 'US', uk: 'GB', england: 'GB', britain: 'GB', uae: 'AE', emirates: 'AE', holland: 'NL', syria: 'SY', russia: 'RU', iran: 'IR', turkey: 'TR', 'south korea': 'KR' };
    try { const dn = new Intl.DisplayNames(['en'], { type: 'region' }); new Set(geo.cities.map(c => c[1])).forEach(cc => { try { lands[FT.norm(dn.of(cc))] = cc; } catch (e) {} }); } catch (e) {}
  }
  const big = test => { const c = geo.cities.find(test); return c ? { lat: c[3], lon: c[4] } : null; };
  const names = parts.map(FT.norm).filter(Boolean).reverse();
  for (let i = 0; i < names.length; i++) {
    const st = STATES[names[i]]; if (st) { at = big(c => c[1] === 'US' && c[2] === st); if (at) return at; }
    const cc = lands[names[i]]; if (cc) { at = big(c => c[1] === cc); if (at) return at; }
  }
  return null;
}
function route(p) {
  const pts = [], lost = [];
  const push = (t, y) => {
    t = String(t || '').trim(); if (!t) return;
    const at = where(t); if (!at) { lost.push(t); return; }
    const last = pts[pts.length - 1];
    if (last && Math.abs(last.lat - at.lat) < .02 && Math.abs(last.lon - at.lon) < .02) { if (y && !last.y) last.y = y; return; }
    pts.push({ t, y: y || 0, lat: at.lat, lon: at.lon });
  };
  push(p.place, FT.dp(p.born).y); (p.stops || []).forEach(s => push(s.p, s.y)); push(p.city, 0);
  return { pts, lost };
}
let jr = { who: '', t0: 0, raf: 0, routes: [], base: null, sig: '', focus: '', hits: [] };
/* each person's journey has its own colour, so the lines can be told apart */
const JR_COLS = ['#f0cf7f', '#7fd1c9', '#ee9d7c', '#b9a3f0', '#a6d97f', '#f08fb0', '#82b6f2', '#ece4c6', '#f2b45c', '#8fe0a8'];
const cityOf = t => { const f = String(t || '').split(',')[0].trim(); return LNG.place(f) || f; };
function frame() {
  jr.raf = 0;
  const mc = $('jr-cv'); if (!mc || !FT.geo) return;
  const cw = mc.clientWidth || 600, ch = Math.round(cw * .8), r = window.devicePixelRatio || 1, routes = jr.routes, all = [].concat.apply([], routes.map(x => x.pts));
  const sig = cw + '|' + r + '|' + all.map(q => q.lat + ',' + q.lon).join(';');
  let lo0 = -168, lo1 = 178, la0 = -56, la1 = 78;
  if (all.length) {
    const lons = all.map(s => s.lon), lats = all.map(s => s.lat), sl = Math.max(50, (Math.max.apply(0, lons) - Math.min.apply(0, lons)) * 1.35), st = Math.max(28, (Math.max.apply(0, lats) - Math.min.apply(0, lats)) * 1.7);
    const ml = (Math.max.apply(0, lons) + Math.min.apply(0, lons)) / 2, mt = (Math.max.apply(0, lats) + Math.min.apply(0, lats)) / 2;
    lo0 = ml - sl / 2; lo1 = ml + sl / 2; la0 = mt - st / 2; la1 = mt + st / 2;
  }
  const dpp = Math.max((lo1 - lo0) / cw, (la1 - la0) / ch), cxl = (lo0 + lo1) / 2, half = dpp * ch / 2, cyl = half >= 90 ? 0 : Math.min(90 - half, Math.max(-90 + half, (la0 + la1) / 2));
  const Xp = lon => (lon - cxl) / dpp + cw / 2, Yp = lat => (cyl - lat) / dpp + ch / 2;
  if (jr.sig !== sig || !jr.base) {
    const b = document.createElement('canvas'), c = b.getContext('2d'); b.width = Math.round(cw * r); b.height = Math.round(ch * r); c.setTransform(r, 0, 0, r, 0, 0);
    c.fillStyle = '#07090f'; c.fillRect(0, 0, cw, ch); c.beginPath();
    FT.geo.world.forEach(ring => { for (let i = 0; i < ring.length; i += 2) { if (i) c.lineTo(Xp(ring[i]), Yp(ring[i + 1])); else c.moveTo(Xp(ring[i]), Yp(ring[i + 1])); } c.closePath(); });
    c.fillStyle = 'rgba(217,178,95,.14)'; c.fill(); c.strokeStyle = 'rgba(217,178,95,.5)'; c.lineWidth = .7; c.stroke();
    jr.base = b; jr.sig = sig;
  }
  if (mc.width !== jr.base.width || mc.height !== jr.base.height) { mc.style.height = ch + 'px'; mc.width = jr.base.width; mc.height = jr.base.height; }
  const c = mc.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(jr.base, 0, 0); c.setTransform(r, 0, 0, r, 0, 0);
  const PER = 1500, t = still() ? 1e9 : Date.now() - jr.t0; let busy = false;
  const labels = []; jr.hits = [];
  /* the chosen journey is drawn last, on top, the others fade back */
  routes.slice().sort((a, b) => (a.id === jr.focus) - (b.id === jr.focus)).forEach(rt => {
    const n = rt.pts.length; if (!n) return;
    const done = Math.min(n - 1, t / PER), xy = rt.pts.map(q => [Xp(q.lon), Yp(q.lat)]); if (done < n - 1) busy = true;
    const col = rt.col || '#f0cf7f', dim = jr.focus && jr.focus !== rt.id;
    /* points along the whole line, to find it again when someone taps near it */
    const samples = [];
    const bend = rt.bend || 1;
    for (let i = 0; i < n - 1; i++) { const a = xy[i], b = xy[i + 1], mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.min(70, Math.hypot(b[0] - a[0], b[1] - a[1]) * .22) * bend; for (let k = 0; k <= 20; k++) { const u = k / 20, v = 1 - u; samples.push([v * v * a[0] + 2 * v * u * mx + u * u * b[0], v * v * a[1] + 2 * v * u * my + u * u * b[1]]); } }
    if (n === 1) samples.push(xy[0]);
    jr.hits.push({ id: rt.id, samples });
    c.globalAlpha = dim ? .22 : 1;
    c.strokeStyle = col; c.lineWidth = jr.focus === rt.id ? 3.4 : 2.2; c.lineCap = 'round'; c.shadowColor = col; c.shadowBlur = dim ? 0 : 8;
    let hx = xy[0][0], hy = xy[0][1];
    for (let i = 0; i < n - 1 && i < done; i++) {
      const a = xy[i], b = xy[i + 1], f = Math.min(1, done - i), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2 - Math.min(70, Math.hypot(b[0] - a[0], b[1] - a[1]) * .22) * bend;
      c.beginPath(); c.moveTo(a[0], a[1]);
      for (let k = 1; k <= 28; k++) { const u = Math.min(f, k / 28), v = 1 - u; hx = v * v * a[0] + 2 * v * u * mx + u * u * b[0]; hy = v * v * a[1] + 2 * v * u * my + u * u * b[1]; c.lineTo(hx, hy); if (u >= f) break; }
      c.stroke();
    }
    c.shadowBlur = 0;
    xy.forEach((q, i) => {
      if (i > done + .001) return;
      const one = routes.length === 1 || jr.focus === rt.id;
      c.fillStyle = col; c.beginPath(); c.arc(q[0], q[1], one ? 10 : 4, 0, 6.2832); c.fill();
      if (one) { c.fillStyle = '#1b1304'; c.font = '600 12px ' + getComputedStyle(document.body).fontFamily; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(LNG.num(i + 1), q[0], q[1] + .5); }
      if (!dim) labels.push({ x: q[0], y: q[1], text: cityOf(rt.pts[i].t), big: one });
    });
    if (done < n - 1) { c.save(); c.shadowColor = '#fff3c4'; c.shadowBlur = 16; c.fillStyle = '#fff3c4'; c.beginPath(); c.arc(hx, hy, 5, 0, 6.2832); c.fill(); c.restore(); }
    c.globalAlpha = 1;
  });
  /* city names, once per place, beside the dot, with a dark edge so they read on the map */
  const seenAt = new Set(), ff = getComputedStyle(document.body).fontFamily;
  c.textBaseline = 'middle'; c.lineJoin = 'round';
  labels.forEach(l => {
    const key = Math.round(l.x / 14) + ',' + Math.round(l.y / 14); if (seenAt.has(key) || !l.text) return; seenAt.add(key);
    c.font = (l.big ? '600 13px ' : '500 11.5px ') + ff;
    const w = c.measureText(l.text).width, off = l.big ? 15 : 8, right = l.x + off + w < cw - 4, x = right ? l.x + off : l.x - off;
    c.textAlign = right ? 'left' : 'right';
    c.strokeStyle = 'rgba(5,6,10,.92)'; c.lineWidth = 3.5; c.strokeText(l.text, x, l.y);
    c.fillStyle = '#f6ecd0'; c.fillText(l.text, x, l.y);
  });
  if (busy && X.dlg.open) jr.raf = requestAnimationFrame(frame);
}
const play = () => { jr.t0 = Date.now(); if (!jr.raf) jr.raf = requestAnimationFrame(frame); };
function openJourneys(first) {
  const star = Object.keys(FT.tree.people).find(k => FT.tree.people[k].featured);
  jr = { who: first || (FT.isPerson(FT.selected) ? FT.selected : '') || FT.myProfile() || star || FT.tree.rootId, t0: Date.now(), raf: 0, routes: [], base: null, sig: '' };
  let failed = false; FT.loadGeo().then(() => { play(); X.repaint(); }, () => { failed = true; X.repaint(); });
  X.onClose = () => { cancelAnimationFrame(jr.raf); jr.raf = 0; X.onClose = null; };
  X.show(() => P('Family journeys', 'رحلات العائلة'), box => {
    if (failed) { box.append(el('p', { class: 'err', text: P('The map could not be loaded. Close this and try again.', 'تعذّر تحميل الخريطة. أغلق وحاول مرة أخرى.') })); return; }
    if (!FT.geo) { box.append(el('p', { class: 'muted', text: P('Loading the map…', 'جارٍ تحميل الخريطة…') })); return; }
    const P0 = FT.tree.people, sel = el('select', { id: 'jr-who', onchange: () => { jr.who = sel.value; play(); X.repaint(); } }, X.opt('*', P('Everyone', 'الجميع')));
    X.people().forEach(k => sel.append(X.opt(k, FT.label(P0[k])))); if (jr.who !== '*' && !P0[jr.who]) jr.who = '*'; sel.value = jr.who;
    const ids = jr.who === '*' ? X.people() : [jr.who], made = ids.map((k, i) => Object.assign({ id: k, col: JR_COLS[i % JR_COLS.length], bend: ids.length > 1 ? .45 + (i % 8) * .22 : 1 }, route(P0[k])));
    jr.routes = made.filter(m => m.pts.length >= 2);
    if (jr.who !== '*' && !jr.routes.length) jr.routes = made.filter(m => m.pts.length);
    if (jr.focus && !jr.routes.some(m => m.id === jr.focus)) jr.focus = '';
    const cv = el('canvas', { id: 'jr-cv', title: P('Tap a line to see whose journey it is', 'اضغط على خط لترى رحلة مَن') });
    cv.addEventListener('click', e => {
      const b = cv.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top; let best = null, bd = 16;
      jr.hits.forEach(h => h.samples.forEach(q => { const d = Math.hypot(q[0] - x, q[1] - y); if (d < bd) { bd = d; best = h.id; } }));
      jr.focus = best && best !== jr.focus ? best : ''; jr.t0 = 0; X.repaint();
    });
    box.append(el('div', { class: 'row' }, el('div', { class: 'grow' }, X.field(P('Whose journey', 'رحلة مَن'), sel)), btn(P('Play again', 'إعادة العرض'), play)), cv);
    /* whose line is whose: a key with each person's colour; tap a name to bring their journey forward */
    if (jr.who === '*' && jr.routes.length > 1) {
      const key = el('div', { class: 'jr-key', role: 'group', 'aria-label': P('Whose line is whose', 'لمن كل خط') });
      jr.routes.forEach(m => {
        const b = el('button', { class: 'jr-chip' + (jr.focus === m.id ? ' on' : ''), type: 'button', 'aria-pressed': jr.focus === m.id ? 'true' : 'false', onclick: () => { jr.focus = jr.focus === m.id ? '' : m.id; jr.t0 = 0; X.repaint(); } },
          el('span', { class: 'jr-dot', style: 'background:' + m.col }), el('span', { keep: true, dir: 'auto', text: FT.label(P0[m.id]) }));
        key.append(b);
      });
      box.append(key);
    }
    if (jr.who === '*' && jr.focus) {
      const m = jr.routes.find(x => x.id === jr.focus);
      if (m) box.append(el('div', { class: 'card jr-pick' }, el('p', { class: 'jr-name', keep: true, dir: 'auto' }, el('span', { class: 'jr-dot', style: 'background:' + m.col }), FT.label(P0[m.id])),
        el('p', { class: 'body', keep: true, dir: 'auto', text: m.pts.map(q => cityOf(q.t) + (q.y ? ' (' + LNG.num(q.y) + ')' : '')).join(LNG.ar ? ' ← ' : ' → ') }),
        el('div', { class: 'row' }, btn(P('Only their journey', 'رحلته فقط'), () => { jr.who = m.id; jr.focus = ''; play(); X.repaint(); }), btn(P('Open their profile', 'افتح ملفه'), () => { X.dlg.close(); FT.openPanel(m.id); }))));
    }
    if (jr.who === '*' && !jr.focus) box.append(el('p', { class: 'muted', text: jr.routes.length ? P(jr.routes.length + (jr.routes.length === 1 ? ' journey' : ' journeys') + ' drawn. Tap a line or a name to see whose journey it is.', 'عدد الرحلات المرسومة: ' + jr.routes.length + '. اختر شخصًا واحدًا لرؤية كل محطة.') : P('Nobody has a journey yet. Open a person and fill in the birthplace, where they live, and the places in between.', 'لا توجد رحلات بعد. افتح شخصًا واملأ مكان الميلاد ومكان السكن والأماكن بينهما.') }));
    else {
      const m = made[0];
      if (m.pts.length >= 2) { const ol = el('ol'); m.pts.forEach(q => ol.append(el('li', { keep: true, dir: 'auto', text: LNG.place(q.t) + (q.y ? ' · ' + LNG.num(q.y) : '') }))); box.append(ol); }
      else box.append(el('p', { class: 'muted', text: P('There is no journey to draw for this person yet. Open their profile and fill in the birthplace, where they live, and the places lived in between.', 'لا توجد رحلة لهذا الشخص بعد. افتح ملفه واملأ مكان الميلاد ومكان السكن وأماكن الإقامة بينهما.') }));
      if (m.lost.length) box.append(el('p', { class: 'muted', keep: true, dir: 'auto', text: P('Not found on the map: ', 'غير موجود على الخريطة: ') + m.lost.join('; ') + P('. Try the nearest large city, then the country.', '. جرّب أقرب مدينة كبيرة ثم البلد.') }));
      if (FT.canEdit(m.id)) box.append(el('div', { class: 'row' }, btn(P('Edit the places lived', 'تعديل أماكن الإقامة'), () => { X.dlg.close(); FT.openPanel(m.id); FT.edit(); setTimeout(() => { const s = $('x-stops'); if (s) s.scrollIntoView({ block: 'center' }); }, 80); })));
    }
    jr.base = null; if (!jr.raf) jr.raf = requestAnimationFrame(frame);
  });
}

/* ---------- slideshow ---------- */
let showing = null;
function slideshow() {
  if (showing || !FT.tree) return;
  const P0 = FT.tree.people, L0 = FT.layout, order = L0 ? L0.members.slice().sort((a, b) => (a.y - b.y) || (a.cx - b.cx)).map(m => m.id).filter(id => P0[id]) : Object.keys(P0);
  const g = KIN.graph(FT.tree), star = Object.keys(P0).find(k => P0[k].featured);
  const slides = [{ tree: true, title: (LNG.ar && FT.tree.titleAr) || FT.tree.title, sub: '' }];
  const caption = id => {
    const p = P0[id], main = FT.label(p), other = LNG.ar ? (p.ar.trim() ? p.name.trim() : '') : p.ar.trim(), r = star && star !== id ? KIN.relate(g, star, id) : null;
    const role = LNG.ar ? ((r && r.arLabel) || LNG.t(p.role.trim())) : p.role.trim(), b = FT.showDate(p.born), pl = p.place.trim();
    return { z: p.pet ? null : LNG.zodiac(FT.dp(p.born).m, FT.dp(p.born).d), title: main, sub: [other, p.nick.trim() ? (/[\u0600-\u06ff]/.test(p.nick) ? '«' + p.nick.trim() + '»' : '“' + p.nick.trim() + '”') : '', role].filter(Boolean).join(' · '), more: (b || pl) ? LNG.born(b, pl, p.pet ? null : LNG.zodiac(FT.dp(p.born).m, FT.dp(p.born).d)) : '' };
  };
  order.forEach(id => { const ph = FT.photos[id]; slides.push(Object.assign({ id, src: ph && ph.data ? ph.data : '', letter: FT.label(P0[id]).trim().charAt(0).toUpperCase() }, caption(id))); });
  const root = el('div', { class: 'show', role: 'dialog', 'aria-label': P('Slideshow', 'عرض الصور') }), stage = el('div'), ctl = el('div', { class: 'show-bar' });
  let i = -1, timer = 0, paused = false, lock = null, cur = null;
  const playB = btn(P('Pause', 'إيقاف مؤقت'), e => { e.stopPropagation(); paused = !paused; playB.textContent = paused ? P('Play', 'تشغيل') : P('Pause', 'إيقاف مؤقت'); clearTimeout(timer); if (!paused) timer = setTimeout(() => go(1), 2500); });
  ctl.append(btn(P('Back', 'السابق'), e => { e.stopPropagation(); go(-1); }), playB, btn(P('Next', 'التالي'), e => { e.stopPropagation(); go(1); }), btn(P('Close', 'إغلاق'), e => { e.stopPropagation(); close(); }, 'gilt'));
  function build(s) {
    const f = el('div', { class: 'show-frame' });
    if (s.tree) { const c = document.createElement('canvas'), src = FT.canvas, k = Math.min(1, 1920 / src.width); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); f.append(c); }
    else if (s.src) f.append(el('img', { src: s.src, alt: '' }));
    else f.append(el('div', { class: 'mono', text: s.letter || '?' }));
    return el('div', { class: 'show-slide' }, f, el('h3', { keep: true, dir: 'auto', text: s.title }), s.sub ? el('p', { keep: true, dir: 'auto', text: s.sub }) : null, s.more ? el('p', { keep: true, dir: 'auto', text: s.more }) : null, s.z && !s.tree ? LNG.signImg(s.z, 'show-z') : null);
  }
  function go(step) {
    clearTimeout(timer);
    i = (i + step + slides.length) % slides.length;
    const next = build(slides[i]), old = cur; stage.append(next); cur = next;
    requestAnimationFrame(() => requestAnimationFrame(() => { next.classList.add('on'); if (old) old.classList.remove('on'); }));
    if (old) setTimeout(() => old.remove(), still() ? 0 : 1300);
    if (!paused) timer = setTimeout(() => go(1), slides[i].tree ? 9000 : 6500);
  }
  function key(e) { if (e.key === 'Escape') close(); else if (e.key === 'ArrowRight' || e.key === ' ') { e.preventDefault(); go(1); } else if (e.key === 'ArrowLeft') go(-1); }
  function full() { if (!document.fullscreenElement && showing) close(); }
  function close() {
    if (!showing) return; showing = null; clearTimeout(timer);
    document.removeEventListener('keydown', key, true); document.removeEventListener('fullscreenchange', full);
    if (lock) { try { lock.release(); } catch (e) {} }
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
    root.remove();
  }
  root.append(stage, ctl); root.onclick = () => go(1); document.body.append(root); showing = { close };
  if (X.dlg.open) X.dlg.close(); FT.closePanel();
  document.addEventListener('keydown', key, true);
  if (root.requestFullscreen) root.requestFullscreen().then(() => document.addEventListener('fullscreenchange', full), () => {});
  if (navigator.wakeLock && navigator.wakeLock.request) navigator.wakeLock.request('screen').then(l => { lock = l; if (!showing) l.release(); }, () => {});
  go(1);
  /* each person's extra photos join the show as they arrive */
  order.forEach(id => FT.albumList(id).then(items => {
    if (!showing) return;
    const at = slides.findIndex(s => s.id === id && !s.extra), cap = caption(id);
    items.map(x => x.data).filter(FT.okPhoto).slice(0, 8).forEach((src, n) => slides.splice(at + 1 + n, 0, Object.assign({ id, src, extra: true }, cap)));
    if (at >= 0 && at < i) i += Math.min(8, items.filter(x => FT.okPhoto(x.data)).length);
  }, () => {}));
}

Object.assign(X, { card, openJourneys, slideshow });
FT.on('ui', today);
FT.on('lang', () => { bar.dataset.sig = ''; today(); });
FT.on('panel', id => { if (id === '#bdays') bdayButtons(); });
})();
