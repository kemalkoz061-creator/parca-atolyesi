// solid.js — Kutudan oyularak yapılan basit parçalar. Aynı tanımdan üç görünüş, çizilmiş resim ve 3B ağ çıkar;
// okuma çalışmaları her seferinde yeni bir parçayı bununla üretir. Eksenler: x sağa, y yukarı, z bakana doğru (ön yüz z = derinlik).
import { RAD, n1, P, pa, ci, cast } from './sema.js';

const uniq = a => [...new Set(a.map(v => +v.toFixed(3)))].sort((p, q) => p - q), last = a => a[a.length - 1];
export const POSE = { yaw: -40, pitch: 28 };

/** part: {size: [genişlik, yükseklik, derinlik], cuts: [[x0, x1, y0, y1, z0, z1]…], holes: [{ax, c: [küçük eksen, büyük eksen], r}]} */
export function solid(part) {
  const cuts = part.cuts || [], C = [0, 1, 2].map(i => uniq([0, part.size[i], ...cuts.flatMap(q => [q[2 * i], q[2 * i + 1]])])), n = C.map(a => a.length - 1), o = new Uint8Array(n[0] * n[1] * n[2]).fill(1);
  const id = (i, j, k) => (i * n[1] + j) * n[2] + k, at = (i, j, k) => (i < 0 || j < 0 || k < 0 || i >= n[0] || j >= n[1] || k >= n[2] ? 0 : o[id(i, j, k)]), mid = (a, i) => (C[a][i] + C[a][i + 1]) / 2;
  const each = f => { for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) f(i, j, k); };
  each((i, j, k) => { const c = [mid(0, i), mid(1, j), mid(2, k)]; if (cuts.some(q => c.every((v, a) => v > q[2 * a] && v < q[2 * a + 1]))) o[id(i, j, k)] = 0; });
  const s = { size: part.size, cuts, C, n, at, each, id, o }, cellOf = (a, v) => C[a].findIndex((w, i) => v >= w && v <= C[a][i + 1]);
  s.holes = (part.holes || []).map(h => { // deliğin geçtiği malzemenin iki ucu
    const [a, b] = [0, 1, 2].filter(i => i !== h.ax), p = [0, 0, 0]; p[a] = cellOf(a, h.c[0]); p[b] = cellOf(b, h.c[1]); const on = []; for (let t = 0; t < n[h.ax]; t++) { p[h.ax] = t; if (at(...p)) on.push(t); }
    return { ...h, a, b, lo: C[h.ax][on[0]], hi: C[h.ax][last(on) + 1], whole: on.length > 0 && last(on) - on[0] === on.length - 1 };
  });
  return s;
}
export const volume = s => { let v = 0; s.each((i, j, k) => { if (s.at(i, j, k)) v += [i, j, k].reduce((q, t, a) => q * (s.C[a][t + 1] - s.C[a][t]), 1); }); return v - s.holes.reduce((q, h) => q + Math.PI * h.r * h.r * (h.hi - h.lo), 0); };

/* ---------- yüzler ---------- */
/** Hücre kümesinin sınır çizgileri: dış sınır saat yönünün tersine, iç boşluklar ters yönde */
function loops(cells, U, V) {
  const has = new Set(cells.map(c => c.join())), E = new Map(), put = (a, b) => { const k = a.join(); if (!E.has(k)) E.set(k, []); E.get(k).push({ a, b }); };
  for (const [p, q] of cells) { if (!has.has([p, q - 1].join())) put([p, q], [p + 1, q]); if (!has.has([p + 1, q].join())) put([p + 1, q], [p + 1, q + 1]); if (!has.has([p, q + 1].join())) put([p + 1, q + 1], [p, q + 1]); if (!has.has([p - 1, q].join())) put([p, q + 1], [p, q]); }
  const out = []; for (const list of E.values()) while (list.length) {
    let e = list.pop(); const l = [e.a], end = e.a.join();
    while (e.b.join() !== end) { l.push(e.b); const N = E.get(e.b.join()), d = [e.b[0] - e.a[0], e.b[1] - e.a[1]], left = N.findIndex(q => d[0] * (q.b[1] - q.a[1]) - d[1] * (q.b[0] - q.a[0]) > 0); e = N.splice(left < 0 ? 0 : left, 1)[0]; }
    const m = l.length; out.push(l.filter((p, i) => { const a = l[(i + m - 1) % m], b = l[(i + 1) % m]; return (p[0] - a[0]) * (b[1] - p[1]) !== (p[1] - a[1]) * (b[0] - p[0]); }).map(p => [U[p[0]], V[p[1]]]));
  }
  return out;
}
const area = l => l.reduce((a, p, i) => { const q = l[(i + 1) % l.length]; return a + p[0] * q[1] - p[1] * q[0]; }, 0) / 2;
const groups = (cells, same = () => true) => { const M = new Map(cells.map(c => [c[0] + ',' + c[1], c])), out = []; while (M.size) { const [k0, c0] = M.entries().next().value; M.delete(k0); const g = [c0]; for (let i = 0; i < g.length; i++) for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = `${g[i][0] + x},${g[i][1] + y}`, c = M.get(k); if (c && same(c, g[i])) { M.delete(k); g.push(c); } } out.push(g); } return out; };
/** Parçanın bütün düz yüzleri: {ax, sg, lv, a, b, cells, loops} */
export function faces(s) {
  if (s.F) return s.F; const F = [];
  for (let ax = 0; ax < 3; ax++) {
    const [a, b] = [0, 1, 2].filter(i => i !== ax);
    for (const sg of [1, -1]) for (let i = 0; i <= s.n[ax]; i++) {
      const cells = []; for (let p = 0; p < s.n[a]; p++) for (let q = 0; q < s.n[b]; q++) { const c = [0, 0, 0], d = [0, 0, 0]; c[a] = d[a] = p; c[b] = d[b] = q; c[ax] = sg > 0 ? i - 1 : i; d[ax] = sg > 0 ? i : i - 1; if (s.at(...c) && !s.at(...d)) cells.push([p, q]); }
      for (const g of groups(cells)) F.push({ ax, sg, a, b, i, lv: s.C[ax][i], cells: g, loops: loops(g, s.C[a], s.C[b]) });
    }
  }
  return s.F = F;
}
const p3 = (ax, a, b, t, u, v) => { const p = [0, 0, 0]; p[ax] = t; p[a] = u; p[b] = v; return p; };
const inCells = (f, s, c) => f.cells.some(([p, q]) => c[0] >= s.C[f.a][p] && c[0] <= s.C[f.a][p + 1] && c[1] >= s.C[f.b][q] && c[1] <= s.C[f.b][q + 1]);
const wheel = (h, N = 40) => Array.from({ length: N }, (_, i) => [h.c[0] + h.r * Math.cos(i * 2 * Math.PI / N), h.c[1] + h.r * Math.sin(i * 2 * Math.PI / N)]);

/** Görüntüleyicinin beklediği 3B ağ; tri: çokgeni üçgenlere bölen işlev */
export function mesh(s, tri) {
  const pos = [], nor = [], idx = [], line = [], fs = [], es = [], seen = new Set(), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const put = (v, n, t) => { const k = pos.length / 3, st = idx.length; for (const p of v) pos.push(...p); for (const q of n) nor.push(...q); for (const [i, j, l] of t) { const e = v[j].map((w, m) => w - v[i][m]), f = v[l].map((w, m) => w - v[i][m]), c = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]; idx.push(k + i, ...(dot(c, n[i]) > 0 ? [k + j, k + l] : [k + l, k + j])); } fs.push({ start: st, count: idx.length - st }); };
  const wire = l => { es.push({ start: line.length / 3, count: l.length }); for (const p of l) line.push(...p); };
  for (const f of faces(s)) {
    const n = [0, 0, 0]; n[f.ax] = f.sg; const outer = f.loops.filter(l => area(l) > 0), inner = f.loops.filter(l => area(l) < 0), H = s.holes.filter(h => h.ax === f.ax && (f.lv === h.lo || f.lv === h.hi) && inCells(f, s, h.c)), up = q => p3(f.ax, f.a, f.b, f.lv, q[0], q[1]);
    const all = [outer[0], ...inner, ...H.map(h => wheel(h))], flat = all.flat().map(up); put(flat, flat.map(() => n), tri(all[0], all.slice(1)));
    for (const l of f.loops) l.forEach((p, i) => { const e = [p, l[(i + 1) % l.length]].map(up), k = e.map(q => q.map(v => v.toFixed(2)).join()).sort().join('|'); if (!seen.has(k)) { seen.add(k); wire(e); } });
    for (const h of H) { const w = wheel(h).map(up); wire([...w, w[0]]); }
  }
  for (const h of s.holes) { const w = wheel(h), N = w.length, v = [], n = [], t = []; w.forEach(q => { const d = p3(h.ax, h.a, h.b, 0, (h.c[0] - q[0]) / h.r, (h.c[1] - q[1]) / h.r); v.push(p3(h.ax, h.a, h.b, h.lo, ...q), p3(h.ax, h.a, h.b, h.hi, ...q)); n.push(d, d); }); for (let i = 0; i < N; i++) { const a = 2 * i, b = 2 * ((i + 1) % N); t.push([a, a + 1, b], [a + 1, b + 1, b]); } put(v, n, t); }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx), line: new Float32Array(line), faces: fs, edges: es, box: [[0, 0, 0], [...s.size]] };
}
/** Torna parçası ağı: prof = [[x, yarıçap]…], eksen x */
export function lathe(prof) {
  const N = 48, pos = [], nor = [], idx = [], line = [], faces = [], edges = [], q = [[prof[0][0], 0], ...prof, [last(prof)[0], 0]], cs = i => [Math.cos(2 * Math.PI * i / N), Math.sin(2 * Math.PI * i / N)];
  for (let k = 0; k + 1 < q.length; k++) {
    const [a, b] = [q[k], q[k + 1]], h = Math.hypot(b[0] - a[0], b[1] - a[1]); if (h < 1e-6) continue; const n = [-(b[1] - a[1]) / h, (b[0] - a[0]) / h], v = pos.length / 3, st = idx.length;
    for (let i = 0; i <= N; i++) { const [c, z] = cs(i); for (const p of [a, b]) { pos.push(p[0], p[1] * c, p[1] * z); nor.push(n[0], n[1] * c, n[1] * z); } } for (let i = 0; i < N; i++) { const w = v + 2 * i; idx.push(w, w + 1, w + 2, w + 1, w + 3, w + 2); } faces.push({ start: st, count: idx.length - st });
    if (b[1] > 0 && k + 2 < q.length) { edges.push({ start: line.length / 3, count: N + 1 }); for (let i = 0; i <= N; i++) { const [c, z] = cs(i); line.push(b[0], b[1] * c, b[1] * z); } }
  }
  edges.push({ start: line.length / 3, count: N + 1 }); for (let i = 0; i <= N; i++) { const [c, z] = cs(i); line.push(prof[0][0], prof[0][1] * c, prof[0][1] * z); }
  const R = Math.max(...prof.map(p => p[1])); return { pos: new Float32Array(pos), nor: new Float32Array(nor), idx: new Uint32Array(idx), line: new Float32Array(line), faces, edges, box: [[prof[0][0], -R, -R], [last(prof)[0], R, R]] };
}

/* ---------- görünüşler ---------- */
export const VIEW = { on: ['Ön görünüş', 0, 1, 2, -1], ust: ['Üst görünüş', 0, 2, 1, -1], sol: ['Sol yan görünüş', 2, 1, 0, 1] }; // [ad, sağa giden eksen, aşağı giden eksen, bakış ekseni, bakış yönü]
/** Bir görünüş: sol üst köşesi (0, 0) olan mm ölçüleriyle görünen ve kesik çizgiler, daireler, eksenler, yüz bölgeleri */
export function view(s, name) {
  if (s.V?.[name]) return s.V[name]; const [, a, b, c, dir] = VIEW[name], flip = b === 1, H = last(s.C[b]), U = s.C[a], V = flip ? s.C[b].map(v => H - v).reverse() : s.C[b], nu = s.n[a], nv = s.n[b], nd = s.n[c];
  const col = (p, q) => { if (p < 0 || q < 0 || p >= nu || q >= nv) return ''; let t = ''; for (let d = 0; d < nd; d++) { const w = [0, 0, 0]; w[a] = p; w[b] = flip ? nv - 1 - q : q; w[c] = dir < 0 ? nd - 1 - d : d; t += s.at(...w); } return t.includes('1') ? t : ''; };
  const kind = (A, B) => (A === B ? 0 : A.indexOf('1') !== B.indexOf('1') || !A !== !B ? 1 : 2), vis = [], hid = []; // derinlik farklıysa kenar görünür; yalnızca arkası farklıysa kesik çizgidir
  const run = (N, M, get, seg) => { for (let i = 0; i <= N; i++) for (let j = 0; j < M;) { const k = get(i, j); let e = j + 1; while (e < M && get(i, e) === k) e++; if (k) (k === 1 ? vis : hid).push(seg(i, j, e)); j = e; } };
  run(nu, nv, (i, j) => kind(col(i - 1, j), col(i, j)), (i, j, e) => [U[i], V[j], U[i], V[e]]); run(nv, nu, (j, i) => kind(col(i, j - 1), col(i, j)), (j, i, e) => [U[i], V[j], U[e], V[j]]);
  const cells = []; for (let p = 0; p < nu; p++) for (let q = 0; q < nv; q++) { const t = col(p, q); if (t) cells.push([p, q, t.indexOf('1')]); }
  const regions = groups(cells, (x, y) => x[2] === y[2]).map(g => { const d = g[0][2], i = dir < 0 ? nd - d : d; return { cells: g, lv: s.C[c][i], loops: loops(g, U, V), face: faces(s).findIndex(f => f.ax === c && f.sg === -dir && f.i === i && f.cells.length === g.length && g.every(([p, q]) => f.cells.some(([x, y]) => (f.a === a ? x === p && y === (flip ? nv - 1 - q : q) : y === p && x === (flip ? nv - 1 - q : q))))) }; });
  const circles = [], axes = [], E = 3, edge = hid.length; for (const h of s.holes) {
    const w = [0, 0, 0]; w[h.a] = h.c[0]; w[h.b] = h.c[1]; const u = w[a], v = flip ? H - w[b] : w[b];
    if (h.ax === c) { circles.push([u, v, h.r]); axes.push([u - h.r - E, v, u + h.r + E, v], [u, v - h.r - E, u, v + h.r + E]); } else if (h.ax === a) { hid.push([h.lo, v - h.r, h.hi, v - h.r], [h.lo, v + h.r, h.hi, v + h.r]); axes.push([h.lo - E, v, h.hi + E, v]); } else { const y = flip ? [H - h.hi, H - h.lo] : [h.lo, h.hi]; hid.push([u - h.r, y[0], u - h.r, y[1]], [u + h.r, y[0], u + h.r, y[1]]); axes.push([u, y[0] - E, u, y[1] + E]); }
  }
  return (s.V ||= {})[name] = { name, w: last(U), h: H, edge, vis, hid, circles, axes, regions };
}
/** Görünüşün çizimi; (X, Y) sol üst köşe, k ölçek. thin: küçük resim çizgisi */
export function drawing(v, X, Y, k, thin) {
  const seg = l => l.map(([a, b, c, d]) => P([[X + a * k, Y + b * k], [X + c * k, Y + d * k]])).join(''), cl = thin ? 'm' : 'v';
  return pa(seg(v.vis), cl) + v.circles.map(([a, b, r]) => ci(X + a * k, Y + b * k, r * k, cl)).join('') + (v.hid.length ? pa(seg(v.hid), 'h') : '') + (v.axes.length ? pa(seg(v.axes), 'c') : '');
}
export const outline = (r, X, Y, k) => r.loops.map(l => P(l.map(p => [X + p[0] * k, Y + p[1] * k])) + 'Z').join('');
/** İki parçanın üç görünüşü de aynı mı (çizgi çizgi) */
export const sign = (s, names = ['on', 'ust', 'sol']) => names.map(n => { const v = view(s, n), t = l => l.map(q => q.join(' ')).sort().join(';'); return [t(v.vis), t(v.hid), t(v.circles)].join('/'); }).join('|');

/* ---------- çizilmiş üç boyutlu resim ---------- */
const eye = (o = POSE) => { const a = o.yaw * RAD, b = o.pitch * RAD; return [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)]; };
function clear(s, p, n) { // p noktasından göze giden yol açık mı
  for (let i = 0; i < s.n[0]; i++) for (let j = 0; j < s.n[1]; j++) for (let k = 0; k < s.n[2]; k++) {
    if (!s.at(i, j, k)) continue; let t0 = 0, t1 = 1e9; const c = [i, j, k]; for (let a = 0; a < 3 && t0 < t1; a++) { const x = (s.C[a][c[a]] + 1e-3 - p[a]) / n[a], y = (s.C[a][c[a] + 1] - 1e-3 - p[a]) / n[a]; t0 = Math.max(t0, Math.min(x, y)); t1 = Math.min(t1, Math.max(x, y)); } if (t0 < t1) return false;
  }
  return true;
}
/** Parçanın çaprazdan resmi (varsayılan bakış: soldan, önden, üstten). hi: turuncu gösterilecek yüz */
export function picture(s, o, hi = -1) {
  const w = { ...POSE, t: s.size.map(v => v / 2), ...o }, n = eye(w), F = faces(s), out = [], at = p => { const q = cast(p, w); return `${n1(q[0])} ${n1(q[1])}`; }, poly = (pts, k) => `<path class="${k}" d="M${pts.map(at).join('L')}Z"/>`, hot = hi >= 0 ? new Set(F[hi].cells.map(c => c.join())) : null;
  const see = [[2, 1, 'p1'], [1, 1, 'p2'], [0, -1, 'p3']];
  for (let i = s.n[0] - 1; i >= 0; i--) for (let k = 0; k < s.n[2]; k++) for (let j = 0; j < s.n[1]; j++) if (s.at(i, j, k)) for (const [ax, sg, cl] of see) { // arkadan öne doğru boya
    const c = [i, j, k], d = [...c]; d[ax] += sg; if (s.at(...d)) continue; const [a, b] = [0, 1, 2].filter(q => q !== ax), t = s.C[ax][c[ax] + (sg > 0 ? 1 : 0)], [u0, u1] = [s.C[a][c[a]], s.C[a][c[a] + 1]], [v0, v1] = [s.C[b][c[b]], s.C[b][c[b] + 1]], f = hi >= 0 && F[hi]; out.push(poly([[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(q => p3(ax, a, b, t, ...q)), `pf ${f && f.ax === ax && f.sg === sg && f.lv === t && hot.has([c[a], c[b]].join()) ? 'ph' : cl}`));
  }
  for (const h of s.holes) { const t = h.ax === 0 ? h.lo : h.hi, l = wheel(h, 28).map(q => p3(h.ax, h.a, h.b, t, ...q)); if (l.every(p => clear(s, p.map((v, i) => v + n[i] * 0.02), n))) out.push(poly(l, 'p4')); }
  const seen = new Set(); let d = ''; for (const f of F) for (const l of f.loops) l.forEach((p, i) => {
    const [A, B] = [p, l[(i + 1) % l.length]].map(q => p3(f.ax, f.a, f.b, f.lv, ...q)), key = [A, B].map(q => q.join()).sort().join('|'); if (seen.has(key)) return; seen.add(key);
    const L = Math.hypot(...A.map((v, q) => B[q] - v)), N = Math.max(6, Math.ceil(L)), pt = t => A.map((v, q) => v + (B[q] - v) * t); let from = -1; for (let q = 0; q <= N; q++) { const ok = q < N && clear(s, pt((q + 0.5) / N).map((v, a) => v + n[a] * 0.02), n); if (ok && from < 0) from = q; if (!ok && from >= 0) { d += `M${at(pt(from / N))}L${at(pt(q / N))}`; from = -1; } }
  });
  return out.join('') + pa(d, 'pe');
}
/** Resimden okunabilir mi: göze bakan her yüzün bir kısmı, her deliğin de ağzı görünmeli */
export function legible(s) {
  const n = eye(); for (const f of faces(s)) { if ((f.ax === 0 ? -1 : 1) !== f.sg) continue; let on = 0, all = 0; for (const [p, q] of f.cells) for (const u of [0.15, 0.5, 0.85]) for (const v of [0.15, 0.5, 0.85]) { const w = p3(f.ax, f.a, f.b, f.lv, s.C[f.a][p] + u * (s.C[f.a][p + 1] - s.C[f.a][p]), s.C[f.b][q] + v * (s.C[f.b][q + 1] - s.C[f.b][q])); all++; if (clear(s, w.map((t, i) => t + n[i] * 0.02), n)) on++; } if (on < all * 0.14) return false; f.seen = on / all; }
  return s.holes.every(h => wheel(h, 12).every(q => clear(s, p3(h.ax, h.a, h.b, h.ax === 0 ? h.lo : h.hi, ...q).map((v, i) => v + n[i] * 0.02), n)));
}
/** Tek parça mı, çok ince yeri var mı */
export function sound(s, min = 6) {
  if (s.C.some(a => a.some((v, i) => i && v - a[i - 1] < min))) return false; const left = new Set(); s.each((i, j, k) => { if (s.at(i, j, k)) left.add([i, j, k].join()); }); const all = left.size, q = [[...left][0].split(',').map(Number)]; left.delete(q[0].join());
  while (q.length) { const [i, j, k] = q.pop(); for (const c of [[i + 1, j, k], [i - 1, j, k], [i, j + 1, k], [i, j - 1, k], [i, j, k + 1], [i, j, k - 1]]) if (left.delete(c.join())) q.push(c); } return !left.size && all > 0;
}
