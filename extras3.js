/* Family events with answers, "On this day", the heritage page and the "Who is this?" game.
   Events and answers live in each relative's own member document, the same way family news does
   (an event is a post with kind "event", an answer is a comment with kind "rsvp"), so the database
   rules need nothing new. The heritage page is one more document beside the family trees (meta/heritage). */
(function () {
'use strict';
const FT = window.FT, LNG = window.FTLang, KIN = window.FTKin, X = window.FTX;
const { el, btn, field, P, show, say, repaint, who, listAll, addMine, dropItem, write, arr, putMedia, getMedia, dropMedia, picture, allowed, needMember, clip, failed, mayRemove, IMG } = X;
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayStr = () => ymd(new Date());
const nameOf = id => { const p = FT.tree && FT.tree.people[id]; return p ? FT.label(p) : ''; };
const firstOf = id => { const p = FT.tree && FT.tree.people[id]; if (!p) return ''; const n = (LNG.ar ? p.ar.trim() || p.name.trim() : p.name.trim()); return n.split(/\s+/)[0] || FT.label(p); };
const locale = () => LNG.ar ? 'ar-IQ-u-nu-arab' : 'en-US';
const longDate = (s, weekday) => { const q = FT.dp(s); if (!q.y || !q.m || !q.d) return FT.showDate(s); try { return new Date(q.y, q.m - 1, q.d).toLocaleDateString(locale(), Object.assign({ month: 'long', day: 'numeric', year: 'numeric' }, weekday ? { weekday: 'long' } : {})); } catch (e) { return FT.showDate(s); } };
const clock = t => { if (!/^\d\d:\d\d$/.test(t || '')) return ''; const [h, m] = t.split(':').map(Number); try { return new Date(2000, 0, 1, h, m).toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' }); } catch (e) { return t; } };
const monthShort = m => { try { return new Date(2000, m - 1, 1).toLocaleDateString(LNG.ar ? 'ar-IQ' : 'en-US', { month: 'short' }); } catch (e) { return String(m); } };
const yearsAgo = n => LNG.ar ? 'قبل ' + (n === 1 ? 'سنة' : n === 2 ? 'سنتين' : LNG.num(n) + (n <= 10 ? ' سنوات' : ' سنة')) : n === 1 ? 'a year ago' : n + ' years ago';

/* ---------- family events, and who is coming ---------- */
const events = () => listAll('posts').filter(x => x.kind === 'event' && /^\d{4}-\d{2}-\d{2}$/.test(x.date || ''));
const answers = () => listAll('comments').filter(x => x.kind === 'rsvp' && ['yes', 'maybe', 'no'].includes(x.v));
function myAnswer(id) { if (!FT.me) return ''; const a = answers().filter(x => x.on === id && x.uid === FT.me.uid).sort((p, q) => q.at - p.at)[0]; return a ? a.v : ''; }
/* upcoming events someone else added that you have not answered yet */
function eventsWaiting() { if (!FT.isIn() || !FT.me || !FT.tree) return 0; const t = todayStr(); return events().filter(e => e.date >= t && e.uid !== FT.me.uid && !myAnswer(e.id)).length; }
const LBL = () => ({ yes: P('Going', 'سأحضر'), maybe: P('Maybe', 'ربما'), no: P('Can’t go', 'لن أحضر') });
function answer(e, v) {
  const me = FT.me.uid, keep = arr(me, 'comments').filter(c => !(c && c.kind === 'rsvp' && c.on === e.id));
  write(me, 'comments', keep.concat([{ id: FT.newId(), kind: 'rsvp', on: e.id, v, at: Date.now() }]).slice(-300)).catch(failed);
}
/* a calendar file the phone or computer can add to its own calendar */
function ics(e) {
  const d = e.date.replace(/-/g, ''), esc = s => String(s || '').replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
  let start, end;
  if (/^\d\d:\d\d$/.test(e.time || '')) { const [h, m] = e.time.split(':').map(Number); start = 'DTSTART:' + d + 'T' + pad(h) + pad(m) + '00'; end = 'DTEND:' + d + 'T' + pad(Math.min(23, h + 2)) + pad(m) + '00'; }
  else { const n = new Date(+e.date.slice(0, 4), +e.date.slice(5, 7) - 1, +e.date.slice(8, 10) + 1); start = 'DTSTART;VALUE=DATE:' + d; end = 'DTEND;VALUE=DATE:' + ymd(n).replace(/-/g, ''); }
  const text = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Family Tree//EN', 'BEGIN:VEVENT', 'UID:' + e.id + '@family-tree',
    'DTSTAMP:' + new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''), start, end, 'SUMMARY:' + esc(e.title),
    e.place ? 'LOCATION:' + esc(e.place) : '', e.note ? 'DESCRIPTION:' + esc(e.note) : '', 'END:VEVENT', 'END:VCALENDAR'].filter(Boolean).join('\r\n');
  FT.download(new Blob([text], { type: 'text/calendar' }), (String(e.title || 'Family event').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Family event') + '.ics');
}
function evCard(e, live) {
  const q = FT.dp(e.date), L = LBL(), mine = myAnswer(e.id), latest = {};
  answers().filter(a => a.on === e.id).sort((a, b) => a.at - b.at).forEach(a => { latest[a.uid] = a.v; });
  const day = el('div', { class: 'ev-day', 'aria-hidden': 'true' }, el('b', { text: LNG.num(q.d) }), el('span', { text: monthShort(q.m) }));
  const facts = [longDate(e.date, true), clock(e.time), e.place ? clip(e.place, 80) : ''].filter(Boolean).join(LNG.ar ? ' ، ' : ' · ');
  const c = el('div', { class: 'card fev' + (live ? '' : ' past') }, el('div', { class: 'ev-top' }, day,
    el('div', { class: 'ev-main' }, el('p', { class: 'ev-title', keep: true, dir: 'auto', text: clip(e.title, 80) }), el('p', { class: 'muted', keep: true, dir: 'auto', text: facts }))));
  if (e.note) c.append(el('p', { class: 'body', keep: true, dir: 'auto', text: clip(e.note, 500) }));
  ['yes', 'maybe', 'no'].forEach(k => {
    const names = Object.keys(latest).filter(u => latest[u] === k).map(who);
    if (names.length) c.append(el('p', { class: 'ev-who', keep: true }, el('b', { text: L[k] + ' (' + LNG.num(names.length) + '): ' }), names.join(LNG.ar ? '، ' : ', ')));
  });
  if (live && allowed('news')) {
    const row = el('div', { class: 'row ev-rsvp', role: 'group', 'aria-label': P('Will you come?', 'هل ستحضر؟') });
    ['yes', 'maybe', 'no'].forEach(k => { const b = btn(L[k], () => answer(e, k), mine === k ? 'gilt' : ''); b.setAttribute('aria-pressed', mine === k ? 'true' : 'false'); row.append(b); });
    c.append(row);
  }
  const foot = el('div', { class: 'ev-foot' }, el('span', { class: 'muted', keep: true, text: P('Added by ', 'أضافها ') + who(e.uid) }));
  if (live) foot.append(el('button', { class: 'linkish', type: 'button', text: P('Add to my calendar', 'أضف إلى تقويمي'), onclick: () => ics(e) }));
  if (mayRemove(e, 'news')) foot.append(el('button', { class: 'linkish', type: 'button', text: P('Remove', 'حذف'), onclick: () => dropItem(e.uid, 'posts', e.id).catch(failed) }));
  c.append(foot);
  return c;
}
const evDraft = { open: false };
function openEvents() {
  evDraft.open = false;
  show(() => P('Family events', 'مناسبات العائلة'), box => {
    if (needMember(box)) return;
    if (allowed('news')) {
      if (!evDraft.open) box.append(el('div', { class: 'row' }, btn(P('Add an event', 'إضافة مناسبة'), () => { evDraft.open = true; repaint(); }, 'gilt')));
      else {
        const title = el('input', { type: 'text', id: 'x-et', k: 'et', maxLength: 80, dir: 'auto', placeholder: P('Eid gathering, a wedding, a trip…', 'تجمّع العيد، عرس، رحلة…') });
        const date = el('input', { type: 'date', id: 'x-ed', k: 'ed' }), time = el('input', { type: 'time', id: 'x-eh', k: 'eh' });
        const place = el('input', { type: 'text', id: 'x-ep', k: 'ep', maxLength: 80, dir: 'auto' }), note = el('textarea', { id: 'x-en', k: 'en', maxLength: 500, dir: 'auto' });
        box.append(el('div', { class: 'card ev-form' }, field(P('What is it?', 'ما المناسبة؟'), title),
          el('div', { class: 'grid2' }, field(P('Date', 'التاريخ'), date), field(P('Time, if you know it', 'الوقت إن كان معروفًا'), time)),
          field(P('Where', 'المكان'), place), field(P('Anything to know', 'ملاحظات'), note),
          el('div', { class: 'row' }, btn(P('Save the event', 'حفظ المناسبة'), () => {
            const t = title.value.trim(), d = date.value;
            if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(d)) { say(P('Give the event a name and a date.', 'اكتب اسم المناسبة وتاريخها.'), true); return; }
            addMine('posts', { id: FT.newId(), kind: 'event', title: t.slice(0, 80), date: d, time: /^\d\d:\d\d$/.test(time.value) ? time.value : '', place: place.value.trim().slice(0, 80), note: note.value.trim().slice(0, 500), at: Date.now() }, 100)
              .then(() => { evDraft.open = false; X.dlg.querySelectorAll('[data-k]').forEach(i => { i.value = ''; }); say(P('Saved. The family can see it and answer.', 'تم الحفظ. تستطيع العائلة رؤيتها والرد.')); }, failed);
          }, 'gilt'), btn(P('Cancel', 'إلغاء'), () => { evDraft.open = false; repaint(); }))));
      }
    }
    const all = events(), t = todayStr(), key = e => e.date + (e.time || '');
    const up = all.filter(e => e.date >= t).sort((a, b) => key(a) < key(b) ? -1 : 1), past = all.filter(e => e.date < t).sort((a, b) => key(a) < key(b) ? 1 : -1).slice(0, 12);
    if (!all.length) { box.append(el('p', { class: 'muted', text: P('No events yet. Add the next family gathering, wedding or trip, and everyone can say if they are coming.', 'لا توجد مناسبات بعد. أضف التجمّع العائلي القادم أو عرسًا أو رحلة، ويستطيع الجميع الرد إن كانوا سيحضرون.') })); return; }
    if (up.length) { box.append(el('h3', { class: 'x-h', text: P('Coming up', 'القادمة') })); up.forEach(e => box.append(evCard(e, true))); }
    if (past.length) { box.append(el('h3', { class: 'x-h', text: P('Before', 'السابقة') })); past.forEach(e => box.append(evCard(e, false))); }
  });
}

/* ---------- on this day ---------- */
/* how many days from today to this month and day, the nearest way round the year */
function dayDiff(m, d, ref) {
  let best = 999;
  [-1, 0, 1].forEach(k => { const x = new Date(ref.getFullYear() + k, m - 1, d), n = Math.round((x - new Date(ref.getFullYear(), ref.getMonth(), ref.getDate())) / 864e5); if (Math.abs(n) < Math.abs(best)) best = n; });
  return best;
}
function onThisDay(ref) {
  const now = ref || new Date(), y = now.getFullYear(), out = { today: [], week: [] };
  if (!FT.tree) return out;
  const T = FT.tree.people, AR = LNG.ar;
  const add = (m, d, item) => { if (!m || !d || !item.y || item.y >= y) return; const n = dayDiff(m, d, now); item.m = m; item.d = d; if (n === 0) out.today.push(item); else if (Math.abs(n) <= 3) out.week.push(Object.assign(item, { diff: n })); };
  Object.keys(T).forEach(id => {
    const p = T[id], f = p.g === 'f', b = FT.dp(p.born), dd = FT.dp(p.died), n = nameOf(id);
    if (!n) return;
    add(b.m, b.d, { y: b.y, id, kind: 'born', dup: !p.dead && !p.pet, text: AR ? (f ? 'وُلدت ' : 'وُلد ') + n + ' في مثل هذا اليوم.' : n + ' was born on this day.' });
    if (p.dead) add(dd.m, dd.d, { y: dd.y, id, kind: 'died', text: AR ? 'نتذكّر ' + n + (f ? ' التي رحلت في مثل هذا اليوم، رحمها الله.' : ' الذي رحل في مثل هذا اليوم، رحمه الله.') : 'We remember ' + n + ', who passed away on this day.' });
    if (p.isPartner) { const a = FT.primaryOf(id), w = FT.dp(p.wed); if (a) add(w.m, w.d, { y: w.y, id, kind: 'wed', dup: !p.dead && !T[a].dead, text: AR ? 'تزوّج ' + nameOf(a) + ' و' + n + ' في مثل هذا اليوم.' : nameOf(a) + ' and ' + n + ' were married on this day.' }); }
  });
  (FT.tree.moments || []).forEach(m => { const q = FT.dp(m.date); add(q.m, q.d, { y: q.y, kind: 'moment', text: m.text }); });
  if (FT.isIn()) {
    listAll('posts').forEach(x => {
      if (x.kind === 'event') { const q = FT.dp(x.date); add(q.m, q.d, { y: q.y, kind: 'event', text: (AR ? 'مناسبة عائلية: ' : 'Family event: ') + clip(x.title, 80) }); return; }
      if (x.kind || typeof x.at !== 'number') return;
      const d = new Date(x.at); add(d.getMonth() + 1, d.getDate(), { y: d.getFullYear(), kind: 'news', uid: x.uid, photo: x.photo, text: clip(x.text, 280) || (AR ? 'صورة من أخبار العائلة.' : 'A photo from the family news.') });
    });
    listAll('stories').forEach(x => { if (typeof x.at !== 'number') return; const d = new Date(x.at); add(d.getMonth() + 1, d.getDate(), { y: d.getFullYear(), kind: 'story', id: x.pid, uid: x.uid, text: (AR ? 'حكاية عن ' : 'A story about ') + nameOf(x.pid) + (x.text ? ': ' + clip(x.text, 200) : '') }); });
  }
  const order = (a, b) => a.y - b.y;
  out.today.sort(order); out.week.sort((a, b) => a.diff - b.diff || order(a, b));
  return out;
}
function otdCard(it) {
  const y = new Date().getFullYear(), ph = it.id && FT.photos[it.id] && FT.photos[it.id].data;
  const chip = el('span', { class: 'otd-year', keep: true, text: LNG.num(it.y) + (LNG.ar ? ' ، ' : ' · ') + yearsAgo(y - it.y) });
  const c = el('div', { class: 'card otd otd-' + it.kind });
  const row = el('div', { class: 'otd-row' });
  if (ph && !it.photo) { const p = FT.tree.people[it.id]; row.append(el('img', { class: 'otd-face', alt: '', src: ph, style: 'object-position:' + Math.round((p.fx == null ? .5 : p.fx) * 100) + '% ' + Math.round((p.fy == null ? .3 : p.fy) * 100) + '%' })); }
  row.append(el('div', { class: 'otd-main' }, chip, el('p', { class: 'body', keep: true, dir: 'auto', text: it.text })));
  c.append(row);
  if (it.photo) c.append(picture(it.photo));
  if (it.id && FT.tree.people[it.id] && it.kind !== 'moment') c.append(el('button', { class: 'linkish', type: 'button', text: P('Open ' + nameOf(it.id), 'افتح ملف ' + nameOf(it.id)), onclick: () => { X.dlg.close(); FT.openPanel(it.id); } }));
  return c;
}
function openOnThisDay() {
  show(() => P('On this day', 'في مثل هذا اليوم'), box => {
    const now = new Date(), r = onThisDay(now);
    box.append(el('p', { class: 'otd-date', text: now.toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' }) }));
    if (r.today.length) r.today.forEach(it => box.append(otdCard(it)));
    else box.append(el('p', { class: 'muted', text: P('Nothing from this date in earlier years yet. Birthdays, weddings, family news and timeline moments show here when their day comes round.', 'لا شيء من هذا التاريخ في السنوات السابقة بعد. تظهر هنا أعياد الميلاد والأعراس وأخبار العائلة وأحداثها عندما يحين يومها.') }));
    if (r.week.length) {
      box.append(el('h3', { class: 'x-h', text: P('This week in earlier years', 'هذا الأسبوع في سنوات سابقة') }));
      r.week.forEach(it => { box.append(el('p', { class: 'otd-when', text: new Date(now.getFullYear(), it.m - 1, it.d).toLocaleDateString(locale(), { weekday: 'long', month: 'long', day: 'numeric' }) })); box.append(otdCard(it)); });
    }
  });
}
/* lines for the bar under the toolbar: events today, and memories other than the birthdays and anniversaries it already shows */
function todayExtras() {
  const out = [], t = todayStr();
  if (FT.isIn()) events().filter(e => e.date === t).forEach(e => out.push({ kind: 'event', id: e.id, text: P('Today: ', 'اليوم: ') + clip(e.title, 80) + (e.time ? ' (' + clock(e.time) + ')' : '') + '.', act: P('See who is coming', 'مَن سيحضر'), fn: openEvents }));
  const n = onThisDay().today.filter(x => !x.dup).length;
  if (n) out.push({ kind: 'otd', id: 'otd' + n, text: n === 1 ? P('On this day: a memory from an earlier year.', 'في مثل هذا اليوم: ذكرى من سنة سابقة.') : P('On this day: ' + n + ' memories from earlier years.', 'في مثل هذا اليوم: ' + LNG.num(n) + ' ذكريات من سنوات سابقة.'), act: P('See them', 'اعرضها'), fn: openOnThisDay });
  return out;
}

/* ---------- where we come from ---------- */
let herLocal = null, herEdit = null;
const herDoc = () => { const m = FT.metas.heritage; return m && (!herLocal || (m.at || 0) >= (herLocal.at || 0)) ? m : herLocal; };
function birthplaces() {
  const T = FT.tree ? FT.tree.people : {}, groups = {};
  Object.keys(T).forEach(id => {
    const p = T[id], pl = p.place.trim(); if (!pl || p.pet) return;
    const k = pl.split(',')[0].trim().toLowerCase(); (groups[k] = groups[k] || { place: pl, ids: [] }).ids.push(id);
  });
  return Object.values(groups).sort((a, b) => b.ids.length - a.ids.length);
}
function drawHeritage(box) {
  const h = herDoc() || {}, places = Array.isArray(h.places) ? h.places : [];
  box.append(el('p', { class: 'her-lead', text: P('The story of the family before us: the towns, the journeys and the faces.', 'قصة العائلة قبلنا: المدن والرحلات والوجوه.') }));
  if (h.intro) box.append(el('p', { class: 'her-intro', keep: true, dir: 'auto', text: clip(h.intro, 2000) }));
  if (h.name) box.append(el('div', { class: 'card her-name' }, el('h3', { text: P('Our family name', 'اسم عائلتنا') }), el('p', { class: 'body', keep: true, dir: 'auto', text: clip(h.name, 1500) })));
  if (places.length) {
    box.append(el('h3', { class: 'x-h', text: P('Where the family lived', 'أين عاشت العائلة') }));
    const line = el('ol', { class: 'her-places' });
    places.forEach(pl => {
      const li = el('li', { class: 'card her-place' });
      if (pl.photo) li.append(picture(pl.photo));
      li.append(el('h4', { keep: true, dir: 'auto', text: LNG.place(clip(pl.name, 60)) || clip(pl.name, 60) }));
      if (pl.years) li.append(el('p', { class: 'her-years', keep: true, text: clip(pl.years, 30) }));
      if (pl.text) li.append(el('p', { class: 'body', keep: true, dir: 'auto', text: clip(pl.text, 1500) }));
      line.append(li);
    });
    box.append(line);
  }
  const bp = birthplaces();
  if (bp.length) {
    box.append(el('h3', { class: 'x-h', text: P('Where we were born', 'أين وُلدنا') }));
    const list = el('div', { class: 'her-born' });
    bp.forEach(g => list.append(el('div', { class: 'her-born-row' }, el('b', { keep: true, text: LNG.place(g.place) }), el('span', { keep: true, text: g.ids.map(nameOf).join(LNG.ar ? '، ' : ', ') }))));
    box.append(list);
  }
  if (!h.intro && !h.name && !places.length) box.append(el('p', { class: 'muted', text: FT.isAdmin() ? P('Write the family’s story here: where it began, the towns in Iraq it passed through, and old photos.', 'اكتب قصة العائلة هنا: من أين بدأت، والمدن العراقية التي مرّت بها، وصورًا قديمة.') : P('The admin can add the family’s story here.', 'يستطيع المشرف إضافة قصة العائلة هنا.') }));
  if (FT.isAdmin()) box.append(el('div', { class: 'row' }, btn(P('Edit this page', 'تعديل هذه الصفحة'), () => { const src = herDoc() || {}; herEdit = { intro: src.intro || '', name: src.name || '', places: (Array.isArray(src.places) ? src.places : []).map(x => Object.assign({}, x)), gone: [] }; repaint(); }, 'gilt')));
}
function drawHeritageEdit(box) {
  const d = herEdit;
  const intro = el('textarea', { id: 'x-hi', k: 'hi', maxLength: 2000, dir: 'auto', value: d.intro, oninput: () => { d.intro = intro.value; } });
  const name = el('textarea', { id: 'x-hn', k: 'hn', maxLength: 1500, dir: 'auto', value: d.name, oninput: () => { d.name = name.value; } });
  box.append(field(P('The family’s story in a few lines', 'قصة العائلة في سطور'), intro), field(P('Where the family name comes from', 'أصل اسم العائلة'), name),
    el('h3', { class: 'x-h', text: P('Places, in order', 'الأماكن بالترتيب') }));
  d.places.forEach((pl, i) => {
    const nm = el('input', { type: 'text', id: 'x-hp' + i, k: 'hp' + pl.id, maxLength: 60, dir: 'auto', value: pl.name || '', placeholder: P('Town or city', 'المدينة أو البلدة'), oninput: () => { pl.name = nm.value; } });
    const yr = el('input', { type: 'text', id: 'x-hy' + i, k: 'hy' + pl.id, maxLength: 30, value: pl.years || '', placeholder: '1920 – 1980', oninput: () => { pl.years = yr.value; } });
    const tx = el('textarea', { id: 'x-ht' + i, k: 'ht' + pl.id, maxLength: 1500, dir: 'auto', value: pl.text || '', oninput: () => { pl.text = tx.value; } });
    const file = el('input', { class: 'sr', type: 'file', accept: 'image/*', id: 'x-hf' + i });
    file.onchange = () => { const f = file.files[0]; file.value = ''; if (!f) return; FT.readPhoto(f).then(data => { pl.fresh = data; repaint(); }, () => say(P('That file is not a photo this browser can open.', 'هذا الملف ليس صورة يمكن لهذا المتصفح فتحها.'), true)); };
    const pics = el('div', { class: 'row' }, el('label', { class: 'btn', for: 'x-hf' + i, text: pl.fresh || pl.photo ? P('Change the photo', 'تغيير الصورة') : P('Add an old photo', 'إضافة صورة قديمة') }), file);
    if (pl.fresh || pl.photo) pics.append(btn(P('Remove photo', 'حذف الصورة'), () => { if (pl.photo) d.gone.push(pl.photo); pl.photo = null; pl.fresh = ''; repaint(); }));
    const card = el('div', { class: 'card her-edit' }, el('div', { class: 'grid2' }, field(P('Place', 'المكان'), nm), field(P('Years', 'السنوات'), yr)), field(P('What happened there', 'ماذا حدث هناك'), tx), pics);
    if (pl.fresh) card.append(el('img', { class: 'pic', src: pl.fresh, alt: '' })); else if (pl.photo) card.append(picture(pl.photo));
    card.append(el('div', { class: 'row' },
      i > 0 ? btn(P('Move up', 'تحريك لأعلى'), () => { d.places.splice(i - 1, 0, d.places.splice(i, 1)[0]); repaint(); }) : null,
      i < d.places.length - 1 ? btn(P('Move down', 'تحريك لأسفل'), () => { d.places.splice(i + 1, 0, d.places.splice(i, 1)[0]); repaint(); }) : null,
      btn(P('Remove this place', 'حذف هذا المكان'), () => { if (pl.photo) d.gone.push(pl.photo); d.places.splice(i, 1); repaint(); })));
    box.append(card);
  });
  if (d.places.length < 20) box.append(el('div', { class: 'row' }, btn(P('Add a place', 'إضافة مكان'), () => { d.places.push({ id: FT.newId(), name: '', years: '', text: '', photo: null }); repaint(); })));
  box.append(el('div', { class: 'row' }, btn(P('Save the page', 'حفظ الصفحة'), async () => {
    try {
      say(P('Saving…', 'جارٍ الحفظ…'));
      for (const pl of d.places) { if (pl.fresh) { if (pl.photo) d.gone.push(pl.photo); pl.photo = await putMedia('photo', pl.fresh); pl.fresh = ''; } }
      const doc = { v: 1, kind: 'heritage', at: Date.now(), intro: clip(d.intro, 2000).trim(), name: clip(d.name, 1500).trim(),
        places: d.places.filter(pl => (pl.name || '').trim() || (pl.text || '').trim() || pl.photo).slice(0, 20).map(pl => ({ id: pl.id, name: clip(pl.name, 60).trim(), years: clip(pl.years, 30).trim(), text: clip(pl.text, 1500).trim(), photo: pl.photo || null })) };
      await FT.be.commit([{ op: 'set', path: 'meta/heritage', data: doc }]);
      d.gone.forEach(dropMedia); herLocal = doc; herEdit = null; say(P('Saved.', 'تم الحفظ.'));
    } catch (e) { failed(e); }
  }, 'gilt'), btn(P('Cancel', 'إلغاء'), () => { herEdit = null; repaint(); })));
}
function openHeritage() { herEdit = null; show(() => P('Where we come from', 'من أين أتينا'), box => { if (!FT.tree) return; if (herEdit && FT.isAdmin()) drawHeritageEdit(box); else drawHeritage(box); }); }

/* ---------- "Who is this?" a game for the children ---------- */
const QZ = { n: 0, score: 0, q: null, picked: null, total: 10, used: [] };
const BEST = 'family-tree-quiz-best';
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const named = () => { const T = FT.tree.people; return Object.keys(T).filter(id => !T[id].pet && !T[id].friend && (T[id].name.trim() || T[id].ar.trim())); };
const SIMPLE = /^(father|mother|brother|sister|son|daughter|grandfather|grandmother|grandson|granddaughter|uncle|aunt|husband|wife|cousin|nephew|niece|half-brother|half-sister)\b/;
function photoQuestion(ids) {
  const withPhoto = ids.filter(id => FT.photos[id] && FT.photos[id].data && !QZ.used.includes(id));
  if (!withPhoto.length) return null;
  const answer = withPhoto[Math.floor(Math.random() * withPhoto.length)];
  const opts = shuffle([answer].concat(shuffle(ids.filter(x => x !== answer)).slice(0, 3)));
  const p = FT.tree.people[answer];
  return { answer, opts, photo: FT.photos[answer].data, pos: Math.round((p.fx == null ? .5 : p.fx) * 100) + '% ' + Math.round((p.fy == null ? .3 : p.fy) * 100) + '%', text: P('Who is this?', 'مَن هذا؟') };
}
function relationQuestion(ids) {
  const g = KIN.graph(FT.tree);
  for (let tries = 0; tries < 60; tries++) {
    const a = ids[Math.floor(Math.random() * ids.length)], b = ids[Math.floor(Math.random() * ids.length)];
    if (a === b || QZ.used.includes(b)) continue;
    const r = KIN.relate(g, a, b); if (!r || !SIMPLE.test(r.en)) continue;
    const others = shuffle(ids.filter(x => x !== a && x !== b)).filter(x => { const o = KIN.relate(g, a, x); return !o || o.en !== r.en; }).slice(0, 3);
    if (others.length < 3) continue;
    const base = r.en.replace(/ \(.*\)$/, ''), of = r.arOf, glue = /لـ$/.test(of) ? '' : ' ';
    return { answer: b, opts: shuffle([b].concat(others)), text: P('Who is ' + firstOf(a) + '’s ' + base + '?', 'مَن ' + (r.sex === 'f' ? 'هي ' : 'هو ') + of + glue + firstOf(a) + '؟') };
  }
  return null;
}
function makeQuestion() {
  if (!FT.tree) return null;
  const ids = named(); if (ids.length < 4) return null;
  const photoFirst = Math.random() < .65, q = photoFirst ? (photoQuestion(ids) || relationQuestion(ids)) : (relationQuestion(ids) || photoQuestion(ids));
  if (q) { QZ.used.push(q.answer); if (QZ.used.length > Math.max(3, ids.length - 2)) QZ.used.shift(); }
  return q;
}
function drawQuiz(box) {
  if (!FT.tree) return;
  if (QZ.n >= QZ.total) {
    let best = 0; try { best = +localStorage.getItem(BEST) || 0; if (QZ.score > best) { best = QZ.score; localStorage.setItem(BEST, String(best)); } } catch (e) {}
    const stars = QZ.score >= 9 ? 3 : QZ.score >= 6 ? 2 : QZ.score >= 3 ? 1 : 0;
    box.append(el('div', { class: 'qz-end' }, el('p', { class: 'qz-stars', 'aria-label': P(stars + ' of 3 stars', LNG.num(stars) + ' من ٣ نجوم'), text: '★'.repeat(stars) + '☆'.repeat(3 - stars) }),
      el('p', { class: 'qz-score', text: P('You got ' + QZ.score + ' out of ' + QZ.total + '!', 'أجبت ' + LNG.num(QZ.score) + ' من ' + LNG.num(QZ.total) + ' إجابات صحيحة!') }),
      el('p', { class: 'muted', text: P('Best on this device: ' + best, 'أفضل نتيجة على هذا الجهاز: ' + LNG.num(best)) }),
      btn(P('Play again', 'العب مرة أخرى'), () => { startQuiz(); repaint(); }, 'gilt')));
    return;
  }
  const q = QZ.q;
  if (!q) { box.append(el('p', { text: P('Add at least four people with their names to play. Photos make it more fun.', 'أضف أربعة أشخاص على الأقل بأسمائهم للعب. الصور تجعلها أمتع.') })); return; }
  box.append(el('p', { class: 'qz-count', text: P('Question ' + (QZ.n + 1) + ' of ' + QZ.total, 'السؤال ' + LNG.num(QZ.n + 1) + ' من ' + LNG.num(QZ.total)) + (LNG.ar ? ' ، النقاط ' + LNG.num(QZ.score) : ' · Score ' + QZ.score) }));
  if (q.photo) box.append(el('div', { class: 'qz-photo' }, el('img', { src: q.photo, alt: P('A family member', 'أحد أفراد العائلة'), style: 'object-position:' + q.pos })));
  box.append(el('p', { class: 'qz-q', keep: true, dir: 'auto', text: q.text }));
  const grid = el('div', { class: 'qz-opts' });
  q.opts.forEach(id => {
    const right = id === q.answer, chosen = QZ.picked === id;
    grid.append(el('button', { class: 'btn qz-opt' + (QZ.picked ? (right ? ' right' : chosen ? ' wrong' : ' dim') : ''), type: 'button', disabled: !!QZ.picked, keep: true, dir: 'auto', text: nameOf(id),
      onclick: () => { if (QZ.picked) return; QZ.picked = id; if (right) QZ.score++; repaint(); } }));
  });
  box.append(grid);
  if (QZ.picked) {
    const ok = QZ.picked === q.answer;
    box.append(el('p', { class: 'qz-say ' + (ok ? 'yes' : 'no'), role: 'status', text: ok ? P('Well done!', 'أحسنت!') : P('Not quite. It’s ' + nameOf(q.answer) + '.', 'ليس تمامًا. الجواب ' + nameOf(q.answer) + '.') }),
      el('div', { class: 'row' }, btn(QZ.n + 1 >= QZ.total ? P('See my score', 'اعرض نتيجتي') : P('Next', 'التالي'), () => { QZ.n++; QZ.picked = null; QZ.q = QZ.n < QZ.total ? makeQuestion() : null; repaint(); }, 'gilt')));
  }
}
function startQuiz() { QZ.n = 0; QZ.score = 0; QZ.picked = null; QZ.used = []; QZ.q = makeQuestion(); }
function openQuiz() { startQuiz(); show(() => P('Who is this?', 'مَن هذا؟'), drawQuiz); }

window.FTX3 = { openEvents, eventsWaiting, openOnThisDay, onThisDay, todayExtras, openHeritage, openQuiz };
})();
