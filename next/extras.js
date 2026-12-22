/* Extra family features, built on top of app.js through window.FT:
   invite links, "how are we related", stories and voice recordings, family news, recipes, suggested changes and the
   list of recent changes. (Cards, the journey map and the slideshow are in extras2.js.)

   Where things are kept, using only what firestore.rules already allows:
   - Words (posts, comments, stories, recipes, suggestions, the change log) live in the writer's own member document,
     so only the writer and the admin can change or remove them, and every member can read them.
   - Photos and voice clips live under albums/m_<uid>/items, a private-to-write album that belongs to that member. */
(() => {
'use strict';
const FT = window.FT, LNG = window.FTLang, KIN = window.FTKin;
const $ = id => document.getElementById(id);
const P = (en, ar) => LNG.pick(en, ar);
const X_SVG = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><path d="M3 3l12 12M15 3L3 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

function el(tag, a) {
  const n = document.createElement(tag);
  if (a) Object.keys(a).forEach(k => {
    const v = a[k]; if (v == null || v === false) return;
    if (k === 'text') n.textContent = v; else if (k === 'class') n.className = v; else if (k === 'keep') n.setAttribute('data-keep', '');
    else if (k === 'k') n.setAttribute('data-k', v); else if (k.slice(0, 2) === 'on') n[k] = v;
    else if (k in n && k !== 'list' && k !== 'for') n[k] = v; else n.setAttribute(k, v === true ? '' : v);
  });
  for (let i = 2; i < arguments.length; i++) [].concat(arguments[i]).forEach(c => { if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c))); });
  return n;
}
const opt = (value, text) => el('option', { value, text });
const btn = (text, fn, cls) => el('button', { class: 'btn' + (cls ? ' ' + cls : ''), type: 'button', onclick: fn, text });
const field = (label, input) => el('div', { class: 'field' }, el('label', { for: input.id, text: label }), input);
const when = at => { try { return new Date(at).toLocaleDateString(LNG.ar ? 'ar-IQ-u-nu-arab' : 'en-US', { month: 'short', day: 'numeric', year: 'numeric' }); } catch (e) { return ''; } };
const who = uid => (FT.members[uid] && FT.members[uid].name) || P('A relative', 'أحد الأقارب');
const clip = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
const has = id => typeof id === 'string' && !!FT.tree && Object.prototype.hasOwnProperty.call(FT.tree.people, id);
const people = () => Object.keys(FT.tree.people).filter(id => !FT.tree.people[id].pet).sort((a, b) => FT.label(FT.tree.people[a]).localeCompare(FT.label(FT.tree.people[b])));

/* ---------- one window for all the extras ---------- */
const dlg = el('dialog', { class: 'wide xd', id: 'xd', 'aria-labelledby': 'xd-h' }), head = el('h2', { id: 'xd-h' }), body = el('div', { class: 'xd-body', id: 'xd-b' });
const closeB = el('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Close', onclick: () => dlg.close() }); closeB.innerHTML = X_SVG;
dlg.append(el('div', { class: 'xd-head' }, head, closeB), body); document.body.append(dlg);
let view = null, paintSoon = 0;
function paint() {
  paintSoon = 0;
  if (!view || !dlg.open) return;
  if (Array.from(body.querySelectorAll('audio')).some(a => !a.paused && !a.ended)) { paintSoon = requestAnimationFrame(() => setTimeout(() => { paintSoon = 0; repaint(); }, 1500)); return; }
  const keep = {}, act = document.activeElement && document.activeElement.getAttribute ? document.activeElement.getAttribute('data-k') : null, top = body.scrollTop;
  body.querySelectorAll('[data-k]').forEach(i => { keep[i.getAttribute('data-k')] = i.value; });
  head.textContent = view.title(); body.textContent = '';
  if (view.msg) body.append(el('p', { class: view.err ? 'err' : 'muted', role: 'status', text: view.msg }));
  view.draw(body);
  body.querySelectorAll('[data-k]').forEach(i => { const v = keep[i.getAttribute('data-k')]; if (v != null && v !== '') i.value = v; });
  if (act) { const f = body.querySelector('[data-k="' + act + '"]'); if (f) f.focus(); }
  body.scrollTop = top;
}
function show(title, draw) { view = { title, draw, msg: '', err: false }; if (!dlg.open) dlg.showModal(); body.scrollTop = 0; body.textContent = ''; paint(); }
function say(msg, err) { if (view) { view.msg = msg || ''; view.err = !!err; paint(); } }
const repaint = () => { if (!paintSoon) paintSoon = requestAnimationFrame(paint); };
dlg.addEventListener('close', () => { view = null; body.textContent = ''; stopRecording(true); if (window.FTX.onClose) window.FTX.onClose(); });
const needMember = box => { if (FT.isIn()) return false; box.append(el('p', { text: P('Sign in and join the family to use this.', 'سجّل الدخول وانضمّ إلى العائلة لاستخدام هذا.') })); return true; };
const failed = e => say(e && e.code === 'permission-denied' ? P('That is locked, so it was not saved.', 'هذا مقفل، فلم يتم الحفظ.') : P('That did not save. Check your connection and try again.', 'لم يتم الحفظ. تحقّق من الاتصال وحاول مرة أخرى.'), true);

/* ---------- words kept in each member's own document ---------- */
function listAll(key) {
  const out = [];
  Object.keys(FT.members).forEach(uid => { const a = FT.members[uid] && FT.members[uid][key]; if (Array.isArray(a)) a.forEach(x => { if (x && typeof x === 'object' && (typeof x.id === 'string' || key === 'log')) out.push(Object.assign({}, x, { uid })); }); });
  return out;
}
const arr = (uid, key) => { const d = FT.members[uid]; return d && Array.isArray(d[key]) ? d[key].slice() : []; };
const write = (uid, key, list) => FT.be.commit([{ op: 'merge', path: 'members/' + uid, data: { [key]: list } }]);
const addMine = (key, item, cap) => write(FT.me.uid, key, arr(FT.me.uid, key).concat([item]).slice(-cap));
const dropItem = (uid, key, id) => write(uid, key, arr(uid, key).filter(x => x && x.id !== id));
/* the admin can always remove; a relative removes their own, while the admin still lets relatives use that feature */
const allowed = k => FT.isAdmin() || (FT.isIn() && FT.perm(k));
const mayRemove = (x, k) => !!FT.me && (FT.isAdmin() || (x.uid === FT.me.uid && allowed(k)));
const adminOnly = what => el('p', { class: 'muted', text: P('Only the admin adds ' + what[0] + ' here.', 'المشرف وحده يضيف ' + what[1] + ' هنا.') });

/* ---------- photos and voice clips ---------- */
const media = new Map();
const IMG = /^data:image\/(jpeg|png|webp);base64,/, AUD = /^data:audio\/[a-z0-9.+-]+(;[a-z0-9.+=" -]+)*;base64,/i;
async function putMedia(kind, data, extra) {
  const a = 'm_' + FT.me.uid;
  if (!FT.rawPeople[a]) await FT.be.commit([{ op: 'set', path: 'people/' + a, data: { owner: FT.me.uid, selfLock: true, adminLock: false, hidden: true, name: '' } }]);
  const id = await FT.be.add('albums/' + a + '/items', Object.assign({ kind, data, at: Date.now() }, extra || {}));
  const ref = FT.me.uid + '/' + id; media.set(ref, Promise.resolve(data)); return ref;
}
function getMedia(ref, test) {
  if (typeof ref !== 'string' || ref.split('/').length !== 2) return Promise.resolve(null);
  if (!media.has(ref)) { const s = ref.split('/'); media.set(ref, FT.be.get('albums/m_' + s[0] + '/items/' + s[1]).then(d => d && typeof d.data === 'string' ? d.data : null).catch(() => { media.delete(ref); return null; })); }
  return media.get(ref).then(d => d && test.test(d) ? d : null);
}
function dropMedia(ref) { if (typeof ref !== 'string' || ref.split('/').length !== 2) return; const s = ref.split('/'); media.delete(ref); FT.be.commit([{ op: 'del', path: 'albums/m_' + s[0] + '/items/' + s[1] }]).catch(() => {}); }
function picture(ref) {
  const img = el('img', { class: 'pic', alt: '' }); img.hidden = true;
  getMedia(ref, IMG).then(d => { if (d) { img.src = d; img.hidden = false; } });
  return img;
}
/* a photo picker that shrinks the photo the same way the frames do */
function photoPicker(state) {
  const input = el('input', { class: 'sr', type: 'file', accept: 'image/*', id: 'x-file' }), lab = el('label', { class: 'btn', for: 'x-file', text: state.photo ? P('Change photo', 'تغيير الصورة') : P('Add a photo', 'إضافة صورة') });
  input.onchange = () => { const f = input.files[0]; input.value = ''; if (!f) return; FT.readPhoto(f).then(d => { state.photo = d; state.photoRef = null; repaint(); }, () => say(P('That file is not a photo this browser can open.', 'هذا الملف ليس صورة يمكن فتحها هنا.'), true)); };
  const out = [lab, input];
  if (state.photo) { out.push(btn(P('Remove photo', 'حذف الصورة'), () => { state.photo = ''; state.photoRef = null; repaint(); })); out.push(el('img', { class: 'pic', src: state.photo, alt: '' })); }
  return out;
}

/* ---------- personal invite links ---------- */
let invite = null;
function readInvite() {
  try {
    const m = /[#&]invite=([^&]+)(?:&as=([^&]+))?/.exec(location.hash);
    if (!m) return false;
    invite = { code: decodeURIComponent(m[1]), as: m[2] ? decodeURIComponent(m[2]) : '' };
    /* the code is kept for this visit only and taken out of the address bar */
    sessionStorage.setItem('ft-invite', JSON.stringify(invite)); history.replaceState(null, '', location.pathname + location.search);
    return true;
  } catch (e) { return false; }
}
if (!readInvite()) { try { invite = JSON.parse(sessionStorage.getItem('ft-invite') || 'null'); } catch (e) {} }
window.addEventListener('hashchange', () => { if (readInvite()) followInvite(); });
const forget = () => { invite = null; try { sessionStorage.removeItem('ft-invite'); } catch (e) {} };
function followInvite() {
  $('invite-note').hidden = !(invite && !FT.me);
  if (!invite || !FT.me) return;
  const joining = FT.role === 'join' || FT.role === 'viewer';
  if (joining && !invite.tried) {
    /* the invite belongs to whoever signs in to use it, and to nobody who signs in after them on this device */
    invite.tried = true; invite.uid = FT.me.uid; try { sessionStorage.setItem('ft-invite', JSON.stringify(invite)); } catch (e) {}
    $('g-code').value = invite.code; window.FTJoinWants = invite.as || '';
    if (!$('g-yourname').value.trim()) $('g-yourname').value = FT.myName();
    if ($('g-yourname').value.trim()) setTimeout(() => { if (FT.role === 'join' || FT.role === 'viewer') $('g-join').click(); }, 60);
    return;
  }
  if (joining || FT.role === 'waiting' || FT.role === 'loading') return;
  if (invite.uid !== FT.me.uid) { forget(); return; }
  if (!FT.isIn() || !FT.tree) return;
  const id = invite.as, p = has(id) ? FT.tree.people[id] : null; forget();
  if (p && !p.owner && !p.adminLock && !p.pet && !FT.myProfile()) {
    FT.change(() => { FT.tree.people[id].owner = FT.me.uid; });
    FT.status(P('Welcome. This is your profile now; you can lock it.', 'أهلًا بك. هذا ملفك الآن، ويمكنك قفله.'), false, true);
    setTimeout(() => { if (FT.tree && FT.tree.people[id]) { FT.openPanel(id); FT.reveal(id); } }, 300);
  }
}
function openInvite(id) {
  const code = FT.secret && FT.secret.code; if (!code || !FT.isAdmin()) return;
  const link = location.origin + location.pathname + '#invite=' + encodeURIComponent(code) + '&as=' + encodeURIComponent(id);
  show(() => P('Invite link', 'رابط دعوة'), box => {
    const name = FT.label(FT.tree.people[id]), text = P('Join our family tree. Open this link and sign in:', 'انضمّ إلى شجرة عائلتنا. افتح هذا الرابط وسجّل الدخول:') + ' ' + link;
    const inp = el('input', { type: 'text', readOnly: true, value: link, id: 'x-link', dir: 'ltr', onfocus: () => inp.select() });
    box.append(el('p', { text: FT.needApproval() ? P('Send this link to ' + name + '. When they open it and sign in, they ask to join with no code to type. Let them in from Family settings and this profile becomes theirs.', 'أرسل هذا الرابط إلى ' + name + '. عند فتحه وتسجيل الدخول يطلب الانضمام دون كتابة أي رمز. اسمح له بالدخول من إعدادات العائلة فيصبح هذا الملف ملفه.') : P('Send this link to ' + name + '. When they open it and sign in, they join the family and this profile becomes theirs. No code to type.', 'أرسل هذا الرابط إلى ' + name + '. عند فتحه وتسجيل الدخول ينضمّ إلى العائلة ويصبح هذا الملف ملفه، دون كتابة أي رمز.') }),
      field(P('Link for ' + name, 'رابط ' + name), inp),
      el('div', { class: 'row' },
        btn(P('Copy link', 'نسخ الرابط'), () => { (navigator.clipboard ? navigator.clipboard.writeText(link) : Promise.reject()).then(() => say(P('Link copied.', 'تم نسخ الرابط.')), () => { inp.focus(); inp.select(); say(P('Press and hold the link to copy it.', 'اضغط مطوّلًا على الرابط لنسخه.')); }); }, 'gilt'),
        navigator.share ? btn(P('Share', 'مشاركة'), () => { navigator.share({ text }).catch(() => {}); }) : null,
        el('a', { class: 'btn', href: 'https://wa.me/?text=' + encodeURIComponent(text), target: '_blank', rel: 'noopener', text: 'WhatsApp' })),
      el('p', { class: 'muted', text: P('The link carries the family code, so share it only with ' + name + '. Changing the family code in Family settings switches off every old link.', 'الرابط يحمل رمز العائلة، فشاركه مع ' + name + ' فقط. تغيير رمز العائلة من إعدادات العائلة يوقف كل الروابط القديمة.') }));
  });
}

/* ---------- how are we related ---------- */
let relA = null, relB = null;
function openRelated(b) {
  const star = Object.keys(FT.tree.people).find(k => FT.tree.people[k].featured);
  relA = FT.myProfile() || star || FT.tree.rootId; relB = b && b !== relA ? b : null;
  if (b && b === relA && star && star !== b) { relA = star; relB = b; }
  show(() => P('How are we related?', 'ما صلة القرابة بيننا؟'), box => {
    const P0 = FT.tree.people, ids = people(), pickOne = (id, cur, set) => { const s = el('select', { id, onchange: () => { set(s.value); repaint(); } }, opt('', P('Choose a person', 'اختر شخصًا'))); ids.forEach(k => s.append(opt(k, FT.label(P0[k])))); s.value = cur && P0[cur] ? cur : ''; return s; };
    box.append(el('div', { class: 'row' }, el('div', { class: 'grow' }, field(P('This person', 'هذا الشخص'), pickOne('x-ra', relA, v => { relA = v; }))), el('div', { class: 'grow' }, field(P('and this person', 'وهذا الشخص'), pickOne('x-rb', relB, v => { relB = v; })))));
    if (!relA || !relB || !P0[relA] || !P0[relB]) { box.append(el('p', { class: 'muted', text: P('Pick two people to see how they are related.', 'اختر شخصين لمعرفة صلة القرابة بينهما.') })); return; }
    if (relA === relB) { box.append(el('p', { class: 'muted', text: P('That is the same person twice.', 'هذا الشخص نفسه مرتين.') })); return; }
    const g = KIN.graph(FT.tree), en = id => P0[id].name.trim() || FT.label(P0[id]), ar = id => P0[id].ar.trim() || FT.label(P0[id]);
    const one = (a, c) => { const r = KIN.relate(g, a, c); if (!r) return null; return { r, main: KIN.sentence(r, LNG.ar ? ar(a) : en(a), LNG.ar ? ar(c) : en(c), LNG.ar), other: KIN.sentence(r, LNG.ar ? en(a) : ar(a), LNG.ar ? en(c) : ar(c), !LNG.ar) }; };
    const x = one(relA, relB), y = one(relB, relA);
    if (!x) { box.append(el('p', { text: P('The tree does not connect these two yet. Add the people between them and try again.', 'الشجرة لا تربط بين هذين الشخصين بعد. أضف من بينهما وحاول مرة أخرى.') })); return; }
    box.append(el('p', { class: 'bigline', keep: true, text: x.main }), el('p', { class: 'muted', keep: true, dir: 'auto', text: x.other }));
    if (y) box.append(el('p', { keep: true, text: y.main }));
    box.append(el('p', { class: 'pathline', keep: true, text: P('Through: ', 'عن طريق: ') + x.r.path.map(k => FT.label(P0[k])).join(LNG.ar ? ' ← ' : ' → ') }));
    if (!g.sex[relA] || !g.sex[relB]) box.append(el('p', { class: 'muted', text: P('For the exact word, open the person and set “Man or woman”.', 'للحصول على الكلمة الدقيقة، افتح الشخص وحدّد «ذكر أم أنثى».') }));
  });
}

/* ---------- stories and voices ---------- */
let rec = null, draftVoice = null;
function stopRecording(discard) {
  if (rec) { const r = rec; rec = null; clearInterval(r.tick); try { if (r.mr.state !== 'inactive') { if (discard) r.mr.ondataavailable = r.mr.onstop = null; r.mr.stop(); } } catch (e) {} r.stream.getTracks().forEach(t => t.stop()); }
  if (discard) draftVoice = null;
}
function startRecording() {
  if (!navigator.mediaDevices || !window.MediaRecorder) { say(P('This browser cannot record sound.', 'هذا المتصفح لا يستطيع تسجيل الصوت.'), true); return; }
  navigator.mediaDevices.getUserMedia({ audio: true }).then(stream => {
    /* iPhones play only MP4 sound, so record that wherever the browser can */
    const type = ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'].find(t => { try { return MediaRecorder.isTypeSupported(t); } catch (e) { return false; } });
    let mr; try { mr = new MediaRecorder(stream, Object.assign({ audioBitsPerSecond: 32000 }, type ? { mimeType: type } : {})); } catch (e) { mr = new MediaRecorder(stream); }
    const chunks = []; let bytes = 0; const t0 = Date.now();
    rec = { mr, stream, sec: 0, tick: setInterval(() => { if (!rec) return; rec.sec = Math.round((Date.now() - t0) / 1000); const t = $('x-rec-time'); if (t) t.textContent = rec.sec + 's'; if (rec.sec >= 90) finish(); }, 500) };
    const finish = () => { if (rec && rec.mr === mr && mr.state !== 'inactive') mr.stop(); };
    mr.ondataavailable = e => { if (e.data && e.data.size) { chunks.push(e.data); bytes += e.data.size; if (bytes > 640000) finish(); } };
    mr.onstop = () => {
      const dur = Math.max(1, Math.round((Date.now() - t0) / 1000)); stopRecording(false);
      const fr = new FileReader();
      fr.onload = () => { const d = String(fr.result); if (AUD.test(d) && d.length < 950000) draftVoice = { data: d, dur }; else say(P('That recording could not be kept. Try a shorter one.', 'تعذّر حفظ التسجيل. جرّب تسجيلًا أقصر.'), true); repaint(); };
      fr.readAsDataURL(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }));
    };
    mr.start(1000); repaint();
  }, () => say(P('The microphone is blocked. Allow it for this site, then try again.', 'الميكروفون محجوب. اسمح به لهذا الموقع ثم حاول مرة أخرى.'), true));
}
function openStories(id) {
  draftVoice = null;
  show(() => P('Stories and voices', 'حكايات وأصوات'), box => {
    const p = has(id) ? FT.tree.people[id] : null; if (!p) { dlg.close(); return; }
    box.append(el('p', { class: 'bigline', keep: true, text: FT.label(p) }));
    if (needMember(box)) return;
    const canAdd = allowed('stories');
    const text = el('textarea', { id: 'x-story', k: 'story' + id, maxLength: 2000, placeholder: P('A memory, a saying, something they always did…', 'ذكرى، قول مأثور، شيء كان يفعله دائمًا…') });
    const voice = el('div', { class: 'row' });
    if (rec) voice.append(el('span', { class: 'recdot' }), el('span', { id: 'x-rec-time', text: rec.sec + 's' }), btn(P('Stop recording', 'إيقاف التسجيل'), () => { if (rec && rec.mr.state !== 'inactive') rec.mr.stop(); }, 'gilt'));
    else if (draftVoice) voice.append(el('audio', { controls: true, src: draftVoice.data, class: 'grow' }), btn(P('Discard recording', 'حذف التسجيل'), () => { draftVoice = null; repaint(); }));
    else voice.append(btn(P('Record a voice (up to 90 seconds)', 'سجّل صوتًا (حتى 90 ثانية)'), startRecording));
    if (!canAdd) box.append(adminOnly(['stories', 'الحكايات']));
    else box.append(field(P('Write a story about ' + FT.label(p), 'اكتب حكاية عن ' + FT.label(p)), text), voice,
      el('div', { class: 'row' }, btn(P('Add the story', 'إضافة الحكاية'), async () => {
        const t = text.value.trim(); if (!t && !draftVoice) { say(P('Write a few words or record a voice first.', 'اكتب بضع كلمات أو سجّل صوتًا أولًا.'), true); return; }
        if (rec) { say(P('Stop the recording first.', 'أوقف التسجيل أولًا.'), true); return; }
        try {
          say(P('Saving…', 'جارٍ الحفظ…'));
          const item = { id: FT.newId(), pid: id, text: t.slice(0, 2000), at: Date.now() };
          if (draftVoice) { item.voice = await putMedia('voice', draftVoice.data, { dur: draftVoice.dur }); item.dur = draftVoice.dur; }
          await addMine('stories', item, 200); draftVoice = null; text.value = ''; say(P('Story added.', 'أُضيفت الحكاية.'));
        } catch (e) { failed(e); }
      }, 'gilt')));
    const list = listAll('stories').filter(s => s.pid === id).sort((a, b) => b.at - a.at);
    if (!list.length) box.append(el('p', { class: 'muted', text: P('No stories yet. Be the first to add one.', 'لا توجد حكايات بعد. كن أول من يضيف.') }));
    list.forEach(s => {
      const c = el('div', { class: 'card' }, el('div', { class: 'who' }, el('b', { keep: true, text: who(s.uid) }), el('span', { class: 'muted', text: when(s.at) })));
      if (s.text) c.append(el('p', { class: 'body', keep: true, dir: 'auto', text: clip(s.text, 2000) }));
      if (s.voice) { const slot = el('div'); slot.append(btn(P('Play the voice', 'تشغيل الصوت') + (s.dur ? ' (' + (+s.dur || 0) + 's)' : ''), () => { getMedia(s.voice, AUD).then(d => { slot.textContent = ''; const bad = () => { slot.textContent = ''; slot.append(el('span', { class: 'muted', text: P('This recording could not be played on this device.', 'تعذّر تشغيل هذا التسجيل على هذا الجهاز.') })); };
        if (d) slot.append(el('audio', { controls: true, autoplay: true, src: d, onerror: bad })); else bad(); }); })); c.append(slot); }
      if (mayRemove(s, 'stories')) c.append(el('button', { class: 'linkish', type: 'button', text: P('Remove', 'حذف'), onclick: () => { dropItem(s.uid, 'stories', s.id).then(() => { if (s.voice) dropMedia(s.voice); }, failed); } }));
      box.append(c);
    });
  });
}

/* ---------- family news ---------- */
const SEEN = 'family-tree-news-seen';
const seenAt = () => { try { return +localStorage.getItem(SEEN) || 0; } catch (e) { return 0; } };
function unread() { if (!FT.isIn()) return 0; const t = seenAt(), mine = FT.me.uid; return listAll('posts').concat(listAll('comments')).filter(x => !x.kind && x.uid !== mine && x.at > t).length; }
const post = { photo: '', photoRef: null };
function openNews() {
  try { localStorage.setItem(SEEN, String(Date.now())); } catch (e) {}
  post.photo = ''; decorate();
  show(() => P('Family news', 'أخبار العائلة'), box => {
    if (needMember(box)) return;
    const canPost = allowed('news');
    const text = el('textarea', { id: 'x-post', k: 'post', maxLength: 1500, placeholder: P('A new baby, a graduation, Eid greetings…', 'مولود جديد، تخرّج، تهنئة بالعيد…') });
    if (!canPost) box.append(adminOnly(['news', 'الأخبار']));
    else box.append(field(P('Share news with the family', 'شارك خبرًا مع العائلة'), text), el('div', { class: 'row' }, photoPicker(post),
      btn(P('Post', 'نشر'), async () => {
        const t = text.value.trim(); if (!t && !post.photo) { say(P('Write something or add a photo first.', 'اكتب شيئًا أو أضف صورة أولًا.'), true); return; }
        try { say(P('Saving…', 'جارٍ الحفظ…')); const item = { id: FT.newId(), text: t.slice(0, 1500), at: Date.now() }; if (post.photo) item.photo = await putMedia('photo', post.photo); await addMine('posts', item, 100); post.photo = ''; text.value = ''; say(P('Posted.', 'تم النشر.')); }
        catch (e) { failed(e); }
      }, 'gilt')));
    const posts = listAll('posts').filter(x => !x.kind).sort((a, b) => b.at - a.at).slice(0, 60), cmts = listAll('comments').filter(x => !x.kind);
    if (!posts.length) box.append(el('p', { class: 'muted', text: P('No news yet. Share the first one.', 'لا توجد أخبار بعد. شارك أول خبر.') }));
    posts.forEach(n => {
      const c = el('div', { class: 'card' }, el('div', { class: 'who' }, el('b', { keep: true, text: who(n.uid) }), el('span', { class: 'muted', text: when(n.at) })));
      if (n.text) c.append(el('p', { class: 'body', keep: true, dir: 'auto', text: clip(n.text, 1500) }));
      if (n.photo) c.append(picture(n.photo));
      const mine = cmts.filter(x => x.on === n.id).sort((a, b) => a.at - b.at);
      if (mine.length) { const wrap = el('div', { class: 'cmt' }); mine.forEach(x => { const line = el('p', { keep: true, dir: 'auto' }, el('b', { text: who(x.uid) + ': ' }), clip(x.text, 500)); if (mayRemove(x, 'news')) line.append(' ', el('button', { class: 'linkish', type: 'button', text: P('Remove', 'حذف'), onclick: () => dropItem(x.uid, 'comments', x.id).catch(failed) })); wrap.append(line); }); c.append(wrap); }
      const inp = el('input', { type: 'text', k: 'c' + n.id, maxLength: 500, placeholder: P('Write a comment', 'اكتب تعليقًا'), 'aria-label': P('Write a comment', 'اكتب تعليقًا') });
      const send = () => { const t = inp.value.trim(); if (!t) return; inp.value = ''; addMine('comments', { id: FT.newId(), on: n.id, text: t.slice(0, 500), at: Date.now() }, 300).catch(failed); };
      inp.onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); send(); } };
      if (canPost) c.append(el('div', { class: 'row' }, el('div', { class: 'grow' }, inp), btn(P('Send', 'إرسال'), send)));
      if (mayRemove(n, 'news')) c.append(el('button', { class: 'linkish', type: 'button', text: P('Remove this post', 'حذف هذا المنشور'), onclick: () => { dropItem(n.uid, 'posts', n.id).then(() => { if (n.photo) dropMedia(n.photo); }, failed); } }));
      box.append(c);
    });
  });
}

/* ---------- family recipes ---------- */
let rv = { mode: 'list', id: null }; const recipe = { photo: '', photoRef: null };
function openRecipes() {
  rv = { mode: 'list', id: null };
  show(() => P('Family recipes', 'أطباق العائلة'), box => {
    if (needMember(box)) return;
    const all = listAll('recipes'), cur = rv.id ? all.find(r => r.id === rv.id) : null, P0 = FT.tree.people;
    const maker = r => has(r.pid) ? FT.label(P0[r.pid]) : '';
    if (rv.mode === 'view' && cur) {
      box.append(el('div', { class: 'row' }, btn(P('All recipes', 'كل الأطباق'), () => { rv = { mode: 'list' }; repaint(); })),
        el('p', { class: 'bigline', keep: true, dir: 'auto', text: clip(cur.title, 80) }),
        el('p', { class: 'muted', keep: true, text: (maker(cur) ? P('Made by ', 'من صنع ') + maker(cur) + ' · ' : '') + P('Written by ', 'كتبه ') + who(cur.uid) }));
      if (cur.photo) box.append(el('div', { class: 'card' }, picture(cur.photo)));
      if (cur.ing) box.append(el('div', { class: 'card' }, el('b', { text: P('Ingredients', 'المقادير') }), el('p', { class: 'body', keep: true, dir: 'auto', text: clip(cur.ing, 1500) })));
      if (cur.steps) box.append(el('div', { class: 'card' }, el('b', { text: P('How to make it', 'طريقة التحضير') }), el('p', { class: 'body', keep: true, dir: 'auto', text: clip(cur.steps, 3000) })));
      if (mayRemove(cur, 'recipes')) box.append(el('div', { class: 'row' },
        cur.uid === FT.me.uid && allowed('recipes') ? btn(P('Edit', 'تعديل'), () => { rv = { mode: 'edit', id: cur.id }; recipe.photo = ''; recipe.photoRef = cur.photo || null; if (cur.photo) getMedia(cur.photo, IMG).then(d => { if (d && rv.id === cur.id && recipe.photoRef) { recipe.photo = d; repaint(); } }); repaint(); }) : null,
        btn(P('Remove this recipe', 'حذف هذا الطبق'), () => { dropItem(cur.uid, 'recipes', cur.id).then(() => { if (cur.photo) dropMedia(cur.photo); rv = { mode: 'list' }; repaint(); }, failed); }, 'danger')));
      return;
    }
    if (rv.mode === 'edit' && !allowed('recipes')) rv = { mode: 'list' };
    if (rv.mode === 'edit') {
      const old = cur && cur.uid === FT.me.uid ? cur : null, key = 'r' + (old ? old.id : 'new');
      const title = el('input', { type: 'text', id: 'x-rt', k: key + 't', maxLength: 80, value: old ? clip(old.title, 80) : '' });
      const by = el('select', { id: 'x-rb2', k: key + 'b' }, opt('', P('Nobody in particular', 'لا أحد بعينه'))); people().forEach(k => by.append(opt(k, FT.label(P0[k])))); by.value = old && has(old.pid) ? old.pid : '';
      const ing = el('textarea', { id: 'x-ri', k: key + 'i', maxLength: 1500, value: old ? clip(old.ing, 1500) : '' }), steps = el('textarea', { id: 'x-rs', k: key + 's', maxLength: 3000, value: old ? clip(old.steps, 3000) : '' });
      box.append(field(P('Name of the dish', 'اسم الطبق'), title), field(P('Whose recipe is it?', 'طبق مَن هذا؟'), by), field(P('Ingredients', 'المقادير'), ing), field(P('How to make it', 'طريقة التحضير'), steps),
        el('div', { class: 'row' }, photoPicker(recipe)),
        el('div', { class: 'row' }, btn(P('Save the recipe', 'حفظ الطبق'), async () => {
          const t = title.value.trim(); if (!t) { say(P('Give the dish a name.', 'اكتب اسم الطبق.'), true); return; }
          try {
            say(P('Saving…', 'جارٍ الحفظ…'));
            const item = { id: old ? old.id : FT.newId(), title: t.slice(0, 80), pid: by.value, ing: ing.value.slice(0, 1500), steps: steps.value.slice(0, 3000), at: old ? old.at : Date.now() };
            if (recipe.photo && recipe.photoRef) item.photo = recipe.photoRef; else if (recipe.photo) item.photo = await putMedia('photo', recipe.photo);
            await write(FT.me.uid, 'recipes', arr(FT.me.uid, 'recipes').filter(r => r && r.id !== item.id).concat([item]).slice(-60));
            if (old && old.photo && old.photo !== item.photo) dropMedia(old.photo);
            rv = { mode: 'view', id: item.id }; body.querySelectorAll('[data-k]').forEach(i => { i.value = ''; }); say('');
          } catch (e) { failed(e); }
        }, 'gilt'), btn(P('Cancel', 'إلغاء'), () => { rv = old ? { mode: 'view', id: old.id } : { mode: 'list' }; body.querySelectorAll('[data-k]').forEach(i => { i.value = ''; }); repaint(); })));
      return;
    }
    if (allowed('recipes')) box.append(el('div', { class: 'row' }, btn(P('Add a recipe', 'إضافة طبق'), () => { rv = { mode: 'edit', id: null }; recipe.photo = ''; recipe.photoRef = null; repaint(); }, 'gilt')));
    else box.append(adminOnly(['recipes', 'الأطباق']));
    if (!all.length) { box.append(el('p', { class: 'muted', text: P('No recipes yet. Add the dishes your family is known for.', 'لا توجد أطباق بعد. أضف الأطباق التي تشتهر بها عائلتك.') })); return; }
    const grid = el('div', { class: 'rec-list' });
    all.sort((a, b) => String(a.title).localeCompare(String(b.title))).forEach(r => grid.append(el('button', { class: 'btn', type: 'button', keep: true, onclick: () => { rv = { mode: 'view', id: r.id }; repaint(); } }, el('span', { dir: 'auto', text: clip(r.title, 80) }), el('small', { text: maker(r) || who(r.uid) }))));
    box.append(grid);
  });
}

/* ---------- suggest a change, and approve it ---------- */
const FIELDS = [['name', 'Name', 'الاسم', 60], ['ar', 'Name in Arabic', 'الاسم بالعربية', 60], ['nick', 'Nickname', 'اللقب', 40], ['role', 'Relation', 'صلة القرابة', 40], ['born', 'Birthday', 'تاريخ الميلاد', 10], ['died', 'Date they passed away', 'تاريخ الوفاة', 10], ['place', 'Birthplace', 'مكان الميلاد', 50], ['city', 'Lives in', 'يقيم في', 50], ['note', 'Note', 'ملاحظة', 240]];
const fieldName = f => { const x = FIELDS.find(k => k[0] === f); return x ? P(x[1], x[2]) : f; };
const closedIds = () => { const s = new Set(); Object.keys(FT.members).forEach(u => (Array.isArray(FT.members[u].closed) ? FT.members[u].closed : []).forEach(i => s.add(i))); return s; };
/* a suggestion stays until it is settled; a person on another family tree still counts, so switching trees never loses one */
const someone = pid => (has(pid) ? FT.tree.people[pid] : null) || (typeof pid === 'string' && FT.rawPeople[pid]) || null;
const live = (s, closed) => {
  const p = someone(s.pid); if (!p || typeof s.v !== 'string' || closed.has(s.id)) return false;
  if (s.f === 'photo') return /^[^/]+\/[^/]+$/.test(s.v);
  const f = FIELDS.find(k => k[0] === s.f); return !!f && String(p[s.f]) !== s.v;
};
/* photos go to the admin only; other corrections also to the profile's owner */
function pending() { if (!FT.isIn() || !FT.tree) return []; const c = closedIds(), me = FT.me.uid; return listAll('suggest').filter(s => live(s, c) && has(s.pid) && s.uid !== me && (FT.isAdmin() || (s.f !== 'photo' && FT.tree.people[s.pid].owner === me))); }
let tidying = false;
function tidySuggestions() {
  if (tidying || !FT.isIn() || !FT.tree) return;
  const mine = arr(FT.me.uid, 'suggest'), c = closedIds(), keep = mine.filter(s => s && live(s, c));
  if (keep.length !== mine.length) { tidying = true; write(FT.me.uid, 'suggest', keep).catch(() => {}).then(() => { setTimeout(() => { tidying = false; }, 4000); }); }
}
let sugF = 'name';
function openSuggest(id) {
  sugF = 'name';
  show(() => P('Suggest a change', 'اقترح تعديلًا'), box => {
    const p = FT.tree && FT.tree.people[id]; if (!p) { dlg.close(); return; }
    if (needMember(box)) return;
    const f = el('select', { id: 'x-sf', onchange: () => { sugF = f.value; repaint(); } }); FIELDS.forEach(k => f.append(opt(k[0], P(k[1], k[2]))));
    const cur = sugF; f.value = cur;
    const spec = FIELDS.find(k => k[0] === cur), v = cur === 'born' || cur === 'died' ? el('input', { type: 'date', id: 'x-sv', k: 'sv' + cur }) : el('input', { type: 'text', id: 'x-sv', k: 'sv' + cur, maxLength: spec[3], dir: 'auto' });
    const note = el('input', { type: 'text', id: 'x-sn', k: 'sn', maxLength: 140 });
    box.append(el('p', { text: P('This profile is locked. Send your correction to its owner and the admin; they can accept it with one tap.', 'هذا الملف مقفل. أرسل تصحيحك إلى صاحبه وإلى المشرف، ويمكنهما قبوله بضغطة واحدة.') }),
      el('p', { class: 'bigline', keep: true, text: FT.label(p) }), field(P('What should change?', 'ما الذي يجب تغييره؟'), f),
      el('p', { class: 'muted', keep: true, dir: 'auto', text: P('Now: ', 'الآن: ') + (cur === 'born' || cur === 'died' ? FT.showDate(p[cur]) : p[cur]) }),
      field(P('What it should say', 'ما يجب أن يكون'), v), field(P('A note, if you like', 'ملاحظة إن أردت'), note),
      el('div', { class: 'row' }, btn(P('Send the suggestion', 'إرسال الاقتراح'), () => {
        const val = v.value.trim(); if (!val && cur !== 'note' && cur !== 'nick') { say(P('Fill in what it should say.', 'اكتب ما يجب أن يكون.'), true); return; }
        if ((cur === 'born' || cur === 'died') && !/^\d{4}-\d{2}-\d{2}$/.test(val)) { say(P('Choose the full date.', 'اختر التاريخ كاملًا.'), true); return; }
        addMine('suggest', { id: FT.newId(), pid: id, f: cur, v: val.slice(0, spec[3]), note: note.value.trim().slice(0, 140), at: Date.now() }, 30)
          .then(() => { v.value = ''; note.value = ''; say(P('Sent. The owner and the admin will see it.', 'تم الإرسال. سيراه صاحب الملف والمشرف.')); }, failed);
      }, 'gilt')));
  });
}
/* a relative sends a picture for a profile; the admin puts it in the frame with one tap */
const sugPhoto = { photo: '', photoRef: null };
function openPhotoSuggest(id) {
  sugPhoto.photo = ''; sugPhoto.photoRef = null;
  show(() => P('Suggest a photo', 'اقترح صورة'), box => {
    const p = FT.tree && FT.tree.people[id]; if (!p) { dlg.close(); return; }
    if (needMember(box)) return;
    const note = el('input', { type: 'text', id: 'x-pn', k: 'pn', maxLength: 140 });
    box.append(el('p', { text: P('Pick a photo for this profile. The admin will see it and can put it in the frame with one tap.', 'اختر صورة لهذا الملف. سيراها المشرف ويمكنه وضعها في الإطار بضغطة واحدة.') }),
      el('p', { class: 'bigline', keep: true, dir: 'auto', text: FT.label(p) }),
      el('div', { class: 'row' }, photoPicker(sugPhoto)),
      field(P('A note, if you like', 'ملاحظة إن أردت'), note),
      el('div', { class: 'row' }, btn(P('Send the photo', 'إرسال الصورة'), async () => {
        if (!sugPhoto.photo) { say(P('Pick a photo first.', 'اختر صورة أولًا.'), true); return; }
        try {
          say(P('Sending…', 'جارٍ الإرسال…'));
          const ref = await putMedia('photo', sugPhoto.photo);
          await addMine('suggest', { id: FT.newId(), pid: id, f: 'photo', v: ref, note: note.value.trim().slice(0, 140), at: Date.now() }, 30);
          sugPhoto.photo = ''; note.value = ''; repaint(); say(P('Sent. The admin will see it.', 'تم الإرسال. سيراها المشرف.'));
        } catch (e) { failed(e); }
      }, 'gilt')));
  });
}
function settlePhoto(s, accept) {
  if (!FT.isAdmin()) return;
  const finish = () => { dropMedia(s.v); return dropItem(s.uid, 'suggest', s.id); };
  if (!accept) { finish().catch(failed); return; }
  say(P('Putting the photo in the frame…', 'جارٍ وضع الصورة في الإطار…'));
  getMedia(s.v, IMG).then(d => {
    if (!d) { say(P('That photo could not be loaded. Decline it and ask them to send it again.', 'تعذّر تحميل الصورة. ارفضها واطلب إرسالها مرة أخرى.'), true); return; }
    return FT.setMain(s.pid, d).then(finish).then(() => say(P('Done. The new photo is in the frame.', 'تم. الصورة الجديدة في الإطار.')));
  }).catch(failed);
}
function settle(s, accept) {
  if (s.f === 'photo') { settlePhoto(s, accept); return; }
  const done = () => (FT.isAdmin() ? dropItem(s.uid, 'suggest', s.id) : write(FT.me.uid, 'closed', arr(FT.me.uid, 'closed').concat([s.id]).slice(-200))).catch(failed);
  if (accept) {
    const spec = FIELDS.find(k => k[0] === s.f), val = clip(s.v, spec[3]);
    if (!FT.canEdit(s.pid) || ((s.f === 'born' || s.f === 'died') && val && !/^\d{4}-\d{2}-\d{2}$/.test(val))) { failed({ code: 'permission-denied' }); return; }
    FT.change(() => { const q = FT.tree.people[s.pid]; q[s.f] = val; if (s.f === 'died' && val) q.dead = true; });
    if (!FT.isAdmin()) return;      /* an owner's own save makes the suggestion match, which closes it */
  }
  done();
}
function openSuggestions() {
  show(() => P('Suggested changes', 'تعديلات مقترحة'), box => {
    if (needMember(box)) return;
    const list = pending().sort((a, b) => a.at - b.at);
    if (!list.length) { box.append(el('p', { class: 'muted', text: P('Nothing is waiting.', 'لا يوجد شيء بالانتظار.') })); return; }
    list.forEach(s => {
      const p = FT.tree.people[s.pid];
      if (s.f === 'photo') {
        const now = FT.photos[s.pid] && FT.photos[s.pid].data;
        box.append(el('div', { class: 'card' }, el('div', { class: 'who' }, el('b', { keep: true, text: who(s.uid) }), el('span', { class: 'muted', text: when(s.at) })),
          el('p', { keep: true, dir: 'auto', text: FT.label(p) + ' · ' + P('New photo', 'صورة جديدة') }),
          el('div', { class: 'ph-compare' },
            el('figure', {}, now ? el('img', { class: 'pic', src: now, alt: '' }) : el('div', { class: 'pic none', text: P('No photo yet', 'لا توجد صورة بعد') }), el('figcaption', { text: P('Now', 'الآن') })),
            el('figure', {}, picture(s.v), el('figcaption', { text: P('Suggested', 'المقترحة') }))),
          s.note ? el('p', { class: 'muted', keep: true, dir: 'auto', text: clip(s.note, 140) }) : null,
          el('div', { class: 'row' }, btn(P('Use this photo', 'استخدم هذه الصورة'), () => settle(s, true), 'gilt'), btn(P('Decline', 'رفض'), () => settle(s, false)))));
        return;
      }
      box.append(el('div', { class: 'card' }, el('div', { class: 'who' }, el('b', { keep: true, text: who(s.uid) }), el('span', { class: 'muted', text: when(s.at) })),
        el('p', { keep: true, dir: 'auto', text: FT.label(p) + ' · ' + fieldName(s.f) }),
        el('p', { class: 'muted', keep: true, dir: 'auto', text: P('Now: ', 'الآن: ') + (s.f === 'born' || s.f === 'died' ? FT.showDate(p[s.f]) : p[s.f]) }),
        el('p', { class: 'body', keep: true, dir: 'auto', text: P('Suggested: ', 'المقترح: ') + (s.f === 'born' || s.f === 'died' ? FT.showDate(s.v) : clip(s.v, 240)) }),
        s.note ? el('p', { class: 'muted', keep: true, dir: 'auto', text: clip(s.note, 140) }) : null,
        el('div', { class: 'row' }, btn(P('Accept', 'قبول'), () => settle(s, true), 'gilt'), btn(P('Decline', 'رفض'), () => settle(s, false)))));
    });
  });
}

/* ---------- who changed what ---------- */
const LOGF = { name: ['name', 'الاسم'], ar: ['Arabic name', 'الاسم بالعربية'], nick: ['nickname', 'اللقب'], role: ['relation', 'صلة القرابة'], born: ['birthday', 'تاريخ الميلاد'], place: ['birthplace', 'مكان الميلاد'], city: ['city', 'مكان السكن'],
  note: ['note', 'الملاحظة'], wed: ['wedding date', 'تاريخ الزواج'], photoAt: ['photo', 'الصورة'], owner: ['whose profile it is', 'صاحب الملف'], selfLock: ['own lock', 'قفل صاحبه'], adminLock: ['admin lock', 'قفل المشرف'], g: ['man or woman', 'ذكر أم أنثى'],
  stops: ['places lived', 'أماكن الإقامة'], dead: ['passed away', 'الوفاة'], died: ['date they passed away', 'تاريخ الوفاة'], pet: ['pet', 'حيوان أليف'], title: ['title', 'العنوان'], titleAr: ['Arabic title', 'العنوان بالعربية'], theme: ['colors', 'الألوان'], moments: ['timeline', 'تاريخ العائلة'], locked: ['tree lock', 'قفل الشجرة'],
  details: ['dates on the poster', 'التواريخ على اللوحة'], order: ['order or links', 'الترتيب أو الروابط'] };
function openLog() {
  show(() => P('Recent changes', 'آخر التغييرات'), box => {
    if (needMember(box)) return;
    const list = listAll('log').filter(e => typeof e.at === 'number').sort((a, b) => b.at - a.at).slice(0, 80);
    if (!list.length) { box.append(el('p', { class: 'muted', text: P('No changes have been recorded yet.', 'لم تُسجَّل أي تغييرات بعد.') })); return; }
    const wrap = el('div', { class: 'log' });
    list.forEach(e => {
      const n = clip(e.n, 60) || P('someone', 'شخص'), f = (Array.isArray(e.f) ? e.f : []).map(k => LOGF[k] ? P(LOGF[k][0], LOGF[k][1]) : '').filter(Boolean).join(P(', ', '، '));
      const what = e.k === 'add' ? P('added ' + n, 'أضاف ' + n) : e.k === 'remove' ? P('removed ' + n, 'حذف ' + n) : e.k === 'tree' ? P('changed the tree', 'عدّل الشجرة') + (f ? ': ' + f : '') : P('changed ' + n, 'عدّل ' + n) + (f ? ': ' + f : '');
      let t = ''; try { t = new Date(e.at).toLocaleString(LNG.ar ? 'ar-IQ-u-nu-arab' : 'en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); } catch (x) {}
      wrap.append(el('p', { keep: true, dir: 'auto' }, el('b', { text: who(e.uid) }), ' ' + what, el('small', { text: t })));
    });
    box.append(wrap);
  });
}

/* ---------- for the admin: who has not claimed their profile yet ---------- */
const unclaimed = () => { const R = FT.rawPeople; return Object.keys(R).filter(id => { const p = R[id]; return p && !/^m_/.test(id) && !p.owner && !p.pet && !p.dead && (p.name || p.ar || '').trim(); }); };
function openUnclaimed() {
  if (!FT.isAdmin()) return;
  const go = (id, then) => { const run = () => { FT.closePanel(); FT.reveal(id); setTimeout(() => then(id), 350); }; dlg.close(); if (FT.tree && FT.tree.people[id]) run(); else Promise.resolve(FT.showTree(FT.ALL)).then(() => setTimeout(run, 600)); };
  show(() => P('Who has not joined yet', 'مَن لم ينضمّ بعد'), box => {
    const R = FT.rawPeople, ids = unclaimed().sort((a, b) => FT.label(R[a]).localeCompare(FT.label(R[b])));
    const all = Object.keys(R).filter(id => !/^m_/.test(id) && R[id] && !R[id].pet && !R[id].dead && (R[id].name || R[id].ar || '').trim()), done = all.length - ids.length;
    box.append(el('p', { text: P(ids.length + (ids.length === 1 ? ' person has' : ' people have') + ' not claimed their profile yet. ' + done + (done === 1 ? ' has.' : ' have.'), ids.length + ' لم يطالبوا بملفاتهم بعد، و' + done + ' فعلوا.') }),
      el('p', { class: 'muted', text: P('Send someone their invite link: when they open it and sign in, the profile becomes theirs.', 'أرسل لأي شخص رابط دعوته: عندما يفتحه ويسجّل الدخول يصبح الملف له.') }));
    const list = el('div', { class: 'unc-list' });
    ids.forEach(id => list.append(el('div', { class: 'row', style: 'justify-content:space-between;align-items:center;gap:8px;padding:6px 0;border-bottom:1px solid rgba(217,178,95,.18)' },
      el('span', { dir: 'auto', text: FT.label(R[id]) + (R[id].role ? ' · ' + R[id].role : '') }),
      el('span', { class: 'row', style: 'gap:6px' },
        btn(P('Show', 'عرض'), () => go(id, x => FT.openPanel(x))),
        FT.secret && FT.secret.code ? btn(P('Invite link', 'رابط دعوة'), () => go(id, x => openInvite(x))) : null))));
    box.append(list);
  });
}

/* ---------- places on the page: the More menu, the person panel, the toolbar ---------- */
function menu() {
  const g = $('g-more'); let box = $('x-menu');
  if (!box) { box = el('div', { id: 'x-menu', class: 'group' }); g.insertBefore(box, g.firstChild); }
  box.textContent = ''; if (!FT.tree) return;
  const row = (id, text, fn, n) => { const b = el('button', { class: 'rowb', id, type: 'button', onclick: fn }, el('span', { class: 'main', text })); if (n) b.append(el('span', { class: 'badge', text: String(n) })); box.append(b); };
  const inn = FT.isIn(), s = pending().length;
  if (s) row('x-sug', P('Suggested changes', 'تعديلات مقترحة'), openSuggestions, s);
  if (!String(FT.treeId).startsWith('*pair:')) row('x-layout', FT.layoutPick === 'gen' ? P('Show as one wide tree', 'اعرضها كشجرة واحدة عريضة') : P('Show by generation', 'اعرضها حسب الأجيال'), () => { FT.setLayoutPick(FT.layoutPick === 'gen' ? 'tree' : 'gen'); menu(); });
  if (FT.isAdmin()) row('x-unc', P('Who has not joined yet', 'مَن لم ينضمّ بعد'), openUnclaimed, unclaimed().length);
  if (inn) row('x-news', P('Family news', 'أخبار العائلة'), openNews, unread());
  if (inn) row('x-rec', P('Family recipes', 'أطباق العائلة'), openRecipes);
  const X3 = window.FTX3;
  if (X3 && inn) row('x-events', P('Family events', 'مناسبات العائلة'), X3.openEvents, X3.eventsWaiting());
  if (X3) row('x-otd', P('On this day', 'في مثل هذا اليوم'), X3.openOnThisDay, X3.onThisDay().today.length);
  if (X3) row('x-heritage', P('Where we come from', 'من أين أتينا'), X3.openHeritage);
  if (X3) row('x-quiz', P('Who is this? A game for the kids', 'مَن هذا؟ لعبة للأطفال'), X3.openQuiz);
  row('x-rel', P('How are we related?', 'ما صلة القرابة بيننا؟'), () => openRelated());
  row('x-jr', P('Family journeys on the map', 'رحلات العائلة على الخريطة'), () => window.FTX.openJourneys());
  row('x-show', P('Slideshow for gatherings', 'عرض الصور في المناسبات'), () => window.FTX.slideshow());
  row('x-film', P('Play the opening', 'تشغيل المقدمة'), () => window.LUX && window.LUX.film(true));
  row('x-video', P('Video of the tree', 'فيديو الشجرة'), () => window.FTX.treeVideo());
  if (inn) row('x-log', P('Recent changes', 'آخر التغييرات'), openLog);
  box.append(el('button', { class: 'rowb', id: 'x-lang', type: 'button', 'data-lang-switch': true, lang: LNG.ar ? 'en' : 'ar', text: LNG.ar ? 'English' : 'عربي' }));
}
function decorate() {
  const more = $('more'); let b = more.querySelector('.badge'); const n = FT.tree ? unread() + pending().length + (window.FTX3 ? window.FTX3.eventsWaiting() : 0) : 0;
  if (n && !b) { b = el('span', { class: 'badge' }); more.append(b); }
  if (b) { if (n) b.textContent = String(n); else b.remove(); }
}
let stopsFor = null, stopsDraft = [];
function personExtras(id) {
  let box = $('x-person'), fields = $('x-fields');
  if (!box) { box = el('div', { id: 'x-person', class: 'xgrid' }); $('lock-box').after(box); fields = el('div', { id: 'x-fields', class: 'group' }); $('f-city').closest('.field').after(fields); }
  const on = !!FT.tree && FT.isPerson(id); box.hidden = fields.hidden = !on; if (!on) { box.textContent = ''; stopsFor = null; return; }
  const p = FT.tree.people[id], inn = FT.isIn(), ok = FT.canEdit(id);
  box.textContent = '';
  if (FT.isAdmin() && !p.owner && !p.pet && FT.secret && FT.secret.code) box.append(btn(P('Invite link', 'رابط دعوة'), () => openInvite(id)));
  box.hidden = !box.children.length;

  if (stopsFor === id && fields.contains(document.activeElement)) return;      /* someone is typing here */
  stopsFor = id; stopsDraft = (p.stops || []).map(s => ({ p: s.p, y: s.y })); fields.textContent = '';
  const sel = el('select', { id: 'x-g', disabled: !ok, onchange: () => FT.change(() => { FT.tree.people[id].g = sel.value; }) }, opt('', P('Not set', 'غير محدد')), opt('m', P('Man', 'ذكر')), opt('f', P('Woman', 'أنثى'))); sel.value = p.g || '';
  if (!p.pet) fields.append(field(P('Man or woman', 'ذكر أم أنثى'), sel));
  if (!p.pet) {
    const fr = el('input', { type: 'checkbox', id: 'x-friend', disabled: !ok, checked: !!p.friend, onchange: () => FT.change(() => { FT.tree.people[id].friend = fr.checked; }) });
    fields.append(el('label', { class: 'check' }, fr, ' ' + P('Family friend: close like family, not related by blood', 'صديق العائلة: قريب كالأهل لكنه ليس من الأقارب')));
  }
  const rows = el('div', { class: 'stops', id: 'x-stops' });
  const commit = () => FT.typed(() => { FT.tree.people[id].stops = stopsDraft.filter(s => s.p.trim()).map(s => ({ p: s.p.slice(0, 50), y: Math.min(2200, Math.max(0, Math.round(+s.y || 0))) })).slice(0, 10); });
  const draw = focus => {
    rows.textContent = '';
    stopsDraft.forEach((s, i) => {
      const a = el('input', { type: 'text', maxLength: 50, value: s.p, disabled: !ok, placeholder: P('City, then country', 'المدينة ثم البلد'), 'aria-label': P('Place', 'المكان'), oninput: () => { s.p = a.value; commit(); } });
      const y = el('input', { type: 'number', min: 1000, max: 2200, value: s.y || '', disabled: !ok, placeholder: P('Year', 'السنة'), 'aria-label': P('Year', 'السنة'), oninput: () => { s.y = +y.value || 0; commit(); } });
      rows.append(el('div', { class: 'stop' }, a, y, ok ? el('button', { class: 'btn', type: 'button', 'aria-label': P('Remove this place', 'حذف هذا المكان'), text: '×', onclick: () => { stopsDraft.splice(i, 1); commit(); draw(); } }) : el('span')));
      if (focus && i === stopsDraft.length - 1) setTimeout(() => a.focus(), 0);
    });
  };
  draw();
  if (ok || stopsDraft.length) fields.append(el('div', { class: 'field' }, el('span', { class: 'lab', text: P('Places lived, between birthplace and now', 'أماكن الإقامة، بين مكان الميلاد والآن') }), rows,
    ok && stopsDraft.length < 10 ? btn(P('Add a place lived', 'إضافة مكان إقامة'), () => { if (stopsDraft.length < 10) { stopsDraft.push({ p: '', y: 0 }); draw(true); } }) : null,
    el('p', { class: 'tip', text: P('These draw this person’s journey on the map.', 'ترسم هذه الأماكن رحلة هذا الشخص على الخريطة.') })));
}
function showSign() {
  let out = $('x-sign');
  if (!out) { out = el('p', { id: 'x-sign', class: 'tip', keep: true }); $('d-b').closest('.field').append(out); ['b-month', 'b-day'].forEach(k => $(k).addEventListener('input', showSign)); }
  const p = FT.tree && FT.isPerson(FT.selected) ? FT.tree.people[FT.selected] : null, m = +$('b-month').value || 0, d = Math.floor(+$('b-day').value) || 0;
  const z = p && !p.pet && d >= 1 && d <= 31 ? LNG.zodiac(m, d) : null;
  out.textContent = ''; out.hidden = !z;
  if (z) out.append(LNG.signImg(z, 'x-zimg'), P('Zodiac sign: ', 'البرج: ') + LNG.signName(z));
}
function titleExtras() {
  let inp = $('x-title-ar');
  if (!inp) { inp = el('input', { type: 'text', id: 'x-title-ar', maxLength: 48, dir: 'rtl', lang: 'ar', autocomplete: 'off', oninput: () => FT.typed(() => { FT.tree.titleAr = inp.value; }) }); $('g-title').append(field(P('Title in Arabic', 'العنوان بالعربية'), inp)); }
  inp.previousSibling.textContent = P('Title in Arabic', 'العنوان بالعربية');
  if (FT.tree && document.activeElement !== inp) inp.value = FT.tree.titleAr || '';
  inp.disabled = !FT.canShape();
}

window.FTX = { el, btn, field, opt, P, show, say, repaint, people, who, when, dlg, onClose: null, openRelated, openStories, listAll, openSuggest, openInvite, openPhotoSuggest,
  addMine, dropItem, write, arr, putMedia, getMedia, dropMedia, picture, photoPicker, allowed, needMember, adminOnly, clip, failed, mayRemove, IMG };
FT.on('panel', id => { if (id === '#more') menu(); else if (id === '#title') titleExtras(); personExtras(id); showSign(); });
FT.on('ui', () => { followInvite(); decorate(); tidySuggestions(); if ($('g-more') && !$('g-more').hidden) menu(); repaint(); });
FT.on('lang', () => { stopsFor = null; if (FT.selected) FT.fillPanel(); repaint(); });
})();
