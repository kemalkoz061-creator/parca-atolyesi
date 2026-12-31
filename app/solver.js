// solver.js — Çizim çözücüsü: ölçü ve ilişkileri (yatay, dik, teğet…) aynı anda sağlar.
// En küçük hareketli Newton adımıyla çalışır; serbest kalan yönleri de sayar.

const RAD = Math.PI / 180;

function indexVars(sk) {
  const ix = new Map(), x = [];
  for (const id in sk.p) if (!sk.p[id].f) { ix.set(id, x.length); x.push(sk.p[id].x, sk.p[id].y); }
  for (const id in sk.e) if (sk.e[id].t === 'c') { ix.set(id, x.length); x.push(sk.e[id].r); }
  return { ix, x: Float64Array.from(x) };
}

function writeBack(sk, V) {
  for (const [id, i] of V.ix) {
    if (sk.p[id]) { sk.p[id].x = V.x[i]; sk.p[id].y = V.x[i + 1]; } else sk.e[id].r = V.x[i];
  }
}

/** Bütün denklemler: her satır {f: hata, g: [[değişken, türev], …], k: ilişki kimliği} */
function equations(sk, V, only) {
  const { ix, x } = V, rows = [];
  const pt = id => { const i = ix.get(id); return i === undefined ? { x: sk.p[id].x, y: sk.p[id].y, i: -1 } : { x: x[i], y: x[i + 1], i }; };
  const row = (f, g, k) => {
    const m = new Map();
    for (const [i, d] of g) if (i >= 0 && d) m.set(i, (m.get(i) || 0) + d);
    rows.push({ f, g: [...m], k });
  };
  const P = (p, dx, dy) => (p.i < 0 ? [] : [[p.i, dx], [p.i + 1, dy]]);
  const line = id => { const e = sk.e[id], a = pt(e.a), b = pt(e.b), dx = b.x - a.x, dy = b.y - a.y; return { a, b, dx, dy, L: Math.hypot(dx, dy) || 1e-9 }; };
  // Daire ya da yayın yarıçapı ve türevi
  const rad = id => {
    const e = sk.e[id];
    if (e.t === 'c') { const i = ix.get(id); return { r: x[i], g: s => [[i, s]], o: pt(e.o) }; }
    const o = pt(e.o), a = pt(e.a), dx = a.x - o.x, dy = a.y - o.y, r = Math.hypot(dx, dy) || 1e-9;
    return { r, o, g: s => [...P(a, s * dx / r, s * dy / r), ...P(o, -s * dx / r, -s * dy / r)] };
  };
  const eqPts = (a, b, k) => { row(a.x - b.x, [...P(a, 1, 0), ...P(b, -1, 0)], k); row(a.y - b.y, [...P(a, 0, 1), ...P(b, 0, -1)], k); };
  // p noktasının l doğrusuna işaretli uzaklığı
  const signed = (p, l) => {
    const nx = -l.dy / l.L, ny = l.dx / l.L, wx = p.x - l.a.x, wy = p.y - l.a.y, d = wx * nx + wy * ny;
    const t = (wx * l.dx + wy * l.dy) / (l.L * l.L);
    return { d, g: s => [...P(p, s * nx, s * ny), ...P(l.a, -s * nx * (1 - t), -s * ny * (1 - t)), ...P(l.b, -s * nx * t, -s * ny * t)] };
  };
  const turn = (e, f, c0, s0, k) => {
    // e'den f'ye açı: sin(açı - hedef) = 0, uzunlukla ölçeklenmiş
    const a = line(e), b = line(f), S = (a.L + b.L) / 2, u = [a.dx / a.L, a.dy / a.L], v = [b.dx / b.L, b.dy / b.L];
    const cr = u[0] * v[1] - u[1] * v[0], dt = u[0] * v[0] + u[1] * v[1], F = cr * c0 - dt * s0, d = dt * c0 + cr * s0;
    const ga = S * -d / a.L, gb = S * d / b.L;
    row(S * F, [...P(a.b, -u[1] * ga, u[0] * ga), ...P(a.a, u[1] * ga, -u[0] * ga), ...P(b.b, -v[1] * gb, v[0] * gb), ...P(b.a, v[1] * gb, -v[0] * gb)], k);
  };

  if (!only) for (const id in sk.e) if (sk.e[id].t === 'a') {
    const e = sk.e[id], o = pt(e.o), b = pt(e.b), R = rad(id), dx = b.x - o.x, dy = b.y - o.y, r = Math.hypot(dx, dy) || 1e-9;
    row(R.r - r, [...R.g(1), ...P(b, -dx / r, -dy / r), ...P(o, dx / r, dy / r)], '_' + id);
  }
  for (const k in only || sk.k) {
    const c = (only || sk.k)[k];
    if (c.ref) continue;
    switch (c.t) {
      case 'h': case 'v': {
        const a = pt(c.e ? sk.e[c.e].a : c.a), b = pt(c.e ? sk.e[c.e].b : c.b);
        if (c.t === 'h') row(a.y - b.y, [...P(a, 0, 1), ...P(b, 0, -1)], k); else row(a.x - b.x, [...P(a, 1, 0), ...P(b, -1, 0)], k);
        break;
      }
      case 'cc': eqPts(pt(c.a), pt(c.b), k); break;
      case 'con': eqPts(pt(sk.e[c.e].o), pt(sk.e[c.f].o), k); break;
      case 'pl': { const s = signed(pt(c.p), line(c.e)); row(s.d, s.g(1), k); break; }
      case 'pc': {
        const p = pt(c.p), R = rad(c.e), dx = p.x - R.o.x, dy = p.y - R.o.y, d = Math.hypot(dx, dy) || 1e-9;
        row(d - R.r, [...P(p, dx / d, dy / d), ...P(R.o, -dx / d, -dy / d), ...R.g(-1)], k); break;
      }
      case 'mid': {
        const p = pt(c.p), a = pt(c.e ? sk.e[c.e].a : c.a), b = pt(c.e ? sk.e[c.e].b : c.b);
        row(p.x - (a.x + b.x) / 2, [...P(p, 1, 0), ...P(a, -0.5, 0), ...P(b, -0.5, 0)], k);
        row(p.y - (a.y + b.y) / 2, [...P(p, 0, 1), ...P(a, 0, -0.5), ...P(b, 0, -0.5)], k); break;
      }
      case 'par': turn(c.e, c.f, 1, 0, k); break;
      case 'per': turn(c.e, c.f, 0, 1, k); break;
      case 'ax': { // çizginin yatayla açısı
        const a = line(c.e), C = Math.cos(c.v * RAD), S = Math.sin(c.v * RAD);
        row(C * a.dy - S * a.dx, [...P(a.b, -S, C), ...P(a.a, S, -C)], k); break;
      }
      case 'fx': { const p = pt(c.p); row(p.x - c.x, P(p, 1, 0), k); row(p.y - c.y, P(p, 0, 1), k); break; }
      case 'ang': turn(c.e, c.f, Math.cos(c.v * RAD), Math.sin(c.v * RAD), k); break;
      case 'eq': {
        if (sk.e[c.e].t === 'l') {
          const a = line(c.e), b = line(c.f), u = [a.dx / a.L, a.dy / a.L], v = [b.dx / b.L, b.dy / b.L];
          row(a.L - b.L, [...P(a.b, u[0], u[1]), ...P(a.a, -u[0], -u[1]), ...P(b.b, -v[0], -v[1]), ...P(b.a, v[0], v[1])], k);
        } else { const a = rad(c.e), b = rad(c.f); row(a.r - b.r, [...a.g(1), ...b.g(-1)], k); }
        break;
      }
      case 'tan': {
        const e = sk.e[c.e], f = sk.e[c.f];
        const ends = q => (q.t === 'c' ? [] : [q.a, q.b]), join = ends(e).find(q => ends(f).includes(q));
        if (join && (e.t === 'l') !== (f.t === 'l')) {
          // Ortak uçta teğetlik: yarıçap doğruya dik (uçta kararlı çözüm)
          const [l, a] = e.t === 'l' ? [line(c.e), f] : [line(c.f), e], p = pt(join), o = pt(a.o);
          const ux = l.dx / l.L, uy = l.dy / l.L, wx = p.x - o.x, wy = p.y - o.y, F = wx * ux + wy * uy, qx = (wx - F * ux) / l.L, qy = (wy - F * uy) / l.L;
          row(F, [...P(p, ux, uy), ...P(o, -ux, -uy), ...P(l.b, qx, qy), ...P(l.a, -qx, -qy)], k);
        } else if (join) {
          const p = pt(join), a = pt(e.o), b = pt(f.o), ax = p.x - a.x, ay = p.y - a.y, bx = p.x - b.x, by = p.y - b.y, L = Math.hypot(ax, ay) || 1e-9;
          const ux = ax / L, uy = ay / L, d = by * ux - bx * uy, zx = (by - d * ux) / L, zy = (-bx - d * uy) / L;
          row(d, [...P(p, zx - uy, zy + ux), ...P(a, -zx, -zy), ...P(b, uy, -ux)], k);
        } else if (e.t === 'l' || f.t === 'l') {
          const [l, a] = e.t === 'l' ? [c.e, c.f] : [c.f, c.e], R = rad(a), s = signed(R.o, line(l)), g = c.s || (s.d < 0 ? -1 : 1);
          row(g * s.d - R.r, [...s.g(g), ...R.g(-1)], k);
        } else {
          const A = rad(c.e), B = rad(c.f), dx = B.o.x - A.o.x, dy = B.o.y - A.o.y, d = Math.hypot(dx, dy) || 1e-9;
          const G = s => [...P(B.o, s * dx / d, s * dy / d), ...P(A.o, -s * dx / d, -s * dy / d)];
          if (c.in) { const s = A.r > B.r ? 1 : -1; row(d - s * (A.r - B.r), [...G(1), ...A.g(-s), ...B.g(s)], k); }
          else row(d - A.r - B.r, [...G(1), ...A.g(-1), ...B.g(-1)], k);
        }
        break;
      }
      case 'ed': {
        const o = pt(c.o), a = pt(c.a), b = pt(c.b), ax = a.x - o.x, ay = a.y - o.y, bx = b.x - o.x, by = b.y - o.y, A = Math.hypot(ax, ay) || 1e-9, B = Math.hypot(bx, by) || 1e-9;
        row(A - B, [...P(a, ax / A, ay / A), ...P(b, -bx / B, -by / B), ...P(o, bx / B - ax / A, by / B - ay / A)], k); break;
      }
      case 'sym': {
        const a = pt(c.a), b = pt(c.b), l = line(c.e), A = signed(a, l), B = signed(b, l);
        row(A.d + B.d, [...A.g(1), ...B.g(1)], k);
        const ux = l.dx / l.L, uy = l.dy / l.L, wx = b.x - a.x, wy = b.y - a.y;
        row(wx * ux + wy * uy, [...P(b, ux, uy), ...P(a, -ux, -uy), ...P(l.b, wx / l.L, wy / l.L), ...P(l.a, -wx / l.L, -wy / l.L)], k);
        break;
      }
      case 'd': {
        const a = pt(c.a), b = pt(c.b), dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1e-9;
        row(d - c.v, [...P(b, dx / d, dy / d), ...P(a, -dx / d, -dy / d)], k); break;
      }
      case 'dx': { const a = pt(c.a), b = pt(c.b), s = c.s || 1; row(s * (b.x - a.x) - c.v, [...P(b, s, 0), ...P(a, -s, 0)], k); break; }
      case 'dy': { const a = pt(c.a), b = pt(c.b), s = c.s || 1; row(s * (b.y - a.y) - c.v, [...P(b, 0, s), ...P(a, 0, -s)], k); break; }
      case 'dl': { const s = signed(pt(c.p), line(c.e)), g = c.s || 1; row(g * s.d - c.v, s.g(g), k); break; }
      case 'dd': { const R = rad(c.e); row(R.r - c.v / 2, R.g(1), k); break; }
      case 'r': { const R = rad(c.e); row(R.r - c.v, R.g(1), k); break; }
    }
  }
  return rows;
}

/** (J W Jᵀ + λI) y = -F çöz, Δ = W Jᵀ y */
function step(rows, n, W) {
  const m = rows.length, A = [], b = new Float64Array(m);
  const dense = rows.map(r => { const v = new Float64Array(n); for (const [i, d] of r.g) v[i] = d; return v; });
  let tr = 1e-12;
  for (let i = 0; i < m; i++) {
    A.push(new Float64Array(m)); b[i] = -rows[i].f;
    for (let j = 0; j <= i; j++) { let s = 0; for (const [q, d] of rows[i].g) s += d * W[q] * dense[j][q]; A[i][j] = s; A[j][i] = s; }
    tr = Math.max(tr, A[i][i]);
  }
  for (let i = 0; i < m; i++) A[i][i] += tr * 1e-10;
  for (let c = 0; c < m; c++) {
    let p = c; for (let r = c + 1; r < m; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; const t = b[c]; b[c] = b[p]; b[p] = t;
    if (Math.abs(A[c][c]) < 1e-300) continue;
    for (let r = c + 1; r < m; r++) { const f = A[r][c] / A[c][c]; if (f) { for (let k = c; k < m; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; } }
  }
  const y = new Float64Array(m);
  for (let i = m - 1; i >= 0; i--) { let s = b[i]; for (let k = i + 1; k < m; k++) s -= A[i][k] * y[k]; y[i] = Math.abs(A[i][i]) < 1e-300 ? 0 : s / A[i][i]; }
  const d = new Float64Array(n);
  for (let i = 0; i < m; i++) for (const [q, g] of rows[i].g) d[q] += W[q] * g * y[i];
  return d;
}

const worst = rows => rows.reduce((s, r) => Math.max(s, Math.abs(r.f)), 0);
const sum2 = rows => rows.reduce((s, r) => s + r.f * r.f, 0);

function iterate(sk, V, W, max = 60) {
  const n = V.x.length;
  let rows = equations(sk, V), e = sum2(rows);
  for (let it = 0; it < max && worst(rows) > 1e-10; it++) {
    if (!n) break;
    const d = step(rows, n, W), x0 = V.x.slice();
    let t = 1, ok = false;
    for (let h = 0; h < 12; h++, t /= 2) {
      for (let i = 0; i < n; i++) V.x[i] = x0[i] + t * d[i];
      const r2 = equations(sk, V), e2 = sum2(r2);
      if (e2 < e || e2 < 1e-20) { rows = r2; ok = e - e2 > e * 1e-12; e = e2; break; }
      if (h === 11) V.x.set(x0);
    }
    if (!ok) break;
  }
  return worst(rows);
}

/**
 * Çizimi çözer. drag: {p, x, y} sürüklenen nokta; o nokta en az oynatılır.
 * Başarısız olursa çizimi değiştirmez ve false döndürür.
 */
export function solve(sk, drag = null) {
  const V = indexVars(sk), W = new Float64Array(V.x.length).fill(1), before = V.x.slice();
  if (drag) for (const d of [].concat(drag)) {
    const i = V.ix.get(d.p); if (i === undefined) continue;
    if (d.r !== undefined) { V.x[i] = d.r; W[i] = 0.02; } else { V.x[i] = d.x; V.x[i + 1] = d.y; W[i] = W[i + 1] = 0.02; }
  }
  if (iterate(sk, V, W) < 1e-6 && radiiOk(sk, V)) { writeBack(sk, V); return true; }
  if (!drag) {
    // Büyük ölçü değişimlerinde ara adımlarla git
    const now = {}; V.x.set(before);
    for (const k in sk.k) { const c = sk.k[k]; if (c.v !== undefined && !c.ref) now[k] = measure(sk, c); }
    const target = {}; for (const k in now) target[k] = sk.k[k].v;
    let good = true;
    for (let s = 1; s <= 12 && good; s++) {
      for (const k in now) sk.k[k].v = now[k] + (target[k] - now[k]) * s / 12;
      good = iterate(sk, V, W) < 1e-6 && radiiOk(sk, V);
    }
    for (const k in target) sk.k[k].v = target[k];
    if (good) { writeBack(sk, V); return true; }
  }
  return false;
}

const radiiOk = (sk, V) => { for (const id in sk.e) if (sk.e[id].t === 'c' && V.x[V.ix.get(id)] <= 1e-6) return false; return V.x.every(Number.isFinite); };

/** Bir ölçünün şu anki gerçek değeri. */
export function measure(sk, c) {
  const p = id => sk.p[id], e = id => sk.e[id];
  const ln = id => { const a = p(e(id).a), b = p(e(id).b); return [b.x - a.x, b.y - a.y, a]; };
  switch (c.t) {
    case 'd': return Math.hypot(p(c.b).x - p(c.a).x, p(c.b).y - p(c.a).y);
    case 'dx': return (c.s || 1) * (p(c.b).x - p(c.a).x);
    case 'dy': return (c.s || 1) * (p(c.b).y - p(c.a).y);
    case 'dl': { const [dx, dy, a] = ln(c.e), L = Math.hypot(dx, dy); return (c.s || 1) * ((p(c.p).x - a.x) * -dy + (p(c.p).y - a.y) * dx) / L; }
    case 'dd': return 2 * radius(sk, c.e);
    case 'r': return radius(sk, c.e);
    case 'ax': { const [a, b] = ln(c.e); let w = Math.atan2(b, a) / RAD; if (c.v !== undefined) { while (w - c.v > 90) w -= 180; while (w - c.v < -90) w += 180; } return w; }
    case 'ang': { const [a, b] = ln(c.e), [d, f] = ln(c.f); let w = Math.atan2(a * f - b * d, a * d + b * f) / RAD; const v = c.v; if (v !== undefined) { while (w - v > 90) w -= 180; while (w - v < -90) w += 180; } return w; }
  }
}

export function radius(sk, id) {
  const e = sk.e[id];
  return e.t === 'c' ? e.r : Math.hypot(sk.p[e.a].x - sk.p[e.o].x, sk.p[e.a].y - sk.p[e.o].y);
}

/** Satır indirgeme: bağımsız denklem sayısı ve hangi değişkenlerin kilitli olduğu. */
function reduce(rows, n) {
  const M = rows.map(r => { const v = new Float64Array(n); let s = 0; for (const [i, d] of r.g) { v[i] = d; s = Math.max(s, Math.abs(d)); } if (s) for (let i = 0; i < n; i++) v[i] /= s; return v; });
  const piv = []; let r = 0;
  for (let c = 0; c < n && r < M.length; c++) {
    let p = r; for (let i = r + 1; i < M.length; i++) if (Math.abs(M[i][c]) > Math.abs(M[p][c])) p = i;
    if (Math.abs(M[p][c]) < 1e-7) continue;
    [M[r], M[p]] = [M[p], M[r]];
    const d = M[r][c]; for (let k = c; k < n; k++) M[r][k] /= d;
    for (let i = 0; i < M.length; i++) if (i !== r) { const f = M[i][c]; if (f) for (let k = c; k < n; k++) M[i][k] -= f * M[r][k]; }
    piv.push(c); r++;
  }
  const isPiv = new Set(piv), locked = new Uint8Array(n);
  piv.forEach((c, i) => { let free = false; for (let k = 0; k < n; k++) if (!isPiv.has(k) && Math.abs(M[i][k]) > 1e-6) { free = true; break; } locked[c] = free ? 0 : 1; });
  return { rank: r, locked };
}

/** Serbestlik derecesi ve tam tanımlı (kilitli) nokta/eğriler. */
export function analyze(sk) {
  const V = indexVars(sk), n = V.x.length, R = reduce(equations(sk, V), n), fixed = new Set();
  for (const id in sk.p) { const i = V.ix.get(id); if (i === undefined || (R.locked[i] && R.locked[i + 1])) fixed.add(id); }
  for (const id in sk.e) {
    const e = sk.e[id];
    if (e.t === 'l' ? fixed.has(e.a) && fixed.has(e.b) : e.t === 'a' ? fixed.has(e.a) && fixed.has(e.b) && fixed.has(e.o) : fixed.has(e.o) && R.locked[V.ix.get(id)]) fixed.add(id);
  }
  return { dof: n - R.rank, fixed };
}

/** Bu ilişki yeni bir bilgi getiriyor mu (yoksa zaten belli mi)? */
export function addsInfo(sk, c) {
  const V = indexVars(sk), n = V.x.length, base = equations(sk, V), extra = equations(sk, V, { yeni: c });
  if (!extra.length) return false;
  return reduce([...base, ...extra], n).rank > reduce(base, n).rank;
}
export { equations as _eq, indexVars as _iv };
