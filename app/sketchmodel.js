// sketchmodel.js — Çizim verisi: noktalar (p), şekiller (e), ilişki ve ölçüler (k), şekil grupları (g)
import { solve, addsInfo, measure, radius } from './solver.js';

/** Boş çizim: başlangıç noktası ve iki eksen hazır gelir. */
export const blank = () => ({
  n: 1,
  p: { p0: { x: 0, y: 0, f: 1 }, px: { x: 1, y: 0, f: 1 }, py: { x: 0, y: 1, f: 1 } },
  e: { ex: { t: 'l', a: 'p0', b: 'px', c: 1, ax: 1 }, ey: { t: 'l', a: 'p0', b: 'py', c: 1, ax: 1 } },
  k: {}, g: {},
});

export const ptsOf = e => (e.t === 'l' ? [e.a, e.b] : e.t === 'c' ? [e.o] : [e.o, e.a, e.b]);
const refs = c => [c.a, c.b, c.p, c.o, c.e, c.f].filter(Boolean);

export class Pen {
  constructor(sk = blank()) { this.sk = sk; }
  id(c) { return c + this.sk.n++; }
  pt(x, y) { const i = this.id('p'); this.sk.p[i] = { x, y }; return i; }
  ent(o, g) { const i = this.id('e'); this.sk.e[i] = g ? { ...o, g } : o; return i; }
  line(a, b, g, c) { return this.ent({ t: 'l', a, b, ...(c ? { c: 1 } : {}) }, g); }
  circle(o, r, g, c) { return this.ent({ t: 'c', o, r, ...(c ? { c: 1 } : {}) }, g); }
  arc(o, a, b, g) { return this.ent({ t: 'a', o, a, b }, g); }
  rel(c) { const i = this.id('k'); this.sk.k[i] = c; return i; }
  group(o) { const i = this.id('g'); this.sk.g[i] = o; return i; }

  /** Köşeleri a (sol alt) ve c (sağ üst) olan dikdörtgen; a ve c hazır nokta kimliği olabilir. */
  rect(x0, y0, x1, y1, { a, c, center } = {}) {
    a = a || this.pt(x0, y0); const b = this.pt(x1, y0); c = c || this.pt(x1, y1); const d = this.pt(x0, y1);
    const g = this.group({ k: 'rect', a, b, c });
    const l = [this.line(a, b, g), this.line(b, c, g), this.line(c, d, g), this.line(d, a, g)];
    this.rel({ t: 'h', e: l[0] }); this.rel({ t: 'v', e: l[1] }); this.rel({ t: 'h', e: l[2] }); this.rel({ t: 'v', e: l[3] });
    if (center) this.rel({ t: 'mid', p: center, a, b: c });
    return { g, l, a, b, c, d };
  }
  /** İki merkez arasında, w genişliğinde kanal. */
  slot(c1, c2, w) {
    const P = this.sk.p, A = P[c1], B = P[c2], L = Math.hypot(B.x - A.x, B.y - A.y) || 1, nx = -(B.y - A.y) / L * w / 2, ny = (B.x - A.x) / L * w / 2;
    const a = this.pt(A.x + nx, A.y + ny), b = this.pt(B.x + nx, B.y + ny), c = this.pt(B.x - nx, B.y - ny), d = this.pt(A.x - nx, A.y - ny);
    const g = this.group({ k: 'slot', a: c1, b: c2 });
    const a1 = this.arc(c1, a, d, g), a2 = this.arc(c2, c, b, g), l1 = this.line(a, b, g), l2 = this.line(d, c, g);
    this.sk.g[g].e = a1;
    for (const l of [l1, l2]) for (const r of [a1, a2]) this.rel({ t: 'tan', e: l, f: r });
    this.rel({ t: 'eq', e: a1, f: a2 });
    return { g, a1, a2, l1, l2 };
  }
  /** Düzgün çokgen: r iç teğet dairenin yarıçapı (anahtar ağzının yarısı). */
  poly(o, r, n, rot = -Math.PI / 2 - Math.PI / n) {
    const O = this.sk.p[o], R = r / Math.cos(Math.PI / n), v = [];
    for (let i = 0; i < n; i++) v.push(this.pt(O.x + R * Math.cos(rot + i * 2 * Math.PI / n), O.y + R * Math.sin(rot + i * 2 * Math.PI / n)));
    const g = this.group({ k: 'poly', n }), c = this.circle(o, r, g, true); this.sk.g[g].e = c;
    const l = v.map((p, i) => this.line(p, v[(i + 1) % n], g));
    this.rel({ t: 'tan', e: l[0], f: c });
    for (let i = 1; i < n; i++) { this.rel({ t: 'eq', e: l[0], f: l[i] }); this.rel({ t: 'ed', o, a: v[0], b: v[i] }); }
    return { g, l, c };
  }
  dim(c) { return this.rel(c); }
  done() { solve(this.sk); return this.sk; }
}

/** Şekli ve ona bağlı ilişkileri siler; boşta kalan noktaları temizler. */
export function remove(sk, ids) {
  const gone = new Set(ids.filter(i => !(sk.e[i]?.ax) && !['p0', 'px', 'py'].includes(i)));
  for (const i of [...gone]) if (sk.p[i]) for (const e in sk.e) if (ptsOf(sk.e[e]).includes(i) && !sk.e[e].ax) gone.add(e);
  for (const i of gone) { const g = sk.e[i]?.g; delete sk.e[i]; delete sk.k[i]; if (g) { delete sk.g[g]; for (const e in sk.e) if (sk.e[e].g === g) delete sk.e[e].g; } }
  const used = new Set(['p0', 'px', 'py']); for (const e in sk.e) ptsOf(sk.e[e]).forEach(p => used.add(p));
  for (const p in sk.p) if (!used.has(p)) delete sk.p[p];
  for (const k in sk.k) if (refs(sk.k[k]).some(r => !sk.p[r] && !sk.e[r])) delete sk.k[k];
}

/** b noktasını a ile birleştirir. */
export function merge(sk, a, b) {
  if (sk.p[b].f) [a, b] = [b, a];
  for (const e of Object.values(sk.e)) for (const q of ['a', 'b', 'o']) if (e[q] === b) e[q] = a;
  for (const g of Object.values(sk.g)) for (const q of ['a', 'b', 'c']) if (g[q] === b) g[q] = a;
  for (const k in sk.k) { const c = sk.k[k]; for (const q of ['a', 'b', 'p', 'o']) if (c[q] === b) c[q] = a; if (c.a && c.a === c.b) delete sk.k[k]; }
  delete sk.p[b];
}

const same = (x, y) => x.t === y.t && ['e', 'f', 'p', 'o'].every(q => (x[q] || '') === (y[q] || '')) && ((x.a === y.a && x.b === y.b) || (x.a === y.b && x.b === y.a));
export const findRel = (sk, c) => Object.keys(sk.k).find(k => same(sk.k[k], c));

const DIMS = new Set(['d', 'dx', 'dy', 'dl', 'dd', 'r', 'ang', 'ax']);
export const isDim = c => DIMS.has(c.t);

/** Ölçü ver ya da değiştir. Hata olursa çizimi bozmaz, nedenini döndürür. */
export function setDim(sk, spec, v) {
  const lin = !['ang', 'ax'].includes(spec.t);
  if (!Number.isFinite(v)) return 'Geçerli bir sayı yaz.';
  if (lin && v < 0 && ['dx', 'dy', 'dl'].includes(spec.t)) { spec = { ...spec, s: -(spec.s || 1) }; v = -v; }
  if (lin && v <= 0 && !['dx', 'dy', 'dl'].includes(spec.t)) return 'Ölçü sıfırdan büyük olmalı.';
  const bak = JSON.stringify(sk), back = () => { const o = JSON.parse(bak); for (const q of ['p', 'e', 'k', 'g']) sk[q] = o[q]; sk.n = o.n; };
  let k = findRel(sk, spec);
  if (k) sk.k[k] = { ...sk.k[k], ...spec, v };
  else {
    if (!addsInfo(sk, { ...spec, v: measure(sk, spec) })) return Math.abs(measure(sk, spec) - v) < 1e-6 ? null : 'Bu ölçü başka ölçülerden belli oluyor. Onlardan birini değiştir ya da sil.';
    k = 'k' + sk.n++; sk.k[k] = { ...spec, v };
  }
  if (!solve(sk)) { back(); return 'Bu ölçüyle çizim kurulamıyor. Değeri kontrol et.'; }
  return null;
}

/** İlişki ekle. Zaten sağlanıyorsa ya da çelişiyorsa nedenini döndürür. */
export function addRel(sk, c) {
  if (findRel(sk, c)) return 'Bu ilişki zaten var.';
  const bak = JSON.stringify(sk), fresh = addsInfo(sk, c);
  sk.k['k' + sk.n++] = c; const ok = solve(sk); if (ok && fresh) return null;
  const o = JSON.parse(bak); for (const q of ['p', 'e', 'k', 'g', 'n']) sk[q] = o[q];
  return ok ? 'Bu ilişki diğer ilişkilerden belli oluyor.' : 'Bu ilişki diğer ölçü ve ilişkilerle çelişiyor.';
}

/** Yatay/dikey uzaklıkta işaret, noktaların şu anki yönüne göre. */
const signed = (sk, t, a, b) => ({ t, a, b, s: (t === 'dx' ? sk.p[b].x - sk.p[a].x : sk.p[b].y - sk.p[a].y) < 0 ? -1 : 1 });
const toLine = (sk, p, e) => { const c = { t: 'dl', p, e }; return measure(sk, c) < 0 ? { ...c, s: -1 } : c; };

/** Seçime göre gösterilecek ölçü kutuları. */
export function fieldsFor(sk, sel) {
  const E = sel.filter(i => sk.e[i]), P = sel.filter(i => sk.p[i]), K = sel.filter(i => sk.k[i]), out = [];
  const add = (label, spec, unit = 'mm') => { const k = findRel(sk, spec), c = k ? { ...spec, ...sk.k[k] } : spec; out.push({ label, spec: c, k, unit, v: measure(sk, { ...c, v: c.v ?? (spec.t === 'ang' ? angleGuess(sk, spec) : undefined) }) }); };
  if (K.length === 1 && sel.length === 1 && isDim(sk.k[K[0]])) { const c = sk.k[K[0]]; return [{ label: NAMES[c.t], spec: c, k: K[0], unit: ['ang', 'ax'].includes(c.t) ? '°' : 'mm', v: measure(sk, c) }]; }
  if (E.length === 1 && !P.length) {
    const e = sk.e[E[0]], g = sk.g[e.g];
    if (g?.k === 'rect') { add('Genişlik', { t: 'd', a: g.a, b: g.b }); add('Yükseklik', { t: 'd', a: g.b, b: g.c }); }
    else if (g?.k === 'slot') { add('Merkez arası', { t: 'd', a: g.a, b: g.b }); add('Kanal genişliği', { t: 'dd', e: g.e }); }
    else if (g?.k === 'poly') add('Anahtar ağzı', { t: 'dd', e: g.e });
    else if (e.t === 'l' && !e.ax) { add('Uzunluk', { t: 'd', a: e.a, b: e.b }); if (!Object.values(sk.k).some(c => (c.t === 'h' || c.t === 'v') && c.e === E[0])) add('Açı', { t: 'ax', e: E[0] }, '°'); }
    else if (e.t === 'c') { add('Çap', { t: 'dd', e: E[0] }); if (e.o !== 'p0') { add('Merkez X', signed(sk, 'dx', 'p0', e.o)); add('Merkez Y', signed(sk, 'dy', 'p0', e.o)); } }
    else if (e.t === 'a') add('Yarıçap', { t: 'r', e: E[0] });
  } else if (P.length === 1 && !E.length && P[0] !== 'p0') { add('X', signed(sk, 'dx', 'p0', P[0])); add('Y', signed(sk, 'dy', 'p0', P[0])); }
  else if (sel.length === 2) {
    const c = E.filter(i => sk.e[i].t !== 'l').map(i => sk.e[i].o), l = E.filter(i => sk.e[i].t === 'l'), q = [...P, ...c];
    if (q.length === 2 && q[0] !== q[1]) { add(c.length === 2 ? 'Merkez arası' : 'Uzaklık', { t: 'd', a: q[0], b: q[1] }); add('Yatay', signed(sk, 'dx', q[0], q[1])); add('Dikey', signed(sk, 'dy', q[0], q[1])); }
    else if (q.length === 1 && l.length === 1) add('Uzaklık', toLine(sk, q[0], l[0]));
    else if (l.length === 2) {
      const [a, b] = l.map(i => sk.e[i]), D = e => [sk.p[e.b].x - sk.p[e.a].x, sk.p[e.b].y - sk.p[e.a].y], u = D(a), v = D(b);
      const cr = Math.abs(u[0] * v[1] - u[1] * v[0]) / Math.hypot(...u) / Math.hypot(...v);
      if (cr < 1e-6) { const [f, g] = b.ax ? [l[1], a.a] : [l[0], b.a]; add('Aralık', toLine(sk, g, f)); } else add('Açı', { t: 'ang', e: l[0], f: l[1] }, '°');
    }
  }
  return out;
}
function angleGuess(sk, s) { let w = measure(sk, { t: 'ang', e: s.e, f: s.f }); w = ((w % 180) + 180) % 180; return w; }
export const NAMES = { d: 'Uzaklık', dx: 'Yatay', dy: 'Dikey', dl: 'Uzaklık', dd: 'Çap', r: 'Yarıçap', ang: 'Açı', ax: 'Açı' };

/** Seçime uygun ilişki düğmeleri: [ad, ilişki listesi] */
export function relsFor(sk, sel) {
  const E = sel.filter(i => sk.e[i]), P = sel.filter(i => sk.p[i]), L = E.filter(i => sk.e[i].t === 'l'), R = E.filter(i => sk.e[i].t !== 'l'), out = [];
  const free = L.filter(i => !sk.e[i].ax);
  if (L.length === 1 && free.length === 1 && sel.length === 1) out.push(['Yatay', [{ t: 'h', e: L[0] }]], ['Dikey', [{ t: 'v', e: L[0] }]]);
  if (L.length === 2 && sel.length === 2) out.push(['Paralel', [{ t: 'par', e: L[0], f: L[1] }]], ['Dik', [{ t: 'per', e: L[0], f: L[1] }]]);
  if (free.length >= 2 && free.length === sel.length) out.push(['Eşit', free.slice(1).map(f => ({ t: 'eq', e: free[0], f }))]);
  if (L.length === 1 && R.length === 1 && sel.length === 2) out.push(['Teğet', [{ t: 'tan', e: L[0], f: R[0] }]], ['Merkez çizgide', [{ t: 'pl', p: sk.e[R[0]].o, e: L[0] }]]);
  if (R.length >= 2 && R.length === sel.length) {
    out.push(['Eşit', R.slice(1).map(f => ({ t: 'eq', e: R[0], f }))]);
    if (R.length === 2) out.push(['Eş merkezli', [{ t: 'con', e: R[0], f: R[1] }]], ['Teğet', [{ t: 'tan', e: R[0], f: R[1] }]]);
  }
  if (P.length === 1 && L.length === 1 && sel.length === 2) out.push(['Çizgi üzerinde', [{ t: 'pl', p: P[0], e: L[0] }]], ...(free.length ? [['Orta nokta', [{ t: 'mid', p: P[0], e: L[0] }]]] : []));
  if (P.length === 1 && R.length === 1 && sel.length === 2) out.push(['Çember üzerinde', [{ t: 'pc', p: P[0], e: R[0] }]], ['Merkeze', [{ t: 'cc', a: P[0], b: sk.e[R[0]].o }]]);
  if (P.length === 2 && sel.length === 2) out.push(['Birleştir', 'merge'], ['Yatay hizala', [{ t: 'h', a: P[0], b: P[1] }]], ['Dikey hizala', [{ t: 'v', a: P[0], b: P[1] }]]);
  if (P.length === 2 && L.length === 1 && sel.length === 3) out.push(['Simetrik', [{ t: 'sym', a: P[0], b: P[1], e: L[0] }]]);
  if (R.length === 2 && L.length === 1 && sel.length === 3) out.push(['Simetrik', [{ t: 'sym', a: sk.e[R[0]].o, b: sk.e[R[1]].o, e: L[0] }, { t: 'eq', e: R[0], f: R[1] }]]);
  return out;
}

const REL = { h: 'Yatay', v: 'Dikey', par: 'Paralel', per: 'Dik', eq: 'Eşit', tan: 'Teğet', con: 'Eş merkezli', pl: 'Çizgi üzerinde', pc: 'Çember üzerinde', mid: 'Orta nokta', sym: 'Simetrik', cc: 'Birleşik', fx: 'Sabit' };
/** Seçili tek şeklin üzerindeki, silinebilen ilişkiler. */
export function relsOn(sk, sel) {
  if (sel.length !== 1) return [];
  const i = sel[0], pts = sk.e[i] ? ptsOf(sk.e[i]) : [i];
  return Object.entries(sk.k).filter(([, c]) => REL[c.t] && !(sk.e[i]?.g && c.t !== 'mid') && (c.e === i || c.f === i || (sk.p[i] && refs(c).includes(i)) || (c.t === 'mid' && pts.includes(c.a)) || (c.t === 'fx' && pts.includes(c.p)))).map(([k, c]) => [k, REL[c.t]]);
}
export { measure, radius };
