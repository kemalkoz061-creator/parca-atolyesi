// paper.js — Teknik resim kağıdı: kaydırma, yakınlaştırma, ölçü seçme ve taşıma
import { toSVG, nearCurve } from './drawing.js';

export class Paper {
  constructor(el, api) {
    Object.assign(this, { el, api, ptr: new Map(), x: 0, y: 0, k: 1 }); el.innerHTML = '<div class="sheet"></div>'; this.sheet = el.firstChild;
    const on = (n, f) => el.addEventListener(n, f.bind(this), { passive: false });
    on('pointerdown', this.down); on('pointermove', this.move); on('pointerup', this.up); on('pointercancel', e => { this.ptr.delete(e.pointerId); this.g = null; });
    on('wheel', e => { e.preventDefault(); const [x, y] = this.at(e); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), x, y); });
    new ResizeObserver(() => { const w = el.clientWidth; if (this.d && w && !this.moved && w !== this.w) this.fit(); }).observe(el); // yalnızca genişlik değişince; panel açılınca kağıt kaymasın
  }
  at(e) { const r = this.el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }
  set(d, sel = null) { const first = !this.d || this.d.W !== d.W || this.d.H !== d.H; this.d = d; this.sel = sel; this.sheet.innerHTML = toSVG(d, { sel }); this.svg = this.sheet.firstChild; this.svg.removeAttribute('width'); this.svg.removeAttribute('height'); if (first) this.fit(); else this.place(); }
  fit() { const w = this.w = this.el.clientWidth, h = this.el.clientHeight; if (!w || !this.d) return; const m = Math.min(16, w * 0.02), { W, H } = this.d, up = 58, tb = document.getElementById('tabs')?.getBoundingClientRect(), lt = tb?.width ? tb.right - this.el.getBoundingClientRect().left + 8 : 16, A = Math.min((w - 2 * m) / W, (h - up - m) / H), B = Math.min((w - lt - m) / W, (h - 2 * m) / H);
    // sekmelerin altında kalmasın: dar ekranda kağıt altlarına, yatay telefonda yanlarına yerleşir
    if (A >= B) { this.k = A; this.x = (w - W * A) / 2; this.y = up + Math.max(0, (h - up - m - H * A) / 2.6); } else { this.k = B; this.x = lt + (w - lt - m - W * B) / 2; this.y = (h - H * B) / 2; }
    this.moved = false; this.place(); }
  place() { this.sheet.style.width = this.d.W * this.k + 'px'; this.sheet.style.height = this.d.H * this.k + 'px'; this.sheet.style.transform = `translate(${this.x}px,${this.y}px)`; }
  zoom(f, x, y) { const k = Math.max(0.6, Math.min(40, this.k * f)); this.x = x - (x - this.x) * k / this.k; this.y = y - (y - this.y) * k / this.k; this.k = k; this.moved = true; this.place(); }
  mm(p) { return [(p[0] - this.x) / this.k, (p[1] - this.y) / this.k]; }
  hit(p, touch) { const [x, y] = this.mm(p), t = (touch ? 12 : 4) / this.k; return this.d.hot.filter(h => Math.abs(x - h.c[0]) < h.w / 2 + t && Math.abs(y - h.c[1]) < h.h / 2 + t).sort((a, b) => Math.hypot(a.c[0] - x, a.c[1] - y) - Math.hypot(b.c[0] - x, b.c[1] - y))[0]?.id || null; }
  pair() { const [a, b] = [...this.ptr.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
  down(e) {
    if (!this.d) return; e.preventDefault(); this.el.setPointerCapture(e.pointerId); const p = this.at(e); this.ptr.set(e.pointerId, p); if (this.ptr.size > 1) { this.pin = this.pair(); this.g = null; return; }
    const touch = e.pointerType !== 'mouse', id = this.api.adding() ? null : this.hit(p, touch); this.g = { p, last: p, id: id && id === this.sel ? id : null, hit: id, touch };
  }
  move(e) {
    if (!this.ptr.has(e.pointerId)) return; const p = this.at(e); this.ptr.set(e.pointerId, p);
    if (this.pin && this.ptr.size > 1) { const n = this.pair(); this.x += n.m[0] - this.pin.m[0]; this.y += n.m[1] - this.pin.m[1]; this.zoom(n.d / (this.pin.d || 1), ...n.m); this.pin = n; return; }
    const g = this.g; if (!g) return; if (!g.moved && Math.hypot(p[0] - g.p[0], p[1] - g.p[1]) < (g.touch ? 9 : 4)) return; g.moved = true; const dx = p[0] - g.last[0], dy = p[1] - g.last[1]; g.last = p;
    if (g.id) this.api.onMove(g.id, dx / this.k, dy / this.k); else { this.x += dx; this.y += dy; this.moved = true; this.place(); }
  }
  up(e) {
    this.ptr.delete(e.pointerId); if (this.pin) { if (this.ptr.size < 2) this.pin = null; this.g = null; return; } const g = this.g; this.g = null; if (!g) return;
    if (g.moved) { if (g.id) this.api.onMoved(); return; }
    if (this.api.adding()) { const [x, y] = this.mm(g.p); this.api.onCurve(nearCurve(this.d, x, y, (g.touch ? 18 : 8) / this.k), [x, y]); } else this.api.onSel(g.hit);
  }
}
