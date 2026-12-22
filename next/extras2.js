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
  /* the same dark stone, gold ring and 3D gold as the tree */
  c.fillStyle = T.bg; c.fillRect(0, 0, 1080, 1350);
  if (A.art.stone) { const pat = c.createPattern(A.art.stone, 'repeat'); try { pat.setTransform(new DOMMatrix().scale(1.1)); } catch (e) {} c.fillStyle = pat; c.fillRect(0, 0, 1080, 1350); }
  const glow = c.createRadialGradient(540, 560, 60, 540, 560, 820); glow.addColorStop(0, 'rgba(' + T.glow + ',.26)'); glow.addColorStop(1, 'rgba(' + T.glow + ',0)'); c.fillStyle = glow; c.fillRect(0, 0, 1080, 1350);
  c.globalAlpha = .9; A.corners(c, 1080, 1350, .56); c.globalAlpha = 1;
  A.pool(c, 20, 30, 1040, 270, .8); A.pool(c, 40, 900, 1000, 440, .8);
  const head = (text, y, size) => { if (!A.carved(c, text, 540, y, size)) line(c, text, y + size * .35, 700, size, FT.FD, 900, A.leaf(c)); };
  const gold = A.leaf(c), now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const next = q => { let d = new Date(today.getFullYear(), q.m - 1, q.d || 1); if (d < today) d = new Date(today.getFullYear() + 1, q.m - 1, q.d || 1); return d; };
  const frame = (pid, x, y, w, h) => {
    c.save(); c.shadowColor = 'rgba(0,0,0,.8)'; c.shadowBlur = 30; c.fillStyle = '#080706'; c.fillRect(x, y, w, h); c.restore();
    cover(c, FT.photos[pid], P0[pid], x, y, w, h);
    if (!A.frame3d(c, x - w * .063, y - h * .054, w * 1.126, w * 1.126 * 172 / 150)) { c.strokeStyle = A.leaf(c); c.lineWidth = 8; c.strokeRect(x - 6, y - 6, w + 12, h + 12); }
  };
  let en = '', ar = '', sub = '', subAr = '', name = '';
  if (kind === 'wedding') {
    const b = P0[id], aId = FT.primaryOf(id), a = P0[aId], q = FT.dp(b.wed), n = q.y ? next(q).getFullYear() - q.y : 0;
    head('HAPPY ANNIVERSARY', 140, 74); line(c, 'ذكرى زواج سعيدة', 248, 700, 60, 'Amiri,' + FT.FS, 900, gold);
    /* two circles of gold, linked: one around each of them */
    A.ringAt(c, 'tall', 312, 590, 262, 298); A.ringAt(c, 'tall', 768, 590, 262, 298, true); c.save(); c.beginPath(); c.arc(540, 745, 64, 0, Math.PI * 2); c.clip(); A.ringAt(c, 'tall', 312, 590, 262, 298); c.restore();
    frame(aId, 154, 412, 316, 362); frame(id, 610, 412, 316, 362);
    en = enName(a) + ' & ' + enName(b); ar = arName(a) + ' و' + arName(b); name = en;
    sub = (n > 0 ? n + (n === 1 ? ' year' : ' years') + ' · ' : '') + EN_FULL[q.m - 1] + (q.d ? ' ' + q.d : '') + (q.y ? ', ' + q.y : '');
    subAr = (n > 0 ? LNG.arNum(n) + ' ' + (n > 10 ? 'عامًا' : n > 2 ? 'أعوام' : n === 2 ? 'عامان' : 'عام') + ' · ' : '') + (q.d ? LNG.arNum(q.d) + ' ' : '') + LNG.arMonths[q.m - 1] + (q.y ? ' ' + LNG.arNum(q.y) : '');
    line(c, en, 962, 600, 62, FT.FS, 940, T.name); line(c, ar, 1036, 700, 54, 'Amiri,' + FT.FS, 940, T.name);
    line(c, sub, 1116, 500, 36, FT.FS, 900, T.role); line(c, subAr, 1168, 400, 34, 'Amiri,' + FT.FS, 900, T.role);
  } else {
    const p = P0[id], q = FT.dp(p.born), n = q.y ? next(q).getFullYear() - q.y : 0, z = LNG.zodiac(q.m, q.d);
    head('HAPPY BIRTHDAY', 104, 84); line(c, 'عيد ميلاد سعيد', 208, 700, 58, 'Amiri,' + FT.FS, 900, gold);
    /* the person inside the ensō, their zodiac figure beneath */
    A.ringAt(c, 'mid', 540, 562, 352, 296); frame(id, 384, 372, 312, 358);
    if (zimg) { const hh = 136, ww = Math.min(330, hh * zimg.naturalWidth / zimg.naturalHeight), h2 = ww * zimg.naturalHeight / zimg.naturalWidth; c.drawImage(zimg, 540 - ww / 2, 1004 - h2, ww, h2); }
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
  Promise.all([zodiacPic(kind === 'wedding' ? null : LNG.zodiac(q.m, q.d)), FT.paint.ringReady(kind === 'wedding' ? 'tall' : 'mid')]).then(([zimg]) => {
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
/* The order of the slideshow: generation by generation, oldest first. Within a generation the main person's own
   household comes first, then the rest of their family (grandparents on the father's side before the mother's),
   then the mother's side, the father's side, and last the families that married in. Left to right within each. */
function showOrder(T0, L0) {
  const P0 = T0.people, ids = (L0 ? L0.members.map(m => m.id) : Object.keys(P0)).filter(id => P0[id]);
  const x = {}; (L0 ? L0.members : []).forEach(m => { x[m.id] = m.cx; });
  const star = Object.keys(P0).find(k => P0[k].featured) || T0.rootId, all = Object.keys(P0);
  const kidsOf = id => ((P0[id] && P0[id].kids) || []).filter(k => P0[k]);
  const mates = id => { const p = P0[id], out = []; if (!p) return out; [p.partner, p.partner2].forEach(m => { if (m && P0[m]) out.push(m); }); all.forEach(k => { if (P0[k].partner === id || P0[k].partner2 === id) out.push(k); }); return out; };
  /* how many generations above (−) or below (+) the main person everyone is */
  const adj = {}, link = (a, b, d) => { if (!P0[a] || !P0[b] || a === b) return; (adj[a] = adj[a] || []).push([b, d]); (adj[b] = adj[b] || []).push([a, -d]); };
  all.forEach(id => { const p = P0[id]; [p.partner, p.partner2].forEach(m => link(id, m, 0)); kidsOf(id).forEach(k => link(id, k, 1)); (p.sibs || []).forEach(k => link(id, k, 0)); if (p.up) link(p.up, id, 1); });
  (T0.sections || []).forEach(q => { if (q.anchor) link(q.root, q.anchor, 1); });
  const gen = {}; if (P0[star]) { gen[star] = 0; const q = [star]; while (q.length) { const a = q.shift(); (adj[a] || []).forEach(([b, d]) => { if (gen[b] == null) { gen[b] = gen[a] + d; q.push(b); } }); } }
  /* which part of the family everyone belongs to */
  const grp = {}, sub = {}, tag = (id, g, s, seen) => {
    seen = seen || new Set(); if (!P0[id] || seen.has(id)) return; seen.add(id);
    if (grp[id] == null) { grp[id] = g; sub[id] = s || 0; }
    mates(id).forEach(m => { if (grp[m] == null) { grp[m] = g; sub[m] = s || 0; } });
    kidsOf(id).forEach(k => tag(k, g, s, seen)); mates(id).forEach(m => kidsOf(m).forEach(k => tag(k, g, s, seen)));
  };
  tag(star, 0);
  const parent = all.find(k => kidsOf(k).includes(star)), mum = parent && (mates(parent).find(m => P0[m].g === 'f') || (P0[parent].g === 'f' ? null : mates(parent)[0]));
  const dad = parent && (P0[parent].g === 'f' ? mates(parent)[0] || null : parent), mother = P0[parent] && P0[parent].g === 'f' ? parent : mum;
  const elders = (who, side) => {
    if (!who || !P0[who]) return [];
    if (grp[who] == null) { grp[who] = 1; sub[who] = side; }
    const up = P0[who].up && P0[who].up in P0 ? P0[who].up : all.find(k => kidsOf(k).includes(who));
    if (up) [up].concat(mates(up)).forEach(g => { if (grp[g] == null) { grp[g] = 1; sub[g] = side; } });
    return ((P0[who].sibs || []).concat(up ? kidsOf(up) : [])).filter(k => k !== who && P0[k]);
  };
  const dadSibs = elders(dad, 0), mumSibs = elders(mother, 1);
  [dad, mother].filter(Boolean).forEach(pa => kidsOf(pa).forEach(k => tag(k, 1)));
  mumSibs.forEach(k => tag(k, 2)); dadSibs.forEach(k => tag(k, 3));
  (T0.sections || []).forEach(q => tag(q.root, 4));
  const g = id => gen[id] == null ? 99 : gen[id], r = id => grp[id] == null ? 5 : grp[id];
  const at = {}; ids.forEach((id, i) => { at[id] = i; });
  return ids.slice().sort((a, b) => (g(a) - g(b)) || (r(a) - r(b)) || ((sub[a] || 0) - (sub[b] || 0)) || ((x[a] || 0) - (x[b] || 0)) || (at[a] - at[b]));
}
let showing = null;
function slideshow() {
  if (showing || !FT.tree) return;
  const P0 = FT.tree.people, L0 = FT.layout, order = showOrder(FT.tree, L0);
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

/* ---------- a video of the tree ---------- */
/* The tree on screen is drawn once, big enough that every name reads clearly, then a camera slides across it from
   left to right (row by row when it is taller than the picture) while the browser records: a short video to share. */
let vid = null;
/* the main person's line, oldest first: the father's parents, the mother's parents, the parents, the main person
   and their husband or wife, their children; each stop is the middle of those people on the poster */
function lineStops(L0) {
  const P0 = FT.tree.people, all = Object.keys(P0), on = {}; L0.members.forEach(m => { on[m.id] = m; });
  const star = all.find(k => P0[k].featured) || FT.tree.rootId; if (!on[star]) return [];
  const kidsOf = id => ((P0[id] && P0[id].kids) || []).filter(k => P0[k]);
  const mates = id => { const p = P0[id], out = []; if (!p) return out; [p.partner, p.partner2].forEach(m => { if (m && P0[m] && !out.includes(m)) out.push(m); }); all.forEach(k => { if ((P0[k].partner === id || P0[k].partner2 === id) && !out.includes(k)) out.push(k); }); return out; };
  const couple = id => id ? [id].concat(mates(id)) : [];
  const upOf = id => P0[id] && P0[id].up && P0[P0[id].up] ? P0[id].up : all.find(k => kidsOf(k).includes(id));
  const parent = all.find(k => kidsOf(k).includes(star)), mum = parent ? mates(parent)[0] : null;
  const groups = [couple(upOf(parent)), couple(upOf(mum)), couple(parent), couple(star), kidsOf(star).concat(mates(star).flatMap(kidsOf)).filter((x, i, a) => a.indexOf(x) === i)];
  return groups.map(g => g.map(id => on[id]).filter(Boolean)).filter(g => g.length).map(g => ({
    x: (Math.min(...g.map(m => m.x)) + Math.max(...g.map(m => m.x + m.w))) / 2, y: (Math.min(...g.map(m => m.y)) + Math.max(...g.map(m => m.y + m.h))) / 2 }));
}
const VTYPES = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01F', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
const canRecord = () => !!(window.MediaRecorder && HTMLCanvasElement.prototype.captureStream);
function treeVideo() {
  if (!FT.tree || !FT.layout) return;
  if (!vid || !vid.busy) vid = { shape: vid ? vid.shape : 'wide', step: 'choose', progress: 0, sec: 0, total: 0, url: vid && vid.url || '', blob: vid && vid.blob || null, name: vid && vid.name || '', err: '', live: null, el: vid && vid.el || null };
  if (vid.blob && !vid.busy) vid.step = 'done';
  X.show(() => P('Video of the tree', 'فيديو الشجرة'), box => {
    const v = vid;
    if (!canRecord()) { box.append(el('p', { text: P('This browser cannot record video. Try Chrome on a computer, or Safari on an iPhone.', 'هذا المتصفح لا يستطيع تسجيل الفيديو. جرّب كروم على الحاسوب أو سفاري على الآيفون.') })); return; }
    if (v.step === 'choose') {
      const motion = (k, t1, t2) => { const b = btn(t1 + ' · ' + t2, () => { v.motion = k; X.repaint(); }, (v.motion || 'across') === k ? 'lead' : ''); b.setAttribute('aria-pressed', (v.motion || 'across') === k ? 'true' : 'false'); return b; };
      const shape = (k, t1, t2) => { const b = btn(t1 + ' · ' + t2, () => { v.shape = k; X.repaint(); }, v.shape === k ? 'lead' : ''); b.setAttribute('aria-pressed', v.shape === k ? 'true' : 'false'); return b; };
      box.append(el('p', { text: P('A short video that moves slowly across the tree on screen, close enough to read every name.', 'فيديو قصير يمرّ ببطء على الشجرة المعروضة، قريبًا بما يكفي لقراءة كل اسم.') }),
        el('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' },
          shape('wide', P('Wide', 'عريض'), P('For TV and YouTube', 'للتلفاز ويوتيوب')),
          shape('tall', P('Tall', 'طولي'), P('For phones, Reels and TikTok', 'للهاتف وريلز وتيك توك'))),
        el('div', { class: 'row', style: 'gap:10px;flex-wrap:wrap' },
          motion('across', P('Across the tree', 'عبر الشجرة'), P('slides from left to right', 'من اليسار إلى اليمين')),
          motion('down', P('Top to bottom', 'من الأعلى إلى الأسفل'), P('grandparents down to the grandchildren', 'من الأجداد إلى الأحفاد'))),
        el('div', { class: 'row' }, btn(P('Make the video', 'اصنع الفيديو'), () => makeVideo(), 'gilt')),
        el('p', { class: 'muted', text: P('Keep this page open while it records. It takes about as long as the video.', 'أبقِ هذه الصفحة مفتوحة أثناء التسجيل. يستغرق تقريبًا مدة الفيديو نفسها.') }));
      if (v.err) box.append(el('p', { class: 'err', text: v.err }));
      return;
    }
    if (v.step === 'prep') { box.append(el('p', { text: P('Getting the tree ready… ', 'جارٍ تجهيز الشجرة… ') + Math.round(v.progress * 100) + '%' })); return; }
    if (v.step === 'rec') {
      if (v.live) { v.live.style.cssText = 'width:100%;height:auto;max-height:52vh;object-fit:contain;display:block;margin:0 auto;border:1px solid rgba(217,178,95,.5);border-radius:6px'; box.append(v.live); }
      box.append(el('p', { text: P('Recording… ', 'جارٍ التسجيل… ') + Math.min(Math.round(v.sec), Math.round(v.total)) + ' / ' + Math.round(v.total) + P(' seconds', ' ثانية') }),
        el('div', { class: 'row' }, btn(P('Stop', 'إيقاف'), () => { v.cancel = true; })));
      return;
    }
    if (v.step === 'done' && v.blob) {
      if (!v.el) v.el = el('video', { src: v.url, controls: true, playsinline: true, style: 'width:100%;max-height:52vh;background:#000;border-radius:6px' });
      const file = (() => { try { return new File([v.blob], v.name, { type: v.blob.type }); } catch (e) { return null; } })();
      const canShare = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
      box.append(v.el, el('div', { class: 'row', style: 'justify-content:center;flex-wrap:wrap' },
        canShare ? btn(P('Share', 'مشاركة'), () => { navigator.share({ files: [file] }).catch(() => {}); }, 'gilt') : null,
        btn(P('Download', 'تنزيل'), () => FT.download(v.blob, v.name), canShare ? '' : 'gilt'),
        btn(P('Make another', 'اصنع فيديو آخر'), () => { v.step = 'choose'; X.repaint(); })),
        el('p', { class: 'muted', style: 'text-align:center', text: P('About ' + Math.round(v.total) + ' seconds.', 'حوالي ' + Math.round(v.total) + ' ثانية.') }));
    }
  });
}
async function makeVideo() {
  const v = vid, L0 = FT.layout; if (!v || v.busy || !L0) return;
  v.busy = true; v.err = ''; v.cancel = false; v.step = 'prep'; v.progress = 0; X.repaint();
  try {
    const W = L0.W, H = L0.H, wide = v.shape !== 'tall', FW = wide ? 1920 : 1080, FH = wide ? 1080 : 1920;
    /* the whole height in the picture when that still reads well; a tall tree is crossed row by row instead */
    /* a tall video fills the phone screen from top to bottom; a phone's browser can hold a smaller picture than a computer's */
    const phone = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || /iPhone|iPad|Android/.test(navigator.userAgent);
    let k = Math.max(Math.min(FH / H, wide ? 1 : 1.6), .6);
    k = Math.min(k, 30000 / W, Math.sqrt((phone ? 16e6 : 40e6) / (W * H)));
    const pw = Math.max(1, Math.round(W * k)), ph = Math.max(1, Math.round(H * k));
    const poster = document.createElement('canvas'); poster.width = pw; poster.height = ph;
    let shown = 0;
    await FT.drawPoster(poster, f => { v.progress = f; if (performance.now() - shown > 150) { shown = performance.now(); X.repaint(); } });
    /* where the camera goes: across, down a row, back across, with a pause at each end */
    const mx = Math.max(0, pw - FW), cxOf = side => pw <= FW ? (pw - FW) / 2 : side ? mx : 0;
    const rows = ph <= FH ? [(ph - FH) / 2] : (() => { const n = Math.ceil((ph - FH) / (FH * .8)) + 1, out = []; for (let i = 0; i < n; i++) out.push(Math.round((ph - FH) * i / (n - 1))); return out; })();
    let dist = rows.length > 1 ? ph - FH : 0; dist += mx * rows.length;
    const speed = dist ? Math.min(Math.max(dist / 50, 280), Math.max(dist / 8, 1)) : 1;
    /* the camera: a centre point on the big picture and how close it is (1 = the picture at full size) */
    const segs = []; let cur = { x: cxOf(0) + FW / 2, y: rows[0] + FH / 2, z: 1 };
    const hold = d => segs.push({ d, a: cur, b: cur });
    const move = (to, secs) => { const d = Math.hypot(to.x - cur.x, to.y - cur.y); if (d < 1 && Math.abs((to.z || 1) - cur.z) < .01) return; to = Object.assign({ z: 1 }, to); segs.push({ d: secs || Math.max(1.2, d / speed), a: cur, b: to, ease: true }); cur = to; };
    const stops = v.motion === 'down' ? lineStops(L0) : [];
    if (stops.length) {
      /* top to bottom: each generation of the main line in turn, close up, then back out to the whole family */
      const zAll = Math.min(FW / pw, FH / ph);
      cur = { x: stops[0].x * k, y: stops[0].y * k, z: 1 }; hold(2);
      stops.slice(1).forEach(q => { move({ x: q.x * k, y: q.y * k, z: 1 }, 2.2); hold(1.6); });
      move({ x: pw / 2, y: ph / 2, z: Math.min(1, zAll) }, 3.2); hold(2.6);
    } else {
      hold(dist ? 1.6 : 6);
      rows.forEach((y, r) => { if (r) { move({ x: cur.x, y: y + FH / 2 }); hold(.4); } move({ x: cxOf(r % 2 === 0) + FW / 2, y: y + FH / 2 }); if (r < rows.length - 1) hold(.4); });
      if (dist) hold(1.8);
    }
    const total = segs.reduce((t, q) => t + q.d, 0); v.total = total;
    const glide = u => { const r = .14, top = 1 / (1 - r); return u < r ? .5 * top * u * u / r : u < 1 - r ? .5 * top * r + top * (u - r) : 1 - .5 * top * (1 - u) * (1 - u) / r; };
    const at = t => { let s = 0; for (const q of segs) { if (t <= s + q.d) { const u = q.ease ? glide(Math.min(1, (t - s) / q.d)) : 0; return { x: q.a.x + (q.b.x - q.a.x) * u, y: q.a.y + (q.b.y - q.a.y) * u, z: Math.exp(Math.log(q.a.z) + (Math.log(q.b.z) - Math.log(q.a.z)) * u) }; } s += q.d; } return cur; };
    const out = document.createElement('canvas'); out.width = FW; out.height = FH;
    const g = out.getContext('2d'), bg = FT.bgColor || '#050406';
    const frame = p => {
      g.fillStyle = bg; g.fillRect(0, 0, FW, FH);
      const z = p.z || 1, vw = FW / z, vh = FH / z;
      /* the camera never shows past the edge of the tree when it does not have to */
      const cx = pw > vw ? Math.min(Math.max(p.x, vw / 2), pw - vw / 2) : pw / 2, cy = ph > vh ? Math.min(Math.max(p.y, vh / 2), ph - vh / 2) : ph / 2;
      const x0 = cx - vw / 2, y0 = cy - vh / 2;
      const sx = Math.max(0, x0), sy = Math.max(0, y0), sw = Math.min(x0 + vw, pw) - sx, sh = Math.min(y0 + vh, ph) - sy;
      if (sw > 0 && sh > 0) g.drawImage(poster, sx, sy, sw, sh, (sx - x0) * z, (sy - y0) * z, sw * z, sh * z);
    };
    frame(at(0));
    const mime = VTYPES.find(t => MediaRecorder.isTypeSupported(t)) || '';
    const stream = out.captureStream(30), rec = new MediaRecorder(stream, Object.assign({ videoBitsPerSecond: wide ? 12e6 : 10e6 }, mime ? { mimeType: mime } : {}));
    const parts = []; rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
    const stopped = new Promise(r => { rec.onstop = r; });
    v.live = out; v.step = 'rec'; v.sec = 0; X.repaint();
    rec.start(500);
    const t0 = performance.now(); let lastUi = 0;
    await new Promise(res => {
      const tick = now => {
        const t = (now - t0) / 1000; frame(at(t)); v.sec = t;
        if (now - lastUi > 500) { lastUi = now; X.repaint(); }
        if (v.cancel || t >= total) { res(); return; }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    await new Promise(r => setTimeout(r, 120));
    rec.stop(); await stopped; stream.getTracks().forEach(t => t.stop());
    v.live = null;
    if (v.cancel) { v.step = 'choose'; return; }
    const type = (rec.mimeType || mime || 'video/webm').split(';')[0], ext = /mp4/.test(type) ? 'mp4' : 'webm';
    if (v.url) URL.revokeObjectURL(v.url);
    v.blob = new Blob(parts, { type }); v.url = URL.createObjectURL(v.blob); v.el = null;
    const title = String((LNG.ar && FT.tree.titleAr) || FT.tree.title || 'Family tree').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Family tree';
    v.name = title + (LNG.ar ? ' فيديو' : ' video') + '.' + ext; v.step = 'done';
  } catch (e) {
    v.step = 'choose'; v.live = null; v.err = P('The video could not be made here. Try again, or try another browser.', 'تعذّر صنع الفيديو هنا. حاول مرة أخرى أو جرّب متصفحًا آخر.');
  } finally { v.busy = false; X.repaint(); }
}

Object.assign(X, { card, openJourneys, slideshow, showOrder, treeVideo });
FT.on('ui', today);
FT.on('lang', () => { bar.dataset.sig = ''; today(); });
FT.on('panel', id => { if (id === '#bdays') bdayButtons(); });
})();
