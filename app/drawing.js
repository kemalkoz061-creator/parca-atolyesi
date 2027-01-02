// drawing.js — Teknik resim: görünüşleri yerleştirir, ölçülendirir, tarar, anteti yazar.
// Çıktı yalnızca kırık çizgilerden oluşan bir listedir; ekran, PDF ve PNG aynı listeyi çizer.
import { VIEWS, viewY, dot, sub, len, add, mul } from './geom.js';
import { strokes, textWidth } from './font.js';
import { nominal, withTol } from './fits.js';

const hyp = Math.hypot, TAU = Math.PI * 2, EPS = 1e-4;
export const num = (v, d = 2) => { const s = v.toFixed(d); return (s.includes('.') ? s.replace(/\.?0+$/, '') : s).replace('.', ','); };
const eq = (a, b, e = 1e-3) => Math.abs(a - b) < e;
const uniq = (list, e = 1e-3) => [...list].sort((a, b) => a - b).filter((v, i, a) => !i || v - a[i - 1] > e);

export const SIZES = { A4: [297, 210], A4D: [210, 297], A3: [420, 297], A2: [594, 420] };
export const SCALES = [50, 20, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01];
export const scaleName = s => (s >= 1 ? `${num(s)}:1` : `1:${num(1 / s)}`);
export const paperDefaults = () => ({ size: 'A4', scale: 0, cut: 'none', hidden: true, iso: true, top: null, side: true, mv: {}, rm: [], add: [], tl: {}, sf: [], no: '1', by: '', tol: 'ISO 2768-m', ra: 'Ra 3,2' });

/* ---------- parçayı okuma ---------- */
/** Silindirik yüzeyleri eksen ve çapa göre toplar: delik mi, tam tur mu, nereden nereye */
export function rounds(m) {
  const out = [];
  for (const f of m.faces) {
    if (f.k !== 'cyl') continue;
    let lo = Infinity, hi = -Infinity; for (let k = f.start; k < f.start + f.count; k++) { const i = 3 * m.idx[k], h = dot([m.pos[i], m.pos[i + 1], m.pos[i + 2]], f.d); lo = Math.min(lo, h); hi = Math.max(hi, h); }
    let g = out.find(q => q.hole === f.hole && eq(q.r, f.r) && len(sub(q.d, f.d)) < 1e-4 && len(sub(q.p, f.p)) < 1e-3 && lo < q.hi + 1e-3 && hi > q.lo - 1e-3);
    if (!g) { g = { hole: f.hole, r: f.r, d: f.d, p: f.p, lo, hi, area: 0, names: [] }; out.push(g); }
    g.lo = Math.min(g.lo, lo); g.hi = Math.max(g.hi, hi); g.area += f.area; g.names.push(f.name);
  }
  for (const g of out) { g.turn = g.area / (TAU * g.r * Math.max(1e-9, g.hi - g.lo)); g.full = g.turn > 0.72; g.half = g.turn > 0.44; }
  return out;
}
const axisOf = d => [0, 1, 2].find(i => Math.abs(Math.abs(d[i]) - 1) < 1e-6);

/** Bütün yüzeyler aynı X ekseni etrafında dönel mi? Öyleyse üst görünüş gereksizdir. */
function turnedX(m) {
  const c = m.faces.find(f => f.k === 'cyl' && axisOf(f.d) === 0); if (!c) return false;
  const on = f => eq(f.p[1], c.p[1]) && eq(f.p[2], c.p[2]);
  return m.faces.every(f => (f.k === 'plane' ? Math.abs(Math.abs(f.n[0]) - 1) < 1e-6 : f.k === 'sph' ? on(f) : f.d && axisOf(f.d) === 0 && on(f)));
}

/** Çekirdekten istenecek bakışlar */
export function wanted(m, cfg) {
  const R = rounds(m), box = m.box, tx = turnedX(m), v = { front: { ...VIEWS.front } };
  if (cfg.top ?? !tx) v.top = { ...VIEWS.top }; if (cfg.side) v.side = { ...VIEWS.left }; if (cfg.iso) v.iso = { ...VIEWS.iso, hidden: false };
  const big = a => R.filter(q => q.hole && q.full && axisOf(q.d) !== a && axisOf(q.d) !== undefined).sort((p, q) => q.r - p.r)[0], mid = a => (box[0][a] + box[1][a]) / 2;
  if (cfg.cut === 'front') { const h = big(2); v.front.cut = { n: [0, 0, 1], p: [0, 0, h ? h.p[2] : mid(2)] }; }
  if (cfg.cut === 'side' && v.side) { const h = big(0); v.side.cut = { n: [-1, 0, 0], p: [h ? h.p[0] : mid(0), 0, 0] }; }
  for (const k in v) if (v[k].cut || !cfg.hidden) v[k].hidden = false;
  return v;
}

/* ---------- eğri işleri ---------- */
export const curvePts = (c, tol = 0.02) => {
  if (c.t === 'l') return [c.a, c.b]; if (c.t === 'p') return c.pts;
  let s = 0, w = TAU; if (c.t === 'a') { const g = p => Math.atan2(p[1] - c.o[1], p[0] - c.o[0]), n = v => ((v % TAU) + TAU) % TAU; s = g(c.a); w = n(g(c.b) - s); if (n(g(c.m) - s) > w) w -= TAU; }
  const n = Math.max(8, Math.ceil(Math.abs(w) / (2 * Math.acos(Math.max(0, 1 - Math.min(0.5, tol / c.r)))))); return Array.from({ length: n + 1 }, (_, i) => [c.o[0] + c.r * Math.cos(s + w * i / n), c.o[1] + c.r * Math.sin(s + w * i / n)]);
};
/** Yayın başladığı açı ve kapladığı açı (saat yönünün tersine) */
export function arcSpan(c) { if (c.t !== 'a') return null; const g = p => Math.atan2(p[1] - c.o[1], p[0] - c.o[0]), n = v => ((v % TAU) + TAU) % TAU, s = g(c.a), w = n(g(c.b) - s); return n(g(c.m) - s) > w ? [g(c.b), TAU - w] : [s, w]; }
/** Kılavuz çizgisinin daireye değdiği nokta ve yönü. Yazı yayın dışına taşınmışsa yayın en yakın ucu kullanılır, ok boşluğu göstermez. */
function touch(c, r, E, span) {
  const h = hyp(E[0] - c[0], E[1] - c[1]) || 1; if (span && span[1] < TAU - 0.01) { const z = (((Math.atan2(c[1] - E[1], E[0] - c[0]) - span[0]) % TAU) + TAU) % TAU; if (z > span[1]) { const a = span[0] + span[1] * (z - span[1] < TAU - z ? 0.97 : 0.03), p = [c[0] + Math.cos(a) * r, c[1] - Math.sin(a) * r], k = hyp(E[0] - p[0], E[1] - p[1]) || 1; return { p, u: [(E[0] - p[0]) / k, (E[1] - p[1]) / k] }; } }
  const u = [(E[0] - c[0]) / h, (E[1] - c[1]) / h]; return { p: [c[0] + u[0] * r, c[1] + u[1] * r], u: h < r ? [-u[0], -u[1]] : u };
}
/** Üst üste binen çizgileri birleştirir; görünen çizginin altındaki kesik çizgiyi atar. */
export function tidy(v) {
  const join = list => {
    const L = list.filter(c => c.t === 'l').map(c => { let [a, b] = [c.a, c.b]; if (a[0] > b[0] + EPS || (eq(a[0], b[0], EPS) && a[1] > b[1])) [a, b] = [b, a]; const d = hyp(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; return { u, h: a[0] * -u[1] + a[1] * u[0], s: a[0] * u[0] + a[1] * u[1], e: b[0] * u[0] + b[1] * u[1] }; });
    L.sort((p, q) => p.s - q.s); const out = [];
    for (const l of L) { const o = out.find(q => hyp(q.u[0] - l.u[0], q.u[1] - l.u[1]) < 1e-5 && eq(q.h, l.h, EPS * 5) && l.s <= q.e + EPS * 5); if (o) o.e = Math.max(o.e, l.e); else out.push({ ...l }); }
    const at = (l, t) => [l.u[0] * t - l.u[1] * l.h, l.u[1] * t + l.u[0] * l.h], R = [];
    for (const c of list) if (c.t !== 'l' && !R.some(q => q.t === c.t && (c.t === 'c' ? eq(q.r, c.r) && hyp(q.o[0] - c.o[0], q.o[1] - c.o[1]) < 1e-3 : c.t === 'a' && eq(q.r, c.r) && hyp(q.m[0] - c.m[0], q.m[1] - c.m[1]) < 1e-3))) R.push(c);
    return [...out.map(l => ({ t: 'l', a: at(l, l.s), b: at(l, l.e), q: l })), ...R];
  };
  const vis = join(v.vis), hid = join(v.hid).flatMap(c => {
    if (c.t !== 'l') return vis.some(q => q.t !== 'l' && q.r && eq(q.r, c.r || 0) && hyp(q.o[0] - c.o[0], q.o[1] - c.o[1]) < 1e-3 && (q.t === 'c' || c.t === 'a')) ? [] : [c];
    let parts = [[c.q.s, c.q.e]]; for (const q of vis) if (q.t === 'l' && hyp(q.q.u[0] - c.q.u[0], q.q.u[1] - c.q.u[1]) < 1e-5 && eq(q.q.h, c.q.h, 1e-3)) parts = parts.flatMap(([s, e]) => [[s, Math.min(e, q.q.s)], [Math.max(s, q.q.e), e]].filter(([x, y]) => y - x > 1e-3));
    const { u, h } = c.q; return parts.map(([s, e]) => ({ t: 'l', a: [u[0] * s - u[1] * h, u[1] * s + u[0] * h], b: [u[0] * e - u[1] * h, u[1] * e + u[0] * h] }));
  });
  return { ...v, vis, hid };
}
export function hatchLines(loops, gap) { // 45° tarama
  const R = loops.flat().map(l => l.map(p => [(p[0] + p[1]) * Math.SQRT1_2, (p[1] - p[0]) * Math.SQRT1_2])), ys = R.flat().map(p => p[1]), out = []; if (!ys.length) return out;
  for (let y = Math.ceil(Math.min(...ys) / gap) * gap + 1e-5; y < Math.max(...ys); y += gap) {
    const xs = []; for (const l of R) for (let i = 0; i < l.length; i++) { const a = l[i], b = l[(i + 1) % l.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }
    xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > 0.02) out.push([xs[i], xs[i + 1]].map(x => [(x - y) * Math.SQRT1_2, (x + y) * Math.SQRT1_2]));
  }
  return out;
}

/* ---------- ana işlev ---------- */
export function compose(part, m, proj, cfg, mat, today) {
  const R = rounds(m), B = m.box, S = [0, 1, 2].map(i => B[1][i] - B[0][i]), V = {}, out = [], W = SIZES[cfg.size][0], H = SIZES[cfg.size][1];
  const cut = proj.front.hatch ? 'front' : proj.side?.hatch ? 'side' : null, F = { x0: 20, y0: 10, x1: W - 10, y1: H - 10 }, tb = { w: Math.min(180, F.x1 - F.x0), h: 36 };
  const span = { front: [B[0][0], B[1][0], B[0][1], B[1][1]], top: [B[0][0], B[1][0], -B[1][2], -B[0][2]], side: [B[0][2], B[1][2], B[0][1], B[1][1]] };

  /* ölçek ve yerleşim */
  const gx = proj.side ? 32 : 0, gy = proj.top ? 32 : 0, L = 26, T = cut === 'front' ? 28 : 22, rgt = 16, wide = S[0] + (proj.side ? S[2] : 0), high = S[1] + (proj.top ? S[2] : 0);
  const tbx = F.x1 - tb.w, fits = s => {
    const w = L + wide * s + gx + rgt, low = L + F.x0 + S[0] * s + 12 > tbx || !proj.top, h = T + high * s + gy + (low ? tb.h + (proj.top ? 10 : 24) : 24);
    return w <= F.x1 - F.x0 && h <= F.y1 - F.y0 && T + S[1] * s + 20 <= F.y1 - F.y0 - tb.h;
  };
  const s = cfg.scale || SCALES.find(fits) || SCALES[SCALES.length - 1];
  const low = L + F.x0 + S[0] * s + 12 > tbx || !proj.top, freeW = F.x1 - F.x0 - (L + wide * s + gx + rgt), freeH = F.y1 - F.y0 - (T + high * s + gy + (low ? tb.h + (proj.top ? 10 : 24) : 24));
  const ox = F.x0 + L + Math.max(0, freeW) * (proj.side ? 0.35 : 0.5), oy = F.y0 + T + Math.max(0, freeH) * 0.42;
  const place = (k, x, y) => { const q = span[k]; V[k] = { k, x: ox + x, y: oy + y, at: p => [ox + x + (p[0] - q[0]) * s, oy + y + (q[3] - p[1]) * s], q, w: (q[1] - q[0]) * s, h: (q[3] - q[2]) * s, c: tidy(proj[k]), hatch: proj[k].hatch, cutAt: proj[k].cutAt, cutZ: proj[k].cutAt?.[2], cutX: proj[k].cutAt?.[0] }; };
  place('front', 0, 0); if (proj.side) place('side', S[0] * s + gx, 0); if (proj.top) place('top', 0, S[1] * s + gy);

  const pen = (p, w, x = {}) => out.push({ p, w, ...x }), DASH = [3, 1.2], CHAIN = [7, 1.2, 0.6, 1.2];
  const text = (t, x, y, h, x2 = {}) => { // hiza: 0 sol, .5 orta, 1 sağ; açı saat yönünün tersine
    const { lines } = strokes(t, h), w = textWidth(t, h), a = (x2.rot || 0) * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), al = x2.al || 0;
    for (const l of lines) pen(l.map(([u, v]) => { const X = u - w * al, Y = -v; return [x + X * c + Y * d, y - X * d + Y * c]; }), x2.w || h / 11, { id: x2.id, txt: 1 }); return w;
  };

  /* görünüş çizgileri */
  for (const k in V) {
    const v = V[k]; if (v.hatch) for (const l of hatchLines(v.hatch, 2.6 / s)) pen(l.map(v.at), 0.13, { cls: 'thin' });
    for (const c of v.c.hid) pen(curvePts(c, 0.02 / s).map(v.at), 0.25, { d: DASH }); for (const c of v.c.soft) pen(curvePts(c, 0.02 / s).map(v.at), 0.13, { cls: 'thin' }); for (const c of v.c.vis) pen(curvePts(c, 0.02 / s).map(v.at), 0.5);
  }

  /* eksen çizgileri */
  const seen = new Set(), axes = [], once = k => !seen.has(k) && seen.add(k);
  const uv = (k, p) => { const q = VIEWS[k === 'side' ? 'left' : k]; return [dot(p, q.x), dot(p, viewY(q))]; };
  for (const k in V) { const N = VIEWS[k === 'side' ? 'left' : k].n; for (const g of R) {
    if (!g.half) continue; const v = V[k], al = Math.abs(dot(g.d, N));
    if (al > 0.9999) { const o = uv(k, g.p), key = [k, ...o.map(q => q.toFixed(2))].join(); const prev = axes.find(a => a.key === key); if (prev) prev.r = Math.max(prev.r, g.r); else axes.push({ key, k, o, r: g.r, full: g.full }); }
    else if (al < 1e-4 && g.full && (!v.hatch || eq(dot(g.p, N), dot(v.cutAt, N), 0.01))) { const a = uv(k, add(g.p, mul(g.d, g.lo))), b = uv(k, add(g.p, mul(g.d, g.hi))), d = hyp(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / d, (b[1] - a[1]) / d], h = a[0] * -u[1] + a[1] * u[0], q = axes.find(z => z.u && z.k === k && Math.abs(z.u[0] * u[1] - z.u[1] * u[0]) < 1e-4 && eq(z.h * (z.u[0] * u[0] + z.u[1] * u[1] < 0 ? -1 : 1), h, 0.01)); const s0 = a[0] * u[0] + a[1] * u[1], s1 = s0 + d; if (q) { const f = z => (q.u[0] * u[0] + q.u[1] * u[1]) * z; q.s = Math.min(q.s, f(s0), f(s1)); q.e = Math.max(q.e, f(s0), f(s1)); } else axes.push({ k, u, h, s: s0, e: s1 }); }
  } }
  /* çember üzerine eşit dizili delikler */
  const rings = [];
  for (const k in V) {
    const N = VIEWS[k === 'side' ? 'left' : k].n, hs = R.filter(g => g.hole && g.full && Math.abs(dot(g.d, N)) > 0.9999).map(g => ({ g, o: uv(k, g.p) })), by = {}; for (const h of hs) (by[h.g.r.toFixed(3)] ||= []).push(h);
    for (const list of Object.values(by)) {
      const pos = list.filter((h, i) => list.findIndex(q => hyp(q.o[0] - h.o[0], q.o[1] - h.o[1]) < 1e-3) === i); if (pos.length < 3) continue;
      const c = [pos.reduce((a, h) => a + h.o[0], 0) / pos.length, pos.reduce((a, h) => a + h.o[1], 0) / pos.length], r = hyp(pos[0].o[0] - c[0], pos[0].o[1] - c[1]); if (r < EPS || !pos.every(h => eq(hyp(h.o[0] - c[0], h.o[1] - c[1]), r, 0.01))) continue;
      const an = pos.map(h => Math.atan2(h.o[1] - c[1], h.o[0] - c[0])).sort((a, b) => a - b), st = TAU / pos.length; if (!an.every((a, i) => eq(((an[(i + 1) % an.length] - a) % TAU + TAU) % TAU, st, 0.002))) continue;
      const round = R.some(g => g.full && Math.abs(dot(g.d, N)) > 0.9999 && hyp(uv(k, g.p)[0] - c[0], uv(k, g.p)[1] - c[1]) < 0.01); if (pos.length === 4 && !round) continue; // dikdörtgen dizilim
      if (!rings.some(q => q.k === k && eq(q.r, r, 0.01) && hyp(q.o[0] - c[0], q.o[1] - c[1]) < 0.01)) rings.push({ k, o: c, r, n: pos.length, pos: pos.map(h => h.o) });
    }
  }
  for (const a of axes) {
    const v = V[a.k], e = 3 / s;
    if (a.u) { const P = t => v.at([a.u[0] * t - a.u[1] * a.h, a.u[1] * t + a.u[0] * a.h]); pen([P(a.s - e), P(a.e + e)], 0.18, { d: CHAIN }); continue; }
    const ring = rings.find(q => q.k === a.k && q.pos.some(p => hyp(p[0] - a.o[0], p[1] - a.o[1]) < 0.01)), r = a.r + (a.r * s < 5 ? 1.8 : 3) / s, small = a.r * s < 6, sty = small ? {} : { d: CHAIN };
    let u = [1, 0]; if (ring) { const h = hyp(a.o[0] - ring.o[0], a.o[1] - ring.o[1]); u = [(a.o[0] - ring.o[0]) / h, (a.o[1] - ring.o[1]) / h]; }
    for (const [x, y] of ring ? [u] : [u, [0, 1]]) pen([v.at([a.o[0] - x * r, a.o[1] - y * r]), v.at([a.o[0] + x * r, a.o[1] + y * r])], 0.18, sty);
  }
  for (const q of rings) pen(curvePts({ t: 'c', o: q.o, r: q.r }, 0.02 / s).map(V[q.k].at), 0.18, { d: CHAIN });

  /* diş gösterimi: anma çapında ince çizgi */
  for (const g of R) {
    const fe = g.hole && part.features.find(f => f.type === 'hole' && f.th && g.names.some(n => n.split('@')[0].startsWith(f.id + ':') && n.includes('duvar'))); if (!fe) continue; const M = parseFloat(fe.th.slice(1)) / 2;
    for (const k in V) {
      const v = V[k], N = VIEWS[k === 'side' ? 'left' : k].n, al = Math.abs(dot(g.d, N)), o = uv(k, g.p);
      if (al > 0.9999 && v.c.vis.some(c => c.r && eq(c.r, g.r) && hyp(c.o[0] - o[0], c.o[1] - o[1]) < 0.01)) { const q = t => [o[0] + M * Math.cos(t), o[1] + M * Math.sin(t)]; pen(curvePts({ t: 'a', o, r: M, a: q(1.75), m: q(4.1), b: q(6.45) }, 0.02 / s).map(v.at), 0.2); }
      else if (al < 1e-4 && v.hatch && eq(dot(g.p, N), dot(v.cutAt, N), 0.01)) { const a = uv(k, add(g.p, mul(g.d, g.lo))), b = uv(k, add(g.p, mul(g.d, g.hi))), h = hyp(b[0] - a[0], b[1] - a[1]), w = [-(b[1] - a[1]) / h * M, (b[0] - a[0]) / h * M]; for (const z of [1, -1]) pen([v.at([a[0] + w[0] * z, a[1] + w[1] * z]), v.at([b[0] + w[0] * z, b[1] + w[1] * z])], 0.2); }
    }
  }

  /* izometrik */
  if (proj.iso) {
    const c = [...proj.iso.vis, ...proj.iso.soft], pts = c.flatMap(q => curvePts(q, 0.1 / s)); const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = [Math.min(...xs), Math.max(...xs)], b = [Math.min(...ys), Math.max(...ys)];
    const X0 = proj.top ? V.front.x + V.front.w + 22 : F.x0 + 12, X1 = F.x1 - 8, Y0 = Math.max(V.front.y + V.front.h, V.side ? V.side.y + V.side.h : 0) + 24, Y1 = F.y1 - tb.h - 6; let box = [X0, Y0, X1, Y1];
    if (Y1 - Y0 < 26) { const rx = (V.side || V.front).x + (V.side || V.front).w + 24; box = [rx, F.y0 + 10, X1, Y1]; }
    const k = Math.min((box[2] - box[0]) / (a[1] - a[0]), (box[3] - box[1]) / (b[1] - b[0]), s) * 0.98;
    if (k > 0 && box[2] - box[0] > 18 && box[3] - box[1] > 18 && k > s * 0.25) { const mx = (box[0] + box[2]) / 2, my = (box[1] + box[3]) / 2, at = p => [mx + (p[0] - (a[0] + a[1]) / 2) * k, my - (p[1] - (b[0] + b[1]) / 2) * k]; for (const q of proj.iso.soft) pen(curvePts(q, 0.03 / k).map(at), 0.13, { cls: 'thin' }); for (const q of proj.iso.vis) pen(curvePts(q, 0.03 / k).map(at), 0.35); }
  }

  /* ölçüler */
  const every = [...autoDims({ part, m, R, V, uv, s, cut, rings, S, B }), ...cfg.add.filter(d => V[d.v] && attached(V[d.v].c.vis, d)).map(({ end, ...d }) => ({ ...d }))]; for (const d of every) d.key = keyOf(d);
  const dims = every.filter(d => !cfg.rm.includes(d.id) && !cfg.rm.includes(`${d.v}/${d.key}`)), hot = [];
  for (const d of dims) { // yanına yazılan tolerans; use: hangi toleransların önerileceği
    const t = d.base = d.t === 'lin' ? d.txt : d.L[0], n = d.nom = nominal(t), tol = cfg.tl?.[d.key], ring = d.id.startsWith('halka'); if (!n) continue; if (tol) { if (d.t === 'lin') d.txt = withTol(t, tol); else d.L = [withTol(t, tol), ...d.L.slice(1)]; }
    d.use = n.kind === 'r' ? 'rad' : n.kind === 'l' ? (d.id.startsWith('kanalg') ? 'slot' : 'len') : ring ? 'len' : d.id.startsWith('cap') || (d.o && R.some(g => !g.hole && eq(g.r, d.r) && Math.abs(dot(g.d, VIEWS[d.v === 'side' ? 'left' : d.v].n)) > 0.9999 && hyp(uv(d.v, g.p)[0] - d.o[0], uv(d.v, g.p)[1] - d.o[1]) < 0.01)) ? 'shaft' : 'hole';
  }
  for (const d of dims) { // uzatma çizgisi boşluktan değil, ölçülen köşeden başlar
    if (d.t !== 'lin' || !'lrbt'.includes(d.side) || d.inside !== undefined) continue; const i = 'bt'.includes(d.side) ? 0 : 1, j = 1 - i, z = 'lb'.includes(d.side) ? 1 : -1, E = ends(V[d.v].c.vis);
    for (const k of ['a', 'b']) { const on = E.filter(p => eq(p[i], d[k][i], 0.01)).map(p => p[j] * z); if (on.length) { const q = [...d[k]]; q[j] = Math.min(...on) * z; d[k] = q; } }
  }
  const sf = (cfg.sf || []).filter(q => V[q.v] && attached(V[q.v].c.vis, q)); layout(dims, V, s, sf.map(q => markBox(q, V[q.v], cfg.mv[q.id])).filter(Boolean)); if (cut) for (const d of dims) { if (d.v === 'top' && cut === 'front' && 'lr'.includes(d.side)) d.avoid = V.top.at([0, -proj.front.cutAt[2]])[1]; if (d.v === 'front' && cut === 'side' && 'tb'.includes(d.side)) d.avoid = V.front.at([proj.side.cutAt[0], 0])[0]; }
  for (const d of dims) hot.push(drawDim(d, V[d.v], s, { pen, text }, cfg.mv[d.id] || [0, 0]));

  sectionMarks({ pen, text, V, cut, proj, dims }); border(pen, F);
  title({ pen, text, F, tb, part, cfg, mat, today, m, s, some: sf.length > 0 });
  /* yüzey işaretleri: en son çizilir ki yerleri bütün çizgilere göre seçilebilsin */
  const doc = { list: out, W, H, s, V, hot, dims, keys: every.map(d => `${d.v}/${d.key}`), cut, frame: [F.x0, F.y0, F.x1, F.y1], tbox: [F.x1 - tb.w, F.y1 - tb.h] }; doc.marks = sf.map(q => { const k = placeMark(q, V[q.v]); if (!k.box) k.e = q.e || settle(doc, q).e; hot.push(drawMark(k, V[q.v], s, { pen, text }, cfg.mv[q.id] || [0, 0])); return k; });
  return doc;
}

/** Kesitin nereden geçtiğini gösteren A-A çizgisi, okları ve kesit görünüşün adı */
export function sectionMarks({ pen, text, V, cut, proj, dims }) {
  const CHAIN = [7, 1.2, 0.6, 1.2];
  if (cut) {
    const host = cut === 'front' ? 'top' : 'front', c = proj[cut].cutAt, v = V[host];
    if (v) {
      const out = side => dims.filter(d => d.v === host && d.side === side && d.out).reduce((q, d) => Math.max(q, d.out + 7), 9), E = cut === 'front' ? out('l') : out('t'), E2 = cut === 'front' ? out('r') : out('b'); let a, b, dir; if (cut === 'front') { const y = v.at([0, -c[2]])[1]; a = [v.x - E, y]; b = [v.x + v.w + E2, y]; dir = [0, -1]; } else { const x = v.at([c[0], 0])[0]; a = [x, v.y - E]; b = [x, v.y + v.h + E2]; dir = [1, 0]; }
      pen([a, b], 0.18, { d: CHAIN }); const u = [(b[0] - a[0]) / hyp(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / hyp(b[0] - a[0], b[1] - a[1])];
      for (const [q, g] of [[a, 1], [b, -1]]) { pen([q, [q[0] + u[0] * 5 * g, q[1] + u[1] * 5 * g]], 0.6); const o = [q[0] + u[0] * 1.5 * g, q[1] + u[1] * 1.5 * g], e = [o[0] - dir[0] * 7, o[1] - dir[1] * 7]; pen([e, o], 0.3); arrow(pen, o, dir, 3.2); text('A', e[0] - dir[0] * 3.2 - (cut === 'front' ? 1.6 : 2), e[1] - dir[1] * 3 + (cut === 'front' ? 3.6 : 1.8), 4); }
    }
    const t = V[cut]; text('KESİT A-A', t.x + t.w / 2, t.y - dims.filter(d => d.v === cut && d.side === 't' && d.out).reduce((q, d) => Math.max(q, d.out + 8), 9), 4, { al: 0.5, w: 0.45 });
  }
}
export function border(pen, F) {
  pen([[F.x0, F.y0], [F.x1, F.y0], [F.x1, F.y1], [F.x0, F.y1], [F.x0, F.y0]], 0.7);
  for (const [x, y, dx, dy] of [[(F.x0 + F.x1) / 2, F.y0, 0, -5], [(F.x0 + F.x1) / 2, F.y1, 0, 5], [F.x0, (F.y0 + F.y1) / 2, -5, 0], [F.x1, (F.y0 + F.y1) / 2, 5, 0]]) pen([[x, y], [x + dx, y + dy]], 0.5);
}

export function title({ pen, text, F, tb, part, cfg, mat, today, m, s, some, head = 'Parça adı' }) {
  const x0 = F.x1 - tb.w, y0 = F.y1 - tb.h, k = tb.w / 180, X = v => x0 + v * k, mass = m.volume / 1e6 * mat.rho, cell = (a, y, b, h, label, val, H = 3.5, bold, keep = 0) => {
    pen([[X(a), y0 + y], [X(b), y0 + y], [X(b), y0 + y + h], [X(a), y0 + y + h], [X(a), y0 + y]], 0.25); if (label) text(label, X(a) + 1.4, y0 + y + 3.1, 1.9, { w: 0.18 });
    if (val) { const w = textWidth(val, H), z = Math.min(H, H * ((b - a) * k - 3 - keep) / w), q = y0 + y + h - (h - 3.4 - z) / 2 - 0.6; text(val, X(a) + 1.6, q, z, { w: bold ? z / 8 : z / 11 }); return [X(a) + 1.6 + w * z / H, q]; }
  };
  cell(0, 0, 76, 14, head, part.name, 5, 1); cell(76, 0, 122, 14, 'Malzeme', mat.name, 3.4); cell(122, 0, 152, 14, 'Kütle', mass >= 1 ? num(mass, 3) + ' kg' : num(mass * 1000, 1) + ' g', 3.5); cell(152, 0, 180, 14, 'Ölçek', scaleName(s), 5, 1);
  cell(0, 14, 40, 11, 'Çizen', cfg.by, 3.4); cell(40, 14, 76, 11, 'Tarih', today, 3.4); cell(76, 14, 122, 11, 'Genel tolerans', cfg.tol, 3.4); const ra = cell(122, 14, 152, 11, 'Yüzey', cfg.ra, 3.4, 0, some ? 8.2 : 0); cell(152, 14, 180, 11, 'Kağıt', cfg.size.replace('D', ''), 3.4);
  cell(0, 25, 76, 11, 'Resim no', cfg.no, 4); cell(76, 25, 122, 11, 'Ölçü birimi', 'mm', 3.4); cell(122, 25, 180, 11, 'İzdüşüm (1. açı)', '');
  if (some && ra) { const [x, y] = ra; text('(', x + 0.5, y, 3.4); pen([[x + 2.7, y - 1.6], [x + 3.6, y], [x + 5.4, y - 3.2]], 0.28); text(')', x + 5.5, y, 3.4); } // öbür yüzeylerde ayrı işaret var
  pen([[x0, y0], [F.x1, y0], [F.x1, F.y1], [x0, F.y1], [x0, y0]], 0.7);
  // birinci açı simgesi: kesik koni ve daireler
  const cx = X(156), cy = y0 + 31.6, r = 3.3, q = 1.7; pen([[cx, cy - q], [cx + 8, cy - r], [cx + 8, cy + r], [cx, cy + q], [cx, cy - q]], 0.3); pen([[cx - 1.5, cy], [cx + 9.5, cy]], 0.13, { d: [3, 0.7, 0.4, 0.7] });
  for (const z of [r, q]) pen(curvePts({ t: 'c', o: [cx + 15, cy], r: z }), 0.3); pen([[cx + 10.6, cy], [cx + 19.4, cy]], 0.13, { d: [3, 0.7, 0.4, 0.7] }); pen([[cx + 15, cy - 4.2], [cx + 15, cy + 4.2]], 0.13, { d: [3, 0.7, 0.4, 0.7] });
}
export const arrow = (pen, p, d, l = 3, id) => { const n = [-d[1], d[0]], w = l * 0.16; pen([p, [p[0] - d[0] * l + n[0] * w, p[1] - d[1] * l + n[1] * w], [p[0] - d[0] * l - n[0] * w, p[1] - d[1] * l - n[1] * w]], 0, { f: 1, id }); };

/* ---------- ölçü adları ---------- */
const holeKey = (g, sp) => `h${axisOf(g.d)}|${sp ? [sp.kind, sp.th || '', sp.through ? 't' : sp.depth].join() : ''}|${(2 * g.r).toFixed(2)}`;
/** Ölçünün adı: "aile|başlangıç|değer". Sıra numarasına değil ölçünün kendisine bağlıdır; kesit açılsa ya da parçaya yeni basamak eklense de tolerans başka ölçüye atlamaz. */
export function keyOf(d) {
  if (d.hk) return d.hk; let m; if ((m = /^cap(\d+\.\d{3})(\d)(.*)$/.exec(d.id))) return `c${m[2]}:${m[3]}|0|${(2 * m[1]).toFixed(2)}`; if (d.id.startsWith('halka')) return `r${d.v}|0|${(2 * d.r).toFixed(2)}`; if (d.t !== 'lin' || d.id.startsWith('el')) return d.id;
  const i = 'bt'.includes(d.side) ? 0 : 1, flip = d.v === 'top' && i, lo = flip ? -Math.max(d.a[i], d.b[i]) : Math.min(d.a[i], d.b[i]), f = /^(genel|kanal|yer)/.exec(d.id); return `${f ? f[1][0] : 'b'}${{ front: 'xy', top: 'xz', side: 'zy' }[d.v][i]}|${(lo + 0).toFixed(2)}|${d.val.toFixed(2)}`;
}
/** Parça değişince eski ölçü adlarını yenilerine eşler. Ailede sayı aynı kaldıysa sıraya, değiştiyse değere bakılır; bulunamayan null olur. */
export function carry(old, now, keys) {
  const gone = old.filter(k => !now.includes(k)), born = now.filter(k => !old.includes(k)), P = k => k.split('|'), list = (L, f) => L.filter(k => P(k)[0] === f).sort((a, b) => { const [, s, v] = P(a), [, t, w] = P(b); return (+s - +t || (s < t ? -1 : s > t ? 1 : 0)) || +v - +w || 0; }), out = {};
  for (const k of keys) { if (!gone.includes(k)) { out[k] = k; continue; } const f = P(k)[0], a = list(gone, f), b = list(born, f), same = b.filter(z => P(z)[2] === P(k)[2]); out[k] = (a.length === b.length ? b[a.indexOf(k)] : same.length === 1 ? same[0] : null) || null; } return out;
}

/* ---------- otomatik ölçülendirme ---------- */
function autoDims({ part, m, R, V, uv, s, cut, rings, S, B }) {
  const D = [], NV = k => VIEWS[k === 'side' ? 'left' : k].n, feats = new Map(part.features.map(f => [f.id, f]));
  const lin = (v, side, a, b, id, pre = '', x = {}) => { const i = side === 'b' || side === 't' ? 0 : 1, val = Math.abs(b[i] - a[i]); if (val > 1e-3 && V[v]) D.push({ id, v, t: 'lin', side, a, b, val, txt: pre + num(val), ...x }); };
  /* o konumda, o yüzeyin hizasında görünen bir çizgi var mı */
  const visLine = (v, ax, at) => {
    if (!V[v]) return false; const N = VIEWS[v === 'side' ? 'left' : v], Y = viewY(N), i = Math.abs(N.x[ax]) > 0.5 ? 0 : 1, sg = i ? Y[ax] : N.x[ax], w = i ? N.x : Y;
    return m.faces.some(q => { if (q.k !== 'plane' || Math.abs(Math.abs(q.n[ax]) - 1) > 1e-6 || !eq(q.p[ax], at)) return false; let lo = Infinity, hi = -Infinity; for (let k = q.start; k < q.start + q.count; k++) { const j = 3 * m.idx[k], h = dot([m.pos[j], m.pos[j + 1], m.pos[j + 2]], w); lo = Math.min(lo, h); hi = Math.max(hi, h); }
      return V[v].c.vis.some(c => c.t === 'l' && eq(c.a[i], at * sg) && eq(c.b[i], at * sg) && Math.min(hi, Math.max(c.a[1 - i], c.b[1 - i])) - Math.max(lo, Math.min(c.a[1 - i], c.b[1 - i])) > Math.min(0.4 * (hi - lo), 1.5 / s)); });
  };
  const outer = R.filter(g => !g.hole && g.full && axisOf(g.d) !== undefined), holes = R.filter(g => g.hole && g.full && axisOf(g.d) !== undefined), done = new Set();
  const covers = (g, i) => axisOf(g.d) !== i && eq(g.p[i] - g.r, B[0][i], 0.01) && eq(g.p[i] + g.r, B[1][i], 0.01);
  const seenAs = (g, k) => (Math.abs(dot(g.d, NV(k))) > 0.9999 ? 'o' : Math.abs(dot(g.d, NV(k))) < 1e-4 ? 'l' : ''); // daire mi, dikdörtgen mi görünüyor

  /* dış çaplar: dikdörtgen göründüğü yerde Ø ile */
  const front = V.front; let nIn = 0;
  for (const g of [...outer].sort((a, b) => b.r - a.r)) {
    const key = 'cap' + g.r.toFixed(3) + axisOf(g.d) + g.p.map(v => v.toFixed(1)).join(); if (done.has(key)) continue;
    const v = seenAs(g, 'front') === 'l' ? 'front' : V.side && seenAs(g, 'side') === 'l' && !V.top ? 'side' : null; if (!v || (g.hi - g.lo) * s < 1.2) continue; done.add(key);
    const a = uv(v, add(g.p, mul(g.d, g.lo))), b = uv(v, add(g.p, mul(g.d, g.hi))), horiz = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]), i = horiz ? 1 : 0, j = 1 - i, q = V[v].q, whole = eq(a[i] - g.r, q[2 * i], 0.01) && eq(a[i] + g.r, q[2 * i + 1], 0.01);
    const lo = Math.min(a[j], b[j]), hi = Math.max(a[j], b[j]), P = (t, r) => (horiz ? [t, a[1] + r] : [a[0] + r, t]);
    if (!horiz) { // dik eksen: en büyük çap altta, üstteki göbek üstte
      const top = eq(hi, q[3], 0.05) || !whole; lin(v, top && !whole ? 't' : 'b', P(top && !whole ? hi : lo, -g.r), P(top && !whole ? hi : lo, g.r), key, 'Ø');
    } else if (eq(lo, q[0], 0.05) && !D.some(d => d.v === v && d.side === 'l')) lin(v, 'l', P(lo, -g.r), P(lo, g.r), key, 'Ø');
    else if (eq(hi, q[1], 0.05) && !D.some(d => d.v === v && d.side === 'r')) lin(v, 'r', P(hi, -g.r), P(hi, g.r), key, 'Ø');
    else lin(v, 'l', P(lo, -g.r), P(lo, g.r), key, 'Ø', { inside: lo + (hi - lo) * (0.3 + 0.22 * (nIn++ % 3)) });
  }
  /* genel boyutlar */
  const has = (i) => outer.some(g => covers(g, i) && done.has('cap' + g.r.toFixed(3) + axisOf(g.d) + g.p.map(v => v.toFixed(1)).join())), f = front.q;
  if (!has(0)) lin('front', 'b', [f[0], f[2]], [f[1], f[2]], 'genelX'); if (!has(1)) lin('front', 'l', [f[0], f[2]], [f[0], f[3]], 'genelY');
  if (!has(2) && !outer.some(g => covers(g, 2) && covers(g, 0))) { if (V.top) { const q = V.top.q; lin('top', 'l', [q[0], q[2]], [q[0], q[3]], 'genelZ'); } else if (V.side) { const q = V.side.q; lin('side', 'b', [q[0], q[2]], [q[1], q[2]], 'genelZ'); } }

  /* kademeler: eksenlere dik düz yüzeylerin konumları, görünen çizgi hangi görünüşteyse orada */
  const halves = R.filter(g => g.hole && !g.full && g.turn > 0.45 && g.turn < 0.55), ofSlot = q => halves.some(g => Math.abs(dot(g.d, q.n)) < 1e-4 && eq(Math.abs(dot(sub(g.p, q.p), q.n)), g.r, 0.01)); // kanal yanakları ayrıca ölçülür
  const level = i => uniq(m.faces.filter(q => q.k === 'plane' && !ofSlot(q) && Math.abs(Math.abs(q.n[i]) - 1) < 1e-6 && q.area * s * s > 2).map(q => q.p[i])).filter(v => v > B[0][i] + 1e-3 && v < B[1][i] - 1e-3);
  /* ölçü, basamağın dışarı açıldığı kenara konur; yoksa uzatma çizgisi parçanın içinden geçer */
  const near = (v, i, at, sides) => { const E = ends(V[v].c.vis), q = V[v].q, far = z => at.reduce((a, t) => a + Math.min(...E.filter(p => eq(p[i], t, 0.01)).map(p => Math.abs(p[1 - i] - q[z === 'l' ? 0 : z === 'r' ? 1 : z === 'b' ? 2 : 3])), 1e3), 0); return far(sides[1]) < far(sides[0]) - 0.5 / s ? sides[1] : sides[0]; };
  const chain = (v, side, i, at, lo, hi, tag) => { const base = side === 'l' ? V[v].q[0] : side === 'r' ? V[v].q[1] : side === 't' ? V[v].q[3] : V[v].q[2], P = t => (i ? [base, t] : [t, base]), all = [lo, ...at]; const total = [...all, hi]; let k = total.length - 1; for (let n = 0; n + 1 < total.length; n++) if (n < k - 1 || total.length === 2) lin(v, side, P(total[n]), P(total[n + 1]), `${tag}${n}`); };
  const lvX = level(0), inF = lvX.filter(x => visLine('front', 0, x)); if (inF.length && inF.length < 9) chain('front', near('front', 0, inF, ['b', 't']), 0, inF, f[0], f[1], 'kadX');
  const restX = lvX.filter(x => !inF.includes(x) && visLine('top', 0, x)); if (restX.length && restX.length < 7) chain('top', 'b', 0, restX, B[0][0], B[1][0], 'kadXu');
  const lvY = level(1), inY = lvY.filter(y => visLine('front', 1, y)); if (inY.length && inY.length < 9) chain('front', has(1) ? 'l' : near('front', 1, inY, ['r', 'l']), 1, inY, f[2], f[3], 'kadY');
  const restY = lvY.filter(y => !inY.includes(y) && visLine('side', 1, y)); if (restY.length && restY.length < 7) chain('side', near('side', 1, restY, ['r', 'l']), 1, restY, f[2], f[3], 'kadYs');
  const lvZ = level(2), inZ = lvZ.filter(z => visLine('top', 2, z)); if (inZ.length && inZ.length < 7) { const at = inZ.map(z => -z).sort((a, b) => a - b); chain('top', near('top', 1, at, ['r', 'l']), 1, at, -B[1][2], -B[0][2], 'kadZ'); }
  const restZ = lvZ.filter(z => !inZ.includes(z) && visLine('side', 2, z)); if (restZ.length && restZ.length < 7) chain('side', 'b', 0, restZ, B[0][2], B[1][2], 'kadZs');

  /* kesitte görünen iç çaplar */
  const spec = g => { const fe = feats.get(g.names[0].split(':')[0]) || feats.get(g.names[0].split('@')[0].split(':')[0]); return fe?.type === 'hole' && g.names.some(n => n.includes('duvar')) ? fe : null; };
  const major = sp => (sp?.th ? parseFloat(sp.th.slice(1).replace(',', '.')) : 0), inCut = new Set(), rk = g => g.r.toFixed(3) + axisOf(g.d);
  if (cut) { let c = 0; for (const g of [...holes].sort((x, y) => x.r - y.r)) {
    if (seenAs(g, cut) !== 'l' || inCut.has(rk(g)) || !eq(dot(g.p, NV(cut)), dot(V[cut].cutAt, NV(cut)), 0.01) || holes.filter(h => eq(h.r, g.r) && axisOf(h.d) === axisOf(g.d) && len(sub(h.p, g.p)) > 0.01).length) continue;
    const a = uv(cut, add(g.p, mul(g.d, g.lo))), b = uv(cut, add(g.p, mul(g.d, g.hi))), horiz = Math.abs(b[0] - a[0]) > Math.abs(b[1] - a[1]), j = horiz ? 0 : 1, lo = Math.min(a[j], b[j]), hi = Math.max(a[j], b[j]), q = V[cut].q, sp = spec(g), r = major(sp) / 2 || g.r, pre = sp?.th ? sp.th : 'Ø' + num(2 * g.r), key = 'ic' + rk(g), hk = holeKey(g, sp);
    inCut.add(rk(g)); const atHi = eq(hi, q[2 * j + 1], 0.05), atLo = eq(lo, q[2 * j], 0.05), x = { txt: pre, hk }, end = atHi || !atLo ? hi : lo;
    if (horiz) lin(cut, atLo && !atHi ? 'l' : 'r', [end, a[1] - r], [end, a[1] + r], key, '', atHi || atLo ? x : { ...x, inside: lo + (hi - lo) * (0.5 + 0.12 * c++) }); else lin(cut, atHi ? 't' : 'b', [a[0] - r, atHi ? hi : lo], [a[0] + r, atHi ? hi : lo], key, '', x);
  } }
  /* delikler: daire göründüğü yerde kılavuz çizgisiyle */
  for (const k of ['front', 'top', 'side']) {
    if (!V[k]) continue; const list = holes.filter(g => seenAs(g, k) === 'o'), by = {}, shown = (o, r) => V[k].c.vis.some(c => c.r && eq(c.r, r) && hyp(c.o[0] - o[0], c.o[1] - o[1]) < 0.01);
    for (const g of list) { const o = uv(k, g.p); if (list.some(h => h !== g && h.r < g.r - 1e-3 && spec(h)?.kind === 'cbore' && eq(spec(h).cd / 2, g.r) && hyp(uv(k, h.p)[0] - o[0], uv(k, h.p)[1] - o[1]) < 1e-3)) continue; (by[[g.r.toFixed(3), spec(g) ? [spec(g).kind, spec(g).th, spec(g).through ? 't' : spec(g).depth].join() : ''].join('|')] ||= []).push({ g, o }); }
    for (const [key, all] of Object.entries(by)) {
      const at = all.filter((h, i) => all.findIndex(q => hyp(q.o[0] - h.o[0], q.o[1] - h.o[1]) < 1e-3) === i), g = at[0].g, sp = spec(g), n = at.length > 1 ? `${at.length}×` : '', q = V[k].q, id = `del${k}${key}`, big = sp?.kind === 'cbore' || sp?.kind === 'csink' ? sp.cd / 2 : 0;
      const vis = at.filter(h => shown(h.o, g.r) || (big && shown(h.o, big))), whole = sp && !sp.through && g.hi - g.lo > sp.depth - (sp.kind === 'cbore' ? sp.ch : big ? (big - g.r) / Math.tan((sp.ca || 90) * Math.PI / 360) : 0) - 0.02;
      if (!inCut.has(rk(g)) && !D.some(d => d.hole === rk(g) + key)) {
        const L = [n + (sp?.th || 'Ø' + num(2 * g.r)) + (whole ? ` ↧${num(sp.depth)}` : '')]; if (sp?.kind === 'cbore') L.push(`⌴ Ø${num(sp.cd)} ↧${num(sp.ch)}`); if (sp?.kind === 'csink') L.push(`⌵ Ø${num(sp.cd)} × ${num(sp.ca || 90)}°`);
        const best = [...(vis.length ? vis : at)].sort((a, b) => (b.o[0] + b.o[1]) - (a.o[0] + a.o[1]))[0]; if (rings.some(r => r.k === k && r.pos.some(p => hyp(p[0] - best.o[0], p[1] - best.o[1]) < 0.01))) L.push('eşit aralıklı');
        D.push({ id, v: k, t: 'lead', o: best.o, r: vis.length && big ? big : major(sp) / 2 || g.r, L, ang: 0.85, hole: rk(g) + key, hk: holeKey(g, sp) });
      }
      /* yerleri */
      const free = at.filter(h => !rings.some(r => r.k === k && r.pos.some(p => hyp(p[0] - h.o[0], p[1] - h.o[1]) < 0.01)) && !outer.some(w => seenAs(w, k) === 'o' && hyp(uv(k, w.p)[0] - h.o[0], uv(k, w.p)[1] - h.o[1]) < 0.01));
      for (const [i, side] of [[0, k === 'top' ? 'b' : 't'], [1, 'r']]) {
        const ps = uniq(free.map(h => h.o[i])); if (!ps.length || ps.length > 7) continue; const lo = q[2 * i], hi = q[2 * i + 1], symm = eq(ps[0] - lo, hi - ps[ps.length - 1], 0.01), base = side === 't' ? q[3] : side === 'b' ? q[2] : q[1], P = t => (i ? [base, t] : [t, base]), run = symm ? ps : [lo, ...ps];
        for (let z = 0; z + 1 < run.length; z++) { const tag = `yer${k}${i}:${run[z].toFixed(2)}-${run[z + 1].toFixed(2)}`; if (!D.some(d => d.id === tag)) lin(k, side, P(run[z]), P(run[z + 1]), tag); }
      }
    }
    /* kanallar: karşılıklı iki yarım silindir */
    const half = R.filter(g => g.hole && !g.full && g.turn > 0.45 && g.turn < 0.55 && seenAs(g, k) === 'o'), used = new Set();
    half.forEach((g, i) => { if (used.has(i)) return; const o = uv(k, g.p); let b = -1, dd = Infinity; half.forEach((h, j) => { if (j <= i || used.has(j) || !eq(h.r, g.r)) return; const p = uv(k, h.p), d = hyp(p[0] - o[0], p[1] - o[1]); if (d > 1e-3 && d < dd) { dd = d; b = j; } }); if (b < 0) return;
      const p = uv(k, half[b].p), ax = eq(p[1], o[1], 0.01) ? 0 : eq(p[0], o[0], 0.01) ? 1 : -1; used.add(i); used.add(b); if (ax < 0 || !V[k].c.vis.some(c => c.t === 'a' && eq(c.r, g.r) && hyp(c.o[0] - o[0], c.o[1] - o[1]) < 0.01)) return;
      const lo = Math.min(o[ax], p[ax]) - g.r, hi = Math.max(o[ax], p[ax]) + g.r, q = V[k].q, side = ax ? 'r' : k === 'top' ? 'b' : 't', base = side === 'r' ? q[1] : side === 'b' ? q[2] : q[3], P = t => (ax ? [base, t] : [t, base]), W = z => (ax ? [o[0] + z * g.r, lo - 5 / s] : [lo - 5 / s, o[1] + z * g.r]);
      lin(k, side, P(lo), P(hi), `kanalb${k}${i}`); if (!eq(lo - q[2 * ax], q[2 * ax + 1] - hi, 0.01)) lin(k, side, P(q[2 * ax]), P(lo), `kanaly${k}${i}`); lin(k, ax ? 'b' : 'l', W(-1), W(1), `kanalg${k}${i}`, '', { inside: lo - 5 / s }); });
  }
  for (const r of rings) D.push({ id: `halka${r.k}${r.r.toFixed(2)}`, v: r.k, t: 'lead', o: r.o, r: r.r, L: ['Ø' + num(2 * r.r)], ang: 2.35 });
  /* dik görünen dış daireler (başka yerde ölçülmediyse) */
  for (const g of outer) { const key = 'cap' + g.r.toFixed(3) + axisOf(g.d) + g.p.map(v => v.toFixed(1)).join(); if (done.has(key)) continue; const k = ['front', 'top', 'side'].find(q => V[q] && seenAs(g, q) === 'o'); if (k) { done.add(key); D.push({ id: key, v: k, t: 'lead', o: uv(k, g.p), r: g.r, L: ['Ø' + num(2 * g.r)], ang: 0.6 }); } }
  /* radyüs ve pahlar */
  for (const fe of part.features) {
    if (fe.off || !['fillet', 'chamfer'].includes(fe.type)) continue; const n = fe.edges.length > 1 ? `${fe.edges.length}×` : '';
    for (const k of ['front', 'top', 'side']) {
      if (!V[k]) continue; let hit = null;
      if (fe.type === 'fillet') hit = V[k].c.vis.filter(c => c.t === 'a' && eq(c.r, fe.r)).sort((a, b) => (b.m[0] + b.m[1]) - (a.m[0] + a.m[1]))[0]; else hit = V[k].c.vis.filter(c => c.t === 'l' && (eq(Math.abs(c.a[0] - c.b[0]), fe.d) && eq(Math.abs(c.a[1] - c.b[1]), fe.d * Math.tan((fe.ang || 45) * Math.PI / 180)) || eq(Math.abs(c.a[1] - c.b[1]), fe.d) && eq(Math.abs(c.a[0] - c.b[0]), fe.d * Math.tan((fe.ang || 45) * Math.PI / 180)))).sort((a, b) => (b.a[0] + b.a[1]) - (a.a[0] + a.a[1]))[0];
      if (!hit) continue; const p = hit.m || [(hit.a[0] + hit.b[0]) / 2, (hit.a[1] + hit.b[1]) / 2], q = V[k].q, c = [(q[0] + q[1]) / 2, (q[2] + q[3]) / 2]; let u = hit.o ? [p[0] - hit.o[0], p[1] - hit.o[1]] : [Math.sign(p[0] - c[0]) || 1, Math.sign(p[1] - c[1]) || 1]; const h = hyp(...u);
      D.push({ id: `${fe.id}k`, v: k, t: 'note', p, u: [u[0] / h, u[1] / h], L: [n + (fe.type === 'fillet' ? 'R' + num(fe.r) : `${n ? ' ' : ''}${num(fe.d)}×${num(fe.ang || 45)}°`)] }); break;
    }
  }
  return D;
}

/** Görünen çizgilerin uç noktaları (dairede dört uç) */
const ends = L => L.flatMap(c => (c.t === 'l' ? [c.a, c.b] : c.t === 'a' ? [c.a, c.b] : c.r ? [[c.o[0] - c.r, c.o[1]], [c.o[0] + c.r, c.o[1]], [c.o[0], c.o[1] - c.r], [c.o[0], c.o[1] + c.r]] : c.a ? [c.a, c.b] : []));

/** Elle eklenen ölçü ya da işaret hâlâ bir çizginin üstünde mi? Parça ya da görünüş değişince yeri kaybolabilir. */
export function attached(vis, d) {
  const off = (p, q) => { const x = q.b[0] - q.a[0], y = q.b[1] - q.a[1], h = hyp(x, y) || 1, t = ((p[0] - q.a[0]) * x + (p[1] - q.a[1]) * y) / h; return { u: [x / h, y / h], n: Math.abs((p[0] - q.a[0]) * y - (p[1] - q.a[1]) * x) / h, in: t > -0.01 && t < h + 0.01 }; };
  if (d.d) return vis.some(q => { if (q.t !== 'l') return false; const z = off(d.p, q); return z.n < 0.01 && z.in && Math.abs(z.u[0] * d.d[1] - z.u[1] * d.d[0]) < 1e-4; }); // yüzey işareti
  if (d.t !== 'lin') return vis.some(q => q.r && eq(q.r, d.r, 0.01) && hyp(q.o[0] - d.o[0], q.o[1] - d.o[1]) < 0.01);
  const h = hyp(d.b[0] - d.a[0], d.b[1] - d.a[1]) || 1, w = [(d.b[0] - d.a[0]) / h, (d.b[1] - d.a[1]) / h], ok = p => vis.some(q => { if (q.t === 'l') { const z = off(p, q); return z.n < 0.01 && (z.in || Math.abs(z.u[0] * w[0] + z.u[1] * w[1]) < 1e-4); } return q.r && (hyp(q.o[0] - p[0], q.o[1] - p[1]) < 0.01 || eq(hyp(q.o[0] - p[0], q.o[1] - p[1]), q.r, 0.01)); }); return ok(d.a) && ok(d.b);
}

/** ab doğru parçası l'yi kesiyor mu */
function cross(a, b, l) { const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]); return o(a, b, l[0]) * o(a, b, l[1]) < 0 && o(l[0], l[1], a) * o(l[0], l[1], b) < 0; }

/** Aynı kenardaki doğrusal ölçüleri sıralara dizer: kısa olan içeride, uzun olan dışarıda. */
export function layout(dims, V, s, blocks = []) { // blocks: yüzey işaretlerinin kutuları; kılavuz çizgili yazılar onların yerine konmaz
  const G = {}; for (const d of dims) if (d.t === 'lin' && d.inside === undefined && d.off === undefined) (G[d.v + d.side] ||= []).push(d);
  for (const list of Object.values(G)) {
    const i = 'bt'.includes(list[0].side) ? 0 : 1, rows = []; for (const d of list) { d.lo = Math.min(d.a[i], d.b[i]) * s; d.hi = Math.max(d.a[i], d.b[i]) * s; const tw = textWidth(d.txt, 3.5) + 1.5, w = d.hi - d.lo; d.x0 = d.lo; d.x1 = d.hi; if (w < tw + 1) d.x1 = d.hi + tw + 3; if (w < 8) d.x0 = d.lo - 4; }
    for (const d of list.sort((a, b) => (a.hi - a.lo) - (b.hi - b.lo))) { let r = 0; for (;; r++) { const row = rows[r] || (rows[r] = []); if (row.every(q => d.x0 >= q.x1 - 0.2 || d.x1 <= q.x0 + 0.2) && !rows.slice(r + 1).some(z => z.some(q => q.lo > d.lo - 0.1 && q.hi < d.hi + 0.1))) { row.push(d); break; } } d.row = r; }
    for (const d of list) d.out = 9 + 7.5 * d.row;
  }
  /* kılavuz çizgili yazıları çakıştırmadan köşelere dağıt */
  for (const k in V) {
    const v = V[k], used = [...blocks], legs = [], walls = dims.filter(d => d.v === k && d.t === 'lin' && d.out).map(d => ('bt'.includes(d.side) ? [[v.at(d.a)[0], d.side === 'b' ? v.y + v.h + d.out : v.y - d.out], [v.at(d.b)[0], d.side === 'b' ? v.y + v.h + d.out : v.y - d.out]] : [[d.side === 'l' ? v.x - d.out : v.x + v.w + d.out, v.at(d.a)[1]], [d.side === 'l' ? v.x - d.out : v.x + v.w + d.out, v.at(d.b)[1]]])), L = dims.filter(d => d.v === k && d.t !== 'lin'), pad = (side, w = k) => dims.filter(d => d.v === w && d.t === 'lin' && d.side === side && d.out).reduce((a, d) => Math.max(a, d.out + 3), 0);
    for (const d of L) {
      const w = Math.max(...d.L.map(t => textWidth(t, 3.5))) + 2, c = v.at(d.t === 'note' ? d.p : d.o), cand = [], r = (d.r || 0) * s;
      for (const a of d.t === 'note' ? [Math.atan2(d.u[1], d.u[0]), 0.8, 2.3, -0.8, -2.3] : d.span ? [d.ang, 0.5, 0.3, 0.7, 0.1, 0.9].map((z, i) => (i ? d.span[0] + d.span[1] * z : z)) : [d.ang, 0.85, 0.5, 1.2, 2.3, 2.65, 1.9, -0.6, -2.5, -1, -2.1]) for (const e of [9, 14, 20, 28, 38]) { const x = c[0] + Math.cos(a) * (r + e), y = c[1] - Math.sin(a) * (r + e), right = Math.cos(a) >= 0; cand.push({ x, y, right, box: [right ? x : x - w - 3, y - 5.4, right ? x + w + 3 : x, y + 1.6 + (d.L.length - 1) * 5.7] }); }
      const mid = Math.hypot(v.w, v.h) / 2, cost = q => { const [a, b, x, y] = q.box; let z = Math.hypot(q.x - c[0], q.y - c[1]) * 0.6; for (const u of used) if (a < u[2] && x > u[0] && b < u[3] && y > u[1]) z += 200; const inX = Math.min(x, v.x + v.w) - Math.max(a, v.x), inY = Math.min(y, v.y + v.h) - Math.max(b, v.y); if (inX > 0 && inY > 0) z += 25 + inX * inY * 0.25; const pt = pad('t'), pr = pad('r'), pb = pad('b'), pl = pad('l'); if (pt && b < v.y && y > v.y - pt && a < v.x + v.w && x > v.x) z += 90; if (pb && y > v.y + v.h && b < v.y + v.h + pb && a < v.x + v.w && x > v.x) z += 90; if (pr && x > v.x + v.w && a < v.x + v.w + pr && b < v.y + v.h && y > v.y) z += 90; if (pl && a < v.x && x > v.x - pl && b < v.y + v.h && y > v.y) z += 90; for (const o in V) if (o !== k) { const g = V[o]; if (a < g.x + g.w + 4 + pad('r', o) && x > g.x - 4 - pad('l', o) && b < g.y + g.h + 3 + pad('b', o) && y > g.y - 4 - pad('t', o)) z += 150; } if (a < 21 || b < 11) z += 400; for (const l of walls) if (cross(c, [q.x, q.y], l)) z += 45; for (const l of legs) if (cross(c, [q.x, q.y], l)) z += 60; return z; };
      const q = cand.map(z => [cost(z), z]).sort((a, b) => a[0] - b[0])[0][1]; d.end = [q.x, q.y]; d.right = q.right; used.push(q.box); legs.push([c, [q.x, q.y]]);
    }
  }
}

/* ---------- ölçü çizimi ---------- */
function rich(t, x, y, h, { text, pen }, id) { // ⌴ ⌵ ↧ simgeleri çizgiyle çizilir
  let X = x; for (const part of t.split(/([⌴⌵↧])/)) {
    if (part === '⌴') { pen([[X + 0.5, y - 2.4], [X + 0.5, y - 0.3], [X + 4, y - 0.3], [X + 4, y - 2.4]], 0.3, { id }); X += 4.8; } else if (part === '⌵') { pen([[X + 0.4, y - 2.8], [X + 2.2, y - 0.2], [X + 4, y - 2.8]], 0.3, { id }); X += 4.8; }
    else if (part === '↧') { pen([[X + 0.6, y - 3.2], [X + 3.6, y - 3.2]], 0.3, { id }); pen([[X + 2.1, y - 3.2], [X + 2.1, y - 0.6]], 0.3, { id }); arrow(pen, [X + 2.1, y], [0, 1], 1.7, id); X += 4.4; } else if (part) X += text(part, X, y, h, { id });
  } return X - x;
}
const richW = (t, h) => t.split(/([⌴⌵↧])/).reduce((a, q) => a + (q === '↧' ? 4.4 : '⌴⌵'.includes(q) && q ? 4.8 : textWidth(q, h)), 0);

/** Ölçüyü çizer; dokunma alanını döndürür. */
export function drawDim(d, v, s, G, mv) {
  const { pen, text } = G, H = 3.5, id = d.id, TH = 0.18;
  if (d.t === 'lin') {
    let A = v.at(d.a), B = v.at(d.b), u, n, a, b;
    if (d.side === 'free') { const h = hyp(B[0] - A[0], B[1] - A[1]); u = [(B[0] - A[0]) / h, (B[1] - A[1]) / h]; if (u[0] < -1e-6 || (Math.abs(u[0]) < 1e-6 && u[1] > 0)) { u = [-u[0], -u[1]]; [A, B] = [B, A]; } n = [u[1], -u[0]]; const o = d.off + mv[0] * n[0] + mv[1] * n[1]; a = [A[0] + n[0] * o, A[1] + n[1] * o]; b = [B[0] + n[0] * o, B[1] + n[1] * o]; }
    else if ('bt'.includes(d.side)) { if (A[0] > B[0]) [A, B] = [B, A]; u = [1, 0]; n = [0, -1]; const y = d.pos ? d.pos[1] : d.inside !== undefined ? v.at([0, d.inside])[1] : d.side === 'b' ? v.y + v.h + d.out : v.y - d.out; a = [A[0], y + mv[1]]; b = [B[0], y + mv[1]]; }
    else { if (A[1] < B[1]) [A, B] = [B, A]; u = [0, -1]; n = [-1, 0]; const x = d.pos ? d.pos[0] : d.inside !== undefined ? v.at([d.inside, 0])[0] : d.side === 'l' ? v.x - d.out : v.x + v.w + d.out; a = [x + mv[0], A[1]]; b = [x + mv[0], B[1]]; }
    const w = hyp(b[0] - a[0], b[1] - a[1]), tw = richW(d.txt, H), out = w < 8, fit = w > tw + 1, rot = Math.atan2(-u[1], u[0]) * 180 / Math.PI;
    for (const [P, q] of [[A, a], [B, b]]) { const h = hyp(q[0] - P[0], q[1] - P[1]); if (h > 0.8) { const e = [(q[0] - P[0]) / h, (q[1] - P[1]) / h]; pen([[P[0] + e[0] * 0.6, P[1] + e[1] * 0.6], [q[0] + e[0] * 1.6, q[1] + e[1] * 1.6]], TH, { id }); } }
    const along = d.side === 'free' ? mv[0] * u[0] + mv[1] * u[1] : 'bt'.includes(d.side) ? mv[0] : -mv[1]; let gap = out ? 5 : 2; if (!fit && d.inside !== undefined) { const i = 'bt'.includes(d.side) ? 0 : 1, far = (v.q[2 * i + 1] - Math.max(d.a[i], d.b[i])) * s; if (gap + tw > far - 1 && gap < far) gap = far + 1.5; } // sığmayan yazı parçanın çizgisine binmesin, dışına çıksın
    let c = fit ? w / 2 + along : w + tw / 2 + gap + along; if (fit && d.avoid !== undefined && !along) { const q = 'bt'.includes(d.side) ? d.avoid - a[0] : a[1] - d.avoid; if (Math.abs(q - c) < tw / 2 + 1.5) c = q + tw / 2 + 2.5; } if (fit) c = Math.max(tw / 2 + 0.3, Math.min(w - tw / 2 - 0.3, c));
    const s0 = Math.min(0, out ? -5 : 0, c - tw / 2), s1 = Math.max(w, out ? w + 5 : w, c + tw / 2), at = t => [a[0] + u[0] * t, a[1] + u[1] * t]; pen([at(s0), at(s1)], TH, { id });
    const k = out ? -1 : 1; arrow(pen, a, [-u[0] * k, -u[1] * k], 3, id); arrow(pen, b, [u[0] * k, u[1] * k], 3, id);
    const m = at(c), T = [m[0] + n[0] * 0.9, m[1] + n[1] * 0.9]; if (d.inside !== undefined) pen([[-0.6, 0.4], [tw + 0.2, 0.4], [tw + 0.2, H + 0.7], [-0.6, H + 0.7]].map(([x, y]) => [T[0] + u[0] * (x - tw / 2) + n[0] * (y - 0.6), T[1] + u[1] * (x - tw / 2) + n[1] * (y - 0.6)]), 0, { f: 1, blank: 1, id });
    text(d.txt, T[0], T[1], H, { al: 0.5, rot, id }); const z = [T[0] + n[0] * 1.8, T[1] + n[1] * 1.8]; return { id, c: z, w: Math.abs(u[0]) * tw + Math.abs(n[0]) * 5 + 3, h: Math.abs(u[1]) * tw + Math.abs(n[1]) * 5 + 3 };
  }
  const E = [d.end[0] + mv[0], d.end[1] + mv[1]], tw = Math.max(...d.L.map(t => richW(t, H))) + 1; let p, u;
  if (d.t === 'lead') ({ p, u } = touch(v.at(d.o), d.r * s, E, d.span));
  else { p = v.at(d.p); const h = hyp(E[0] - p[0], E[1] - p[1]) || 1; u = [(E[0] - p[0]) / h, (E[1] - p[1]) / h]; }
  const right = E[0] >= p[0] - 0.01, x = right ? E[0] : E[0] - tw; pen([p, E, [right ? E[0] + tw : E[0] - tw, E[1]]], TH, { id }); arrow(pen, p, [-u[0], -u[1]], 3, id);
  d.L.forEach((t, i) => rich(t, x + 0.5, E[1] - 1 + i * 5.2 + (i ? 0.6 : 0), H, G, id)); const h = 5 + (d.L.length - 1) * 5.4;
  return { id, c: [x + tw / 2, E[1] - 3 + (d.L.length - 1) * 2.7], w: tw + 3, h };
}

/* ---------- yüzey işareti ---------- */
const SF = { h: 2.5, h1: 3.5, h2: 7.5 }, C60 = 1 / Math.sqrt(3); // yazı 2,5 mm iken işaretin iki kolunun yükseklikleri (ISO 1302)
/** İşaretin yerini hazırlar: üst ve sol kenarda doğrudan kenarın üstünde durur, öbürlerinde oklu çizgiye konur ki yazı ters dönmesin. */
function placeMark(q, v) {
  const txt = 'Ra ' + q.ra, x1 = SF.h1 * C60, x2 = SF.h2 * C60, xe = x2 + 0.7 + textWidth(txt, SF.h) + 0.2, m = { id: q.id, v: q.v, k: q.k, q, txt, x1, x2, xe, bw: x1 + xe + 0.8 };
  if (!q.d) return { ...m, o: q.o, r: q.r, from: v.at(q.o) };
  const N = [-q.d[1] * q.n, q.d[0] * q.n], rot = Math.atan2(-N[0], N[1]) * 180 / Math.PI + 0, P = v.at(q.p); if (rot < -46 || rot > 91) return { ...m, N, from: P };
  const ln = v.c.vis.find(c => c.t === 'l' && attached([c], q)), f = frame(P, rot), c = [f(-x1, 0.4), f(xe, 0.4), f(-x1, SF.h2), f(xe, SF.h2)]; return { ...m, N, rot, P, line: ln && [ln.a, ln.b], box: [Math.min(...c.map(p => p[0])), Math.min(...c.map(p => p[1])), Math.max(...c.map(p => p[0])), Math.max(...c.map(p => p[1]))] };
}
/** İşaretin kağıtta kapladığı yer; yeri henüz seçilmemiş oklu işarette null */
function markBox(q, v, mv = [0, 0]) { const m = placeMark(q, v); if (m.box) return m.box; if (!q.e) return null; const x = m.from[0] + q.e[0] + mv[0], y = m.from[1] + q.e[1] + mv[1], right = q.e[0] + mv[0] >= -0.01; return [right ? x : x - m.bw, y - SF.h2 - 0.7, right ? x + m.bw : x, y + 0.5]; }
const frame = (P, rot) => { const a = rot * Math.PI / 180, c = Math.cos(a), d = Math.sin(a); return (x, y) => [P[0] + c * x - d * y, P[1] - d * x - c * y]; };
function drawMark(m, v, s, { pen, text }, mv) {
  const id = m.id, sign = (P, rot) => {
    const f = frame(P, rot); pen([f(-m.x1, SF.h1), f(0, 0), f(m.x2, SF.h2), f(m.xe, SF.h2)], 0.3, { id }); if (m.k === 'bar') pen([f(-m.x1, SF.h1), f(m.x1, SF.h1)], 0.3, { id }); if (m.k === 'no') pen(curvePts({ t: 'c', o: f(0, SF.h1 * 2 / 3), r: SF.h1 / 3 }), 0.3, { id });
    const t = f(m.x2 + 0.7, SF.h2 - SF.h - 1.1); text(m.txt, t[0], t[1], SF.h, { rot, id, w: 0.25 }); return f((m.xe - m.x1) / 2, SF.h2 / 2);
  };
  if (m.box) { const c = sign(m.P, m.rot), [a, b, x, y] = m.box; return { id, c, w: x - a, h: y - b }; }
  const c = m.from, E = [c[0] + m.e[0] + mv[0], c[1] + m.e[1] + mv[1]], { p, u } = touch(c, (m.r || 0) * s, E, m.q.span);
  const right = E[0] >= p[0] - 0.01, x = right ? E[0] : E[0] - m.bw; pen([p, E, [right ? E[0] + m.x1 * 2 + 1 : x, E[1]]], 0.18, { id }); arrow(pen, p, [-u[0], -u[1]], 3, id); sign([x + m.x1 + 0.5, E[1]], 0); return { id, c: [x + m.bw / 2, E[1] - SF.h2 / 2], w: m.bw, h: SF.h2 + 2 };
}
/** İşarete boş yer arar. Kenarın üstünde: dokunulan yere en yakın, başka çizgi ve yazıya değmeyen nokta (p). Oklu işarette: okun ucundan yazının durduğu yere uzaklık (e). */
export function settle(d, q) {
  const v = d.V[q.v], s = d.s, m = placeMark(q, v), c = m.from || m.P, near = 60, seg = []; // yakındaki çizgi parçaları
  for (const g of d.list) if (g.id !== q.id) for (let i = 0; i + 1 < g.p.length; i++) { const a = g.p[i], b = g.p[i + 1]; if (Math.max(a[0], b[0]) > c[0] - near && Math.min(a[0], b[0]) < c[0] + near && Math.max(a[1], b[1]) > c[1] - near && Math.min(a[1], b[1]) < c[1] + near) seg.push([a, b, g.id || g, g.txt, g.txt || g.w > 0.34 ? 55 : 25]); }
  const words = {}; for (const g of d.list) if (g.txt && g.id && g.id !== q.id) { const B = words[g.id] ||= [1e9, 1e9, -1e9, -1e9]; for (const [x, y] of g.p) { B[0] = Math.min(B[0], x); B[1] = Math.min(B[1], y); B[2] = Math.max(B[2], x); B[3] = Math.max(B[3], y); } }
  for (const k in words) { const [a, b, x, y] = words[k]; if (x > c[0] - near && a < c[0] + near && y > c[1] - near && b < c[1] + near) for (const l of [[[a, b], [x, y]], [[a, y], [x, b]], [[a, b], [x, b]], [[a, y], [x, y]], [[a, b], [a, y]], [[x, b], [x, y]]]) seg.push([...l, k, 1, 55]); } // yazıların çevresi de dolu sayılır
  const hits = B => { const S = new Set(); let sum = 0; for (const [a, b, k, , w] of seg) { if (S.has(k) || Math.max(a[0], b[0]) < B[0] || Math.min(a[0], b[0]) > B[2] || Math.max(a[1], b[1]) < B[1] || Math.min(a[1], b[1]) > B[3]) continue; const inn = p => p[0] > B[0] && p[0] < B[2] && p[1] > B[1] && p[1] < B[3]; if (inn(a) || inn(b) || cross(a, b, [[B[0], B[1]], [B[2], B[3]]]) || cross(a, b, [[B[0], B[3]], [B[2], B[1]]])) { S.add(k); sum += w; } } return sum; };
  const F = d.frame, T = d.tbox, out = B => B[0] < F[0] + 1 || B[1] < F[1] + 1 || B[2] > F[2] - 1 || B[3] > F[3] - 1 || (B[2] > T[0] - 1 && B[3] > T[1] - 1); let best = null; const take = (z, x) => { if (!best || z < best[0] - 1e-9) best = [z, x]; };
  if (m.box) {
    if (!m.line) return {}; const [a, b] = m.line, w = hyp(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / w, (b[1] - a[1]) / w], k = Math.min(w / 2, 1 / s), t0 = Math.max(k, Math.min(w - k, (q.p[0] - a[0]) * u[0] + (q.p[1] - a[1]) * u[1]));
    for (let i = 0; i <= 45; i++) for (const z of i ? [1, -1] : [1]) { const t = t0 + z * i / s; if (t < k - 1e-9 || t > w - k + 1e-9) continue; const p = [a[0] + u[0] * t, a[1] + u[1] * t], B = placeMark({ ...q, p }, v).box; const h = hits(B); take((h ? 8 + h / 4 : 0) + (out(B) ? 500 : 0) + i, p); }
    return { p: best[1] };
  }
  const cost = (e, far, skew, at = c, x) => { // yazı başka çizgiye değmesin, kılavuz çizgisi olabildiğince az çizgi kessin, kısa olsun
    if (best && far * 0.8 + skew >= best[0]) return; const E = [at[0] + e[0], at[1] + e[1]], right = e[0] >= -0.01, B = [right ? E[0] + 0.3 : E[0] - m.bw, E[1] - SF.h2 - 0.7, right ? E[0] + m.bw : E[0] - 0.3, E[1] + 0.3], { p, u } = touch(at, (m.r || 0) * s, E, q.span), P = [p[0] + u[0] * 0.6, p[1] + u[1] * 0.6], L = new Set(); let word = 0; for (const [f, g, k, t] of seg) if (cross(P, E, [f, g])) { L.add(k); if (t) word = 25; }
    take(hits(B) + L.size * 7 + word + far * 0.8 + skew + (out(B) ? 900 : 0), x || e);
  }, deg = Math.PI / 180;
  if (m.N) { // kenar: okun ucu kenar boyunca (i), yazı dışarı doğru (n) ve yana (t) kaydırılarak denenir
    const N = [m.N[0], -m.N[1]], U = [-N[1], N[0]], ln = v.c.vis.find(z => z.t === 'l' && attached([z], q)), w = ln ? hyp(ln.b[0] - ln.a[0], ln.b[1] - ln.a[1]) : 0, d0 = ln ? [(ln.b[0] - ln.a[0]) / w, (ln.b[1] - ln.a[1]) / w] : q.d, t0 = ln ? (q.p[0] - ln.a[0]) * d0[0] + (q.p[1] - ln.a[1]) * d0[1] : 0, k = Math.min(w / 2, 1 / s);
    for (const i of [0, 2, -2, 4, -4, 6, -6, 9, -9, 13, -13]) {
      if (i && (t0 + i / s < k || t0 + i / s > w - k)) continue; const p = [q.p[0] + d0[0] * i / s, q.p[1] + d0[1] * i / s], at = v.at(p);
      for (let n = 4; n <= 46; n += n < 13 ? 0.5 : 2) for (const t of [0, 1.5, 2.5, 3.2, 4, 5, 6, 7, 8.5, 10, 12, 15, 19, 24]) for (const z of t ? [1, -1] : [1]) if (t < n * 2.2) { const e = [N[0] * n + U[0] * t * z, N[1] * n + U[1] * t * z]; cost(e, hyp(n, t), (t < 1 ? 2 : 0) + Math.abs(i) * 0.7, at, { p, e }); }
    }
    return best[1];
  }
  const a0 = -(q.ang ?? 0.8), r0 = m.r * s, D = [0, 10, 20, 30, 40, 50, 60, 75, 90, 110, 130, 150, 180];
  for (const da of D) for (const z of da ? [1, -1] : [1]) { const a = a0 + da * z * deg; if (q.span && q.span[1] < TAU - 0.01 && (((-a - q.span[0]) % TAU) + TAU) % TAU > q.span[1]) continue; for (let l = 6; l <= 46; l += l < 14 ? 1 : 2) cost([Math.cos(a) * (r0 + l), Math.sin(a) * (r0 + l)], l, da * 0.06); }
  if (!best) cost([Math.cos(a0) * (r0 + 10), Math.sin(a0) * (r0 + 10)], 10, 0);
  return { e: best[1] };
}
/** Kenarın boş yanı: kenarın iki yanına küçük bir adım atılıp bakış yönünde parçaya bakılır; hiçbir şeye rastlanmayan ya da yüzeyi daha geride kalan yan dışarısıdır. Dönüş: u'nun soluna bakan dikmenin işareti (1 ya da -1). */
export function openSide(m, v, p, u) {
  const q = VIEWS[v.k === 'side' ? 'left' : v.k], Y = viewY(q), top = v.cutAt ? dot(v.cutAt, q.n) : Infinity, e = Math.max(0.03, Math.min(0.4, hyp(v.q[1] - v.q[0], v.q[3] - v.q[2]) * 0.004)), P = []; for (let i = 0; i < m.pos.length; i += 3) { const a = [m.pos[i], m.pos[i + 1], m.pos[i + 2]]; P.push([dot(a, q.x), dot(a, Y), dot(a, q.n)]); }
  const look = w => {
    const D = [], o = (s, t) => (t[0] - s[0]) * (w[1] - s[1]) - (t[1] - s[1]) * (w[0] - s[0]); for (let i = 0; i < m.idx.length; i += 3) { const a = P[m.idx[i]], b = P[m.idx[i + 1]], c = P[m.idx[i + 2]], A = o(b, c), B = o(c, a), C = o(a, b), T = A + B + C; if (Math.abs(T) < 1e-9 || A * T < 0 || B * T < 0 || C * T < 0) continue; const d = (a[2] * A + b[2] * B + c[2] * C) / T; if (d < top - 1e-6) D.push(d); }
    if (top < Infinity && uniq(D, 1e-4).length % 2) return top; return D.length ? Math.max(...D) : -Infinity; // kesit düzleminde parçanın içindeyse yüzey düzlemin kendisidir
  }, L = look([p[0] - u[1] * e, p[1] + u[0] * e]), Z = look([p[0] + u[1] * e, p[1] - u[0] * e]); if (Math.abs(L - Z) > 1e-4) return L < Z ? 1 : -1;
  return (p[0] - (v.q[0] + v.q[1]) / 2) * -u[1] + (p[1] - (v.q[2] + v.q[3]) / 2) * u[0] >= 0 ? 1 : -1;
}

/* ---------- çıktı biçimleri ---------- */
const f3 = v => +v.toFixed(3), minW = w => Math.max(w, 0.13);
export function toSVG(d, { hot = true, sel = null } = {}) {
  const P = new Map(), key = q => q.id || '', path = p => 'M' + p.map(a => `${f3(a[0])} ${f3(a[1])}`).join('L'); for (const q of d.list) { const k = key(q); if (!P.has(k)) P.set(k, []); P.get(k).push(q); }
  const esc = t => t.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), body = (list, on) => { const G = {}; for (const q of list) (G[[q.f || 0, q.blank || 0, minW(q.w), q.d || ''].join('|')] ||= { q, p: [] }).p.push(path(q.p) + (q.f ? 'Z' : '')); return Object.values(G).sort((a, b) => (b.q.blank || 0) - (a.q.blank || 0)).map(({ q, p }) => (q.f ? `<path d="${p.join('')}" fill="${q.blank ? '#fff' : on ? '#e8450c' : '#000'}"/>` : `<path d="${p.join('')}" fill="none" stroke="${on ? '#e8450c' : '#000'}" stroke-width="${minW(q.w)}"${q.d ? ` stroke-dasharray="${q.d}"` : ''}/>`)).join(''); };
  let s = ''; for (const [k, list] of P) s += k && hot ? `<g data-id="${esc(k)}">${body(list, k === sel)}</g>` : body(list, false);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${d.W} ${d.H}" width="${d.W}mm" height="${d.H}mm" stroke-linecap="round" stroke-linejoin="round"><rect width="${d.W}" height="${d.H}" fill="#fff"/>${s}</svg>`;
}
export function toPDF(d, name) {
  const K = 72 / 25.4, n = v => +(v * K).toFixed(2), Y = v => n(d.H - v); let c = '1 J 1 j 0 0 0 RG 0 0 0 rg\n', w = -1, ds = null;
  for (const q of d.list) { if (q.f) { if (q.blank) c += '1 1 1 rg '; c += q.p.map((a, i) => `${n(a[0])} ${Y(a[1])} ${i ? 'l' : 'm'}`).join(' ') + ' f\n'; if (q.blank) c += '0 0 0 rg '; continue; } const W = minW(q.w), D = q.d ? q.d.map(n).join(' ') : ''; if (W !== w) { c += `${n(W)} w `; w = W; } if (D !== ds) { c += `[${D}] 0 d `; ds = D; } c += q.p.map((a, i) => `${n(a[0])} ${Y(a[1])} ${i ? 'l' : 'm'}`).join(' ') + ' S\n'; }
  const hex = t => '<FEFF' + [...t].map(ch => ch.charCodeAt(0).toString(16).padStart(4, '0')).join('') + '>', obj = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${n(d.W)} ${n(d.H)}] /Contents 4 0 R /Resources << >> >>`, `<< /Length ${c.length} >>\nstream\n${c}\nendstream`, `<< /Title ${hex(name)} >>`];
  let out = '%PDF-1.4\n', at = []; obj.forEach((o, i) => { at.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; }); const x = out.length; out += `xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${at.map(a => String(a).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length + 1} /Root 1 0 R /Info 5 0 R >>\nstartxref\n${x}\n%%EOF`; return out;
}
export function toCanvas(d, cv, dpi = 200) {
  const k = dpi / 25.4; cv.width = Math.round(d.W * k); cv.height = Math.round(d.H * k); const c = cv.getContext('2d'); c.fillStyle = '#fff'; c.fillRect(0, 0, cv.width, cv.height); c.scale(k, k); c.lineCap = c.lineJoin = 'round'; c.strokeStyle = '#000';
  for (const q of d.list) { c.beginPath(); q.p.forEach((a, i) => (i ? c.lineTo(...a) : c.moveTo(...a))); if (q.f) { c.fillStyle = q.blank ? '#fff' : '#000'; c.fill(); } else { c.lineWidth = minW(q.w); c.setLineDash(q.d || []); c.stroke(); } } return cv;
}
/** Kağıttaki noktaya en yakın görünüş çizgisi (elle ölçü eklemek için) */
export function nearCurve(d, x, y, tol) {
  let b = null, D = tol; for (const k in d.V) { const v = d.V[k]; for (const c of v.c.vis) { const p = curvePts(c, 0.05 / d.s).map(v.at); for (let i = 0; i + 1 < p.length; i++) { const X = p[i + 1][0] - p[i][0], Y = p[i + 1][1] - p[i][1], t = Math.max(0, Math.min(1, ((x - p[i][0]) * X + (y - p[i][1]) * Y) / (X * X + Y * Y || 1))), h = hyp(p[i][0] + X * t - x, p[i][1] + Y * t - y); if (h < D) { D = h; b = { v: k, c, p }; } } } } return b;
}
