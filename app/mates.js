// mates.js — Montaj çözücüsü: parçaları birbirine oturtan birleştirmeleri (yüz yüze, eş eksenli, uzaklık…) aynı anda sağlar.
// Duruş {q:[x,y,z,w], t:[x,y,z]}. Başvuru geometrisi parçanın kendi eksenlerinde: {k:'plane',p,n} | {k:'axis',p,d,r} | {k:'rim',p,d,r} | {k:'point',p}
import { add, sub, mul, dot, cross, len, unit } from './geom.js';

/* ---------- dönme ---------- */
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qnorm = q => { const l = Math.hypot(...q) || 1; return q.map(v => v / l); };
export const qaxis = (d, a) => { const s = Math.sin(a / 2), u = unit(d); return [u[0] * s, u[1] * s, u[2] * s, Math.cos(a / 2)]; };
export const rot = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
const inv = q => [-q[0], -q[1], -q[2], q[3]];
export const at = (P, v) => add(rot(P.q, v), P.t), unat = (P, v) => rot(inv(P.q), sub(v, P.t));
/** 3×4 matris (satır satır): çekirdek ve görüntü için */
export const matrix = P => { const x = rot(P.q, [1, 0, 0]), y = rot(P.q, [0, 1, 0]), z = rot(P.q, [0, 0, 1]); return [x[0], y[0], z[0], P.t[0], x[1], y[1], z[1], P.t[1], x[2], y[2], z[2], P.t[2]]; };
export const slerp = (a, b, k) => { let c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; if (c < 0) { b = b.map(v => -v); c = -c; } if (c > 0.9995) return qnorm(a.map((v, i) => v + (b[i] - v) * k)); const t = Math.acos(c), s = Math.sin(t); return a.map((v, i) => (v * Math.sin((1 - k) * t) + b[i] * Math.sin(k * t)) / s); };
export const mix = (A, B, k) => ({ q: slerp(A.q, B.q, k), t: add(A.t, mul(sub(B.t, A.t), k)) });
/** a yönünü b yönüne çeviren en küçük dönme */
export function align(a, b) { const c = dot(a, b); if (c < -0.999999) { const u = Math.abs(a[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0]; return qaxis(cross(a, u), Math.PI); } const v = cross(a, b); return qnorm([...v, 1 + c]); }

/* ---------- birleştirme denklemleri ---------- */
const world = (P, g) => ({ ...g, p: at(P, g.p), ...(g.n ? { n: rot(P.q, g.n) } : {}), ...(g.d ? { d: rot(P.q, g.d) } : {}) });
const dir = g => g.n || g.d;
/** Birleştirmenin sağlanma hatası: uzunluklar mm, yönler L ile mm'ye çevrilmiş. a ve b dünya eksenlerinde. */
function residual(m, a, b, L) {
  const s = m.flip ? 1 : -1, v = m.v || 0, D = dir(a), E = dir(b), w = sub(b.p, a.p);
  const same = k => { const q = sub(D, mul(E, k)); return [q[0] * L, q[1] * L, q[2] * L]; }, off = d => { const q = sub(w, mul(d, dot(w, d))); return q; };
  switch (m.t) {
    case 'coin':
      if (a.k === 'plane' && b.k === 'plane') return [...same(s), dot(w, a.n) - v];
      if (a.k === 'plane') return b.k === 'axis' ? [dot(a.n, b.d) * L, dot(w, a.n) - v] : [dot(w, a.n) - v];
      if (b.k === 'plane') return a.k === 'axis' ? [dot(b.n, a.d) * L, -dot(w, b.n) - v] : [-dot(w, b.n) - v];
      if (a.k === 'point' && b.k === 'axis') return off(b.d); if (b.k === 'point' && a.k === 'axis') return off(a.d);
      return w;
    case 'conc': { const r = [...same(m.s || (dot(D, E) < 0 ? -1 : 1)), ...off(D)]; // yönü fark etmez: başta hangisine yakınsa (sides)
      if (m.lock) { const u = rot(a.P.q, m.lock[0]), z = rot(b.P.q, m.lock[1]); r.push(...mul(sub(u, z), L)); } return r; }
    case 'rim': return [...same(s), ...(v ? sub(w, mul(D, v)) : w)];
    case 'par': return same(s);
    case 'perp': return [dot(D, E) * L];
    case 'ang': return [(dot(D, E) - Math.cos(v * Math.PI / 180)) * L];
    case 'tan': { const [pl, cy, W] = a.k === 'plane' ? [a, b, w] : b.k === 'plane' ? [b, a, mul(w, -1)] : [null]; if (pl) return [dot(pl.n, cy.d) * L, dot(W, pl.n) - (m.flip ? -1 : 1) * cy.r]; const o = off(D); return [...cross(D, E).map(q => q * L), len(o) - (m.flip ? Math.abs(a.r - b.r) : a.r + b.r)]; }
    case 'lock': { const Q = { q: qmul(a.P.q, m.q), t: at(a.P, m.p) }, d = qmul(b.P.q, inv(Q.q)), k = d[3] < 0 ? -2 : 2; return [d[0] * k * L, d[1] * k * L, d[2] * k * L, ...sub(b.P.t, Q.t)]; }
  }
  return [];
}

/** comps: [{id, q, t, fix, c (kendi merkezi), R (yarıçapı)}], mates: [{t, a:{c, g}, b:{c, g}, v, flip}] */
export class Solver {
  constructor(comps, mates) {
    this.C = comps.map(c => ({ ...c, c: c.c || [0, 0, 0], R: Math.max(1, c.R || 10) })); this.ix = new Map(this.C.map((c, i) => [c.id, i]));
    this.M = mates.filter(m => this.ix.has(m.a.c) && this.ix.has(m.b.c)); let n = 0; for (const c of this.C) c.at = c.fix ? -1 : (n += 6) - 6; this.n = n; this.L = Math.max(10, Math.min(200, Math.max(...this.C.map(c => c.R), 10))); this.sides();
  }
  err(m, A, B) { const a = world(A, m.a.g || { p: [0, 0, 0] }), b = world(B, m.b.g || { p: [0, 0, 0] }); a.P = A; b.P = B; return residual(m, a, b, this.L); }
  /** x artışını uygula: dönme parçanın kendi merkezi çevresinde, birimi mm (yarıçapla ölçekli) */
  nudge(c, x, o) { const w = [x[o + 3] / c.R, x[o + 4] / c.R, x[o + 5] / c.R], a = len(w), C = at(c, c.c), q = a > 1e-14 ? qaxis(w, a) : [0, 0, 0, 1]; return { q: qnorm(qmul(q, c.q)), t: add(add(C, rot(q, sub(c.t, C))), [x[o], x[o + 1], x[o + 2]]) }; }
  rows() {
    const out = [], h = 1e-6, x = new Float64Array(6);
    for (const m of this.M) {
      const A = this.C[this.ix.get(m.a.c)], B = this.C[this.ix.get(m.b.c)], r = this.err(m, A, B), J = r.map(() => []);
      for (const [c, first] of [[A, true], [B, false]]) { if (c.at < 0) continue; for (let i = 0; i < 6; i++) { x[i] = h; const P = this.nudge(c, x, 0), q = first ? this.err(m, P, B) : this.err(m, A, P); x[i] = 0; for (let k = 0; k < r.length; k++) { const d = (q[k] - r[k]) / h; if (Math.abs(d) > 1e-9) J[k].push([c.at + i, d]); } } }
      r.forEach((f, k) => out.push({ f, g: J[k], m }));
    }
    return out;
  }
  worst(rows = null) { let w = 0; for (const m of this.M) for (const v of this.err(m, this.C[this.ix.get(m.a.c)], this.C[this.ix.get(m.b.c)])) w = Math.max(w, Math.abs(v)); return w; }
  move(x, k = 1) { for (const c of this.C) if (c.at >= 0) { const y = k === 1 ? x : x.map(v => v * k), P = this.nudge(c, y, c.at); c.q = P.q; c.t = P.t; } }
  save() { return this.C.map(c => [c.q, c.t]); } load(s) { s.forEach(([q, t], i) => { this.C[i].q = q; this.C[i].t = t; }); }
  /** Tam ters bakan yüzler: çözücü 180 derecelik dönüşü kendisi bulamaz, parçayı önce elle çevir */
  turnBack() {
    for (const m of this.M) {
      if (!['coin', 'rim', 'par'].includes(m.t)) continue; const A = this.C[this.ix.get(m.a.c)], B = this.C[this.ix.get(m.b.c)], a = world(A, m.a.g), b = world(B, m.b.g), D = dir(a), E = dir(b); if (!D || !E || (m.t === 'coin' && !(a.k === 'plane' && b.k === 'plane')) || dot(D, E) * (m.flip ? 1 : -1) > -0.98) continue;
      const n = c => this.M.filter(q => q.a.c === c.id || q.b.c === c.id).length, c = A.at < 0 ? B : B.at < 0 ? A : n(A) < n(B) ? A : B; if (c.at < 0) continue; const p = c === A ? a.p : b.p, u = unit(cross(D, Math.abs(D[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0])), q = qaxis(u, Math.PI); c.q = qnorm(qmul(q, c.q)); c.t = add(p, rot(q, sub(c.t, p)));
    }
  }
  /** En az hareketle bütün birleştirmeleri sağla; takılırsa parçaları biraz oynatıp yeniden dene */
  solve(max = 60) {
    const G = this.groups(); if (G.length > 1) { let w = this.still(); for (const g of G) { const S = this.only(g); w = Math.max(w, S.solve(max)); this.copy(S, g); } return w; } const from = this.save(); let w = Infinity, best = null, seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5;
    this.sides();
    for (let go = 0; go < 9; go++) {
      if (go && go < 3) this.otherSide(); if (go > 2) { this.load(from); const x = new Float64Array(this.n); for (const c of this.C) if (c.at >= 0) for (let i = 3; i < 6; i++) x[c.at + i] = rnd() * c.R * (go > 5 ? 5 : 1.2); this.move(x); this.sides(); }
      this.turnBack(); const q = this.iterate(max); if (q < w) { w = q; best = this.save(); } if (w < 1e-6 || !this.n) break;
    }
    this.load(best); return w;
  }
  /** Eş eksenli parçaların hangi yöne baktığı: çözüm başlarken en yakın yön seçilir */
  sides() { for (const m of this.M) if (m.t === 'conc') { const a = world(this.C[this.ix.get(m.a.c)], m.a.g), b = world(this.C[this.ix.get(m.b.c)], m.b.g); m.s = dot(dir(a), dir(b)) < 0 ? -1 : 1; } }
  /** Oturmayan parçaların eksenini öbür yöne çevirmeyi dene */
  otherSide() { const bad = new Set(); for (const m of this.M) if (Math.max(...this.err(m, this.C[this.ix.get(m.a.c)], this.C[this.ix.get(m.b.c)]).map(Math.abs)) > 1e-3) for (const r of [m.a, m.b]) if (this.C[this.ix.get(r.c)].at >= 0) bad.add(r.c); for (const m of this.M) if (m.t === 'conc' && (bad.has(m.a.c) || bad.has(m.b.c))) m.s = -m.s; }
  /** Birbirinden bağımsız oynayan parça kümeleri (sabit parçalar küme bağlamaz) */
  groups() {
    const up = new Map(), root = i => { while (up.get(i) !== i) i = up.get(i); return i; }, free = id => this.C[this.ix.get(id)].at >= 0; for (const m of this.M) { const L = [m.a.c, m.b.c].filter(free); for (const i of L) if (!up.has(i)) up.set(i, i); if (L.length > 1) up.set(root(L[0]), root(L[1])); }
    const out = new Map(); for (const i of up.keys()) { const r = root(i); if (!out.has(r)) out.set(r, new Set()); out.get(r).add(i); } return [...out.values()];
  }
  /** Yalnızca bu parçaların oynadığı küçük çözücü */
  only(g) { const M = this.M.filter(m => g.has(m.a.c) || g.has(m.b.c)), used = new Set([...g, ...M.flatMap(m => [m.a.c, m.b.c])]); return new Solver(this.C.filter(c => used.has(c.id)).map(({ at, ...c }) => ({ ...c, fix: !g.has(c.id) })), M); }
  around(id) { return this.only(this.groups().find(g => g.has(id)) || new Set([id])); }
  copy(S, g) { for (const c of S.C) if (g.has(c.id)) { const d = this.C[this.ix.get(c.id)]; d.q = c.q; d.t = c.t; } }
  /** İki ucu da sabit birleştirmelerin hatası */
  still() { let w = 0; for (const m of this.M) { const A = this.C[this.ix.get(m.a.c)], B = this.C[this.ix.get(m.b.c)]; if (A.at < 0 && B.at < 0) for (const v of this.err(m, A, B)) w = Math.max(w, Math.abs(v)); } return w; }
  iterate(max) {
    for (let it = 0; it < max; it++) {
      const rows = this.rows(), e = rows.reduce((s, r) => s + r.f * r.f, 0); if (!rows.length || Math.sqrt(e) < 1e-9) break; if (!this.n) break;
      const x = this.least(rows), big = Math.max(...this.C.filter(c => c.at >= 0).map(c => Math.hypot(x[c.at + 3], x[c.at + 4], x[c.at + 5]) / c.R), 0), s = this.save(); let k = big > 0.9 ? 0.9 / big : 1, ok = false;
      for (let t = 0; t < 10; t++, k /= 2) { this.move(x, k); const e2 = this.rows0(); if (e2 < e * (1 - 1e-9) || e2 < 1e-18) { ok = e - e2 > e * 1e-10; break; } this.load(s); }
      if (!ok) break;
    }
    return this.worst();
  }
  rows0() { let s = 0; for (const m of this.M) for (const v of this.err(m, this.C[this.ix.get(m.a.c)], this.C[this.ix.get(m.b.c)])) s += v * v; return s; }
  /** (J Jᵀ + λI) y = -f, x = Jᵀ y: en küçük adım */
  least(rows) {
    const m = rows.length, n = this.n, D = rows.map(r => { const v = new Float64Array(n); for (const [i, d] of r.g) v[i] = d; return v; }), A = []; let tr = 1e-12;
    for (let i = 0; i < m; i++) { A.push(new Float64Array(m + 1)); A[i][m] = -rows[i].f; for (let j = 0; j <= i; j++) { let s = 0; for (const [q, d] of rows[i].g) s += d * D[j][q]; A[i][j] = s; A[j][i] = s; } tr = Math.max(tr, A[i][i]); }
    for (let i = 0; i < m; i++) A[i][i] += tr * 1e-9;
    const y = gauss(A, m), x = new Float64Array(n); for (let i = 0; i < m; i++) for (const [q, d] of rows[i].g) x[q] += d * y[i]; return x;
  }
  /** Tutulan noktayı hedefe çek; birleştirmeler bozulmaz. grab: {c, p (parçadaki yer), to (dünya)} */
  drag(grab, max = 12) {
    const c = this.C[this.ix.get(grab.c)]; if (!c || c.at < 0) return this.worst(); const W = 1e3;
    for (let it = 0; it < max; it++) {
      const rows = this.rows(), n = this.n, N = Array.from({ length: n }, () => new Float64Array(n + 1)), put = (g, f, w) => { for (const [i, d] of g) { N[i][n] -= w * d * f; for (const [j, e] of g) N[i][j] += w * d * e; } };
      for (const r of rows) put(r.g, r.f, W); const P = at(c, grab.p), h = 1e-6, x = new Float64Array(6), G = [[], [], []]; for (let i = 0; i < 6; i++) { x[i] = h; const q = at(this.nudge(c, x, 0), grab.p); x[i] = 0; for (let k = 0; k < 3; k++) G[k].push([c.at + i, (q[k] - P[k]) / h]); }
      const e = sub(P, grab.to); for (let k = 0; k < 3; k++) put(G[k], e[k], 1); for (let i = 0; i < n; i++) N[i][i] += 1e-3 + N[i][i] * 1e-10;
      const y = gauss(N, n), big = Math.max(...this.C.filter(q => q.at >= 0).map(q => Math.hypot(y[q.at + 3], y[q.at + 4], y[q.at + 5]) / q.R), 0); this.move(y, big > 0.6 ? 0.6 / big : 1); if (Math.hypot(...y) < 1e-4) break;
    }
    return this.iterate(20);
  }
  /** Kalan serbestlik: toplam ve tam oturmuş parçalar */
  freedom() {
    const rows = this.rows(), n = this.n, M = rows.map(r => { const v = new Float64Array(n); let s = 0; for (const [i, d] of r.g) { v[i] = d; s = Math.max(s, Math.abs(d)); } if (s) for (let i = 0; i < n; i++) v[i] /= s; return v; }), piv = []; let r = 0;
    for (let c = 0; c < n && r < M.length; c++) { let p = r; for (let i = r + 1; i < M.length; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i; if (Math.abs(M[p][c]) < 1e-5) continue; [M[r], M[p]] = [M[p], M[r]]; const d = M[r][c]; for (let k = c; k < n; k++) M[r][k] /= d; for (let i = 0; i < M.length; i++) if (i !== r) { const f = M[i][c]; if (f) for (let k = c; k < n; k++) M[i][k] -= f * M[r][k]; } piv.push(c); r++; }
    const P = new Set(piv), locked = new Uint8Array(n); piv.forEach((c, i) => { let free = false; for (let k = 0; k < n; k++) if (!P.has(k) && Math.abs(M[i][k]) > 1e-4) { free = true; break; } locked[c] = free ? 0 : 1; });
    return { dof: n - r, done: new Set(this.C.filter(c => c.at < 0 || [0, 1, 2, 3, 4, 5].every(i => locked[c.at + i])).map(c => c.id)) };
  }
}
function gauss(A, m) {
  for (let c = 0; c < m; c++) { let p = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; if (Math.abs(A[c][c]) < 1e-300) continue; for (let r = c + 1; r < m; r++) { const f = A[r][c] / A[c][c]; if (f) for (let k = c; k <= m; k++) A[r][k] -= f * A[c][k]; } }
  const y = new Float64Array(m); for (let i = m - 1; i >= 0; i--) { let s = A[i][m]; for (let k = i + 1; k < m; k++) s -= A[i][k] * y[k]; y[i] = Math.abs(A[i][i]) < 1e-300 ? 0 : s / A[i][i]; } return y;
}

/* ---------- seçilen iki yere uygun birleştirmeler ---------- */
export const MATES = { coin: 'Yüz yüze', dist: 'Uzaklık', conc: 'Eş eksenli', rim: 'Deliğe oturt', par: 'Paralel', perp: 'Dik', ang: 'Açı', tan: 'Teğet', lock: 'Birlikte kilitle' };
/** İlk seçenek varsayılandır */
export function options(a, b) {
  const K = [a.k, b.k], has = k => K.includes(k), both = k => K[0] === k && K[1] === k;
  if (both('plane')) return ['coin', 'dist', 'par', 'perp', 'ang']; if (both('rim')) return ['rim', 'conc']; if (both('point')) return ['coin'];
  if (has('plane') && has('rim')) return ['coin', 'par', 'perp']; if (has('plane') && has('axis')) return [K.some((k, i) => k === 'axis' && [a, b][i].r) ? 'tan' : 'coin', 'coin', 'dist', 'perp', 'par'].filter((v, i, l) => l.indexOf(v) === i);
  if (has('plane')) return ['coin', 'dist']; if (has('point')) return ['coin']; return ['conc', 'par', 'perp', 'ang', ...(a.r && b.r ? ['tan'] : [])];
}
/** Seçimden birleştirme kaydı üretir. Yön, parçaların şu anki duruşuna en yakın olandır. */
export function mate(t, a, b, A, B, v = 0) {
  const ga = world(A, a), gb = world(B, b), D = dir(ga), E = dir(gb), s = D && E ? dot(D, E) : 0; let m = { t: t === 'dist' ? 'coin' : t };
  const par = (a.k === 'plane') !== (b.k === 'plane'); // düzlem ile eksen: "dik" aslında eksenin yüzeye dik durmasıdır
  if (t === 'par' && par) m = { t: 'perp' }; else if (t === 'perp' && par) m = { t: 'par', flip: s > 0 };
  else if (t === 'conc') m.flip = s < -1e-9; else if (['coin', 'dist', 'rim', 'par'].includes(t)) m.flip = s > 0.05; else if (t === 'tan') m.flip = par ? dot(sub(...(a.k === 'plane' ? [gb.p, ga.p] : [ga.p, gb.p])), a.k === 'plane' ? ga.n : gb.n) < 0 : false;
  if (t === 'lock') { const q = qmul(inv(A.q), B.q); m = { t, q, p: unat(A, B.t) }; } if (t === 'dist' || t === 'ang') m.v = v; if (!m.flip) delete m.flip; return m;
}
