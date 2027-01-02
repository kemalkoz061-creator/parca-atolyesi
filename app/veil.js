// Montaj resminde hangi çizgi görünür, hangisi başka bir yüzeyin arkasında kalır.
// Parçaların üçgenleri bakış düzlemine serilir; her çizgi kısa aralıklarla iki yanından yoklanır.
// Birbirine değen, aynı çapta iç içe geçen parçalarda da doğru sonuç verir ve parça sayısı artınca yavaşlamaz.

const d3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** 3×4 yerleşimle noktayı ya da yönü taşır */
export const put = (m, p) => m ? [m[0] * p[0] + m[1] * p[1] + m[2] * p[2] + m[3], m[4] * p[0] + m[5] * p[1] + m[6] * p[2] + m[7], m[8] * p[0] + m[9] * p[1] + m[10] * p[2] + m[11]] : p;
export const turn = (m, p) => m ? [m[0] * p[0] + m[1] * p[1] + m[2] * p[2], m[4] * p[0] + m[5] * p[1] + m[6] * p[2], m[8] * p[0] + m[9] * p[1] + m[10] * p[2]] : p;
export const unturn = (m, p) => m ? [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]] : p;

export class Veil {
  /** v: {n: bakana doğru, x: sağa}, Y: yukarı */
  constructor(v, Y) { Object.assign(this, { X: v.x, Y, N: v.n, sets: [] }); }
  add(pos, idx, m = null) {
    const n = pos.length / 3, q = new Float64Array(n * 3), { X, Y, N } = this, R = [X, Y, N].map(a => [...unturn(m, a), m ? a[0] * m[3] + a[1] * m[7] + a[2] * m[11] : 0]);
    for (let i = 0; i < n; i++) { const x = pos[3 * i], y = pos[3 * i + 1], z = pos[3 * i + 2]; for (let k = 0; k < 3; k++) q[3 * i + k] = R[k][0] * x + R[k][1] * y + R[k][2] * z + R[k][3]; }
    this.sets.push([q, idx]);
  }
  seal() {
    let n = 0, x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const [q, idx] of this.sets) { n += idx.length / 3; for (let i = 0; i < q.length; i += 3) { if (q[i] < x0) x0 = q[i]; if (q[i] > x1) x1 = q[i]; if (q[i + 1] < y0) y0 = q[i + 1]; if (q[i + 1] > y1) y1 = q[i + 1]; } }
    const N = Math.max(24, Math.min(420, Math.round(Math.sqrt(n) * 1.3))), s = Math.max(x1 - x0, y1 - y0, 1e-6) / N, w = Math.floor((x1 - x0) / s) + 1, h = Math.floor((y1 - y0) / s) + 1, T = new Float64Array(n * 9); let t = 0, head = new Int32Array(w * h).fill(-1), next = new Int32Array(n * 6 + 64), tri = new Int32Array(next.length), m = 0;
    for (const [q, idx] of this.sets) for (let i = 0; i < idx.length; i += 3) {
      const a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2], ax = q[a], ay = q[a + 1], bx = q[b], by = q[b + 1], cx = q[c], cy = q[c + 1], A = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (A < 1e-9) continue; // arkası dönük ya da kenarından görünen yüzey örtmez
      const az = q[a + 2], bz = q[b + 2] - az, cz = q[c + 2] - az, gx = (bz * (cy - ay) - cz * (by - ay)) / A, gy = (cz * (bx - ax) - bz * (cx - ax)) / A; T.set([ax, ay, bx, by, cx, cy, gx, gy, az - gx * ax - gy * ay], 9 * t);
      const P = [[ax, ay], [bx, by], [cx, cy]], j0 = Math.floor((Math.min(ay, by, cy) - y0) / s), j1 = Math.min(h - 1, Math.floor((Math.max(ay, by, cy) - y0) / s));
      for (let j = Math.max(0, j0); j <= j1; j++) { // üçgenin bu sıraya düşen parçası hangi gözlere değiyor
        const lo = y0 + j * s, hi = lo + s; let l = Infinity, r = -Infinity;
        for (let k = 0; k < 3; k++) { const p = P[k], u = P[(k + 1) % 3], dy = u[1] - p[1]; let f = 0, g = 1; if (Math.abs(dy) < 1e-12) { if (p[1] < lo - 1e-9 || p[1] > hi + 1e-9) continue; } else { f = (lo - p[1]) / dy; g = (hi - p[1]) / dy; if (f > g) [f, g] = [g, f]; f = Math.max(0, f); g = Math.min(1, g); if (f > g + 1e-12) continue; } const e = p[0] + (u[0] - p[0]) * f, o = p[0] + (u[0] - p[0]) * g; l = Math.min(l, e, o); r = Math.max(r, e, o); }
        if (r < l) continue; const i1 = Math.min(w - 1, Math.floor((r - x0) / s + 1e-7));
        for (let k = Math.max(0, Math.floor((l - x0) / s - 1e-7)); k <= i1; k++) { if (m === next.length) { const g = new Int32Array(m * 2), o = new Int32Array(m * 2); g.set(next); o.set(tri); next = g; tri = o; } tri[m] = t; next[m] = head[j * w + k]; head[j * w + k] = m++; }
      }
      t++;
    }
    Object.assign(this, { x0, y0, s, w, h, T, head, next, tri, sets: null, count: t });
  }
  /** (x, y) noktasında z'den daha önde bir yüzey var mı */
  over(x, y, z) {
    const { T, next, tri, s, w, h } = this, i = Math.floor((x - this.x0) / s), j = Math.floor((y - this.y0) / s); if (i < 0 || j < 0 || i >= w || j >= h) return false;
    for (let m = this.head[j * w + i]; m >= 0; m = next[m]) {
      const o = 9 * tri[m]; if (T[o + 6] * x + T[o + 7] * y + T[o + 8] <= z) continue;
      const ax = T[o], ay = T[o + 1], bx = T[o + 2], by = T[o + 3], cx = T[o + 4], cy = T[o + 5];
      if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) >= -1e-10 && (cx - bx) * (y - by) - (cy - by) * (x - bx) >= -1e-10 && (ax - cx) * (y - cy) - (ay - cy) * (x - cx) >= -1e-10) return true;
    }
    return false;
  }
}

/* ---------- eğriler ----------
   {k:'l', a, b}  {k:'c', o, x, y, r, u, w}  {k:'p', pts}; hepsi uzayda. rim: yuvarlak yüzeyin dış hattı */
export function place(c, m) {
  if (!m) return c;
  return c.k === 'l' ? { ...c, a: put(m, c.a), b: put(m, c.b) } : c.k === 'c' ? { ...c, o: put(m, c.o), x: turn(m, c.x), y: turn(m, c.y) } : { ...c, pts: c.pts.map(p => put(m, p)) };
}
/** Eğriyi bakış düzlemine indirir: at(s) → [sağ, yukarı, öne], yön(s), uzunluk; sonunda çizilecek 2B parça */
export function shadow(c, X, Y, N) {
  const P = p => [d3(p, X), d3(p, Y), d3(p, N)];
  if (c.k === 'l') {
    const a = P(c.a), b = P(c.b), L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-5) return null;
    const at = s => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s], t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
    return { L, at, dir: () => t, draw: (s, e) => [{ t: 'l', a: at(s).slice(0, 2), b: at(e).slice(0, 2) }] };
  }
  if (c.k === 'c') {
    const o = P(c.o), x = P(c.x), y = P(c.y), r = c.r, w = c.w - c.u, ang = s => c.u + w * s, at = s => { const u = ang(s), p = r * Math.cos(u), q = r * Math.sin(u); return [o[0] + p * x[0] + q * y[0], o[1] + p * x[1] + q * y[1], o[2] + p * x[2] + q * y[2]]; }, two = s => at(s).slice(0, 2), face = Math.abs(x[0] * y[1] - x[1] * y[0]), full = w > Math.PI * 2 - 1e-6;
    if (face < 1e-6) { // daire kenarından görünüyor: düz çizgi
      const ux = Math.hypot(x[0], x[1]), uy = Math.hypot(y[0], y[1]), q = ux > uy ? [x[0] / ux, x[1] / ux] : [y[0] / uy, y[1] / uy], A = x[0] * q[0] + x[1] * q[1], B = y[0] * q[0] + y[1] * q[1], top = Math.atan2(B, A), R = r * Math.hypot(A, B), h = u => R * Math.cos(u - top), spot = d => [o[0] + q[0] * d, o[1] + q[1] * d];
      return { L: w * r, at, dir: () => q, draw: (s, e) => { const u = ang(s), v = ang(e), C = [h(u), h(v)]; for (let k = Math.ceil((u - top) / Math.PI); top + k * Math.PI < v; k++) C.push(k % 2 ? -R : R); const a = Math.min(...C), b = Math.max(...C); return b - a < 1e-5 ? [] : [{ t: 'l', a: spot(a), b: spot(b) }]; } };
    }
    const dir = s => { const u = ang(s), p = -Math.sin(u), q = Math.cos(u), a = p * x[0] + q * y[0], b = p * x[1] + q * y[1], l = Math.hypot(a, b) || 1; return [a / l, b / l]; };
    if (face > 1 - 1e-9) return { L: w * r, at, dir, full, draw: (s, e) => s <= 0 && e >= 1 && full ? [{ t: 'c', o: [o[0], o[1]], r }] : [{ t: 'a', o: [o[0], o[1]], r, a: two(s), m: two((s + e) / 2), b: two(e) }] };
    const n = Math.max(4, Math.ceil(w / Math.min(0.12, 2 * Math.acos(Math.max(0, 1 - 0.006 / r)))));
    return { L: w * r, at, dir, full, draw: (s, e) => { const k = Math.max(3, Math.ceil(n * (e - s))); return [{ t: 'p', pts: Array.from({ length: k + 1 }, (_, i) => two(s + (e - s) * i / k)) }]; } };
  }
  const Q = c.pts.map(P), S = [0]; for (let i = 1; i < Q.length; i++) S.push(S[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1], Q[i][2] - Q[i - 1][2])); const L = S[S.length - 1]; if (L < 1e-5 || Math.max(...Q.map(p => Math.hypot(p[0] - Q[0][0], p[1] - Q[0][1]))) < 1e-5) return null;
  const seg = s => { const d = s * L; let i = 0, j = S.length - 2; while (i < j) { const k = (i + j + 1) >> 1; if (S[k] <= d) i = k; else j = k - 1; } return [i, S[i + 1] > S[i] ? (d - S[i]) / (S[i + 1] - S[i]) : 0]; }, at = s => { const [i, f] = seg(s), a = Q[i], b = Q[i + 1]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; };
  return {
    L, at, full: Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][1] - Q[Q.length - 1][1], Q[0][2] - Q[Q.length - 1][2]) < 1e-4,
    dir: s => { let [i] = seg(s); for (let k = 0; k < Q.length - 1; k++) { const j = (i + k) % (Q.length - 1), a = Q[j], b = Q[j + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1e-9) return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; } return [1, 0]; },
    draw: (s, e) => { const [i] = seg(s), [j, f] = seg(e), pts = [at(s).slice(0, 2)]; for (let k = i + 1; k <= (f > 1e-9 ? j : j - 1); k++) pts.push([Q[k][0], Q[k][1]]); pts.push(at(e).slice(0, 2)); return [round(pts)].filter(Boolean); },
  };
}
/** Kırık çizgi aslında düz çizgi, daire ya da yaysa öyle yazar */
export function round(P) {
  const n = P.length, A = P[0], B = P[n - 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (L > 1e-6 && P.every(p => Math.abs((p[0] - A[0]) * (B[1] - A[1]) - (p[1] - A[1]) * (B[0] - A[0])) / L < 1e-4)) { let a = 0, b = 0; for (const p of P) { const s = ((p[0] - A[0]) * (B[0] - A[0]) + (p[1] - A[1]) * (B[1] - A[1])) / L; a = Math.min(a, s); b = Math.max(b, s); } const at = s => [A[0] + (B[0] - A[0]) * s / L, A[1] + (B[1] - A[1]) * s / L]; return { t: 'l', a: at(a), b: at(b) }; }
  if (L < 1e-6 && n < 4) return null;
  if (n >= 7) {
    const full = L < 1e-3, a = P[0], b = P[Math.floor(n / 3)], d = P[Math.floor(2 * n / 3)], k = 2 * (a[0] * (b[1] - d[1]) + b[0] * (d[1] - a[1]) + d[0] * (a[1] - b[1]));
    if (Math.abs(k) > 1e-9) {
      const s = p => p[0] * p[0] + p[1] * p[1], o = [(s(a) * (b[1] - d[1]) + s(b) * (d[1] - a[1]) + s(d) * (a[1] - b[1])) / k, (s(a) * (d[0] - b[0]) + s(b) * (a[0] - d[0]) + s(d) * (b[0] - a[0])) / k], r = Math.hypot(a[0] - o[0], a[1] - o[1]);
      if (r < 1e4 && P.every(p => Math.abs(Math.hypot(p[0] - o[0], p[1] - o[1]) - r) < 2e-4)) return full ? { t: 'c', o, r } : { t: 'a', o, r, a: A, m: P[Math.floor(n / 2)], b: B };
    }
  }
  return { t: 'p', pts: P };
}

/** Eğrinin görünen ve örtülen aralıkları: [[s, e, görünür], …] */
export function spans(c, q, veil, { step, off, tol, min }) {
  const hid = s => {
    const p = q.at(s), t = q.dir(s), z = p[2] + tol, side = d => veil.over(p[0] - t[1] * d, p[1] + t[0] * d, z) && veil.over(p[0] + t[1] * d, p[1] - t[0] * d, z);
    return c.rim ? side(off * 3) : side(off) && side(off / 8); // dik yüzey kendi kenarını örtmüş gibi görünmesin: biraz daha yakından da bak
  };
  const n = Math.max(3, Math.min(3000, Math.ceil(q.L / step))), F = Array.from({ length: n }, (_, i) => hid((i + 0.5) / n)), out = []; let from = 0;
  for (let i = 1; i < n; i++) if (F[i] !== F[i - 1]) { let a = (i - 0.5) / n, b = (i + 0.5) / n; for (let k = 0; k < 12 && (b - a) * q.L > 0.002; k++) { const m = (a + b) / 2; if (hid(m) === F[i - 1]) a = m; else b = m; } const m = (a + b) / 2; out.push([from, m, !F[i - 1]]); from = m; }
  out.push([from, 1, !F[n - 1]]);
  // Kırıntı aralıkları komşusuna kat
  for (let i = 0; i < out.length && out.length > 1;) { if ((out[i][1] - out[i][0]) * q.L < min) { const k = i ? i - 1 : 1; if (i) out[k][1] = out[i][1]; else out[k][0] = out[i][0]; out.splice(i, 1); const j = Math.max(0, k - 1); if (out[j + 1] && out[j][2] === out[j + 1][2]) { out[j][1] = out[j + 1][1]; out.splice(j + 1, 1); } i = 0; } else i++; }
  // Dairenin başlangıç noktası, görünen ya da örtülen bir yayı ikiye bölmesin
  if (q.full && c.k === 'c' && out.length > 2 && out[0][2] === out[out.length - 1][2]) { const e = out.pop(); out[0][0] = e[0] - 1; }
  return out;
}
/** Aynı parçanın üst üste düşen çizgilerini tek çizgi yapar */
export function weld(list) {
  const key = (v, k) => Math.round(v * k + 0.137), L = new Map(), seen = new Set(), out = [];
  for (const q of list) {
    if (q.t === 'l') {
      let [a, b] = [q.a, q.b]; if (a[0] > b[0] + 1e-6 || (Math.abs(a[0] - b[0]) <= 1e-6 && a[1] > b[1])) [a, b] = [b, a]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d < 1e-4) continue;
      const u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], h = a[1] * u[0] - a[0] * u[1], k = [q.c, key(u[0], 2e3), key(u[1], 2e3), key(h, 200)].join(), s = a[0] * u[0] + a[1] * u[1]; (L.get(k) || L.set(k, []).get(k)).push({ u, h, s, e: s + d, c: q.c });
    } else {
      const k = q.t === 'p' ? null : [q.c, q.t, key(q.o[0], 500), key(q.o[1], 500), key(q.r, 500), ...(q.t === 'a' ? [key(q.m[0], 200), key(q.m[1], 200)] : [])].join(); if (k) { if (seen.has(k)) continue; seen.add(k); } out.push(q);
    }
  }
  for (const g of L.values()) {
    g.sort((p, q) => p.s - q.s); let o = null; const put = () => { const at = t => [o.u[0] * t - o.u[1] * o.h, o.u[1] * t + o.u[0] * o.h]; out.push({ t: 'l', a: at(o.s), b: at(o.e), c: o.c }); };
    for (const l of g) { if (o && l.s <= o.e + 5e-3) { if (l.e > o.e) o.e = l.e; } else { if (o) put(); o = { ...l }; } } put();
  }
  return out;
}
