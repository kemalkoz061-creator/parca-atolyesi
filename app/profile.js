// profile.js — Çizimdeki çizgi, yay ve dairelerden kapalı bölgeleri bulur.
// Birbirine değen/kesişen şekiller birleşir, bir şeklin içinde ayrı duran şekil delik olur.

const TOL = 1e-4;
const TAU = Math.PI * 2;
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const norm = t => ((t % TAU) + TAU) % TAU;

/** Çizimdeki eğrileri düz bir listeye çevirir. */
export function curvesOf(sk, withConstruction = false) {
  const P = id => [sk.p[id].x, sk.p[id].y];
  const out = [];
  for (const id in sk.e) {
    const e = sk.e[id];
    if (e.c && !withConstruction) continue;
    if (e.t === 'l') {
      const a = P(e.a), b = P(e.b);
      if (dist(a, b) > TOL) out.push({ id, t: 'l', a, b });
    } else if (e.t === 'c') {
      if (e.r > TOL) out.push({ id, t: 'c', o: P(e.o), r: e.r, s: 0, w: TAU });
    } else if (e.t === 'a') {
      const o = P(e.o), a = P(e.a), b = P(e.b), r = dist(o, a);
      if (r < TOL) continue;
      const s = Math.atan2(a[1] - o[1], a[0] - o[0]);
      let w = norm(Math.atan2(b[1] - o[1], b[0] - o[0]) - s);
      if (w < 1e-7) w = TAU;
      out.push({ id, t: 'a', o, r, s, w });
    }
  }
  return out;
}

const at = (c, t) => c.t === 'l'
  ? [c.a[0] + (c.b[0] - c.a[0]) * t, c.a[1] + (c.b[1] - c.a[1]) * t]
  : [c.o[0] + c.r * Math.cos(c.s + t), c.o[1] + c.r * Math.sin(c.s + t)];
const tmax = c => (c.t === 'l' ? 1 : c.w);

/** p noktası c üzerindeyse parametresini, değilse null döndürür. */
function paramOn(c, p, tol = TOL) {
  if (c.t === 'l') {
    const dx = c.b[0] - c.a[0], dy = c.b[1] - c.a[1], L2 = dx * dx + dy * dy;
    const t = ((p[0] - c.a[0]) * dx + (p[1] - c.a[1]) * dy) / L2, e = tol / Math.sqrt(L2);
    if (t < -e || t > 1 + e) return null;
    const u = Math.min(1, Math.max(0, t));
    return dist(at(c, u), p) <= tol ? u : null;
  }
  if (Math.abs(dist(c.o, p) - c.r) > tol) return null;
  let t = norm(Math.atan2(p[1] - c.o[1], p[0] - c.o[0]) - c.s);
  const e = tol / c.r;
  if (t > c.w + e) { if (t > TAU - e) t = 0; else return null; }
  return Math.min(t, c.w);
}

function hits(c, d) {
  const pts = [];
  if (c.t === 'l' && d.t === 'l') {
    const r = [c.b[0] - c.a[0], c.b[1] - c.a[1]], s = [d.b[0] - d.a[0], d.b[1] - d.a[1]];
    const k = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(k) > 1e-12 * Math.hypot(...r) * Math.hypot(...s)) {
      const q = [d.a[0] - c.a[0], d.a[1] - c.a[1]];
      pts.push(at(c, (q[0] * s[1] - q[1] * s[0]) / k));
    }
  } else if (c.t === 'l' || d.t === 'l') {
    const [l, k] = c.t === 'l' ? [c, d] : [d, c];
    const dx = l.b[0] - l.a[0], dy = l.b[1] - l.a[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L;
    const m = (k.o[0] - l.a[0]) * ux + (k.o[1] - l.a[1]) * uy;
    const f = [l.a[0] + ux * m, l.a[1] + uy * m], h = dist(f, k.o);
    if (h <= k.r + TOL) {
      const q = Math.sqrt(Math.max(0, k.r * k.r - h * h));
      if (q < Math.sqrt(2 * k.r * TOL)) pts.push([k.o[0] + (f[0] - k.o[0]) * k.r / (h || 1), k.o[1] + (f[1] - k.o[1]) * k.r / (h || 1)]);
      else pts.push([f[0] + ux * q, f[1] + uy * q], [f[0] - ux * q, f[1] - uy * q]);
    }
  } else {
    const D = dist(c.o, d.o);
    if (D > TOL && D <= c.r + d.r + TOL && D >= Math.abs(c.r - d.r) - TOL) {
      const a = (c.r * c.r - d.r * d.r + D * D) / (2 * D), h = Math.sqrt(Math.max(0, c.r * c.r - a * a));
      const ux = (d.o[0] - c.o[0]) / D, uy = (d.o[1] - c.o[1]) / D;
      const m = [c.o[0] + ux * a, c.o[1] + uy * a];
      if (h < Math.sqrt(2 * Math.min(c.r, d.r) * TOL)) pts.push([c.o[0] + ux * Math.sign(a) * c.r, c.o[1] + uy * Math.sign(a) * c.r]);
      else pts.push([m[0] - uy * h, m[1] + ux * h], [m[0] + uy * h, m[1] - ux * h]);
    }
  }
  for (const e of [c, d]) if (e.t !== 'c') pts.push(at(e, 0), at(e, tmax(e)));
  return pts;
}

/** Eğrileri kesişimlerden bölüp düzlemsel çizge kurar. */
function arrange(curves) {
  const cuts = curves.map(c => (c.t === 'c' ? [] : [0, tmax(c)]));
  for (let i = 0; i < curves.length; i++) for (let j = i + 1; j < curves.length; j++) {
    for (const p of hits(curves[i], curves[j])) {
      const a = paramOn(curves[i], p, TOL * 2), b = paramOn(curves[j], p, TOL * 2);
      if (a !== null && b !== null) { cuts[i].push(a); cuts[j].push(b); }
    }
  }
  const nodes = [], edges = [];
  const node = p => {
    for (let i = 0; i < nodes.length; i++) if (dist(nodes[i], p) < TOL * 4) return i;
    nodes.push(p); return nodes.length - 1;
  };
  const seen = new Set();
  curves.forEach((c, i) => {
    let t = cuts[i].sort((a, b) => a - b);
    const len = c.t === 'l' ? dist(c.a, c.b) : c.r, eps = TOL * 2 / len;
    t = t.filter((v, k) => k === 0 || v - t[k - 1] > eps);
    if (c.t === 'c') {
      if (t.length > 1 && TAU - t[t.length - 1] + t[0] < eps) t.pop();
      if (!t.length) t = [0, Math.PI]; else if (t.length === 1) t = [t[0], t[0] + Math.PI];
      t.push(t[0] + TAU);
    }
    for (let k = 0; k + 1 < t.length; k++) {
      const s = t[k], e = t[k + 1], u = node(at(c, s)), v = node(at(c, e));
      if (u === v && c.t === 'l') continue;
      const m = at(c, (s + e) / 2), key = [Math.min(u, v), Math.max(u, v), Math.round(m[0] / TOL / 8), Math.round(m[1] / TOL / 8)].join();
      if (seen.has(key)) continue;
      seen.add(key); edges.push({ c, s, e, u, v });
    }
  });
  return { nodes, edges };
}

const lenOf = e => (e.c.t === 'l' ? dist(e.c.a, e.c.b) : e.c.r) * (e.e - e.s);

/** Çizgeden yüz çevrimlerini çıkarır; köprü ve boşta kalan çizgileri ayıklar. */
function cycles(G) {
  let edges = G.edges;
  for (;;) {
    const out = G.nodes.map(() => []);
    edges.forEach((e, i) => { out[e.u].push(2 * i); out[e.v].push(2 * i + 1); });
    out.forEach(list => {
      if (list.length < 2) return;
      const step = 0.02 * Math.min(...list.map(h => lenOf(edges[h >> 1])));
      const ang = new Map(list.map(h => {
        const e = edges[h >> 1], unit = e.c.t === 'l' ? dist(e.c.a, e.c.b) : e.c.r;
        const p = h & 1 ? at(e.c, e.e) : at(e.c, e.s), q = h & 1 ? at(e.c, e.e - step / unit) : at(e.c, e.s + step / unit);
        return [h, Math.atan2(q[1] - p[1], q[0] - p[0])];
      }));
      list.sort((a, b) => ang.get(a) - ang.get(b));
    });
    const next = h => {
      const e = edges[h >> 1], list = out[h & 1 ? e.u : e.v], i = list.indexOf(h ^ 1);
      return list[(i - 1 + list.length) % list.length];
    };
    const face = new Int32Array(edges.length * 2).fill(-1), list = [];
    for (let h = 0; h < face.length; h++) {
      if (face[h] >= 0) continue;
      const cyc = []; let k = h;
      while (face[k] < 0) { face[k] = list.length; cyc.push(k); k = next(k); }
      list.push(cyc);
    }
    const keep = edges.filter((_, i) => face[2 * i] !== face[2 * i + 1]);
    if (keep.length === edges.length) return { edges, list };
    edges = keep;
    if (!edges.length) return { edges, list: [] };
  }
}

function areaOf(edges, cyc) {
  let A = 0;
  for (const h of cyc) {
    const e = edges[h >> 1], d = h & 1 ? -1 : 1, p = at(e.c, e.s), q = at(e.c, e.e);
    A += d * (p[0] * q[1] - q[0] * p[1]) / 2;
    if (e.c.t !== 'l') { const w = e.e - e.s; A += d * e.c.r * e.c.r * (w - Math.sin(w)) / 2; }
  }
  return A;
}

/** Çevrimi sade parça listesine çevirir (aynı eğrinin art arda parçalarını birleştirir). */
function emit(G, edges, cyc) {
  let run = cyc.map(h => {
    const e = edges[h >> 1], u = G.nodes[e.u], v = G.nodes[e.v];
    return h & 1 ? { c: e.c, s: e.e, e: e.s, a: v, b: u } : { c: e.c, s: e.s, e: e.e, a: u, b: v };
  });
  const joins = (a, b) => a.c === b.c && Math.sign(a.e - a.s) === Math.sign(b.e - b.s) &&
    (Math.abs(a.e - b.s) < 1e-6 || (a.c.t === 'c' && Math.abs(Math.abs(a.e - b.s) - TAU) < 1e-6));
  let k = run.findIndex((r, i) => !joins(run[(i - 1 + run.length) % run.length], r));
  if (k < 0) {
    if (run[0].c.t === 'c') return [{ t: 'c', o: run[0].c.o, r: run[0].c.r, id: run[0].c.id, ccw: run[0].e > run[0].s }];
    k = 0;
  }
  run = [...run.slice(k), ...run.slice(0, k)];
  const m = [];
  for (const r of run) {
    const p = m[m.length - 1];
    if (p && joins(p, r)) { p.e += r.e - r.s; p.b = r.b; } else m.push({ ...r });
  }
  return m.map(r => (r.c.t === 'l' ? { t: 'l', a: r.a, b: r.b, id: r.c.id }
    : { t: 'a', o: r.c.o, r: r.c.r, a: r.a, b: r.b, m: at(r.c, (r.s + r.e) / 2), ccw: r.e > r.s, s: r.c.s + r.s, e: r.c.s + r.e, id: r.c.id }));
}

/** Parça listesini çokgene çevirir (ekranda doldurma ve içinde mi testi için). */
export function toPolygon(segs, step = Math.PI / 32) {
  const pts = [];
  for (const g of segs) {
    if (g.t === 'l') pts.push(g.a);
    else {
      const s = g.t === 'c' ? 0 : g.s, e = g.t === 'c' ? (g.ccw === false ? -TAU : TAU) : g.e;
      const n = Math.max(2, Math.ceil(Math.abs(e - s) / step));
      for (let i = 0; i < n; i++) { const a = s + (e - s) * i / n; pts.push([g.o[0] + g.r * Math.cos(a), g.o[1] + g.r * Math.sin(a)]); }
    }
  }
  return pts;
}

export function inside(poly, p) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i], b = poly[j];
    if ((a[1] > p[1]) !== (b[1] > p[1]) && p[0] < (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
  }
  return c;
}

/** Çokgenin kesin içinde kalan bir nokta. */
function innerPoint(poly, holes) {
  let best = null, w = -1;
  const ys = poly.map(p => p[1]).sort((a, b) => a - b);
  for (const f of [0.5, 0.37, 0.63, 0.21, 0.79, 0.08, 0.92]) {
    const y = ys[0] + (ys[ys.length - 1] - ys[0]) * f + 1.7e-5, xs = [];
    for (const q of [poly, ...holes]) for (let i = 0, j = q.length - 1; i < q.length; j = i++) {
      const a = q[i], b = q[j];
      if ((a[1] > y) !== (b[1] > y)) xs.push((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]);
    }
    xs.sort((a, b) => a - b);
    for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, y]; }
  }
  return best;
}

/** Dış sınır aynı düğümden iki kez geçiyorsa ayrı halkalara böler. */
function splitAtRepeats(edges, cyc) {
  const start = h => (h & 1 ? edges[h >> 1].v : edges[h >> 1].u);
  const out = [], stack = [], pos = new Map();
  for (const h of cyc) {
    const n = start(h);
    if (pos.has(n)) {
      const k = pos.get(n), loop = stack.splice(k);
      for (const x of loop) pos.delete(start(x));
      out.push(loop);
    }
    pos.set(n, stack.length); stack.push(h);
  }
  if (stack.length) out.push(stack);
  return out;
}

/**
 * Çizimin kapalı bölgeleri.
 * regions: varsayılan dolu alanlar; cells: tek tek seçilebilen en küçük alanlar.
 */
export function findRegions(sk, axis = null) {
  let curves = curvesOf(sk);
  let G = arrange(curves), C = cycles(G);
  if (!C.edges.length && axis) {
    // Döndürme için: iki ucu eksene değen açık profili eksen boyunca kapat
    const deg = G.nodes.map(() => 0);
    G.edges.forEach(e => { deg[e.u]++; deg[e.v]++; });
    const [A, B] = axis, L = dist(A, B), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
    const ends = G.nodes.filter((p, i) => deg[i] === 1 && Math.abs((p[0] - A[0]) * u[1] - (p[1] - A[1]) * u[0]) < 1e-3)
      .sort((p, q) => (p[0] - q[0]) * u[0] + (p[1] - q[1]) * u[1]);
    for (let i = 0; i + 1 < ends.length; i += 2) curves = [...curves, { id: '_eksen' + i, t: 'l', a: ends[i], b: ends[i + 1] }];
    G = arrange(curves); C = cycles(G);
  }
  const { edges, list } = C;
  if (!edges.length) return { regions: [], cells: [], open: curves.length > 0 };
  const outer = [], small = [];
  for (const cyc of list) {
    const A = areaOf(edges, cyc);
    if (A > TOL * TOL) small.push({ cyc, A });
    else if (A < -TOL * TOL) for (const part of splitAtRepeats(edges, cyc.map(h => h ^ 1).reverse())) {
      const segs = emit(G, edges, part);
      outer.push({ segs, poly: toPolygon(segs), A: Math.abs(areaOf(edges, part)), edge: new Set(part.map(h => h >> 1)) });
    }
  }
  for (const o of outer) {
    // Halkanın üstünde ama başkasının sınırında olmayan bir nokta ile iç içelik derecesi
    const p = innerPoint(o.poly, []);
    o.probe = p;
    o.in = outer.filter(q => q !== o && q.A > o.A && inside(q.poly, p));
  }
  const depth = o => o.in.length;
  const child = (o, q) => depth(q) === depth(o) + 1 && q.in.includes(o);
  const regions = outer.filter(o => depth(o) % 2 === 0).map(o => {
    const holes = outer.filter(q => child(o, q));
    return { outer: o.segs, holes: holes.map(h => h.segs), pt: innerPoint(o.poly, holes.map(h => h.poly)) };
  });
  const cells = small.map(({ cyc, A }) => {
    const segs = emit(G, edges, cyc), poly = toPolygon(segs), own = new Set(cyc.map(h => h >> 1));
    const cand = outer.filter(q => q.A < A && ![...q.edge].some(i => own.has(i)) && inside(poly, q.probe));
    const holes = cand.filter(q => !cand.some(z => z !== q && q.in.includes(z)));
    return { outer: segs, holes: holes.map(h => h.segs), pt: innerPoint(poly, holes.map(h => h.poly)), poly, holePolys: holes.map(h => h.poly) };
  });
  return { regions, cells, open: false };
}

/** Kullanıcının dokunarak seçtiği alanlar (iç noktalarıyla saklanır). */
export function pickRegions(found, picks) {
  if (!picks || !picks.length) return found.regions;
  const chosen = found.cells.filter(c => picks.some(p => inside(c.poly, p) && !c.holePolys.some(h => inside(h, p))));
  return chosen.length ? chosen : found.regions;
}
