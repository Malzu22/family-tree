/* The phone's own way around the tree: a bar at the bottom with the five things people use, right under the thumb;
   zoom buttons floating over the picture; a small map of a very wide family; sheets that slide away with a finger;
   and the phone's Back button closing whatever is open instead of leaving the site.
   The buttons here press the page's own buttons, so there is only one of everything. */
(() => {
'use strict';
const FT = window.FT, LNG = window.FTLang, X = window.FTX, el = X.el, P = X.P, $ = id => document.getElementById(id), root = document.documentElement;
const small = matchMedia('(max-width:760px),(max-height:520px) and (pointer:coarse),(max-width:1100px) and (pointer:coarse)'), work = document.querySelector('.work'), viewport = $('viewport'), panel = $('panel');
const isPhone = () => small.matches;

/* ---------- drawings for the bar, in one gold line ---------- */
const ic = d => '<svg viewBox="0 0 28 28" width="28" height="28" aria-hidden="true"><g fill="none" stroke="url(#ph-gold)" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">' + d + '</g></svg>';
const ICON = {
  all: ic('<ellipse cx="9" cy="14" rx="6.6" ry="7.4"/><ellipse cx="19" cy="14" rx="6.6" ry="7.4"/>'),
  home: ic('<ellipse cx="14" cy="14" rx="10.6" ry="10.6"/><path d="M14 19.6v-5.2M9 17.4v-1.2a1.8 1.8 0 0 1 1.800-1.800h6.4a1.800 1.800 0 0 1 1.800 1.800v1.200M14 14.400v-2.600"/><circle cx="14" cy="9.600" r="1.900"/>'),
  find: ic('<circle cx="12.4" cy="12.4" r="7.4"/><path d="M18 18l5.600 5.600"/>'),
  edit: ic('<path d="M5 23l1.300-5.400L18.200 5.700a2.300 2.300 0 0 1 3.300 0l.8.8a2.300 2.300 0 0 1 0 3.300L10.400 21.700 5 23zM16 8l4 4"/>'),
  done: ic('<path d="M5.500 14.800l5.700 5.700L22.800 8.300"/>'),
  more: ic('<path d="M14 3.600l2.200 6.200 5.900-2.900-2.900 5.900 6.200 2.200-6.200 2.200 2.900 5.900-5.900-2.900L14 26.400l-2.200-6.200-5.900 2.900 2.900-5.900L2.600 15l6.200-2.200-2.900-5.900 5.900 2.900z" transform="translate(0 -1)"/>'),
  me: ic('<circle cx="14" cy="10.200" r="4.600"/><path d="M5.200 23.600c1.200-4.600 4.600-6.800 8.800-6.800s7.600 2.200 8.800 6.800"/>'),
  undo: ic('<path d="M9.500 6.500L4.800 11.200l4.700 4.700M5.200 11.200h11.300a6 6 0 0 1 0 12H12"/>')
};
document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs><linearGradient id="ph-gold" gradientUnits="userSpaceOnUse" x1="4" y1="2" x2="24" y2="26"><stop offset="0" stop-color="#fff0c0"/><stop offset=".45" stop-color="#e3b75c"/><stop offset="1" stop-color="#b07a24"/></linearGradient></defs></svg>');

/* ---------- the bar ---------- */
const item = (k, fn) => { const b = el('button', { class: 'dk', type: 'button', 'data-k2': k, onclick: fn }), i = el('span', { class: 'dk-i' }), t = el('span', { class: 'dk-t', keep: true }); i.innerHTML = ICON[k] || ''; b.append(i, t); return b; };
const press = id => { const b = $(id); if (b && !b.disabled) b.click(); };
const D = {
  view: item('all', () => press($('all-btn') && !$('all-btn').hidden ? 'all-btn' : 'home-tree')),
  find: item('find', () => press('find-btn')), edit: item('edit', () => press('quick-btn')), more: item('more', () => press('more')), me: item('me', () => press('acct'))
};
const dock = el('nav', { class: 'dock', 'aria-label': P('Main buttons', 'الأزرار الرئيسية') }, D.view, D.find, D.edit, D.more, D.me); document.body.append(dock);
/* the top line: the star, the name of this family (tap it for the others), and Undo when there is something to undo */
const headName = el('span', { class: 'ph-name', keep: true, dir: 'auto' }), headB = el('button', { class: 'ph-head', type: 'button', onclick: () => trees() });
headB.innerHTML = '<img src="art/star.webp?v=62" alt="" width="38" height="38">'; const headT = el('span', { class: 'ph-lines' }, headName); headB.append(headT);
headB.insertAdjacentHTML('beforeend', '<svg class="ph-chev" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.500 6L8 10.500 12.500 6" fill="none" stroke="#e3b75c" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round"/></svg>');
const undoB = el('button', { class: 'ph-undo', type: 'button', onclick: () => press('undo') }); undoB.innerHTML = ICON.undo;
document.querySelector('.bar').prepend(headB); document.querySelector('.bar').append(undoB);

/* the families, one tap from the name on top */
function trees() {
  if (!FT.tree) return;
  X.show(() => P('Family trees', 'أشجار العائلة'), box => {
    const go = id => { X.dlg.close(); if (FT.treeId !== id) FT.showTree(id); }, here = P('You are here', 'أنت هنا');
    const row = (id, name) => { const b = el('button', { class: 'rowb', type: 'button', onclick: () => go(id) }, el('span', { class: 'main', keep: true, dir: 'auto', text: name })); if (FT.treeId === id) b.append(el('small', { text: here })); box.append(b); };
    const list = FT.treeList(); box.classList.add('ph-trees');
    if (list.length > 1) row(FT.ALL, P('The whole family', 'العائلة كلها'));
    list.forEach(t => row(t.id, (LNG.ar && t.titleAr) || t.title));
    if (!FT.isPair()) box.append(el('button', { class: 'rowb', type: 'button', onclick: () => { X.dlg.close(); FT.setLayoutPick(FT.layoutPick === 'gen' ? 'tree' : 'gen'); } }, el('span', { class: 'main', text: FT.layoutPick === 'gen' ? P('Show as one wide tree', 'اعرضها كشجرة واحدة عريضة') : P('Show by generation', 'اعرضها حسب الأجيال') })));
  });
}

function sync() {
  const t = FT.tree, all = $('all-btn'), home = $('home-tree'), quick = $('quick-btn'), set = (b, text, icon) => { b.querySelector('.dk-t').textContent = text; b.setAttribute('aria-label', text); if (icon && b.dataset.ic !== icon) { b.dataset.ic = icon; b.querySelector('.dk-i').innerHTML = ICON[icon]; } };
  const toAll = all && !all.hidden, toHome = home && !home.hidden;
  D.view.hidden = !t || (!toAll && !toHome); if (toAll) set(D.view, P('Everyone', 'الجميع'), 'all'); else set(D.view, P('Our tree', 'شجرتنا'), 'home');
  D.find.disabled = !t; set(D.find, P('Find', 'بحث')); D.edit.hidden = !quick || quick.hidden; set(D.edit, FT.quick ? P('Done', 'تم') : P('Edit', 'تعديل'), FT.quick ? 'done' : 'edit'); D.edit.classList.toggle('on', !!FT.quick); D.edit.setAttribute('aria-pressed', FT.quick ? 'true' : 'false');
  D.more.disabled = !t; set(D.more, P('More', 'المزيد'));
  const badge = $('more').querySelector('.badge'); let b2 = D.more.querySelector('.badge'); if (badge) { if (!b2) { b2 = el('span', { class: 'badge', keep: true }); D.more.append(b2); } b2.textContent = badge.textContent; } else if (b2) b2.remove();
  const mine = FT.myProfile && FT.myProfile(), ph = mine && FT.photos[mine]; set(D.me, FT.me ? P('Me', 'أنا') : P('Sign in', 'دخول'));
  const face = ph && ph.data; if (face) { if (D.me.dataset.face !== mine + ph.at) { const p = t && t.people[mine]; D.me.dataset.face = mine + ph.at; D.me.querySelector('.dk-i').replaceChildren(el('img', { class: 'dk-face', src: face, alt: '', style: p ? 'object-position:' + Math.round((p.fx == null ? .5 : p.fx) * 100) + '% ' + Math.round((p.fy == null ? .3 : p.fy) * 100) + '%' : '' })); } }
  else if (D.me.dataset.face) { delete D.me.dataset.face; D.me.querySelector('.dk-i').innerHTML = ICON.me; }
  const now = t && FT.treeList().find(q => q.id === FT.treeId), name = t ? (LNG.ar && t.titleAr) || t.title : (now && now.title) || P('Family tree', 'شجرة العائلة'); headName.textContent = name;
  headB.setAttribute('aria-label', name + '. ' + P('Choose another family tree', 'اختر شجرة أخرى'));
  const un = $('undo'); undoB.hidden = !un || un.disabled || un.hidden; undoB.setAttribute('aria-label', P('Undo', 'تراجع'));
  dock.style.setProperty('--n', [...dock.children].filter(b => !b.hidden).length);
}
let soon = 0; const syncSoon = () => { if (!soon) soon = requestAnimationFrame(() => { soon = 0; sync(); }); };
new MutationObserver(syncSoon).observe(document.querySelector('.tools'), { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'disabled'], characterData: true });
['ui', 'lang', 'turn', 'painted'].forEach(k => FT.on(k, syncSoon));
/* the sign-in page stands alone: no bar under it */
const gate = $('gate'), gateSoon = () => root.classList.toggle('has-gate', !!gate && !gate.hidden); if (gate) new MutationObserver(gateSoon).observe(gate, { attributes: true, attributeFilter: ['hidden'] }); gateSoon();

/* ---------- where things live: on a phone the status line sits under the family's name and zoom floats over the tree ---------- */
const zoomBox = document.querySelector('.zoom'), zoomHome = document.createComment('zoom'), statusP = $('status'), statusHome = document.createComment('status'); zoomBox.before(zoomHome); statusP.before(statusHome);
function place() {
  const on = isPhone(); root.classList.toggle('ph', on);
  if (on && zoomBox.parentNode !== work) { work.append(zoomBox); headT.append(statusP); } else if (!on && zoomBox.parentNode === work) { zoomHome.after(zoomBox); statusHome.after(statusP); }
  sync(); mapSoon();
}
small.addEventListener('change', place);

/* ---------- a small map of a wide tree: where you are in it, and a finger on it takes you there ---------- */
const mapB = el('div', { class: 'mini', 'aria-hidden': 'true' }), mapC = document.createElement('canvas'), mapF = el('i', { class: 'mini-f' }); mapB.append(mapC, mapF); mapB.hidden = true; work.append(mapB);
let mapKey = '', mapT = 0, dim = 0;
function mapDraw() {
  const V = FT.view; if (!V.painted || !V.L || V.cv.width < 20) return;
  const L = V.L, key = [V.cv.width, V.cv.height, L.W, L.H, mapStamp].join(); if (key === mapKey) return; mapKey = key;
  const lim = isPhone() ? Math.min(innerWidth - 104, 300) : 340, r = L.W / L.H, w = r > 1.6 ? lim : Math.round(118 * r), h = Math.round(w / r), k = Math.min(2, devicePixelRatio || 1);
  mapB.style.width = w + 'px'; mapB.style.height = h + 'px'; mapC.width = w * k; mapC.height = h * k;
  /* shrunk in steps, so faces stay faces and not dots */
  let src = V.cv, sw = V.cv.width, sh = V.cv.height; while (sw > w * k * 2.2) { const a = document.createElement('canvas'); a.width = Math.max(1, sw >> 1); a.height = Math.max(1, sh >> 1); const c = a.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, a.width, a.height); src = a; sw = a.width; sh = a.height; }
  const c = mapC.getContext('2d'); c.imageSmoothingQuality = 'high'; c.filter = 'brightness(1.25)'; c.drawImage(src, 0, 0, mapC.width, mapC.height);
}
let mapStamp = 0, mapRaf = 0;
function mapPlace() {
  mapRaf = 0; const V = FT.view, L = V.L; if (!FT.tree || !L || V.stage.hidden) { mapB.hidden = true; return; }
  const W = L.W * V.zoom, H = L.H * V.zoom, vw = viewport.clientWidth, vh = viewport.clientHeight, big = (W > vw * 2.9 || H > vh * 2.6) && !FT.selected && vh > 260;
  mapB.hidden = !big; if (!big) return; mapDraw();
  const s = V.stage.getBoundingClientRect(), v = viewport.getBoundingClientRect(), x0 = Math.max(0, (v.left - s.left) / s.width), y0 = Math.max(0, (v.top - s.top) / s.height), x1 = Math.min(1, (v.right - s.left) / s.width), y1 = Math.min(1, (v.bottom - s.top) / s.height);
  Object.assign(mapF.style, { left: x0 * 100 + '%', top: y0 * 100 + '%', width: Math.max(0, x1 - x0) * 100 + '%', height: Math.max(0, y1 - y0) * 100 + '%' });
  mapB.classList.add('live'); clearTimeout(dim); dim = setTimeout(() => mapB.classList.remove('live'), 2600);
}
const mapSoon = () => { if (!mapRaf) mapRaf = requestAnimationFrame(mapPlace); };
FT.on('painted', () => { clearTimeout(mapT); mapT = setTimeout(() => { mapStamp++; mapSoon(); }, 220); }); FT.on('panel', mapSoon);
viewport.addEventListener('scroll', mapSoon, { passive: true }); addEventListener('resize', mapSoon);
const goMap = e => { const r = mapB.getBoundingClientRect(), V = FT.view, s = V.stage; viewport.scrollLeft = s.offsetLeft + (e.clientX - r.left) / r.width * s.offsetWidth - viewport.clientWidth / 2; viewport.scrollTop = s.offsetTop + (e.clientY - r.top) / r.height * s.offsetHeight - viewport.clientHeight / 2; };
mapB.addEventListener('pointerdown', e => { e.preventDefault(); mapB.setPointerCapture(e.pointerId); mapB.classList.add('held'); goMap(e); });
mapB.addEventListener('pointermove', e => { if (mapB.classList.contains('held')) goMap(e); });
['pointerup', 'pointercancel'].forEach(k => mapB.addEventListener(k, () => mapB.classList.remove('held')));

/* ---------- the sheet: pull the handle down to close it, up to make it tall ---------- */
const grab = el('div', { class: 'grab', 'aria-hidden': 'true' }); panel.prepend(grab);
(() => {
  let d = null; const start = e => { if (!isPhone() || innerWidth > 760 || (e.pointerType === 'mouse' && e.button)) return; if (e.target.closest('button,input,a,select,textarea')) return; d = { y: e.clientY, t: Date.now(), dy: 0 }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = e => { if (!d) return; d.dy = e.clientY - d.y; panel.style.transition = 'none'; panel.style.transform = 'translateY(' + (d.dy > 0 ? d.dy : d.dy * .25) + 'px)'; };
  const stop = () => { if (!d) return; const { dy, t } = d, fast = Math.abs(dy) / Math.max(1, Date.now() - t) > .55; d = null; panel.style.transition = ''; panel.style.transform = '';
    if (dy < -36) root.classList.add('sheet-tall'); else if (dy > 90 || (dy > 30 && fast)) { if (root.classList.contains('sheet-tall') && !fast) root.classList.remove('sheet-tall'); else FT.closePanel(); } };
  [grab, panel.querySelector('.panel-head')].forEach(h => { h.addEventListener('pointerdown', start); h.addEventListener('pointermove', move); h.addEventListener('pointerup', stop); h.addEventListener('pointercancel', stop); });
})();
FT.on('panel', id => { root.classList.toggle('has-panel', !!id); if (!id) root.classList.remove('sheet-tall', 'typing'); });
/* while someone types, the sheet takes more of the screen and stays above the keyboard */
document.addEventListener('focusin', e => { if (isPhone() && panel.contains(e.target) && e.target.matches('input:not([type=checkbox]):not([type=range]):not([type=file]),textarea')) root.classList.add('typing'); });
document.addEventListener('focusout', () => setTimeout(() => { const a = document.activeElement; if (!a || !panel.contains(a) || !a.matches('input,textarea')) root.classList.remove('typing'); }, 60));
if (window.visualViewport) { const kb = () => { const h = Math.max(0, innerHeight - visualViewport.height - visualViewport.offsetTop); root.style.setProperty('--kb', (visualViewport.scale > 1.02 || h < 90 ? 0 : Math.round(h)) + 'px'); }; visualViewport.addEventListener('resize', kb); visualViewport.addEventListener('scroll', kb); }

/* ---------- the phone's Back button closes what is open ---------- */
(() => {
  const top = () => { const s = document.querySelector('.show'); if (s) return () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); const d = [...document.querySelectorAll('dialog[open]')].pop(); if (d) return () => d.close(); if (FT.selected) return () => { const b = $('p-back'); if (b && !b.hidden) b.click(); else FT.closePanel(); }; return null; };
  let pushed = false, mute = false;
  const look = () => {
    if (!matchMedia('(pointer:coarse)').matches) return; const open = !!top();
    if (open && !pushed) { pushed = true; try { history.pushState({ ftOpen: 1 }, ''); } catch (e) { pushed = false; } }
    else if (!open && pushed) { pushed = false; mute = true; try { history.back(); } catch (e) { mute = false; } setTimeout(() => { mute = false; }, 500); }
  };
  let t = 0; const later = () => { clearTimeout(t); t = setTimeout(look, 90); };
  new MutationObserver(later).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] }); FT.on('panel', later);
  addEventListener('popstate', () => { if (mute) { mute = false; return; } if (!pushed) return; pushed = false; const f = top(); if (f) f(); later(); });
})();

/* ---------- on the home screen like any other app ---------- */
const app = matchMedia('(display-mode:standalone)').matches || navigator.standalone === true, trial = /\/next\//.test(location.pathname); let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; });
function install() {
  if (ask) { const a = ask; ask = null; a.prompt(); return; }
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  X.show(() => P('Put it on your home screen', 'ضعها على شاشتك الرئيسية'), box => {
    const steps = ios ? [P('Open this page in Safari.', 'افتح هذه الصفحة في سفاري.'), P('Tap the Share button (the square with an arrow).', 'اضغط زر المشاركة (المربع الذي فيه سهم).'), P('Choose “Add to Home Screen”, then Add.', 'اختر «إضافة إلى الشاشة الرئيسية» ثم «إضافة».')]
      : [P('Open this page in Chrome.', 'افتح هذه الصفحة في كروم.'), P('Tap the three dots at the top.', 'اضغط النقاط الثلاث في الأعلى.'), P('Choose “Add to Home screen”.', 'اختر «إضافة إلى الشاشة الرئيسية».')];
    box.append(el('img', { src: 'art/app-192.png?v=62', alt: '', class: 'ph-app', width: 96, height: 96 }), el('ol', { class: 'help-steps' }, ...steps.map(s => el('li', { text: s }))));
  });
}
const addRow = () => { const m = $('x-menu'); if (!m || $('x-app') || app || trial || !isPhone()) return; const f = $('x-film'), b = el('button', { class: 'rowb', id: 'x-app', type: 'button', onclick: install }, el('span', { class: 'main', text: P('Put it on your home screen', 'ضعها على شاشتك الرئيسية') })); if (f) f.after(b); else m.append(b); };
FT.on('panel', id => { if (id === '#more') setTimeout(addRow, 0); });

window.FTP = { sync, trees, install, map: mapSoon };
place();
})();
