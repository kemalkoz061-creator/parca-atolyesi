// engine.js — Sayfanın çekirdekle konuştuğu yer. Yeniden hesaplamada yalnızca son istek beklenir.
// Çekirdek bir işlemde çökerse yenisi açılır, parça geri yüklenir ve çökerten işlem hatalı diye işaretlenir.
export class Engine {
  constructor({ progress, ready, failed }) {
    Object.assign(this, { progress, onReady: ready, failed, wait: new Map(), n: 0, ok: false, blobs: new Map(), poison: new Set(), last: [], gen: 0 }); this.start();
  }
  start() {
    try {
      this.w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
      this.w.onmessage = e => this.got(e.data);
      this.w.onerror = e => { if (!this.ok) this.local(); else this.failed?.(e.message); };
    } catch { this.local(); }
  }
  async local() { // işçi kurulamadıysa aynı çekirdeği sayfada çalıştır
    this.w?.terminate(); this.w = null;
    try { const h = this.h = await import('./host.js'); await h.load(p => this.got({ load: p })); this.got({ load: 1, ready: true }); for (const [id, q] of this.wait) this.run(id, q.cmd, q.args); } catch (e) { this.got({ fail: String(e?.message || e) }); }
  }
  run(id, cmd, args) { setTimeout(() => { try { this.got({ id, r: this.h.handle(cmd, args) }); } catch (e) { this.got({ id, err: String(e?.message || e), crash: e?.crash || this.h.crashed(e) }); } }); }
  got(d) {
    if (d.load !== undefined) { this.progress?.(d.load); if (d.ready) { this.ok = true; this.up?.(); this.onReady?.(); } return; }
    if (d.fail) { this.failed?.(d.fail); return; }
    const q = this.wait.get(d.id); if (!q) return; this.wait.delete(d.id); d.err ? q.no(Object.assign(new Error(d.err), { crash: d.crash })) : q.yes(d.r);
  }
  send(cmd, args = {}) { return new Promise((yes, no) => { const id = ++this.n; this.wait.set(id, { yes, no, cmd, args }); if (this.w) this.w.postMessage({ id, cmd, args }); else if (this.ok) this.run(id, cmd, args); }); }
  /** Çöken çekirdeğin yerine yenisini aç */
  async restart() {
    for (const q of this.wait.values()) q.no(new Error('Motor yeniden başladı')); this.wait.clear(); this.ok = false; this.gen++; // montaj parçaları yeni çekirdeğe yeniden verilir
   
    const up = new Promise(r => { this.up = r; }); if (this.w) { this.w.terminate(); this.start(); } else this.local(); await up; this.up = null;
    for (const b of this.blobs.values()) await this.send('blob', b);
  }
  async call(cmd, args) {
    if (cmd === 'blob') this.blobs.set(args.id, args);
    try { return await this.send(cmd, args); } catch (e) { if (e.crash) { await this.restart(); await this.solid(this.last); } throw e; }
  }
  async solid(f) {
    const at = i => JSON.stringify(f.slice(0, i + 1));
    for (let go = 0; ; go++) {
      try { const r = await this.send('rebuild', { features: f.map((q, i) => (this.poison.has(at(i)) ? { ...q, bad: 1 } : q)) }); this.last = f; return r; }
      catch (e) { const i = f.findIndex(q => q.id === e.crash); if (i < 0 || go > 3) throw e; this.poison.add(at(i)); await this.restart(); }
    }
  }
  /** Son istek dışında kalanlar null döner. */
  async rebuild(features) {
    if (!features.length) { this.next?.yes(null); this.next = null; return { status: [], frames: {}, model: null }; } // boş parça için çekirdek gerekmez
    const f = JSON.parse(JSON.stringify(features)); if (this.busy) { this.next?.yes(null); return new Promise(yes => { this.next = { f, yes }; }); }
    this.busy = true; let r = null; try { r = await this.solid(f); } catch (e) { this.failed?.(e.message); }
    this.busy = false; if (this.next) { const n = this.next; this.next = null; this.rebuild(n.f).then(n.yes); return null; } return r;
  }
}
