// asmpaper.js — Montaj resmi: kesit ve üst görünüş, patlatılmış üç boyutlu resim, parça numaraları ve parça listesi
import { VIEWS, viewY, dot, sub, add, mul, len } from './geom.js';
import { SIZES, SCALES, num, rounds, curvePts, tidy, hatchLines, title, border, sectionMarks, arrow, layout, drawDim, attached, keyOf, paperDefaults } from './drawing.js';
import { strokes, textWidth } from './font.js';
import { at, rot } from './mates.js';
import { TABLES } from './hazir.js';

const hyp = Math.hypot, TAU = Math.PI * 2, eq = (a, b, e = 1e-3) => Math.abs(a - b) < e, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const asmDefaults = () => ({ ...paperDefaults(), size: 'A3', cut: 'front', hidden: false, side: false, ex: true, bal: true });
const viewOf = k => VIEWS[k === 'side' ? 'left' : k];

/** Kesme yerinin geçeceği eksen: bakış yönüne dik duran en kalın silindirin ekseni, yoksa orta */
function through(asm, axis) {
  let best = null; for (const c of asm.shown()) for (const f of asm.model(c).faces) { if (f.k !== 'cyl') continue; const d = rot(c.q, f.d); if (Math.abs(d[axis]) < 1e-6 && f.area > 1 && (!best || f.r > best.r + 1e-6)) best = { r: f.r, v: at(c, f.p)[axis] }; }
  const B = asm.M.box; return best ? best.v : (B[0][axis] + B[1][axis]) / 2;
}
/** Kağıttaki yerleşim: A görünüşler solda, B üstte yan yana; sığan en büyük ölçek */
function plan(S, n, cfg, top, side, iso) {
  const [W, H] = SIZES[cfg.size], F = { x0: 20, y0: 10, x1: W - 10, y1: H - 10 }, tb = { w: Math.min(180, W - 30), h: 36 }, rh = 6, bh = rh * (n + 1), ty = F.y1 - tb.h - bh, whole = F.x1 - F.x0, host = cfg.bal ? (cfg.ex && iso ? 'iso' : 'front') : null;
  const wide = S[0] + (side ? S[2] : 0), high = S[1] + (top ? S[2] : 0), gx = side ? 30 : 0, gy = top ? 30 : 0, pad = host === 'front' ? [40, 26, 26, 18] : [28, 14, 24, 18]; // sol, sağ, üst, alt
  const fit = (w, h) => SCALES.find(k => wide * k + gx + pad[0] + pad[1] <= w && high * k + gy + pad[2] + pad[3] <= h) || SCALES[SCALES.length - 1], sA = fit(whole - tb.w, F.y1 - F.y0), sB = fit(iso ? whole * 0.56 : whole, ty - F.y0), A = whole - tb.w > 60 && sA >= sB;
  return { W, H, F, tb, rh, bh, ty, whole, host, wide, high, gx, gy, pad, A, s: A ? sA : sB };
}
const sizeOf = asm => { const B = asm.M.box; return [0, 1, 2].map(i => B[1][i] - B[0][i]); };
export function asmWanted(asm, cfg) {
  const S = sizeOf(asm), n = asm.bom().length, top = cfg.top ?? plan(S, n, cfg, true, cfg.side, cfg.iso).s >= plan(S, n, cfg, false, cfg.side, cfg.iso).s, v = { front: { ...VIEWS.front } }; // üst görünüş resmi küçültecekse kendiliğinden konmaz
  if (top) v.top = { ...VIEWS.top }; if (cfg.side) v.side = { ...VIEWS.left }; for (const k in v) v[k].hidden = !!cfg.hidden;
  if (cfg.cut === 'front') v.front = { ...VIEWS.front, hidden: false, cut: { n: [0, 0, 1], p: [0, 0, through(asm, 2)] } }; if (cfg.cut === 'side' && v.side) v.side = { ...VIEWS.left, hidden: false, cut: { n: [-1, 0, 0], p: [through(asm, 0), 0, 0] } };
  return { main: v, iso: cfg.iso ? { ...VIEWS.iso, hidden: false } : null };
}

/* taramalar: her parçanın yönü ya da aralığı farklı */
const HATCH = [[1, 2.6], [-1, 2.6], [1, 1.7], [-1, 1.7], [1, 3.8], [-1, 3.8]], flipX = L => L.map(f => f.map(l => l.map(p => [-p[0], p[1]])));
const ball = l => { const c = l.reduce((a, p) => [a[0] + p[0] / l.length, a[1] + p[1] / l.length], [0, 0]), r = l.map(p => hyp(p[0] - c[0], p[1] - c[1])), m = Math.max(...r); return l.length > 8 && m - Math.min(...r) < m * 0.06; };
const innerPoint = loop => { const ys = loop.map(p => p[1]), y = (Math.min(...ys) + Math.max(...ys)) / 2 + 1.3e-4, xs = []; loop.forEach((a, i) => { const b = loop[(i + 1) % loop.length]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1])); }); xs.sort((p, q) => p - q); let w = -1, r = null; for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; r = [(xs[i] + xs[i + 1]) / 2, y]; } return r && { p: r, w }; };

export function composeAsm({ asm, proj, cfg, today, mass }) {
  const part = asm.D, L = asm.shown(), B = asm.M.box, S = sizeOf(asm), R = asm.bom(), rowOf = new Map(R.flatMap(r => r.ids.map(i => [i, r]))), out = [], V = {}, cut = proj.front.hatch ? 'front' : proj.side?.hatch ? 'side' : null;
  const { W, H, F, tb, rh, bh, ty, whole, host, wide, high, gx, gy, pad, A, s: s0 } = plan(S, R.length, cfg, !!proj.top, !!proj.side, !!proj.iso), s = cfg.scale || s0, span = { front: [B[0][0], B[1][0], B[0][1], B[1][1]], top: [B[0][0], B[1][0], -B[1][2], -B[0][2]], side: [B[0][2], B[1][2], B[0][1], B[1][1]] };

  /* yerleşim: görünüşler solda, üç boyutlu resim listenin üstünde; dar kağıtta ikisi yan yana üstte */
  const box = A ? [F.x0, F.y0, F.x1 - tb.w, F.y1] : [F.x0, F.y0, proj.iso ? F.x0 + whole * 0.56 : F.x1, ty], isoBox = A ? [F.x1 - tb.w, F.y0, F.x1, ty] : [F.x0 + whole * 0.56, F.y0, F.x1, ty];
  const ox = box[0] + pad[0] + Math.max(0, (box[2] - box[0] - pad[0] - pad[1] - gx - wide * s) / 2), oy = box[1] + pad[2] + Math.max(0, (box[3] - box[1] - pad[2] - pad[3] - gy - high * s) / 2);
  const place = (k, x, y) => { const q = span[k]; V[k] = { k, x: ox + x, y: oy + y, at: p => [ox + x + (p[0] - q[0]) * s, oy + y + (q[3] - p[1]) * s], q, w: (q[1] - q[0]) * s, h: (q[3] - q[2]) * s, c: tidy(proj[k]), raw: proj[k], hatch: proj[k].hatch, cutAt: proj[k].cutAt }; };
  place('front', 0, 0); if (proj.side) place('side', S[0] * s + gx, 0); if (proj.top) place('top', 0, S[1] * s + gy);

  const pen = (p, w, x = {}) => out.push({ p, w, ...x }), DASH = [3, 1.2], CHAIN = [7, 1.2, 0.6, 1.2];
  const text = (t, x, y, h, x2 = {}) => { const { lines } = strokes(t, h), w = textWidth(t, h), a = (x2.rot || 0) * Math.PI / 180, c = Math.cos(a), d = Math.sin(a), al = x2.al || 0; for (const l of lines) pen(l.map(([u, v]) => { const X = u - w * al, Y = -v; return [x + X * c + Y * d, y - X * d + Y * c]; }), x2.w || h / 11, { id: x2.id, txt: 1 }); return w; };

  /* görünüşler */
  for (const k in V) {
    const v = V[k]; for (const h of v.hatch || []) { if (/rulman/i.test(asm.part(L[h.c]).name) && h.loops.length === 1 && ball(h.loops[0])) continue; /* bilya taranmaz */ const [sg, g] = HATCH[(rowOf.get(L[h.c].id).no - 1) % HATCH.length], lines = sg > 0 ? hatchLines([h.loops], g / s) : flipX([hatchLines(flipX([h.loops]), g / s)])[0]; for (const l of lines) pen(l.map(v.at), 0.13, { cls: 'thin' }); }
    for (const c of v.c.hid) pen(curvePts(c, 0.02 / s).map(v.at), 0.25, { d: DASH }); for (const c of v.c.soft) pen(curvePts(c, 0.02 / s).map(v.at), 0.13, { cls: 'thin' }); for (const c of v.c.vis) pen(curvePts(c, 0.02 / s).map(v.at), 0.5);
    threads(k, v);
  }
  /* vida dişi: diş dibi ince çizgi */
  function threads(k, v) {
    const N = viewOf(k), Y = viewY(N), flat = p => [dot(p, N.x), dot(p, Y)];
    L.forEach((c, i) => {
      const P = asm.part(c), M = P.th && TABLES.M[P.th]; if (!M || /^Somun/.test(P.name)) return; const d = +P.th.slice(1), ax = rot(c.q, [0, 1, 0]), u = flat(ax), ul = hyp(...u), o = flat(c.t), r3 = d / 2 - 0.6134 * M[0], Lb = Math.abs(asm.model(c).box[0][1]), b = /4762/.test(P.std) ? 2 * d + 12 : Lb;
      if (ul < 1e-3) return; const e = [u[0] / ul, u[1] / ul], n = [-e[1], e[0]];
      for (const q of v.raw.vis) { if (q.c !== i || q.t !== 'l') continue; const f = p => [(p[0] - o[0]) * e[0] + (p[1] - o[1]) * e[1], (p[0] - o[0]) * n[0] + (p[1] - o[1]) * n[1]], [t0, h0] = f(q.a), [t1, h1] = f(q.b); if (!eq(Math.abs(h0), d / 2, 0.01) || !eq(h0, h1, 0.01)) continue; const lo = Math.max(Math.min(t0, t1), -Lb), hi = Math.min(Math.max(t0, t1), -Lb + b); if (hi - lo > 0.2) pen([lo, hi].map(t => v.at([o[0] + e[0] * t + n[0] * r3 * Math.sign(h0), o[1] + e[1] * t + n[1] * r3 * Math.sign(h0)])), 0.18); }
    });
  }

  /* eksen çizgileri */
  const axes = [];
  for (const k in V) {
    const v = V[k], N = viewOf(k), Y = viewY(N), flat = p => [dot(p, N.x), dot(p, Y)];
    for (const [ci, c] of L.entries()) for (const g of rounds(asm.model(c))) {
      if (!g.full) continue; const d = rot(c.q, g.d), al = Math.abs(dot(d, N.n)), P = h => at(c, add(g.p, mul(g.d, h)));
      if (al > 0.9999) { const o = flat(P(0)); if (!v.raw.vis.some(q => q.r && eq(q.r, g.r, 0.01) && hyp(q.o[0] - o[0], q.o[1] - o[1]) < 0.01)) continue; const z = axes.find(a => a.k === k && a.o && hyp(a.o[0] - o[0], a.o[1] - o[1]) < 0.01); if (z) z.r = Math.max(z.r, g.r); else axes.push({ k, o, r: g.r }); }
      else if (al < 1e-4 && (!v.hatch || eq(dot(P(0), N.n), dot(v.cutAt, N.n), 0.01))) { const a = flat(P(g.lo)), b = flat(P(g.hi)), w = hyp(b[0] - a[0], b[1] - a[1]); let u = [(b[0] - a[0]) / w, (b[1] - a[1]) / w]; if (u[0] < -1e-6 || (eq(u[0], 0, 1e-6) && u[1] < 0)) u = [-u[0], -u[1]]; const h = a[0] * -u[1] + a[1] * u[0], t = [a, b].map(p => p[0] * u[0] + p[1] * u[1]); if (!v.hatch && !v.raw.vis.some(q => q.c === ci && q.t === 'l' && [q.a, q.b].every(p => eq(Math.abs(p[0] * -u[1] + p[1] * u[0] - h), g.r, 0.02)))) continue; /* arkada kalan deliğin ekseni çizilmez */ const z = axes.find(q => q.u && q.k === k && hyp(q.u[0] - u[0], q.u[1] - u[1]) < 1e-4 && eq(q.h, h, 0.01)); if (z) { z.s = Math.min(z.s, ...t); z.e = Math.max(z.e, ...t); } else axes.push({ k, u, h, s: Math.min(...t), e: Math.max(...t) }); }
    }
  }
  for (const a of axes) { const v = V[a.k], e = 3 / s; if (a.u) { const P = t => v.at([a.u[0] * t - a.u[1] * a.h, a.u[1] * t + a.u[0] * a.h]); pen([P(a.s - e), P(a.e + e)], 0.18, { d: CHAIN }); } else { const r = a.r + (a.r * s < 5 ? 1.8 : 3) / s, sty = a.r * s < 6 ? {} : { d: CHAIN }; for (const [x, y] of [[1, 0], [0, 1]]) pen([v.at([a.o[0] - x * r, a.o[1] - y * r]), v.at([a.o[0] + x * r, a.o[1] + y * r])], 0.18, sty); } }

  /* üç boyutlu resim */
  let iso = null;
  if (proj.iso) {
    const c = [...proj.iso.vis, ...proj.iso.soft], pts = c.flatMap(q => curvePts(q, 0.1 / s)), xs = pts.map(p => p[0]), ys = pts.map(p => p[1]), a = [Math.min(...xs), Math.max(...xs)], b = [Math.min(...ys), Math.max(...ys)], m = host === 'iso' ? 20 : 8, [x0, y0, x1, y1] = isoBox;
    const k = Math.min((x1 - x0 - 2 * m) / (a[1] - a[0]), (y1 - y0 - 20) / (b[1] - b[0]), s * 1.5), mx = (x0 + x1) / 2, my = (y0 + y1) / 2 + 2, f = p => [mx + (p[0] - (a[0] + a[1]) / 2) * k, my - (p[1] - (b[0] + b[1]) / 2) * k];
    if (k > 0) { for (const q of proj.iso.soft) pen(curvePts(q, 0.03 / k).map(f), 0.13, { cls: 'thin' }); for (const q of proj.iso.vis) pen(curvePts(q, 0.03 / k).map(f), 0.35); iso = { x: f([a[0], b[1]])[0], y: f([a[0], b[1]])[1], w: (a[1] - a[0]) * k, h: (b[1] - b[0]) * k, at: f, raw: proj.iso }; }
  }

  /* ölçüler: dış ölçüler ve elle eklenenler */
  const lin = (v, side, a, b, id) => { const i = side === 'b' || side === 't' ? 0 : 1, val = Math.abs(b[i] - a[i]); return { id, v, t: 'lin', side, a, b, val, txt: num(val) }; }, q = span.front;
  const every = [lin('front', 'b', [q[0], q[2]], [q[1], q[2]], 'genelX'), lin('front', 'l', [q[0], q[2]], [q[0], q[3]], 'genelY'), ...(V.top ? [lin('top', 'l', [span.top[0], span.top[2]], [span.top[0], span.top[3]], 'genelZ')] : V.side ? [lin('side', 'b', [span.side[0], q[2]], [span.side[1], q[2]], 'genelZ')] : []), ...cfg.add.filter(d => V[d.v] && attached(V[d.v].c.vis, d)).map(({ end, ...d }) => ({ ...d }))];
  for (const d of every) { d.key = keyOf(d); d.base = d.t === 'lin' ? d.txt : d.L[0]; d.use = 'asm'; } const dims = every.filter(d => !cfg.rm.includes(d.id) && !cfg.rm.includes(`${d.v}/${d.key}`)), hot = []; layout(dims, V, s); for (const d of dims) if (d.v === 'top' && cut === 'front' && 'lr'.includes(d.side)) d.avoid = V.top.at([0, -V.front.cutAt[2]])[1]; for (const d of dims) hot.push(drawDim(d, V[d.v], s, { pen, text }, cfg.mv[d.id] || [0, 0]));
  sectionMarks({ pen, text, V, cut, proj, dims });

  /* parça numaraları */
  const h = host === 'iso' ? iso : host ? V.front : null;
  if (h) {
    const cand = new Map(R.map(r => [r.no, []])), put = (c, p, inside, w) => { const r = rowOf.get(L[c]?.id); if (r) cand.get(r.no).push({ p, inside, w }); };
    for (const z of host === 'front' ? V.front.hatch || [] : []) { const i = innerPoint(z.loops[0]); if (i && i.w * s > 1.2) put(z.c, h.at(i.p), true, 2); }
    for (const c of h.raw.vis) { const P = curvePts(c, 0.5), m = P[Math.floor(P.length / 2)], a = h.at(P[0]), b = h.at(P[P.length - 1]), p = P.length > 2 ? h.at(m) : [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; put(c.c, p, false, Math.min(1.5, hyp(b[0] - a[0], b[1] - a[1]) / 12 + (P.length > 2 ? 0.5 : 0))); }
    /* gösterme çizgisi başka parçaların üstünden geçmesin: her aday için yatay yolda kaç çizgi kesiliyor */
    const lines = h.raw.vis.map(c => curvePts(c, 0.5).map(h.at)), hits = (p, side) => { let n = 0; for (const l of lines) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i]; if ((a[1] > p[1]) !== (b[1] > p[1])) { const x = a[0] + (b[0] - a[0]) * (p[1] - a[1]) / (b[1] - a[1]); if (side < 0 ? x < p[0] - 0.4 : x > p[0] + 0.4) n++; } } return n; };
    const cx = h.x + h.w / 2, pickOne = (L, side) => L.map(c => ({ ...c, v: (side < 0 ? cx - c.p[0] : c.p[0] - cx) / Math.max(1, h.w) + c.w * 0.2 })).sort((a, b) => b.v - a.v).slice(0, 40).reduce((b, c) => { const v = c.v - Math.min(6, hits(c.p, side)) * (c.inside ? 0.12 : 0.2); return !b || v > b.v ? { ...c, v } : b; }, null);
    const items = R.map(r => ({ r, l: pickOne(cand.get(r.no), -1), g: pickOne(cand.get(r.no), 1) })).filter(i => i.l).sort((a, b) => (b.l.v - b.g.v) - (a.l.v - a.g.v)), half = Math.ceil(items.length / 2), rad = 4.3, step = 11;
    for (const [side, list] of [[-1, items.slice(0, half)], [1, items.slice(half)]]) {
      const set = list.map(i => ({ r: i.r, c: side < 0 ? i.l : i.g })).sort((a, b) => a.c.p[1] - b.c.p[1]), x = side < 0 ? h.x - (host === 'front' ? 27 : 11) : h.x + h.w + 11, lim = host === 'iso' ? [isoBox[1] + 8, isoBox[3] - 6] : [box[1] + 8, box[3] - 8]; let ys = set.map(i => i.c.p[1]);
      for (let k = 0; k < 60; k++) { for (let i = 1; i < ys.length; i++) { const g = step - (ys[i] - ys[i - 1]); if (g > 0) { ys[i] += g / 2; ys[i - 1] -= g / 2; } } ys = ys.map(y => clamp(y, ...lim)); }
      set.forEach((i, k) => { const id = 'no' + i.r.no, mv = cfg.mv[id] || [0, 0], C = [clamp(x, F.x0 + rad + 1, F.x1 - rad - 1) + mv[0], ys[k] + mv[1]], p = i.c.p, w = hyp(p[0] - C[0], p[1] - C[1]) || 1, u = [(p[0] - C[0]) / w, (p[1] - C[1]) / w]; pen([[C[0] + u[0] * rad, C[1] + u[1] * rad], p], 0.18, { id }); if (i.c.inside) pen(curvePts({ t: 'c', o: p, r: 0.55 }), 0, { f: 1, id }); else arrow(pen, p, u, 2.6, id); pen(curvePts({ t: 'c', o: C, r: rad }), 0.3, { id }); text(String(i.r.no), C[0], C[1] + 1.75, 3.5, { al: 0.5, id, w: 0.38 }); hot.push({ id, c: C, w: rad * 2, h: rad * 2 }); });
    }
  }

  /* çerçeve, antet, parça listesi */
  border(pen, F); title({ pen, text, F, tb, part, cfg: { ...cfg, ra: '' }, mat: { name: 'Listeye bak', rho: 1 }, today, m: { volume: mass * 1e6 }, s, some: false, head: 'Montaj adı' });
  const x0 = F.x1 - tb.w, k = tb.w / 180, X = v => x0 + v * k, yb = F.y1 - tb.h, cols = [0, 11, 24, 98, 140, 180], cell = (i, t, y, o = {}) => { const h0 = o.h || 3.2, w = textWidth(t, h0), room = (cols[i + 1] - cols[i]) * k - 2.4, z = Math.min(h0, h0 * room / (w || 1)); text(t, i < 2 ? X((cols[i] + cols[i + 1]) / 2) : X(cols[i]) + 1.4, y - 1.6, z, { al: i < 2 ? 0.5 : 0, w: o.w }); };
  for (let i = 0; i <= R.length + 1; i++) pen([[x0, yb - i * rh], [F.x1, yb - i * rh]], i === 1 || i === R.length + 1 ? 0.5 : 0.18); for (const c of cols) pen([[X(c), yb], [X(c), yb - bh]], c === 0 || c === 180 ? 0.5 : 0.18);
  ['No', 'Adet', 'Parça', 'Standart', 'Malzeme'].forEach((t, i) => cell(i, t, yb, { h: 2.5 })); R.forEach((r, i) => { const y = yb - (i + 1) * rh; cell(0, String(r.no), y, { w: 0.36 }); cell(1, String(r.n), y); cell(2, r.name, y); if (r.std) cell(3, r.std, y); if (r.mat) cell(4, r.mat, y); });
  return { list: out, W, H, s, V, hot, dims, keys: every.map(d => `${d.v}/${d.key}`), cut, frame: [F.x0, F.y0, F.x1, F.y1], tbox: [x0, yb - bh], marks: [], balloons: R.length };
}
