// store.js — Parçaları saklar: her zaman bu cihazda, oturum açıksa Claude hesabında da (telefon ve bilgisayar aynı listeyi görür)
const KEY = 'parca-atolyesi/1', LIMIT = 240000;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || { parts: {} }; } catch { return { parts: {} }; } };

export class Store {
  constructor({ change, notice }) { Object.assign(this, { change, notice, d: read(), q: new Map(), busy: new Set(), mem: new Map() }); }
  write() {
    try { localStorage.setItem(KEY, JSON.stringify(this.d)); this.full = false; } // yer yoksa yalnızca bellekte kalır
    catch (e) { if (e?.name === 'QuotaExceededError' && !this.col && !this.full) { this.full = true; this.notice?.('Bu cihazda yer kalmadı, son değişiklikler kaydedilemiyor. Parçalarım’dan yedek al, eski parçaları sil.'); } }
  }
  list() { return Object.entries(this.d.parts).map(([id, p]) => ({ id, ...p })).sort((a, b) => b.at - a.at); }
  get(id) { const p = this.d.parts[id]; return p ? { ...JSON.parse(p.json), id } : null; }
  get last() { return this.d.last; } set last(id) { this.d.last = id; this.write(); }
  get seen() { return this.d.seen; } set seen(v) { this.d.seen = v; this.write(); }
  get cloud() { return !!this.col; }

  save(part, thumb) {
    const { id, ...rest } = part, json = JSON.stringify(rest), old = this.d.parts[id]; if (old && old.json === json) return;
    const p = this.d.parts[id] = { name: part.name, at: Date.now(), thumb: thumb || old?.thumb || '', json }; this.d.last = id; this.write(); this.push(id, p);
  }
  /** Yedek dosyasındaki parçaları geri koy; bu cihazdaki daha yeniyse ona dokunma */
  restore(L) {
    let n = 0;
    for (const q of L) { if (!/^[\w-]{1,40}$/.test(q?.id || '') || !Array.isArray(q.part?.features)) continue; const old = this.d.parts[q.id], at = +q.at || 1; if (old && old.at >= at) continue; const p = this.d.parts[q.id] = { name: String(q.part.name || 'Parça'), at, thumb: /^data:image\//.test(q.thumb) ? q.thumb : '', json: JSON.stringify(q.part) }; this.push(q.id, p); n++; }
    this.write(); return n;
  }
  remove(id) { const p = this.d.parts[id]; delete this.d.parts[id]; this.write(); this.q.delete(id); if (p && this.col) this.col.doc(id).delete().catch(() => {}); this.change(); }

  /* ---------- hesapla eşitleme ---------- */
  async connect() {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), uid = await user?.id(); if (!db || !uid) return;
      this.col = db.collection('data/users/' + uid); this.col.onSnapshot(s => this.merge(s), () => { this.col = null; });
    } catch { this.col = null; }
  }
  merge(s) {
    const have = new Set(); let moved = false;
    for (const q of s.docs) {
      const d = q.data(); if (!d) continue; if (d.blob) { this.mem.set(q.id.slice(2), d.blob); continue; } if (!d.json) continue; have.add(q.id); const mine = this.d.parts[q.id];
      if (!mine || d.at > mine.at) { this.d.parts[q.id] = { name: String(d.name || ''), at: +d.at || 0, thumb: /^data:image\//.test(d.thumb) ? d.thumb : '', json: String(d.json), up: 1 }; moved = true; } else mine.up = 1;
    }
    if (!s.metadata.fromCache) for (const [id, p] of Object.entries(this.d.parts)) if (!have.has(id)) { if (p.up && !this.q.has(id) && !this.busy.has(id) && id !== this.d.last) { delete this.d.parts[id]; moved = true; } else if (!p.up) this.push(id, p); }
    this.write(); if (moved) this.change();
  }
  push(id, p) { if (!this.col) return; if (p.json.length > LIMIT) { if (!this.told) this.notice?.('Bu parça hesaba kaydedilemeyecek kadar büyük. “Proje dosyası” olarak indir.'); this.told = 1; return; } this.q.set(id, { name: p.name, at: p.at, thumb: p.thumb, json: p.json }); this.flush(id); }
  async flush(id) {
    if (this.busy.has(id)) return; this.busy.add(id); let tries = 0;
    while (this.q.has(id) && this.col) { const d = this.q.get(id); this.q.delete(id); try { await this.col.doc(id).set(d); if (this.d.parts[id]) this.d.parts[id].up = 1; } catch (e) { if (e?.code === 'unavailable' && !tries++) { await new Promise(r => setTimeout(r, 900 + Math.random() * 600)); if (!this.q.has(id)) this.q.set(id, d); } else { if (e?.code === 'quota_exceeded') this.notice?.('Hesaptaki yer doldu. Kullanmadığın parçaları sil.'); break; } } }
    this.busy.delete(id); this.write();
  }

  /* ---------- içe alınan STEP dosyaları ---------- */
  async idb() { return this.db || (this.db = await new Promise((yes, no) => { const r = indexedDB.open('parca-atolyesi', 1); r.onupgradeneeded = () => r.result.createObjectStore('blobs'); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); })); }
  async putBlob(id, text) {
    this.mem.set(id, text); try { const d = await this.idb(); d.transaction('blobs', 'readwrite').objectStore('blobs').put(text, id); } catch { /* yalnızca bellekte */ }
    if (this.col && text.length < LIMIT) this.col.doc('b_' + id).set({ blob: text }).catch(() => {});
  }
  async getBlob(id) {
    if (this.mem.has(id)) return this.mem.get(id);
    try { const d = await this.idb(), t = await new Promise((yes, no) => { const r = d.transaction('blobs').objectStore('blobs').get(id); r.onsuccess = () => yes(r.result); r.onerror = () => no(r.error); }); if (t) { this.mem.set(id, t); return t; } } catch { /* yok */ }
    return null;
  }
}
