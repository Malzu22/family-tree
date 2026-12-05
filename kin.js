/* How two people in the tree are related, in English and in Arabic.
   The tree only stores who is whose partner, child, brother or sister, and parent above. From that this works out
   father, mother, uncle on the father's side (عمّ) or the mother's side (خال), nephew through a brother or a sister,
   cousins, and relatives by marriage. Whether someone is a man or a woman comes from the profile's own setting,
   or else is read from the relation written on the profile ("Sister", "Nephew"), or from who they are married to. */
(() => {
'use strict';
const MALE = /\b(father|dad|brother|son|uncle|nephew|husband|grandfather|grandpa|grandson|boy)\b|(^|\s)(ال)?(أب|والد|أخ|ابن|عم|عمّ|خال|زوج|جد|جدّ|حفيد)($|\s)/i;
const FEMALE = /\b(mother|mom|mum|sister|daughter|aunt|niece|wife|grandmother|grandma|granddaughter|girl)\b|(^|\s)(ال)?(أم|والدة|أخت|ابنة|بنت|عمة|عمّة|خالة|زوجة|جدة|جدّة|حفيدة)($|\s)/i;

function graph(tree) {
  const P = tree.people, par = {}, sp = {}, sex = {};
  const ids = Object.keys(P).filter(id => !P[id].pet);
  ids.forEach(id => { const q = P[id].partner; if (q && P[q]) { sp[id] = q; sp[q] = id; } });
  /* a second husband or wife is that person's spouse too */
  ids.forEach(id => { const q = P[id].partner2; if (q && P[q] && !P[id].isPartner) sp[q] = id; });
  const pair = id => [id].concat(sp[id] ? [sp[id]] : []);
  /* a child marked "half" belongs to the parent and their second husband or wife */
  const pairOf = (id, k) => P[k] && P[k].half && P[id].partner2 && P[P[id].partner2] ? [id, P[id].partner2] : pair(id);
  ids.forEach(id => (P[id].kids || []).forEach(k => { if (P[k]) par[k] = pairOf(id, k); }));
  ids.forEach(id => { const u = P[id].up; if (u && P[u]) par[id] = pair(u); });
  /* brothers and sisters shown beside someone share that person's parents, named or not; a half one shares only one */
  ids.forEach(id => {
    const s = (P[id].sibs || []).filter(k => P[k]); if (!s.length) return; if (!par[id]) par[id] = ['~' + id];
    const u = P[id].up;
    s.forEach(k => { if (!par[k]) par[k] = P[k].half && u && P[u] ? pairOf(u, k) : par[id]; });
  });
  ids.forEach(id => {
    const p = P[id], r = String(p.role || '').replace(/-/g, ' ');
    sex[id] = p.g === 'm' || p.g === 'f' ? p.g : (MALE.test(r) && !FEMALE.test(r)) ? 'm' : (FEMALE.test(r) && !MALE.test(r)) ? 'f' : '';
  });
  ids.forEach(id => { if (!sex[id] && sp[id] && sex[sp[id]]) sex[id] = sex[sp[id]] === 'm' ? 'f' : 'm'; });
  return { P, par, sp, sex };
}

/* everyone above a person, with how many steps up and the way there */
function above(g, id) {
  const seen = {}; seen[id] = { d: 0, from: null };
  let row = [id];
  while (row.length) {
    const next = [];
    row.forEach(x => (g.par[x] || []).forEach(p => { if (!seen[p]) { seen[p] = { d: seen[x].d + 1, from: x }; next.push(p); } }));
    row = next;
  }
  return seen;
}
const climb = (seen, top) => { const out = []; for (let x = top; x != null; x = seen[x].from) out.unshift(x); return out; };

const pick = (s, m, f, n) => s === 'm' ? m : s === 'f' ? f : n;
const term = (en, label, of, gen) => ({ en, arLabel: label, arOf: of, arGen: gen || of });
const parent = s => pick(s, term('father', 'الأب', 'والد'), term('mother', 'الأم', 'والدة'), term('parent', 'أحد الوالدين', 'أحد والدَي'));
const child = s => pick(s, term('son', 'الابن', 'ابن'), term('daughter', 'الابنة', 'ابنة'), term('child', 'الابن / الابنة', 'ابن أو ابنة'));
const sibling = s => pick(s, term('brother', 'الأخ', 'أخو', 'أخي'), term('sister', 'الأخت', 'أخت'), term('brother or sister', 'الأخ / الأخت', 'أخو أو أخت', 'أخي أو أخت'));
const spouse = s => pick(s, term('husband', 'الزوج', 'زوج'), term('wife', 'الزوجة', 'زوجة'), term('spouse', 'الزوج / الزوجة', 'زوج أو زوجة'));
const elder = (s, side) => {
  const en = pick(s, 'uncle', 'aunt', 'uncle or aunt') + (side === 'm' ? ' (father’s side)' : side === 'f' ? ' (mother’s side)' : '');
  const w = side === 'm' ? pick(s, 'عمّ', 'عمّة', 'عمّ أو عمّة') : side === 'f' ? pick(s, 'خال', 'خالة', 'خال أو خالة') : pick(s, 'عمّ أو خال', 'عمّة أو خالة', 'عمّ أو خال');
  const lab = side === 'm' ? pick(s, 'العمّ', 'العمّة', 'العمّ / العمّة') : side === 'f' ? pick(s, 'الخال', 'الخالة', 'الخال / الخالة') : pick(s, 'العمّ / الخال', 'العمّة / الخالة', 'العمّ / الخال');
  return term(en, lab, w);
};

/* related by birth: steps up from each to the nearest shared parents */
function blood(g, a, b) {
  const A = above(g, a), B = above(g, b);
  let top = null;
  Object.keys(A).forEach(x => { if (B[x] && (top === null || A[x].d + B[x].d < A[top].d + B[top].d)) top = x; });
  if (top === null) return null;
  const da = A[top].d, db = B[top].d, upA = climb(A, top), upB = climb(B, top), s = g.sex[b] || '';
  const path = upA.concat(upB.slice(0, -1).reverse()).filter(x => x[0] !== '~');
  const sideA = da >= 1 ? g.sex[upA[1]] || '' : '', sideB = db >= 1 ? g.sex[upB[1]] || '' : '';
  let t = null;
  if (da === 0 && db === 0) return null;
  if (da === 1 && db === 0) t = parent(s);
  else if (da === 0 && db === 1) t = child(s);
  else if (da === 1 && db === 1) t = sibling(s);
  else if (da === 2 && db === 0) t = pick(s, term('grandfather', 'الجدّ', 'جدّ'), term('grandmother', 'الجدّة', 'جدّة'), term('grandparent', 'الجدّ / الجدّة', 'جدّ أو جدّة'));
  else if (da === 0 && db === 2) t = pick(s, term('grandson', 'الحفيد', 'حفيد'), term('granddaughter', 'الحفيدة', 'حفيدة'), term('grandchild', 'الحفيد / الحفيدة', 'حفيد أو حفيدة'));
  else if (da === 3 && db === 0) t = pick(s, term('great-grandfather', 'الجدّ الأكبر', 'الجدّ الأكبر لـ'), term('great-grandmother', 'الجدّة الكبرى', 'الجدّة الكبرى لـ'), term('great-grandparent', 'الجدّ الأكبر', 'الجدّ الأكبر لـ'));
  else if (da === 0 && db === 3) { const c = child(s); t = term('great-grand' + c.en, c.arOf + ' الحفيد', c.arOf + ' حفيد'); }
  else if (da === 2 && db === 1) t = elder(s, sideA);
  else if (da === 1 && db === 2) {
    const c = child(s), via = sibling(sideB);
    t = term(pick(s, 'nephew', 'niece', 'nephew or niece') + (sideB === 'm' ? ' (brother’s child)' : sideB === 'f' ? ' (sister’s child)' : ''), c.arOf + ' ' + via.arLabel, c.arOf + ' ' + via.arGen);
  }
  else if (da === 1 && db === 3) { const c = pick(s, 'حفيد', 'حفيدة', 'حفيد أو حفيدة'), via = sibling(sideB); t = term(pick(s, 'grandnephew', 'grandniece', 'grandnephew or grandniece'), c + ' ' + via.arLabel, c + ' ' + via.arGen); }
  else if (da === 2 && db === 2) {
    const c = child(s), u = elder(sideB, sideA);
    t = term('cousin' + (sideA === 'm' ? ' (father’s side)' : sideA === 'f' ? ' (mother’s side)' : ''), c.arOf + ' ' + u.arLabel, c.arOf + ' ' + u.arOf);
  }
  else t = term('distant relative', 'قريب بعيد', 'قريب بعيد لـ');
  return Object.assign({ path, sex: s, da, db }, t);
}

/* b seen from a: by birth first, then husband or wife, then through a marriage */
function relate(g, a, b) {
  if (!g.P[a] || !g.P[b] || a === b || g.P[a].pet || g.P[b].pet) return null;
  const s = g.sex[b] || '', sa = g.sp[a], sb = g.sp[b];
  /* a family friend is close like family, but the tree does not make them a relative */
  if (g.P[a].friend || g.P[b].friend) return { path: [a, b], sex: s, en: 'family friend', arLabel: pick(s, 'صديق العائلة', 'صديقة العائلة', 'صديق العائلة'), arOf: pick(s, 'صديق', 'صديقة', 'صديق'), arGen: pick(s, 'صديق', 'صديقة', 'صديق') };
  let r = blood(g, a, b);
  if (r && r.da === 1 && r.db === 1) {
    /* brothers or sisters through only one parent */
    const pa = (g.par[a] || []).filter(x => x[0] !== '~'), pb = (g.par[b] || []).filter(x => x[0] !== '~'), both = pa.filter(x => pb.includes(x));
    if (pa.length === 2 && pb.length === 2 && both.length === 1) {
      const by = g.sex[both[0]] === 'f' ? 'لأم' : 'لأب';
      return Object.assign({}, r, { en: pick(s, 'half-brother', 'half-sister', 'half-brother or half-sister'),
        arLabel: pick(s, 'أخ ' + by, 'أخت ' + by, 'أخ أو أخت ' + by), arOf: pick(s, 'الأخ ' + by + ' لـ', 'الأخت ' + by + ' لـ', 'الأخ أو الأخت ' + by + ' لـ'), arGen: pick(s, 'أخ ' + by, 'أخت ' + by, 'أخ ' + by) });
    }
  }
  if (r) return r;
  if (sa === b || sb === a) return Object.assign({ path: [a, b], sex: s }, spouse(s));
  if (sa && (r = blood(g, sa, b))) {
    const mate = spouse(g.sex[sa] || ''), base = r.en.replace(/ \(.*\)$/, '');
    const en = r.da === 1 && r.db === 0 ? pick(s, 'father-in-law', 'mother-in-law', 'parent-in-law') : r.da === 1 && r.db === 1 ? pick(s, 'brother-in-law', 'sister-in-law', 'brother- or sister-in-law') : mate.en + '’s ' + base;
    return { path: [a].concat(r.path), sex: s, en, arLabel: r.arOf + ' ' + mate.arLabel, arOf: r.arOf + ' ' + mate.arOf, arGen: r.arGen + ' ' + mate.arOf };
  }
  if (sb && (r = blood(g, a, sb))) {
    const me = spouse(s), base = r.en.replace(/ \(.*\)$/, '');
    const en = r.da === 1 && r.db === 1 ? pick(s, 'brother-in-law', 'sister-in-law', 'brother- or sister-in-law') : r.da === 0 && r.db === 1 ? pick(s, 'son-in-law', 'daughter-in-law', 'son- or daughter-in-law')
      : r.da === 2 && r.db === 1 ? pick(s, 'uncle', 'aunt', 'uncle or aunt') + ' by marriage' : base + '’s ' + me.en;
    return { path: r.path.concat([b]), sex: s, en, arLabel: me.arOf + ' ' + r.arLabel, arOf: me.arOf + ' ' + r.arGen, arGen: me.arOf + ' ' + r.arGen };
  }
  if (sa && sb && (r = blood(g, sa, sb))) {
    const mate = spouse(g.sex[sa] || ''), me = spouse(s), base = r.en.replace(/ \(.*\)$/, '');
    return { path: [a].concat(r.path, [b]), sex: s, en: mate.en + '’s ' + base + '’s ' + me.en, arLabel: me.arOf + ' ' + r.arGen + ' ' + mate.arLabel, arOf: me.arOf + ' ' + r.arGen + ' ' + mate.arOf, arGen: me.arOf + ' ' + r.arGen + ' ' + mate.arOf };
  }
  return null;
}

/* a full sentence: "Taha is Mohammed's nephew." / «طه هو ابن أخت محمد.» */
function sentence(r, aName, bName, arabic) {
  if (!arabic) return bName + ' is ' + aName + '’s ' + r.en + '.';
  const of = r.arOf, glue = /لـ$/.test(of) ? '' : ' ';
  return bName + (r.sex === 'm' ? ' هو ' : r.sex === 'f' ? ' هي ' : ': ') + of + glue + aName + '.';
}

window.FTKin = { graph, relate, sentence };
})();
