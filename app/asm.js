// asm.js — Montaj: parça ekleme, birbirine oturtma, sürükleyerek oynatma, deliklere çoğaltma, patlatma, girişim denetimi, parça listesi
// Montaj kaydı: {kind:'asm', comps:[{id, pid, name, q, t, fix, off, col}], mates:[{id, t, a:{c, f|e, g}, b, v, flip}], lib:{pid:{name, mat, features, n, std, port, at}}}
import { esc, icon, fmt, num, seg, pick, act, toast, dialog, closeDialog, saveFile } from './ui.js';
import { add, sub, mul, dot, len, unit } from './geom.js';
import { Solver, at, rot, matrix, mix, qaxis, qmul, qnorm, mate, options, MATES } from './mates.js';
import { KINDS, ready } from './hazir.js';

export const TINTS = ['#d2d7dc', '#9fb9dc', '#dfc98a', '#a9cba3', '#e0a688', '#bdb3e4', '#8fc9cf', '#e3b9c8'];
const STD = '#b9bdc2', rgb = h => { const v = parseInt(h.slice(1), 16), f = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return [f(v >> 16), f((v >> 8) & 255), f(v & 255)]; };
const hash = s => { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };
const clone = o => JSON.parse(JSON.stringify(o)), still = matchMedia('(prefers-reduced-motion: reduce)');
/** Seçilen yüzeyin ya da kenarın oturtmada kullanılan geometrisi (parçanın kendi eksenlerinde) */
export function shapeOf(m, q) {
  if (q.t === 'f') { const f = m.faces[q.i]; return f.k === 'plane' ? { k: 'plane', p: f.c, n: f.n } : f.k === 'sph' ? { k: 'point', p: f.p } : f.d ? { k: 'axis', p: f.p, d: f.d, ...(f.k === 'cyl' ? { r: f.r } : {}) } : null; }
  const e = m.edges[q.i]; if (e.k === 'line') return { k: 'axis', p: e.mid, d: unit(sub(e.p1, e.p0)) }; if (e.k !== 'circle') return null;
  const pl = e.f.map(i => m.faces[i]).find(f => f.k === 'plane' && Math.abs(dot(f.n, e.d)) > 0.999); return { k: 'rim', p: e.c, d: pl ? pl.n : e.d, r: e.r };
}

export class Assembly {
  /** api: {S, viewer, engine, store, MATS, panel, tools, tree, commit, mine, refOf, seek, uid, blobs, openDoc, samples, overlayOff} */
  constructor(api) { Object.assign(this, { api, S: api.S, V: api.viewer, mesh: new Map(), have: new Set(), gen: -1, sel: [], md: null, ex: 0, done: new Set(), bad: new Set() }); }
  get D() { return this.S.part; }
  comp(id) { return this.D.comps.find(c => c.id === id); }
  part(c) { return this.D.lib[c.pid]; }
  key(pid) { const L = this.D.lib[pid]; if (L.keyOf !== L.features) { Object.defineProperty(L, 'keyOf', { value: L.features, configurable: true, writable: true }); Object.defineProperty(L, 'keyIs', { value: hash(JSON.stringify(L.features)), configurable: true, writable: true }); } return L.keyIs; }
  model(c) { return this.mesh.get(this.key(c.pid)); }
  nid(p) { return p + this.D.n++; }
  reset() { this.M = null; this.sel = []; this.md = null; this.ex = 0; this.clash = null; this.done = new Set(); this.bad = new Set(); }

  /* ---------- hesaplama ve görüntü ---------- */
  /** Gereken parçaları çekirdekte kur; kernel: yalnızca ağ değil, şeklin kendisi de gerekli */
  async ensure(kernel = false) {
    const { engine, blobs } = this.api; if (this.gen !== engine.gen) { this.have.clear(); this.gen = engine.gen; }
    for (const pid of new Set(this.D.comps.map(c => c.pid))) {
      const k = this.key(pid), L = this.D.lib[pid]; if (this.mesh.has(k) && (!kernel || this.have.has(k))) continue;
      await blobs(L.features); const r = await engine.call('hold', { key: k, features: L.features }); this.have.add(k); this.mesh.set(k, r.model); if (!r.model) toast(`${L.name} boş ya da hatalı. Parçayı açıp düzelt.`);
    }
  }
  async refresh(first) {
    const D = this.D; try { await this.ensure(); } catch (e) { console.error(e); toast('Montajdaki bir parça kurulamadı. Parçayı açıp kontrol et.'); } if (D !== this.D) return false;
    this.solveNow(); this.merge(); if (first) this.sel = []; this.api.tree(); this.api.tools(); this.panel(); return true;
  }
  shown() { return this.D.comps.filter(c => !c.off && this.model(c)); }
  merge() {
    const L = this.shown(), sum = f => L.reduce((n, c) => n + f(this.model(c)), 0), M = { pos: new Float32Array(sum(m => m.pos.length)), nor: new Float32Array(sum(m => m.pos.length)), col: new Float32Array(sum(m => m.pos.length)), idx: new Uint32Array(sum(m => m.idx.length)), line: new Float32Array(sum(m => m.line.length)), faces: [], edges: [], asm: true };
    this.slot = new Map(); let v = 0, i = 0, l = 0;
    for (const c of L) {
      const m = this.model(c), b = v / 3, k = l / 3, [r, g, u] = rgb(this.tint(c)); this.slot.set(c.id, { v, l, m }); for (let q = 0; q < m.idx.length; q++) M.idx[i + q] = m.idx[q] + b; for (let q = 0; q < m.pos.length; q += 3) { M.col[v + q] = r; M.col[v + q + 1] = g; M.col[v + q + 2] = u; }
      m.faces.forEach((f, j) => M.faces.push({ start: i + f.start, count: f.count, k: f.k, c: c.id, j })); m.edges.forEach((e, j) => M.edges.push({ start: k + e.start, count: e.count, smooth: e.smooth, k: e.k, c: c.id, j })); v += m.pos.length; i += m.idx.length; l += m.line.length;
    }
    this.M = M; for (const c of L) this.place(c.id); this.bounds(); const S = this.S; S.model = L.length ? M : null; M.volume = L.reduce((s, c) => s + this.model(c).volume, 0); this.V.setModel(S.model); if (S.sec) this.api.section(); this.mark();
  }
  tint(c) { const L = this.part(c); return c.col || (L.std ? STD : TINTS[[...new Set(this.D.comps.filter(q => !this.part(q).std).map(q => q.pid))].indexOf(c.pid) % TINTS.length]); }
  pose(c) { const o = this.ex && this.off?.get(c.id); return o ? { q: c.q, t: add(c.t, mul(o, this.ex)) } : c; }
  /** Parçanın noktalarını bulunduğu yere taşı */
  place(id) {
    const s = this.slot.get(id); if (!s) return; const R = matrix(this.pose(this.comp(id))), { pos, nor, line } = this.M, put = (A, B, o, w) => { for (let q = 0; q < A.length; q += 3) { const x = A[q], y = A[q + 1], z = A[q + 2]; B[o + q] = R[0] * x + R[1] * y + R[2] * z + R[3] * w; B[o + q + 1] = R[4] * x + R[5] * y + R[6] * z + R[7] * w; B[o + q + 2] = R[8] * x + R[9] * y + R[10] * z + R[11] * w; } };
    put(s.m.pos, pos, s.v, 1); put(s.m.nor, nor, s.v, 0); put(s.m.line, line, s.l, 1);
  }
  bounds() { const p = this.M.pos, a = [Infinity, Infinity, Infinity], b = [-Infinity, -Infinity, -Infinity]; for (let i = 0; i < p.length; i += 3) for (let k = 0; k < 3; k++) { const v = p[i + k]; if (v < a[k]) a[k] = v; if (v > b[k]) b[k] = v; } this.M.box = p.length ? [a, b] : null; }
  redraw(ids) { for (const id of ids || this.slot.keys()) this.place(id); this.V.sync(); }

  /* ---------- birleştirmeleri çözme ---------- */
  geom(r) { const c = this.comp(r.c), m = c && this.model(c); if (m && (r.f || r.e)) { const i = this.api.seek(r.f || r.e, m); if (i >= 0) { const g = shapeOf(m, { t: r.f ? 'f' : 'e', i }); if (g) r.g = g; } else r.lost = 1; } return r.g; }
  solver(extra = [], only = null) {
    const C = this.D.comps.map(c => { const b = this.model(c)?.box || [[-5, -5, -5], [5, 5, 5]]; return { id: c.id, q: c.q, t: c.t, fix: only ? !only.has(c.id) : !!c.fix, c: mul(add(b[0], b[1]), 0.5), R: len(sub(b[1], b[0])) / 2 }; });
    return new Solver(C, [...this.D.mates.filter(m => !m.off), ...extra].filter(m => this.comp(m.a.c) && this.comp(m.b.c)).map(m => ({ ...m, a: { c: m.a.c, g: this.geom(m.a) }, b: { c: m.b.c, g: this.geom(m.b) } })));
  }
  take(S) { for (const q of S.C) { const c = this.comp(q.id); c.q = q.q.map(v => +v.toFixed(12)); c.t = q.t.map(v => +v.toFixed(9)); } }
  /** Bütün birleştirmeleri sağla; sağlanamayanları işaretle */
  solveNow() {
    const S = this.solver(), E = (q, m) => Math.max(...q.err(m, q.C[q.ix.get(m.a.c)], q.C[q.ix.get(m.b.c)]).map(Math.abs)); this.bad = new Set(S.M.filter(m => [m.a.c, m.b.c].every(c => S.C[S.ix.get(c)].at < 0) && E(S, m) > 1e-4).map(m => m.id));
    for (const g of S.groups()) { const q = S.only(g); if (q.solve() < 1e-4) S.copy(q, g); else for (const m of q.M) if (E(q, m) > 1e-4) this.bad.add(m.id); } // çelişen küme yerinde kalır, öbürleri oturur
    this.take(S); const w = this.bad.size; const f = S.freedom(); this.done = f.done; this.dof = f.dof;
    // cıvata, somun, pul gibi dönel hazır parçalar yalnızca kendi ekseninde dönebiliyorsa oturmuş sayılır
    for (let go = true; go;) { go = false; for (const c of this.D.comps) { if (this.done.has(c.id) || this.part(c).port?.k !== 'rim') continue; const M = this.D.mates.filter(m => m.a.c === c.id || m.b.c === c.id); if (M.length && M.every(m => this.done.has(m.a.c === c.id ? m.b.c : m.a.c)) && S.only(new Set([c.id])).freedom().dof === 1) { this.done.add(c.id); this.dof--; go = true; } } }
    return !w;
  }
  /** Parçaları eski yerlerinden yeni yerlerine yumuşakça götür */
  glide(from) {
    const go = this.D.comps.filter(c => from.has(c.id) && (len(sub(from.get(c.id).t, c.t)) > 1e-6 || from.get(c.id).q.some((v, i) => Math.abs(v - c.q[i]) > 1e-9))); cancelAnimationFrame(this.raf); if (!go.length) { this.redraw(); return; }
    const end = new Map(go.map(c => [c.id, { q: c.q, t: c.t }])), t0 = performance.now(), D = this.D;
    const step = now => { if (D !== this.D) return; const k = still.matches ? 1 : Math.min(1, (now - t0) / 300), e = 1 - (1 - k) ** 3; for (const c of go) { const P = mix(from.get(c.id), end.get(c.id), e), z = { q: c.q, t: c.t }; if (k < 1) { c.q = P.q; c.t = P.t; this.place(c.id); Object.assign(c, z); } else this.place(c.id); } this.V.sync(); if (k < 1) this.raf = requestAnimationFrame(step); else { this.bounds(); this.V.invalidate(); } }; step(t0);
  }
  poses() { return new Map(this.D.comps.map(c => [c.id, { q: c.q, t: c.t }])); }

  /* ---------- parça ekleme ---------- */
  /** L: {pid, name, mat, features, n, std?, port?} */
  async insert(L, more = {}) {
    this.api.mine(); const D = this.D, lib = D.lib[L.pid]; if (!lib) D.lib[L.pid] = { name: L.name, mat: L.mat || 'steel', features: L.features, n: L.n || 1, ...(L.std ? { std: L.std, port: L.port, ...(L.th ? { th: L.th } : {}), ...(L.gr ? { gr: L.gr } : {}) } : {}), at: L.at || Date.now() };
    const box = this.M?.box && D.comps.length ? this.M.box : null, count = D.comps.filter(c => c.pid === L.pid).length + 1, c = { id: this.nid('b'), pid: L.pid, name: `${L.name} ${count}`, q: [0, 0, 0, 1], t: [0, 0, 0], ...more }; if (!D.comps.length) c.fix = 1; D.comps.push(c);
    try { await this.ensure(); } catch { /* aşağıda boş sayılır */ } const m = this.model(c); if (!m) { D.comps.pop(); toast('Bu parça montaja alınamadı. Parçayı açıp kontrol et.'); return null; }
    if (box && !more.t) { const gap = Math.max(5, len(sub(box[1], box[0])) * 0.08); c.t = [box[1][0] + gap - m.box[0][0], Math.max(0, box[0][1]) - Math.min(0, m.box[0][1]), (box[0][2] + box[1][2]) / 2 - (m.box[0][2] + m.box[1][2]) / 2].map(v => Math.round(v * 100) / 100); }
    this.ex = 0; this.solveNow(); this.merge(); this.V.fit(); this.api.commit(); this.api.tree(); this.api.tools(); return c;
  }
  addDialog() {
    const { store, samples, figure } = this.api, L = store.list().filter(p => p.id !== this.D.id && !store.get(p.id)?.comps), here = Object.entries(this.D.lib).filter(([pid, q]) => q.std || !store.get(pid));
    const card = (a, id, pic, name) => `<div class="card"><button type="button" data-a="${a}" data-id="${esc(id)}">${pic}<b>${esc(name)}</b></button></div>`, thumb = p => (p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : `<span class="ph">${icon('part')}</span>`);
    dialog('Parça ekle', `${L.length ? `<h3>Parçaların</h3><div class="cards">${L.map(p => card('own', p.id, thumb(p), p.name)).join('')}</div>` : '<p class="note">Kendi parçan henüz yok. Örneklerden biriyle dene ya da önce bir parça çiz.</p>'}${here.length ? `<h3>Bu montajdakiler</h3><div class="acts">${here.map(([pid, q]) => `<button type="button" class="act" data-a="again" data-id="${esc(pid)}">${esc(q.name)}</button>`).join('')}</div>` : ''}<h3>Örnekler</h3><div class="cards">${samples.map(s => card('sample', s.id, `<span class="ph sema">${figure(s.id)}</span>`, s.name)).join('')}</div>`, {
      own: async b => { const p = store.get(b.dataset.id), at = L.find(q => q.id === p.id).at; closeDialog(); this.pickNew(await this.insert({ pid: p.id, name: p.name, mat: p.mat, features: p.features, n: p.n, at })); },
      again: async b => { closeDialog(); const pid = b.dataset.id; this.pickNew(await this.insert({ pid, ...this.D.lib[pid] })); },
      sample: async b => { const s = samples.find(q => q.id === b.dataset.id); closeDialog(); const p = this.api.fresh(s); this.pickNew(await this.insert({ pid: this.api.uid(), ...p })); } });
  }
  pickNew(c) { if (!c) return; if (this.part(c).port && this.D.comps.length > 1) this.startMate({ c: c.id, g: this.part(c).port, port: 1 }); else this.select([c.id]); }
  /** Hazır parça seçme: tür, ölçü, boy */
  stdPanel(o = this.std || { kind: 'imbus' }) {
    const k = KINDS.find(q => q.id === o.kind), size = k.size[1].map(String).includes(String(o.size)) ? o.size : k.size[2], L = k.len && (k.len[1].includes(+o.len) ? +o.len : k.len[2]); this.std = { kind: k.id, size, len: L }; this.sel = []; this.md = null; this.mark(); this.mode = 'std';
    this.api.panel({ title: 'Hazır parça', x: () => { this.mode = null; this.panel(); }, html: pick('kind', 'Tür', k.id, KINDS.map(q => [q.id, q.t])) + pick('size', k.size[0], String(size), k.size[1].map(v => [String(v), String(v)])) + (k.len ? pick('len', k.len[0], String(L), k.len[1].map(v => [String(v), `${v} mm`])) : '') + `<p class="note">${k.std}. ${k.info ? k.info(size) : ''}</p><div class="acts">${act('put', 'plus', 'Ekle', 'main')}</div>`,
      input: (q, v) => this.stdPanel({ ...this.std, [q]: v }), on: async a => { if (a !== 'put') return; this.mode = null; const c = await this.insert(ready(k.id, size, L)); this.pickNew(c); } });
  }

  /* ---------- seçim ---------- */
  hit(x, y, want = 'any', touch) { const h = this.V.pick(x, y, want, touch); if (!h) return null; const o = (h.t === 'f' ? this.M.faces : this.M.edges)[h.i]; return { ...h, c: o.c, j: o.j }; }
  select(ids) { this.sel = ids; this.mode = null; this.mark(); this.panel(); this.api.tree(); }
  mark() {
    const M = this.M; if (!M) return; const all = id => M.faces.flatMap((f, i) => (f.c === id ? [{ t: 'f', i }] : [])), out = [];
    if (this.md) { for (const r of [this.md.a, this.md.b]) if (r) { const i = r.pick ? (r.pick.t === 'f' ? M.faces : M.edges).findIndex(q => q.c === r.c && q.j === r.pick.j) : -1; if (i >= 0) out.push({ t: r.pick.t, i }); else if (r.port) out.push(...all(r.c)); } } else for (const id of this.sel) out.push(...all(id)); this.V.setSel(out);
  }
  tap(x, y, touch, more) {
    if (this.ex && !this.md) { this.select([]); return; } if (this.S.measure) { this.measure(x, y, touch); return; } if (this.md) { this.tapMate(x, y, touch); return; }
    const h = this.hit(x, y, 'face', touch); if (!h) { this.select([]); return; } const has = this.sel.includes(h.c); this.select(more ? (has ? this.sel.filter(i => i !== h.c) : [...this.sel, h.c]) : has && this.sel.length === 1 ? [] : [h.c]);
  }
  hover(x, y) { const h = this.V.pick(x, y, this.md || this.S.measure ? 'any' : 'face'); this.V.setHover(h); }

  /* ---------- sürükleme ---------- */
  onGrab(x, y, touch) {
    if (this.md || this.ex || this.S.measure || this.mode || !this.M) return false; const h = this.hit(x, y, 'face', touch), c = h && this.comp(h.c); if (!c || c.fix || this.done.has(c.id) || (touch && !this.sel.includes(c.id))) return false;
    this.grab = { c: c.id, W: h.p, from: this.poses(), S: this.solver().around(c.id) }; const q = [-c.q[0], -c.q[1], -c.q[2], c.q[3]]; this.grab.p = rot(q, sub(h.p, c.t)); return true;
  }
  onDrag(x, y) { const g = this.grab; if (!g) return; g.to = this.V.lift(x, y, g.W); g.moved = true; g.raf ||= requestAnimationFrame(() => { g.raf = 0; if (this.grab !== g) return; g.S.drag({ c: g.c, p: g.p, to: g.to }); this.take(g.S); this.redraw(); }); }
  onDrop() { const g = this.grab; this.grab = null; if (!g?.moved) return; cancelAnimationFrame(g.raf); if (g.to) { g.S.drag({ c: g.c, p: g.p, to: g.to }); this.take(g.S); } this.api.mine(); this.redraw(); this.bounds(); this.api.commit(); }

  /* ---------- birleştirme ---------- */
  startMate(a = null, edit = null) {
    this.ex = 0; this.mode = null; this.sel = []; this.md = { a, b: null, t: null, v: 0, flip: false, from: this.poses(), base: this.poses() }; if (edit) { const m = edit; Object.assign(this.md, { a: m.a, b: m.b, t: m.t === 'coin' && m.v ? 'dist' : m.t, v: m.v || 0, flip: false, id: m.id, rec: m, keep: clone(m) }); }
    this.redraw(); this.mark(); this.matePanel(); this.api.tools(); this.api.tree();
  }
  tapMate(x, y, touch) {
    const M = this.md, h = this.hit(x, y, 'any', touch); if (!h) return; const m = this.model(this.comp(h.c)), g = shapeOf(m, { t: h.t, i: h.j }); if (!g) { toast('Buradan oturtulamaz. Düz bir yüzey, delik, silindir ya da kenar seç.'); return; }
    const r = { c: h.c, [h.t]: this.api.refOf({ t: h.t, i: h.j }, m), g, pick: { t: h.t, j: h.j } }; if (M.rec && M.b) return;
    if (!M.a || M.a.c === r.c) { if (M.a) toast('İkinci yeri başka bir parçadan seç.'); M.a = r; M.b = null; } else if (this.comp(M.a.c).fix && this.comp(r.c).fix) { toast('İki parça da sabit. Birini seçip serbest bırak.'); return; } else { M.b = r; M.t = options(this.geom(M.a), g)[0]; this.tryMate(true); return; }
    this.mark(); this.matePanel();
  }
  /** Seçilen iki yeri oturt; yalnızca az bağlı olan parça oynar, olmazsa hepsi */
  tryMate(first) {
    const M = this.md, D = this.D, back = this.poses(); for (const c of D.comps) Object.assign(c, M.base.get(c.id)); const A = this.comp(M.a.c), B = this.comp(M.b.c), ga = this.geom(M.a), gb = this.geom(M.b);
    if (first && (M.t === 'dist' || M.t === 'ang')) M.v = 0; const r = mate(M.t, ga, gb, A, B, M.v); if (M.flip && M.t === 'conc') { const c = B.fix || (!A.fix && this.linked(B.id)) ? A : B, g = c === A ? ga : gb, p = at(c, g.p), d = rot(c.q, g.d), q = qaxis(Math.abs(d[0]) < 0.9 ? [0, d[2], -d[1]] : [-d[2], 0, d[0]], Math.PI); if (!c.fix) { c.q = qnorm(qmul(q, c.q)); c.t = add(p, rot(q, sub(c.t, p))); } } else if (M.flip) { r.flip = !r.flip; if (!r.flip) delete r.flip; } const ref = q => { const { pick, port, lost, ...z } = q; return z; }; r.id = M.id || 'yeni'; r.a = ref(M.a); r.b = ref(M.b);
    if (M.id) { const i = D.mates.findIndex(m => m.id === M.id); D.mates[i] = r; } const links = id => D.mates.filter(m => m.id !== r.id && (m.a.c === id || m.b.c === id)).length, ground = c => (c.fix ? 1e6 : this.linked(c.id) ? 1e3 : 0) + links(c.id), mover = M.id ? null : ground(A) < ground(B) ? A : B; const extra = M.id ? [] : [r];
    let S = mover && !mover.fix && !links(mover.id) ? this.solver(extra, new Set([mover.id])) : null, w = S ? S.solve() : 1; if (w > 1e-4) { S = this.solver(extra); w = S.solve(); } M.ok = w < 1e-4; M.rec = r;
    if (M.ok) this.take(S); this.glide(back); this.mark(); this.matePanel(); this.api.tree();
  }
  /** Parça birleştirmelerle sabit bir parçaya bağlı mı? */
  linked(id, seen = new Set([id])) { for (const m of this.D.mates) for (const [p, q] of [[m.a.c, m.b.c], [m.b.c, m.a.c]]) if (p === id && !seen.has(q)) { if (this.comp(q)?.fix) return true; seen.add(q); if (this.linked(q, seen)) return true; } return false; }
  matePanel() {
    const M = this.md, name = r => esc(this.comp(r.c).name), x = () => this.endMate(false); if (!M.b) { this.api.panel({ mini: 1, title: 'Birleştir', x, html: `<p class="note">${!M.a ? 'Oturtacağın parçanın bir yüzeyine, deliğine ya da kenarına dokun.' : M.a.port ? `<b>${name(M.a)}</b> nereye takılacak? Deliğin ya da milin <b>kenarına</b> dokun.` : `<b>${name(M.a)}</b> seçildi. Şimdi öbür parçada oturacağı yere dokun.`}</p>` }); return; }
    const opts = options(M.a.g, M.b.g), t = M.t;
    this.api.panel({ title: M.id ? 'Birleştirme' : 'Birleştir', x, ok: () => this.endMate(true), html: `<p class="note">${name(M.a)} ile ${name(M.b)}</p>${pick('t', 'Nasıl?', t, opts.map(q => [q, MATES[q]]))}${t === 'dist' ? num('v', 'Uzaklık', M.v) : t === 'ang' ? num('v', 'Açı', M.v, '°', 5) : ''}<div class="acts">${!['perp', 'ang'].includes(t) ? act('flip', 'flip', 'Ters çevir') : ''}${M.id ? act('del', 'trash', 'Sil', 'bad') : ''}</div>${M.ok === false ? '<p class="err">Bu birleştirme öbürleriyle çelişiyor. Türünü değiştir ya da başka bir yer seç.</p>' : ''}`,
      input: (k, v) => { if (k === 't') { M.t = v; M.flip = false; this.tryMate(true); } else { M.v = v; this.tryMate(); } }, on: a => { if (a === 'flip') { M.flip = !M.flip; this.tryMate(); } else if (a === 'del') { const id = M.id; this.endMate(false); this.dropMate(id); } } });
  }
  endMate(ok) {
    const M = this.md, D = this.D; if (!M) return; if (ok && M.b && M.ok === false) { toast('Bu birleştirme öbürleriyle çelişiyor.'); return; }
    if (ok && M.b) { this.api.mine(); if (!M.id) { M.rec.id = this.nid('m'); D.mates.push(M.rec); } this.md = null; this.solveNow(); this.bounds(); this.redraw(); this.api.commit(); const c = this.comp(M.a.c), n = M.id ? 0 : this.twins(c.id)?.n || 0; if (n) { this.select([c.id]); } else if (M.id || M.a.port) this.select([]); else this.startMate(); this.api.tools(); return; }
    const back = this.poses(); if (M.id) D.mates[D.mates.findIndex(m => m.id === M.id)] = M.keep; for (const c of D.comps) Object.assign(c, M.from.get(c.id)); this.md = null; this.glide(back); this.select([]); this.api.tools();
  }
  dropMate(id) { this.api.mine(); this.D.mates = this.D.mates.filter(m => m.id !== id); this.solveNow(); this.redraw(); this.api.commit(); this.api.tree(); toast('Birleştirme silindi.', 'Geri al', () => this.api.undo()); }

  /* ---------- aynı deliklere çoğaltma ---------- */
  /** Parçanın takıldığı delikle aynı olan, boş delikler */
  twins(id) {
    const D = this.D, grp = new Set([id]); let base = null, edge = null;
    for (let go = true; go && !base;) { go = false; for (const m of D.mates) for (const [p, q] of [[m.a, m.b], [m.b, m.a]]) if (grp.has(p.c) && !grp.has(q.c) && !base) { const g = q.g, cm = this.comp(q.c) && this.model(this.comp(q.c)); if (!cm || !g || (g.k !== 'rim' && !(g.k === 'axis' && g.r)) || (!q.f && !q.e)) continue; const list = this.same(cm, q, g); if (list.length) { base = q.c; edge = { q, g, list }; } else if (!this.comp(q.c).fix) { grp.add(q.c); go = true; } } }
    if (!base) return this.peers(id); const busy = D.mates.flatMap(m => [m.a, m.b]).filter(r => r.c === base && r.g?.d), on = (p, d, r) => len(sub(sub(r.g.p, p), mul(d, dot(sub(r.g.p, p), d)))) < 1e-3 && (r.g.k === 'axis' || Math.abs(dot(sub(r.g.p, p), d)) < 1e-3);
    const list = edge.list.filter(z => !busy.some(r => on(z.g.p, z.g.d, r))); return list.length ? { base, grp, list, g: edge.g, n: list.length } : this.peers(id);
  }
  /** Parçanın takıldığı parçanın, üstünde bundan olmayan öbür eşleri (pulların üstüne somun gibi) */
  peers(id) {
    const D = this.D, c = this.comp(id), M = D.mates.filter(m => m.a.c === id || m.b.c === id), to = new Set(M.map(m => (m.a.c === id ? m.b.c : m.a.c))); if (to.size !== 1) return null; const W = this.comp([...to][0]); if (!W) return null;
    const list = D.comps.filter(q => q.pid === W.pid && q.id !== W.id && !q.off && !D.mates.some(m => (m.a.c === q.id && this.comp(m.b.c).pid === c.pid) || (m.b.c === q.id && this.comp(m.a.c).pid === c.pid))); return list.length ? { W, peers: list, n: list.length } : null;
  }
  same(m, q, g) { const out = [], ok = z => z && z.k === g.k && Math.abs(z.r - g.r) < 1e-4 && Math.abs(dot(z.d, g.d)) > 0.99999 && len(sub(z.p, g.p)) > 1e-3; if (q.e) m.edges.forEach((e, j) => { const z = e.k === 'circle' && shapeOf(m, { t: 'e', i: j }); if (ok(z) && dot(z.d, g.d) > 0 && Math.abs(dot(sub(z.p, g.p), g.d)) < 1e-3) out.push({ t: 'e', j, g: z }); }); else m.faces.forEach((f, j) => { const z = f.k === 'cyl' && shapeOf(m, { t: 'f', i: j }); if (ok(z) && !!f.hole === !!m.faces[this.api.seek(q.f, m)]?.hole) out.push({ t: 'f', j, g: z }); }); return out; }
  spread(id) {
    const T = this.twins(id); if (!T) return; if (T.peers) { this.onPeers(id, T); return; } this.api.mine(); const D = this.D, A = this.comp(T.base), m = this.model(A), G = [...T.grp].map(i => this.comp(i)), from = this.poses();
    for (const z of T.list) {
      const d = sub(z.g.p, T.g.p), D2 = z.g.k === 'axis' ? sub(d, mul(T.g.d, dot(d, T.g.d))) : d, w = rot(A.q, D2), map = new Map(G.map(c => [c.id, this.nid('b')]));
      for (const c of G) { D.comps.push({ ...clone(c), id: map.get(c.id), name: `${this.part(c).name} ${D.comps.filter(q => q.pid === c.pid).length + 1}`, t: add(c.t, w) }); from.set(map.get(c.id), { q: c.q, t: c.t }); }
      for (const r of D.mates.filter(r => T.grp.has(r.a.c) || T.grp.has(r.b.c))) {
        const side = s => { const q = clone(s); if (map.has(s.c)) { q.c = map.get(s.c); return q; } if (s.c !== T.base) return null; if (!s.g?.d) return q; const P = add(s.g.p, D2), L = s.e ? m.edges : m.faces, j = L.findIndex((e, i) => { const u = shapeOf(m, { t: s.e ? 'e' : 'f', i }); return u && u.k === s.g.k && Math.abs((u.r || 0) - (s.g.r || 0)) < 1e-4 && (u.k === 'axis' ? len(sub(sub(u.p, P), mul(u.d, dot(sub(u.p, P), u.d)))) : len(sub(u.p, P))) < 1e-3 && (u.k === 'axis' || dot(u.d, s.g.d) > 0.999); }); if (j < 0) return null; const t = s.e ? 'e' : 'f'; return { c: s.c, [t]: this.api.refOf({ t, i: j }, m), g: shapeOf(m, { t, i: j }) }; };
        const a = side(r.a), b = side(r.b); if (a && b) D.mates.push({ ...clone(r), id: this.nid('m'), a, b });
      }
    }
    this.solveNow(); this.merge(); this.glide(from); this.select([]); this.api.commit(); toast(`${T.list.length} deliğe daha kondu.`, 'Geri al', () => this.api.undo());
  }

  onPeers(id, T) {
    this.api.mine(); const D = this.D, c = this.comp(id), from = this.poses(), Wi = { q: [-T.W.q[0], -T.W.q[1], -T.W.q[2], T.W.q[3]] }, rel = { q: qmul(Wi.q, c.q), t: rot(Wi.q, sub(c.t, T.W.t)) };
    for (const w of T.peers) { const n = { ...clone(c), id: this.nid('b'), name: `${this.part(c).name} ${D.comps.filter(q => q.pid === c.pid).length + 1}`, q: qnorm(qmul(w.q, rel.q)), t: at(w, rel.t) }; D.comps.push(n); from.set(n.id, { q: c.q, t: c.t }); for (const m of D.mates.filter(m => m.a.c === id || m.b.c === id)) { const r = clone(m); r.id = this.nid('m'); for (const s of [r.a, r.b]) s.c = s.c === id ? n.id : w.id; D.mates.push(r); } }
    this.solveNow(); this.merge(); this.glide(from); this.select([]); this.api.commit(); toast(`${T.n} tane daha kondu.`, 'Geri al', () => this.api.undo());
  }

  /* ---------- patlatma ---------- */
  /** Her parçanın ayrılacağı yön ve uzaklık: takıldığı yüzeyden dışarı, önündeki parçaların önüne geçecek kadar */
  spreadOut() {
    const D = this.D, off = new Map(), L = this.shown(); if (!L.length) return off; const ext = (c, d, o = [0, 0, 0]) => { const b = this.model(c).box; let lo = Infinity, hi = -Infinity; for (let i = 0; i < 8; i++) { const v = dot(add(at(c, [b[i & 1][0], b[(i >> 1) & 1][1], b[(i >> 2) & 1][2]]), o), d); lo = Math.min(lo, v); hi = Math.max(hi, v); } return [lo, hi]; };
    const size = Math.max(...L.map(c => len(sub(...this.model(c).box)))), gap = Math.max(4, size * 0.1), base = L.find(c => c.fix) || L[0], on = new Set(L.map(c => c.id)), links = new Map(L.map(c => [c.id, []])), mid = (c, d) => { const e = ext(c, d); return (e[0] + e[1]) / 2; };
    for (const m of D.mates) { if (!on.has(m.a.c) || !on.has(m.b.c)) continue; links.get(m.a.c).push({ to: m.b.c, r: m.b, t: m.t }); links.get(m.b.c).push({ to: m.a.c, r: m.a, t: m.t }); }
    const round = l => (l.t === 'conc' || l.t === 'rim' ? 3 : 1), weigh = new Map(L.map(c => { const w = new Map(); for (const l of links.get(c.id)) w.set(l.to, (w.get(l.to) || 0) + round(l)); return [c.id, w]; })), vol = id => this.model(this.comp(id)).volume, top = id => [...weigh.get(id)].sort((a, b) => b[1] - a[1])[0]?.[0], best = c => Math.max(0, ...[...weigh.get(c.id)].filter(([q]) => !(vol(q) < vol(c.id) && top(q) === c.id)).map(z => z[1])), done = [base]; // kendine takılan küçük parçayı (kama gibi) beklemez
    off.set(base.id, [0, 0, 0]);
    for (let strict = true; done.length < L.length;) {
      let hit = null; for (const c of L) {
        if (off.has(c.id)) continue; const w = new Map(); for (const l of links.get(c.id)) if (off.has(l.to)) w.set(l.to, (w.get(l.to) || 0) + round(l)); const [p, v] = [...w].sort((a, b) => b[1] - a[1])[0] || [null, 0]; if (!p || (strict && v < best(c))) continue;
        const P = this.comp(p), ls = links.get(c.id).filter(l => l.to === p), face = ls.map(l => ({ g: this.geom(l.r), t: l.t })).filter(l => l.g && (l.t === 'rim' || ((l.t === 'coin' || l.t === 'par') && l.g.k === 'plane')))[0], ax = ls.map(l => this.geom(l.r)).find(g => g?.d); let d = face ? rot(P.q, face.g.n || face.g.d) : ax ? rot(P.q, ax.d) : [0, 1, 0]; if (!face && ax && mid(c, d) < mid(base, d)) d = mul(d, -1);
        const deep = ext(c, d)[1] - ext(P, d)[1]; if (!hit || deep < hit.deep - 1e-6) hit = { c, p, d, deep }; // aynı yöne çıkanlardan içteki önce ayrılır
      }
      if (!hit) { if (strict) { strict = false; continue; } for (const c of L) if (!off.has(c.id)) { off.set(c.id, [0, 0, 0]); done.push(c); } break; } strict = true; const { c, d } = hit;
      const u = Math.abs(d[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0], a = unit(sub(u, mul(d, dot(u, d)))), b = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], o0 = off.get(hit.p), side = [a, b].map(k => ext(c, k, o0)); let k = 0;
      for (const q of done) { const o = off.get(q.id); if ([a, b].some((n, i) => { const e = ext(q, n, o); return e[0] > side[i][1] - 1e-3 || e[1] < side[i][0] + 1e-3; })) continue; const need = ext(q, d, o)[1] - ext(c, d, o0)[0]; if (need > 1e-6) k = Math.max(k, need + gap); }
      off.set(c.id, add(o0, mul(d, k || gap))); done.push(c);
    }
    return off;
  }
  explodePanel() {
    this.sel = []; this.md = null; this.mode = 'explode'; this.off = this.spreadOut(); const set = (k, fit) => { this.ex = k; this.redraw(); this.bounds(); if (fit) this.V.fit(); };
    this.api.panel({ mini: 1, title: 'Patlatılmış görünüm', x: () => { this.mode = null; set(0, true); this.panel(); this.api.tools(); }, html: `<input type="range" min="0" max="1" step="0.01" data-k="ex" value="${this.ex}" aria-label="Parçaların arası"><div class="acts">${act('keep', 'check', 'Böyle kalsın')}</div><p class="note">Birleştirmesi olmayan parçalar yerinde kalır.</p>`, input: (k, v) => set(v), on: () => { this.mode = null; this.panel(); } }); this.api.tools(); if (!this.ex) { const t0 = performance.now(), go = now => { if (this.mode !== 'explode') return; const k = still.matches ? 1 : Math.min(1, (now - t0) / 500); set(1 - (1 - k) ** 3, k >= 1); const r = document.querySelector('#panel input[type=range]'); if (r) r.value = this.ex; if (k < 1) requestAnimationFrame(go); }; requestAnimationFrame(go); }
  }

  /* ---------- girişim ---------- */
  list(L = this.shown(), ex = false) { return L.map(c => ({ k: this.key(c.pid), m: matrix(ex ? { q: c.q, t: add(c.t, this.off?.get(c.id) || [0, 0, 0]) } : c), solid: this.solid(c) })); }
  /** Kesit resminde boydan kesilmeyen parçalar: cıvata, somun, pul, kama, pim ve işaretlenen miller */
  solid(c) { const L = this.part(c); return !!c.solid || (!!L.std && !/rulman/i.test(L.name)); }
  async clashPanel() {
    this.sel = []; this.md = null; this.ex = 0; this.mode = 'clash'; this.redraw(); this.mark(); const close = () => { this.mode = null; this.V.setExtra([]); this.panel(); this.api.tools(); }; this.api.panel({ mini: 1, title: 'Girişim denetimi', x: close, html: '<p class="note">Parçaların birbirine girip girmediğine bakılıyor.</p>' }); this.api.tools();
    let R; const L = this.shown(); try { this.api.busy(true); await this.ensure(true); R = await this.api.engine.call('asmClash', { list: this.list(L) }); } catch (e) { console.error(e); if (this.mode === 'clash') { close(); toast('Girişim hesaplanamadı.'); } return; } finally { this.api.busy(false); } if (this.mode !== 'clash') return;
    const real = R.filter(r => !this.threaded(L[r.i], L[r.j], r.tris)), th = R.length - real.length, show = q => this.V.setExtra((q ? [q] : real).map(r => ({ tris: r.tris, color: '#e01b1b', opacity: 0.85, over: true })));
    show(); this.api.panel({ mini: 1, title: real.length ? `${real.length} girişim var` : 'Girişim yok', x: close, html: (real.length ? `<p class="note">Kırmızı yerlerde iki parça üst üste biniyor. Satıra dokun, yerini gör.</p><div class="menu">${real.map((r, i) => `<button type="button" data-a="${i}">${icon('clash')}<span><b>${esc(L[r.i].name)} ile ${esc(L[r.j].name)}</b><small>${fmt(r.v, r.v < 10 ? 2 : 0)} mm³</small></span></button>`).join('')}</div>` : '<p class="note">Hiçbir parça öbürünün içine girmiyor.</p>') + (th ? `<p class="note">${th} yerde cıvata dişi somunun ya da dişli deliğin içinde. Bu normaldir, sayılmadı.</p>` : ''), on: a => { const r = real[+a]; if (!r) return; show(r); this.V.setSel([L[r.i].id, L[r.j].id].flatMap(id => this.M.faces.flatMap((f, i) => (f.c === id ? [{ t: 'f', i }] : [])))); } });
  }
  /** Ortak hacim yalnızca vida dişi mi? (kılavuz delik çapı ile anma çapı arasında ince halka) */
  threaded(a, b, T) {
    for (const [s, o] of [[a, b], [b, a]]) { const L = this.part(s), d = L.std && /^(İmbus|Cıvata|Havşa)/.test(L.name) && L.port.r; if (!d) continue; const taps = this.part(o).features.filter(f => f.type === 'hole' && f.kind === 'tap' && Math.abs(+String(f.th).slice(1) / 2 - d) < 1e-6); if (!taps.length) continue; const ax = rot(s.q, [0, 1, 0]), r0 = Math.min(...taps.map(f => f.dia)) / 2; let ok = true; for (let i = 0; i < T.length && ok; i += 3) { const w = sub([T[i], T[i + 1], T[i + 2]], s.t), r = len(sub(w, mul(ax, dot(w, ax)))); ok = r > r0 - 0.15 && r < d + 0.1; } if (ok) return true; } return false;
  }

  /* ---------- parça listesi ---------- */
  mass() { return this.shown().reduce((s, c) => s + this.model(c).volume / 1e6 * this.api.MATS[this.part(c).mat].rho, 0); }
  bom() {
    const rows = new Map(); for (const c of this.D.comps) { if (c.off) continue; const L = this.part(c), m = this.model(c), g = m ? m.volume / 1e6 * this.api.MATS[L.mat].rho : 0; if (!rows.has(c.pid)) rows.set(c.pid, { pid: c.pid, name: L.name, std: L.std || '', mat: L.std ? L.gr || '' : this.api.MATS[L.mat].name.replace(/.*\((.*)\)/, '$1'), g, n: 0, ids: [] }); const r = rows.get(c.pid); r.n++; r.ids.push(c.id); }
    return [...rows.values()].sort((a, b) => !!a.std - !!b.std).map((r, i) => ({ ...r, no: i + 1 }));
  }
  bomDialog() {
    const R = this.bom(), kg = v => (v >= 1 ? `${fmt(v, 2)} kg` : `${fmt(v * 1000, v < 0.01 ? 1 : 0)} g`), all = R.reduce((s, r) => s + r.g * r.n, 0), n = R.reduce((s, r) => s + r.n, 0);
    dialog('Parça listesi', R.length ? `<div class="bom"><table><thead><tr><th>No</th><th>Parça</th><th>Adet</th><th>Malzeme</th><th>Ağırlık</th></tr></thead><tbody>${R.map(r => `<tr><td>${r.no}</td><td>${esc(r.name)}${r.std ? `<small>${r.std}</small>` : ''}</td><td>${r.n}</td><td>${esc(r.mat)}</td><td>${kg(r.g * r.n)}</td></tr>`).join('')}</tbody><tfoot><tr><td></td><td>Toplam</td><td>${n}</td><td></td><td>${kg(all)}</td></tr></tfoot></table></div><div class="acts">${act('csv', 'down', 'Excel için indir')}${act('draw', 'paper', 'Montaj resmi')}</div><p class="note">Aynı liste montaj resminde antetin üstüne de yazılır.</p>` : '<p class="note">Montajda henüz parça yok.</p>', {
      csv: () => { closeDialog(); const q = s => `"${String(s).replace(/"/g, '""')}"`; saveFile(`${this.D.name} parça listesi.csv`, '\ufeff' + [['No', 'Parça', 'Standart', 'Adet', 'Malzeme', 'Ağırlık (kg)'], ...R.map(r => [r.no, r.name, r.std, r.n, r.mat, fmt(r.g * r.n, 4)])].map(l => l.map(q).join(';')).join('\r\n')); }, draw: () => { closeDialog(); this.api.paper(); } });
  }

  /* ---------- paneller ---------- */
  panel() {
    const P = this.api.panel; if (this.S.mode !== 'part' || this.md || this.S.measure || this.S.sec?.panel || this.S.info || this.mode) return; const D = this.D;
    if (!this.sel.length) { if (!D.comps.length) P({ mini: 1, title: 'Boş montaj', html: `<p class="note">Önce ana parçayı ekle, o yerinde sabit durur. Sonra öbürlerini ekleyip “Birleştir” ile oturt.</p><div class="acts">${act('add', 'part', 'Parça ekle', 'main')}${act('std', 'bolt', 'Hazır parça')}</div>`, on: a => this.run(a) }); else P(null); return; }
    const one = this.sel.length === 1, c = this.comp(this.sel[0]), L = this.part(c), tw = one && this.twins(c.id), st = c.fix ? 'Sabit duruyor.' : this.done.has(c.id) ? 'Yerine tam oturdu.' : this.linked(c.id) ? 'Bağlı, ama hâlâ oynayabiliyor. Sürükleyip dene.' : 'Serbest. Sürükleyip taşıyabilirsin.';
    P({ mini: 1, title: one ? esc(c.name) : `${this.sel.length} parça seçili`, x: () => this.select([]), html: `${one ? `<p class="note">${st}</p>` : ''}<div class="acts">${tw ? act('twins', 'pattern', tw.peers ? `Öbür ${tw.n} tanesine de koy` : `Öbür ${tw.n} deliğe de koy`, 'main') : ''}${one ? act('mate', 'mate', 'Birleştir', tw ? '' : 'main') + act('open', 'sketch', 'Parçayı düzenle') : ''}${act('fix', 'pin', this.sel.every(i => this.comp(i).fix) ? 'Serbest bırak' : 'Sabitle')}${act('copy', 'copy', 'Kopyala')}${act('off', 'eyeoff', 'Gizle')}${one && !c.fix && !this.linked(c.id) ? `<span class="turn" role="group" aria-label="90 derece döndür"><span>90° döndür</span>${['x', 'y', 'z'].map(k => `<button type="button" data-a="r${k}" aria-label="${k.toUpperCase()} ekseninde">${k.toUpperCase()}</button>`).join('')}</span>` : ''}${act('del', 'trash', 'Sil', 'bad')}</div>${one ? `<div class="tints" role="group" aria-label="Renk">${TINTS.map(h => `<button type="button" data-a="col" data-c="${h}" style="background:${h}" aria-label="Renk" aria-pressed="${this.tint(c) === h}"></button>`).join('')}</div>` : ''}`, on: (a, b) => this.act(a, b) });
  }
  act(a, b) {
    const D = this.D, ids = this.sel, c = this.comp(ids[0]), save = () => { this.solveNow(); this.merge(); this.api.commit(); this.api.tree(); this.panel(); };
    if (a === 'twins') this.spread(c.id); else if (a === 'mate') this.startMate(); else if (a === 'open') this.openPart(c);
    else if (a === 'fix') { this.api.mine(); const on = !ids.every(i => this.comp(i).fix); for (const i of ids) if (on) this.comp(i).fix = 1; else delete this.comp(i).fix; save(); }
    else if (a[0] === 'r' && a.length === 2) { this.api.mine(); const from = this.poses(), m = this.model(c), C = mul(add(...m.box), 0.5), W = at(c, C), q = qnorm(qmul(qaxis({ x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] }[a[1]], Math.PI / 2), c.q)); c.q = q; c.t = sub(W, rot(q, C)); this.glide(from); this.api.commit(); }
    else if (a === 'copy') { this.api.mine(); const B = this.M.box, w = B ? (B[1][0] - B[0][0]) * 0.25 + 10 : 20, out = []; for (const i of ids) { const s = this.comp(i), n = { ...clone(s), id: this.nid('b'), name: `${this.part(s).name} ${D.comps.filter(q => q.pid === s.pid).length + 1}`, t: add(s.t, [w, 0, 0]) }; delete n.fix; D.comps.push(n); out.push(n.id); } this.sel = out; save(); this.V.fit(); }
    else if (a === 'off') { this.api.mine(); for (const i of ids) this.comp(i).off = 1; this.sel = []; save(); }
    else if (a === 'col') { this.api.mine(); for (const i of ids) for (const q of D.comps) if (q.pid === this.comp(i).pid) q.col = b.dataset.c; save(); }
    else if (a === 'del') this.remove(ids);
  }
  remove(ids) { this.api.mine(); const D = this.D, g = new Set(ids); D.comps = D.comps.filter(c => !g.has(c.id)); D.mates = D.mates.filter(m => !g.has(m.a.c) && !g.has(m.b.c)); for (const p of Object.keys(D.lib)) if (!D.comps.some(c => c.pid === p)) delete D.lib[p]; if (D.comps.length && !D.comps.some(c => c.fix)) D.comps[0].fix = 1; this.sel = []; this.solveNow(); this.merge(); this.api.commit(); this.api.tree(); this.api.tools(); this.panel(); toast(ids.length > 1 ? `${ids.length} parça silindi.` : 'Parça silindi.', 'Geri al', () => this.api.undo()); }
  /** Parçayı kendi ekranında aç; dönünce montaj yenilenir */
  openPart(c) {
    this.api.mine(); const D = this.D; let pid = c.pid, L = D.lib[pid]; if (L.std || !this.api.store.get(pid)) { const id = L.std ? this.api.uid() : pid; if (L.std) { D.lib[id] = { ...clone(L), name: L.name }; delete D.lib[id].std; delete D.lib[id].port; for (const q of D.comps) if (q.pid === pid) q.pid = id; delete D.lib[pid]; pid = id; L = D.lib[id]; } this.api.store.save({ id: pid, name: L.name, mat: L.mat, n: L.n, features: L.features }, ''); L.at = Date.now(); this.api.commit(); }
    this.api.openPart(pid);
  }
  /** Örnek montaj değiştirilmeye başlanınca parçaları da kullanıcının olur */
  adopt() { const D = this.D; for (const [pid, L] of Object.entries(D.lib)) if (!L.std) { const id = this.api.uid(); D.lib[id] = L; delete D.lib[pid]; for (const c of D.comps) if (c.pid === pid) c.pid = id; } }
  async step() { await this.ensure(true); const L = this.shown(), tr = s => s.replace(/[çğıöşüÇĞİÖŞÜ]/g, q => 'cgiosuCGIOSU'['çğıöşüÇĞİÖŞÜ'.indexOf(q)]).replace(/×/g, 'x').replace(/[^\x20-\x7e]/g, ''); return this.api.engine.call('asmStep', { list: this.list(L).map((q, i) => ({ ...q, name: tr(L[i].name), col: rgb(this.tint(L[i])) })) }); }
  async stl() {
    const M = this.M, n = M.idx.length / 3, buf = new ArrayBuffer(84 + n * 50), v = new DataView(buf); v.setUint32(80, n, true); const P = i => [M.pos[3 * i], M.pos[3 * i + 1], M.pos[3 * i + 2]];
    for (let i = 0, o = 84; i < n; i++, o += 50) { const [a, b, c] = [0, 1, 2].map(k => P(M.idx[3 * i + k])), u = sub(b, a), w = sub(c, a); [unit([u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]), a, b, c].forEach((q, k) => q.forEach((z, j) => v.setFloat32(o + 12 * k + 4 * j, z, true))); } return new Uint8Array(buf);
  }
  /** Depodaki daha yeni parçaları al */
  pull() { let n = 0; const S = this.api.store, list = new Map(S.list().map(p => [p.id, p.at])); for (const [pid, L] of Object.entries(this.D.lib)) { if (L.std || !list.has(pid) || list.get(pid) <= (L.at || 0)) continue; const p = S.get(pid); if (!p || p.comps) continue; if (JSON.stringify(p.features) !== JSON.stringify(L.features) || p.name !== L.name || p.mat !== L.mat) { for (const c of this.D.comps) if (c.pid === pid) c.name = c.name.replace(L.name, p.name); Object.assign(L, { name: p.name, mat: p.mat, features: p.features, n: p.n }); n++; } L.at = list.get(pid); } return n; }

  /* ---------- araçlar ---------- */
  run(t) {
    if (this.md && t !== 'mate') this.endMate(false); if (this.mode && this.mode !== t) { const was = this.mode; this.mode = null; if (was === 'clash') this.V.setExtra([]); }
    if (t === 'add') { this.api.stop(); this.addDialog(); } else if (t === 'std') { if (this.mode === 'std') { this.mode = null; this.panel(); } else { this.api.stop(); this.stdPanel(); } } else if (t === 'mate') { this.api.stop(); if (this.md) this.endMate(false); else if (this.D.comps.length < 2) toast('Birleştirmek için en az iki parça gerekli. Önce parça ekle.'); else this.startMate(); }
    else if (t === 'explode') { this.api.stop(); if (this.ex && this.mode !== 'explode') { this.ex = 0; this.redraw(); this.bounds(); this.V.fit(); this.panel(); this.api.tools(); } else if (this.mode === 'explode') { this.mode = null; this.ex = 0; this.redraw(); this.bounds(); this.V.fit(); this.panel(); this.api.tools(); } else this.explodePanel(); } else if (t === 'clash') { this.api.stop(); this.clashPanel(); } else if (t === 'bom') this.bomDialog();
  }
  on(t) { return (t === 'mate' && !!this.md) || (t === 'explode' && this.ex > 0) || (t === 'clash' && this.mode === 'clash') || (t === 'std' && this.mode === 'std'); }
  async measure(x, y, touch) {
    const h = this.hit(x, y, 'any', touch); if (!h) return; const key = q => q.t + q.i, L = this.S.measure = [...this.S.measure.filter(q => key(q) !== key(h)), h].slice(-2); this.V.setSel(L); this.measurePanel();
  }
  async measurePanel() {
    const L = this.S.measure, row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`, mm = v => `${fmt(v)} mm`, obj = q => { const m = this.model(this.comp(q.c)); return q.t === 'f' ? m.faces[q.j] : m.edges[q.j]; }; let h = '<p class="note">Bir kenara ya da yüzeye dokun. İki parçanın arasını ölçmek için ikincisine de dokun.</p>';
    if (L.length === 1) { const o = obj(L[0]); h = `<dl><dt>${esc(this.comp(L[0].c).name)}</dt><dd></dd>${o.r ? row('Çap', mm(2 * o.r)) : ''}${L[0].t === 'e' ? row('Uzunluk', mm(o.len)) : row('Alan', `${fmt(o.area, 0)} mm²`)}</dl>${h}`; }
    if (L.length === 2) {
      await this.ensure(true).catch(() => {}); const ref = q => ({ k: this.key(this.comp(q.c).pid), m: matrix(this.comp(q.c)), t: q.t, i: q.j }), d = await this.api.engine.call('asmMeasure', { a: ref(L[0]), b: ref(L[1]) }).catch(() => null); if (this.S.measure !== L) return; let r = d ? row('En kısa uzaklık', mm(d.v)) : ''; const g = L.map(q => { const c = this.comp(q.c), z = shapeOf(this.model(c), { t: q.t, i: q.j }); return z && { ...z, p: at(c, z.p), d: rot(c.q, z.n || z.d || [0, 0, 1]) }; });
      if (g[0] && g[1]) { const c = Math.abs(dot(g[0].d, g[1].d)), w = sub(g[1].p, g[0].p), round = z => z.k === 'rim' || (z.k === 'axis' && z.r); if (round(g[0]) && round(g[1]) && c > 0.99999) r += row('Eksenler arası', mm(len(sub(w, mul(g[0].d, dot(w, g[0].d)))))); else if (g[0].k === 'plane' && g[1].k === 'plane') r += c > 0.99999 ? row('Düzlemler arası', mm(Math.abs(dot(w, g[0].d)))) : row('Aradaki açı', `${fmt(Math.acos(Math.min(1, c)) * 180 / Math.PI, 2)}°`); } h = `<dl>${r}</dl>${h}`;
    }
    this.api.panel({ mini: 1, title: 'Ölç', x: () => { this.S.measure = null; this.select([]); this.api.panel(null); this.api.tools(); }, html: h });
  }
  infoPanel() {
    const D = this.D, L = this.shown(), g = L.reduce((s, c) => s + this.model(c).volume / 1e6 * this.api.MATS[this.part(c).mat].rho, 0), W = L.reduce((s, c) => { const m = this.model(c), k = m.volume * this.api.MATS[this.part(c).mat].rho; return { k: s.k + k, p: add(s.p, mul(at(c, m.center), k)) }; }, { k: 0, p: [0, 0, 0] }), B = this.M?.box; this.S.info = true;
    this.api.panel({ mini: 1, title: 'Montaj bilgisi', x: () => { this.S.info = false; this.api.panel(null); this.panel(); }, html: `<dl><dt>Toplam ağırlık</dt><dd class="big">${g >= 1 ? fmt(g, 3) + ' kg' : fmt(g * 1000, 1) + ' g'}</dd><dt>Parça sayısı</dt><dd>${L.length}</dd><dt>Farklı parça</dt><dd>${new Set(L.map(c => c.pid)).size}</dd>${B ? `<dt>Dış ölçüler (X × Y × Z)</dt><dd>${[0, 1, 2].map(i => fmt(B[1][i] - B[0][i], 2)).join(' × ')} mm</dd><dt>Ağırlık merkezi</dt><dd>${W.p.map(v => fmt(v / W.k, 1)).join(' ; ')}</dd>` : ''}<dt>Serbest hareket</dt><dd>${this.dof ? `${this.dof} yönde` : 'yok, hepsi oturdu'}</dd><dt>Birleştirme</dt><dd>${D.mates.length}</dd></dl>` });
  }

  /* ---------- liste ---------- */
  treeHTML(open) {
    const D = this.D, st = c => (c.fix ? 'sabit' : !this.M || this.done.has(c.id) ? '' : 'serbest'), row = c => { const on = open === c.id; return `<li data-id="${c.id}" class="${c.off ? 'off' : ''}" aria-current="${this.sel.includes(c.id)}"><button type="button" data-a="comp">${icon(this.part(c).std ? 'bolt' : 'part')}<span>${esc(c.name)}</span>${c.off ? '' : st(c) ? `<small>${st(c)}</small>` : ''}</button>${c.off ? `<div class="acts">${act('show', 'eye', 'Göster')}</div>` : ''}</li>`; };
    const mrow = m => { const a = this.comp(m.a.c), b = this.comp(m.b.c), bad = this.bad.has(m.id); return `<li data-id="${m.id}" aria-current="${this.md?.id === m.id}"><button type="button" data-a="mate">${icon('mate')}<span>${MATES[m.t === 'coin' && m.v ? 'dist' : m.t]}${m.v ? ' ' + fmt(m.v) + (m.t === 'ang' ? '°' : '') : ''}<small>${esc(a.name)} ile ${esc(b.name)}</small></span>${bad ? '<span class="bang" aria-label="sorun var">!</span>' : ''}</button>${bad ? '<p class="err">Öbür birleştirmelerle çelişiyor.</p>' : ''}</li>`; };
    return `<h2>Parçalar</h2>${D.comps.length ? `<ol>${D.comps.map(row).join('')}</ol>` : '<p class="note" style="padding:0 14px">Henüz parça yok. “Parça ekle” ile başla.</p>'}${D.mates.length ? `<h2>Birleştirmeler</h2><ol class="mates">${D.mates.map(mrow).join('')}</ol>` : ''}`;
  }
  treeClick(a, id) { if (this.md && a !== 'mate') this.endMate(false); if (a === 'comp') this.select(this.sel.length === 1 && this.sel[0] === id ? [] : [id]); else if (a === 'show') { this.api.mine(); delete this.comp(id).off; this.solveNow(); this.merge(); this.api.commit(); this.api.tree(); } else if (a === 'mate') { if (this.md) this.endMate(false); const m = this.D.mates.find(q => q.id === id); if (m) { const m1 = r => { const c = this.comp(r.c), k = this.model(c); if (!k || (!r.f && !r.e)) return r; const i = this.api.seek(r.f || r.e, k); return i < 0 ? r : { ...r, pick: { t: r.f ? 'f' : 'e', j: i } }; }; this.startMate(null, m); Object.assign(this.md, { a: m1(m.a), b: m1(m.b), ok: !this.bad.has(id) }); this.mark(); this.matePanel(); } } }
}
