/* Family tree site. Built by build.py: the drawing and layout code, then the parts that talk to the database. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const LNG = window.FTLang, KIN = window.FTKin;
const SG = 34, CG = 30, VG = 104, PADX = 70, TITLE_H = 134; let PADT = 54, PADB = 86;
const CARD = { w: 150, h: 172 }, FEAT = { w: 228, h: 262 };
const FD = '"Cinzel","Amiri","Trajan Pro",Georgia,serif';
const FS = '"Cormorant Garamond","Amiri","Palatino Linotype",Palatino,Georgia,serif';
const HINT = 'Tap a picture to see that person.';
const LS = 'family-tree-local-v1';
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const GOLD = ['#fff3c4', '#e4be67', '#8f6722', '#f3d887', '#b08130', '#f8e7ae'], GOLD_INK = ['#fff6d0', '#ecc977', '#b98b36'];
const GOLD_DUST = ['#ffe9a8', '#f0c460', '#d39a35', '#fff6d8', '#b8791f'];
const warm = o => Object.assign({ metal: GOLD, ink: GOLD_INK, a: '236,201,119', halo: '245,196,96', name: '#f7efdc', ghost: '#ab9c7d', role: '#d2b26c', dust: GOLD_DUST, line: '#e6c26d', leaf: ['#f0d184', '#c8993f'] }, o);
const THEMES = {
  onyx: warm({ title: 'Black and gold', bg: '#050406', glow: '150,102,30', plate: ['#232c57', '#141a38', '#0b0f24'], tail: '#0b1026', fold: '#03050d' }),
  midnight: warm({ title: 'Midnight blue and gold', bg: '#050a1e', glow: '44,80,170', plate: ['#1b1b21', '#0e0e12', '#050507'], tail: '#0a0a0e', fold: '#000000' }),
  emerald: warm({ title: 'Emerald and gold', bg: '#03120c', glow: '26,124,80', plate: ['#124634', '#0b2e22', '#061b14'], tail: '#082119', fold: '#020a07' }),
  burgundy: warm({ title: 'Burgundy and gold', bg: '#13040a', glow: '156,38,62', plate: ['#521225', '#330b17', '#1c060d'], tail: '#26080f', fold: '#0b0205' }),
  silver: { title: 'Black and silver', bg: '#050506', glow: '96,108,130', plate: ['#272b34', '#15181e', '#0b0c10'], tail: '#101217', fold: '#030304',
    metal: ['#ffffff', '#cfd5de', '#6f7682', '#e6eaf0', '#8d95a1', '#f4f6f9'], ink: ['#ffffff', '#d5dbe4', '#8f97a3'], a: '214,221,232', halo: '190,205,230',
    name: '#f2f4f8', ghost: '#9aa0ab', role: '#bfc6d2', dust: ['#ffffff', '#d5dbe4', '#aab2bf', '#eef1f6', '#8a93a1'], line: '#d5dbe4', leaf: ['#e3e8ef', '#a2abb8'] }
};
let T = THEMES.onyx;
const A = alpha => 'rgba(' + T.a + ',' + alpha + ')';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mctx = document.createElement('canvas').getContext('2d');
let cv = $('cv'); const stage = $('stage'), hits = $('hits'), viewport = $('viewport'), panel = $('panel');

/* ---------- state ---------- */
let tree = null, photos = {}, L = null, zoom = 1, zoomMode = 'fit', selected = null, undo = [];
let quickMode = false;   /* edit mode, see setQuick */
let saveTimer = 0, saving = false, raf = 0, statusTimer = 0, armed = false, drag = null;
let lastBox = '', album = { id: null, items: [], loading: false }, viewing = -1, pendingBackup = null, geo = null;
let be = null, me = null, site, myMember, members = {}, secret = null, role = 'loading', wantGate = false, newAccount = false;
let rMeta, rPeople, base = null, shotUrl = '', nameTimer = 0, waitTimer = 0, waited = false, settingUp = false;
const subs = {}, fetching = {};
const PROFILE = ['name', 'ar', 'nick', 'role', 'born', 'place', 'city', 'note', 'wed', 'pet', 'fx', 'fy', 'z', 'photoAt', 'owner', 'selfLock', 'adminLock', 'g', 'stops', 'friend', 'dead', 'died', 'by', 'other', 'twin'];

/* ---------- where the data lives ----------
   Both backends speak the same small language: watch a document or a collection, commit a batch of writes,
   fetch a photo, list or add album photos. The real one is Firebase. The local one keeps everything in this
   browser and applies the same permission rules as firestore.rules, so the site can be tried before it is connected. */
function FirebaseBackend(cfg) {
  firebase.initializeApp(cfg);
  const auth = firebase.auth(), fs = firebase.firestore();
  fs.enablePersistence({ synchronizeTabs: true }).catch(() => {});
  const who = u => u ? { uid: u.uid, name: u.displayName || '', email: u.email || '' } : null;
  return {
    demo: false,
    onUser: cb => auth.onAuthStateChanged(u => cb(who(u))),
    google: () => auth.signInWithPopup(new firebase.auth.GoogleAuthProvider()),
    emailIn: (e, p) => auth.signInWithEmailAndPassword(e, p),
    emailUp: (n, e, p) => auth.createUserWithEmailAndPassword(e, p).then(c => c.user.updateProfile({ displayName: n })),
    reset: e => auth.sendPasswordResetEmail(e),
    out: () => auth.signOut(),
    watchDoc: (path, cb, err) => fs.doc(path).onSnapshot(s => cb(s.exists ? s.data() : null), err),
    watchCol: (path, cb, err) => fs.collection(path).onSnapshot(s => { const o = {}; s.forEach(d => { o[d.id] = d.data(); }); cb(o); }, err),
    commit(ops) { const b = fs.batch(); ops.forEach(o => { if (o.op === 'del') b.delete(fs.doc(o.path)); else if (o.op === 'merge') b.set(fs.doc(o.path), o.data, { merge: true }); else b.set(fs.doc(o.path), o.data); }); return b.commit(); },
    get: path => fs.doc(path).get().then(s => s.exists ? s.data() : null),
    getPhoto(id, at) {
      const ref = fs.doc('photos/' + id);
      return ref.get({ source: 'cache' }).then(s => s.exists && s.data().at === at ? s.data() : Promise.reject(new Error('stale')))
        .catch(() => ref.get().then(s => s.exists ? s.data() : null));
    },
    list: path => fs.collection(path).get().then(s => s.docs.map(d => Object.assign({ id: d.id }, d.data()))),
    add: (path, data) => fs.collection(path).add(data).then(r => r.id)
  };
}
function LocalBackend() {
  const KEY = 'family-tree-demo-v2';
  let S = null; try { S = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  if (!S || !S.docs) S = { docs: {}, user: null };
  const D = S.docs, watchers = new Set(), userCbs = [];
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} };
  const copy = v => v == null ? null : JSON.parse(JSON.stringify(v));
  const uidNow = () => S.user ? S.user.uid : null;
  const admin = u => !!(u && D['config/site'] && D['config/site'].adminUid === u);
  const barred = u => { const s0 = D['config/site'] || {}; return !!u && Array.isArray(s0.banned) && s0.banned.includes(u); };
  const member = u => !!(u && D['members/' + u] && D['members/' + u].pending !== true && !barred(u));
  const reads = path => {
    const u = uidNow(), c = path.split('/')[0];
    if (path === 'config/site') return true;
    if (path === 'config/secret') return admin(u);
    if (c === 'members') return admin(u) || member(u) || path === 'members/' + u;
    return admin(u) || member(u) || !!(D['config/site'] && D['config/site'].publicView);
  };
  /* the same rules as firestore.rules, in the same order */
  function may(o, u, batch) {
    const after = path => { const b = (batch || []).filter(x => x.path === path).pop(); return b ? (b.op === 'del' ? null : b.data) : D[path] || null; };
    const seg = o.path.split('/'), col = seg[0], id = seg[1], old = D[o.path] || null, data = o.data || {}, del = o.op === 'del';
    const S0 = D['config/site'] || {}, locked = !!(D['meta/tree'] && D['meta/tree'].locked), inn = member(u);
    const pm = (k, d) => { const q = S0.perms || {}; return typeof q[k] === 'boolean' ? q[k] : d; };
    const shapeOk = pm('shape', false) && !locked, othersOk = (pm('others', false) || pm('shape', false)) && !locked, mine = pid => pid === 'm_' + u;
    const famOk = pm('family', true) && !locked;
    const edit = (p, pid) => admin(u) || (inn && !!p && !p.adminLock && ((p.owner === u && (pm('own', true) || mine(pid))) || (!p.selfLock && othersOk) || (p.by === u && !p.owner && famOk)));
    /* a relative adding their own husband or wife and children: only their own entry and their spouse's change */
    const famEdit = () => {
      const ed = data.editor || '', mate = data.editorMate || '', L0 = (old && old.links) || {}, L1 = data.links || {};
      if (!famOk || !old || !ed || !D['people/' + ed] || D['people/' + ed].owner !== u) return false;
      if (!changed().every(k => ['links', 'editor', 'editorMate'].includes(k))) return false;
      if (Object.keys(L0).some(k => !(k in L1))) return false;
      const ch = Object.keys(L0).filter(k => JSON.stringify(L0[k]) !== JSON.stringify(L1[k]));
      if (!ch.every(k => k === ed || (mate && k === mate))) return false;
      return !mate || (L1[ed] && L1[ed].partner === mate) || (L1[mate] && L1[mate].partner === ed);
    };
    const changed = () => { const a = old || {}; return Array.from(new Set(Object.keys(a).concat(Object.keys(data)))).filter(k => JSON.stringify(a[k]) !== JSON.stringify(data[k])); };
    const only = list => changed().every(k => list.includes(k)), any = list => changed().some(k => list.includes(k));
    if (o.path === 'config/site') return !del && (old ? admin(u) && data.adminUid === old.adminUid : !!u && data.adminUid === u);
    if (o.path === 'config/secret') return admin(u);
    if (col === 'members') {
      if (del) return admin(u) || u === id;
      if (!old) return u === id && (admin(u) || (!barred(u) && !!D['config/secret'] && String(data.code || '').length >= 4 && data.code === D['config/secret'].code && (data.pending === true || S0.approve === false)));
      return admin(u) || (u === id && only(['name', 'log', 'closed', 'suggest', 'posts', 'comments', 'stories', 'recipes'])
        && (!any(['posts', 'comments']) || pm('news', true)) && (!any(['stories']) || pm('stories', true)) && (!any(['recipes']) || pm('recipes', true)));
    }
    if (col === 'meta') { if (del) return admin(u); return admin(u) || (inn && shapeOk && !data.locked && (id !== 'tree' || !!old)) || (inn && famEdit()); }
    if (col === 'people') {
      if (admin(u)) return true;
      if (!inn) return false;
      if (del) return !!old && !old.adminLock && ((shapeOk && (!old.owner || old.owner === u)) || mine(id));
      if (!old) return !data.adminLock && ((shapeOk && (!data.owner || data.owner === u)) || (mine(id) && data.owner === u) || (famOk && data.by === u && !data.owner));
      if (old.adminLock) return false;
      const was = old.owner || null, now = data.owner || null;
      if (!was && now === u && only(['owner'])) return true;
      if (was === u && only(['owner', 'selfLock']) && (now === u || now === null)) return true;
      const ph = after('photos/' + id), picked = was === u && !!ph && !!ph.sid && ph.at === data.photoAt;
      return edit(old, id) && !!data.adminLock === !!old.adminLock && now === was && (!!data.selfLock === !!old.selfLock || was === u) && (pm('photos', false) || !any(['photoAt', 'fx', 'fy', 'z']) || picked);
    }
    if (col === 'photos') {
      const P0 = D['people/' + id], full = admin(u) || (pm('photos', false) && edit(P0, id)), own = inn && !!P0 && P0.owner === u && !P0.adminLock;
      if (seg.length === 2) {
        if (full) return true;
        const saved = !del && typeof data.sid === 'string' && data.sid ? D['photos/' + id + '/saved/' + data.sid] : null;
        return own && !del && Object.keys(data).every(k => ['data', 'at', 'sid'].includes(k)) && !!saved && saved.data === data.data;
      }
      if (seg.length === 4 && seg[2] === 'saved') return full || (own && !!old && !del && only(['fx', 'fy', 'z']));
      return false;
    }
    if (col === 'albums') return edit(D['people/' + id], id);
    return false;
  }
  const fire = () => setTimeout(() => Array.from(watchers).forEach(w => w()), 0);
  const tellUser = () => userCbs.forEach(cb => cb(copy(S.user)));
  const signIn = (email, name) => {
    const e = String(email).trim().toLowerCase();
    S.user = { uid: 'u' + e.replace(/[^a-z0-9]/g, ''), name: name || '', email: e }; keep(); tellUser(); fire(); return Promise.resolve();
  };
  const watch = (allowed, read, cb, err) => {
    let last;
    const w = () => {
      if (!allowed()) { watchers.delete(w); if (err) err({ code: 'permission-denied' }); return; }
      const v = JSON.stringify(read()); if (v !== last) { last = v; cb(JSON.parse(v)); }
    };
    watchers.add(w); setTimeout(w, 0); return () => watchers.delete(w);
  };
  const under = col => { const o = {}, n = col.split('/').length; Object.keys(D).forEach(k => { const s = k.split('/'); if (s.length === n + 1 && k.indexOf(col + '/') === 0) o[s[n]] = D[k]; }); return o; };
  return {
    demo: true,
    onUser(cb) { userCbs.push(cb); setTimeout(() => cb(copy(S.user)), 0); },
    google: () => signIn('you@example.com', 'You'),
    emailIn: e => signIn(e, ''), emailUp: (n, e) => signIn(e, n),
    reset: () => Promise.resolve(),
    out() { S.user = null; keep(); tellUser(); fire(); return Promise.resolve(); },
    watchDoc: (path, cb, err) => watch(() => reads(path), () => D[path] || null, cb, err),
    watchCol: (col, cb, err) => watch(() => reads(col + '/x'), () => under(col), cb, err),
    commit(ops) {
      const u = uidNow();
      /* a merge keeps the fields it does not name, so the rules see the whole document it would leave behind */
      ops = ops.map(o => o.op === 'merge' ? { op: 'set', path: o.path, data: Object.assign({}, D[o.path] || {}, o.data) } : o);
      if (!ops.every(o => may(o, u, ops))) return Promise.reject({ code: 'permission-denied' });
      ops.forEach(o => { if (o.op === 'del') delete D[o.path]; else D[o.path] = copy(o.data); });
      keep(); fire(); return Promise.resolve();
    },
    getPhoto: id => Promise.resolve(reads('photos/' + id) ? copy(D['photos/' + id]) : null),
    get: path => reads(path) ? Promise.resolve(copy(D[path] || null)) : Promise.reject({ code: 'permission-denied' }),
    list: col => Promise.resolve(reads(col + '/x') ? Object.keys(under(col)).map(id => Object.assign({ id }, copy(D[col + '/' + id]))) : []),
    add(col, data) { const id = newId(), path = col + '/' + id; if (!may({ op: 'set', path, data }, uidNow())) return Promise.reject({ code: 'permission-denied' }); D[path] = copy(data); keep(); return Promise.resolve(id); }
  };
}

/* ---------- who may do what (the page only offers what the rules will accept) ---------- */
/* what the admin lets relatives do; anything the admin has not set yet uses these (the same defaults as firestore.rules) */
const PERM = { own: true, family: true, others: false, shape: false, news: true, stories: true, recipes: true, photos: false };
const perm = k => { const q = site && site.perms; return q && typeof q[k] === 'boolean' ? q[k] : PERM[k]; };
const needApproval = () => !(site && site.approve === false);
const barred = () => !!(me && site && Array.isArray(site.banned) && site.banned.includes(me.uid));
const waiting = () => Object.keys(members).filter(u => members[u] && members[u].pending === true);
const isAdmin = () => role === 'admin';
const isIn = () => role === 'admin' || role === 'member';
const canRead = () => isIn() || role === 'viewer';
const canShape = () => !!tree && !viewAll() && (role === 'admin' || (role === 'member' && perm('shape') && !tree.locked));
/* in the views that put families together (the whole family, two families side by side) the admin can still add
   relatives: each one is added on the tree that person belongs to, and closing their panel comes back here */
const routing = () => viewAll() && !!tree && role === 'admin';
const canEdit = id => { const p = tree && tree.people[id]; return !!p && (role === 'admin' || (role === 'member' && !p.adminLock
  && ((p.owner === me.uid && perm('own')) || (!p.selfLock && (perm('others') || perm('shape')) && !tree.locked)
      /* someone a relative added to their own family stays theirs to fill in until that person claims the profile */
      || (p.by === me.uid && !p.owner && perm('family') && !tree.locked)))); };
/* the frame photo: the admin, or a relative who may edit this profile when the admin lets relatives change pictures */
const photoOk = id => !!tree && !!tree.people[id] && (role === 'admin' || (canEdit(id) && perm('photos')));
const canRemove = id => { const p = tree.people[id]; return role === 'admin' || (role === 'member' && perm('shape') && !tree.locked && !p.adminLock && (!p.owner || p.owner === me.uid)); };
const myProfile = () => me && tree ? findKey(p => p.owner === me.uid) : null;
/* a relative's own profile and their husband or wife: the people they may add a spouse and children to */
const mineAndMate = () => { const m = myProfile(); if (!m) return []; const p = tree.people[m], mate = p.isPartner ? primaryOf(m) : p.partner; return [m].concat(mate ? [mate] : []); };
const canFamily = id => role === 'member' && perm('family') && !!tree && !viewAll() && !tree.locked && mineAndMate().includes(id) && !(mirrorOn && mirrored.has(id));
const myName = () => (myMember && myMember.name) || (me && (me.name || me.email.split('@')[0])) || '';
const nameOf = uid => (members[uid] && members[uid].name) || 'a relative';
const deny = () => status(isIn() ? 'That part is locked.' : 'Sign in and join the family to change things.', true);
const hint = () => quickMode ? 'Edit mode: tap a person to add family next to them.' : isIn() || !me ? HINT : 'Looking only. Sign in to add or change things.';
function computeRole() {
  if (site === undefined) return 'loading';
  if (site === null) return me ? 'setup' : 'out';
  if (me && site.adminUid === me.uid) return 'admin';
  if (me && barred()) return 'barred';
  if (me && myMember === undefined) return 'loading';
  if (me && myMember && myMember.pending === true) return 'waiting';
  if (me && myMember) return 'member';
  if (site.publicView) return 'viewer';
  return me ? 'join' : 'out';
}

/* ---------- the tree as documents: one for its shape, one per person ---------- */
function metaOf(t) {
  const links = {}; let featured = null;
  Object.keys(t.people).forEach(id => { const p = t.people[id]; links[id] = Object.assign({ partner: p.partner, up: p.up, kids: p.kids, sibs: p.sibs }, p.partner2 ? { partner2: p.partner2 } : {}, p.half ? { half: true } : {}); if (p.featured) featured = id; });
  return Object.assign({ v: 1, title: t.title, titleAr: t.titleAr || '', theme: t.theme, details: t.details, busy: !!t.busy, moments: t.moments, rootId: t.rootId, featured, locked: !!t.locked, links }, t.anchor ? { anchor: t.anchor } : {});
}
const profileOf = p => PROFILE.reduce((o, k) => (o[k] = p[k], o), {});
function snap(t) {
  const people = {}; Object.keys(t.people).forEach(id => { people[id] = canon(profileOf(t.people[id])); });
  return { meta: canon(metaOf(t)), people };
}
function pickMeta() {
  if (rMetas === undefined) { rMeta = undefined; return; }
  if (isPairId(treeId) && !pairList().some(q => q.id === treeId)) treeId = 'tree';
  if (treeId !== 'tree' && treeId !== ALL && !isPairId(treeId) && !rMetas[treeId]) treeId = 'tree';
  rMeta = treeId === ALL ? mergedMeta() : isPairId(treeId) ? pairMeta(treeId) : rMetas[treeId] || null;
}
/* The whole family on one page: the main tree, with each in-law's own family tree joined on beside them.
   Their brothers and sisters (with their families) stand next to them; parents go above only for the couple at the top. */
function mergedMeta() {
  const main = rMetas && rMetas.tree; if (!main) return null;
  const links = JSON.parse(JSON.stringify(main.links || {})), blankL = () => ({ partner: null, up: null, kids: [], sibs: [] });
  const t = sanitize({ rootId: main.rootId, people: Object.keys(links).reduce((o, id) => (o[id] = Object.assign({}, links[id]), o), {}) });
  if (!t) return null;
  const root = main.rootId, rootMate = t.people[root] && t.people[root].partner;
  const sections = [], sides = [];
  Object.keys(rMetas).filter(k => k !== 'tree' && rMetas[k] && rMetas[k].links).forEach(k => {
    const T2 = rMetas[k], L2 = T2.links, a = T2.anchor, r2 = T2.rootId;
    if (!a || !t.people[a] || !L2[r2] || !(t.people[a].isPartner || a === root)) return;
    const copy = id => { if (links[id] || !L2[id]) return; const l = L2[id]; links[id] = { partner: l.partner || null, partner2: l.partner2 || null, half: !!l.half, up: null, kids: (l.kids || []).slice(), sibs: [] }; if (l.partner) copy(l.partner); if (l.partner2) copy(l.partner2); (l.kids || []).forEach(copy); };
    /* a wife's or a son-in-law's family: its own small tree underneath, off to the side, so ours stays in the middle */
    if (a !== root && a !== rootMate) {
      if (links[r2]) return;
      copy(r2); sections.push({ root: r2, anchor: a, title: T2.title || '', titleAr: T2.titleAr || '' });
      return;
    }
    const sibs = (L2[r2].kids || []).filter(x => x !== a && !links[x]);
    sibs.forEach(copy);
    sides.push({ anchor: a, title: T2.title || '', titleAr: T2.titleAr || '' });
    links[a] = links[a] || blankL(); links[a].sibs = (links[a].sibs || []).concat(sibs);
    if ((a === root || a === rootMate) && !links[a].up && !links[r2]) {
      const mate = L2[r2].partner && !links[L2[r2].partner] ? L2[r2].partner : null;
      links[r2] = { partner: mate, up: null, kids: [], sibs: [] }; if (mate) links[mate] = blankL(); links[a].up = r2;
      /* the grandparents' own brothers and sisters, kept beside them */
      [r2, mate].forEach(g => { if (!g || !L2[g]) return; const ss = (L2[g].sibs || []).filter(x => !links[x] && L2[x]); ss.forEach(copy); links[g].sibs = ss; });
    }
  });
  return { v: 1, title: 'The whole family', titleAr: 'العائلة كلها', theme: main.theme, details: main.details, busy: main.busy, moments: main.moments, locked: true, rootId: root, featured: main.featured, links, sections, sides };
}
/* Two families side by side: a couple in the middle with their children below, one family on the left and the
   other on the right, each with its parents above and its brothers and sisters (and their families) beside. */
const PAIR = '*pair:', isPairId = id => typeof id === 'string' && id.indexOf(PAIR) === 0;
/* where someone's parents and brothers and sisters are in a tree's links */
function famIn(L, p) {
  if (!L || !L[p]) return null;
  const par = Object.keys(L).find(k => L[k] && (L[k].kids || []).includes(p));
  if (par) return { up: par, sibs: L[par].kids.filter(x => x !== p && L[x]) };
  if (L[p].up && L[L[p].up]) return { up: L[p].up, sibs: (L[p].sibs || []).filter(x => L[x]) };
  return (L[p].sibs || []).some(x => L[x]) ? { up: null, sibs: L[p].sibs.filter(x => L[x]) } : null;
}
function pairList() {
  const M = rMetas && rMetas.tree && rMetas.tree.links; if (!M) return [];
  const out = [], seen = new Set(), short = t => String(t || '').replace(/\s*family\s*$/i, '').trim(), shortAr = t => String(t || '').replace(/^\s*عائلة\s*/, '').trim();
  /* the family on one side of the couple: a tree started for that person, or else ours if their parents are in it */
  const sideOf = p => { const k = Object.keys(rMetas).find(id => id !== 'tree' && rMetas[id] && rMetas[id].links && rMetas[id].anchor === p); return k || (famIn(M, p) ? 'tree' : null); };
  Object.keys(rMetas).filter(k => k !== 'tree' && rMetas[k] && rMetas[k].links && rMetas[k].anchor).forEach(k => {
    const a = rMetas[k].anchor, b = (M[a] && M[a].partner) || Object.keys(M).find(id => M[id] && M[id].partner === a);
    if (!b || !M[b]) return;
    const key = [a, b].sort().join('|'); if (seen.has(key)) return; seen.add(key);
    /* the one whose record names the other as husband or wife stands on the left */
    const left = M[a] && M[a].partner === b && !(M[b] && M[b].partner === a) ? a : b, right = left === a ? b : a;
    const lt = sideOf(left), rt = sideOf(right); if (!lt || !rt || lt === rt) return;
    const T1 = rMetas[lt], T2 = rMetas[rt], s1 = short(T1.title), s2 = short(T2.title), a1 = shortAr(T1.titleAr), a2 = shortAr(T2.titleAr);
    out.push({ id: PAIR + left + '|' + right, left, right, lt, rt,
      title: s1 && s2 && s1 !== T1.title && s2 !== T2.title ? s1 + ' & ' + s2 + ' Families' : (T1.title || 'Family Tree') + ' & ' + (T2.title || 'Family Tree'),
      titleAr: a1 && a2 ? 'عائلتا ' + a1 + ' و' + a2 : '',
      short: (s1 || T1.title) + ' & ' + (s2 || T2.title), shortAr: a1 && a2 ? a1 + ' و' + a2 : (s1 || T1.title) + ' & ' + (s2 || T2.title) });
  });
  return out;
}
function pairMeta(id) {
  const pr = pairList().find(q => q.id === id), main = rMetas && rMetas.tree; if (!pr || !main) return null;
  const M = main.links, links = {}, blank = () => ({ partner: null, up: null, kids: [], sibs: [] });
  const copy = (L, k) => {
    if (links[k] || !L[k]) return; const l = L[k];
    links[k] = { partner: l.partner && L[l.partner] ? l.partner : null, partner2: l.partner2 && L[l.partner2] ? l.partner2 : null, half: !!l.half, up: null, kids: (l.kids || []).filter(x => L[x]), sibs: [] };
    [l.partner, l.partner2].forEach(m => { if (m && L[m]) copy(L, m); });
    links[k].kids.forEach(x => copy(L, x));
  };
  /* the couple, and their children and grandchildren from our tree */
  links[pr.left] = blank(); links[pr.right] = blank(); links[pr.left].partner = pr.right;
  const ck = (M[pr.left] && M[pr.left].partner === pr.right ? M[pr.left].kids : M[pr.right] && M[pr.right].partner === pr.left ? M[pr.right].kids : (M[pr.left] || {}).kids) || [];
  ck.forEach(x => copy(M, x)); links[pr.left].kids = ck.filter(x => links[x]);
  /* each side: parents above, brothers and sisters with their families beside */
  [[pr.left, rMetas[pr.lt].links], [pr.right, rMetas[pr.rt].links]].forEach(([p, L]) => {
    const f = famIn(L, p); if (!f) return;
    f.sibs.forEach(x => copy(L, x)); links[p].sibs = f.sibs.filter(x => links[x] && !links[p].kids.includes(x));
    if (f.up && !links[f.up]) {
      const mate = L[f.up].partner && L[L[f.up].partner] && !links[L[f.up].partner] ? L[f.up].partner : null;
      links[f.up] = blank(); links[f.up].partner = mate; if (mate) links[mate] = blank(); links[p].up = f.up;
    }
  });
  return { v: 1, title: pr.title, titleAr: pr.titleAr, theme: main.theme, details: main.details, busy: main.busy, moments: main.moments, locked: true, rootId: pr.left, featured: links[main.featured] ? main.featured : null, links };
}
let mirrored = new Set(), mirrorOn = false;
function overlayHome(links, a) {
  mirrored = new Set(); mirrorOn = false;
  const M = rMetas && rMetas.tree && rMetas.tree.links;
  if (treeId === 'tree' || viewAll() || !a || !M || !M[a] || !links[a]) return links;
  links = Object.assign({}, links); mirrorOn = true;
  const la = links[a], old = new Set(), walkOld = k => { if (old.has(k) || !links[k]) return; old.add(k); const l = links[k]; if (l.partner) old.add(l.partner); (l.kids || []).forEach(walkOld); };
  if (la.partner) old.add(la.partner); (la.kids || []).forEach(walkOld);
  old.forEach(k => { if (k !== a) delete links[k]; });
  let mate = M[a].partner || null, kids = (M[a].kids || []).slice();
  if (!mate) { const x = Object.keys(M).find(k => M[k] && M[k].partner === a); if (x) { mate = x; kids = (M[x].kids || []).slice(); } }
  const bl = () => ({ partner: null, up: null, kids: [], sibs: [] });
  links[a] = Object.assign({}, la, { partner: mate, kids });
  if (mate && !links[mate]) { links[mate] = bl(); mirrored.add(mate); }
  const walk = k => { if (links[k] || !M[k]) return; const q = M[k]; links[k] = { partner: q.partner || null, partner2: q.partner2 || null, half: !!q.half, up: null, kids: (q.kids || []).filter(x => M[x]), sibs: [] }; mirrored.add(k); [q.partner, q.partner2].forEach(m => { if (m && !links[m]) { links[m] = bl(); mirrored.add(m); } }); (q.kids || []).forEach(walk); };
  kids.forEach(walk);
  links[a].kids = kids.filter(x => links[x]);
  return links;
}
function compose() {
  if (!rMeta || !rPeople) return null;
  const links = overlayHome(rMeta.links && typeof rMeta.links === 'object' ? rMeta.links : {}, rMeta.anchor), people = {};
  Object.keys(links).forEach(id => { const l = links[id] || {}; people[id] = Object.assign({}, rPeople[id] || {}, { partner: l.partner, up: l.up, kids: l.kids, sibs: l.sibs, partner2: l.partner2 || null, half: !!l.half, featured: rMeta.featured === id }); });
  return sanitize({ title: rMeta.title, titleAr: rMeta.titleAr, theme: rMeta.theme, details: rMeta.details, busy: rMeta.busy, moments: rMeta.moments, locked: rMeta.locked, rootId: rMeta.rootId, anchor: rMeta.anchor, sections: rMeta.sections, sides: rMeta.sides, people });
}
function sub(key, want, start) { if (want && !subs[key]) subs[key] = start(); else if (!want && subs[key]) { subs[key](); delete subs[key]; } }
function dropSubs(keys) { keys.forEach(k => { if (subs[k]) { subs[k](); delete subs[k]; } }); }
function refresh() {
  const was = role;
  role = computeRole();
  sub('self', !!me, () => { const uid = me.uid; return be.watchDoc('members/' + uid, d => { if (me && me.uid === uid) { myMember = d; refresh(); } }, () => { delete subs.self; myMember = null; refresh(); }); });
  const read = canRead();
  /* the list of family trees; while the database still has rules from before there were several, read just the main one */
  sub('meta', read, () => metaOne
    ? be.watchDoc('meta/tree', d => { rMetas = d ? { tree: d } : {}; pickMeta(); remoteChanged(); }, () => { delete subs.meta; })
    : be.watchCol('meta', o => { rMetas = o || {}; pickMeta(); remoteChanged(); }, e => { delete subs.meta; if (e && e.code === 'permission-denied') { metaOne = true; setTimeout(refresh, 0); } }));
  sub('people', read, () => be.watchCol('people', o => { rPeople = o; remoteChanged(); }, () => { delete subs.people; }));
  sub('members', isIn(), () => be.watchCol('members', o => { members = o; ui(); }, () => { delete subs.members; }));
  sub('secret', isAdmin(), () => be.watchDoc('config/secret', d => {
    secret = d;
    /* a code saved before capitals stopped mattering is moved to capitals, so it still works */
    if (isAdmin() && d && typeof d.code === 'string' && d.code !== d.code.toUpperCase()) be.commit([{ op: 'set', path: 'config/secret', data: Object.assign({}, d, { code: d.code.toUpperCase() }) }]).catch(() => {});
    ui();
  }, () => { delete subs.secret; }));
  if (!read && (tree || rMeta !== undefined)) { tree = null; base = null; rMeta = rPeople = rMetas = undefined; photos = {}; undo = []; $('undo').disabled = true; if (selected) closePanel(); }
  if (isIn()) wantGate = false;
  if (was !== role && role !== 'loading') status(hint());
  ui();
}
function remoteChanged() {
  if (rMeta === undefined || rPeople === undefined || saveTimer || saving) return;
  /* the shape and the profiles arrive separately; give a profile that is on its way a moment before drawing it blank */
  clearTimeout(waitTimer);
  if (rMeta && rPeople && !waited && Object.keys(rMeta.links || {}).some(id => !rPeople[id])) { waitTimer = setTimeout(() => { waited = true; remoteChanged(); }, 1200); return; }
  waited = false;
  const next = compose();
  if (!next) { if (tree) { tree = null; base = null; ui(); } else drawGate(); return; }
  if (tree && canon(next) === canon(tree)) { base = snap(tree); return; }
  const first = !tree;
  tree = next; base = snap(tree); loadPhotos();
  if (selected && selected[0] !== '#' && !tree.people[selected]) closePanel();
  if (first) status(hint());
  ui();
}
function loadPhotos() {
  Object.keys(tree.people).forEach(id => {
    const at = tree.people[id].photoAt, have = photos[id];
    if (!at) { if (have && !have.pending) delete photos[id]; return; }
    if ((have && (have.at === at || have.pending)) || fetching[id] === at) return;
    fetching[id] = at;
    be.getPhoto(id, at).then(d => { delete fetching[id]; if (d && okPhoto(d.data) && tree && tree.people[id] && tree.people[id].photoAt === at) setPhoto(id, d.data, at, false, d.sid); }, () => { delete fetching[id]; });
  });
  Object.keys(photos).forEach(id => { if (!tree.people[id]) delete photos[id]; });
}

/* ---------- screen ---------- */
const LOCK_SVG = '<svg width="14" height="16" viewBox="0 0 14 16" aria-hidden="true"><rect x="1.5" y="7" width="11" height="8" rx="1.5" fill="currentColor"/><path d="M4 7V4.6a3 3 0 0 1 6 0V7" fill="none" stroke="currentColor" stroke-width="1.8"/></svg>';
function buildHits() {
  const had = hits.contains(document.activeElement) ? document.activeElement.dataset.id : null;
  hits.textContent = '';
  hits.style.width = L.W + 'px'; hits.style.height = L.H + 'px'; hits.style.transform = 'scale(' + zoom + ')';
  const mk = (x, y, w, h, text, id) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'hit' + (selected === id ? ' on' : ''); b.dataset.id = id;
    b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.width = w + 'px'; b.style.height = h + 'px';
    b.setAttribute('aria-label', text); hits.appendChild(b);
    if (had === id) b.focus({ preventScroll: true });
    return b;
  };
  const badge = (b, cls, left, top, html, text) => { const s = document.createElement('span'); s.className = cls; s.setAttribute('aria-hidden', 'true'); s.style.left = left + 'px'; s.style.top = top + 'px'; if (html) s.innerHTML = html; if (text) s.textContent = text; b.appendChild(s); };
  const t = L.title; mk(t.x - 40, t.y - 6, t.w + 80, t.h + 28, canShape() ? 'Edit the title' : 'The title', '#title');
  L.members.forEach(m => {
    const p = tree.people[m.id], off = m.px - m.x + 6, locked = p.adminLock || p.selfLock, mine = me && p.owner === me.uid;
    const b = mk(m.x - 6, m.y - 6, m.w + 12, m.h + 12, (canEdit(m.id) ? 'Edit ' : 'Open ') + label(p) + (locked ? ', locked' : ''), m.id);
    if (!(photos[m.id] && photos[m.id].img) && photoOk(m.id)) badge(b, 'addp', off + m.pw - 44, m.ph - 38);
    if (locked) badge(b, 'lockb', off + 14, 20, LOCK_SVG);
    if (mine) badge(b, 'youb', off + (locked ? 52 : 14), 22, '', 'You');
  });
}
/* Drawing the whole family is the slow part, so it only happens when something on the picture changed:
   opening a person, a dialog, or an echo of our own save leaves the picture as it is. */
let phoneOpen = true, paintedSig = '', paintLater = 0, laterT = 0, laterFirst = 0, fontGen = 0, bgCache = null;
function sceneSig() {
  const ids = L.members.map(m => m.id);
  return JSON.stringify(L) + '|' + JSON.stringify(tree) + '|' + (LNG.ar ? 1 : 0) + Object.keys(ART).join() + fontGen + '|' + ids.map(id => { const ph = photos[id]; return ph && ph.img ? ph.at : ''; }).join();
}
/* for a burst of changes (typing, photos arriving one by one) draw once things settle, at least every second */
function renderLater(ms) {
  const now = Date.now(); if (!laterT) laterFirst = now;
  clearTimeout(laterT);
  if (now - laterFirst > 900) { laterT = 0; renderSoon(); return; }
  laterT = setTimeout(() => { laterT = 0; renderSoon(); }, ms);
}
function render() {
  raf = 0;
  $('save').disabled = $('more').disabled = !tree; $('add-rel').disabled = !canShape(); $('undo').hidden = !isIn() || viewAll();
  relButton();
  if (!tree) { stage.hidden = true; return; }
  stage.hidden = false;
  const t0 = performance.now();
  L = layout();
  T = THEMES[tree.theme] || THEMES.onyx;
  L.emblems = window.FTH ? FTH.place(L, CARD.h, ringMap()) : [];
  const t1 = performance.now();
  const edge = document.documentElement.classList.contains('ph') ? 0 : 32, vw = Math.max(200, viewport.clientWidth - edge), vh = Math.max(200, viewport.clientHeight - edge);
  if (zoomMode === 'fit') { const zf = Math.min(1, vw / L.W), zc = Math.min(zf, vh / L.H); zoom = Math.max(zc, Math.min(zf, .62)); if (innerWidth <= 760 && L.W / L.H > 2.3) zoom = Math.max(zoom, vh / L.H * .98); }
  /* on a phone a whole tree would be too small to read: it opens at a readable size on the person in the middle,
     and Fit still shows all of it */
  let lookAt = null;
  const small = innerWidth < 620;
  if (phoneOpen && zoomMode === 'fit' && (small ? zoom < .42 : zoom < .3)) {
    zoomMode = 'manual'; zoom = small ? clamp(vh / L.H, .47, .62) : clamp(vh / L.H, .34, .62);
    const id = centerIds().find(x => L.members.some(m => m.id === x)), m = id && L.members.find(x => x.id === id), cx = starX(L);
    lookAt = { x: cx != null ? cx : L.W / 2, y: m ? m.y + m.h * .4 : L.H * .4 };
  }
  phoneOpen = false;
  zoom = clamp(zoom, .05, MAXZ);
  stage.style.width = Math.round(L.W * zoom) + 'px'; stage.style.height = Math.round(L.H * zoom) + 'px';
  if (lookAt) { viewport.scrollLeft = Math.max(0, lookAt.x * zoom - viewport.clientWidth / 2); viewport.scrollTop = Math.max(0, lookAt.y * zoom - viewport.clientHeight * .4); }
  const [cw, ch] = baseSize(), sig = sceneSig(), same = sig === paintedSig, sameSize = cw === cv.width && ch === cv.height;
  let t2 = performance.now();
  if (!same || !sameSize) {
    if (same && cv.width > 1) {
      /* only the size changed: a little smaller (a side panel opening) looks just as good from the sharper picture
         already drawn; otherwise the picture is stretched at once and drawn sharp when zooming pauses */
      if (cw <= cv.width && cw * 1.5 >= cv.width) { stopTiles(); clearTimeout(paintLater); paintLater = 0; buildHits(); sharpen(); return; }
      if (!tiles || tiles.cw !== cw || tiles.ch !== ch) { clearTimeout(paintLater); paintLater = setTimeout(() => { paintLater = 0; paintInSteps(); }, 250); }
      buildHits(); sharpen(); return;
    }
    stopTiles(); clearTimeout(paintLater); paintLater = 0;
    if (!sameSize) { cv.width = cw; cv.height = ch; }
    baseK = cv.width / L.W;
    const c = cv.getContext('2d'); c.save(); c.setTransform(cv.width / L.W, 0, 0, cv.height / L.H, 0, 0);
    try { scene(c, { bg: backdropFor() }); } finally { c.restore(); }
    paintedSig = sig; hook('painted');
    if (window.__ftPerf) c.getImageData(0, 0, 1, 1);
    t2 = performance.now();
  }
  buildHits(); const t3 = performance.now(); sharpen(); if (window.__ftPerf && !sharp.hidden) sharp.getContext('2d').getImageData(0, 0, 1, 1); const t4 = performance.now();
  if (window.__ftPerf) window.__ftPerf.push({ layout: t1 - t0, scene: same && sameSize ? 0 : t2 - t1, hits: t3 - t2, sharp: t4 - t3, px: cv.width * cv.height, painted: !(same && sameSize) });
}
function baseSize() {
  let k = zoom * (window.devicePixelRatio || 1);
  if (L.W * k * L.H * k > 10e6) k = Math.sqrt(10e6 / (L.W * L.H));
  return [Math.round(L.W * k), Math.round(L.H * k)];
}
/* After zooming, the whole poster is drawn again at the new size. That takes a moment, so it is drawn a band at a time
   between frames into a spare picture and swapped in when done: zooming and dragging never wait for it. */
let tiles = null;
function stopTiles() { if (tiles) { cancelAnimationFrame(tiles.raf); tiles = null; } }
function paintInSteps() {
  if (!tree || !L || stage.hidden) return;
  const [cw, ch] = baseSize(), sig = paintedSig;
  if (cw === cv.width && ch === cv.height) { stopTiles(); return; }
  if (tiles && tiles.cw === cw && tiles.ch === ch) return;
  stopTiles();
  const next = document.createElement('canvas'); next.width = cw; next.height = ch;
  const c = next.getContext('2d'), n = Math.max(1, Math.ceil(cw * ch / 8e5)), job = tiles = { raf: 0, cw, ch };
  let i = 0;
  const step = () => {
    if (tiles !== job) return;
    const t0 = performance.now();
    do {
      /* bands end on whole pixels, so no seam shows where two meet */
      const py0 = Math.round(ch * i / n), py1 = Math.round(ch * (i + 1) / n), y0 = py0 * L.H / ch, y1 = py1 * L.H / ch;
      c.save(); c.setTransform(cw / L.W, 0, 0, ch / L.H, 0, 0); c.beginPath(); c.rect(0, y0, L.W, y1 - y0); c.clip();
      try { scene(c, { view: { x0: 0, y0, x1: L.W, y1 } }); } finally { c.restore(); }
      i++;
    } while (i < n && performance.now() - t0 < 10);
    if (i < n) { job.raf = requestAnimationFrame(step); return; }
    tiles = null;
    const [w2, h2] = baseSize();
    if (w2 !== cw || h2 !== ch || paintedSig !== sig) return;
    next.id = 'cv'; cv.replaceWith(next); cv = next; baseK = cw / L.W; hook('painted');
    sharpen();
  };
  job.raf = requestAnimationFrame(step);
}
/* the whole poster drawn at a chosen scale into a canvas of that size, a band at a time with pauses between,
   so the page stays responsive (used for the video of the tree) */
function drawPoster(c, onStep) {
  if (!tree || !L) return Promise.reject(new Error('empty'));
  const cw = c.width, ch = c.height, x = c.getContext('2d'), W = L.W, H = L.H, n = Math.max(1, Math.ceil(cw * ch / 8e5));
  let i = 0;
  return new Promise((yes, no) => {
    const step = () => {
      if (!tree || !L) { no(new Error('empty')); return; }
      const t0 = performance.now();
      try {
        do {
          const py0 = Math.round(ch * i / n), py1 = Math.round(ch * (i + 1) / n), y0 = py0 * H / ch, y1 = py1 * H / ch;
          x.save(); x.setTransform(cw / W, 0, 0, ch / H, 0, 0); x.beginPath(); x.rect(0, y0, W, y1 - y0); x.clip();
          try { scene(x, { view: { x0: 0, y0, x1: W, y1 } }); } finally { x.restore(); }
          i++;
        } while (i < n && performance.now() - t0 < 14);
      } catch (e) { no(e); return; }
      if (onStep) onStep(i / n);
      if (i < n) setTimeout(step, 0); else yes(c);
    };
    setTimeout(step, 0);
  });
}
/* the stone, the gold swirl and the cracks behind everyone only change with the size and the colours, so they are kept */
function backdropFor() {
  const key = [cv.width, cv.height, L.W, L.H, tree.theme, Object.keys(ART).join(), Math.round(L.focus.x), Math.round(L.focus.y), L.members.length, fontGen, JSON.stringify(L.emblems || [])].join('|');
  if (bgCache && bgCache.key === key) return bgCache.cv;
  let bw = cv.width, bh = cv.height; const lim = 6e6;
  if (bw * bh > lim) { const f = Math.sqrt(lim / (bw * bh)); bw = Math.round(bw * f); bh = Math.round(bh * f); }
  const b = bgCache ? bgCache.cv : document.createElement('canvas'); b.width = bw; b.height = bh;
  const x = b.getContext('2d'); x.setTransform(bw / L.W, 0, 0, bh / L.H, 0, 0); backdrop(x, L.W, L.H);
  bgCache = { key, cv: b };
  return b;
}
/* The whole poster is one picture, and a picture that large has a size limit, so close up it would turn soft.
   A second, small picture is drawn over just the part on screen at full sharpness, and redrawn after scrolling or pinching. */
const MAXZ = 3;
const sharp = document.createElement('canvas'); sharp.className = 'sharp'; sharp.hidden = true; sharp.setAttribute('aria-hidden', 'true'); stage.insertBefore(sharp, hits);
let baseK = 0, sharpTimer = 0, sharpBox = null;
function sharpSoon() { if (wheelRest) return; clearTimeout(sharpTimer); sharpTimer = setTimeout(sharpen, 120); }
function sharpen() {
  clearTimeout(sharpTimer); sharpTimer = 0;
  if (!tree || !L || stage.hidden) { sharp.hidden = true; return; }
  const vv = window.visualViewport, s = (window.devicePixelRatio || 1) * Math.max(1, vv ? vv.scale : 1);
  if (baseK >= zoom * s * .97) { sharp.hidden = true; return; }
  const sr = stage.getBoundingClientRect(), vr = viewport.getBoundingClientRect();
  let l = Math.max(sr.left, vr.left), t = Math.max(sr.top, vr.top), r = Math.min(sr.right, vr.right), b = Math.min(sr.bottom, vr.bottom);
  if (vv) { l = Math.max(l, vv.offsetLeft); t = Math.max(t, vv.offsetTop); r = Math.min(r, vv.offsetLeft + vv.width); b = Math.min(b, vv.offsetTop + vv.height); }
  if (r - l < 2 || b - t < 2) { sharp.hidden = true; return; }
  const pad = 160 / Math.max(1, vv ? vv.scale : 1);
  l = Math.max(sr.left, l - pad); t = Math.max(sr.top, t - pad); r = Math.min(sr.right, r + pad); b = Math.min(sr.bottom, b + pad);
  const x = l - sr.left, y = t - sr.top, w = r - l, h = b - t;
  let k = s; if (w * h * k * k > 10e6) k = Math.sqrt(10e6 / (w * h));
  sharp.width = Math.max(1, Math.round(w * k)); sharp.height = Math.max(1, Math.round(h * k));
  sharp.style.left = x + 'px'; sharp.style.top = y + 'px'; sharp.style.width = w + 'px'; sharp.style.height = h + 'px'; sharpBox = { x: x / zoom, y: y / zoom, w: w / zoom, h: h / zoom };
  const c = sharp.getContext('2d'); c.setTransform(zoom * k, 0, 0, zoom * k, -x * k, -y * k);
  scene(c, { view: { x0: x / zoom, y0: y / zoom, x1: (x + w) / zoom, y1: (y + h) / zoom } }); sharp.hidden = false;
}
viewport.addEventListener('scroll', sharpSoon, { passive: true });
/* hold the left mouse button anywhere on the tree and drag to move around it; a short click still opens a person */
(() => {
  let pan = null, moved = false;
  viewport.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    pan = { x: e.clientX, y: e.clientY, sl: viewport.scrollLeft, st: viewport.scrollTop, id: e.pointerId }; moved = false;
  });
  addEventListener('pointermove', e => {
    if (!pan || e.pointerId !== pan.id) return;
    const dx = e.clientX - pan.x, dy = e.clientY - pan.y;
    if (!moved && Math.hypot(dx, dy) < 6) return;
    if (!moved) { moved = true; viewport.classList.add('panning'); }
    viewport.scrollLeft = pan.sl - dx; viewport.scrollTop = pan.st - dy; e.preventDefault();
  });
  const end = () => { if (!pan) return; pan = null; viewport.classList.remove('panning'); if (moved) setTimeout(() => { moved = false; }, 0); };
  addEventListener('pointerup', end); addEventListener('pointercancel', end);
  /* the click that ends a drag does not open anyone */
  viewport.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); } }, true);
})();
if (window.visualViewport) { visualViewport.addEventListener('resize', sharpSoon); visualViewport.addEventListener('scroll', sharpSoon); }
const renderSoon = () => { if (!raf) raf = requestAnimationFrame(render); };
function status(msg, err, sticky) {
  const el = $('status'); el.textContent = msg; el.classList.toggle('err', !!err);
  clearTimeout(statusTimer);
  if (!sticky) statusTimer = setTimeout(() => { el.textContent = hint(); el.classList.remove('err'); }, 3200);
}
function setZoom(f) {
  if (!L) return;
  const rx = (viewport.scrollLeft + viewport.clientWidth / 2) / Math.max(1, viewport.scrollWidth), ry = (viewport.scrollTop + viewport.clientHeight / 2) / Math.max(1, viewport.scrollHeight);
  if (f) { zoomMode = 'manual'; zoom = clamp(zoom * f, .05, MAXZ); } else zoomMode = 'fit';
  render();
  viewport.scrollLeft = rx * viewport.scrollWidth - viewport.clientWidth / 2; viewport.scrollTop = ry * viewport.scrollHeight - viewport.clientHeight / 2;
}
function reveal(id) {
  if (!L) return; let cx, cy;
  if (id === '#title') { cx = L.title.x + L.title.w / 2; cy = L.title.y + L.title.h / 2; }
  else { const m = L.members.find(k => k.id === id); if (!m) return; cx = m.cx; cy = m.y + m.h / 2; }
  viewport.scrollTo({ left: cx * zoom + 16 - viewport.clientWidth / 2, top: cy * zoom + 16 - viewport.clientHeight / 2, behavior: 'smooth' });
}

/* ---------- saving: only the documents this visitor changed are written ---------- */
function touch(soft) { if (soft) renderLater(280); else renderSoon(); clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 600); status('Saving…', false, true); }
function save(extra) {
  clearTimeout(saveTimer); saveTimer = 0;
  if (!tree || !base) return Promise.resolve();
  const now = snap(tree), ops = Array.isArray(extra) ? extra.slice() : [];
  if (now.meta !== base.meta && !viewAll()) {
    const data = JSON.parse(now.meta);
    if (role === 'member' && !canShape()) { const mm = mineAndMate(); data.editor = mm[0] || ''; data.editorMate = mm[1] || ''; }
    ops.push({ op: 'set', path: 'meta/' + treeId, data });
  }
  Object.keys(now.people).forEach(id => { if (now.people[id] !== base.people[id]) ops.push({ op: 'set', path: 'people/' + id, data: lean(id, JSON.parse(now.people[id])) }); });
  if (!viewAll()) Object.keys(base.people).forEach(id => { if (!(id in now.people) && !inOtherTree(id)) ops.push({ op: 'del', path: 'photos/' + id }, { op: 'del', path: 'people/' + id }); });
  if (!ops.length) { status('Saved'); return Promise.resolve(); }
  logOps(now).forEach(o => ops.push(o));
  saving = true;
  return be.commit(ops).then(() => {
    saving = false; base = now;
    /* what was just written is now what the database holds; later deliveries from it will agree */
    if (rPeople) { rPeople = Object.assign({}, rPeople); ops.forEach(o => { const s = o.path.split('/'); if (s[0] === 'meta') { rMetas = Object.assign({}, rMetas); if (o.op === 'del') delete rMetas[s[1]]; else rMetas[s[1]] = o.data; if (s[1] === treeId) rMeta = o.data; } else if (s[0] === 'people') { if (o.op === 'del') delete rPeople[s[1]]; else rPeople[s[1]] = o.data; } }); }
    if (!saveTimer) { status('Saved'); remoteChanged(); }
  }, e => {
    saving = false;
    const back = compose(); if (back) { tree = back; base = snap(tree); loadPhotos(); if (selected && selected[0] !== '#' && !tree.people[selected]) closePanel(); ui(); }
    status(e && e.code === 'permission-denied' ? 'That part is locked, so the change was not saved.' : 'Your last change did not save. Check your connection and try again.', true, true);
    throw e;
  });
}
const saveNow = extra => save(extra).catch(() => {});
const inOtherTree = id => Object.keys(rMetas || {}).some(k => k !== treeId && rMetas[k] && rMetas[k].links && rMetas[k].links[id]);
function treeList() {
  return Object.keys(rMetas || {}).filter(k => rMetas[k] && rMetas[k].links).sort((a, b) => a === 'tree' ? -1 : b === 'tree' ? 1 : String(rMetas[a].title).localeCompare(String(rMetas[b].title)))
    .map(k => ({ id: k, title: rMetas[k].title || 'Family Tree', titleAr: rMetas[k].titleAr || '', anchor: rMetas[k].anchor || null, has: id => !!(rMetas[k].links || {})[id] }));
}
/* switch to another family tree, after anything waiting to be saved has gone */
/* the admin renames a family, in English and Arabic, from the list of family trees */
function renameTree(id, title, titleAr) {
  if (!isAdmin() || !rMetas || !rMetas[id]) { deny(); return Promise.reject({ code: 'permission-denied' }); }
  const t = str(title, 48) || rMetas[id].title || 'Family Tree', a = str(titleAr, 48);
  if (id === treeId && tree) { change(() => { tree.title = t; tree.titleAr = a; }); return save(); }
  return be.commit([{ op: 'merge', path: 'meta/' + id, data: { title: t, titleAr: a } }]).then(() => status('Saved'));
}
function showTree(id) {
  returnTo = null;
  if (id === treeId) return Promise.resolve();
  return (saveTimer ? save() : Promise.resolve()).catch(() => {}).then(() => {
    treeId = id; phoneOpen = true; hook('turn', id); try { localStorage.setItem(TREE_KEY, id); } catch (e) {}
    tree = null; base = null; undo = []; $('undo').disabled = true; zoomMode = 'fit'; if (selected) closePanel();
    pickMeta(); remoteChanged(); ui(); viewport.scrollTop = 0; viewport.scrollLeft = 0;
  });
}
/* start the family tree of someone who married in: their parents on top, them among their parents' children,
   and their own household (husband or wife, children and grandchildren) carried over from the tree on screen */
function startTree(aid, then) {
  const a = tree && tree.people[aid];
  if (!a || viewAll() || !canShape()) { deny(); return Promise.resolve(); }
  if (metaOne) { status(isAdmin() ? 'New family trees need the updated database rules first.' : 'New family trees are not ready yet.', true); return Promise.resolve(); }
  const P = tree.people, id = 't' + newId(), links = {}, bl = () => ({ partner: null, up: null, kids: [], sibs: [] });
  /* parents already shown above this person are shared with the new tree; brothers and sisters already beside them move into it */
  const up = a.up && P[a.up] ? a.up : null, upMate = up && P[up].partner && P[P[up].partner] ? P[up].partner : null;
  const fa = up || newId(), mo = up ? upMate : newId(), carried = (a.sibs || []).filter(x => P[x]);
  const mate = a.isPartner ? primaryOf(aid) : a.partner, kids = (a.isPartner ? (P[mate] ? P[mate].kids : []) : a.kids).slice();
  const walk = k => { if (links[k] || !P[k]) return; const q = P[k]; links[k] = { partner: q.partner || null, partner2: q.partner2 || null, half: !!q.half, up: null, kids: q.kids.slice(), sibs: [] }; [q.partner, q.partner2].forEach(m => { if (m) links[m] = links[m] || bl(); }); q.kids.forEach(walk); };
  links[fa] = { partner: mo || null, up: null, kids: [aid].concat(carried), sibs: [] }; if (mo) links[mo] = bl();
  const mate2 = !a.isPartner && a.partner2 && P[a.partner2] ? a.partner2 : null;
  links[aid] = { partner: mate || null, partner2: mate2, up: null, kids, sibs: [] }; if (mate) links[mate] = bl(); if (mate2) links[mate2] = bl();
  kids.forEach(walk); carried.forEach(walk);
  const rest = t => { const w = String(t || '').trim().split(/\s+/).filter(Boolean); return w.length > 1 ? w.slice(1).join(' ') : w[0] || ''; };
  const first = (a.name.trim().split(/\s+/)[0] || label(a)), star = findKey(q => q.featured), starMate = star && P[star].partner;
  const [rf, rm] = mate && star === aid ? ['Father', 'Mother'] : aid === starMate || (P[mate] && mate === star) ? ['Father-in-law', 'Mother-in-law']
    : kindOf(aid) === 'rootPartner' ? ['Grandfather', 'Grandmother'] : [first + '’s father', first + '’s mother'];
  const meta = { v: 1, title: str((rest(a.name) || label(a)) + ' Family', 48), titleAr: a.ar.trim() ? str('عائلة ' + rest(a.ar), 48) : '', theme: tree.theme, details: tree.details, busy: !!tree.busy, moments: [],
    rootId: fa, featured: star && links[star] && star !== mate ? star : aid, locked: false, links, anchor: aid };
  const made = up ? {} : { [fa]: profileOf(blank(rf, { g: 'm' })), [mo]: profileOf(blank(rm, { g: 'f' })) };
  return be.commit([{ op: 'set', path: 'meta/' + id, data: meta }].concat(Object.keys(made).map(k => ({ op: 'set', path: 'people/' + k, data: lean(k, Object.assign({}, made[k])) }))))
  .then(() => {
    rMetas = Object.assign({}, rMetas, { [id]: meta }); rPeople = Object.assign({}, rPeople, made);
    if (carried.length) change(() => {
      const gone = new Set(), drop = k => { const q = P[k]; if (!q || gone.has(k)) return; gone.add(k); if (q.partner) drop(q.partner); q.kids.forEach(drop); };
      carried.forEach(drop); P[aid].sibs = []; gone.forEach(k => { delete P[k]; });
    });
    return showTree(id).then(() => {
      if (typeof then === 'function') { then(); return; }
      status(carried.length ? 'Family tree started. Brothers and sisters already on the main tree moved here.' : 'Family tree started. Add their names, then their brothers and sisters.', false, true);
      if (!up) setTimeout(() => { if (tree && tree.people[fa]) openPanel(fa, true); }, 300);
    });
  }, e => status(e && e.code === 'permission-denied' ? 'Only the admin can start a new family tree.' : 'That did not save. Try again.', true));
}
/* the admin removes a whole extra tree; people who are also in another tree stay */
function dropTree(id) {
  if (!isAdmin() || id === 'tree' || !rMetas[id]) return Promise.resolve();
  const L2 = rMetas[id].links || {}, ops = [{ op: 'del', path: 'meta/' + id }];
  Object.keys(L2).forEach(pid => { if (!Object.keys(rMetas).some(k => k !== id && rMetas[k] && rMetas[k].links && rMetas[k].links[pid])) ops.push({ op: 'del', path: 'photos/' + pid }, { op: 'del', path: 'people/' + pid }); });
  return (treeId === id ? showTree('tree') : Promise.resolve()).then(() => be.commit(ops)).then(() => status('Removed'), () => status('That did not save. Try again.', true));
}
/* a field this profile never had, still empty, is not written: the database then sees only what really changed */
function lean(id, d) {
  const raw = rPeople && rPeople[id];
  if (raw) Object.keys(d).forEach(k => { const v = d[k]; if (!(k in raw) && (v === '' || v === null || v === false || v === 0 || (Array.isArray(v) && !v.length))) delete d[k]; });
  return d;
}
function logOps(now) {
  if (!isIn() || !me || !members[me.uid]) return [];
  const ev = [], skip = ['fx', 'fy', 'z'], who = q => q.name || q.ar || q.role || '';
  Object.keys(now.people).forEach(id => {
    const a = base.people[id], b = now.people[id]; if (a === b) return;
    const B = JSON.parse(b); if (!a) { ev.push({ pid: id, n: who(B), k: 'add' }); return; }
    const A = JSON.parse(a), f = PROFILE.filter(k => !skip.includes(k) && canon(A[k]) !== canon(B[k]));
    if (f.length) ev.push({ pid: id, n: who(B), k: 'edit', f });
  });
  Object.keys(base.people).forEach(id => { if (!(id in now.people)) ev.push({ pid: id, n: who(JSON.parse(base.people[id])), k: 'remove' }); });
  if (now.meta !== base.meta && !ev.length) {
    const A = JSON.parse(base.meta), B = JSON.parse(now.meta), f = ['title', 'titleAr', 'theme', 'moments', 'locked', 'details', 'busy'].filter(k => canon(A[k]) !== canon(B[k]));
    ev.push({ pid: '', n: '', k: 'tree', f: f.length ? f : ['order'] });
  }
  if (!ev.length) return [];
  const log = (Array.isArray(members[me.uid].log) ? members[me.uid].log : []).slice(), t = Date.now();
  ev.forEach(e => {
    const last = log[log.length - 1];
    if (last && last.k === e.k && last.pid === e.pid && (e.k === 'edit' || e.k === 'tree') && t - last.at < 9e5) { last.at = t; last.n = e.n; last.f = Array.from(new Set((last.f || []).concat(e.f || []))); }
    else log.push(Object.assign({ at: t }, e));
  });
  return [{ op: 'merge', path: 'members/' + me.uid, data: { log: log.slice(-60) } }];
}
function pushUndo() { undo.push(JSON.stringify(tree)); if (undo.length > 40) undo.shift(); $('undo').disabled = false; }
function typed(fn) { if (armed) { pushUndo(); armed = false; } fn(); touch(true); }
function change(fn) { pushUndo(); fn(); tree = sanitize(tree) || tree; touch(); }

/* ---------- photos ---------- */
function setPhoto(id, data, at, pending, sid) {
  const img = new Image();
  img.onload = () => { photos[id] = { data, img, at, pending: !!pending, sid: sid || null }; if (pending) renderSoon(); else renderLater(150); if (selected === id) updateCrop(); };
  img.src = data;
}
const okPhoto = d => typeof d === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(d) && d.length < 360000;
function shrink(img) {
  const iw = img.naturalWidth, ih = img.naturalHeight, c = document.createElement('canvas'), x = c.getContext('2d');
  let out = '';
  for (const t of [[900, .86], [820, .82], [720, .8], [640, .76], [560, .72], [480, .68], [400, .6]]) {
    const s = Math.min(1, t[0] / Math.max(iw, ih));
    c.width = Math.max(1, Math.round(iw * s)); c.height = Math.max(1, Math.round(ih * s));
    x.fillStyle = '#2a2724'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    out = c.toDataURL('image/jpeg', t[1]);
    if (out.length <= 230000) break;
  }
  return out;
}
const readPhoto = file => new Promise((yes, no) => {
  const fr = new FileReader();
  fr.onerror = () => no(new Error('read'));
  fr.onload = () => { const img = new Image(); img.onerror = () => no(new Error('type')); img.onload = () => { const d = shrink(img); if (okPhoto(d)) yes(d); else no(new Error('size')); }; img.src = fr.result; };
  fr.readAsDataURL(file);
});
/* Putting a picture in the frame never throws the old one away: both stay among that person's profile pictures,
   each with the way it was framed, so anyone allowed can switch back later. */
function setMain(id, data, pick) {
  const own = !photoOk(id) && !!pick && ownPick(id);
  if (!photoOk(id) && !own) { deny(); return Promise.reject({ code: 'permission-denied' }); }
  const p = tree.people[id], prev = photos[id] && photos[id].data ? photos[id] : null, prevCrop = { fx: p.fx, fy: p.fy, z: p.z };
  const same = !pick && picks.id === id ? picks.items.find(x => x.data === data) : null, from = pick || same;
  const at = Date.now(), sid = from ? from.id : 's' + at;
  const num = (v, d, lo, hi) => typeof v === 'number' && isFinite(v) ? clamp(v, lo, hi) : d;
  const crop = pick ? { fx: num(pick.fx, .5, 0, 1), fy: num(pick.fy, .3, 0, 1), z: num(pick.z, 1, 1, 3) } : { fx: .5, fy: .3, z: 1 };
  Object.assign(p, crop, { photoAt: at });
  setPhoto(id, data, at, true, sid); status('Saving the photo…', false, true);
  return save([{ op: 'set', path: 'photos/' + id, data: { data, at, sid } }]).then(() => {
    if (photos[id]) photos[id].pending = false;
    keepPicks(id, prev && prev.data !== data ? prev : null, prevCrop, from ? null : { id: sid, data, at, fx: crop.fx, fy: crop.fy, z: crop.z });
  }, e => { delete photos[id]; if (tree) loadPhotos(); renderSoon(); updateCrop(); throw e; });
}
function takeFile(file) {
  const id = selected;
  if (!file || !isPerson(id)) return;
  if (!photoOk(id)) { deny(); return; }
  status('Adding the photo…', false, true);
  readPhoto(file).then(d => setMain(id, d).catch(() => {}), e => status(e.message === 'read' ? 'That file could not be read. Try another photo.' : 'That file is not a photo this browser can open. Try a JPG or PNG.', true));
}
function dropPhoto(id) {
  if (!photoOk(id)) { deny(); return; }
  const prev = photos[id] && photos[id].data ? photos[id] : null, p = tree.people[id], prevCrop = { fx: p.fx, fy: p.fy, z: p.z };
  delete photos[id]; p.photoAt = 0; renderSoon(); updateCrop();
  if (prev) keepPicks(id, prev, prevCrop, null);
  saveNow([{ op: 'del', path: 'photos/' + id }]).then(() => { if (prev && !$('status').classList.contains('err')) status('Taken out of the frame. It is still among the profile pictures.'); });
}
const hasPhoto = () => !!(isPerson(selected) && photos[selected] && photos[selected].img);
function cropBox() {
  const ph = photos[selected], p = tree.people[selected], box = $('crop'), fw = box.clientWidth, fh = box.clientHeight;
  const s = Math.max(fw / ph.img.naturalWidth, fh / ph.img.naturalHeight) * p.z;
  return { fw, fh, dw: ph.img.naturalWidth * s, dh: ph.img.naturalHeight * s };
}
function updateCrop() {
  const has = hasPhoto(), ok = isPerson(selected) && photoOk(selected), img = $('crop-img');
  img.hidden = !has; $('crop-empty').hidden = has; $('photo-remove').hidden = !has || !ok; $('zoom-row').hidden = !has || !ok; $('crop-tip').hidden = !has || !ok;
  $('upload-text').textContent = has ? 'Replace photo' : 'Upload photo'; $('upload-text').hidden = !ok;
  $('photo-suggest').hidden = ok || !isIn() || !isPerson(selected);
  drawPicks();
  if (!has) { img.removeAttribute('src'); return; }
  if (img.src !== photos[selected].data) img.src = photos[selected].data;
  const p = tree.people[selected], d = cropBox(); if (!d.fw) return;
  img.style.width = d.dw + 'px'; img.style.height = d.dh + 'px';
  img.style.left = -(d.dw - d.fw) * p.fx + 'px'; img.style.top = -(d.dh - d.fh) * p.fy + 'px';
  $('f-zoom').value = p.z;
}

/* ---------- each person's profile pictures ---------- */
const picksPath = id => 'photos/' + id + '/saved';
let picks = { id: null, items: [], loading: false, off: false }, pickSure = null, pickSureT = 0;
/* the person themselves may switch between the pictures the admin already put in their frame */
const ownPick = id => !!(me && isIn() && tree && tree.people[id] && tree.people[id].owner === me.uid && !tree.people[id].adminLock && !viewAll());
const canPick = id => photoOk(id) || ownPick(id);
function loadPicks(id) {
  picks = { id, items: [], loading: true, off: false }; drawPicks();
  be.list(picksPath(id)).then(rows => {
    if (picks.id !== id) return;
    picks.items = rows.filter(x => okPhoto(x.data)).sort((a, b) => (+b.at || 0) - (+a.at || 0)); picks.loading = false; drawPicks();
  }, () => { if (picks.id === id) { picks.loading = false; picks.off = true; drawPicks(); } });
}
/* after a change of picture: the one leaving the frame keeps its framing, a new one joins the choices */
function keepPicks(id, prev, prevCrop, fresh) {
  const ops = [], here = picks.id === id && !picks.loading && !picks.off, crop = { fx: prevCrop.fx, fy: prevCrop.fy, z: prevCrop.z };
  if (prev) {
    const known = here && prev.sid && picks.items.find(x => x.id === prev.sid);
    if (known) { Object.assign(known, crop); ops.push({ op: 'merge', path: picksPath(id) + '/' + known.id, data: crop }); }
    else if (!prev.sid && photoOk(id)) {
      const it = Object.assign({ id: 's' + (prev.at || Date.now()), data: prev.data, at: prev.at || Date.now() }, crop);
      if (!(here && picks.items.some(x => x.id === it.id || x.data === it.data))) { ops.push({ op: 'set', path: picksPath(id) + '/' + it.id, data: { data: it.data, at: it.at, fx: it.fx, fy: it.fy, z: it.z } }); if (here) picks.items.push(it); }
    }
  }
  if (fresh && photoOk(id)) { ops.push({ op: 'set', path: picksPath(id) + '/' + fresh.id, data: { data: fresh.data, at: fresh.at, fx: fresh.fx, fy: fresh.fy, z: fresh.z } }); if (here) picks.items.push(Object.assign({}, fresh)); }
  if (here) { picks.items.sort((a, b) => (+b.at || 0) - (+a.at || 0)); drawPicks(); }
  if (ops.length) be.commit(ops).catch(() => { if (picks.id === id) loadPicks(id); });
}
function usePick(it) {
  const id = picks.id;
  if (!isPerson(id) || !it || !canPick(id)) { deny(); return; }
  if (photos[id] && photos[id].sid === it.id) return;
  setMain(id, it.data, it).then(() => { status('Saved'); updateCrop(); }, () => status('That picture could not be put in the frame. Try again.', true));
}
function dropPick(it) {
  const id = picks.id;
  if (!photoOk(id)) { deny(); return; }
  picks.items = picks.items.filter(x => x !== it); drawPicks();
  be.commit([{ op: 'del', path: picksPath(id) + '/' + it.id }]).then(() => status('Picture deleted'), () => { status('The picture could not be deleted. Try again.', true); loadPicks(id); });
}
function drawPicks() {
  const box = $('picks-box'), row = $('picks'), id = picks.id;
  if (!box) return;
  const cur = photos[id] && photos[id].sid, show = !picks.off && isPerson(selected) && selected === id && canPick(id) && picks.items.some(x => x.id !== cur);
  box.hidden = !show; row.textContent = '';
  if (!show) return;
  const del = photoOk(id);
  picks.items.forEach((it, i) => {
    const on = it.id === cur, tile = document.createElement('div'), b = document.createElement('button'), im = document.createElement('img');
    tile.className = 'pick' + (on ? ' on' : '');
    b.type = 'button'; b.className = 'pick-use'; im.alt = ''; im.src = it.data; b.appendChild(im);
    b.setAttribute('aria-label', on ? LNG.t('Profile picture') + ' ' + (i + 1) + ', ' + LNG.t('in the frame') : LNG.t('Put profile picture') + ' ' + (i + 1) + ' ' + LNG.t('in the frame'));
    if (on) b.setAttribute('aria-current', 'true');
    b.onclick = () => usePick(it);
    tile.appendChild(b);
    if (del && !on) {
      const x = document.createElement('button'), sure = pickSure === it;
      x.type = 'button'; x.className = 'pick-x' + (sure ? ' sure' : ''); x.textContent = '×';
      x.setAttribute('aria-label', LNG.t(sure ? 'Tap again to delete this picture' : 'Delete this picture'));
      x.onclick = () => {
        clearTimeout(pickSureT);
        if (pickSure === it) { pickSure = null; dropPick(it); return; }
        pickSure = it; drawPicks(); status('Tap × again to delete this picture.');
        pickSureT = setTimeout(() => { pickSure = null; drawPicks(); }, 3500);
      };
      tile.appendChild(x);
    }
    row.appendChild(tile);
  });
  $('picks-tip').textContent = LNG.t(del ? 'Tap one to put it in the frame. × deletes it.' : 'Tap one to put it in the frame.');
}

/* ---------- each person's extra photos ---------- */
const albumPath = id => 'albums/' + id + '/items';
function drawAlbum() {
  const box = $('album'); box.textContent = '';
  album.items.forEach((it, i) => {
    const b = document.createElement('button'), im = document.createElement('img');
    b.type = 'button'; b.className = 'thumb'; b.setAttribute('aria-label', 'Open photo ' + (i + 1)); im.alt = ''; im.src = it.data;
    b.appendChild(im); b.onclick = () => { viewing = i; $('viewer-img').src = it.data; const ok = canEdit(album.id); $('v-del').hidden = !ok; $('v-use').hidden = !photoOk(album.id); $('viewer').showModal(); }; box.appendChild(b);
  });
  $('album-tip').textContent = album.loading ? 'Loading photos…' : album.items.length ? '' : 'None yet.';
}
function loadAlbum(id) {
  album = { id, items: [], loading: true }; drawAlbum();
  const done = items => { if (album.id !== id) return; album.items = items; album.loading = false; drawAlbum(); };
  be.list(albumPath(id)).then(rows => done(rows.filter(x => okPhoto(x.data)).sort((a, b) => (+a.at || 0) - (+b.at || 0))), () => done([]));
}
function addAlbum(files) {
  const id = album.id; if (!isPerson(id)) return;
  if (!canEdit(id)) { deny(); return; }
  const list = Array.from(files || []).slice(0, Math.max(0, 24 - album.items.length));
  if (!list.length) { status('This person already has 24 extra photos.', true); return; }
  status('Adding photos…', false, true);
  let left = list.length, failed = 0;
  list.forEach(file => readPhoto(file).then(data => {
    const it = { id: '', data, at: Date.now() };
    return be.add(albumPath(id), { data, at: it.at }).then(newKey => { it.id = newKey; if (album.id === id) { album.items.push(it); drawAlbum(); } });
  }).catch(() => { failed++; }).then(() => { if (!--left) status(failed ? failed + ' of the photos could not be added.' : 'Photos added', !!failed); }));
}
function dropAlbum(i) {
  const it = album.items[i], id = album.id; if (!it) return;
  if (!canEdit(id)) { deny(); return; }
  album.items.splice(i, 1); drawAlbum();
  be.commit([{ op: 'del', path: albumPath(id) + '/' + it.id }]).catch(() => status('The photo could not be removed. Try again.', true));
}

/* ---------- data ----------
   rootId is the first person of the couple in the top row. Each person may have a partner and kids.
   The top couple and any partner may also have "sibs" (brothers and sisters shown beside them: uncles, aunts, in-laws),
   and each of the top couple may have "up" (their own parents, shown one row above).
   Dates are "YYYY-MM-DD" with zeros for the parts nobody knows. A couple's wedding date sits on the partner. */
const str = (v, n) => typeof v === 'string' ? v.replace(/[\u0000-\u001f]/g, ' ').slice(0, n) : '';
const num = (v, d, a, b) => typeof v === 'number' && isFinite(v) ? clamp(v, a, b) : d;
const ids = v => Array.isArray(v) ? v.filter(k => typeof k === 'string').slice(0, 40) : [];
/* "1950 – 2020" for someone who has passed away; without years, a few words of remembrance */
function lifeYears(p) { const a = dp(p.born).y, b = dp(p.died).y; return a && b ? LNG.num(a) + ' – ' + LNG.num(b) : b ? (LNG.ar ? 'توفي ' : 'd. ') + LNG.num(b) : ''; }
function memorial(p) {
  if (LNG.ar) return p.pet ? 'في الذاكرة' : p.g === 'f' ? 'رحمها الله' : 'رحمه الله';
  return 'In loving memory';
}
const okDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && s !== '0000-00-00' ? s : '';
const dp = s => okDate(s) ? { y: +s.slice(0, 4), m: clamp(+s.slice(5, 7), 0, 12), d: clamp(+s.slice(8, 10), 0, 31) } : { y: 0, m: 0, d: 0 };
const showDate = s => { const q = dp(s); if (LNG.ar) return LNG.date(q); const md = q.m ? MON[q.m - 1] + (q.d ? ' ' + q.d : '') : ''; return md + (q.y ? (md ? (q.d ? ', ' : ' ') : '') + q.y : ''); };
const blank = (role, extra) => Object.assign({ name: '', ar: '', nick: '', role, born: '', place: '', city: '', note: '', wed: '', featured: false, pet: false, isPartner: false, partner: null, partner2: null, half: false, up: null, kids: [], sibs: [], fx: .5, fy: .3, z: 1, photoAt: 0, owner: null, selfLock: false, adminLock: false, g: '', stops: [], friend: false, dead: false, died: '', by: null, other: null, twin: null }, extra);
const newId = () => 'p' + Math.random().toString(36).slice(2, 10);
const label = p => (LNG.ar && p.ar.trim()) || p.name.trim() || p.role.trim() || 'this person';
const findKey = fn => Object.keys(tree.people).find(k => fn(tree.people[k])) || null;
const parentOf = id => findKey(p => p.kids.includes(id));
const primaryOf = id => findKey(p => p.partner === id || p.partner2 === id);
const sibOwner = id => findKey(p => p.sibs.includes(id));
const downOf = id => findKey(p => p.up === id);
const isPerson = id => !!(id && id[0] !== '#' && tree && tree.people[id]);
function kindOf(id) {
  const p = tree.people[id];
  if (id === tree.rootId) return 'root';
  if (p.isPartner) { const o = primaryOf(id); if (o && tree.people[o].partner2 === id) return 'partner2'; return o === tree.rootId ? 'rootPartner' : o && downOf(o) ? 'upPartner' : 'partner'; }
  return downOf(id) ? 'up' : sibOwner(id) ? 'sib' : 'kid';
}
/* what a new child of this person is to the main person */
function childRole(owner) {
  const k = kindOf(owner);
  if (k === 'root') return 'Brother or sister';
  if (k === 'sib' && ['root', 'rootPartner'].includes(kindOf(sibOwner(owner)))) return 'Cousin';
  let star = findKey(p => p.featured); if (star && tree.people[star].isPartner) star = primaryOf(star);
  const par = parentOf(owner);
  return star && owner !== star && par && par === parentOf(star) ? 'Niece or nephew' : 'Child';
}
const canon = o => JSON.stringify(o, (k, v) => v && typeof v === 'object' && !Array.isArray(v)
  ? Object.keys(v).sort().reduce((a, key) => (a[key] = v[key], a), {}) : v);

function sanitize(d) {
  if (!d || typeof d !== 'object' || !d.people || typeof d.people !== 'object') return null;
  const all = {};
  for (const id of Object.keys(d.people)) {
    const p = d.people[id];
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(id) || !p || typeof p !== 'object') continue;
    all[id] = {
      name: str(p.name, 60), ar: str(p.ar, 60), nick: str(p.nick, 40), role: str(p.role, 40),
      born: okDate(p.born), place: str(p.place, 50), city: str(p.city, 50), note: str(p.note, 240), wed: okDate(p.wed),
      featured: !!p.featured, pet: !!p.pet, isPartner: false,
      partner: typeof p.partner === 'string' ? p.partner : null, up: typeof p.up === 'string' ? p.up : null,
      partner2: typeof p.partner2 === 'string' ? p.partner2 : null, half: !!p.half,
      kids: ids(p.kids), sibs: ids(p.sibs), fx: num(p.fx, .5, 0, 1), fy: num(p.fy, .3, 0, 1), z: num(p.z, 1, 1, 3),
      photoAt: num(p.photoAt, 0, 0, 9e15), owner: typeof p.owner === 'string' && p.owner ? p.owner.slice(0, 128) : null, selfLock: !!p.selfLock, adminLock: !!p.adminLock,
      g: p.g === 'm' || p.g === 'f' ? p.g : '', friend: !!p.friend, died: okDate(p.died), dead: !!p.dead || !!okDate(p.died), by: typeof p.by === 'string' && p.by ? p.by.slice(0, 128) : null,
      twin: typeof p.twin === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(p.twin) && p.twin !== id ? p.twin : null,
      other: typeof p.other === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(p.other) && p.other !== id ? p.other : null,
      stops: (Array.isArray(p.stops) ? p.stops : []).map(x => x && typeof x === 'object' ? { p: str(x.p, 50), y: num(x.y, 0, 0, 2200) } : null).filter(x => x && x.p.trim()).slice(0, 10)
    };
  }
  const rootId = typeof d.rootId === 'string' && all[d.rootId] ? d.rootId : null;
  if (!rootId) return null;
  const keep = {};
  let star = false, inSection = false;
  const visit = (id, kind) => {
    const p = all[id];
    if (!p || keep[id]) return inSection && !!p && !!keep[id];
    keep[id] = p;
    p.featured = p.featured && !star; if (p.featured) star = true;
    const isP = kind === 'partner' || kind === 'rootPartner' || kind === 'upPartner' || kind === 'partner2', isUp = kind === 'up' || kind === 'upPartner';
    p.isPartner = isP;
    if (isP) { p.partner = null; p.partner2 = null; }
    else {
      if (!p.partner && p.partner2) { p.partner = p.partner2; p.partner2 = null; }
      if (p.partner && !visit(p.partner, kind === 'root' ? 'rootPartner' : kind === 'up' ? 'upPartner' : 'partner')) p.partner = null;
      if (p.partner2 && (!p.partner || p.partner2 === p.partner || !visit(p.partner2, 'partner2'))) p.partner2 = null;
    }
    if (!isUp && (kind === 'root' || kind === 'rootPartner') && p.up && visit(p.up, 'up')) { /* kept */ } else p.up = null;
    p.sibs = kind !== 'partner2' && (kind === 'root' || isP || isUp) ? p.sibs.filter(s => visit(s, 'sib')) : [];
    p.kids = !isUp && !isP ? p.kids.filter(k => visit(k, 'kid')) : [];
    return true;
  };
  visit(rootId, 'root');
  inSection = true;
  const sections = (Array.isArray(d.sections) ? d.sections : []).filter(x => x && typeof x.root === 'string' && all[x.root] && !keep[x.root])
    .map(x => ({ root: x.root, anchor: typeof x.anchor === 'string' ? x.anchor : '', title: str(x.title, 48), titleAr: str(x.titleAr, 48) })).filter(x => visit(x.root, 'root'));
  inSection = false;
  const sides = (Array.isArray(d.sides) ? d.sides : []).filter(x => x && typeof x.anchor === 'string' && keep[x.anchor])
    .map(x => ({ anchor: x.anchor, title: str(x.title, 48), titleAr: str(x.titleAr, 48) }));
  const moments = (Array.isArray(d.moments) ? d.moments : []).map(m => m && typeof m === 'object'
    ? { id: str(m.id, 20).replace(/[^\w-]/g, '') || newId(), date: okDate(m.date), text: str(m.text, 140) } : null)
    .filter(m => m && m.date && m.text.trim()).slice(0, 100);
  return { v: 1, title: str(d.title, 48) || 'Family Tree', titleAr: str(d.titleAr, 48), theme: THEMES[d.theme] ? d.theme : 'onyx', details: d.details !== false, busy: d.busy === true, locked: !!d.locked, moments, rootId, anchor: typeof d.anchor === 'string' && keep[d.anchor] ? d.anchor : null, sections, sides, people: keep };
}
const starter = () => sanitize({ title: 'Our Family', rootId: 'pa', people: {
  pa: { role: 'Father', partner: 'pb', kids: ['pc'] }, pb: { role: 'Mother' }, pc: { role: 'You', featured: true } } });

/* ---------- text measuring ---------- */
function font(c, weight, size, fam, italic) { c.font = (italic ? 'italic ' : '') + weight + ' ' + size + 'px ' + fam; }
function wrap(c, text, maxW) {
  const lines = []; let cur = '';
  for (const w of text.split(/\s+/).filter(Boolean)) {
    const t = cur ? cur + ' ' + w : w;
    if (cur && c.measureText(t).width > maxW) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}
function fit(c, text, maxW, weight, fam, from, min, italic) {
  for (let s = from; s >= min; s--) {
    font(c, weight, s, fam, italic);
    const lines = wrap(c, text, maxW);
    if (lines.length <= 2 && lines.every(l => c.measureText(l).width <= maxW)) return { size: s, lines };
  }
  font(c, weight, min, fam, italic);
  const lines = wrap(c, text, maxW).slice(0, 2).map(l => {
    if (c.measureText(l).width <= maxW) return l;
    while (l.length > 1 && c.measureText(l + '…').width > maxW) l = l.slice(0, -1);
    return l + '…';
  });
  return { size: min, lines };
}
function plateLines(t) {
  if (t.length <= 13 || !/\s/.test(t)) return [t];
  const mid = t.length / 2; let best = -1;
  for (let i = 0; i < t.length; i++) if (t[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
  return [t.slice(0, best), t.slice(best + 1)];
}

/* ---------- layout ---------- */
/* the main person used to get a larger frame inside an ensō; the family's own picture has every frame the same size */
const BIG_MAIN = false;
const rowsH = rows => rows.reduce((s, r) => s + r.lines.length * r.lh + 3, 0);
function measure(id) {
  /* in Arabic the Arabic name leads and the relation is worked out from the tree itself */
  const p = tree.people[id], AR = LNG.ar, en = p.name.trim(), arn = p.ar.trim(), name = AR ? (arn || en) : en, second = AR ? (arn ? en : '') : arn;
  const role = AR ? (kinRole(id) || LNG.t(p.role.trim())) : p.role.trim(), feat = BIG_MAIN && p.featured, maxW = feat ? 300 : CARD.w + 14;
  const mk = (t, size, slant, col) => { const italic = slant && !/[\u0600-\u06ff]/.test(t), f = fit(mctx, t, maxW, 500, FS, size, 12, italic); return { lines: f.lines, size: f.size, italic, col, lh: Math.round(f.size * (italic || !/[\u0600-\u06ff]/.test(t) ? 1.2 : 1.45)) }; };
  const pre = [], post = [];
  if (second && tree.busy) pre.push(mk(second, feat ? 23 : 20, false, 'name'));
  const nk = p.nick.trim();
  if (nk && tree.busy) pre.push(mk(/[\u0600-\u06ff]/.test(nk) ? '«' + nk + '»' : '“' + nk + '”', feat ? 18 : 16, true, 'ghost'));
  if (name && role) post.push(mk(role, feat ? 19 : 17, true, 'role'));
  if (p.dead) post.push(mk(memorial(p), 15, false, 'ghost'));
  if (tree.busy) {
    const b = showDate(p.born), pl = p.place.trim(), bq = dp(p.born), sign = p.pet ? null : LNG.zodiac(bq.m, bq.d);
    if (b || pl) post.push(mk(LNG.born(b, pl, sign), 15, false, 'ghost'));
    if (p.city.trim() && !p.dead) post.push(mk(LNG.lives(p.city.trim()), 15, false, 'ghost'));
  }
  if (feat) {
    const lines = plateLines((name || role || LNG.t('Add name')).toUpperCase());
    let s = 27; const maxInner = 238;
    const widest = () => Math.max(...lines.map(l => mctx.measureText(l).width));
    font(mctx, 700, s, FD);
    while (s > 13 && widest() > maxInner) { s--; font(mctx, 700, s, FD); }
    const plateW = Math.max(214, Math.min(maxInner, widest()) + 50), plateH = Math.round(24 + lines.length * s * 1.24), rows = pre.concat(post);
    return { id, feat: true, pw: FEAT.w, ph: FEAT.h, w: Math.max(FEAT.w, plateW + 84), lines, size: s, plateW, plateH, rows,
      h: FEAT.h - 8 + plateH + 36 + rowsH(rows) };
  }
  const ghost = !name, f = fit(mctx, name || role || LNG.t('Add name'), maxW, ghost ? 500 : 600, FS, 25, 16, ghost), lh = Math.round(f.size * 1.12);
  return { id, feat: false, pw: CARD.w, ph: CARD.h, w: maxW, lines: f.lines, size: f.size, lh, ghost, pre, post,
    h: CARD.h + 18 + f.lines.length * lh + rowsH(pre) + 12 + rowsH(post) };
}
let kinG = null;
function kinRole(id) {
  const star = findKey(q => q.featured);
  if (!star || star === id || tree.people[id].pet) return '';
  kinG = kinG || KIN.graph(tree);
  const r = KIN.relate(kinG, star, id);
  return r ? r.arLabel : '';
}
/* who stands in the middle of the tree: the signed-in relative's own profile, with their husband or wife;
   for anyone else (or a tree they are not in), the main person of the family */
function centerIds() {
  const P = tree.people, out = [];
  if (me && isIn()) { const mine = Object.keys(P).find(id => P[id] && P[id].owner === me.uid && id.indexOf('m_') !== 0 && !P[id].pet); if (mine) out.push(mine); }
  const f = Object.keys(P).find(id => P[id] && P[id].featured); if (f && !out.includes(f)) out.push(f);
  return out;
}
const mateOf = id => { const P = tree.people; return (P[id] && P[id].partner) || Object.keys(P).find(k => P[k] && P[k].partner === id) || null; };
/* where that person and their husband or wife stand, across the picture */
function starX(q) {
  for (const st of centerIds()) {
    const m = q.members.find(x => x.id === st); if (!m) continue;
    const mt = mateOf(st), pm = mt && q.members.find(x => x.id === mt);
    return pm ? (m.cx + pm.cx) / 2 : m.cx;
  }
  return null;
}
/* always keep the main couple in the middle of the picture: widen it on the shorter side */
function centerOnStar(q) {
  const cx = starX(q); if (cx == null) return q;
  const half = Math.max(cx, q.W - cx), W = Math.round(2 * half), dx = Math.round(W / 2 - cx);
  /* but never at the price of a large empty half: then the tree keeps its own shape */
  if (W - q.W < 2 || W - q.W > q.W * .4) return q;
  q.members.forEach(m => { m.x += dx; m.cx += dx; m.px += dx; });
  q.notes.forEach(n => { n.x += dx; });
  q.leaves.forEach(f => { f.x += dx; });
  q.joints.forEach(j => { j[0] += dx; });
  (q.bars || []).forEach(b => { b.l += dx; b.r += dx; });
  (q.posts || []).forEach(b => { b.x += dx; });
  const wire = new Path2D(); wire.addPath(q.wire, new DOMMatrix([1, 0, 0, 1, dx, 0])); q.wire = wire;
  q.W = W; q.title = Object.assign({}, q.title, { x: (W - q.title.w) / 2 }); q.focus = { x: W / 2, y: q.focus.y };
  return q;
}
/* children always stand side by side in one row (Mohammed preferred that to the compact columns, which
   layoutOne(skip, true) can still draw) */
function snug(skip) { return layoutOne(skip); }
function layout() {
  const once = () => { const o = layoutTree(); return genMode() ? byGenerations(o) : o; };
  let o = once(); if (!o || !o.title) return o;
  /* room at the top and the bottom, so the family's name and the last row stand inside the gold circle and not on it */
  for (let i = 0; i < 2; i++) {
    const r = ringOf(o.W, o.H), rx = r.w * .432, u = Math.min(.8, Math.max(60, (o.title.w - 190) * .43) / rx), drop = r.h * (.5 - r.R.p) * (1 - Math.pow(1 - Math.pow(u, 2.1), 1 / 2.1));
    const top = Math.round(Math.max(54, r.inner + drop - 4) / 8) * 8, bot = Math.round(Math.max(86, r.inner + 4) / 8) * 8;
    if (Math.abs(top - PADT) < 12 && Math.abs(bot - PADB) < 12) break;
    PADT = top; PADB = bot; o = once();
  }
  return o;
}
/* the tree can stand as one wide tree, or generation by generation: one band per generation, oldest at the top,
   a long generation wrapping onto more lines, so the whole family takes the shape of a pyramid */
let layoutPick = (() => { try { return localStorage.getItem('ft-layout2') || 'tree'; } catch (e) { return 'tree'; } })();
function genMode() { return layoutPick === 'gen' && !isPairId(treeId); }
function setLayoutPick(v) { layoutPick = v === 'tree' ? 'tree' : 'gen'; try { localStorage.setItem('ft-layout2', layoutPick); } catch (e) {} zoomMode = 'fit'; render(); }
function byGenerations(o) {
  if (!o || !o.members || o.members.length < 3) return o;
  const P = tree.people, at = {}; o.members.forEach(m => { at[m.id] = m; });
  const ids = o.members.map(m => m.id), has = id => !!(id && at[id]);
  const mateOf = id => { const p = P[id]; if (!p) return []; const r = [p.partner, p.partner2].filter(has); ids.forEach(k => { if ((P[k].partner === id || P[k].partner2 === id) && !r.includes(k)) r.push(k); }); return r; };
  /* who are whose children: their own list, and the brothers and sisters standing under a couple above them */
  const kidsOf = {}, addKid = (h, k) => { if (!has(h) || !has(k) || h === k) return; (kidsOf[h] = kidsOf[h] || []); if (!kidsOf[h].includes(k)) kidsOf[h].push(k); };
  ids.forEach(id => { (P[id].kids || []).forEach(k => addKid(id, k)); if (has(P[id].up)) { addKid(P[id].up, id); (P[id].sibs || []).forEach(sb => addKid(P[id].up, sb)); } });
  (tree.sections || []).forEach(q => { if (has(q.root) && has(q.anchor)) addKid(q.root, q.anchor); });
  const parentOfK = {}; Object.keys(kidsOf).forEach(h => kidsOf[h].forEach(k => { if (!parentOfK[k]) parentOfK[k] = h; }));
  /* generations, counted from anyone, then made to start at 0 */
  const adj = {}, link2 = (a, b, d) => { (adj[a] = adj[a] || []).push([b, d]); (adj[b] = adj[b] || []).push([a, -d]); };
  ids.forEach(id => { mateOf(id).forEach(m => link2(id, m, 0)); (P[id].sibs || []).filter(has).forEach(sb => link2(id, sb, 0)); });
  Object.keys(kidsOf).forEach(h => kidsOf[h].forEach(k => link2(h, k, 1)));
  const gen = {};
  ids.forEach(start => { if (gen[start] != null) return; gen[start] = 0; const q = [start]; while (q.length) { const a = q.shift(); (adj[a] || []).forEach(([b, d]) => { if (gen[b] == null) { gen[b] = gen[a] + d; q.push(b); } }); } });
  const g0 = Math.min(...ids.map(id => gen[id])); ids.forEach(id => { gen[id] -= g0; });
  const G = Math.max(...ids.map(id => gen[id])) + 1;
  /* units: a person with their husband or wife (and second one), kept together in the order they stood */
  const unitOf = {}, units = [];
  o.members.slice().sort((a, b) => a.cx - b.cx).forEach(m => {
    if (unitOf[m.id]) return;
    const ms = [m.id].concat(mateOf(m.id).filter(k => !unitOf[k] && gen[k] === gen[m.id]));
    ms.slice(1).forEach(k => mateOf(k).forEach(j => { if (!ms.includes(j) && !unitOf[j] && gen[j] === gen[m.id]) ms.push(j); }));
    const u = { ms: ms.map(k => at[k]).sort((a, b) => a.cx - b.cx), g: gen[m.id] }; ms.forEach(k => { unitOf[k] = u; }); units.push(u);
  });
  units.forEach(u => { u.w = u.ms.reduce((s, m, i) => s + m.w + (i ? CG : 0), 0); u.h = Math.max(...u.ms.map(m => m.h)); u.ph = Math.max(...u.ms.map(m => m.ph)); u.o = Math.min(...u.ms.map(m => m.cx)); });
  const GG = 96, LG = 92, BG = 300, maxW = Math.max(3600, Math.min(5600, Math.sqrt(units.reduce((s, u) => s + u.w * (u.h + 140), 0)) * 1.05));
  const rank = {}, ord = window.FTX && window.FTX.showOrder ? window.FTX.showOrder(tree, o) : null, rank0 = !!ord;
  if (ord) ord.forEach((id, i) => { rank[id] = i; });
  const labelled = new Set((tree.sections || []).map(q => q.root).concat((tree.sides || []).map(sd => P[sd.anchor] && P[sd.anchor].up)).filter(Boolean));
  const lines = [], bands = []; let y = (o.title ? o.title.y + o.title.h : PADT + TITLE_H) + 190;
  for (let g = 0; g < G; g++) {
    /* each family under its parents, in the order the parents stand; a couple between two families in the middle */
    const key = u => { const ps = u.ms.map(m => parentOfK[m.id]).filter(Boolean).map(h => unitOf[h] && unitOf[h].nx); const ok = ps.filter(v => v != null); return ok.length ? ok.reduce((s, v) => s + v, 0) / ok.length : null; };
    const row = units.filter(u => u.g === g); if (!row.length) continue;
    row.forEach(u => { u.k = key(u); u.fam = u.ms.map(m => parentOfK[m.id]).find(Boolean) || null; });
    /* the family's own order (the main person's household first, then the rest of the family, the mother's side,
       the father's side, the families that married in), as in the slideshow; under the parents otherwise */
    const big = 1e9, rk = u => Math.min(...u.ms.map(m => rank[m.id] == null ? big : rank[m.id]));
    row.sort((a, b) => rank0 ? (rk(a) - rk(b)) || (a.o - b.o) : ((a.k == null ? big + a.o : a.k) - (b.k == null ? big + b.o : b.k)) || (a.o - b.o));
    /* wrap into lines, keeping each family of brothers and sisters together when it fits */
    const fams = []; row.forEach(u => { const f = fams[fams.length - 1]; if (f && f.fam === u.fam && u.fam) f.us.push(u); else fams.push({ fam: u.fam, us: [u] }); });
    fams.forEach(f => { f.w = f.us.reduce((s, u, i) => s + u.w + (i ? SG : 0), 0); });
    const ls = []; let cur = null;
    const put = (u, gap) => { if (!cur || (cur.w + gap + u.w > maxW && cur.us.length)) { cur = { us: [], w: 0, gaps: [] }; ls.push(cur); gap = 0; } cur.w += (cur.us.length ? gap : 0) + u.w; cur.gaps.push(cur.us.length ? gap : 0); cur.us.push(u); };
    fams.forEach(f => {
      if (cur && cur.us.length && cur.w + GG + f.w > maxW && f.w <= maxW) cur = null;
      f.us.forEach((u, i) => put(u, i ? SG : GG));
    });
    const band = { g, lines: [], top: y };
    ls.forEach((ln, li) => {
      /* room for a family's name over its couple */
      if ((g || li) && ln.us.some(u => u.ms.some(m => labelled.has(m.id)))) y += 150;
      const h = Math.max(...ln.us.map(u => u.h)); let x = -ln.w / 2;
      ln.us.forEach((u, i) => { x += ln.gaps[i]; let mx = x; u.ms.forEach((m, j) => { m.x = mx; m.y = y + (u.ph - m.ph) / 2; mx += m.w + CG; }); u.x0 = x; u.x1 = x + u.w; u.nx = x + u.w / 2; x += u.w; });
      ln.top = y; ln.bottom = y + h; ln.g = g; ln.i = li; band.lines.push(ln); lines.push(ln);
      y += h + (li < ls.length - 1 ? LG : 0);
    });
    band.bottom = y; bands[g] = band; y += BG;
  }
  const allX = units.map(u => u.x0).concat(units.map(u => u.x1)), minX = Math.min(...allX), maxX = Math.max(...allX);
  const W = Math.round(Math.max(maxX - minX, 600) + 2 * PADX), dx = W / 2, H = Math.round(y - BG + PADB + 40);
  o.members.forEach(m => { m.x += dx; m.cx = m.x + m.w / 2; m.px = m.cx - m.pw / 2; m.py = m.y; });
  units.forEach(u => { u.x0 += dx; u.x1 += dx; u.nx += dx; });
  /* the lines: husband and wife side by side, and each couple down to their children through the gaps */
  const wire = new Path2D(), notes = [], R = 14;
  const gapsOf = ln => { const xs = []; ln.us.forEach((u, i) => { if (i) xs.push((ln.us[i - 1].x1 + u.x0) / 2); }); xs.push(ln.us[0].x0 - 40, ln.us[ln.us.length - 1].x1 + 40); return xs; };
  const near = (xs, x) => xs.reduce((b, v) => Math.abs(v - x) < Math.abs(b - x) ? v : b, xs[0]);
  units.forEach(u => {
    for (let i = 1; i < u.ms.length; i++) { const a = u.ms[i - 1], b = u.ms[i], hy = (a.py + a.ph / 2 + b.py + b.ph / 2) / 2; wire.moveTo(a.px + a.pw, hy); wire.lineTo(b.px, hy); }
    for (let i = 0; i < u.ms.length; i++) for (let j = i + 1; j < u.ms.length; j++) {
      const a = u.ms[i], b = u.ms[j]; if (!(P[a.id].partner === b.id || P[b.id].partner === a.id)) continue;
      const w = P[b.id].wed || P[a.id].wed, q = dp(w); if (!w) continue;
      notes.push({ x: (a.cx + b.cx) / 2, y: Math.max(a.y + a.h, b.y + b.h) + 8, max: Math.abs(b.cx - a.cx) - 30, text: LNG.t('Married') + ' ' + showDate(w), short: q.y ? LNG.t('Married') + ' ' + LNG.num(q.y) : '' });
    }
  });
  const lineOf = m => lines.find(ln => ln.us.includes(unitOf[m.id]));
  let fi = 0;
  Object.keys(kidsOf).forEach(h => {
    const hu = unitOf[h], hm = at[h]; if (!hu) return;
    const mate = hu.ms.find(m => m.id !== h && (P[h].partner === m.id || P[m.id].partner === h)), ox = mate ? (hm.cx + mate.cx) / 2 : hm.cx;
    const hl = lineOf(hm), byLine = new Map();
    kidsOf[h].forEach(k => { const km = at[k]; if (!km || gen[k] !== gen[h] + 1) return; const kl = lineOf(km); if (!byLine.has(kl)) byLine.set(kl, []); byLine.get(kl).push(km); });
    byLine.forEach((ks, kl) => {
      const st = (fi++ % 4) * 9, band = bands[hl.g], kb = bands[kl.g];
      const xs = ks.map(m => m.cx), x0 = Math.min(...xs), x1 = Math.max(...xs), tx = (x0 + x1) / 2;
      let cx = ox, cy = Math.max(hm.y + hm.h, mate ? mate.y + mate.h : 0) + (mate && (P[mate.id].wed || P[h].wed) && dp(P[mate.id].wed || P[h].wed) ? 30 : 6);
      const pts = [[cx, cy]], go = (nx, ny) => { if (nx !== cx) { pts.push([nx, cy]); cx = nx; } if (ny !== cy) { pts.push([cx, ny]); cy = ny; } };
      go(cx, hl.bottom + 46 + st);
      band.lines.slice(hl.i + 1).forEach(ln => { go(near(gapsOf(ln), cx), cy); go(cx, ln.bottom + 46 + st); });
      go(cx, band.bottom + 70 + st);
      kb.lines.slice(0, kl.i).forEach(ln => { go(near(gapsOf(ln), tx), cy); go(cx, ln.bottom + 46 + st); });
      const barY = kl.top - 28; go(tx, cy); go(tx, barY);
      /* every turn is rounded, the way a gold wire bends */
      pts.forEach((p, i) => {
        if (!i) { wire.moveTo(p[0], p[1]); return; }
        const n = pts[i + 1], a = pts[i - 1]; if (!n) { wire.lineTo(p[0], p[1]); return; }
        const d1 = Math.hypot(p[0] - a[0], p[1] - a[1]), d2 = Math.hypot(n[0] - p[0], n[1] - p[1]), r = Math.min(R, d1 / 2, d2 / 2); if (r < 1) { wire.lineTo(p[0], p[1]); return; }
        wire.lineTo(p[0] - (p[0] - a[0]) / d1 * r, p[1] - (p[1] - a[1]) / d1 * r); wire.quadraticCurveTo(p[0], p[1], p[0] + (n[0] - p[0]) / d2 * r, p[1] + (n[1] - p[1]) / d2 * r);
      });
      if (ks.length > 1) { wire.moveTo(x0, barY); wire.lineTo(x1, barY); }
      const done = new Set();
      ks.forEach(m => {
        if (done.has(m.id)) return;
        const t = P[m.id].twin && ks.find(k => k.id === P[m.id].twin);
        if (t) { /* twins: both lines start from one point, like a V */ const vx = (m.cx + t.cx) / 2; wire.moveTo(vx, barY); wire.lineTo(m.cx, m.y - 4); wire.moveTo(vx, barY); wire.lineTo(t.cx, t.y - 4); done.add(t.id); }
        else { wire.moveTo(m.cx, barY); wire.lineTo(m.cx, m.y - 4); }
        done.add(m.id);
      });
    });
  });
  /* brothers and sisters with no parents on the tree: a short line over them */
  ids.forEach(id => (P[id].sibs || []).filter(has).forEach(sb => { if (parentOfK[id] && parentOfK[sb]) return; const a = at[id], b = at[sb]; if (gen[id] !== gen[sb]) return; const yb = Math.min(a.y, b.y) - 16; wire.moveTo(a.cx, a.y - 4); wire.lineTo(a.cx, yb); wire.lineTo(b.cx, yb); wire.lineTo(b.cx, b.y - 4); }));
  /* the family names over the couples they belong to */
  const subs = [];
  const nameOver = (h, text, sub) => { const m = at[h]; if (!m || !text) return; const u = unitOf[h], w = Math.max(smallTitleW(text, 32) + 190, 470); subs.push({ text, size: 32, x: (u.x0 + u.x1) / 2 - w / 2, y: u.ms[0].y - 128, w, h: 72, sub }); };
  (tree.sections || []).forEach(q => nameOver(q.root, ((LNG.ar && q.titleAr) || q.title || '').toUpperCase(), whoseFamily(q.anchor)));
  (tree.sides || []).forEach(sd => { const a = P[sd.anchor]; if (a && a.up) nameOver(a.up, ((LNG.ar && sd.titleAr) || sd.title || '').toUpperCase(), whoseFamily(sd.anchor)); });
  const title = o.title ? Object.assign({}, o.title, { x: W / 2 - o.title.w / 2 }) : o.title;
  return otherLinks(Object.assign({}, o, { W, H, wire, notes, leaves: [], joints: [], segs: [], bars: [], posts: [], links: [], marks: [], subtitles: subs, title, others: [], focus: { x: W / 2, y: H * .4 } }));
}
function layoutTree() {
  const secs = tree.sections || [];
  if (!secs.length) return otherLinks(sideTitles(centerOnStar(snug())));
  const saved = tree, main = snug();
  const parts = secs.map(x => { tree = Object.assign({}, saved, { rootId: x.root, sections: [], title: x.title, titleAr: x.titleAr }); try { return snug(x.anchor ? [x.anchor] : []); } finally { tree = saved; } });
  kinG = null;
  /* Married-in families sit in a band under our tree, each as close as it can get to the person it belongs to,
     wrapping onto more rows as the family grows. Our tree stays in the middle. A numbered gold medal on that person
     and on the family's title shows which family is whose, without lines crossing the tree. */
  const box = q => { const xs = q.members.map(m => m.x).concat([q.title.x]), xe = q.members.map(m => m.x + m.w).concat([q.title.x + q.title.w]); return { l: Math.min(...xs), r: Math.max(...xe) }; };
  const mb = box(main), sx0 = starX(main), mid = sx0 != null ? sx0 : (mb.l + mb.r) / 2, GAPX = 56, GAPY = 30;
  const items = parts.map((q, i) => { const x = secs[i], a1 = main.members.find(m => m.id === x.anchor), b = box(q); return { q, x, a1, b, w: b.r - b.l, want: a1 ? a1.cx : mid, n: 0 }; })
    .sort((u, v) => u.want - v.want);
  items.forEach((it, i) => { it.n = i + 1; });
  /* each family slides up into the free space under our tree, as close to its person as it can get:
     a skyline of everything already placed tells how low it has to sit at any spot */
  const sky = main.members.map(m => ({ l: m.x - 10, r: m.x + m.w + 10, b: m.y + m.h + 34 }));
  sky.push({ l: main.title.x, r: main.title.x + main.title.w, b: main.title.y + main.title.h + 40 });
  const floor = (l, r) => sky.reduce((y, k) => k.r > l - GAPX / 2 && k.l < r + GAPX / 2 ? Math.max(y, k.b) : y, 0);
  const band = Math.max(mb.r - mb.l, 1400), minL = mid - band / 2, maxR = mid + band / 2;
  items.forEach(it => {
    const top = it.q.title.y - 14, tall = it.q.H - top - PADB + 24;
    let best = null;
    for (let k = -8; k <= 8; k++) {
      const l = Math.min(Math.max(it.want - it.w / 2 + k * it.w / 4, minL), Math.max(minL, maxR - it.w)), y = floor(l, l + it.w) + GAPY;
      const score = y + Math.abs(l + it.w / 2 - it.want) * .35;
      if (!best || score < best.score) best = { l, y, score };
    }
    it.l = best.l; it.dx = it.l - it.b.l; it.dy = best.y - top;
    sky.push({ l: it.l, r: it.l + it.w, b: best.y + tall });
  });
  const y = Math.max(...sky.map(k => k.b)) + GAPY;
  let lo = mb.l, hi = mb.r; items.forEach(it => { lo = Math.min(lo, it.l); hi = Math.max(hi, it.l + it.w); });
  /* the couple in the middle, unless that would leave a large empty half */
  const halfC = Math.max(mid - lo, hi - mid) + PADX, halfT = (hi - lo) / 2 + PADX, useC = halfC <= halfT * 1.12;
  const half = useC ? halfC : halfT, W = Math.round(2 * half), sx = half - (useC ? mid : (lo + hi) / 2), H = Math.round(Math.max(main.H, y - GAPY + PADB));
  const wire = new Path2D(), out = { W, H, members: [], segs: [], joints: [], notes: [], leaves: [], wire, subtitles: [], marks: [], links: [], bars: [], posts: [], focus: { x: W / 2, y: H * .45 } };
  const put = (q, dx, dy) => {
    q.members.forEach(m => { m.x += dx; m.cx += dx; m.px += dx; m.y += dy; m.py += dy; out.members.push(m); });
    q.notes.forEach(n => { n.x += dx; n.y += dy; out.notes.push(n); });
    q.leaves.forEach(f => { f.x += dx; f.y += dy; out.leaves.push(f); });
    q.joints.forEach(j => out.joints.push([j[0] + dx, j[1] + dy, j[2]]));
    (q.bars || []).forEach(b => out.bars.push({ y: b.y + dy, l: b.l + dx, r: b.r + dx }));
    (q.posts || []).forEach(b => out.posts.push({ x: b.x + dx, t: b.t + dy, b: b.b + dy }));
    wire.addPath(q.wire, new DOMMatrix([1, 0, 0, 1, dx, dy]));
  };
  put(main, sx, 0);
  out.title = Object.assign({}, main.title, { x: (W - main.title.w) / 2 });
  items.forEach(it => {
    put(it.q, it.dx + sx, it.dy);
    out.subtitles.push(Object.assign({}, it.q.title, { x: it.q.title.x + it.dx + sx, y: it.q.title.y + it.dy, n: it.n, sub: whoseFamily(it.x.anchor) }));
    if (it.a1) out.marks.push({ m: it.a1, n: it.n });
  });
  /* a line from the person in our tree to their parents' little tree. It runs along the gap under their row, then down
     through a gap between frames to the parents; where it has to cross a branch it is drawn with a dark edge, so it reads
     as passing over it, and frames are painted over it */
  items.forEach(it => {
    const a = it.a1; if (!a) return;
    const root = tree.people[it.x.root], fa = it.q.members.find(m => m.id === it.x.root), mo = fa && root && root.partner && it.q.members.find(m => m.id === root.partner);
    if (!fa) return;
    /* it comes down through the nearest gap between frames and ends on the family's name, from above */
    const tx = it.q.title.x + it.q.title.w / 2 + it.dx + sx, ty = it.q.title.y + it.dy + 10;
    const y0 = a.y + a.h + 6, gy = y0 + 22, top = it.dy + it.q.title.y - 20;
    /* a family standing beside ours, up level with it, gets no line: any line would have to climb over everyone.
       Its name already says whose family it is */
    if (top < gy + 60) return;
    const below = out.members.filter(m => m.y + m.h > gy && m.y < top);
    const free = x => below.every(m => x < m.x - 12 || x > m.x + m.w + 12);
    let cx = tx;
    for (let k = 0; k < 200; k++) { const c1 = tx + k * 8, c2 = tx - k * 8; if (free(c1)) { cx = c1; break; } if (free(c2)) { cx = c2; break; } }
    const pts = [[a.cx, y0], [a.cx, gy], [cx, gy], [cx, top - 24], [tx, top - 24], [tx, ty]];
    const hops = [];
    /* every place it crosses a straight branch: a small bridge there, so it jumps over instead of joining */
    for (let i = 0; i < pts.length - 1; i++) {
      const [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
      if (Math.abs(x1 - x2) < .5) { const lo = Math.min(y1, y2) + 24, hi = Math.max(y1, y2) - 24; out.bars.forEach(b => { if (b.l < x1 - 10 && b.r > x1 + 10 && b.y > lo && b.y < hi) hops.push({ x: x1, y: b.y, v: true }); }); }
      else if (Math.abs(y1 - y2) < .5) { const lo = Math.min(x1, x2) + 24, hi = Math.max(x1, x2) - 24; out.posts.forEach(p => { if (p.t < y1 - 10 && p.b > y1 + 10 && p.x > lo && p.x < hi) hops.push({ x: p.x, y: y1, v: false }); }); }
    }
    out.links.push({ pts, hops, n: it.n });
  });
  return otherLinks(sideTitles(out));
}
/* how wide another family's name is drawn (see ribbon) */
function smallTitleW(text, size) { const q = Math.min(size, 32) * .96; font(mctx, 700, q, FD); return mctx.measureText(text).width + q * .05 * text.length; }
const whoseFamily = id => { const who = tree.people[id], first = who ? ((LNG.ar ? who.ar.trim() || who.name.trim() : who.name.trim()).split(/\s+/)[0] || label(who)) : ''; return first ? (LNG.ar ? 'عائلة ' + first : first + '’s family') : ''; };
/* In the whole family, the father's and the mother's own families stand beside them in our tree. Each gets its name
   over the father's or mother's parents, the same way a married-in family is named, kept clear of the other names. */
/* a child of an earlier marriage is joined by a dashed gold line to the other parent, wherever that parent stands */
function otherLinks(o) {
  if (!o || !o.members || !tree) return o;
  /* twins get a small note under the two of them */
  const tw = {}; o.members.forEach(m => { tw[m.id] = m; });
  o.notes = (o.notes || []).slice();
  o.members.forEach(m => { const q = tree.people[m.id], t = q && q.twin && tw[q.twin]; if (!t || m.id > t.id) return; o.notes.push({ x: (m.cx + t.cx) / 2, y: Math.max(m.y + m.h, t.y + t.h) + 8, max: Math.abs(t.cx - m.cx) + m.w, text: LNG.ar ? 'توأم' : 'Twins', short: LNG.ar ? 'توأم' : 'Twins' }); });
  const at = {}; o.members.forEach(m => { at[m.id] = m; });
  o.others = [];
  o.members.forEach(m => {
    const q = tree.people[m.id], b = q && q.other && at[q.other]; if (!b) return;
    const y0 = m.y - 4, y1 = b.y + b.h + 6, mid = b.y + b.h < m.y ? (b.y + b.h + m.y) / 2 : Math.min(m.y, b.y) - 40;
    o.others.push({ pts: [[m.cx, y0], [m.cx, mid], [b.cx, mid], [b.cx, b.y + b.h < m.y ? y1 : b.y - 4]], hops: [] });
  });
  return o;
}
function sideTitles(o) {
  const sides = tree.sides || [], P = tree.people; if (!sides.length || !o.title) return o;
  o.subtitles = o.subtitles || [];
  sides.forEach(sd => {
    const a = P[sd.anchor], up = a && a.up, g1 = up && o.members.find(m => m.id === up); if (!g1) return;
    const g2 = P[up].partner && o.members.find(m => m.id === P[up].partner), cx = g2 ? (g1.cx + g2.cx) / 2 : g1.cx;
    const text = ((LNG.ar && sd.titleAr) || sd.title || '').toUpperCase(); if (!text) return;
    const w = Math.max(smallTitleW(text, 32) + 190, 470), h = 72, y = Math.min(o.title.y, Math.min(g1.y, g2 ? g2.y : g1.y) - 134);
    const t = { text, size: 32, x: cx - w / 2, y, w, h, sub: whoseFamily(sd.anchor) };
    for (let k = 0; k < 4; k++) {
      [o.title].concat(o.subtitles).forEach(b => {
        if (t.y >= b.y + b.h + 30 || t.y + t.h + 30 <= b.y || t.x >= b.x + b.w || t.x + t.w <= b.x) return;
        t.x = t.x + t.w / 2 < b.x + b.w / 2 ? b.x - t.w : b.x + b.w;
      });
      t.x = clamp(t.x, PADX / 2, o.W - PADX / 2 - t.w);
    }
    o.subtitles.push(t);
  });
  return o;
}
function layoutOne(skip, compact) {
  kinG = null;
  const P = tree.people, rowH = [], seen = new Set(skip || []), cores = [], members = [], groups = [];
  const ok = id => P[id] && !seen.has(id);
  const unit = (id, flip) => {
    seen.add(id);
    const ms = [measure(id)], p = P[id];
    if (p.partner && ok(p.partner)) { seen.add(p.partner); ms.push(measure(p.partner)); }
    if (ms[1] && p.partner2 && ok(p.partner2)) { seen.add(p.partner2); ms.push(measure(p.partner2)); }
    /* the order on the page: second spouse, the person, first spouse (mirrored on the right-hand side of the tree) */
    const order = ms[2] ? (flip ? [ms[1], ms[0], ms[2]] : [ms[2], ms[0], ms[1]]) : ms;
    const top = Math.max(...ms.map(m => m.ph)); let x = 0;
    order.forEach((m, i) => { m.dx = x; m.dy = (top - m.ph) / 2; x += m.w + (i < order.length - 1 ? CG : 0); });
    return { id, members: ms, unitW: x, unitH: Math.max(...ms.map(m => m.dy + m.h)), kids: [] };
  };
  const span = list => list.reduce((s, k) => s + k.subW, 0) + SG * Math.max(0, list.length - 1);
  /* brothers and sisters stand oldest to youngest, left to right, once their birth years are known;
     anyone without a year keeps the place they were put in */
  const byAge = list => {
    const dated = list.map((id, i) => ({ id, i, d: P[id] && dp(P[id].born).y ? P[id].born : '' })).filter(x => x.d);
    if (dated.length < 2) return list;
    const sorted = dated.slice().sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : a.i - b.i), out = list.slice();
    dated.forEach((x, k) => { out[x.i] = sorted[k].id; });
    return out;
  };
  /* the person in the middle (with their husband or wife) stands in the middle of their brothers and sisters: the others keep
     their order, oldest to youngest, split so that both sides are as wide as each other */
  const star = centerIds().find(id => P[id]);
  /* is that person anywhere in this block: in the couple, among their children, or their brothers and sisters */
  const holds = b => b.core.members.some(m => m.id === star) || b.core.kids.some(holds) || b.sibs.some(holds);
  const starMiddle = c => {
    if (!star || c.members[2] || c.kids.length < 2) return;
    const i = c.kids.findIndex(holds); if (i < 0) return;
    const f = c.kids[i], others = c.kids.filter((_, j) => j !== i), fc = f.coreOff + f.core.subW / 2, total = span(c.kids);
    let best = i, bd = Infinity;
    for (let k = 0, lw = 0; k <= others.length; lw += k < others.length ? others[k].subW + SG : 0, k++) {
      const d = Math.abs(lw + fc - total / 2) + Math.abs(k - i) * .01;
      if (d < bd) { bd = d; best = k; }
    }
    c.kids = others.slice(0, best).concat([f], others.slice(best));
  };
  const block = (id, depth) => {
    const c = unit(id); c.depth = depth; rowH[depth] = Math.max(rowH[depth] || 0, c.unitH);
    /* children of the second marriage stand on that side */
    const two = !!c.members[2], kidsIn = two ? byAge(P[id].kids.filter(k => P[k] && P[k].half)).concat(byAge(P[id].kids.filter(k => !(P[k] && P[k].half)))) : byAge(P[id].kids);
    kidsIn.forEach(k => { if (ok(k)) c.kids.push(block(k, depth + 1)); });
    starMiddle(c);
    /* a very wide tree is made compact: a big family of children who have no families of their own yet stands in two
       or three columns under their parents, row under row, instead of one long line */
    if (compact && !c.members[2] && c.kids.length >= 3 && c.kids.every(k => !k.core.kids.length && !k.sibs.length && k.core.members.length === 1)) {
      const n = c.kids.length, cols = n >= 7 ? 3 : 2;
      c.grid = { cols, rows: Math.ceil(n / cols), cw: Math.max(...c.kids.map(k => k.subW)), kh: Math.max(...c.kids.map(k => k.core.unitH)) };
      c.kidsW = cols * c.grid.cw + (cols - 1) * SG;
    } else c.kidsW = span(c.kids);
    c.subW = Math.max(c.unitW, c.kidsW);
    const left = [], right = [], q = c.members[1], uo = (c.subW - c.unitW) / 2;
    /* half brothers and sisters go furthest out, under the parent's other marriage */
    /* on the left the person stands at the right-hand end of their brothers and sisters, on the right at the left-hand end,
       so a couple always stays together in the middle */
    const isHalf = s => P[s] && P[s].half, ls = byAge(P[id].sibs), rs = q ? byAge(P[q.id].sibs) : [];
    ls.filter(isHalf).concat(ls.filter(s => !isHalf(s))).forEach(s => { if (ok(s)) left.push(block(s, depth)); });
    rs.filter(s => !isHalf(s)).concat(rs.filter(isHalf)).forEach(s => { if (ok(s)) right.push(block(s, depth)); });
    /* a relative with nobody below them ("flat") sits right beside the couple; one with children stays clear of the rows below */
    let top = uo, low = 0;
    for (let i = left.length - 1; i >= 0; i--) { const s = left[i]; s.off = (s.flat ? top : Math.min(top, low)) - SG - s.subW; top = s.off; if (!s.flat) low = s.off; }
    top = uo + c.unitW; low = c.subW;
    right.forEach(s => { s.off = (s.flat ? top : Math.max(top, low)) + SG; top = s.off + s.subW; if (!s.flat) low = top; });
    const sibs = left.concat(right), lo = Math.min(0, ...sibs.map(s => s.off)), hi = Math.max(c.subW, ...sibs.map(s => s.off + s.subW));
    sibs.forEach(s => { s.off -= lo; });
    return { core: c, left, right, sibs, depth, coreOff: -lo, subW: hi - lo, flat: !c.kids.length && sibs.every(s => s.flat) };
  };
  const root = block(tree.rootId, 0), ups = [];
  root.core.members.forEach((m, i) => { const g = P[m.id].up; if (g && ok(g)) { const u = unit(g, i === 1); u.below = m.id; ups.push(u); } });
  const upH = ups.length ? Math.max(...ups.map(u => u.unitH)) : 0, y0 = PADT + TITLE_H;
  const rowY = []; let y = y0 + (upH ? upH + VG : 0);
  rowH.forEach((h, d) => { rowY[d] = y; y += h + VG; });
  let H = Math.round(y - VG + PADB), gridBottom = 0;
  const GRIDV = 52;

  const setM = u => u.members.forEach(m => { m.x = u.x + m.dx; m.y = u.y + m.dy; m.cx = m.x + m.w / 2; m.px = m.cx - m.pw / 2; m.py = m.y; members.push(m); });
  const placeBlock = (b, x0) => {
    const c = b.core, cx0 = x0 + b.coreOff;
    c.x = cx0 + (c.subW - c.unitW) / 2; c.y = rowY[c.depth] + (c.yo || 0); setM(c); cores.push(c);
    let kx = cx0 + (c.subW - c.kidsW) / 2;
    if (c.grid) {
      const g = c.grid;
      c.kids.forEach((k, i) => { const col = i % g.cols, row = Math.floor(i / g.cols); k.core.yo = row * (g.kh + GRIDV); placeBlock(k, kx + col * (g.cw + SG) + (g.cw - k.subW) / 2); });
      gridBottom = Math.max(gridBottom, rowY[c.depth + 1] + (g.rows - 1) * (g.kh + GRIDV) + g.kh);
    } else c.kids.forEach(k => { placeBlock(k, kx); kx += k.subW + SG; });
    b.sibs.forEach(s => placeBlock(s, x0 + s.off));
    const a = b.core.members[0], q = b.core.members[1], top = rowY[b.depth];
    if (b.left.length || P[a.id].up) groups.push({ ms: b.left.map(l => l.core.members[0]).concat([a]), top, owner: a.id });
    if (q && (b.right.length || P[q.id].up)) groups.push({ ms: [q].concat(b.right.map(r => r.core.members[0])), top, owner: q.id });
  };
  placeBlock(root, 0);
  if (gridBottom) H = Math.max(H, Math.round(gridBottom + VG * .4 + PADB));
  ups.forEach(u => {
    const g = groups.find(k => k.owner === u.below), xs = g.ms.map(m => m.cx), a = u.members[0], b = u.members[1];
    u.x = (Math.min(...xs) + Math.max(...xs)) / 2 - (b ? (a.dx + a.w / 2 + b.dx + b.w / 2) / 2 : a.w / 2); u.y = y0; g.up = u;
  });
  if (ups.length === 2) { const over = ups[0].x + ups[0].unitW + SG - ups[1].x; if (over > 0) { ups[0].x -= over / 2; ups[1].x += over / 2; } }
  ups.forEach(setM);
  /* the grandparents' own brothers and sisters stand beside them on the same row: the husband's to the left,
     the wife's to the right, each joined to them by a short line above */
  const upSibs = [];
  ups.forEach(u => {
    const ms = u.members, lo = ms.reduce((p, m) => m.x < p.x ? m : p), hi = ms.reduce((p, m) => m.x + m.w > p.x + p.w ? m : p);
    [[ms[0], ms[0] === hi && ms.length > 1 ? 1 : -1], [ms[1], 1]].forEach(([m, dir]) => {
      if (!m || !P[m.id]) return;
      let edge = dir < 0 ? lo.x : hi.x + hi.w;
      (P[m.id].sibs || []).filter(ok).forEach(sid => {
        seen.add(sid); const q = measure(sid);
        q.x = dir < 0 ? edge - SG - q.w : edge + SG; edge = dir < 0 ? q.x : q.x + q.w;
        q.y = m.y + (m.ph - q.ph) / 2; q.cx = q.x + q.w / 2; q.px = q.cx - q.pw / 2; q.py = q.y; members.push(q); upSibs.push([m, q]);
      });
    });
  });

  const minX = Math.min(...members.map(m => m.x)), maxX = Math.max(...members.map(m => m.x + m.w));
  const inner = Math.max(maxX - minX, 600), W = Math.round(inner + 2 * PADX), sh = PADX - minX + (inner - (maxX - minX)) / 2;
  members.forEach(m => { m.x += sh; m.cx += sh; m.px += sh; });

  /* the branches: smooth gold curves. A couple's two lines sweep together under them; a few children hang from that point
     on their own curves, a big family hangs from a bar with rounded shoulders. Small gold leaves grow here and there. */
  const wire = new Path2D(), leaves = [], notes = [], segs = [], joints = [], bars = [], posts = [], R = 16;
  upSibs.forEach(([m, q]) => { const yb = Math.min(m.py, q.py) - 14; wire.moveTo(m.cx, m.py); wire.lineTo(m.cx, yb); wire.lineTo(q.cx, yb); wire.lineTo(q.cx, q.py); });
  let nLeaf = 0;
  const drops = (xs, tops, by, ax) => {
    const lo = Math.min(...xs, ax == null ? Infinity : ax), hi = Math.max(...xs, ax == null ? -Infinity : ax);
    const rOf = i => Math.max(4, Math.min(R, tops[i] - by - 2));
    const loIn = xs.some(x => Math.abs(x - lo) < .5) && (ax == null || Math.abs(ax - lo) > .5), hiIn = xs.some(x => Math.abs(x - hi) < .5) && (ax == null || Math.abs(ax - hi) > .5);
    const bl = loIn ? lo + rOf(xs.findIndex(x => Math.abs(x - lo) < .5)) : lo, bh = hiIn ? hi - rOf(xs.findIndex(x => Math.abs(x - hi) < .5)) : hi;
    if (bh - bl > .5) { wire.moveTo(bl, by); wire.lineTo(bh, by); bars.push({ y: by, l: bl, r: bh }); }
    xs.forEach((x, i) => {
      const r = rOf(i), left = x - lo > .5, right = hi - x > .5;
      posts.push({ x, t: by, b: tops[i] });
      if (left) { wire.moveTo(x - r, by); wire.quadraticCurveTo(x, by, x, by + r); }
      if (right) { wire.moveTo(x + r, by); wire.quadraticCurveTo(x, by, x, by + r); }
      wire.moveTo(x, left || right ? by + r : by); wire.lineTo(x, tops[i]);
    });
    return { lo, hi };
  };
  const sCurve = (x0, y0, x1, y1, k) => { const d = y1 - y0; wire.moveTo(x0, y0); wire.bezierCurveTo(x0, y0 + d * (k || .55), x1, y1 - d * .5, x1, y1); };
  const sprout = (x, y, ang, sz, n) => leaves.push({ x, y, ang, s: sz || 11, n });
  const link = (a, b, bottom, kids, bar) => {
    const sy = a.y + a.h + 6, jy = bottom + 48, by = bottom + 66; let ax = a.cx;
    const xs = kids.map(m => m.cx), tops = kids.map(m => m.y - 4);
    const near = !bar && kids.length && kids.length <= 3 && Math.max(...xs.map(x => Math.abs(x - (b ? (a.cx + b.cx) / 2 : a.cx)))) <= 260;
    if (b) {
      ax = (a.cx + b.cx) / 2;
      /* husband and wife joined by a gold line across the gap between their frames, unless someone stands between them */
      const l = a.cx < b.cx ? a : b, r = l === a ? b : a, x0 = l.px + l.pw, x1 = r.px, hy = (l.py + l.ph / 2 + r.py + r.ph / 2) / 2;
      if (x1 - x0 > 6 && !members.some(m => m !== l && m !== r && m.px < x1 && m.px + m.pw > x0 && m.py < hy && m.py + m.ph > hy)) { wire.moveTo(x0, hy); wire.lineTo(x1, hy); }
      const meet = kids.length && !near ? by : jy, sb = b.y + b.h + 6;
      sCurve(a.cx, sy, ax, meet, .82); sCurve(b.cx, sb, ax, meet, .82);
      if (!kids.length) { joints.push([ax, meet, 4]); }
      /* a leaf on one of the two lines, alternating sides through the tree */
      const side = nLeaf++ % 2 ? a : b, sx = side.cx + (ax - side.cx) * .08, syy = (side === a ? sy : sb) + (meet - (side === a ? sy : sb)) * .3;
      if (!P[b.id].wed) sprout(sx, syy, side.cx < ax ? Math.PI + .5 : -.5, 11);
      /* an olive sprig where the two lines meet */
      if (kids.length) { sprout(ax - 3, meet - 1, Math.PI + (near ? .06 : .5), 12, 2); sprout(ax + 3, meet - 1, near ? -.06 : -.5, 12, 2); }
      else sprout(ax, meet, Math.PI / 2, 12, 3);
      const w = P[b.id].wed, q = dp(w);
      if (w) notes.push({ x: ax, y: Math.max(sy, sb) + 7, max: Math.abs(b.cx - a.cx) - 30, text: LNG.t('Married') + ' ' + showDate(w), short: q.y ? LNG.t('Married') + ' ' + LNG.num(q.y) : '' });
      if (!kids.length) return;
      if (near) { xs.forEach((x, i) => sCurve(ax, jy, x, tops[i])); return; }
    } else {
      if (!kids.length) return;
      if (near) { xs.forEach((x, i) => sCurve(ax, sy, x, tops[i])); return; }
      wire.moveTo(ax, sy); wire.lineTo(ax, by - R); wire.quadraticCurveTo(ax, by, ax - R, by); wire.moveTo(ax, by - R); wire.quadraticCurveTo(ax, by, ax + R, by);
    }
    const span = drops(xs, tops, by, ax);
    /* and leaves along a long branch, on both sides, thinning towards its ends */
    if (kids.length >= 3) [[span.lo, -1], [span.hi, 1]].forEach(([end, d]) => { const len = Math.abs(end - ax) - 70; for (let q = 118, n = 0; q < len; q += 172, n++) sprout(ax + d * q, by - 1, d > 0 ? -.62 : Math.PI + .62, 11.5, n % 3 === 2 ? 4 : n % 2); });
  };
  /* children standing in columns: the first row hangs from the bar as usual; a line runs down between the first two
     columns to a short bar over each row below */
  const gridLink = (u, bottom) => {
    const g = u.grid, ms = u.kids.map(k => k.core.members[0]), by = bottom + 66;
    link(u.members[0], u.members[1], bottom, ms.slice(0, g.cols), true);
    const sx = (ms[0].cx + ms[1].cx) / 2; let last = by;
    for (let r = 1; r < g.rows; r++) {
      const row = ms.slice(r * g.cols, (r + 1) * g.cols), yr = Math.min(...row.map(m => m.y)) - 26;
      drops(row.map(m => m.cx), row.map(m => m.y - 4), yr, sx); last = yr;
    }
    wire.moveTo(sx, by); wire.lineTo(sx, last); posts.push({ x: sx, t: by, b: last });
  };
  cores.forEach(u => {
    const kids = u.kids.map(k => k.core.members[0]), m2 = u.members[2], bottom = rowY[u.depth] + rowH[u.depth];
    if (u.grid) { gridLink(u, bottom); return; }
    if (!m2) { link(u.members[0], u.members[1], bottom, kids); return; }
    link(u.members[0], u.members[1], bottom, kids.filter(k => !P[k.id].half));
    link(u.members[0], m2, bottom, kids.filter(k => P[k.id].half));
  });
  groups.forEach(g => {
    if (g.up) {
      const m2 = g.up.members[2], half = m2 ? g.ms.filter(m => P[m.id].half) : [];
      link(g.up.members[0], g.up.members[1], y0 + upH, g.ms.filter(m => !half.includes(m)));
      if (m2) link(g.up.members[0], m2, y0 + upH, half);
      return;
    }
    if (g.ms.length < 2) return;
    /* brothers and sisters with no parents shown: a rounded arch over their frames.
       Below the top row a parents' bar already runs at the usual height, so an in-law's arch sits lower */
    const by = g.top - (g.top > rowY[0] + 1 ? 12 : 26);
    drops(g.ms.map(m => m.cx), g.ms.map(m => m.y - 4), by, null);
  });

  const text = ((LNG.ar && tree.titleAr) || tree.title || 'Family Tree').toUpperCase();
  let ts = 57;
  const tw = () => { font(mctx, 700, ts, FD); return mctx.measureText(text).width + ts * .05 * text.length; };
  while (ts > 18 && tw() > W - 2 * PADX - 180) ts--;
  const bw = Math.min(W - 2 * PADX, Math.max(tw() + 190, 470));
  return { W, H, members, segs, joints, notes, wire, leaves, bars, posts,
    title: { text, size: ts, x: (W - bw) / 2, y: PADT, w: bw, h: 72 },
    focus: { x: W / 2, y: H * .5 } };
}

/* ---------- painting ---------- */
/* ---------- painting style: gold leaf and kintsugi cracks on black stone, taken from the family's zodiac painting ---------- */
const ART = {};
const ART_V = '?v=62', artWant = {}, artWait = {};
function artLoad(k, file) { if (artWant[k]) return; artWant[k] = 1; const im = new Image(); im.onload = () => { ART[k] = im; if (k === 'gold') ART.silver = greyOf(im); renderSoon(); (artWait[k] || []).forEach(f => f()); delete artWait[k]; }; im.onerror = () => { setTimeout(() => { artWant[k] = 0; }, 4000); }; im.src = 'art/' + (file || k) + '.webp' + ART_V; }
['paper', 'gold', 'enso', 'stone', 'corners', 'veins', 'em-shrine', 'em-gate', 'em-lam', 'em-zig', 'em-cuneL', 'em-cuneR', 'frame', 'latin', 'arabic', 'star', 'leaves', 'rule'].forEach(k => artLoad(k));
function greyOf(im) {
  const cv2 = document.createElement('canvas'); cv2.width = im.naturalWidth; cv2.height = im.naturalHeight;
  const g = cv2.getContext('2d'); g.drawImage(im, 0, 0);
  try { const d = g.getImageData(0, 0, cv2.width, cv2.height), a = d.data; for (let i = 0; i < a.length; i += 4) { const v = Math.min(255, (a[i] * .3 + a[i + 1] * .59 + a[i + 2] * .11) * 1.12); a[i] = v; a[i + 1] = v * 1.01; a[i + 2] = Math.min(255, v * 1.06); } g.putImageData(d, 0, 0); } catch (e) {}
  return cv2;
}
/* the gold leaf itself, as a fill */
/* a picture shrunk in halves, so a big 3D piece stays smooth however small it is drawn. px: how wide it will be, in real pixels */
const mips = {};
function mip(k, px) {
  const im = ART[k]; if (!im) return null;
  const grey = T === THEMES.silver, key = k + (grey ? '-g' : ''), list = mips[key] || (mips[key] = []);
  if (!list.length) {
    if (!grey) list.push(im);
    else { const a = document.createElement('canvas'); a.width = im.naturalWidth; a.height = im.naturalHeight; const x = a.getContext('2d'); try { x.filter = 'grayscale(1) brightness(1.15)'; } catch (e) {} x.drawImage(im, 0, 0); list.push(a); }
  }
  const wide = q => q.naturalWidth || q.width, tall = q => q.naturalHeight || q.height;
  let i = 0;
  while (wide(list[i]) / 2 >= px * .92 && wide(list[i]) > 40) {
    if (!list[i + 1]) { const q = list[i], a = document.createElement('canvas'); a.width = Math.max(1, Math.round(wide(q) / 2)); a.height = Math.max(1, Math.round(tall(q) / 2)); const x = a.getContext('2d'); x.imageSmoothingQuality = 'high'; try { if (i < 3 && (k === 'frame' || k === 'latin' || k === 'arabic' || k === 'rule')) x.filter = 'brightness(1.13)'; } catch (e) {} x.drawImage(q, 0, 0, a.width, a.height); list.push(a); }
    i++;
  }
  return list[i];
}
const scaleOf = c => { const t = c.getTransform(); return Math.hypot(t.a, t.b) || 1; };
/* the gold frame: 200 by 232 around a portrait of 150 by 172, star at the top, a rosette on each corner */
function frame3d(c, x, y, w, h) {
  const k = w / 150, W = 200 * k, H = 232 * k, im = mip('frame', W * scaleOf(c)); if (!im) return false;
  c.drawImage(im, x + w / 2 - W / 2, y + h / 2 - H / 2, W, H); return true;
}
/* a family's name in carved gold, letter by letter; the family names in Arabic are carved whole */
const G3 = { em: 170, cw: 226, ch: 200, ox: 28, oy: 156, cols: 8, chars: "ABCDEFGHIJKLMNOPQRSTUVWXYZ&-'." };
const A3 = { em: 170, cw: 740, ch: 300, oy: 186, t: { 'عائلة الزبيدي': 0, 'عائلة العباسي': 1, 'عائلة التميمي': 2, 'العائلة كلها': 3 } };
function carved(c, text, cx, cy, size) {
  const K = scaleOf(c), ar = A3.t[text];
  if (ar != null && ART.arabic) {
    const q = size * 1.12 / A3.em, im = mip('arabic', 1480 * q * K), f = (im.naturalWidth || im.width) / 1480;
    c.drawImage(im, (ar % 2) * A3.cw * f, Math.floor(ar / 2) * A3.ch * f, A3.cw * f, A3.ch * f, cx - A3.cw * q / 2, cy + size * .2 - A3.oy * q, A3.cw * q, A3.ch * q); return true;
  }
  if (!ART.latin || !text || ![...text].every(q => q === ' ' || G3.chars.includes(q === '’' ? "'" : q))) return false;
  const q = size / G3.em, W = G3.cols * G3.cw, im = mip('latin', W * q * K), f = (im.naturalWidth || im.width) / W;
  c.save(); font(c, 700, size, FD); if ('letterSpacing' in c) c.letterSpacing = '0px';
  const gap = size * .05, chs = [...text], full = c.measureText(text).width + gap * (chs.length - 1); let x = cx - full / 2;
  chs.forEach((g, i) => {
    const n = g === 'Q' ? 30 : G3.chars.indexOf(g === '’' ? "'" : g), wide = g === 'Q' ? 1.2 : 1, at = x + c.measureText(text.slice(0, i + 1)).width - c.measureText(g).width + gap * i;
    if (n >= 0) c.drawImage(im, (n % G3.cols) * G3.cw * f, Math.floor(n / G3.cols) * G3.ch * f, G3.cw * f * wide, G3.ch * f * (g === 'Q' ? 1.05 : 1), at - G3.ox * q, cy + size * .35 - G3.oy * q, G3.cw * q * wide, G3.ch * q * (g === 'Q' ? 1.05 : 1));
  });
  c.restore(); return true;
}
/* the divider: a gold rope with leaves and the star of Ishtar in the middle */
function rule3d(c, cx, cy, w) { const h = w * 46 / 560, im = mip('rule', w * scaleOf(c)); if (im) c.drawImage(im, cx - w / 2, cy - h / 2, w, h); return !!im; }
/* soft darkness behind a person, so a name is never lost on the gold of the ring */
let poolPic = null;
function pool(c, x, y, w, h, a) {
  if (!poolPic) { poolPic = document.createElement('canvas'); poolPic.width = poolPic.height = 128; const q = poolPic.getContext('2d'), d = q.createImageData(128, 128); for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) { const u = Math.max(0, Math.abs(i - 63.5) / 64 - .42) / .58, v = Math.max(0, Math.abs(j - 63.5) / 64 - .42) / .58, r = Math.min(1, Math.hypot(u, v)), k = 1 - r * r * (3 - 2 * r); const o = (j * 128 + i) * 4; d.data[o] = 7; d.data[o + 1] = 5; d.data[o + 2] = 4; d.data[o + 3] = 255 * k; } q.putImageData(d, 0, 0); }
  c.save(); c.globalAlpha = a; c.drawImage(poolPic, x, y, w, h); c.restore();
}
function leaf(c) {
  const im = T === THEMES.silver ? ART.silver : ART.gold;
  return im ? c.createPattern(im, 'repeat') : metal(c, 0, 0, 260, 260);
}
/* one stroke of a brush: full in the middle, thin and broken at both ends */
function brush(c, x0, y0, x1, y1, w, rnd) {
  const len = Math.hypot(x1 - x0, y1 - y0) || 1, nx = -(y1 - y0) / len, ny = (x1 - x0) / len, n = Math.max(6, Math.ceil(len / 12)), top = [], bot = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, taper = Math.min(1, t * 7, (1 - t) * 7), ww = w * (.3 + .7 * taper) * (.82 + rnd() * .36) / 2, px = x0 + (x1 - x0) * t, py = y0 + (y1 - y0) * t;
    top.push([px + nx * ww, py + ny * ww]); bot.push([px - nx * ww, py - ny * ww]);
  }
  c.beginPath(); top.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); bot.reverse().forEach(q => c.lineTo(q[0], q[1])); c.closePath(); c.fill();
  const a0 = c.globalAlpha;
  for (let i = 0, k = len / 10; i < k; i++) { const t = rnd(), o = (rnd() - .5) * w * 1.5; c.globalAlpha = a0 * (.3 + rnd() * .55); c.fillRect(x0 + (x1 - x0) * t + nx * o, y0 + (y1 - y0) * t + ny * o, .8 + rnd() * 2.4, .8 + rnd() * 1.4); }
  c.globalAlpha = a0;
}
/* a frame painted with four brush strokes that run a little past the corners */
/* the frame of a picture: a polished gold border, lit from the top left, with mitred corners, then a black band and
   a fine gold line around the photo. Drawn only around the photo, never over it */
function cleanFrame(c, x, y, w, h, b) {
  const g = b * .52, x1 = x + w, y1 = y + h, t = b - 1.9;
  c.save();
  const ring = new Path2D(); ring.rect(x, y, w, h); ring.rect(x + b, y + b, w - 2 * b, h - 2 * b);
  c.fillStyle = '#070605'; c.fill(ring, 'evenodd');
  const band = new Path2D(); band.rect(x, y, w, h); band.rect(x + g, y + g, w - 2 * g, h - 2 * g);
  c.fillStyle = metal(c, x, y, x1, y1); c.fill(band, 'evenodd');
  const side = (pts, col) => { c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])); c.closePath(); c.fillStyle = col; c.fill(); };
  side([[x, y], [x1, y], [x1 - g, y + g], [x + g, y + g]], 'rgba(255,246,214,.32)');
  side([[x, y], [x + g, y + g], [x + g, y1 - g], [x, y1]], 'rgba(255,246,214,.14)');
  side([[x1, y], [x1, y1], [x1 - g, y1 - g], [x1 - g, y + g]], 'rgba(0,0,0,.18)');
  side([[x, y1], [x + g, y1 - g], [x1 - g, y1 - g], [x1, y1]], 'rgba(0,0,0,.32)');
  c.lineWidth = .8; c.strokeStyle = 'rgba(0,0,0,.4)'; c.beginPath();
  [[x, y, 1, 1], [x1, y, -1, 1], [x, y1, 1, -1], [x1, y1, -1, -1]].forEach(q => { c.moveTo(q[0], q[1]); c.lineTo(q[0] + q[2] * g, q[1] + q[3] * g); }); c.stroke();
  c.lineWidth = 1; c.strokeStyle = 'rgba(0,0,0,.9)'; c.strokeRect(x - .5, y - .5, w + 1, h + 1);
  c.lineWidth = .8; c.strokeStyle = 'rgba(255,242,205,.6)'; c.strokeRect(x + .9, y + .9, w - 1.8, h - 1.8);
  c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeRect(x + g + .4, y + g + .4, w - 2 * g - .8, h - 2 * g - .8);
  c.lineWidth = Math.max(1.1, b * .14); c.strokeStyle = metal(c, x, y, x1, y1); c.strokeRect(x + t, y + t, w - 2 * t, h - 2 * t);
  c.restore();
}
function brushFrame(c, x, y, w, h, b, rnd) {
  const o = b * .45, m = b / 2;
  brush(c, x - o, y + m, x + w + o, y + m, b, rnd); brush(c, x + w - m, y - o, x + w - m, y + h + o, b, rnd);
  brush(c, x + w + o, y + h - m, x - o, y + h - m, b, rnd); brush(c, x + m, y + h + o, x + m, y - o, b, rnd);
}
/* a kintsugi crack: a gold vein that wanders and sometimes splits */
function crack(c, x, y, a, len, w, rnd, depth) {
  c.lineWidth = w; c.beginPath(); c.moveTo(x, y);
  let left = len;
  while (left > 0) {
    const step = 10 + rnd() * 26; a += (rnd() - .5) * .9; x += Math.cos(a) * step; y += Math.sin(a) * step; left -= step; c.lineTo(x, y);
    if (depth < 2 && rnd() < .13) { c.stroke(); crack(c, x, y, a + (rnd() < .5 ? -1 : 1) * (.5 + rnd() * .7), left * (.3 + rnd() * .4), w * .6, rnd, depth + 1); c.lineWidth = w; c.beginPath(); c.moveTo(x, y); }
    w = Math.max(.6, w * .97); c.lineWidth = w;
  }
  c.stroke();
}
/* a flake of gold leaf */
function fleck(c, x, y, r, rnd) {
  c.beginPath(); const n = 5 + (rnd() * 3 | 0);
  for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + rnd() * .5, q = r * (.45 + rnd() * .75); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
  c.closePath(); c.fill();
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function metal(c, x0, y0, x1, y1) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  [0, .16, .4, .58, .8, 1].forEach((s, i) => g.addColorStop(s, T.metal[i]));
  return g;
}
function ink(c, y0, y1) {
  const g = c.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, T.ink[0]); g.addColorStop(.5, T.ink[1]); g.addColorStop(1, T.ink[2]);
  return g;
}
function portrait(c, m, p, x, y, w, h) {
  const ph = photos[m.id], cx = x + w / 2;
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  if (ph && ph.img) {
    const iw = ph.img.naturalWidth, ih = ph.img.naturalHeight, s = Math.max(w / iw, h / ih) * p.z, sw = w / s, sh = h / s;
    c.drawImage(ph.img, (iw - sw) * p.fx, (ih - sh) * p.fy, sw, sh, x, y, w, h);
    const v = c.createRadialGradient(cx, y + h * .45, w * .4, cx, y + h / 2, h * .85);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.4)');
    c.fillStyle = v; c.fillRect(x, y, w, h);
  } else {
    const said = (LNG.ar && p.ar.trim()) || p.name.trim() || p.ar.trim();
    if (said && !p.pet && ART.latin) {
      const g0 = c.createRadialGradient(x + w * .38, y + h * .26, 0, x + w * .5, y + h * .5, h * .78); g0.addColorStop(0, T.enamel ? T.enamel[0] : '#1f4aa8'); g0.addColorStop(.55, T.enamel ? T.enamel[1] : '#0e2a6e'); g0.addColorStop(1, T.enamel ? T.enamel[2] : '#050f2e');
      c.fillStyle = g0; c.fillRect(x, y, w, h);
      const one = Array.from(said.replace(/^(ال|Al[ -])/, ''))[0].toUpperCase(), z = Math.round(h * .52);
      if (!carved(c, one, x + w / 2, y + h * .5, z)) { font(c, 700, z, FD); c.textAlign = 'center'; c.textBaseline = 'alphabetic'; const q = c.measureText(one), by = y + h * .5 + (q.actualBoundingBoxAscent - q.actualBoundingBoxDescent) / 2; c.fillStyle = '#2a1704'; c.fillText(one, x + w / 2 + 1.4, by + 1.8); c.fillStyle = '#fff0c4'; c.fillText(one, x + w / 2 - .8, by - 1); c.fillStyle = leaf(c); c.fillText(one, x + w / 2, by); }
      c.restore(); return;
    }
    const g = c.createRadialGradient(cx, y + h * .36, w * .08, cx, y + h * .5, h * .8);
    g.addColorStop(0, '#5d574d'); g.addColorStop(.55, '#2e2a25'); g.addColorStop(1, '#13110f');
    c.fillStyle = g; c.fillRect(x, y, w, h);
    c.fillStyle = '#181512'; c.strokeStyle = A(.28); c.lineWidth = 1.2;
    c.beginPath();
    if (p.pet) {
      const hy = y + h * .56, hw = w * .27;
      c.moveTo(cx - hw, hy - h * .04); c.lineTo(cx - hw * .92, hy - h * .3); c.lineTo(cx - hw * .3, hy - h * .17);
      c.quadraticCurveTo(cx, hy - h * .2, cx + hw * .3, hy - h * .17);
      c.lineTo(cx + hw * .92, hy - h * .3); c.lineTo(cx + hw, hy - h * .04);
      c.bezierCurveTo(cx + hw * 1.25, hy + h * .16, cx + hw * 1.6, y + h * .82, cx + hw * 1.7, y + h + 4);
      c.lineTo(cx - hw * 1.7, y + h + 4);
      c.bezierCurveTo(cx - hw * 1.6, y + h * .82, cx - hw * 1.25, hy + h * .16, cx - hw, hy - h * .04);
    } else {
      c.ellipse(cx, y + h * .4, w * .17, h * .185, 0, 0, 6.2832);
      c.moveTo(x + w * .05, y + h + 4);
      c.bezierCurveTo(x + w * .07, y + h * .7, x + w * .34, y + h * .66, cx, y + h * .66);
      c.bezierCurveTo(x + w * .66, y + h * .66, x + w * .93, y + h * .7, x + w * .95, y + h + 4);
    }
    c.closePath(); c.fill(); c.stroke();
  }
  c.restore();
}
/* a soft dark halo under writing that stands on the stone */
function halo(c, on) {
  if (!on) { c.shadowColor = 'transparent'; c.shadowBlur = 0; return; }
  const t = c.getTransform(); c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = 7 * Math.hypot(t.a, t.b); c.shadowOffsetX = c.shadowOffsetY = 0;
}
function textRows(c, rows, cx, y) {
  c.save(); halo(c, true);
  rows.forEach(r => { font(c, 500, r.size, FS, r.italic); c.fillStyle = T[r.col]; r.lines.forEach(l => { c.fillText(l, cx, y); c.fillText(l, cx, y); y += r.lh; }); y += 3; });
  c.restore();
  return y;
}
function member(c, m) {
  const p = tree.people[m.id]; if (!p) return;
  const x = m.px, y = m.py, w = m.pw, h = m.ph, b = m.feat ? 11 : 8, rnd = mulberry(7 + m.px * 13 + m.py * 7);
  /* one soft shadow per frame; the brush strokes themselves stay sharp, which also keeps drawing quick */
  c.save(); c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = m.feat ? 26 : 16; c.fillStyle = '#080706'; c.fillRect(x + b * .4, y + b * .4, w - b * .8, h - b * .8); c.restore();
  portrait(c, m, p, x + b, y + b, w - 2 * b, h - 2 * b);
  if (ART.frame) {
    if (p.dead) mourning(c, x + b, y + b, w - 2 * b, h - 2 * b);
    /* the frame stands a little off the picture: a line of shade inside its top and left edge */
    const g = c.createLinearGradient(0, y + b, 0, y + b + 14); g.addColorStop(0, 'rgba(0,0,0,.6)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(x + b, y + b, w - 2 * b, 14);
    const g2 = c.createLinearGradient(x + b, 0, x + b + 10, 0); g2.addColorStop(0, 'rgba(0,0,0,.45)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(x + b, y + b, 10, h - 2 * b);
    frame3d(c, x, y, w, h);
  } else {
    cleanFrame(c, x, y, w, h, b);
    c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 1; c.strokeRect(x + b - .5, y + b - .5, w - 2 * b + 1, h - 2 * b + 1);
    if (p.dead) mourning(c, x, y, w, h);
  }

  c.textAlign = 'center'; c.textBaseline = 'top';
  if (m.feat) {
    const py = y + h - 8, pH = m.plateH;
    font(c, 700, m.size, FD);
    const lh = m.size * 1.24, top = Math.max(y + h + 12, py + (pH - m.lines.length * lh) / 2 + m.size * .2);
    c.save(); c.fillStyle = leaf(c); c.shadowColor = 'rgba(0,0,0,.95)'; c.shadowBlur = 10;
    m.lines.forEach((l, i) => c.fillText(l, m.cx, top + i * lh));
    c.shadowBlur = 0; c.shadowColor = 'transparent';
    const wd = Math.min(m.plateW, Math.max.apply(0, m.lines.map(l => c.measureText(l).width)) + 30);
    const uy = Math.max(py + pH + 12, top + m.lines.length * lh + 6);
    brush(c, m.cx - wd / 2, uy, m.cx + wd / 2, uy, 4.5, rnd); c.restore();
    textRows(c, m.rows, m.cx, uy + 18);
    return;
  }
  let ty = y + h + 18, widest = 0;
  c.save(); halo(c, true);
  font(c, m.ghost ? 500 : 600, m.size, FS, m.ghost);
  c.fillStyle = m.ghost ? T.ghost : T.name;
  m.lines.forEach(l => { c.fillText(l, m.cx, ty); widest = Math.max(widest, c.measureText(l).width); ty += m.lh; });
  ty = textRows(c, m.pre, m.cx, ty);
  c.restore(); c.textAlign = 'center'; c.textBaseline = 'top';
  const rw = Math.min(m.w, widest + 30); c.fillStyle = leaf(c); c.globalAlpha = .85; brush(c, m.cx - rw / 2, ty + 4, m.cx + rw / 2, ty + 4, 2.6, rnd); c.globalAlpha = 1;
  textRows(c, m.post, m.cx, ty + 12);
}
/* a black satin band across the top corner of the frame, edged in gold, for someone who has passed away */
function mourning(c, x, y, w, h) {
  const m = Math.min(w, h), a1 = m * .19, t = m * .13, a2 = a1 + t * Math.SQRT2, R = x + w;
  c.save();
  c.beginPath(); c.rect(x - 1, y - 1, w + 2, h + 2); c.clip();
  const band = new Path2D(); band.moveTo(R - a2, y - 2); band.lineTo(R - a1, y - 2); band.lineTo(R + 2, y + a1 + 2); band.lineTo(R + 2, y + a2 + 2); band.closePath();
  /* satin: dark at the edges, a soft sheen down the middle */
  const mx = R - (a1 + a2) / 4, my = y + (a1 + a2) / 4, k = t * .5;
  const g = c.createLinearGradient(mx - k, my - k, mx + k, my + k);
  g.addColorStop(0, '#030303'); g.addColorStop(.42, '#262626'); g.addColorStop(.55, '#3a3a3a'); g.addColorStop(.7, '#121212'); g.addColorStop(1, '#020202');
  c.shadowColor = 'rgba(0,0,0,.7)'; c.shadowBlur = m * .06; c.shadowOffsetY = m * .012;
  c.fillStyle = g; c.fill(band);
  c.shadowColor = 'transparent'; c.shadowBlur = 0; c.shadowOffsetY = 0;
  /* fine gold edges, like the thread on a mourning band */
  c.strokeStyle = leaf(c); c.lineWidth = Math.max(1.2, m * .012); c.globalAlpha = .95;
  c.beginPath(); c.moveTo(R - a1 - 1, y - 2); c.lineTo(R + 2, y + a1 + 1); c.moveTo(R - a2 + 1, y - 2); c.lineTo(R + 2, y + a2 - 1); c.stroke();
  c.restore();
}
function ribbon(c, t0, small) {
  const t = t0 || L.title, cx = t.x + t.w / 2, y = t.y, h = t.h, size = small ? Math.min(t.size, 32) * .96 : t.size;
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  font(c, 700, size, FD); const tw = c.measureText(t.text).width + size * .05 * t.text.length;
  pool(c, cx - tw * .72, y - 30, tw * 1.44, h + 74, small ? .92 : .74);
  if (!carved(c, t.text, cx, y + h / 2 - 2, size)) {
    /* a name with other signs in it: gold with a carved edge */
    c.save(); halo(c, true); c.fillStyle = '#2a1704'; c.fillText(t.text, cx + 1.2, y + h / 2 - .6); c.restore();
    c.fillStyle = '#fff0c4'; c.fillText(t.text, cx - .7, y + h / 2 - 3); c.fillStyle = leaf(c); c.fillText(t.text, cx, y + h / 2 - 2);
  }
  rule3d(c, cx, y + h + (small ? 0 : 10), small ? clamp(tw * .92, 210, 360) : clamp(tw * 1.12, 380, 680));
  if (small && t.sub) { halo(c, true); font(c, 500, 17, FS, !LNG.ar); c.fillStyle = T.role || '#d9b25f'; c.textBaseline = 'top'; c.fillText(t.sub, cx, y + h + 15); }
  c.restore();
}
function scene(c, o) {
  o = o || {};
  c.direction = LNG.ar ? 'rtl' : 'ltr';
  T = THEMES[tree.theme] || THEMES.onyx;
  const W = L.W, H = L.H, v = o.view, seen = v ? (x, y, w, h, pad) => x + w + pad > v.x0 && x - pad < v.x1 && y + h + pad > v.y0 && y - pad < v.y1 : () => true;
  if (o.bg) c.drawImage(o.bg, 0, 0, W, H); else backdrop(c, W, H);
  const rnd = mulberry(9173 + L.members.length * 131 + 7);
  L.members.forEach(m => { if (seen(m.x, m.y, m.w, m.h, 90)) pool(c, m.cx - m.w * .5 - 34, m.py - 22, m.w + 68, m.h + 62, .84); });
  ribbon(c);
  goldWire(c, L.wire, 3.4);
  (L.links || []).forEach(k => familyLink(c, k));
  (L.others || []).forEach(k => familyLink(c, k));
  (L.subtitles || []).forEach(t => ribbon(c, t, true));

  L.leaves.forEach(f => { if (seen(f.x, f.y, 0, 0, 60)) goldLeaf(c, f.x, f.y, f.ang, f.s, f.n); });
  c.save(); c.fillStyle = leaf(c); L.joints.forEach(j => { if (seen(j[0], j[1], 0, 0, 40)) fleck(c, j[0], j[1], j[2] * 1.1, mulberry(9173 + (j[0] * 13 + j[1] * 7 | 0))); }); c.restore();
  c.textAlign = 'center'; c.textBaseline = 'middle'; font(c, 500, 15, FS, !LNG.ar); c.fillStyle = T.role;
  c.save(); halo(c, true);
  L.notes.forEach(n => { if (!seen(n.x, n.y, 0, 0, n.max + 40)) return; const t = c.measureText(n.text).width <= n.max ? n.text : n.short && c.measureText(n.short).width <= n.max ? n.short : ''; if (t) c.fillText(t, n.x, n.y); });
  c.restore();
  /* the main person sits inside the ensō from the painting */
  if (ART.enso) L.members.filter(m => m.feat).forEach(m => { const d = m.ph * 1.4; c.save(); c.drawImage(ART.enso, m.cx - d / 2, m.py + m.ph * .5 - d / 2, d, d); c.restore(); });
  L.members.forEach(m => { if (seen(m.x, m.y, m.w, m.h, 80)) member(c, m); });
}
/* the stone ground behind the whole family */
/* the gold circle. It is closed all the way round and comes in three shapes, so it is never pulled out of shape:
   wide, nearly round, and tall. A very wide tree gets a chain of circles, each linked through the next.
   p: how far the middle of the stroke stands from the top of the picture; t: half the stroke; both as a part of its height */
/* waits for one of the ring pictures, but never for long */
const ringReady = kind => new Promise(yes => { const k = 'ring-' + kind; artLoad(k, k + (LITE ? '-s' : '')); if (ART[k]) { yes(); return; } (artWait[k] = artWait[k] || []).push(yes); setTimeout(yes, 7000); });
/* one circle of gold around a given middle, as wide and tall as asked */
function ringAt(c, kind, cx, cy, rx, ry, turn) {
  const im = ART['ring-' + kind], R = RINGS[kind]; if (!im) return false; const w = rx / (kind === 'wide' ? .425 : kind === 'mid' ? .432 : .435), h = ry / (.5 - R.p);
  c.save(); c.imageSmoothingQuality = 'high'; if (T === THEMES.silver) try { c.filter = 'grayscale(1) brightness(1.12)'; } catch (e) {} c.translate(cx, cy); if (turn) c.scale(-1, 1); c.drawImage(im, -w / 2, -h / 2, w, h); c.restore(); return true;
}
const RINGS = { wide: { w: 2480, h: 1428, p: .063, t: .034 }, mid: { w: 2060, h: 1688, p: .0523, t: .029 }, tall: { w: 1680, h: 2050, p: .0421, t: .024 } };
const LITE = Math.min(screen.width, screen.height) * (window.devicePixelRatio || 1) < 900;
function ringOf(W, H) {
  const a = W / H, chain = a > 2.3, kind = chain ? 'mid' : a > 1.46 ? 'wide' : a > 1 ? 'mid' : 'tall', k = 'ring-' + kind, R = RINGS[kind];
  artLoad(k, k + (LITE ? '-s' : ''));
  /* the stroke keeps a steady place near the edge however large the tree is */
  const top = Math.min(R.p * H, 50 + H * .013), m = Math.max(0, (R.p * H - top) / (1 - 2 * R.p)), h = H + 2 * m;
  return { im: ART[k], R, chain, x: chain ? 0 : -m * W / H * .5, y: -m, w: chain ? h * R.w / R.h : W + m * W / H, h, inner: top + R.t * h };
}
function ringArt(c, W, H, mid) {
  const q = ringOf(W, H); if (!q.im) return false;
  if (!q.chain) { c.drawImage(q.im, q.x, q.y, q.w, q.h); return true; }
  const n = Math.max(2, Math.round(W / (q.w * .735))), step = W / n, m0 = mid == null ? W / 2 : mid, k0 = Math.floor((0 - m0) / step) - 1, at = [];
  for (let k = k0; m0 + (k - .6) * step < W; k++) at.push([m0 + k * step, k]);
  const one = (x, k) => { c.save(); c.translate(x, 0); c.drawImage(q.im, -q.w / 2, q.y, q.w, q.h); c.restore(); };
  at.forEach(([x, k]) => one(x, k));
  /* linked like a chain: at the lower crossing the earlier circle passes over the later one */
  const rx = q.w * .432, ry = q.h * (.5 - q.R.p), u = Math.min(1, step / 2 / rx), cy = q.y + q.h / 2 + ry * Math.pow(1 - Math.pow(u, 2.1), 1 / 2.1), s = q.h * .085;
  at.forEach(([x, k]) => { c.save(); c.beginPath(); c.ellipse(x + step / 2, cy, s, s, 0, 0, Math.PI * 2); c.clip(); one(x, k); c.restore(); });
  return true;
}
/* the strokes and gold veins of the four corners, always in their own proportions, and a vein or two along the sides */
function cornerArt(c, W, H, k) {
  const im = ART.corners; if (!im) return;
  const iw = im.naturalWidth / 2, ih = im.naturalHeight / 2, w = Math.min(W * .46, Math.max(420, Math.sqrt(Math.min(W, H * 1.9) * H) * .36)) * (k || 1), h = w * ih / iw;
  [[0, 0], [1, 0], [0, 1], [1, 1]].forEach(([i, j]) => c.drawImage(im, i * iw, j * ih, iw, ih, i ? W - w : 0, j ? H - h : 0, w, h));
  const v = ART.veins; if (!v || k || H < w * 1.5) return;
  const vw = v.naturalWidth / 2, vh = v.naturalHeight, a = w * .42, b = a * vh / vw;
  c.drawImage(v, 0, 0, vw, vh, 0, H * .56 - b / 2, a, b); c.save(); c.translate(W, H * .42 - b / 2); c.scale(-1, 1); c.drawImage(v, vw, 0, vw, vh, 0, 0, a, b); c.restore();
}
/* the same, small, for choosing where the emblems may stand */
let ringSmall = null;
function ringMap() {
  const key = [L.W, L.H, Math.round(L.title.x), !!ringOf(L.W, L.H).im, !!ART.corners].join(); if (ringSmall && ringSmall.key === key) return ringSmall.cv;
  const a = document.createElement('canvas'); a.width = Math.ceil(L.W / 8); a.height = Math.ceil(L.H / 8); const x = a.getContext('2d'); x.scale(1 / 8, 1 / 8); ringArt(x, L.W, L.H, L.title.x + L.title.w / 2); cornerArt(x, L.W, L.H); a.stamp = key; ringSmall = { key, cv: a }; return a;
}
function backdrop(c, W, H) {
  const rnd = mulberry(9173 + L.members.length * 131), grey = T === THEMES.silver;
  c.fillStyle = T.bg; c.fillRect(0, 0, W, H);
  const glow = () => {
    const g = c.createRadialGradient(L.focus.x, L.focus.y, 0, L.focus.x, L.focus.y, Math.max(W, H) * .62);
    g.addColorStop(0, 'rgba(' + T.glow + ',.16)'); g.addColorStop(.5, 'rgba(' + T.glow + ',.05)'); g.addColorStop(1, 'rgba(' + T.glow + ',0)');
    c.fillStyle = g; c.fillRect(0, 0, W, H);
  };
  /* Mohammed's design: dark stone, one great ring of gold around the family, gold cracks in the corners,
     and the emblems of Karbala, Babylon and Assyria in the empty places */
  if (ART.stone) {
    const s = Math.sqrt(W * H / (1653 * 952));
    c.save(); const pat = c.createPattern(ART.stone, 'repeat');
    try { pat.setTransform(new DOMMatrix().scale(s)); } catch (e) {}
    if (T !== THEMES.onyx) c.globalCompositeOperation = 'soft-light';
    c.fillStyle = pat; c.fillRect(0, 0, W, H); c.restore();
    if (T !== THEMES.onyx) glow();
    c.save(); if (grey) c.filter = 'grayscale(1) brightness(1.12)';
    c.globalAlpha = .96; c.imageSmoothingQuality = 'high'; cornerArt(c, W, H); ringArt(c, W, H, L.title.x + L.title.w / 2);
    if (window.FTH) (L.emblems || []).forEach(e => FTH.draw(c, e, ART['em-' + e.kind], .92));
    c.restore();
    return;
  }
  if (ART.paper) {
    c.save(); const pat = c.createPattern(ART.paper, 'repeat');
    try { pat.setTransform(new DOMMatrix().scale(1.7)); } catch (e) {}
    if (T !== THEMES.onyx) c.globalCompositeOperation = 'soft-light'; else c.globalAlpha = .75;
    c.fillStyle = pat; c.fillRect(0, 0, W, H); c.restore();
  }
  glow();
  /* one great brushed swirl of gold behind the whole family */
  if (ART.enso) { c.save(); c.globalAlpha = .36; c.drawImage(ART.enso, W * .03, H * .07, W * .94, H * .88); c.restore(); }
  painted(c, W, H, rnd);
}
/* the line from someone who married in to their own parents: rounded corners, a dark edge so the branches it crosses
   look cut where it passes, gold leaf with a soft dash, and the family's medal where it arrives */
function familyLink(c, k) {
  const pts = k.pts, p = new Path2D(), R2 = 18;
  p.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], [x2, y2] = pts[i + 1];
    const d1 = Math.hypot(x1 - x0, y1 - y0), d2 = Math.hypot(x2 - x1, y2 - y1), r = Math.min(R2, d1 / 2, d2 / 2);
    if (r < 1) { p.lineTo(x1, y1); continue; }
    p.lineTo(x1 - (x1 - x0) / d1 * r, y1 - (y1 - y0) / d1 * r); p.quadraticCurveTo(x1, y1, x1 + (x2 - x1) / d2 * r, y1 + (y2 - y1) / d2 * r);
  }
  p.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  c.strokeStyle = T.bg || '#0b0a08'; c.lineWidth = 13; c.stroke(p);
  c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = 7; c.stroke(p);
  c.setLineDash([14, 7]); c.strokeStyle = leaf(c); c.lineWidth = 3.6; c.stroke(p);
  c.setLineDash([]); c.globalAlpha = .5; c.strokeStyle = '#fff1c9'; c.lineWidth = 1; c.translate(-.5, -.6); c.setLineDash([14, 7]); c.stroke(p);
  c.restore();
  /* bridges: clear the crossing, put the branch back whole, and arch the family line over it */
  (k.hops || []).forEach(h => {
    const r = 11;
    c.save(); c.fillStyle = T.bg || '#0b0a08'; c.beginPath(); c.arc(h.x, h.y, r + 5, 0, Math.PI * 2); c.fill(); c.restore();
    const under = new Path2D();
    if (h.v) { under.moveTo(h.x - r - 7, h.y); under.lineTo(h.x + r + 7, h.y); } else { under.moveTo(h.x, h.y - r - 7); under.lineTo(h.x, h.y + r + 7); }
    goldWire(c, under, 3.4);
    const arch = new Path2D();
    if (h.v) { arch.moveTo(h.x, h.y - r - 6); arch.lineTo(h.x, h.y - r); arch.arc(h.x, h.y, r, -Math.PI / 2, Math.PI / 2, false); arch.lineTo(h.x, h.y + r + 6); }
    else { arch.moveTo(h.x - r - 6, h.y); arch.lineTo(h.x - r, h.y); arch.arc(h.x, h.y, r, Math.PI, 0, false); arch.lineTo(h.x + r + 6, h.y); }
    c.save(); c.lineCap = 'round';
    c.strokeStyle = 'rgba(0,0,0,.65)'; c.lineWidth = 7; c.stroke(arch);
    c.strokeStyle = leaf(c); c.lineWidth = 3.6; c.stroke(arch);
    c.restore();
  });
}
/* a small numbered gold medal: the same number on a person and on their family's own little tree */
function medal(c, x, y, n) {
  c.save();
  c.shadowColor = 'rgba(0,0,0,.75)'; c.shadowBlur = 8; c.fillStyle = '#120e09'; c.beginPath(); c.arc(x, y, 21, 0, Math.PI * 2); c.fill(); c.shadowBlur = 0;
  c.fillStyle = leaf(c); c.beginPath(); c.arc(x, y, 18, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(40,26,6,.55)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 14, 0, Math.PI * 2); c.stroke();
  c.fillStyle = '#1a1206'; font(c, 700, 20, FS); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(LNG.num(n), x, y + 1);
  c.restore();
}
/* a branch drawn as a fine gold wire: a dark edge for depth, gold leaf, and a thin highlight along the top */
function goldWire(c, path, wd) {
  const grey = T === THEMES.silver, thin = Math.max(1, .9 / (scaleOf(c) * wd)); wd *= 1.24 * thin;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
  /* a round gold rod: its shadow on the stone, a dark underside, the metal, and the light along its top */
  c.save(); c.translate(1.2, 2.6); c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = wd + 3; c.stroke(path); c.restore();
  c.strokeStyle = grey ? '#23262c' : '#3d1f05'; c.lineWidth = wd + 1.5; c.stroke(path);
  c.strokeStyle = grey ? '#8d95a1' : '#b06f1c'; c.lineWidth = wd; c.stroke(path);
  c.globalAlpha = .85; c.strokeStyle = leaf(c); c.lineWidth = wd * .8; c.translate(-.2, -.35); c.stroke(path);
  c.globalAlpha = .9; c.strokeStyle = grey ? '#ffffff' : '#ffe7ab'; c.lineWidth = wd * .27; c.translate(-.35, -.55); c.stroke(path);
  c.restore();
}
/* the same person shown twice (in our tree and in their own family): a dotted gold line under their names joins them */
function bridge(c, a, b) {
  const ya = a.y + a.h + 6, yb = b.y + b.h + 6, gy = Math.max(ya, yb) + 20, dir = b.cx > a.cx ? 1 : -1;
  c.save(); c.lineCap = 'round'; c.lineJoin = 'round'; c.setLineDash([1, 9]);
  const p = new Path2D(); p.moveTo(a.cx, ya); p.quadraticCurveTo(a.cx, gy, a.cx + dir * 22, gy); p.lineTo(b.cx - dir * 22, gy); p.quadraticCurveTo(b.cx, gy, b.cx, yb);
  c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 5.5; c.stroke(p);
  c.strokeStyle = leaf(c); c.lineWidth = 3.4; c.stroke(p);
  c.setLineDash([]); c.fillStyle = leaf(c);
  [[a.cx, ya], [b.cx, yb]].forEach(q => { c.beginPath(); c.arc(q[0], q[1], 4.5, 0, Math.PI * 2); c.fill(); });
  c.restore();
}
/* a small gold leaf on a curling stem */
function goldLeaf(c, x, y, ang, s, kind) {
  if (ART.leaves) {
    const k = s / 17, im = mip('leaves', 384 * k * scaleOf(c)), f = (im.naturalWidth || im.width) / 384, n = kind == null ? (Math.abs(Math.round(x * 7 + y * 3)) % 2) : kind;
    c.save(); c.translate(x, y); c.rotate(ang);
    c.save(); c.globalAlpha = .5; c.translate(1.4, 2.4); c.shadowColor = 'transparent'; c.fillStyle = '#000'; c.beginPath(); c.ellipse(30 * k, 0, 22 * k, 5 * k, 0, 0, 6.3); c.fill(); c.restore();
    c.drawImage(im, n * 64 * f, 0, 64 * f, 64 * f, -5 * k, -32 * k, 64 * k, 64 * k); c.restore(); return;
  }
  c.save(); c.translate(x, y); c.rotate(ang); c.lineCap = 'round';
  c.strokeStyle = 'rgba(0,0,0,.55)'; c.lineWidth = 3.4; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(s * .3, -s * .05, s * .55, -s * .02); c.stroke();
  c.strokeStyle = leaf(c); c.lineWidth = 1.8; c.stroke();
  const blade = new Path2D(); blade.moveTo(s * .45, 0); blade.bezierCurveTo(s * .8, -s * .62, s * 1.45, -s * .5, s * 1.85, -s * .08); blade.bezierCurveTo(s * 1.4, s * .3, s * .85, s * .34, s * .45, 0);
  c.save(); c.translate(.8, 1.2); c.fillStyle = 'rgba(0,0,0,.5)'; c.fill(blade); c.restore();
  c.fillStyle = leaf(c); c.fill(blade);
  c.strokeStyle = 'rgba(70,45,10,.55)'; c.lineWidth = .9; c.beginPath(); c.moveTo(s * .5, 0); c.quadraticCurveTo(s * 1.1, -s * .2, s * 1.75, -s * .08); c.stroke();
  c.restore();
}
/* kintsugi veins from the corners and edges, and flakes of gold leaf, the way the painting has them */
function painted(c, W, H, rnd) {
  c.save(); c.strokeStyle = leaf(c); c.lineCap = 'round'; c.lineJoin = 'round';
  const s = Math.min(W, H);
  [[0, 0, .75], [W, 0, 2.4], [0, H, -.75], [W, H, 3.9]].forEach(k => { for (let i = 0; i < 2; i++) crack(c, k[0], k[1], k[2] + (rnd() - .5) * .9, s * (.09 + rnd() * .08), 2.4 + rnd() * 1.4, rnd, 0); });
  for (let i = 0; i < 3; i++) { const side = rnd() < .5, x = side ? (rnd() < .5 ? 0 : W) : rnd() * W, y = side ? rnd() * H : (rnd() < .5 ? 0 : H); crack(c, x, y, Math.atan2(H / 2 - y, W / 2 - x) + (rnd() - .5), s * (.05 + rnd() * .05), 1.8, rnd, 1); }
  c.fillStyle = leaf(c);
  for (let i = 0, n = W * H / 60000; i < n; i++) { c.globalAlpha = .45 + rnd() * .5; fleck(c, rnd() * W, rnd() * H, .8 + rnd() * 2.6, rnd); }
  [[24, 24], [W - 24, 24], [24, H - 24], [W - 24, H - 24]].forEach(k => { for (let i = 0; i < 6; i++) { c.globalAlpha = .6 + rnd() * .4; fleck(c, k[0] + (rnd() - .5) * 60, k[1] + (rnd() - .5) * 60, 1.5 + rnd() * 5, rnd); } });
  c.restore();
}

/* ---------- dates in the panel ---------- */
function date3(key, what) {
  const box = $('d-' + key), sel = document.createElement('select'), d = document.createElement('input'), y = document.createElement('input');
  sel.id = key + '-month'; sel.setAttribute('aria-label', what + ' month');
  ['Month'].concat(MON).forEach((t, i) => { const o = document.createElement('option'); o.value = i ? String(i) : ''; o.textContent = t; sel.appendChild(o); });
  d.type = y.type = 'number'; d.inputMode = y.inputMode = 'numeric';
  d.id = key + '-day'; d.min = 1; d.max = 31; d.placeholder = 'Day'; d.setAttribute('aria-label', what + ' day');
  y.id = key + '-year'; y.min = 1000; y.max = 2100; y.placeholder = 'Year'; y.setAttribute('aria-label', what + ' year');
  box.append(sel, d, y);
  const els = [sel, d, y], pad = (n, w) => String(n).padStart(w, '0');
  return {
    get() { const yy = Math.floor(+y.value) || 0, mm = +sel.value || 0, dd = mm ? clamp(Math.floor(+d.value) || 0, 0, 31) : 0, yk = yy >= 1000 && yy <= 2100 ? yy : 0; return okDate(pad(yk, 4) + '-' + pad(mm, 2) + '-' + pad(dd, 2)); },
    set(s) { if (els.includes(document.activeElement)) return; const q = dp(s); sel.value = q.m ? String(q.m) : ''; d.value = q.d || ''; y.value = q.y || ''; },
    on(fn) { els.forEach(el => el.addEventListener('input', fn)); },
    off(v) { els.forEach(el => { el.disabled = !!v; }); }
  };
}
const bornIn = date3('b', 'Birth'), wedIn = date3('w', 'Wedding'), momentIn = date3('m', 'Moment'), diedIn = date3('dd', 'Passing');
const TEXT = [['f-name', 'name', 60], ['f-ar', 'ar', 60], ['f-nick', 'nick', 40], ['f-role', 'role', 40], ['f-place', 'place', 50], ['f-city', 'city', 50], ['f-note', 'note', 240]];
const coupleKey = id => { const p = tree.people[id]; return p.isPartner ? id : p.partner; };

/* ---------- lists: find, birthdays, timeline, colors ---------- */
function rowButton(main, side, fn, swatch) {
  const li = document.createElement('li'), b = document.createElement('button'), a = document.createElement('span');
  b.type = 'button'; b.className = 'rowb'; a.className = 'main'; a.textContent = main;
  if (swatch) { const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = swatch; b.appendChild(sw); }
  b.appendChild(a);
  if (side) { const s = document.createElement('small'); s.textContent = side; b.appendChild(s); }
  b.onclick = fn; li.appendChild(b); return li;
}
function fillFind() {
  const q = $('f-find').value.trim().toLowerCase(), box = $('find-list'); box.textContent = '';
  Object.keys(tree.people).map(id => ({ id, p: tree.people[id] }))
    .filter(x => !q || [x.p.name, x.p.ar, x.p.nick, x.p.role, x.p.city, x.p.place].join(' ').toLowerCase().includes(q))
    .sort((a, b) => label(a.p).localeCompare(label(b.p)))
    .forEach(x => box.appendChild(rowButton(label(x.p), x.p.name.trim() ? x.p.role : '', () => openPanel(x.id))));
  if (!box.children.length) { const li = document.createElement('li'); li.className = 'tip'; li.textContent = 'Nobody in the tree matches that.'; box.appendChild(li); }
}
function fillBdays() {
  const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate()), box = $('bday-list'); box.textContent = '';
  const rows = Object.keys(tree.people).map(id => {
    const p = tree.people[id], q = dp(p.born); if (!q.m || !q.d || p.dead) return null;
    let next = new Date(today.getFullYear(), q.m - 1, q.d); if (next < today) next = new Date(today.getFullYear() + 1, q.m - 1, q.d);
    return { id, p, q, days: Math.round((next - today) / 864e5), age: q.y ? next.getFullYear() - q.y : 0 };
  }).filter(Boolean).sort((a, b) => a.days - b.days);
  rows.forEach(r => { const li = rowButton(label(r.p) + (r.age > 0 ? ', turning ' + r.age : ''), LNG.day(r.q, MON) + (r.days ? ', in ' + r.days + (r.days === 1 ? ' day' : ' days') : ', today'), () => openPanel(r.id)); li.dataset.id = r.id; box.appendChild(li); });
  $('bday-tip').textContent = rows.length ? 'Soonest first.' : 'No birthdays yet. Open a person and fill in the month and day they were born.';
}
function fillTime() {
  const P = tree.people, ev = [], box = $('time-list'); box.textContent = '';
  Object.keys(P).forEach(id => {
    const p = P[id];
    if (dp(p.born).y) ev.push({ date: p.born, text: label(p) + ' was born' + (p.place.trim() ? ' in ' + p.place.trim() : '') });
    if (p.dead && dp(p.died).y) ev.push({ date: p.died, text: label(p) + ' passed away' });
    if (p.isPartner && dp(p.wed).y) { const o = primaryOf(id); if (o) ev.push({ date: p.wed, text: label(P[o]) + ' and ' + label(p) + ' were married' }); }
  });
  tree.moments.forEach(m => ev.push({ date: m.date, text: m.text, mid: m.id }));
  ev.sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : 0).forEach(e => {
    const row = document.createElement('div'), t = document.createElement('time'), s = document.createElement('span');
    row.className = 'ev'; t.textContent = showDate(e.date); s.textContent = e.text; row.append(t, s);
    if (e.mid && canShape()) { const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Remove'; b.setAttribute('aria-label', 'Remove ' + e.text); b.onclick = () => { change(() => { tree.moments = tree.moments.filter(m => m.id !== e.mid); }); fillTime(); }; row.appendChild(b); }
    box.appendChild(row);
  });
  if (!ev.length) { const p = document.createElement('p'); p.className = 'tip'; p.textContent = 'Nothing on the timeline yet.'; box.appendChild(p); }
}
function fillThemes() {
  const box = $('theme-list'); box.textContent = '';
  Object.keys(THEMES).forEach(k => { const t = THEMES[k]; box.appendChild(rowButton(t.title, tree.theme === k ? 'In use' : '', () => { if (!canShape()) { deny(); return; } change(() => { tree.theme = k; }); fillThemes(); }, 'linear-gradient(90deg,' + t.bg + ' 0 50%,' + t.metal[1] + ' 50% 100%)')); });
}

/* ---------- map ---------- */
const norm = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
function locate(text) {
  const parts = text.split(','), city = norm(parts[0]), hint = norm(parts.slice(1).join(' '));
  if (city.length < 2) return null;
  let best = null, bestScore = 0, names = null;
  try { names = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) {}
  for (let i = 0; i < geo.cities.length; i++) {
    const n = geo.norm[i], c = geo.cities[i];
    let s = n === city ? 4 : Math.min(n.length, city.length) >= 4 && (n.startsWith(city) || city.startsWith(n)) ? 1 : 0;
    if (!s) continue;
    if (hint) {
      const cc = c[1].toLowerCase(), ad = String(c[2]).toLowerCase(); let cn = '';
      try { cn = names ? norm(names.of(c[1])) : ''; } catch (e) {}
      if (hint === cc || hint === ad || hint === cn || (cc === 'us' && /^(usa|us|united states|america)$/.test(hint)) || (cn && hint.endsWith(cn))) s += 2;
    }
    const score = s * 1e6 + c[5];
    if (score > bestScore) { bestScore = score; best = c; }
  }
  return best ? { lat: best[3], lon: best[4] } : null;
}
function drawMap() {
  const P = tree.people, by = {};
  Object.keys(P).forEach(id => { const t = P[id].city.trim(); if (!t || P[id].dead) return; const k = norm(t); (by[k] = by[k] || { label: t, who: [] }).who.push(label(P[id])); });
  const spots = Object.keys(by).map(k => Object.assign(by[k], { at: locate(by[k].label) })), found = spots.filter(s => s.at), lost = spots.filter(s => !s.at);
  $('map-note').textContent = spots.length ? found.length + (found.length === 1 ? ' place' : ' places') + ' on the map. To add more, open a person and fill in “Lives in”.' : 'Nobody has a city yet. Open a person and fill in “Lives in” to place them here.';
  const mc = $('map-cv'), cw = mc.clientWidth || 600, ch = Math.round(cw * .56), r = window.devicePixelRatio || 1, c = mc.getContext('2d');
  mc.style.height = ch + 'px'; mc.width = Math.round(cw * r); mc.height = Math.round(ch * r); c.setTransform(r, 0, 0, r, 0, 0);
  let lo0 = -168, lo1 = 178, la0 = -56, la1 = 78;
  if (found.length) {
    const lons = found.map(s => s.at.lon), lats = found.map(s => s.at.lat), sl = Math.max(46, (Math.max(...lons) - Math.min(...lons)) * 1.5), st = Math.max(26, (Math.max(...lats) - Math.min(...lats)) * 1.7);
    const ml = (Math.max(...lons) + Math.min(...lons)) / 2, mt = (Math.max(...lats) + Math.min(...lats)) / 2;
    lo0 = ml - sl / 2; lo1 = ml + sl / 2; la0 = mt - st / 2; la1 = mt + st / 2;
  }
  const dpp = Math.max((lo1 - lo0) / cw, (la1 - la0) / ch), cxl = (lo0 + lo1) / 2, half = dpp * ch / 2, cyl = half >= 90 ? 0 : clamp((la0 + la1) / 2, -90 + half, 90 - half);
  const X = lon => (lon - cxl) / dpp + cw / 2, Y = lat => (cyl - lat) / dpp + ch / 2;
  c.fillStyle = '#07090f'; c.fillRect(0, 0, cw, ch);
  c.beginPath();
  geo.world.forEach(ring => { for (let i = 0; i < ring.length; i += 2) { if (i) c.lineTo(X(ring[i]), Y(ring[i + 1])); else c.moveTo(X(ring[i]), Y(ring[i + 1])); } c.closePath(); });
  c.fillStyle = 'rgba(217,178,95,.14)'; c.fill(); c.strokeStyle = 'rgba(217,178,95,.5)'; c.lineWidth = .7; c.stroke();
  const list = $('map-list'); list.textContent = '';
  found.forEach((s, i) => {
    const x = X(s.at.lon), y = Y(s.at.lat);
    c.save(); c.shadowColor = 'rgba(245,196,96,.9)'; c.shadowBlur = 14; c.fillStyle = '#e9c877'; c.beginPath(); c.arc(x, y, 11, 0, 6.2832); c.fill(); c.restore();
    c.fillStyle = '#1b1304'; c.font = '500 12px ' + getComputedStyle(document.body).fontFamily; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(String(i + 1), x, y + .5);
    const li = document.createElement('li'); li.textContent = LNG.place(s.label) + ': ' + s.who.join(LNG.ar ? '، ' : ', '); list.appendChild(li);
  });
  $('map-lost').textContent = lost.length ? 'Not found on the map: ' + lost.map(s => s.label).join('; ') + '. Try the nearest large city, or add the country after a comma.' : '';
}
function openMap() {
  $('mapd').showModal(); $('map-list').textContent = ''; $('map-lost').textContent = '';
  if (geo) { drawMap(); return; }
  $('map-note').textContent = 'Loading the map…';
  loadGeo().then(() => { if ($('mapd').open) drawMap(); }, () => { $('map-note').textContent = 'The map could not be loaded. Close this and try again.'; });
}
let geoWait = null;
function loadGeo() {
  if (geo) return Promise.resolve(geo);
  geoWait = geoWait || Promise.all(['world.json', 'cities.json'].map(u => fetch(u).then(r => { if (!r.ok) throw new Error('load'); return r.json(); })))
    .then(v => (geo = { world: v[0], cities: v[1], norm: v[1].map(c => norm(c[0])) }), e => { geoWait = null; throw e; });
  return geoWait;
}

/* ---------- pictures and backups ---------- */
const fileName = () => (tree.title || 'Family Tree').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'Family Tree';
function download(blob, name) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
/* the poster can carry a QR code that opens the live tree; a band is added under the family for it */
const QR_KEY = 'family-tree-qr';
/* the code grows with the picture so a phone can read it from across the room */
function qrSize(W) { return Math.round(Math.max(320, Math.min(560, W * .17))); }
function qrBand(W) { return qrSize(W) + 130; }
const qrWanted = () => { try { return localStorage.getItem(QR_KEY) !== 'off'; } catch (e) { return true; } };
const siteLink = () => location.origin + location.pathname.replace(/index\.html$/, '');
function drawQr(c, W, top) {
  if (typeof window.qrcode !== 'function') return;
  const q = window.qrcode(0, 'M'); q.addData(siteLink()); q.make();
  const n = q.getModuleCount(), size = qrSize(W), cell = size / (n + 4), x0 = W - PADX - size - 34, y0 = top + (qrBand(W) - size) / 2 - 18, f = size / 150;
  /* a cream card edged in gold leaf, dark squares on it so every phone camera can read it */
  c.save();
  c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 16 * f; c.fillStyle = '#efe2bf'; c.fillRect(x0, y0, size, size); c.shadowBlur = 0; c.shadowColor = 'transparent';
  c.fillStyle = '#16110b';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.isDark(r, k)) c.fillRect(x0 + (k + 2) * cell, y0 + (r + 2) * cell, cell + .35, cell + .35);
  c.strokeStyle = leaf(c); c.lineWidth = 4 + 2 * f; c.strokeRect(x0 - 3 - 2 * f, y0 - 3 - 2 * f, size + 6 + 4 * f, size + 6 + 4 * f);
  c.textAlign = LNG.ar ? 'left' : 'right'; c.textBaseline = 'middle'; c.direction = LNG.ar ? 'rtl' : 'ltr';
  const tx = x0 - 22 - 12 * f;
  font(c, 600, Math.round(22 + 10 * f), FS); c.fillStyle = leaf(c);
  c.textAlign = 'right'; c.direction = 'ltr';
  c.fillText(LNG.ar ? 'امسح الرمز لفتح شجرة العائلة' : 'Scan to open the family tree', tx, y0 + size / 2 - 14 - 12 * f);
  font(c, 500, Math.round(15 + 7 * f), FS); c.fillStyle = T.role || '#d9b25f';
  c.fillText(siteLink().replace(/^https?:\/\//, '').replace(/\/$/, ''), tx, y0 + size / 2 + 10 + 9 * f);
  c.restore();
}
let lastPrint = false;
function savePicture(print) {
  if (!L) return;
  lastPrint = !!print;
  const withQr = qrWanted() && typeof window.qrcode === 'function', H0 = L.H, extra = withQr ? qrBand(L.W) : 0;
  L.H = H0 + extra;
  const k = Math.min(print ? 4.5 : 2, Math.sqrt((print ? 16.5e6 : 12e6) / (L.W * L.H))), c = document.createElement('canvas');
  c.width = Math.round(L.W * k); c.height = Math.round(L.H * k);
  const x = c.getContext('2d'); x.setTransform(c.width / L.W, 0, 0, c.height / L.H, 0, 0);
  try { scene(x); if (withQr) drawQr(x, L.W, H0 - PADB + 30); } finally { L.H = H0; }
  status('Making the picture…', false, true);
  c.toBlob(blob => {
    if (!blob) { status('The picture could not be made. Try again.', true); return; }
    if (shotUrl) URL.revokeObjectURL(shotUrl);
    shotUrl = URL.createObjectURL(blob);
    $('shot-img').src = shotUrl; $('shot-dl').href = shotUrl; $('shot-dl').download = fileName() + (print ? ' for print.jpg' : '.png');
    $('shot-qr').checked = qrWanted();
    status(print ? 'Print picture ready, ' + c.width + ' by ' + c.height + ' pixels' : hint()); $('shot').showModal();
  }, print ? 'image/jpeg' : 'image/png', .95);
}
async function makeBackup() {
  if (!isAdmin()) { deny(); return; }
  status('Preparing the backup…', false, true);
  const out = { kind: 'family-tree-backup', v: 2, savedAt: new Date().toISOString(), tree: JSON.parse(JSON.stringify(tree)), photos: {}, albums: {}, picks: {} };
  for (const id of Object.keys(tree.people)) {
    try {
      const at = tree.people[id].photoAt;
      if (at) { const d = photos[id] || await be.getPhoto(id, at); if (d && okPhoto(d.data)) out.photos[id] = d.data; }
      const items = (await be.list(albumPath(id))).map(x => x.data).filter(okPhoto);
      if (items.length) out.albums[id] = items;
      const kept = (await be.list(picksPath(id)).catch(() => [])).filter(x => okPhoto(x.data)).map(x => ({ id: x.id, data: x.data, at: +x.at || 0, fx: x.fx, fy: x.fy, z: x.z }));
      if (kept.length) out.picks[id] = kept;
    } catch (e) {}
  }
  download(new Blob([JSON.stringify(out)], { type: 'application/json' }), fileName() + ' backup.json');
  status('Backup saved');
}
async function restoreBackup(b) {
  if (!isAdmin()) { deny(); return; }
  const next = sanitize(b.tree); if (!next) return;
  const ph = b.photos && typeof b.photos === 'object' ? b.photos : {}, al = b.albums && typeof b.albums === 'object' ? b.albums : {}, pk = b.picks && typeof b.picks === 'object' ? b.picks : {}, now = Date.now();
  Object.keys(next.people).forEach(id => {
    const p = next.people[id];
    p.photoAt = okPhoto(ph[id]) ? now : 0;
    if (!p.owner || !members[p.owner]) { p.owner = null; p.selfLock = false; }
  });
  pushUndo(); tree = next; photos = {}; armed = false; ui();
  status('Restoring…', false, true);
  try {
    await save();
    for (const id of Object.keys(next.people)) {
      const kept = Array.isArray(pk[id]) ? pk[id].filter(x => x && okPhoto(x.data) && typeof x.id === 'string' && /^[\w-]{1,40}$/.test(x.id)).slice(0, 40) : [];
      for (const x of kept) {
        const c = { data: x.data, at: +x.at || now };
        ['fx', 'fy', 'z'].forEach(k => { if (typeof x[k] === 'number' && isFinite(x[k])) c[k] = x[k]; });
        await be.commit([{ op: 'set', path: picksPath(id) + '/' + x.id, data: c }]).catch(() => {});
      }
      if (okPhoto(ph[id])) {
        const from = kept.find(x => x.data === ph[id]), d = { data: ph[id], at: now }; if (from) d.sid = from.id;
        setPhoto(id, ph[id], now, true, d.sid);
        await be.commit([{ op: 'set', path: 'photos/' + id, data: d }]);
        if (photos[id]) photos[id].pending = false;
      }
      const extra = Array.isArray(al[id]) ? al[id].filter(okPhoto).slice(0, 24) : [];
      if (!extra.length) continue;
      const have = new Set((await be.list(albumPath(id))).map(x => x.data));
      for (const data of extra) if (!have.has(data)) await be.add(albumPath(id), { data, at: Date.now() });
    }
    status('Backup restored');
  } catch (e) { status('The restore stopped part way. Check your connection and restore the file again.', true, true); }
}

/* ---------- the panel ---------- */
const GROUPS = { '#title': 'g-title', '#add': 'g-add', '#more': 'g-more', '#find': 'g-find', '#bdays': 'g-bdays', '#time': 'g-time', '#theme': 'g-theme', '#backup': 'g-backup', '#acct': 'g-acct', '#admin': 'g-admin' };
const TITLES = { '#title': 'The title', '#add': 'Add an uncle or aunt', '#more': 'More', '#find': 'Find a person', '#bdays': 'Upcoming birthdays', '#time': 'Family timeline', '#theme': 'Colors', '#backup': 'Backup and restore', '#acct': 'Your account', '#admin': 'Family settings' };
const BACK = { '#find': '#more', '#bdays': '#more', '#time': '#more', '#theme': '#more', '#backup': '#more', '#admin': '#acct' };
function fillPerson() {
  const id = selected, p = tree.people[id], ok = canEdit(id), shape = canShape(), mine = !!me && p.owner === me.uid, admin = isAdmin();
  $('p-title').textContent = ok ? 'Edit person' : label(p);
  TEXT.forEach(k => { const el = $(k[0]); if (document.activeElement !== el) el.value = p[k[1]]; el.disabled = !ok; });
  bornIn.set(p.born); bornIn.off(!ok);
  $('f-dead').checked = !!p.dead; $('f-dead').disabled = !ok; $('died-row').hidden = !p.dead; diedIn.set(p.died); diedIn.off(!ok);
  $('f-city').closest('.field').hidden = !!p.dead;
  const ck = coupleKey(id); $('wed-row').hidden = !ck; if (ck) { wedIn.set(tree.people[ck].wed); wedIn.off(!canEdit(ck)); }
  $('f-main').checked = p.featured; $('f-main').disabled = !shape; $('f-zoom').disabled = !ok; $('album-add').hidden = !ok;

  const note = p.adminLock ? 'Locked by the admin. Only the admin can change this profile.'
    : p.selfLock ? (mine ? 'You locked your profile. Only you and the admin can change it.' : 'Locked by ' + nameOf(p.owner) + '. Only they and the admin can change it.')
    : p.owner ? (mine ? 'This is your profile.' : 'This is the profile of ' + nameOf(p.owner) + '.') + (ok || admin ? '' : ' Only the admin changes it. You can suggest a change.')
    : !isIn() ? 'You are looking only. Sign in and join the family to change things.'
    : tree.locked && !admin ? 'The admin has locked the tree. You can change only your own profile.'
    : !ok && !admin ? 'Only the admin changes this profile. You can suggest a change.' : '';
  $('lock-note').textContent = note; $('lock-note').hidden = !note;
  $('claim').hidden = !(isIn() && !p.owner && !myProfile() && !p.adminLock && !p.pet);
  $('release').hidden = !mine || p.adminLock;
  $('selflock-row').hidden = !((mine && !p.adminLock) || (admin && p.owner && !mine));
  $('selflock-text').textContent = mine ? 'Lock my profile so nobody else can change it' : 'Locked by its owner';
  $('f-selflock').checked = p.selfLock;
  $('adminlock-row').hidden = !admin; $('f-adminlock').checked = p.adminLock;
  $('owner-row').hidden = !admin;
  if (admin) {
    const sel = $('f-owner'); sel.textContent = '';
    [['', 'Nobody yet']].concat(Object.keys(members).filter(u => members[u].pending !== true).map(u => [u, members[u].name || members[u].email || 'A relative'])).forEach(o => { const e = document.createElement('option'); e.value = o[0]; e.textContent = o[1]; sel.appendChild(e); });
    sel.value = p.owner && members[p.owner] ? p.owner : '';
  }
  $('lock-box').hidden = !note && $('claim').hidden && $('release').hidden && $('selflock-row').hidden && !admin;

  const kind = kindOf(id), upish = kind === 'up' || kind === 'upPartner';
  const list = kind === 'kid' ? tree.people[parentOf(id)].kids : kind === 'sib' ? tree.people[sibOwner(id)].sibs : [], i = list.indexOf(id);
  $('shape-box').hidden = !shape;
  $('add-spouse').hidden = p.isPartner || !!p.partner;
  $('add-child').hidden = $('add-sibling').hidden = $('add-friend').hidden = $('add-pet').hidden = upish;
  if (p.pet) $('add-child').hidden = $('add-pet').hidden = $('add-spouse').hidden = true;
  /* another husband or wife, half brothers and sisters, children of the second marriage */
  const kinds = addKinds(id), m2 = p.partner2 && tree.people[p.partner2];
  if (!kinds.includes('sibling')) $('add-sibling').hidden = true;
  $('add-spouse2').hidden = !kinds.includes('spouse2'); $('add-halfsib').hidden = !kinds.includes('halfsib'); $('add-child2').hidden = !kinds.includes('child2');
  if (m2) { const n = (LNG.ar ? m2.ar.trim() || m2.name.trim() : m2.name.trim()).split(/\s+/)[0] || label(m2); $('add-child2').textContent = LNG.ar ? 'إضافة ابن أو ابنة من ' + n : 'Add child with ' + n; }
  const ch = parentsChoice(id); $('of-row').hidden = !ch;
  /* a child from an earlier marriage to someone who is already in the tree elsewhere: pick that other parent */
  const isKid = !!parentOf(id) && !p.isPartner && !p.pet; $('other-row').hidden = !isKid;
  /* twins: pick the brother or sister born together with this child */
  const sibsHere = isKid ? (tree.people[parentOf(id)].kids || []).filter(k => k !== id && tree.people[k] && !tree.people[k].pet) : [];
  $('twin-row').hidden = !sibsHere.length;
  if (sibsHere.length) {
    const sel = $('f-twin'); sel.textContent = ''; const none = document.createElement('option'); none.value = ''; none.textContent = LNG.ar ? 'ليس توأمًا' : 'Not a twin'; sel.appendChild(none);
    sibsHere.forEach(k => { const e = document.createElement('option'); e.value = k; e.textContent = label(tree.people[k]); sel.appendChild(e); });
    sel.value = p.twin && sibsHere.includes(p.twin) ? p.twin : ''; sel.disabled = !canEdit(id);
  }
  if (isKid) {
    const sel = $('f-other'), all = rPeople || tree.people, mine = [parentOf(id), tree.people[parentOf(id)] && tree.people[parentOf(id)].partner, tree.people[parentOf(id)] && tree.people[parentOf(id)].partner2];
    sel.textContent = ''; const none = document.createElement('option'); none.value = ''; none.textContent = LNG.ar ? 'لا أحد' : 'None'; sel.appendChild(none);
    Object.keys(all).filter(k => k !== id && !mine.includes(k) && all[k] && !all[k].pet && (all[k].name || all[k].ar || '').trim() && !/^m_/.test(k))
      .map(k => [k, label(all[k])]).sort((a, b) => a[1].localeCompare(b[1])).forEach(([k, t]) => { const e = document.createElement('option'); e.value = k; e.textContent = t; sel.appendChild(e); });
    sel.value = p.other && all[p.other] ? p.other : ''; sel.disabled = !canEdit(id);
  }
  if (ch) {
    const sel = $('f-of'), P = tree.people, two = (x, y) => label(P[x]) + (LNG.ar ? ' و' : ' and ') + label(P[y]);
    sel.textContent = ''; [['1', two(ch.a, ch.b1)], ['2', two(ch.a, ch.b2)]].forEach(o => { const e = document.createElement('option'); e.value = o[0]; e.textContent = o[1]; sel.appendChild(e); });
    sel.value = p.half ? '2' : '1'; sel.disabled = !shape;
  }
  const home = mirrorOn && mirrored.has(id), anchor = mirrorOn && tree.anchor === id, mainT = rMetas && rMetas.tree, an = tree.anchor && tree.people[tree.anchor];
  if (anchor) $('add-child').hidden = $('add-pet').hidden = $('add-spouse').hidden = true;
  if (home) ['add-spouse', 'add-child', 'add-sibling', 'add-friend', 'add-pet', 'add-parents', 'move-left', 'move-right'].forEach(k => { $(k).hidden = true; });
  const hn = $('home-note'); hn.hidden = !(home || anchor);
  if (!hn.hidden) {
    const who = an ? (an.name.trim().split(/\s+/)[0] || label(an)) : '', whoA = an ? (an.ar.trim().split(/\s+/)[0] || who) : '', mt = mainT ? mainT.title : '', mtA = mainT ? mainT.titleAr || mt : '';
    hn.textContent = LNG.ar ? 'أبناء ' + whoA + ' وأحفاده يُضافون في شجرة ' + mtA + '، وكل تغيير هناك يظهر هنا أيضًا.' : who + '’s children and grandchildren are added on the ' + mt + ' tree. Changes there show here too.';
  }
  $('add-parents').hidden = !((kind === 'root' || kind === 'rootPartner') && !p.up);
  $('move-left').hidden = $('move-right').hidden = list.length < 2;
  $('move-left').disabled = i <= 0; $('move-right').disabled = i < 0 || i >= list.length - 1;
  $('remove').disabled = kind === 'root'; $('remove').hidden = (kind !== 'root' && !canRemove(id)) || home || anchor;
  const fam = !shape && (canFamily(id) || routing());
  if (!shape) {
    $('shape-box').hidden = !fam;
    if (fam) {
      ['add-spouse', 'add-child', 'add-sibling', 'add-parents', 'add-friend', 'add-pet', 'add-halfsib', 'add-spouse2', 'add-child2', 'move-left', 'move-right', 'remove', 'remove-note', 'home-note'].forEach(k => { $(k).hidden = true; });
      kinds.forEach(k => { const b = $('add-' + k); if (b) b.hidden = false; });
      /* in the whole family the admin can still remove someone: it is done on their own family's tree */
      if (routing() && kind !== 'root' && homeTreeFor(id, 'sibling')) $('remove').hidden = false;
    }
  } $('remove-note').hidden = kind !== 'root' || !shape; $('confirm').hidden = true;
  updateCrop();
}
function fillAcct() {
  const mine = myProfile();
  $('a-role').textContent = isAdmin() ? 'You are the admin of this family tree.' : role === 'member' ? 'You are a member of this family tree.' : 'You are looking only. Enter the family code to add or change things.';
  if (document.activeElement !== $('a-name')) $('a-name').value = myName();
  $('a-name').disabled = !isIn();
  $('a-profile').textContent = mine ? 'Your profile on the tree: ' + label(tree.people[mine]) + '.' : isIn() ? 'You have not picked your profile yet. Tap your own frame on the tree, then choose “This is me”.' : '';
  $('a-profile').hidden = !$('a-profile').textContent;
  $('a-show').hidden = !mine; $('a-admin').hidden = !isAdmin(); $('a-join').hidden = isIn();
}
function fillAdmin() {
  if (!isAdmin()) { closePanel(); return; }
  /* a code the admin is still typing is never replaced by the saved one */
  if (document.activeElement !== $('ad-code') && !codeDraft) $('ad-code').value = secret ? secret.code : '';
  $('ad-public').checked = !!site.publicView; $('ad-lock').checked = !!tree.locked; $('ad-approve').checked = needApproval();
  Object.keys(PERM).forEach(k => { $('pm-' + k).checked = perm(k); });
  $('pm-others').disabled = perm('shape'); if (perm('shape')) $('pm-others').checked = true;
  const mk = (text, fn, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn' + (cls ? ' ' + cls : ''); b.textContent = text; b.onclick = fn; return b; };
  const twice = (text, sure, fn) => { const b = mk(text, () => { if (b.dataset.sure) fn(); else { b.dataset.sure = '1'; b.textContent = sure; setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = text; } }, 4000); } }, 'danger'); return b; };
  const wait = $('ad-pending'); wait.textContent = '';
  waiting().forEach(uid => {
    const m = members[uid], row = document.createElement('div'), d = document.createElement('div'), s = document.createElement('small'), acts = document.createElement('div');
    const w = typeof m.wants === 'string' && Object.prototype.hasOwnProperty.call(tree.people, m.wants) ? tree.people[m.wants] : null;
    row.className = 'member'; d.textContent = m.name || 'A relative'; s.textContent = (m.email || '') + (w ? (m.email ? ', ' : '') + 'invited as ' + label(w) : '');
    d.appendChild(s); acts.className = 'acts'; acts.append(mk('Let in', () => letIn(uid), 'gilt'), mk('Turn away', () => turnAway(uid)), twice('Block', 'Tap again to block', () => block(uid)));
    row.append(d, acts); wait.appendChild(row);
  });
  $('ad-pending-h').hidden = !wait.children.length;
  const box = $('ad-members'); box.textContent = '';
  Object.keys(members).filter(u => members[u].pending !== true).sort((a, b) => (members[a].name || '').localeCompare(members[b].name || '')).forEach(uid => {
    const m = members[uid], row = document.createElement('div'), d = document.createElement('div'), s = document.createElement('small'), own = findKey(p => p.owner === uid);
    row.className = 'member'; d.textContent = m.name || 'A relative';
    s.textContent = (m.email || '') + (own ? (m.email ? ', ' : '') + 'profile: ' + label(tree.people[own]) : (m.email ? ', ' : '') + 'no profile picked');
    d.appendChild(s); row.appendChild(d);
    if (uid === site.adminUid) { const t = document.createElement('small'); t.textContent = 'Admin'; row.appendChild(t); }
    else {
      const acts = document.createElement('div'); acts.className = 'acts';
      acts.append(twice('Remove', 'Tap again to remove', () => removeMember(uid)), twice('Block', 'Tap again to block', () => block(uid)));
      row.appendChild(acts);
    }
    box.appendChild(row);
  });
  const gone = $('ad-blocked'); gone.textContent = '';
  (Array.isArray(site.banned) ? site.banned : []).forEach(uid => {
    const row = document.createElement('div'), d = document.createElement('div');
    row.className = 'member'; d.textContent = (site.bannedNames && site.bannedNames[uid]) || 'A relative';
    row.append(d, mk('Unblock', () => unblock(uid))); gone.appendChild(row);
  });
  $('ad-blocked-h').hidden = !gone.children.length;
}
const hooks = {};
const hook = (name, arg) => (hooks[name] || []).forEach(fn => { try { fn(arg); } catch (e) { console.error(e); } });
function fillPanel() { fillPanel0(); hook('panel', selected); }
function fillPanel0() {
  if (!selected) return;
  if (!tree && selected !== '#acct') { closePanel(); return; }
  const viewing = isPerson(selected) && !editing, show = viewing ? 'g-view' : GROUPS[selected] || 'g-person';
  ['g-person', 'g-view'].concat(Object.keys(GROUPS).map(k => GROUPS[k])).forEach(g => { $(g).hidden = g !== show; });
  $('p-title').textContent = viewing ? 'Profile' : TITLES[selected] || 'Edit person'; $('p-back').hidden = !BACK[selected] && !(isPerson(selected) && editing);
  if (viewing) return;
  if (selected === '#title') { if (document.activeElement !== $('f-title')) $('f-title').value = tree.title; if (document.activeElement !== $('f-title-ar')) $('f-title-ar').value = tree.titleAr || ''; $('f-title').disabled = $('f-title-ar').disabled = !canShape(); return; }
  if (selected === '#add') {
    const a = tree.people[tree.rootId], b = a.partner && tree.people[a.partner];
    $('side-a').textContent = 'On the side of ' + label(a);
    $('side-b').hidden = !b; if (b) $('side-b').textContent = 'On the side of ' + label(b);
    return;
  }
  if (selected === '#more') { $('f-details').checked = !!tree.busy; $('f-details').disabled = !canShape(); $('m-backup').hidden = !isAdmin(); return; }
  if (selected === '#find') { fillFind(); return; }
  if (selected === '#bdays') { fillBdays(); return; }
  if (selected === '#time') { fillTime(); $('time-add').hidden = !canShape(); return; }
  if (selected === '#theme') { fillThemes(); return; }
  if (selected === '#backup') { if (!isAdmin()) { closePanel(); return; } $('bk-confirm').hidden = !pendingBackup; return; }
  if (selected === '#acct') { if (!me) { closePanel(); return; } fillAcct(); return; }
  if (selected === '#admin') { fillAdmin(); return; }
  if (!tree.people[selected]) { closePanel(); return; }
  fillPerson();
}
function openPanel(id, typeName) {
  if (selected === '#admin' && id !== '#admin' && codeDraft) { saveCode(); codeDraft = false; }
  const fresh = selected !== id;
  if (fresh || typeName) editing = !!typeName;
  /* some browsers keep the old field focused after a tap elsewhere; let go of it so the fields refill for the new choice */
  if (fresh && panel.contains(document.activeElement) && document.activeElement !== panel) document.activeElement.blur();
  if (isPerson(id) && fresh) keepView = { id, treeId, zoom, mode: zoomMode };
  selected = id; armed = false; panel.hidden = false; fillPanel(); renderSoon();
  if (!selected) return;
  if (isPerson(id) && (fresh || album.id !== id)) loadAlbum(id);
  if (isPerson(id) && (fresh || picks.id !== id)) loadPicks(id); else drawPicks();
  if (fresh) panel.scrollTop = 0;
  if (!typeName) panel.focus({ preventScroll: true });
  requestAnimationFrame(() => requestAnimationFrame(() => {
    if (selected !== id) return;
    if (isPerson(id)) updateCrop();
    if (id[0] !== '#' || id === '#title') reveal(id);
    if (typeName) { const f = $(id === '#title' ? 'f-title' : id === '#find' ? 'f-find' : 'f-name'); f.focus(); f.select(); }
  }));
}
function closePanel() {
  if (selected === '#admin' && codeDraft) { saveCode(); codeDraft = false; }
  const kv = keepView; keepView = null;
  selected = null; panel.hidden = true; renderSoon(); hook('panel', null);
  if (returnTo) { const r = returnTo; returnTo = null; setTimeout(() => showTree(r), 0); return; }
  if (kv) requestAnimationFrame(() => requestAnimationFrame(() => stayOn(kv)));
}
/* After someone's profile closes (a photo added, Done pressed) the tree stays as it was: the same zoom, and that
   person still on screen. If anything moved the view away while it was open, it comes back to them. */
let keepView = null;
function stayOn(kv) {
  if (!tree || !L || stage.hidden || selected || treeId !== kv.treeId) return;
  if (kv.mode === 'manual' && (zoomMode !== 'manual' || Math.abs(zoom - kv.zoom) > 1e-3)) { zoomMode = 'manual'; zoom = kv.zoom; render(); }
  const m = L.members.find(k => k.id === kv.id); if (!m) return;
  const sl = viewport.scrollLeft, st = viewport.scrollTop, sr = stage.getBoundingClientRect(), vr = viewport.getBoundingClientRect();
  const vw = viewport.clientWidth, vh = viewport.clientHeight, ox = sr.left - vr.left + sl, oy = sr.top - vr.top + st;
  const x0 = ox + m.x * zoom, y0 = oy + m.y * zoom, x1 = x0 + m.w * zoom, y1 = y0 + m.h * zoom;
  if (x0 >= sl && x1 <= sl + vw && y0 >= st && y1 <= st + vh) return;
  viewport.scrollLeft = (x0 + x1) / 2 - vw / 2; viewport.scrollTop = (y0 + y1) / 2 - vh / 2;
}
/* whose child someone is, when one of their parents married twice */
function parentsChoice(id) {
  const P = tree.people, k = kindOf(id); let a = null;
  if (k === 'kid') a = parentOf(id);
  else if (k === 'sib') { const o = sibOwner(id), ko = o && kindOf(o); if ((ko === 'root' || ko === 'rootPartner') && P[o].up) a = P[o].up; }
  if (!a || !P[a] || !P[a].partner || !P[a].partner2 || !P[P[a].partner] || !P[P[a].partner2]) return null;
  return { a, b1: P[a].partner, b2: P[a].partner2 };
}
function addKinds(id) {
  const p = tree && tree.people[id]; if (!p) return [];
  if (routing()) { if (p.pet) return []; const out = ['sibling', 'child']; if (!mateOf(id)) out.push('spouse'); out.push('pet'); return out; }
  if (!canShape()) {
    if (!canFamily(id)) return [];
    const out = [];
    if (!p.isPartner && !p.partner && !p.pet) out.push('spouse');
    if (!p.pet) out.push('child', 'pet');
    return out;
  }
  if (mirrorOn && mirrored.has(id)) return [];
  const kind = kindOf(id), upish = kind === 'up' || kind === 'upPartner', anchor = mirrorOn && tree.anchor === id, out = [];
  if (!upish && kind !== 'partner2') out.push('sibling');
  /* only the main family's own side: anyone who married in has their brothers and sisters on their own family tree */
  if (kind === 'root' && p.up && tree.people[p.up]) out.push('halfsib');
  if (!upish && !p.pet && !anchor) out.push('child');
  if (!p.isPartner && !p.partner && !p.pet && !anchor) out.push('spouse');
  if ((kind === 'root' || kind === 'rootPartner') && !p.up) out.push('parents');
  if (!p.isPartner && p.partner && !p.partner2 && !p.pet && !anchor) out.push('spouse2');
  if (!p.isPartner && p.partner2 && !upish && !anchor) out.push('child2');
  if (!upish && !p.pet && !anchor) out.push('pet');
  if (!upish && !p.pet && kind !== 'partner2') out.push('friend');
  return out;
}
/* edit mode: tapping a person offers ways to add family straight away, instead of opening their profile */
function setQuick(on) {
  quickMode = !!on && (canShape() || routing()); document.body.classList.toggle('quick-on', quickMode);
  status(quickMode ? 'Edit mode: tap a person to add family next to them.' : hint(), false, quickMode); hook('ui');
}
/* the tree a new relative of this person is added on: brothers, sisters and parents on the tree with their parents,
   husband or wife, children and pets on our tree when they are in it */
function homeTreeFor(id, kind) {
  const ids = Object.keys(rMetas || {}).filter(k => rMetas[k] && rMetas[k].links && rMetas[k].links[id]); if (!ids.length) return null;
  const main = ids.includes('tree') ? 'tree' : null;
  if (['sibling', 'halfsib', 'parents'].includes(kind)) { const fam = ids.filter(k => famIn(rMetas[k].links, id)); return fam.includes('tree') ? 'tree' : fam[0] || main || ids[0]; }
  return main || ids[0];
}
let returnTo = null;
function routeAdd(kind, id, here) {
  const home = homeTreeFor(id, kind), back = treeId; if (!home) { deny(); return; }
  showTree(home).then(() => {
    if (!tree || !tree.people[id]) { status('That person could not be found on their tree.', true); return; }
    addPerson(kind, id, here); returnTo = back;
    const t = rMetas[home], nm = t ? (LNG.ar && t.titleAr ? t.titleAr : t.title) : '';
    if (nm) status(LNG.ar ? 'تتم الإضافة في شجرة ' + nm + '. أغلق اللوحة للعودة.' : 'Adding on the ' + nm + ' tree. Close the panel to go back.');
  });
}
function addPerson(kind, target, here) {
  const sel = target || selected, p = tree.people[sel]; if (!p) return;
  if (routing()) { routeAdd(kind, sel, here); return; }
  const fam = !canShape() && ['spouse', 'child', 'pet'].includes(kind) && canFamily(sel);
  if (!canShape() && !fam) { deny(); return; }
  /* brothers and sisters of someone who married in belong on their own family's tree */
  /* (the top couple's husband or wife gets them right beside, without parents above: a grandmother's sister) */
  if (kind === 'sibling' && !here && !viewAll() && kindOf(sel) === 'partner') { addInlawSibling(sel); return; }
  const id = newId(), k = kindOf(sel), top = k === 'root' || k === 'rootPartner';
  change(() => {
    const P = tree.people;
    if (kind === 'spouse') { P[id] = blank('Spouse'); p.partner = id; }
    else if (kind === 'spouse2') { P[id] = blank(p.g === 'f' ? 'Second husband' : p.g === 'm' ? 'Second wife' : 'Second husband or wife'); p.partner2 = id; }
    else if (kind === 'child2') { const owner = p.isPartner ? primaryOf(sel) : sel; P[id] = blank(childRole(owner), { half: true }); P[owner].kids.push(id); }
    else if (kind === 'halfsib') {
      /* a brother or sister through only one parent: their other parent is that parent's second husband or wife */
      const up = P[p.up]; if (!up) return;
      if (!up.partner2 || !P[up.partner2]) { const o = newId(); P[o] = blank(up.g === 'f' ? 'Other husband' : 'Other wife'); up.partner2 = o; if (!up.partner) { up.partner = o; up.partner2 = null; } }
      P[id] = blank('Uncle or aunt', { half: true }); p.sibs.push(id);
    }
    else if (kind === 'child') { const owner = p.isPartner ? primaryOf(sel) : sel; P[id] = blank(childRole(owner), k === 'partner2' ? { half: true } : {}); P[owner].kids.push(id); }
    else if (kind === 'pet') { const owner = p.isPartner ? primaryOf(sel) : sel; P[id] = blank('Pet', { pet: true }); P[owner].kids.push(id); }
    else if (kind === 'friend' && k === 'kid') { P[id] = blank('Family friend', { friend: true }); const a = P[parentOf(sel)].kids; a.splice(a.indexOf(sel) + 1, 0, id); }
    else if (kind === 'friend' && k === 'sib') { P[id] = blank('Family friend', { friend: true }); const o = sibOwner(sel), a = P[o].sibs; a.splice(a.indexOf(sel) + 1, 0, id); }
    else if (kind === 'friend') { P[id] = blank('Family friend', { friend: true }); p.sibs.push(id); }
    else if (kind === 'parents') { const gm = newId(); P[gm] = blank('Grandmother'); P[id] = blank('Grandfather', { partner: gm }); p.up = id; }
    else if (k === 'kid') { P[id] = blank('Brother or sister', { half: !!p.half }); const a = P[parentOf(sel)].kids; a.splice(a.indexOf(sel) + 1, 0, id); }
    else if (k === 'sib') { const o = sibOwner(sel), ko = kindOf(o); P[id] = blank(ko === 'root' || ko === 'rootPartner' ? 'Uncle or aunt' : 'Brother or sister', { half: !!p.half }); const a = P[o].sibs; a.splice(a.indexOf(sel) + 1, 0, id); }
    else { P[id] = blank(top && k !== 'rootPartner' ? 'Uncle or aunt' : 'Brother or sister'); p.sibs.push(id); }
    if (fam && P[id]) P[id].by = me.uid;
  });
  openPanel(id, true);
}
/* the family tree that belongs to someone who married in, if it has been started */
const treeOfAnchor = id => Object.keys(rMetas || {}).find(k => k !== 'tree' && rMetas[k] && rMetas[k].links && rMetas[k].anchor === id) || null;
function addInlawSibling(id) {
  if (!canShape()) { deny(); return; }
  const go = () => {
    if (!tree || !tree.people[id]) return;
    addPerson('sibling', id, true);
    const t = treeOfAnchor(id), title = t && rMetas[t] ? (LNG.ar && rMetas[t].titleAr ? rMetas[t].titleAr : rMetas[t].title) : '';
    /* said after the first save, which would otherwise cover it with "Saved" */
    if (title) setTimeout(() => status(LNG.ar ? 'أُضيف إلى شجرة ' + title + '، لا إلى الشجرة الرئيسية.' : 'Added on the ' + title + ' tree, not the main tree.', false, true), 1400);
  };
  const tid = treeOfAnchor(id);
  if (!tid) { startTree(id, go); return; }
  /* any brothers or sisters still standing beside them here move into their own tree first */
  const strays = (tree.people[id].sibs || []).filter(x => tree.people[x] && !tree.people[x].friend);
  (strays.length ? moveStrays(id, tid, strays) : Promise.resolve()).then(() => showTree(tid)).then(go, () => status('That did not save. Try again.', true));
}
function moveStrays(id, tid, strays) {
  const T2 = JSON.parse(JSON.stringify(rMetas[tid])), L2 = T2.links, P = tree.people, bl = () => ({ partner: null, up: null, kids: [], sibs: [] });
  const root = L2[T2.rootId]; if (!root) return Promise.resolve();
  const walk = k => { if (L2[k] || !P[k]) return; const q = P[k]; L2[k] = { partner: q.partner || null, partner2: q.partner2 || null, half: !!q.half, up: null, kids: q.kids.slice(), sibs: [] }; [q.partner, q.partner2].forEach(m => { if (m && !L2[m]) L2[m] = bl(); }); q.kids.forEach(walk); };
  const fresh = strays.filter(x => !L2[x]); fresh.forEach(walk);
  const at = root.kids.indexOf(id); root.kids.splice(at < 0 ? root.kids.length : at + 1, 0, ...fresh);
  return be.commit([{ op: 'set', path: 'meta/' + tid, data: T2 }]).then(() => {
    rMetas = Object.assign({}, rMetas, { [tid]: T2 });
    change(() => {
      const gone = new Set(), drop = k => { const q = P[k]; if (!q || gone.has(k)) return; gone.add(k); [q.partner, q.partner2].forEach(m => { if (m) drop(m); }); q.kids.forEach(drop); };
      strays.forEach(drop); P[id].sibs = P[id].sibs.filter(x => !strays.includes(x)); gone.forEach(k => { delete P[k]; });
    });
  });
}
function removePerson(id) {
  if (!isPerson(id)) return;
  const k = kindOf(id); if (k === 'root') return;
  const next = JSON.parse(JSON.stringify(tree)), P = next.people;
  if (P[id].isPartner) {
    const o = primaryOf(id);
    if (o && P[o].partner2 === id) { P[o].partner2 = null; P[o].kids.forEach(x => { if (P[x]) P[x].half = false; }); }
    else if (o) { P[o].partner = null; P[o].kids.forEach(x => { if (P[x]) P[x].half = false; }); }
  }
  else if (k === 'up') P[downOf(id)].up = null;
  else if (k === 'sib') { const o = sibOwner(id); P[o].sibs = P[o].sibs.filter(s => s !== id); }
  else { const o = parentOf(id); if (o) P[o].kids = P[o].kids.filter(s => s !== id); }
  delete P[id];
  const after = sanitize(next); if (!after) return;
  const stuck = Object.keys(tree.people).filter(x => !after.people[x]).find(x => !canRemove(x));
  if (stuck) { status(label(tree.people[stuck]) + ' is locked or belongs to someone, so this cannot be removed.', true); $('confirm').hidden = true; $('remove').hidden = false; return; }
  pushUndo(); tree = after; touch();
  closePanel(); status('Removed. Use Undo to bring them back.');
}

/* ---------- signing in, joining, and the admin's settings ---------- */
function gateError(msg) { const el = $('gate-err'); el.textContent = msg || ''; el.hidden = !msg; }
function authMessage(e) {
  const c = (e && e.code) || '';
  if (/popup-closed|cancelled-popup/.test(c)) return '';
  if (/popup-blocked|operation-not-supported|web-storage/.test(c)) return 'This browser blocked the Google window. Use email and a password instead.';
  if (/wrong-password|invalid-credential|user-not-found|invalid-login/.test(c)) return 'That email and password do not match an account.';
  if (/email-already-in-use/.test(c)) return 'That email already has an account. Sign in instead.';
  if (/weak-password/.test(c)) return 'Choose a password of at least 6 characters.';
  if (/invalid-email|missing-email/.test(c)) return 'Enter a full email address.';
  if (/too-many-requests/.test(c)) return 'Too many tries. Wait a few minutes, then try again.';
  if (/network/.test(c)) return 'No connection. Check the internet and try again.';
  if (/unauthorized-domain|operation-not-allowed|configuration/.test(c)) return 'Sign-in is not switched on for this site yet. Tell the admin.';
  return 'That did not work. Try again.';
}
const IN_APP = /FBAN|FBAV|FB_IAB|Instagram|Line\/|MicroMessenger|Snapchat|TikTok|; wv\)/i.test(navigator.userAgent);
function drawGate() {
  /* an admin whose first setup stopped halfway has a site but no tree yet: offer to start it again */
  const noTree = role === 'admin' && rMeta === null && rPeople !== undefined && !settingUp && !saving;
  const show = role === 'loading' || role === 'out' || role === 'setup' || role === 'join' || role === 'waiting' || role === 'barred' || noTree || (role === 'viewer' && wantGate);
  $('gate').hidden = !show; if (!show) return;
  const step = role === 'loading' ? 'wait' : !me ? 'auth' : role === 'setup' || noTree ? 'setup' : role === 'waiting' || role === 'barred' ? role : 'join';
  $('gate-auth').hidden = step !== 'auth'; $('gate-join').hidden = step !== 'join'; $('gate-setup').hidden = step !== 'setup';
  $('gate-out').hidden = !me || step === 'wait'; $('gate-close').hidden = role !== 'viewer';
  $('gate-title').textContent = (tree && tree.title) || 'Family Tree';
  $('gate-text').textContent = step === 'wait' ? 'Opening the family tree…'
    : step === 'auth' ? (site === null ? 'This family tree is new. Sign in to set it up.' : 'Sign in to see the family tree and add to it.') + (be.demo ? ' This copy is a demo that stays on this device.' : '')
      + (IN_APP && !be.demo ? ' If the Google button does not open here, open this page in Safari or Chrome, or use email and a password.' : '')
    : noTree ? 'The tree has not been started yet. Start it now.'
    : step === 'setup' ? 'You are the first one here. The first person becomes the admin, who manages the family and can lock things.'
    : step === 'waiting' ? 'Thank you. The admin will let you in soon. The family tree opens here as soon as they do.'
    : step === 'barred' ? 'The admin has removed you from this family tree.'
    : 'Enter the family code to join. The admin of this tree can give it to you.' + (needApproval() ? ' The admin then lets you in.' : '');
  if (step === 'auth') {
    $('g-name-row').hidden = !newAccount; $('g-submit').textContent = newAccount ? 'Create account' : 'Sign in';
    $('g-toggle').textContent = newAccount ? 'I already have an account' : 'Create a new account'; $('g-forgot').hidden = newAccount;
  }
  if (step === 'join' && document.activeElement !== $('g-yourname') && !$('g-yourname').value) $('g-yourname').value = myName();
}
function ui() {
  drawGate();
  $('acct').textContent = !me ? 'Sign in' : isAdmin() ? 'Admin' : 'Account';
  const n = isAdmin() ? waiting().length : 0;
  if (n) { const b = document.createElement('span'); b.className = 'badge'; b.textContent = String(n); $('acct').appendChild(b); }
  $('a-admin').textContent = 'Family settings'; if (n) { const b = document.createElement('span'); b.className = 'badge'; b.textContent = String(n); $('a-admin').appendChild(b); }
  if (selected) fillPanel();
  renderSoon();
  hook('ui');
}
const randomCode = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 8; i++) s += a[Math.floor(Math.random() * a.length)] + (i === 3 ? '-' : ''); return s; };
async function setup() {
  if (settingUp) return;
  gateError(''); settingUp = true;
  try {
    if (!(site && site.adminUid === me.uid)) await be.commit([{ op: 'set', path: 'config/site', data: { adminUid: me.uid, publicView: false, createdAt: Date.now() } }]);
    const first = snap(starter()), ops = [
      { op: 'set', path: 'config/secret', data: { code: randomCode() } },
      { op: 'set', path: 'members/' + me.uid, data: { name: str($('g-yourname').value, 50).trim() || myName(), email: me.email, code: '', joinedAt: Date.now() } },
      { op: 'set', path: 'meta/tree', data: JSON.parse(first.meta) }];
    Object.keys(first.people).forEach(id => ops.push({ op: 'set', path: 'people/' + id, data: JSON.parse(first.people[id]) }));
    await be.commit(ops);
  } catch (e) { gateError(e && e.code === 'permission-denied' && !(site && site.adminUid === me.uid) ? 'Someone else already set this tree up. Reload the page.' : 'Setting up did not work. Check your connection and try again.'); }
  settingUp = false; drawGate();
}
function join() {
  const name = str($('g-yourname').value, 50).trim(), code = str($('g-code').value, 40).trim().toUpperCase();
  if (!name) { gateError('Type your name first.'); return; }
  if (code.length < 4) { gateError('Type the family code.'); return; }
  gateError('');
  const data = { name, email: me.email, code, joinedAt: Date.now() }, wants = window.FTJoinWants;
  if (needApproval()) data.pending = true;
  if (typeof wants === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(wants)) data.wants = wants;
  be.commit([{ op: 'set', path: 'members/' + me.uid, data }])
    .then(() => { $('g-code').value = ''; wantGate = false; if (!data.pending) status('Welcome. Tap your own frame and choose “This is me”.', false, true); },
      e => gateError(e && e.code === 'permission-denied' ? 'That code is not right. Check it with the admin.' : 'Joining did not work. Check your connection and try again.'));
}
const siteSave = patch => be.commit([{ op: 'set', path: 'config/site', data: Object.assign({}, site, patch) }]);
function letIn(uid) {
  const m = members[uid]; if (!isAdmin() || !m) return;
  be.commit([{ op: 'merge', path: 'members/' + uid, data: { pending: false } }]).then(() => {
    /* someone who came through an invite link gets the profile the link was made for */
    const w = m.wants, P = tree && tree.people;
    if (typeof w === 'string' && P && Object.prototype.hasOwnProperty.call(P, w) && !P[w].owner && !P[w].pet && !findKey(q => q.owner === uid)) change(() => { tree.people[w].owner = uid; });
    status('Let in');
  }, () => status('That did not save. Try again.', true));
}
function turnAway(uid) { if (isAdmin()) be.commit([{ op: 'del', path: 'members/' + uid }]).catch(() => status('That did not save. Try again.', true)); }
function block(uid) {
  if (!isAdmin() || uid === site.adminUid) return;
  const m = members[uid] || {}, names = Object.assign({}, site.bannedNames || {});
  names[uid] = str(m.name || m.email || '', 60);
  siteSave({ banned: (Array.isArray(site.banned) ? site.banned : []).filter(x => x !== uid).concat([uid]), bannedNames: names })
    .then(() => { if (tree) removeMember(uid); else turnAway(uid); status('Blocked'); }, () => status('That did not save. Try again.', true));
}
function unblock(uid) {
  if (!isAdmin()) return;
  const names = Object.assign({}, site.bannedNames || {}); delete names[uid];
  siteSave({ banned: (Array.isArray(site.banned) ? site.banned : []).filter(x => x !== uid), bannedNames: names }).then(() => status('Unblocked'), () => status('That did not save. Try again.', true));
}
function removeMember(uid) {
  if (!isAdmin()) return;
  change(() => { Object.keys(tree.people).forEach(k => { const p = tree.people[k]; if (p.owner === uid) { p.owner = null; p.selfLock = false; } }); });
  saveNow([{ op: 'del', path: 'members/' + uid }]);
}

/* ---------- wiring ---------- */
hits.addEventListener('click', e => {
  const b = e.target.closest('.hit'); if (!b) return; if (b.dataset.id === '#title' && !canShape()) return;
  if (quickMode && (canShape() || routing()) && isPerson(b.dataset.id) && typeof window.FT.quickTap === 'function') { window.FT.quickTap(b.dataset.id); return; }
  openPanel(b.dataset.id);
});
$('p-close').onclick = $('p-done').onclick = closePanel;
$('p-back').onclick = () => { if (isPerson(selected) && editing) { editing = false; fillPanel(); panel.scrollTop = 0; return; } openPanel(BACK[selected] || '#more'); };
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !panel.hidden && !document.querySelector('dialog[open]')) closePanel(); });
panel.addEventListener('focusin', e => { if (e.target.matches('#g-person input,#g-person select,#g-person textarea,#f-title,#f-title-ar')) armed = true; });
TEXT.forEach(k => $(k[0]).addEventListener('input', () => { if (isPerson(selected) && canEdit(selected)) typed(() => { tree.people[selected][k[1]] = str($(k[0]).value, k[2]); }); }));
bornIn.on(() => { if (isPerson(selected) && canEdit(selected)) typed(() => { tree.people[selected].born = bornIn.get(); }); });
$('f-dead').addEventListener('change', () => {
  if (!isPerson(selected) || !canEdit(selected)) { deny(); return; }
  const on = $('f-dead').checked; change(() => { const p = tree.people[selected]; p.dead = on; if (!on) p.died = ''; });
  $('died-row').hidden = !on; if (!on) diedIn.set(''); $('f-city').closest('.field').hidden = on;
});
diedIn.on(() => { if (isPerson(selected) && canEdit(selected)) typed(() => { const p = tree.people[selected]; p.died = diedIn.get(); if (p.died) p.dead = true; }); });
wedIn.on(() => { if (!isPerson(selected)) return; const ck = coupleKey(selected); if (ck && canEdit(ck)) typed(() => { tree.people[ck].wed = wedIn.get(); }); });
$('f-title').addEventListener('input', () => { if (canShape()) typed(() => { tree.title = str($('f-title').value, 48); }); });
$('f-title-ar').addEventListener('input', () => { if (canShape()) typed(() => { tree.titleAr = str($('f-title-ar').value, 48); }); });
$('f-main').addEventListener('change', () => { const id = selected, on = $('f-main').checked; if (!isPerson(id) || !canShape()) return; change(() => { Object.keys(tree.people).forEach(k => { tree.people[k].featured = false; }); tree.people[id].featured = on; }); fillPanel(); });
$('f-details').addEventListener('change', () => { if (canShape()) change(() => { tree.busy = $('f-details').checked; }); });
$('claim').onclick = () => { const id = selected; if (!isPerson(id) || !isIn() || tree.people[id].owner || tree.people[id].adminLock || myProfile()) return; change(() => { tree.people[id].owner = me.uid; }); fillPanel(); status('This is now your profile. You can lock it so only you can change it.', false, true); };
$('release').onclick = () => { const id = selected; if (!isPerson(id) || tree.people[id].owner !== me.uid) return; change(() => { tree.people[id].owner = null; tree.people[id].selfLock = false; }); fillPanel(); };
$('f-selflock').addEventListener('change', () => { const id = selected, on = $('f-selflock').checked; if (!isPerson(id)) return; const p = tree.people[id]; if (!(isAdmin() || (p.owner === me.uid && !p.adminLock))) { fillPanel(); return; } change(() => { tree.people[id].selfLock = on; }); fillPanel(); });
$('f-adminlock').addEventListener('change', () => { const id = selected, on = $('f-adminlock').checked; if (!isPerson(id) || !isAdmin()) return; change(() => { tree.people[id].adminLock = on; }); fillPanel(); });
$('f-owner').addEventListener('change', () => { const id = selected, v = $('f-owner').value || null; if (!isPerson(id) || !isAdmin()) return; change(() => { Object.keys(tree.people).forEach(k => { const q = tree.people[k]; if (v && q.owner === v) { q.owner = null; q.selfLock = false; } }); const p = tree.people[id]; p.owner = v; if (!v) p.selfLock = false; }); fillPanel(); });
$('add-spouse').onclick = () => addPerson('spouse');
$('add-child').onclick = () => addPerson('child');
$('add-sibling').onclick = () => addPerson('sibling');
$('add-parents').onclick = () => addPerson('parents');
$('add-friend').onclick = () => addPerson('friend');
$('add-spouse2').onclick = () => addPerson('spouse2');
$('add-halfsib').onclick = () => addPerson('halfsib');
$('add-child2').onclick = () => addPerson('child2');
$('f-twin').addEventListener('change', () => {
  const id = selected; if (!isPerson(id) || !canEdit(id)) { deny(); return; }
  const v = $('f-twin').value || null;
  change(() => {
    const P = tree.people, me = P[id], old = me.twin;
    if (old && P[old] && P[old].twin === id) P[old].twin = null;
    me.twin = v;
    if (v && P[v]) {
      if (P[v].twin && P[v].twin !== id && P[P[v].twin]) P[P[v].twin].twin = null;
      P[v].twin = id;
      /* twins stand side by side */
      const par = P[parentOf(id)], ks = par && par.kids; if (ks) { const i = ks.indexOf(v); ks.splice(i, 1); ks.splice(ks.indexOf(id) + 1, 0, v); }
    }
  });
});
$('f-other').addEventListener('change', () => { const id = selected; if (!isPerson(id) || !canEdit(id)) { deny(); return; } const v = $('f-other').value || null; change(() => { tree.people[id].other = v; }); });
$('f-of').addEventListener('change', () => { const id = selected; if (!isPerson(id) || !canShape()) { deny(); return; } const v = $('f-of').value === '2'; change(() => { tree.people[id].half = v; }); });
$('add-pet').onclick = () => addPerson('pet');
let relMode = '';
function relButton() {
  const b = $('add-rel'), an = tree && tree.anchor && tree.people[tree.anchor];
  const mode = viewAll() ? 'none' : an && treeId !== 'tree' ? 'sib:' + (LNG.ar ? 'ar:' + (an.ar.trim().split(/\s+/)[0] || label(an)) : an.name.trim().split(/\s+/)[0] || label(an)) : 'main';
  if (mode === relMode) return; relMode = mode;
  b.hidden = mode === 'none';
  if (mode.startsWith('sib:')) { b.dataset.keep = '1'; const n = mode.replace(/^sib:(ar:)?/, ''); b.textContent = LNG.ar ? 'إضافة أخ أو أخت ل' + n : 'Add ' + n + '’s brother or sister'; }
  else if (mode === 'main') { delete b.dataset.keep; b.textContent = 'Add uncle or aunt'; }
}
$('add-rel').onclick = () => { if (treeId !== 'tree' && tree && tree.anchor && tree.people[tree.anchor]) addPerson('sibling', tree.anchor); else openPanel('#add'); };
$('more').onclick = () => openPanel('#more');
$('side-a').onclick = () => addPerson('sibling', tree.rootId);
$('side-b').onclick = () => addPerson('sibling', tree.people[tree.rootId].partner);
$('m-find').onclick = () => { $('f-find').value = ''; openPanel('#find', true); };
$('m-bdays').onclick = () => openPanel('#bdays');
$('m-time').onclick = () => openPanel('#time');
$('m-theme').onclick = () => openPanel('#theme');
$('m-backup').onclick = () => { pendingBackup = null; openPanel('#backup'); };
$('m-map').onclick = openMap;
$('m-print').onclick = () => savePicture(true);
$('f-find').addEventListener('input', fillFind);
$('m-add').onclick = () => {
  if (!canShape()) { deny(); return; }
  const date = momentIn.get(), text = str($('m-text').value, 140).trim();
  if (!date || !text) { status('Give the moment a month or year, and a few words.', true); return; }
  change(() => { tree.moments.push({ id: newId(), date, text }); });
  $('m-text').value = ''; fillTime(); status('Moment added');
};
const shift = d => {
  if (!canShape()) { deny(); return; }
  const k = kindOf(selected), o = k === 'kid' ? parentOf(selected) : k === 'sib' ? sibOwner(selected) : null; if (!o) return;
  change(() => { const a = tree.people[o][k === 'kid' ? 'kids' : 'sibs'], i = a.indexOf(selected), j = i + d; if (j < 0 || j >= a.length) return; a.splice(i, 1); a.splice(j, 0, selected); });
  fillPanel(); requestAnimationFrame(() => requestAnimationFrame(() => reveal(selected)));
};
$('move-left').onclick = () => shift(-1);
$('move-right').onclick = () => shift(1);
$('remove').onclick = () => {
  const p = tree.people[selected]; if (!p) return;
  const more = p.partner || p.kids.length || p.sibs.length || p.up;
  $('confirm-text').textContent = 'Remove ' + label(p) + ' from the tree?' + (more ? ' Everyone attached only through them will be removed too.' : '');
  $('confirm').hidden = false; $('remove').hidden = true; $('confirm-no').focus();
};
$('confirm-no').onclick = () => { $('confirm').hidden = true; $('remove').hidden = false; };
$('confirm-yes').onclick = () => { if (viewAll()) routeRemove(selected); else removePerson(selected); };
/* removing someone from the whole family view: open their own family's tree, remove them there, then come back */
function routeRemove(id) {
  const home = homeTreeFor(id, 'sibling'), back = treeId; if (!home || !routing()) { deny(); return; }
  showTree(home).then(() => {
    if (!tree || !tree.people[id]) { status('That person could not be found on their tree.', true); return; }
    selected = id; returnTo = back; removePerson(id);
  });
}
$('f-file').addEventListener('change', e => { takeFile(e.target.files && e.target.files[0]); e.target.value = ''; });
$('f-album').addEventListener('change', e => { addAlbum(e.target.files); e.target.value = ''; });
$('photo-remove').onclick = () => dropPhoto(selected);
$('f-zoom').addEventListener('input', () => { if (!hasPhoto() || !photoOk(selected)) return; tree.people[selected].z = clamp(+$('f-zoom').value || 1, 1, 3); updateCrop(); touch(true); });
const crop = $('crop');
crop.addEventListener('pointerdown', e => { if (!hasPhoto() || !photoOk(selected)) return; const p = tree.people[selected]; drag = { x: e.clientX, y: e.clientY, fx: p.fx, fy: p.fy }; crop.setPointerCapture(e.pointerId); });
crop.addEventListener('pointermove', e => {
  if (!drag || !hasPhoto()) return; const p = tree.people[selected], d = cropBox();
  if (d.dw - d.fw > 1) p.fx = clamp(drag.fx - (e.clientX - drag.x) / (d.dw - d.fw), 0, 1);
  if (d.dh - d.fh > 1) p.fy = clamp(drag.fy - (e.clientY - drag.y) / (d.dh - d.fh), 0, 1);
  updateCrop(); renderLater(120);
});
const endDrag = () => { if (drag) { drag = null; touch(); } };
crop.addEventListener('pointerup', endDrag); crop.addEventListener('pointercancel', endDrag);
$('v-close').onclick = () => $('viewer').close();
$('v-use').onclick = () => { const it = album.items[viewing]; if (it && isPerson(album.id)) setMain(album.id, it.data).catch(() => {}); $('viewer').close(); };
$('photo-suggest').onclick = () => { if (isPerson(selected) && window.FTX && window.FTX.openPhotoSuggest) window.FTX.openPhotoSuggest(selected); };
$('v-del').onclick = () => { dropAlbum(viewing); $('viewer').close(); };
$('map-close').onclick = () => $('mapd').close();
$('shot-close').onclick = () => $('shot').close();
$('undo').onclick = () => {
  if (!undo.length || !tree) return;
  const prev = sanitize(JSON.parse(undo.pop())); $('undo').disabled = !undo.length; armed = false;
  if (!prev) return;
  /* photos and ownership are not part of undo: keep them as they are now */
  Object.keys(prev.people).forEach(id => { const now = tree.people[id]; if (now) ['photoAt', 'owner', 'selfLock', 'adminLock'].forEach(k => { prev.people[id][k] = now[k]; }); });
  tree = prev;
  if (selected && selected[0] !== '#' && !tree.people[selected]) closePanel(); else fillPanel();
  touch();
};
const midGlide = f => { if (!L || stage.hidden) return; const r = viewport.getBoundingClientRect(); glide(zoom * f, r.left + r.width / 2, r.top + r.height / 2); };
$('zin').onclick = () => innerWidth <= 760 ? midGlide(1.4) : setZoom(1.25); $('zout').onclick = () => innerWidth <= 760 ? midGlide(1 / 1.4) : setZoom(.8); $('zfit').onclick = () => setZoom(0);
/* the mouse wheel zooms the tree in and out around the pointer (a trackpad pinch too);
   Shift + wheel or a sideways swipe still moves the tree, as does dragging it */
let wheelZ = 0, wheelAt = null, wheelRaf = 0, wheelRest = 0;
viewport.addEventListener('wheel', e => {
  if (!L || !tree || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
  e.preventDefault();
  const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
  wheelZ = clamp((wheelZ || zoom) * Math.exp(-clamp(dy, -240, 240) * (e.ctrlKey ? .01 : .0016)), .05, MAXZ);
  wheelAt = { x: e.clientX, y: e.clientY };
  if (!wheelRaf) wheelRaf = requestAnimationFrame(wheelFrame);
}, { passive: false });
/* many wheel turns arrive in one frame: they are added up and shown once, by stretching what is already drawn;
   the tree is laid out and drawn sharp again only when the wheel rests */
function wheelFrame() {
  wheelRaf = 0;
  const z = wheelZ; wheelZ = 0;
  if (!L || !tree || stage.hidden || Math.abs(z - zoom) < 1e-4) return;
  zoomTo(z, wheelAt.x, wheelAt.y, spotAt(wheelAt.x, wheelAt.y));
}
/* the spot of the tree under a point of the screen, and the tree at a new size with a spot held under a point */
const spotAt = (x, y) => { const r = stage.getBoundingClientRect(); return { fx: (x - r.left) / Math.max(1, r.width), fy: (y - r.top) / Math.max(1, r.height) }; };
function zoomTo(z, x, y, spot) {
  zoomMode = 'manual'; zoom = clamp(z, .05, MAXZ);
  stopTiles(); clearTimeout(paintLater); paintLater = 0; clearTimeout(sharpTimer); sharpTimer = 0;
  stage.style.width = Math.round(L.W * zoom) + 'px'; stage.style.height = Math.round(L.H * zoom) + 'px';
  hits.style.transform = 'scale(' + zoom + ')';
  if (sharpBox && !sharp.hidden) { const q = sharpBox; sharp.style.left = q.x * zoom + 'px'; sharp.style.top = q.y * zoom + 'px'; sharp.style.width = q.w * zoom + 'px'; sharp.style.height = q.h * zoom + 'px'; }
  clearTimeout(wheelRest); wheelRest = setTimeout(() => { wheelRest = 0; render(); }, 160);
  const r1 = stage.getBoundingClientRect();
  viewport.scrollLeft += r1.left + spot.fx * r1.width - x; viewport.scrollTop += r1.top + spot.fy * r1.height - y;
}
/* two fingers on a phone: the tree grows and moves with them, while the buttons stay where they are */
(() => {
  let g = null, raf2 = 0, last = null, tapAt = 0, tapX = 0, tapY = 0, one = null;
  const two = e => { const a = e.touches[0], b = e.touches[1]; return { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1, x: (a.clientX + b.clientX) / 2, y: (a.clientY + b.clientY) / 2 }; };
  const least = () => Math.max(.05, Math.min(.3, Math.min(viewport.clientWidth / L.W, viewport.clientHeight / L.H) * .92));
  viewport.addEventListener('touchstart', e => {
    if (!L || !tree || stage.hidden) return;
    if (e.touches.length === 2) { const q = two(e); g = { d: q.d, z: zoom, spot: spotAt(q.x, q.y) }; one = null; if (e.cancelable) e.preventDefault(); return; }
    one = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY, t: Date.now(), who: !!e.target.closest('.hit') } : null;
  }, { passive: false });
  viewport.addEventListener('touchmove', e => {
    if (one && Math.hypot(e.touches[0].clientX - one.x, e.touches[0].clientY - one.y) > 9) one = null;
    if (!g || e.touches.length < 2) return; if (e.cancelable) e.preventDefault(); last = two(e);
    if (!raf2) raf2 = requestAnimationFrame(() => { raf2 = 0; if (g && last) zoomTo(Math.max(least(), g.z * last.d / g.d), last.x, last.y, g.spot); });
  }, { passive: false });
  const done = e => {
    if (g && e.touches.length < 2) { g = null; last = null; return; }
    /* two quick taps on an empty place: closer, or back out when already close */
    if (!one || one.who || e.touches.length || Date.now() - one.t > 260) { one = null; return; }
    const now = Date.now(); if (now - tapAt < 330 && Math.hypot(one.x - tapX, one.y - tapY) < 34) { tapAt = 0; if (e.cancelable) e.preventDefault(); glide(zoom < .95 ? Math.min(1.15, zoom * 1.9) : .5, one.x, one.y); } else { tapAt = now; tapX = one.x; tapY = one.y; }
    one = null;
  };
  viewport.addEventListener('touchend', done, { passive: false }); viewport.addEventListener('touchcancel', () => { g = one = last = null; });
  /* Safari's own pinch would grow the whole page */
  viewport.addEventListener('gesturestart', e => e.preventDefault()); viewport.addEventListener('gesturechange', e => e.preventDefault());
})();
/* the zoom slides to its new size instead of jumping */
let glideRaf = 0;
function glide(z1, x, y) {
  if (!L || !tree || stage.hidden) return; cancelAnimationFrame(glideRaf);
  const z0 = zoom, spot = spotAt(x, y), t0 = performance.now(), ms = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 260; z1 = clamp(z1, .05, MAXZ);
  const step = now => { const t = Math.min(1, (now - t0) / ms), e = 1 - Math.pow(1 - t, 3); zoomTo(z0 * Math.pow(z1 / z0, e), x, y, spot); if (t < 1) glideRaf = requestAnimationFrame(step); };
  glideRaf = requestAnimationFrame(step);
}
$('save').onclick = () => savePicture(false);
$('shot-qr').addEventListener('change', () => { try { localStorage.setItem(QR_KEY, $('shot-qr').checked ? 'on' : 'off'); } catch (e) {} $('shot').close(); savePicture(lastPrint); });
$('bk-save').onclick = makeBackup;
$('bk-file').addEventListener('change', e => {
  const f = e.target.files && e.target.files[0]; e.target.value = ''; if (!f) return;
  const fr = new FileReader();
  fr.onerror = () => status('That file could not be read.', true);
  fr.onload = () => {
    let b = null; try { b = JSON.parse(fr.result); } catch (err) {}
    const t = b && b.kind === 'family-tree-backup' ? sanitize(b.tree) : null;
    if (!t) { status('That is not a family tree backup file.', true); return; }
    pendingBackup = b; $('bk-text').textContent = 'This backup holds ' + Object.keys(t.people).length + ' people' + (b.savedAt ? ', saved ' + String(b.savedAt).slice(0, 10) : '') + '. Replace the tree you see now with it?';
    $('bk-confirm').hidden = false; $('bk-no').focus();
  };
  fr.readAsText(f);
});
$('bk-no').onclick = () => { pendingBackup = null; $('bk-confirm').hidden = true; };
$('bk-yes').onclick = () => { const b = pendingBackup; pendingBackup = null; $('bk-confirm').hidden = true; if (b) restoreBackup(b); };

$('acct').onclick = () => { if (!me || !$('gate').hidden) { wantGate = true; gateError(''); drawGate(); } else openPanel('#acct'); };
$('a-show').onclick = () => { const id = myProfile(); if (id) openPanel(id); };
$('a-admin').onclick = () => openPanel('#admin');
$('a-join').onclick = () => { wantGate = true; closePanel(); gateError(''); drawGate(); };
$('a-out').onclick = () => { closePanel(); be.out(); };
$('a-name').addEventListener('input', () => {
  clearTimeout(nameTimer);
  nameTimer = setTimeout(() => { const name = str($('a-name').value, 50).trim(); if (!name || !isIn() || !myMember) return; be.commit([{ op: 'merge', path: 'members/' + me.uid, data: { name } }]).then(() => status('Name saved'), () => status('Your name did not save. Try again.', true)); }, 700);
});
let codeDraft = false, editing = false;
/* several family trees can share one set of people: each tree is its own meta document with its own links */
const ALL = '*all', TREE_KEY = 'family-tree-current';
let treeId = 'tree', rMetas, metaOne = false;
try { treeId = localStorage.getItem(TREE_KEY) || 'tree'; } catch (e) {}
const viewAll = () => treeId === ALL || isPairId(treeId);
function codeNote(text, bad) { const n = $('ad-code-note'); n.textContent = text; n.classList.toggle('err', !!bad); }
function saveCode() {
  if (!isAdmin()) return;
  const code = str($('ad-code').value, 40).trim().toUpperCase();
  if (secret && code === secret.code) { codeDraft = false; codeNote(''); return; }
  if (code.length < 6) { codeNote('Make the family code at least 6 characters. It was not changed.', true); status('Make the family code at least 6 characters.', true); return; }
  codeNote('Saving…');
  be.commit([{ op: 'set', path: 'config/secret', data: { code } }]).then(() => {
    codeDraft = false; secret = { code }; codeNote('Saved. New relatives use “' + code + '” from now on.'); status('Family code saved');
  }, () => { codeNote('The code did not save. Check your connection and try again.', true); status('The code did not save. Try again.', true); });
}
$('ad-code').addEventListener('input', () => { codeDraft = true; codeNote(''); });
$('ad-code').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); saveCode(); } });
$('ad-code-save').onclick = saveCode;
$('ad-lock').addEventListener('change', () => { if (isAdmin()) change(() => { tree.locked = $('ad-lock').checked; }); });
$('ad-public').addEventListener('change', () => { if (!isAdmin()) return; siteSave({ publicView: $('ad-public').checked }).then(() => status('Saved'), () => status('That did not save. Try again.', true)); });
$('ad-approve').addEventListener('change', () => { if (!isAdmin()) return; siteSave({ approve: $('ad-approve').checked }).then(() => status('Saved'), () => status('That did not save. Try again.', true)); });
Object.keys(PERM).forEach(k => $('pm-' + k).addEventListener('change', () => {
  if (!isAdmin()) return;
  const next = {}; Object.keys(PERM).forEach(j => { next[j] = $('pm-' + j).checked; });
  siteSave({ perms: next }).then(() => status('Saved'), () => status('That did not save. Try again.', true));
  /* the old all-or-nothing tree lock gives way to these switches */
  if (tree && tree.locked) change(() => { tree.locked = false; });
}));
$('g-google').onclick = () => { gateError(''); be.google().catch(e => gateError(authMessage(e))); };
$('g-toggle').onclick = () => { newAccount = !newAccount; gateError(''); drawGate(); };
$('g-form').addEventListener('submit', e => {
  e.preventDefault(); gateError('');
  const email = $('g-email').value.trim(), pass = $('g-pass').value, name = str($('g-name').value, 50).trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) { gateError('Enter a full email address.'); return; }
  if (pass.length < 6) { gateError(newAccount ? 'Choose a password of at least 6 characters.' : 'Type your password.'); return; }
  if (newAccount && !name) { gateError('Type your name.'); return; }
  if (newAccount) $('g-yourname').value = name;
  (newAccount ? be.emailUp(name, email, pass) : be.emailIn(email, pass)).then(() => { $('g-pass').value = ''; }, err => gateError(authMessage(err)));
});
$('g-forgot').onclick = () => {
  const email = $('g-email').value.trim();
  if (!/^\S+@\S+\.\S+$/.test(email)) { gateError('Type your email above first, then tap this again.'); return; }
  be.reset(email).then(() => gateError('A link to reset your password is on its way to ' + email + '.'), err => gateError(authMessage(err)));
};
$('g-join').onclick = join;
$('g-setup').onclick = setup;
$('gate-out').onclick = () => { gateError(''); be.out(); };
$('gate-close').onclick = () => { wantGate = false; drawGate(); };
new ResizeObserver(() => { const b = viewport.offsetWidth + 'x' + viewport.offsetHeight; if (b !== lastBox) { lastBox = b; renderSoon(); if (selected) requestAnimationFrame(updateCrop); } }).observe(viewport);
if (document.fonts && document.fonts.load) Promise.all(['700 30px Cinzel', '600 24px "Cormorant Garamond"', 'italic 500 18px "Cormorant Garamond"', '400 20px Amiri', '700 26px Amiri'].map(f => document.fonts.load(f).catch(() => {}))).then(() => { fontGen++; renderSoon(); });
if (document.fonts && document.fonts.addEventListener) document.fonts.addEventListener('loadingdone', e => { if (!e.fontfaces || e.fontfaces.some(f => /Cinzel|Cormorant|Amiri/.test(f.family))) { fontGen++; renderSoon(); } });

/* ---------- what extras.js builds on ---------- */
window.FT = {
  on(name, fn) { (hooks[name] = hooks[name] || []).push(fn); },
  get tree() { return tree; }, get me() { return me; }, get role() { return role; }, get members() { return members; }, get photos() { return photos; },
  get selected() { return selected; }, get secret() { return secret; }, get site() { return site; }, get layout() { return L; }, get geo() { return geo; },
  get rawPeople() { return rPeople || {}; }, get theme() { return T; }, get canvas() { return cv; }, get be() { return be; },
  refreshUi: () => ui(), get view() { return { cv, sharp, sharpBox, zoom, L, bg: bgCache && bgCache.cv, stage, viewport, painted: !!paintedSig }; }, drawPoster, get bgColor() { return (THEMES[tree && tree.theme] || THEMES.onyx).bg; },
  get layoutPick() { return layoutPick; }, setLayoutPick,
  isAdmin, isIn, canRead, canEdit, canShape, perm, needApproval, myProfile, myName, nameOf, label, isPerson, kindOf, parentOf, primaryOf, coupleKey: id => coupleKey(id),
  get editing() { return editing; }, get metas() { return rMetas || {}; }, photoOk, setMain, canFamily, treeOfAnchor,
  /* someone whose own family tree makes sense: married in, not shown here only as part of another tree's household, and not the main tree's own family */
  canStartTree: id => { const p = tree && tree.people[id]; return !!p && p.isPartner && !p.pet && !viewAll() && !(mirrorOn && mirrored.has(id)) && !(rMetas && rMetas.tree && rMetas.tree.rootId === id) && !treeOfAnchor(id); }, addKinds, addPerson, setQuick, get quick() { return quickMode; }, quickTap: null,
  get treeId() { return treeId; }, ALL, viewAll, treeList, showTree, startTree, dropTree, pairList, renameTree, isPair: () => isPairId(treeId),
  edit(on) { if (!isPerson(selected)) return; editing = on !== false; fillPanel(); panel.scrollTop = 0; requestAnimationFrame(() => { if (editing) updateCrop(); }); },
  status, deny, change, typed, save, saveNow, openPanel, closePanel, fillPanel, renderSoon, canEditHere: () => canShape() || routing(), repaint() { paintedSig = ''; renderSoon(); }, reveal, readPhoto, download, loadGeo, locate, norm,
  paint: { get art() { return ART; }, leaf: c => leaf(c), brush, brushFrame, crack, fleck, mulberry, frame3d, carved, rule3d, pool, ringReady, ringAt, corners: (c, W, H, k) => cornerArt(c, W, H, k) },
  showDate, dp, newId, fileName, albumList: id => be.list(albumPath(id)), okPhoto, MON, FD, FS
};
LNG.onChange(() => { if (!be) return; if (selected) fillPanel(); if (!$('status').classList.contains('err')) status(hint()); drawGate(); renderSoon(); hook('lang'); });

/* ---------- start ---------- */
(function boot() {
  const cfg = (window.FAMILY_TREE_CONFIG || {}).firebase;
  if (cfg && cfg.apiKey) {
    /* a connected site never falls back to the on-device demo: what people add must reach the family */
    try { be = window.firebase ? FirebaseBackend(cfg) : null; } catch (e) { be = null; }
    if (!be) {
      $('gate').hidden = false; $('gate-text').textContent = 'The family tree could not connect. Check your internet connection, then reload this page.';
      ['gate-auth', 'gate-join', 'gate-setup', 'gate-out', 'gate-close'].forEach(k => { $(k).hidden = true; });
      return;
    }
  } else be = LocalBackend();
  be.onUser(u => {
    const changed = (u && u.uid) !== (me && me.uid);
    me = u;
    if (changed) { dropSubs(['self', 'meta', 'people', 'members', 'secret']); myMember = undefined; members = {}; secret = null; codeDraft = false; rMetas = undefined; rMeta = rPeople = undefined; if (!u) wantGate = false; }
    refresh();
  });
  be.watchDoc('config/site', d => { site = d; refresh(); }, () => { site = null; refresh(); });
})();
})();
