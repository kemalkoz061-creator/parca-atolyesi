// sketcher.js — 2B çizim ekranı: parmakla/fareyle çizme, yakalama, ölçü etiketleri, sürükleme
import { Pen, ptsOf, remove, merge, isDim, measure, radius } from './sketchmodel.js';
import { solve, analyze, addsInfo } from './solver.js';
import { findRegions, toPolygon } from './profile.js';

export const fmt = (v, d = 3) => { const s = (Math.abs(v) < 5e-7 ? 0 : v).toFixed(d); return (s.includes('.') ? s.replace(/\.?0+$/, '') : s).replace('.', ',').replace(/^-0$/, '0'); };
const TAU = Math.PI * 2, hyp = Math.hypot;
const CO = { grid: 'rgba(255,255,255,.05)', grid2: 'rgba(255,255,255,.13)', ax: 'rgba(255,255,255,.42)', free: '#a9bbff', full: '#ffffff', sel: '#ff8a4c', aux: '#8996e6', ref: 'rgba(190,200,255,.5)', fill: 'rgba(214,222,255,.17)', dim: '#dfe5ff', snap: '#ffd35c' };
const STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100, 200, 500, 1000];

export class Sketcher {
  constructor(cv, api) {
    Object.assign(this, { cv, api, ctx: cv.getContext('2d'), on: false, tool: 'select', sel: [], pts: [], ptr: new Map(), opt: { center: true, n: 6 }, labels: [], hist: [], hi: 0 });
    const ev = (n, f) => cv.addEventListener(n, e => this.on && f.call(this, e));
    ev('pointerdown', this.down); ev('pointermove', this.move); ev('pointerup', this.up); ev('pointercancel', this.cancel);
    ev('pointerleave', e => { if (!this.ptr.size) { this.hover = null; this.draw(); } });
    ev('wheel', e => { e.preventDefault(); this.api.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.offsetX, e.offsetY); });
    ev('dblclick', () => { this.pts = []; this.draw(); });
  }
  open(sk, refs) {
    Object.assign(this, { sk, refs, sel: [], pts: [], hover: null, on: true, hist: [JSON.stringify(sk)], hi: 0 });
    this.setTool(Object.values(sk.e).some(e => !e.ax) ? 'select' : 'rect'); this.refresh();
  }
  close() { this.on = false; this.pts = []; this.ctx.clearRect(0, 0, this.cv.width, this.cv.height); }
  setTool(t) { if (t !== 'select' && !(t === 'rel' && ['select', 'rel'].includes(this.tool))) this.sel = []; this.tool = t; this.pts = []; this.hover = null; // elle seçilenler İlişki'ye taşınır, yeni çizilen çizgi taşınmaz
    this.api.onTool(t); this.changed(false); }

  /* ---------- geçmiş ---------- */
  push() { const j = JSON.stringify(this.sk); if (j === this.hist[this.hi]) return; this.hist = [...this.hist.slice(0, this.hi + 1), j].slice(-120); this.hi = this.hist.length - 1; }
  step(d) {
    if (this.pts.length && d < 0) { this.pts = []; this.draw(); return; }
    const j = this.hist[this.hi + d]; if (!j) return;
    this.hi += d; const o = JSON.parse(j); for (const q of ['n', 'p', 'e', 'k', 'g']) this.sk[q] = o[q];
    this.sel = []; this.pts = []; this.refresh(); this.api.onChange();
  }
  canUndo() { return this.hi > 0 || this.pts.length > 0; }
  canRedo() { return this.hi < this.hist.length - 1; }
  /** Değişiklikten sonra: kaydet, durumu güncelle, çiz. */
  changed(save = true) { if (!this.sk) return; if (save) this.push(); this.refresh(); this.api.onChange(); }
  refresh() { this.state = analyze(this.sk); this.reg = findRegions(this.sk); this.draw(); }
  removeSel() { if (!this.sel.length) return; remove(this.sk, this.sel); this.sel = []; this.changed(); }
  toggleAux() { for (const i of this.sel) { const e = this.sk.e[i]; if (e && !e.ax) { if (e.c) delete e.c; else e.c = 1; } } this.changed(); }
  mergeSel() { const [a, b] = this.sel; merge(this.sk, a, b); this.sel = []; solve(this.sk); this.changed(); }

  /* ---------- koordinatlar ---------- */
  get V() { return this.api.view(); }
  sx(x) { const v = this.V; return v.cx + (x - v.u) * v.s; }
  sy(y) { const v = this.V; return v.cy - (y - v.v) * v.s; }
  wx(e) { const v = this.V; return [(e.offsetX - v.cx) / v.s + v.u, -(e.offsetY - v.cy) / v.s + v.v]; }
  get grid() { const s = this.V.s; return STEPS.find(k => k * s >= 13) || 1000; }

  /** İmleci en anlamlı yere yapıştırır: nokta, orta nokta, çizgi üstü, eksen, hiza, ızgara. */
  snap(q) {
    const { sk } = this, s = this.V.s, tol = (this.touch ? 22 : 11) / s, last = this.pts[this.pts.length - 1];
    let b = null, d = tol; const near = (x, y, r) => { const h = hyp(x - q[0], y - q[1]); if (h < d) { d = h; b = { x, y, ...r }; } };
    for (const id in sk.p) if (id !== 'px' && id !== 'py') near(sk.p[id].x, sk.p[id].y, { k: 'p', id });
    if (b) return this.align(b, last, s, true);
    for (const r of this.refs?.pts || []) near(r[0], r[1], { k: 'ref' });
    if (b) return b;
    d = tol * 0.7;
    for (const id in sk.e) { const e = sk.e[id]; if (e.t === 'l' && !e.ax) { const a = sk.p[e.a], c = sk.p[e.b]; near((a.x + c.x) / 2, (a.y + c.y) / 2, { k: 'mid', e: id }); } }
    if (b) return b;
    const g = this.grid, r = v => Math.round(v / g) * g, out = { x: r(q[0]), y: r(q[1]), k: 'grid' };
    if (last && this.tool === 'line') {
      const dx = q[0] - last.x, dy = q[1] - last.y;
      if (Math.abs(dy) < Math.max(Math.abs(dx) * 0.06, 6 / s)) { out.y = last.y; out.al = 'h'; } else if (Math.abs(dx) < Math.max(Math.abs(dy) * 0.06, 6 / s)) { out.x = last.x; out.al = 'v'; }
    }
    // Başka bir noktayla aynı hizaya gelince kılavuz çizgisi
    for (const id in sk.p) {
      if (id === 'px' || id === 'py') continue; const p = sk.p[id];
      if (out.al !== 'v' && Math.abs(p.x - q[0]) < 5 / s) { out.x = p.x; out.gx = p; } if (out.al !== 'h' && Math.abs(p.y - q[1]) < 5 / s) { out.y = p.y; out.gy = p; }
    }
    if (out.al) return out;
    d = tol * 0.55;
    for (const id in sk.e) {
      const e = sk.e[id];
      if (e.t === 'l') { const a = sk.p[e.a], c = sk.p[e.b], X = c.x - a.x, Y = c.y - a.y, L = X * X + Y * Y || 1; let t = ((q[0] - a.x) * X + (q[1] - a.y) * Y) / L; if (!e.ax) t = Math.max(0, Math.min(1, t)); else { const w = r(e.a && id === 'ex' ? q[0] : q[1]); t = w; } near(a.x + X * t, a.y + Y * t, { k: 'on', e: id }); }
      else { const o = sk.p[e.o], R = radius(sk, id), h = hyp(q[0] - o.x, q[1] - o.y) || 1; near(o.x + (q[0] - o.x) * R / h, o.y + (q[1] - o.y) * R / h, { k: 'on', e: id }); }
    }
    return b || out;
  }
  align(b, last, s) { if (last && this.tool === 'line') { if (Math.abs(b.y - last.y) < 1e-6) b.al = 'h'; else if (Math.abs(b.x - last.x) < 1e-6) b.al = 'v'; } return b; }
  /** Yakalanan yerden gerçek nokta üretir; gerekirse ilişkisini de kurar. */
  point(sn) {
    if (sn.id && this.sk.p[sn.id]) return sn.id;
    const P = new Pen(this.sk), id = P.pt(sn.x, sn.y);
    if (sn.k === 'mid') P.rel({ t: 'mid', p: id, e: sn.e });
    else if (sn.k === 'on') P.rel({ t: this.sk.e[sn.e].t === 'l' ? 'pl' : 'pc', p: id, e: sn.e });
    else if (sn.k === 'ref') P.rel({ t: 'fx', p: id, x: sn.x, y: sn.y });
    return sn.id = id;
  }

  /* ---------- dokunma ve fare ---------- */
  down(e) {
    e.preventDefault(); this.cv.setPointerCapture(e.pointerId); this.touch = e.pointerType !== 'mouse';
    this.ptr.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (this.ptr.size === 2) { if (this.press?.fresh) this.pts.pop(); this.endDrag(); this.press = null; this.hover = null; const [a, b] = [...this.ptr.values()]; this.pin = { d: hyp(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; return; }
    if (this.ptr.size > 2) return;
    const q = this.wx(e); this.press = { x: e.offsetX, y: e.offsetY, q, last: q, moved: false, add: e.shiftKey || e.ctrlKey || e.metaKey };
    if (e.button === 1 || e.button === 2) { this.press.pan = true; return; }
    if (['select', 'dim', 'rel'].includes(this.tool)) Object.assign(this.press, this.hit(e.offsetX, e.offsetY));
    else { const sn = this.snap(q); if (!this.pts.length) { this.pts.push(sn); this.press.fresh = true; } this.hover = sn; }
    this.draw();
  }
  move(e) {
    if (this.ptr.has(e.pointerId)) this.ptr.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (this.pin && this.ptr.size >= 2) {
      const [a, b] = [...this.ptr.values()], d = hyp(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      this.api.pan(m[0] - this.pin.m[0], m[1] - this.pin.m[1]); this.api.zoom(d / (this.pin.d || 1), m[0], m[1]); this.pin = { d, m }; return;
    }
    const P = this.press, q = this.wx(e);
    if (!P) { if (!this.touch && !['select', 'dim', 'rel'].includes(this.tool)) { this.hover = this.snap(q); this.draw(); } else if (!this.touch) { const h = this.hit(e.offsetX, e.offsetY), id = h.k || h.p || h.e; if (id !== this.over) { this.over = id; this.cv.style.cursor = id ? 'pointer' : ''; this.draw(); } } return; }
    if (!P.moved && hyp(e.offsetX - P.x, e.offsetY - P.y) < (this.touch ? 9 : 4)) return;
    P.moved = true;
    if (P.pan) { this.api.pan(e.offsetX - (P.lx ?? P.x), e.offsetY - (P.ly ?? P.y)); P.lx = e.offsetX; P.ly = e.offsetY; return; }
    if (['select', 'dim', 'rel'].includes(this.tool)) this.drag(q, P);
    else { this.hover = this.snap(q); this.draw(); }
  }
  drag(q, P) {
    const { sk } = this, dx = q[0] - P.last[0], dy = q[1] - P.last[1];
    if (P.k) { const c = sk.k[P.k], m = this.anchor(c); c.l = [q[0] - m[0], q[1] - m[1]]; P.dirty = true; this.draw(); return; }
    let D = null;
    if (P.p && !sk.p[P.p].f) { const sn = this.snapDrag(q, P.p); D = { p: P.p, x: sn[0], y: sn[1] }; }
    else if (P.e && !sk.e[P.e].ax) {
      const e = sk.e[P.e];
      if (e.t === 'c') { const g = this.grid / 2; D = { p: P.e, r: Math.max(g / 4, Math.round(hyp(q[0] - sk.p[e.o].x, q[1] - sk.p[e.o].y) / g) * g) }; }
      else { D = ptsOf(e).filter(i => !sk.p[i].f).map(p => ({ p, x: sk.p[p].x + dx, y: sk.p[p].y + dy })); P.last = q; }
    } else { P.pan = true; return; }
    if (solve(sk, D)) { P.dirty = true; this.reg = findRegions(sk); this.draw(); this.api.onDrag(); }
  }
  snapDrag(q, id) { const g = this.grid, s = this.V.s; for (const i in this.sk.p) if (i !== id && i !== 'px' && i !== 'py') { const p = this.sk.p[i]; if (hyp(p.x - q[0], p.y - q[1]) < 10 / s) { this.over = i; return [p.x, p.y]; } } return [Math.round(q[0] / g) * g, Math.round(q[1] / g) * g]; }
  endDrag() { if (this.press?.dirty) { this.changed(); } }
  up(e) {
    this.ptr.delete(e.pointerId);
    if (this.pin) { if (this.ptr.size < 2) this.pin = null; this.press = null; return; }
    const P = this.press; this.press = null; if (!P) return;
    if (['select', 'dim', 'rel'].includes(this.tool)) {
      if (P.moved) { if (P.dirty) this.changed(); return; }
      const id = P.k || P.p || P.e; if (P.pan && !id) { this.sel = []; this.changed(false); return; }
      if (!id) this.sel = [];
      else if (P.k) this.sel = [P.k];
      else if (this.tool !== 'select' || P.add) { const base = this.sel.filter(i => !this.sk.k[i]); this.sel = base.includes(id) ? base.filter(i => i !== id) : [...base, id].slice(this.tool === 'dim' ? -2 : -6); }
      else this.sel = this.sel.length === 1 && this.sel[0] === id ? [] : [id];
      this.changed(false); if (this.sel.length) this.api.onPick(this.tool === 'dim' || !!P.k); return;
    }
    const sn = this.snap(this.wx(e));
    if (P.fresh && !P.moved) { this.hover = this.touch ? null : sn; this.draw(); this.api.onChange(); return; } // ilk nokta kondu
    this.commit(sn); if (this.touch) this.hover = null; this.draw();
  }
  cancel(e) { this.ptr.delete(e.pointerId); this.pin = null; this.press = null; }

  commit(sn) {
    const a = this.pts[0], b = this.pts[this.pts.length - 1], { sk } = this, P = new Pen(sk), T = this.tool, w = hyp(sn.x - b.x, sn.y - b.y);
    if (w * this.V.s < 3) { if (T === 'line') { this.pts = []; this.api.onChange(); } return; }
    let made = null;
    if (T === 'line') {
      const p = this.point(b), q = this.point(sn); if (p === q) return;
      made = P.line(p, q, null, this.opt.aux);
      if (sn.al) { const c = { t: sn.al, e: made }; if (addsInfo(sk, c)) P.rel(c); }
      const deg = Object.values(sk.e).filter(e => !e.ax && ptsOf(e).includes(q)).length;
      this.pts = deg > 1 ? [] : [{ x: sk.p[q].x, y: sk.p[q].y, k: 'p', id: q }];
    } else if (T === 'rect') {
      if (Math.abs(sn.x - a.x) * this.V.s < 3 || Math.abs(sn.y - a.y) * this.V.s < 3) return;
      if (this.opt.center) { const o = a.k === 'grid' ? null : this.point(a), X = Math.abs(sn.x - a.x), Y = Math.abs(sn.y - a.y); made = P.rect(a.x - X, a.y - Y, a.x + X, a.y + Y, { center: o }).l[0]; }
      else {
        const lo = a.x < sn.x, up = a.y < sn.y, one = (s, isA) => (s.k === 'grid' ? null : isA ? this.point(s) : this.point(s));
        const x0 = Math.min(a.x, sn.x), x1 = Math.max(a.x, sn.x), y0 = Math.min(a.y, sn.y), y1 = Math.max(a.y, sn.y);
        const opt = lo === up ? { a: one(lo ? a : sn), c: one(lo ? sn : a) } : {};
        made = P.rect(x0, y0, x1, y1, opt).l[0];
      }
      this.pts = [];
    } else if (T === 'circle') {
      const g = this.grid / 2, r = sn.k === 'p' || sn.k === 'ref' ? w : Math.max(g, Math.round(w / g) * g), o = this.point(a);
      made = P.circle(o, r, null, this.opt.aux); if (sn.k === 'p' && sn.id !== o) P.rel({ t: 'pc', p: sn.id, e: made }); this.pts = [];
    } else if (T === 'slot') { const o = this.point(a), q = this.point(sn), g = this.grid; made = P.slot(o, q, Math.max(g, Math.round(w * 0.35 / g) * g)).l1; if (Math.abs(sn.y - a.y) < 1e-6) P.rel({ t: 'h', a: o, b: q }); else if (Math.abs(sn.x - a.x) < 1e-6) P.rel({ t: 'v', a: o, b: q }); this.pts = []; }
    else if (T === 'poly') { const g = this.grid / 2, h = P.poly(this.point(a), Math.max(g, Math.round(w / g) * g), this.opt.n); P.rel({ t: 'h', e: h.l[0] }); made = h.l[0]; this.pts = []; }
    else if (T === 'arc') {
      if (this.pts.length < 2) { this.pts.push(sn); return; }
      const A = arcBy(this.pts[0], this.pts[1], sn); if (!A) return;
      const p = this.point(this.pts[0]), q = this.point(this.pts[1]), o = P.pt(...A.o); made = P.arc(o, A.ccw ? p : q, A.ccw ? q : p); this.pts = [];
    }
    solve(sk); this.sel = made ? [made] : []; this.changed(); this.api.onDrawn(T);
  }

  /** Ekran noktasının altında ne var: ölçü etiketi, nokta ya da çizgi */
  hit(x, y) {
    const { sk } = this, t = this.touch ? 20 : 9;
    for (const l of this.labels) if (Math.abs(x - l.x) < l.w / 2 + (this.touch ? 8 : 3) && Math.abs(y - l.y) < l.h / 2 + (this.touch ? 9 : 3)) return { k: l.k };
    let id = null, d = t * 0.8;
    for (const i in sk.p) if (i !== 'px' && i !== 'py') { const h = hyp(this.sx(sk.p[i].x) - x, this.sy(sk.p[i].y) - y); if (h < d) { d = h; id = i; } }
    if (id) return { p: id };
    d = t; const q = this.wx({ offsetX: x, offsetY: y }), s = this.V.s;
    for (const i in sk.e) { const e = sk.e[i], h = this.distTo(e, i, q) * s + (e.ax ? 4 : 0); if (h < d) { d = h; id = i; } }
    return id ? { e: id } : { pan: true };
  }
  distTo(e, id, q) {
    const p = i => this.sk.p[i];
    if (e.t === 'l') { const a = p(e.a), b = p(e.b), X = b.x - a.x, Y = b.y - a.y; let t = ((q[0] - a.x) * X + (q[1] - a.y) * Y) / (X * X + Y * Y || 1); if (!e.ax) t = Math.max(0, Math.min(1, t)); return hyp(a.x + X * t - q[0], a.y + Y * t - q[1]); }
    const o = p(e.o), r = radius(this.sk, id), h = Math.abs(hyp(q[0] - o.x, q[1] - o.y) - r);
    if (e.t === 'c') return h;
    const a = p(e.a), b = p(e.b), s = Math.atan2(a.y - o.y, a.x - o.x), w = (((Math.atan2(b.y - o.y, b.x - o.x) - s) % TAU) + TAU) % TAU, t = (((Math.atan2(q[1] - o.y, q[0] - o.x) - s) % TAU) + TAU) % TAU;
    return t <= w ? h : Math.min(hyp(a.x - q[0], a.y - q[1]), hyp(b.x - q[0], b.y - q[1]));
  }

  /* ---------- çizim ---------- */
  draw() { if (this.raf || !this.on) return; this.raf = requestAnimationFrame(() => { this.raf = 0; if (this.on) this.paint(); }); }
  paint() {
    const { ctx: c, cv, sk } = this, dpr = cv.width / (cv.clientWidth || 1), W = cv.clientWidth, H = cv.clientHeight, v = this.V;
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
    const X = x => v.cx + (x - v.u) * v.s, Y = y => v.cy - (y - v.v) * v.s; this.X = X; this.Y = Y;
    // ızgara
    const g = this.grid, x0 = (0 - v.cx) / v.s + v.u, x1 = (W - v.cx) / v.s + v.u, y0 = -(H - v.cy) / v.s + v.v, y1 = v.cy / v.s + v.v, big = STEPS[STEPS.indexOf(g) + (String(g).includes('2') ? 2 : 3)] || g * 10;
    for (const [st, col] of [[g, CO.grid], [big, CO.grid2]]) { c.beginPath(); for (let i = Math.ceil(x0 / st); i * st <= x1; i++) { const p = Math.round(X(i * st)) + 0.5; c.moveTo(p, 0); c.lineTo(p, H); } for (let i = Math.ceil(y0 / st); i * st <= y1; i++) { const p = Math.round(Y(i * st)) + 0.5; c.moveTo(0, p); c.lineTo(W, p); } c.strokeStyle = col; c.lineWidth = 1; c.stroke(); }
    // eksenler
    for (const [id, a, b] of [['ex', [0, Y(0)], [W, Y(0)]], ['ey', [X(0), 0], [X(0), H]]]) { c.beginPath(); c.moveTo(...a); c.lineTo(...b); const s = this.sel.includes(id); c.setLineDash(s ? [] : [14, 4, 3, 4]); c.strokeStyle = s ? CO.sel : this.over === id ? '#fff' : CO.ax; c.lineWidth = s ? 2 : 1; c.stroke(); } c.setLineDash([]);
    // parçanın bu düzlemdeki kenarları
    c.strokeStyle = CO.ref; c.lineWidth = 1.2; for (const l of this.refs?.lines || []) { c.beginPath(); l.forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.stroke(); }
    // kapalı alanlar
    c.beginPath(); for (const r of this.reg.regions) for (const l of [r.outer, ...r.holes]) { toPolygon(l).forEach((p, i) => (i ? c.lineTo(X(p[0]), Y(p[1])) : c.moveTo(X(p[0]), Y(p[1])))); c.closePath(); } c.fillStyle = CO.fill; c.fill('evenodd');
    // şekiller
    const F = this.state.fixed;
    for (const id in sk.e) { const e = sk.e[id]; if (e.ax) continue; const s = this.sel.includes(id) || (e.g && this.sel.some(i => sk.e[i]?.g === e.g)); this.stroke(e, s ? CO.sel : this.over === id ? '#fff' : e.c ? CO.aux : F.has(id) ? CO.full : CO.free, s ? 3 : e.c ? 1.3 : 2.2, e.c); }
    for (const id in sk.p) { if (id === 'px' || id === 'py') continue; const p = sk.p[id], s = this.sel.includes(id), r = s || this.over === id ? 5 : 3; c.beginPath(); c.arc(X(p.x), Y(p.y), id === 'p0' ? r + 1.5 : r, 0, TAU); if (id === 'p0') { c.strokeStyle = s ? CO.sel : '#fff'; c.lineWidth = 1.6; c.stroke(); c.beginPath(); c.arc(X(0), Y(0), 1.6, 0, TAU); } c.fillStyle = s ? CO.sel : F.has(id) ? CO.full : CO.free; c.fill(); }
    // ölçüler
    this.labels = []; c.font = '600 13px Barlow, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const k in sk.k) if (isDim(sk.k[k])) this.dimension(k, sk.k[k]);
    this.preview(); if (this.touch && this.press && !this.pin && !this.press.pan && (this.pts.length || this.press.p)) this.loupe(dpr, W);
  }
  path(e) {
    const { ctx: c, sk, X, Y } = this, p = i => sk.p[i]; c.beginPath();
    if (e.t === 'l') { c.moveTo(X(p(e.a).x), Y(p(e.a).y)); c.lineTo(X(p(e.b).x), Y(p(e.b).y)); }
    else if (e.t === 'c') c.arc(X(p(e.o).x), Y(p(e.o).y), e.r * this.V.s, 0, TAU);
    else { const o = p(e.o), a = p(e.a), b = p(e.b); c.arc(X(o.x), Y(o.y), hyp(a.x - o.x, a.y - o.y) * this.V.s, -Math.atan2(a.y - o.y, a.x - o.x), -Math.atan2(b.y - o.y, b.x - o.x), true); }
  }
  stroke(e, col, w, dash) { const c = this.ctx; this.path(e); c.setLineDash(dash ? [9, 5] : []); c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.stroke(); c.setLineDash([]); }

  /** Ölçü etiketinin varsayılan konumunun ölçüldüğü merkez */
  anchor(c) {
    const p = i => this.sk.p[i], m = (a, b) => [(a.x + b.x) / 2, (a.y + b.y) / 2];
    if (c.a) return m(p(c.a), p(c.b)); if (c.t === 'dl') { const e = this.sk.e[c.e]; return [p(c.p).x, p(c.p).y].map((q, i) => (q + this.foot(c.p, e)[i]) / 2); }
    const e = this.sk.e[c.e]; if (e.t !== 'l') return [p(e.o).x, p(e.o).y];
    if (c.t === 'ang') { const f = this.sk.e[c.f], a = p(e.a), b = p(e.b), d = p(f.a), g = p(f.b), k = (b.x - a.x) * (g.y - d.y) - (b.y - a.y) * (g.x - d.x), t = ((d.x - a.x) * (g.y - d.y) - (d.y - a.y) * (g.x - d.x)) / k; return Number.isFinite(t) ? [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t] : m(a, b); }
    return [p(e.a).x, p(e.a).y];
  }
  foot(pid, e) { const p = this.sk.p[pid], a = this.sk.p[e.a], b = this.sk.p[e.b], X = b.x - a.x, Y = b.y - a.y, t = ((p.x - a.x) * X + (p.y - a.y) * Y) / (X * X + Y * Y || 1); return [a.x + X * t, a.y + Y * t]; }
  centroid() { let x = 0, y = 0, n = 0; for (const i in this.sk.p) if (i !== 'px' && i !== 'py') { x += this.sk.p[i].x; y += this.sk.p[i].y; n++; } return [x / n, y / n]; }
  dimension(k, d) {
    const { ctx: c, sk, X, Y } = this, s = this.V.s, sel = this.sel.includes(k), col = sel ? CO.sel : this.over === k ? '#fff' : CO.dim, p = i => sk.p[i], A = this.anchor(d);
    c.strokeStyle = col; c.fillStyle = col; c.lineWidth = 1;
    const line = (a, b) => { c.beginPath(); c.moveTo(X(a[0]), Y(a[1])); c.lineTo(X(b[0]), Y(b[1])); c.stroke(); };
    const tip = (at, dir) => { const x = X(at[0]), y = Y(at[1]), a = Math.atan2(-dir[1], dir[0]); c.beginPath(); c.moveTo(x, y); for (const q of [0.3, -0.3]) c.lineTo(x - 10 * Math.cos(a + q), y - 10 * Math.sin(a + q)); c.closePath(); c.fill(); };
    let L, txt = fmt(d.v);
    if (['d', 'dx', 'dy', 'dl'].includes(d.t)) {
      const P = d.t === 'dl' ? [p(d.p).x, p(d.p).y] : [p(d.a).x, p(d.a).y], Q = d.t === 'dl' ? this.foot(d.p, sk.e[d.e]) : [p(d.b).x, p(d.b).y];
      let u = d.t === 'dx' ? [1, 0] : d.t === 'dy' ? [0, 1] : [Q[0] - P[0], Q[1] - P[1]]; const h = hyp(...u) || 1; u = [u[0] / h, u[1] / h]; const n = [-u[1], u[0]];
      if (!d.l) { const g = this.centroid(), side = (A[0] - g[0]) * n[0] + (A[1] - g[1]) * n[1] < -1e-9 ? -1 : 1, far = d.t === 'dx' || d.t === 'dy' ? 40 : 26; L = [A[0] + n[0] * side * far / s, A[1] + n[1] * side * far / s]; } else L = [A[0] + d.l[0], A[1] + d.l[1]];
      const on = z => { const t = (z[0] - L[0]) * u[0] + (z[1] - L[1]) * u[1]; return [L[0] + u[0] * t, L[1] + u[1] * t]; }, a = on(P), b = on(Q), w = hyp(a[0] - b[0], a[1] - b[1]) * s;
      c.globalAlpha = 0.6; for (const [f, t] of [[P, a], [Q, b]]) { const z = hyp(t[0] - f[0], t[1] - f[1]); if (z * s > 6) line([f[0] + (t[0] - f[0]) * 4 / s / z, f[1] + (t[1] - f[1]) * 4 / s / z], [t[0] + (t[0] - f[0]) * 5 / s / z, t[1] + (t[1] - f[1]) * 5 / s / z]); } c.globalAlpha = 1;
      const dir = [(b[0] - a[0]) / (hyp(b[0] - a[0], b[1] - a[1]) || 1), (b[1] - a[1]) / (hyp(b[0] - a[0], b[1] - a[1]) || 1)], out = w < 34;
      const tl = (L[0] - a[0]) * dir[0] + (L[1] - a[1]) * dir[1], len = w / s, e0 = Math.min(0, tl, out ? -16 / s : 0), e1 = Math.max(len, tl, out ? len + 16 / s : 0);
      line([a[0] + dir[0] * e0, a[1] + dir[1] * e0], [a[0] + dir[0] * e1, a[1] + dir[1] * e1]); const m = out ? 1 : -1; tip(a, [dir[0] * m, dir[1] * m]); tip(b, [-dir[0] * m, -dir[1] * m]);
    } else if (d.t === 'dd' || d.t === 'r') {
      const e = sk.e[d.e], o = [p(e.o).x, p(e.o).y], R = radius(sk, d.e); if (d.l) L = [o[0] + d.l[0], o[1] + d.l[1]]; else { let t = 0.8; if (e.t === 'a') { const a = p(e.a), b = p(e.b), q0 = Math.atan2(a.y - o[1], a.x - o[0]); t = q0 + ((((Math.atan2(b.y - o[1], b.x - o[0]) - q0) % TAU) + TAU) % TAU) / 2; } L = [o[0] + (R + 26 / s) * Math.cos(t), o[1] + (R + 26 / s) * Math.sin(t)]; }
      const h = hyp(L[0] - o[0], L[1] - o[1]) || 1, u = [(L[0] - o[0]) / h, (L[1] - o[1]) / h], rim = [o[0] + u[0] * R, o[1] + u[1] * R];
      line(d.t === 'dd' && h < R ? [o[0] - u[0] * R, o[1] - u[1] * R] : h < R ? o : rim, h < R ? rim : L); tip(rim, h < R ? u : [-u[0], -u[1]]); if (d.t === 'dd' && h < R) tip([o[0] - u[0] * R, o[1] - u[1] * R], [-u[0], -u[1]]);
      txt = (d.t === 'dd' ? 'Ø' : 'R') + txt;
    } else {
      const e = sk.e[d.e], t0 = Math.atan2(p(e.b).y - p(e.a).y, p(e.b).x - p(e.a).x), base = d.t === 'ax' ? 0 : t0, end = d.t === 'ax' ? t0 : base + d.v * Math.PI / 180, mid = (base + end) / 2;
      L = d.l ? [A[0] + d.l[0], A[1] + d.l[1]] : [A[0] + 46 / s * Math.cos(mid), A[1] + 46 / s * Math.sin(mid)]; const R = hyp(L[0] - A[0], L[1] - A[1]);
      c.beginPath(); c.arc(X(A[0]), Y(A[1]), R * s, -base, -end, end > base); c.stroke(); if (d.t === 'ax') { c.globalAlpha = 0.6; line(A, [A[0] + R * 1.2, A[1]]); c.globalAlpha = 1; } txt += '°';
    }
    const w = c.measureText(txt).width + 12, x = X(L[0]), y = Y(L[1]); c.fillStyle = sel ? CO.sel : '#1c2570'; c.beginPath(); c.roundRect(x - w / 2, y - 11, w, 22, 4); c.fill(); c.strokeStyle = sel ? CO.sel : 'rgba(223,229,255,.35)'; c.stroke(); c.fillStyle = sel ? '#1b1e24' : '#fff'; c.fillText(txt, x, y + 0.5);
    this.labels.push({ k, x, y, w, h: 22 });
  }
  /** Çizilmekte olan şeklin önizlemesi ve anlık ölçüsü */
  preview() {
    const { ctx: c, hover: h, X, Y, tool: T } = this, a = this.pts[0], b = this.pts[this.pts.length - 1]; let txt = '';
    if (a) { c.fillStyle = CO.snap; for (const q of this.pts) { c.beginPath(); c.arc(X(q.x), Y(q.y), 4.5, 0, TAU); c.fill(); } }
    if (!h) return;
    c.strokeStyle = 'rgba(255,211,92,.55)'; c.lineWidth = 1; c.setLineDash([3, 4]);
    for (const q of [h.gx, h.gy]) if (q) { c.beginPath(); c.moveTo(X(q.x), Y(q.y)); c.lineTo(X(h.x), Y(h.y)); c.stroke(); } c.setLineDash([]);
    if (a && a !== h) {
      c.strokeStyle = CO.snap; c.lineWidth = 2; c.beginPath(); const w = hyp(h.x - b.x, h.y - b.y), g = this.grid / 2, R = h.k === 'p' ? w : Math.max(g, Math.round(w / g) * g);
      if (T === 'line' || (T === 'arc' && this.pts.length === 1)) { c.moveTo(X(b.x), Y(b.y)); c.lineTo(X(h.x), Y(h.y)); txt = fmt(w, 2); }
      else if (T === 'rect') { const m = this.opt.center ? 2 : 1, x = m === 2 ? 2 * a.x - h.x : a.x, y = m === 2 ? 2 * a.y - h.y : a.y; c.rect(X(x), Y(y), X(h.x) - X(x), Y(h.y) - Y(y)); txt = `${fmt(Math.abs(h.x - x), 2)} × ${fmt(Math.abs(h.y - y), 2)}`; }
      else if (T === 'circle') { c.arc(X(a.x), Y(a.y), R * this.V.s, 0, TAU); txt = 'Ø' + fmt(2 * R, 2); }
      else if (T === 'slot') { c.lineCap = 'round'; c.moveTo(X(a.x), Y(a.y)); c.lineTo(X(h.x), Y(h.y)); c.save(); c.globalAlpha = 0.35; c.lineWidth = Math.max(4, w * 0.35 * this.V.s); c.stroke(); c.restore(); txt = fmt(w, 2); }
      else if (T === 'poly') { const n = this.opt.n, r = R / Math.cos(Math.PI / n); for (let i = 0; i <= n; i++) { const t = -Math.PI / 2 - Math.PI / n + i * TAU / n; c[i ? 'lineTo' : 'moveTo'](X(a.x + r * Math.cos(t)), Y(a.y + r * Math.sin(t))); } txt = fmt(2 * R, 2); }
      else if (T === 'arc') { const A = arcBy(a, b, h); if (A) { c.arc(X(A.o[0]), Y(A.o[1]), A.r * this.V.s, -A.s, -A.e, A.ccw); txt = 'R' + fmt(A.r, 2); } }
      c.stroke();
    }
    c.strokeStyle = CO.snap; c.lineWidth = 1.5; const x = X(h.x), y = Y(h.y);
    c.beginPath(); if (h.k === 'p' || h.k === 'ref') c.rect(x - 6, y - 6, 12, 12); else if (h.k === 'mid') { c.moveTo(x, y - 7); c.lineTo(x + 7, y + 5); c.lineTo(x - 7, y + 5); c.closePath(); } else if (h.k === 'on') { c.moveTo(x - 6, y - 6); c.lineTo(x + 6, y + 6); c.moveTo(x + 6, y - 6); c.lineTo(x - 6, y + 6); } else { c.moveTo(x - 7, y); c.lineTo(x + 7, y); c.moveTo(x, y - 7); c.lineTo(x, y + 7); } c.stroke();
    if (h.al) txt += h.al === 'h' ? '  yatay' : '  dikey';
    if (txt) { c.font = '600 14px Barlow, system-ui, sans-serif'; const w = c.measureText(txt).width + 14, up = this.touch ? 62 : 28, tx = Math.min(Math.max(x, w / 2 + 6), this.cv.clientWidth - w / 2 - 6), ty = Math.max(16, y - up); c.fillStyle = CO.snap; c.beginPath(); c.roundRect(tx - w / 2, ty - 12, w, 24, 4); c.fill(); c.fillStyle = '#1b1e24'; c.fillText(txt, tx, ty + 0.5); }
  }
  /** Parmağın altını gösteren büyüteç */
  loupe(dpr, W) {
    const { ctx: c } = this, q = [...this.ptr.values()][0]; if (!q) return;
    const R = 54, left = q[0] > W / 2, cx = left ? R + 14 : W - R - 14, cy = R + 14 + this.api.topInset(), z = 2, r = R / z;
    c.save(); c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.fillStyle = '#1b2370'; c.fill(); c.clip();
    c.drawImage(this.cv, (q[0] - r) * dpr, (q[1] - r) * dpr, 2 * r * dpr, 2 * r * dpr, cx - R, cy - R, 2 * R, 2 * R); c.restore();
    c.beginPath(); c.arc(cx, cy, R, 0, TAU); c.strokeStyle = CO.snap; c.lineWidth = 2; c.stroke();
  }
}

/** Üç noktadan geçen yay */
function arcBy(a, b, m) {
  const d = 2 * (a.x * (b.y - m.y) + b.x * (m.y - a.y) + m.x * (a.y - b.y)); if (Math.abs(d) < 1e-6) return null;
  const A = a.x ** 2 + a.y ** 2, B = b.x ** 2 + b.y ** 2, M = m.x ** 2 + m.y ** 2;
  const o = [(A * (b.y - m.y) + B * (m.y - a.y) + M * (a.y - b.y)) / d, (A * (m.x - b.x) + B * (a.x - m.x) + M * (b.x - a.x)) / d];
  const t = p => Math.atan2(p.y - o[1], p.x - o[0]), n = v => ((v % TAU) + TAU) % TAU, s = t(a), e = t(b);
  return { o, r: hyp(a.x - o[0], a.y - o[1]), s, e, ccw: n(t(m) - s) < n(e - s) };
}
