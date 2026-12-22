/* Made for everyone in the family, older relatives first:
   - tapping a picture opens a simple profile page; the form only opens from its Edit button
   - a Find button in the toolbar, and a short "How to use" card the first time the site opens */
(() => {
'use strict';
const FT = window.FT, LNG = window.FTLang, KIN = window.FTKin, X = window.FTX;
const $ = id => document.getElementById(id), el = X.el, P = X.P;

/* ---------- the profile page ---------- */
const view = $('g-view');
const fullDate = q => {
  if (LNG.ar) return LNG.date(q);
  const M = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return (q.m ? M[q.m - 1] + (q.d ? ' ' + q.d : '') : '') + (q.y ? (q.m ? (q.d ? ', ' : ' ') : '') + q.y : '');
};
/* age on a given day (the day someone passed away) */
function ageAt(q, d) {
  if (!q.y || !d.y) return 0;
  let a = d.y - q.y;
  if (q.m && d.m && (d.m < q.m || (d.m === q.m && q.d && d.d && d.d < q.d))) a--;
  return a > 0 && a < 125 ? a : 0;
}
function ageOf(q) {
  if (!q.y) return 0;
  const t = new Date(); let a = t.getFullYear() - q.y;
  if (q.m && (t.getMonth() + 1 < q.m || (t.getMonth() + 1 === q.m && q.d && t.getDate() < q.d))) a--;
  return a > 0 && a < 125 ? a : 0;
}
function row(label, value) {
  if (!value || (Array.isArray(value) && !value.length)) return null;
  const v = el('div', { class: 'pv-val', keep: true, dir: 'auto' });
  [].concat(value).forEach((x, i) => { if (i) v.append(LNG.ar ? '، ' : ', '); v.append(x); });
  return el('div', { class: 'pv-row' }, el('div', { class: 'pv-lab', text: label }), v);
}
const link = id => el('button', { class: 'pv-link', type: 'button', keep: true, text: FT.label(FT.tree.people[id]), onclick: () => FT.openPanel(id) });
const big = (text, fn, cls) => el('button', { class: 'btn pv-btn' + (cls ? ' ' + cls : ''), type: 'button', text, onclick: fn });

function drawView(id) {
  view.textContent = '';
  const T = FT.tree, p = T && T.people[id]; if (!p) return;
  const g = KIN.graph(T), mine = FT.myProfile(), star = Object.keys(T.people).find(k => T.people[k].featured);
  const AR = LNG.ar, main = FT.label(p), other = AR ? (p.ar.trim() ? p.name.trim() : '') : p.ar.trim();

  /* photo */
  const ph = FT.photos[id], frame = el('div', { class: 'pv-photo' });
  if (ph && ph.data) frame.append(el('img', { src: ph.data, alt: '', style: 'object-position:' + Math.round((p.fx == null ? .5 : p.fx) * 100) + '% ' + Math.round((p.fy == null ? .3 : p.fy) * 100) + '%' }));
  else frame.append(el('span', { class: 'pv-mono', keep: true, text: (main.trim().charAt(0) || '?').toUpperCase() }));
  if (p.dead) { frame.classList.add('pv-mourn'); frame.append(el('span', { class: 'pv-band', 'aria-hidden': 'true' })); }

  /* who they are to you */
  let rel = '';
  if (mine && mine === id) rel = P('This is you', 'هذا أنت');
  else if (!p.pet) {
    const from = mine || star, r = from && from !== id ? KIN.relate(g, from, id) : null;
    if (r && mine) rel = AR ? 'صلة القرابة بك: ' + r.arLabel : 'Your ' + r.en.replace(/ \(.*\)$/, '');
    else if (r && AR) rel = r.arLabel;
    else rel = AR ? LNG.t(p.role.trim()) : p.role.trim();
  } else {
    /* a pet belongs to whoever it hangs under */
    const T = FT.tree.people, o = Object.keys(T).find(k => T[k].kids.includes(id)), q = o && T[o], mate = q && q.partner && T[q.partner];
    const nm = (x, ar) => (ar ? x.ar.trim() || x.name.trim() : x.name.trim()).split(/\s+/)[0] || FT.label(x);
    rel = q ? (AR ? 'حيوان ' + nm(q, 1) + (mate ? ' و' + nm(mate, 1) : '') + ' الأليف' : nm(q) + (mate ? ' and ' + nm(mate) : '') + '’s pet') : AR ? LNG.t(p.role.trim()) : p.role.trim();
  }

  const head = el('div', { class: 'pv-head' }, frame,
    el('h3', { class: 'pv-name', keep: true, dir: 'auto', text: main }),
    other ? el('p', { class: 'pv-other', keep: true, dir: 'auto', text: other }) : null,
    p.nick.trim() ? el('p', { class: 'pv-nick', keep: true, dir: 'auto', text: /[؀-ۿ]/.test(p.nick) ? '«' + p.nick.trim() + '»' : '“' + p.nick.trim() + '”' }) : null,
    rel ? el('p', { class: 'pv-rel', keep: true, text: rel }) : null,
    p.dead ? el('p', { class: 'pv-memory', keep: true, text: AR ? (p.pet ? 'في الذاكرة' : p.g === 'f' ? 'رحمها الله' : 'رحمه الله') : 'In loving memory' }) : null);

  /* the facts */
  const q = FT.dp(p.born), age = p.dead ? 0 : ageOf(q), z = p.pet ? null : LNG.zodiac(q.m, q.d);
  const born = (q.m || q.y) ? fullDate(q) + (age ? (AR ? ' · العمر ' + LNG.num(age) : ' · ' + age + ' years old') : '') : '';
  /* when they passed away, and how old they were */
  const dq = FT.dp(p.died), lived = p.dead ? ageAt(q, dq) : 0;
  const died = !p.dead ? '' : (dq.m || dq.y) ? fullDate(dq) + (lived ? (AR ? ' · عن عمر ' + LNG.num(lived) : ' · aged ' + lived) : '') : P('Yes', 'نعم');
  const mate = g.sp[id], mateP = mate && T.people[mate], wedQ = mateP ? FT.dp((mateP.isPartner ? mateP : p).wed) : {};
  const kids = Object.keys(T.people).filter(k => (g.par[k] || []).includes(id));
  const parents = (g.par[id] || []).filter(k => k[0] !== '~' && T.people[k]);
  const facts = el('div', { class: 'pv-facts' },
    row(P('Birthday', 'تاريخ الميلاد'), born),
    row(P('Passed away', 'تاريخ الوفاة'), died),
    z ? el('div', { class: 'pv-row pv-zrow' }, el('div', { class: 'pv-lab', text: P('Zodiac sign', 'البرج') }), el('div', { class: 'pv-val pv-z' }, LNG.signImg(z, 'pv-zimg'), el('span', { text: LNG.signName(z) }))) : null,
    row(P('Born in', 'مكان الميلاد'), LNG.place(p.place.trim())),
    row(P('Lives in', 'يقيم في'), p.dead ? '' : LNG.place(p.city.trim())),
    mateP ? row(P('Married to', 'متزوج من'), [link(mate)].concat(wedQ.m || wedQ.y ? [document.createTextNode((AR ? 'منذ ' : 'since ') + fullDate(wedQ))] : [])) : null,
    row(P('Children', 'الأبناء'), kids.map(link)),
    row(P('Parents', 'الوالدان'), parents.map(link)));
  const note = p.note.trim() ? el('div', { class: 'card' }, el('p', { class: 'body', keep: true, dir: 'auto', text: p.note.trim() })) : null;

  /* what you can do from here, biggest first */
  const acts = el('div', { class: 'pv-acts' }), inn = FT.isIn();
  if (FT.canEdit(id)) acts.append(big(P('Edit', 'تعديل'), () => FT.edit(), 'lead'));
  else if (inn && !p.pet) acts.append(big(P('Suggest a change', 'اقترح تعديلًا'), () => X.openSuggest(id), 'lead'));
  if (!FT.canShape() && FT.canFamily(id)) {
    const FAM = { spouse: ['Add my husband or wife', 'أضف زوجي أو زوجتي'], child: ['Add a son or daughter', 'أضف ابنًا أو ابنة'], pet: ['Add a pet', 'أضف حيوانًا أليفًا'] };
    FT.addKinds(id).forEach(k => { if (FAM[k]) acts.append(big(P(FAM[k][0], FAM[k][1]), () => FT.addPerson(k, id))); });
  }
  if (inn && !FT.photoOk(id)) acts.append(big(P('Suggest a photo', 'اقترح صورة'), () => X.openPhotoSuggest(id)));
  if (inn && !p.owner && !p.adminLock && !p.pet && !mine) acts.append(big(P('This is me', 'هذا أنا'), () => $('claim').click()));
  if (inn) { const n = X.listAll('stories').filter(s => s.pid === id).length; acts.append(big(P('Stories and voices', 'حكايات وأصوات') + (n ? ' (' + LNG.num(n) + ')' : ''), () => X.openStories(id))); }
  if (!p.pet) acts.append(big(P('How are we related?', 'ما صلة القرابة؟'), () => X.openRelated(id)));
  if (q.m && q.d && !p.pet && !p.dead) acts.append(big(P('Birthday card', 'بطاقة عيد ميلاد'), () => X.card('birthday', id)));
  const ck = FT.coupleKey(id), other2 = ck && (T.people[ck].isPartner ? T.people[FT.primaryOf(ck)] : null);
  if (ck && T.people[ck] && FT.dp(T.people[ck].wed).m && !T.people[ck].dead && !(other2 && other2.dead)) acts.append(big(P('Anniversary card', 'بطاقة ذكرى الزواج'), () => X.card('wedding', ck)));
  if (FT.isAdmin() && !p.owner && !p.pet && FT.secret && FT.secret.code) acts.append(big(P('Invite link', 'رابط دعوة'), () => X.openInvite(id)));
  FT.treeList().filter(t => t.id !== FT.treeId && t.has(id)).reverse().forEach(t => acts.prepend(big(P('Open the ' + t.title + ' tree', 'افتح شجرة ' + (t.titleAr || t.title)), () => FT.showTree(t.id))));
  FT.pairList().filter(q => (q.left === id || q.right === id) && q.id !== FT.treeId).forEach(q => acts.prepend(big(P('Both families side by side', 'العائلتان جنبًا إلى جنب'), () => FT.showTree(q.id))));
  if (FT.canShape() && FT.canStartTree(id)) {
    const fn = (p.name.trim().split(/\s+/)[0] || main), fa = (p.ar.trim().split(/\s+/)[0] || main);
    acts.append(big(P('Start ' + fn + '’s family tree', 'ابدأ شجرة عائلة ' + fa), () => FT.startTree(id)));
  }
  if (FT.canShape() && !p.featured && !p.pet) acts.append(big(P('Make this the main person', 'اجعله الشخص الرئيسي'), () => FT.change(() => { Object.keys(FT.tree.people).forEach(k => { FT.tree.people[k].featured = false; }); FT.tree.people[id].featured = true; })));
  if (p.owner && !(mine === id)) acts.append(el('p', { class: 'tip', keep: true, text: P('This profile belongs to ', 'هذا الملف يخصّ ') + FT.nameOf(p.owner) + '.' }));

  view.append(head, facts, note || '', acts);
}

/* ---------- the toolbar: Find, and a quieter set of buttons ---------- */
const find = el('button', { class: 'tool', id: 'find-btn', type: 'button', text: 'Find someone', onclick: () => { if (FT.tree) FT.openPanel('#find', true); } });
$('more').before(find);
const home = el('button', { class: 'tool lead', id: 'home-tree', type: 'button', onclick: () => FT.showTree('tree') }); home.hidden = true;
$('undo').before(home);
/* the whole family, every tree together, one tap from anywhere; while it is on screen the button above takes you back */
const allB = el('button', { class: 'tool lead', id: 'all-btn', type: 'button', onclick: () => { if (FT.tree && FT.treeId !== FT.ALL) FT.showTree(FT.ALL); } }); allB.hidden = true;
home.before(allB);
/* edit mode: tap a person, then choose what to add next to them */
const quickB = el('button', { class: 'tool', id: 'quick-btn', type: 'button', 'aria-pressed': 'false', onclick: () => { FT.setQuick(!FT.quick); } }); quickB.hidden = true;
find.before(quickB);
/* the small gold buttons that open right above the person tapped in edit mode */
const QUICK = {
  sibling: ['Brother or sister', 'أخ أو أخت'], child: ['Son or daughter', 'ابن أو ابنة'], spouse: ['Husband or wife', 'زوج أو زوجة'],
  parents: ['Parents', 'الوالدان'], pet: ['Pet', 'حيوان أليف'], friend: ['Friend', 'صديق'],
  halfsib: ['Half brother or sister', 'أخ أو أخت غير شقيق'], spouse2: ['Another husband or wife', 'زوج أو زوجة أخرى'], child2: ['Child with', 'ابن أو ابنة من']
};
const qp = el('div', { class: 'qpop', id: 'qpop', role: 'menu' }); qp.hidden = true; document.body.append(qp);
function closeQuick() { if (qp.hidden) return; qp.hidden = true; qp.textContent = ''; delete qp.dataset.id; }
function placeQuick() {
  const id = qp.dataset.id, hit = id && document.querySelector('.hit[data-id="' + (window.CSS && CSS.escape ? CSS.escape(id) : id) + '"]');
  if (!hit) { closeQuick(); return; }
  const r = hit.getBoundingClientRect(), w = qp.offsetWidth, h = qp.offsetHeight, top = $('viewport').getBoundingClientRect().top;
  const cx = r.left + r.width / 2, x = Math.max(8, Math.min(innerWidth - w - 8, cx - w / 2));
  let y = r.top - h - 12, below = false;
  if (y < top + 4) { y = r.bottom + 10; below = true; }
  qp.classList.toggle('below', below); qp.style.left = Math.round(x) + 'px'; qp.style.top = Math.round(y) + 'px';
  qp.style.setProperty('--ax', Math.round(Math.max(18, Math.min(w - 18, cx - x))) + 'px');
}
FT.quickTap = id => {
  const p = FT.tree && FT.tree.people[id]; if (!p) return;
  if (!qp.hidden && qp.dataset.id === id) { closeQuick(); return; }
  if (FT.selected) FT.closePanel();
  qp.textContent = ''; qp.dataset.id = id;
  const chip = (text, fn, cls) => el('button', { class: 'qchip' + (cls ? ' ' + cls : ''), type: 'button', role: 'menuitem', text, onclick: () => { closeQuick(); fn(); } });
  const m2 = p.partner2 && FT.tree.people[p.partner2], n2 = m2 ? ((LNG.ar ? m2.ar.trim() || m2.name.trim() : m2.name.trim()).split(/\s+/)[0] || FT.label(m2)) : '';
  FT.addKinds(id).forEach(k => qp.append(chip(P(QUICK[k][0], QUICK[k][1]) + (k === 'child2' ? ' ' + n2 : ''), () => FT.addPerson(k, id), 'add')));
  const own = FT.treeOfAnchor(id);
  if (own && own !== FT.treeId) qp.append(chip(P('Open their family tree', 'افتح شجرة عائلته'), () => FT.showTree(own), 'tree'));
  else if (FT.canStartTree(id)) qp.append(chip(P('Their family tree', 'شجرة عائلته'), () => FT.startTree(id), 'tree'));
  if (FT.canEdit(id)) qp.append(chip(P('Edit', 'تعديل'), () => { FT.openPanel(id); FT.edit(); }, 'edit'));
  qp.hidden = false; placeQuick();
  const first = qp.querySelector('.qchip'); if (first && document.activeElement && document.activeElement.classList.contains('hit')) first.focus({ preventScroll: true });
};
/* it goes away when you tap elsewhere, zoom or leave edit mode */
document.addEventListener('pointerdown', e => { if (!qp.hidden && !qp.contains(e.target) && !e.target.closest('.hit')) closeQuick(); }, true);
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeQuick(); });
/* scrolling the tree carries the buttons along with the person */
let qRaf = 0; const follow = () => { if (!qp.hidden && !qRaf) qRaf = requestAnimationFrame(() => { qRaf = 0; placeQuick(); }); };
$('viewport').addEventListener('scroll', follow, { passive: true });
addEventListener('resize', follow);
FT.on('panel', id => { if (id) closeQuick(); });
['zin', 'zout', 'zfit'].forEach(k => $(k) && $(k).addEventListener('click', closeQuick));
const sync = () => {
  find.disabled = !FT.tree;
  quickB.hidden = !FT.tree || !FT.canEditHere(); if (quickB.hidden && FT.quick) FT.setQuick(false);
  if (!FT.quick) closeQuick();
  quickB.textContent = FT.quick ? P('Done editing', 'إنهاء التعديل') : P('Edit mode', 'وضع التعديل');
  quickB.classList.toggle('gilt', FT.quick); quickB.setAttribute('aria-pressed', FT.quick ? 'true' : 'false');
  const main = FT.treeList().find(t => t.id === 'tree');
  home.hidden = FT.treeId === 'tree' || !main;
  allB.hidden = !FT.tree || FT.treeId === FT.ALL || FT.treeList().length < 2;
  allB.textContent = P('Whole family', 'العائلة كلها');
  if (main) home.textContent = (LNG.ar ? '→ ' : '← ') + (LNG.ar && main.titleAr ? main.titleAr : main.title);
};

/* ---------- How to use ---------- */
const HELP = 'family-tree-help-seen';
const helpD = el('dialog', { class: 'wide xd', id: 'helpd', 'aria-labelledby': 'help-h' });
document.body.append(helpD);
function openHelp() {
  helpD.textContent = '';
  const phone = document.documentElement.classList.contains('ph');
  const steps = [
    [P('Tap a picture', 'اضغط على أي صورة'), P('to see that person: their birthday, where they live, their family and stories.', 'لرؤية ذلك الشخص: عيد ميلاده ومكان سكنه وعائلته وحكاياته.')],
    phone ? [P('One finger moves the tree, two fingers zoom', 'إصبع واحد يحرّك الشجرة وإصبعان للتكبير'), P('in and out. In the whole family, touch the small map to jump to any side.', 'والتصغير. وفي العائلة كلها اضغط على الخريطة الصغيرة للانتقال إلى أي جهة.')] : [P('Roll the mouse wheel', 'أدِر عجلة الفأرة'), P('over the tree to zoom in and out where the pointer is, or use + and −. Hold and drag to move around.', 'فوق الشجرة للتكبير والتصغير حيث يكون المؤشر، أو استخدم + و −. اضغط واسحب للتنقل.')],
    [phone ? P('Find', 'بحث') : P('Find someone', 'البحث عن شخص'), P('lets you type a name and jump straight to them.', 'تتيح لك كتابة اسم والانتقال إليه مباشرة.')],
    [phone ? P('Edit', 'تعديل') : P('Edit mode', 'وضع التعديل'), P('lets you tap anyone and add a brother, sister, child, husband or wife, parents, a pet or a friend right away.', 'يتيح لك الضغط على أي شخص وإضافة أخ أو أخت أو ابن أو زوج أو الوالدين أو حيوان أليف أو صديق مباشرة.')],
    [P('More', 'المزيد'), P('has birthdays, family news, recipes, the map and the slideshow.', 'فيه أعياد الميلاد وأخبار العائلة والأطباق والخريطة وعرض الصور.')],
    [phone ? P('Everyone', 'الجميع') : P('Whole family', 'العائلة كلها'), phone ? P('puts every side of the family together in one tree. Tap the family name at the top to choose one side on its own.', 'يجمع كل جوانب العائلة في شجرة واحدة. اضغط اسم العائلة في الأعلى لاختيار جانب وحده.') : P('at the top puts every side of the family together in one tree. Family trees in More shows each side on its own (a mother’s family, a wife’s family), or two families side by side with the couple who joins them in the middle.', 'في الأعلى تجمع كل جوانب العائلة في شجرة واحدة. و«أشجار العائلة» في «المزيد» تعرض كل جانب وحده (عائلة الأم، عائلة الزوجة)، أو عائلتين جنبًا إلى جنب والزوجان اللذان يجمعانهما في الوسط.')],
    ['عربي / English', P('switches the whole site between Arabic and English.', 'يبدّل الموقع كله بين العربية والإنجليزية.')]
  ];
  const ol = el('ol', { class: 'help-steps' });
  steps.forEach(s => ol.append(el('li', {}, el('b', { text: s[0] }), ' ', s[1])));
  helpD.append(el('div', { class: 'xd-head' }, el('h2', { id: 'help-h', text: P('How to use the family tree', 'طريقة استخدام شجرة العائلة') })),
    el('div', { class: 'xd-body' }, ol, el('button', { class: 'btn gilt pv-btn', type: 'button', text: P('Got it', 'فهمت'), onclick: () => helpD.close() })));
  if (!helpD.open) helpD.showModal();
}
helpD.addEventListener('close', () => { try { localStorage.setItem(HELP, '1'); } catch (e) {} });
let helpTried = false;
function firstHelp() {
  if (helpTried || !FT.tree || !$('gate').hidden) return;
  helpTried = true;
  let seen = false; try { seen = !!localStorage.getItem(HELP); } catch (e) { seen = true; }
  if (!seen) setTimeout(() => { if (!document.querySelector('dialog[open]') && $('gate').hidden) openHelp(); }, 900);
}
let namesOpen = false; const nameDrafts = {};
function treeRows(box) {
  const list = FT.treeList(); if (!FT.tree || list.length < 2) return;
  const wrap = el('div', { id: 'x-trees', class: 'group' }, el('h3', { text: P('Family trees', 'أشجار العائلة') }));
  const row = (id, text, here) => { const b = el('button', { class: 'rowb', type: 'button', onclick: () => { if (!here) FT.showTree(id); } }, el('span', { class: 'main', keep: true, text })); if (here) { b.setAttribute('aria-current', 'true'); b.append(el('small', { text: P('You are here', 'أنت هنا') })); } wrap.append(b); };
  list.forEach(t => row(t.id, LNG.ar && t.titleAr ? t.titleAr : t.title, t.id === FT.treeId));
  row(FT.ALL, P('The whole family, all trees together', 'العائلة كلها، كل الأشجار معًا'), FT.treeId === FT.ALL);
  /* two families side by side, the couple who joins them in the middle */
  FT.pairList().forEach(q => {
    const nm = id => { const p = FT.rawPeople[id]; return p ? (LNG.ar ? p.ar.trim() || p.name.trim() : p.name.trim()).split(/\s+/)[0] || FT.label(p) : ''; };
    const here = FT.treeId === q.id, who = nm(q.left) && nm(q.right) ? (LNG.ar ? nm(q.left) + ' و' + nm(q.right) + ' في الوسط' : nm(q.left) + ' and ' + nm(q.right) + ' in the middle') : '';
    const b = el('button', { class: 'rowb pairb', type: 'button', onclick: () => { if (!here) FT.showTree(q.id); } },
      el('span', { class: 'main', keep: true, text: (LNG.ar ? q.shortAr : q.short) + P(', side by side', '، جنبًا إلى جنب') }),
      el('small', { keep: true, text: here ? P('You are here', 'أنت هنا') : who }));
    if (here) b.setAttribute('aria-current', 'true');
    wrap.append(b);
  });
  /* the admin renames any family here, in English and in Arabic */
  if (FT.isAdmin()) {
    const ed = el('div', { class: 'tree-names' }); ed.hidden = !namesOpen;
    const tog = el('button', { class: 'btn', type: 'button', 'aria-expanded': namesOpen ? 'true' : 'false', text: P('Rename the families', 'تغيير أسماء العائلات'),
      onclick: () => { namesOpen = !namesOpen; ed.hidden = !namesOpen; tog.setAttribute('aria-expanded', namesOpen ? 'true' : 'false'); if (namesOpen) { const f = ed.querySelector('input'); if (f) f.focus(); } } });
    list.forEach(t => {
      const d = nameDrafts[t.id] || {}, en = el('input', { type: 'text', maxLength: 48, value: d.en != null ? d.en : t.title, 'aria-label': P('Name in English', 'الاسم بالإنجليزية') });
      const ar = el('input', { type: 'text', maxLength: 48, value: d.ar != null ? d.ar : (t.titleAr || ''), dir: 'rtl', lang: 'ar', placeholder: P('Name in Arabic', 'الاسم بالعربية'), 'aria-label': P('Name in Arabic', 'الاسم بالعربية') });
      const keep = () => { nameDrafts[t.id] = { en: en.value, ar: ar.value }; };
      en.oninput = keep; ar.oninput = keep;
      const sv = el('button', { class: 'btn gilt', type: 'button', text: P('Save', 'حفظ'), onclick: () => {
        sv.disabled = true;
        FT.renameTree(t.id, en.value, ar.value).then(() => { delete nameDrafts[t.id]; sv.textContent = P('Saved', 'تم الحفظ'); setTimeout(() => { if (sv.isConnected) { sv.disabled = false; sv.textContent = P('Save', 'حفظ'); } }, 1600); }, () => { sv.disabled = false; });
      } });
      ed.append(el('div', { class: 'tn-row' }, el('p', { class: 'tn-now', keep: true, text: LNG.ar && t.titleAr ? t.titleAr : t.title }), en, ar, sv));
    });
    wrap.append(tog, ed);
  }
  if (FT.isAdmin() && FT.treeId !== 'tree' && !FT.viewAll()) {
    const b = el('button', { class: 'btn danger', type: 'button', text: P('Remove this tree', 'حذف هذه الشجرة') });
    b.onclick = () => { if (b.dataset.sure) FT.dropTree(FT.treeId); else { b.dataset.sure = '1'; b.textContent = P('Tap again to remove this tree', 'اضغط مرة أخرى لحذف هذه الشجرة'); setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = P('Remove this tree', 'حذف هذه الشجرة'); } }, 4000); } };
    wrap.append(b);
  }
  box.insertBefore(wrap, box.firstChild);
}
function menuRows() {
  const box = $('x-menu'); if (!box) return;
  if ($('x-help')) { $('x-addrel').hidden = !FT.canShape() || FT.treeId !== 'tree'; const old = $('x-trees'); if (old) old.remove(); treeRows(box); return; }
  treeRows(box);
  const mk = (id, text, fn) => el('button', { class: 'rowb', id, type: 'button', onclick: fn }, el('span', { class: 'main', text }));
  box.insertBefore(mk('x-help', P('How to use', 'طريقة الاستخدام'), openHelp), box.firstChild);
  box.append(mk('x-pic', P('Save a picture of the tree', 'حفظ صورة الشجرة'), () => { if (!$('save').disabled) $('save').click(); }));
  const add = mk('x-addrel', P('Add an uncle or aunt', 'إضافة عمّ أو خال'), () => FT.openPanel('#add'));
  add.hidden = !FT.canShape(); box.insertBefore(add, $('x-help').nextSibling);
}

LNG.add({ 'Add their own husband or wife and children (to their own profile only)': 'إضافة زوجهم أو زوجتهم وأبنائهم (إلى ملفهم فقط)',
  'Title in Arabic': 'العنوان بالعربية',   'Profile pictures': 'صور الملف الشخصي', 'Tap one to put it in the frame.': 'اضغط على واحدة لوضعها في الإطار.',
  'Tap one to put it in the frame. × deletes it.': 'اضغط على واحدة لوضعها في الإطار، و× تحذفها.', 'Profile picture': 'صورة الملف الشخصي',
  'in the frame': 'في الإطار', 'Put profile picture': 'ضع صورة الملف الشخصي', 'Delete this picture': 'حذف هذه الصورة',
  'Tap again to delete this picture': 'اضغط مرة أخرى لحذف هذه الصورة', 'Tap × again to delete this picture.': 'اضغط × مرة أخرى لحذف هذه الصورة.',
  'Picture deleted': 'تم حذف الصورة', 'The picture could not be deleted. Try again.': 'تعذّر حذف الصورة. حاول مرة أخرى.',
  'That picture could not be put in the frame. Try again.': 'تعذّر وضع الصورة في الإطار. حاول مرة أخرى.',
  'Taken out of the frame. It is still among the profile pictures.': 'أُزيلت من الإطار، وما زالت بين صور الملف الشخصي.',
  'Remove from frame': 'إزالة من الإطار',
  'Add a QR code that opens the live tree': 'إضافة رمز QR يفتح الشجرة على الموقع', 'Edit mode: tap a person to add family next to them.': 'وضع التعديل: اضغط على أي شخص لإضافة أقاربه بجانبه.',
  'Add family friend': 'إضافة صديق للعائلة', 'Add pet': 'إضافة حيوان أليف', 'Pet': 'حيوان أليف', 'Family friend': 'صديق العائلة',
  'Father-in-law': 'والد الزوج / الزوجة', 'Mother-in-law': 'والدة الزوج / الزوجة', 'The whole family': 'العائلة كلها', 'Removed': 'تم الحذف',
  'New family trees need the updated database rules first.': 'الأشجار الجديدة تحتاج إلى تحديث قواعد قاعدة البيانات أولًا.', 'New family trees are not ready yet.': 'الأشجار الجديدة ليست جاهزة بعد.',
  'Family tree started. Brothers and sisters already on the main tree moved here.': 'بدأت الشجرة. الإخوة والأخوات الذين كانوا في الشجرة الرئيسية انتقلوا إلى هنا.',
  'Family tree started. Add their names, then their brothers and sisters.': 'بدأت الشجرة. أضف الأسماء ثم الإخوة والأخوات.',
  'Only the admin can start a new family tree.': 'المشرف وحده يستطيع بدء شجرة جديدة.',
  'Suggest a photo': 'اقترح صورة', 'Change their own profile': 'تعديل ملفهم', 'Fix other people’s profiles, unless locked': 'تصحيح ملفات الآخرين ما لم تكن مقفلة',
  'Change profile pictures themselves (when off, they send you a photo to approve)': 'تغيير صور الملفات بأنفسهم (عند الإيقاف يرسلون لك صورة لتوافق عليها)',
  'Passed away': 'متوفّى', 'Date they passed away': 'تاريخ الوفاة', 'In loving memory': 'رحمه الله',
  'Add half brother or sister': 'إضافة أخ أو أخت غير شقيق', 'Add another husband or wife': 'إضافة زوج أو زوجة أخرى', 'Parents': 'الوالدان',
  'Half brother or sister': 'أخ أو أخت غير شقيق', 'Second wife': 'الزوجة الثانية', 'Second husband': 'الزوج الثاني', 'Second husband or wife': 'الزوج الثاني أو الزوجة الثانية',
  'Other wife': 'الزوجة الأخرى', 'Other husband': 'الزوج الآخر',
  'Find someone': 'البحث عن شخص', 'Profile': 'الملف الشخصي', 'Tap a picture to see that person.': 'اضغط على أي صورة لرؤية ذلك الشخص.',
  'Show more under each picture: both names, nicknames, birthdays and places': 'إظهار المزيد تحت كل صورة: الاسمان واللقب وتاريخ ومكان الميلاد' });

function bdayFigures() {
  document.querySelectorAll('#bday-list li[data-id]').forEach(li => {
    if (li.querySelector('.zfig')) return; const p = FT.tree.people[li.dataset.id]; if (!p) return;
    const q = FT.dp(p.born), z = LNG.zodiac(q.m, q.d), b = li.querySelector('.rowb'); if (!z || !b) return;
    const im = LNG.signImg(z, 'bd-z'); im.title = LNG.signName(z); b.insertBefore(im, b.firstChild);
  });
}
FT.on('panel', id => { if (id && FT.isPerson(id) && !FT.editing) drawView(id); if (id === '#more') menuRows(); if (id === '#bdays') setTimeout(bdayFigures, 0); });
FT.on('ui', () => { sync(); firstHelp(); if (!$('g-more').hidden) menuRows(); if (FT.selected && FT.isPerson(FT.selected) && !FT.editing) drawView(FT.selected); });
FT.on('lang', () => { sync(); if (FT.selected && FT.isPerson(FT.selected) && !FT.editing) drawView(FT.selected); if (helpD.open) openHelp(); });
Object.assign(X, { openHelp });
/* the family may already be on screen by the time this file has loaded */
if (FT.tree) FT.refreshUi();
})();
