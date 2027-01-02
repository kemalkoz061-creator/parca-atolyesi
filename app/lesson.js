// lesson.js — "Teknik resim" dersi: anlatım ilerledikçe şeması adım adım çizilen, istenirse sesli okunan ders ekranı ve okuma çalışmaları
import { $, esc, icon, act, dialog, closeDialog } from './ui.js';
import { Viewer, triangulate } from './viewer.js';
import { chapters, spoken } from './lessondata.js';
import { question, KINDS, useTriangles } from './practice.js';

useTriangles(triangulate);
const KEY = 'parca-atolyesi/ders', FULL = [0, 0, 400, 380], ROUND = 10, still = matchMedia('(prefers-reduced-motion: reduce)');
const ease = k => (k < 0.5 ? 4 * k ** 3 : 1 - (2 - 2 * k) ** 3 / 2), mix = (a, b, e) => a + (b - a) * e, turn = (a, b) => a + ((((b - a) % 360) + 540) % 360) - 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEFS = ['', '2'].map(n => `<pattern id="lsH${n}" width="6.5" height="6.5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path class="hl${n}" d="M1 0V6.5"/></pattern>`).join('');
/* sıkıştırılmış 3B ağlar: mklesson.mjs yazar */
const bytes = t => Uint8Array.from(atob(t), c => c.charCodeAt(0)).buffer, unpack = q => { const faces = [], edges = []; for (let i = 0; i < q.f.length; i += 2) faces.push({ start: q.f[i], count: q.f[i + 1] }); for (let i = 0; i < q.e.length; i += 3) edges.push({ start: q.e[i], count: q.e[i + 1], smooth: !!q.e[i + 2] }); return { pos: Float32Array.from(new Int16Array(bytes(q.p)), v => v / 100), nor: Float32Array.from(new Int8Array(bytes(q.n)), v => v / 127), idx: Uint32Array.from(new Uint16Array(bytes(q.i))), line: Float32Array.from(new Int16Array(bytes(q.l)), v => v / 100), faces, edges, box: q.b }; };

export class Lesson {
  /** api: {paper, guide} dersin sonunda gidilecek yerler */
  constructor(api) {
    this.api = api; this.el = $('lesson'); this.c = this.s = 0; this.playing = false; this.done = {}; this.stat = {};
    try { const m = JSON.parse(localStorage.getItem(KEY)); if (m) { this.c = m.c | 0; this.s = m.s | 0; this.done = m.done || {}; this.stat = m.stat || {}; } } catch { /* ilk kez */ }
    this.el.addEventListener('click', e => this.click(e));
    addEventListener('keydown', e => this.key(e)); addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); });
    if (window.speechSynthesis) { const f = () => { const V = speechSynthesis.getVoices().filter(v => /^tr/i.test(v.lang)); this.voice = V.find(v => /natural|premium|enhanced|geliş/i.test(v.name)) || V[0] || null; if (this.on && this.built) this.foot(); }; f(); speechSynthesis.addEventListener?.('voiceschanged', f); }
  }
  get on() { return !this.el.hidden; }
  get state() { return this.on && this.CH ? { c: this.c, s: this.ch.drill ? 0 : this.s } : null; }
  get ch() { return this.CH[this.c]; }
  get st() { return this.ch.drill ? this.built.step : this.ch.steps[this.s]; }

  /* ---------- açma, kapama ---------- */
  async open(at) {
    if (this.on) return; let { c, s } = at || this; this.from = document.activeElement; this.rest = [...$('app').children].filter(e => e !== this.el); for (const e of this.rest) e.inert = true;
    this.el.innerHTML = `<header><button type="button" data-l="x" aria-label="Dersi kapat">${icon('close')}</button><div class="ttl"><b>Teknik resim</b><span></span></div><button type="button" class="tocb" data-l="toc">${icon('list')}Bölümler</button></header>
      <nav class="toc" aria-label="Bölümler"></nav><div class="board"><svg class="under" aria-hidden="true"></svg><canvas aria-hidden="true"></canvas><svg class="over" role="group" aria-label="Şema"></svg></div>
      <section class="talk" tabindex="-1"><div class="bars" aria-hidden="true"></div><div class="say"><h2></h2><p aria-live="polite">Ders hazırlanıyor.</p><div class="ans"></div></div><footer></footer></section>`;
    this.el.hidden = false; this.q = s => this.el.querySelector(s); this.q('.talk').focus({ preventScroll: true });
    try {
      if (!this.CH) { const r = await fetch(new URL('./lesson.json', import.meta.url)); if (!r.ok) throw new Error('HTTP ' + r.status); const D = await r.json(); for (const k in D.mesh) D.mesh[k] = unpack(D.mesh[k]); this.D = D; this.CH = chapters(D); }
    } catch (e) { console.error(e); if (this.on) this.q('.say p').textContent = 'Ders yüklenemedi. İnternet bağlantını kontrol edip yeniden aç.'; return; }
    if (!this.on) return; this.bx = this.q('.board'); this.now = { cam: FULL, p: null }; this.built = null;
    try { const v = this.view = new Viewer(this.q('canvas'), Object.assign(document.createElement('canvas'), { width: 84, height: 84 }), {}); v.fitted = true; v.drawCube = () => {}; v.setInk('#12151b'); v.setColor('#e6eaee'); } catch { this.view = null; } // 3B açılamazsa şemalar yine çalışır
    this.ro = new ResizeObserver(() => this.apply()); this.ro.observe(this.bx); this.touch(this.bx);
    c = clamp(c, 0, this.CH.length - 1); s = this.CH[c].drill ? 0 : clamp(s, 0, this.CH[c].steps.length - 1); this.go(c, s);
  }
  close() {
    if (!this.on) return; this.pause(); cancelAnimationFrame(this.raf); this.ro?.disconnect(); const v = this.view; if (v) { cancelAnimationFrame(v.raf); v.render = v.invalidate = () => {}; try { v.R.dispose(); v.R.forceContextLoss(); } catch { /* zaten kapandı */ } this.view = null; } // sırada bekleyen çizim kapanan ekrana gitmesin
    this.el.hidden = true; this.el.innerHTML = ''; this.built = null; for (const e of this.rest) e.inert = false; if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* çerçeve izin vermezse sorun değil */ } this.from?.focus?.({ preventScroll: true }); this.api.closed?.();
  }
  keep() { try { localStorage.setItem(KEY, JSON.stringify({ c: this.c, s: this.ch.drill ? 0 : this.s, done: this.done, stat: this.stat })); } catch { /* yalnızca bu oturumda hatırlanır */ } }

  /* ---------- okuma çalışması: menü (0), on soru (1–10), sonuç (11) ---------- */
  unit(c, s) {
    const ch = this.CH[c]; if (!ch.drill) return ch; if (s === 0) return ch.menu; const R = this.run;
    if (s <= ROUND) return (R.q[s - 1] ||= question(R.kind, this.stat, s - 1, R.q[s - 2]?.kind));
    const n = R.res.filter(v => v).length, miss = {}; R.q.forEach((q, i) => { if (!R.res[i]) miss[q.kind] = (miss[q.kind] || 0) + 1; }); const weak = Object.keys(miss).sort((a, b) => miss[b] - miss[a])[0];
    return ch.result(R.res, { result: 1, weak: R.kind === 'kar' && miss[weak] > 1 ? weak : null, t: `İlk denemede doğru: ${n} / ${ROUND}. ${n >= 9 ? 'Resim okumayı oturtmuşsun.' : n >= 6 ? 'İyi gidiyorsun, bir tur daha yaparsan oturur.' : 'Acele etme. Yanlış yaptıklarının açıklamasını okuyup bir tur daha yap.'}` });
  }
  start(kind) { this.run = { kind, q: [], res: [] }; this.go(this.c, 1); }
  mark(ok) { const i = this.s - 1, R = this.run; if (!this.ch.drill || this.s < 1 || this.s > ROUND || R.res[i] !== undefined) return; R.res[i] = ok ? 1 : 0; const k = R.q[i].kind, [r, n] = this.stat[k] || [0, 0]; this.stat[k] = [r + (ok ? 1 : 0), n + 1]; this.keep(); }

  /* ---------- adım gösterme ---------- */
  go(c, s, fwd = true) {
    clearTimeout(this.tm); const unit = this.unit(c, s), fresh = this.built !== unit, newCh = this.c !== c || !this.vis, old = fresh ? new Set() : this.vis; this.c = c; this.s = s; this.won = false; this.tried = !!this.run?.res && this.CH[c].drill && this.run.res[s - 1] !== undefined;
    const ch = this.ch, over = this.q('.over'), under = this.q('.under'); if (fresh) {
      this.built = unit; if (ch.test && s === 0) this.score = 0;
      const put = b => `<g class="cam">${unit.items.map((q, i) => (!!q.b === b ? `<g class="it off" data-i="${i}"${q.tap ? ` data-tap="${q.tap}" tabindex="-1" role="button" aria-label="${esc(q.name)}"` : ''}>${q.svg}</g>` : '')).join('')}<g class="ext"></g></g>`;
      under.innerHTML = put(true); over.innerHTML = `<defs>${DEFS}</defs>${put(false)}`; this.nodes = unit.items.map((q, i) => this.el.querySelector(`.it[data-i="${i}"]`));
    }
    this.keep(); const st = this.st, vis = this.vis = new Set(), hot = st.hot || [], at = ch.drill ? 0 : s; let n = 0; if (fresh || newCh) { this.q('.ttl span').textContent = ch.drill ? ch.title : `${c + 1}. ${ch.title}`; this.toc(); }
    unit.items.forEach((q, i) => {
      const on = st.only ? st.only.includes(q.id) || (st.show || []).includes(q.id) : at >= q.a && at < q.z && !(q.skip || []).includes(at), g = this.nodes[i]; if (on) vis.add(i);
      const isNew = on && !old.has(i) && fwd; g.classList.toggle('off', !on); g.classList.toggle('new', isNew); if (isNew) g.style.setProperty('--i', Math.min(n++, 9)); g.classList.toggle('hot', on && hot.includes(q.id)); g.classList.toggle('tap', on && !!st.tap && !!q.tap); if (q.tap) g.tabIndex = on && st.tap ? 0 : -1;
    });
    this.q('.over .ext').innerHTML = (st.extra || []).map(q => `<g class="it">${q.svg}</g>`).join(''); this.bars();
    const say = this.q('.say'); say.scrollTop = 0; say.classList.toggle('ask', !!st.q); this.q('.say h2').textContent = ch.title; this.q('.say p').textContent = st.t || st.q; this.answers(); this.foot(); this.move(st, fwd); if (this.playing) this.tell();
  }
  bars() {
    const ch = this.ch, s = this.s, el = this.q('.bars'); if (!ch.drill) { el.innerHTML = ch.steps.map((_, i) => `<i class="${i < s ? 'was' : i === s ? 'is' : ''}"></i>`).join(''); return; }
    el.innerHTML = Array.from({ length: s ? ROUND : 1 }, (_, i) => `<i class="${!s ? '' : this.run.res[i] ? 'was' : this.run.res[i] === 0 ? 'bad' : i === s - 1 ? 'is' : ''}"></i>`).join('');
  }
  answers() {
    const st = this.st, a = this.q('.ans'), why = '<p class="why" role="status"></p>';
    if (st.pics) a.innerHTML = `<div class="pics">${st.pics.map((o, i) => `<button type="button" data-o="${i}" aria-label="${i + 1}. seçenek">${o[0]}</button>`).join('')}</div>${why}`;
    else if (st.o) a.innerHTML = `<div class="opts">${st.o.map((o, i) => `<button type="button" data-o="${i}">${esc(o[0])}</button>`).join('')}</div>${why}`;
    else if (st.tap) a.innerHTML = why;
    else if (st.menu) a.innerHTML = `<div class="opts two">${Object.entries(KINDS).map(([k, [t, d]]) => { const [r, n] = this.stat[k] || [0, 0]; return `<button type="button" data-d="${k}"><span><b>${t}</b><small>${d}</small></span>${n ? `<i>${r}/${n}</i>` : ''}</button>`; }).join('')}</div>`;
    else if (st.result) a.innerHTML = `<div class="acts">${st.weak ? act('d:' + st.weak, 'reset', `Yalnızca ${KINDS[st.weak][0].toLocaleLowerCase('tr')}`) : ''}${act('d:', 'list', 'Başka çalışma seç')}</div>`;
    else if (st.end) a.innerHTML = `<p class="why ok">İlk denemede doğru: ${this.score || 0} / ${this.ch.steps.length - 1}</p><div class="acts">${act('paper', 'paper', 'Parçamın teknik resmi')}${act('guide', 'steps', 'İlk parçamı çiz')}${act('again', 'reset', 'Dersi baştan al')}</div>`;
    else a.innerHTML = '';
  }
  foot() {
    const st = this.st, drill = this.ch.drill, last = !drill && this.s === this.ch.steps.length - 1, nx = this.CH[this.c + 1], ask = st.q && !this.won, lab = this.voice ? 'Sesli anlat' : 'Oynat';
    const main = drill ? (st.menu ? 'Karışık başla' : st.result ? 'On soru daha' : ask ? 'Geç' : this.s === ROUND ? 'Sonucu gör' : 'Sıradaki soru') : ask ? 'Geç' : last ? (nx?.drill ? 'Çalışmaya geç' : 'Sonraki bölüm') : 'Devam';
    this.q('footer').innerHTML = `<button type="button" class="act" data-l="prev" aria-label="Geri"${this.c + this.s === 0 ? ' disabled' : ''}>${icon('left')}</button>${st.menu || st.result ? '' : `<button type="button" class="act" data-l="play" aria-pressed="${this.playing}">${icon(this.playing ? 'pause' : this.voice ? 'sound' : 'play')}${this.playing ? 'Durdur' : lab}</button>`}<button type="button" class="act${ask ? '' : ' main'}" data-l="next">${main}</button>`;
  }
  toc() {
    const rows = f => { let part = ''; return this.CH.map((c, i) => `${c.part && c.part !== part ? `<h3>${part = c.part}</h3>` : ''}${f(c, i)}`).join(''); }, cur = i => (i === this.c ? ' aria-current="true"' : ''), no = (c, i) => (c.drill ? icon('reset') : i + 1);
    this.q('.toc').innerHTML = rows((c, i) => `<button type="button" data-ch="${i}"${cur(i)}><b>${no(c, i)}</b><span>${c.title}</span>${this.done[i] ? icon('check') : ''}</button>`); this.q('.toc [aria-current]')?.scrollIntoView({ block: 'nearest' });
    this.tocRow = () => rows((c, i) => `<button type="button" data-a="ch" data-c="${i}"${cur(i)}><b class="no">${no(c, i)}</b><span><b>${c.title}</b></span>${this.done[i] ? icon('check') : ''}</button>`);
  }
  next() {
    const ch = this.ch; if (ch.drill) { if (this.s === 0) this.start('kar'); else if (this.s > ROUND) this.start(this.run.kind); else { this.mark(0); this.go(this.c, this.s + 1); } return; }
    if (this.s + 1 < ch.steps.length) this.go(this.c, this.s + 1); else { this.done[this.c] = 1; if (this.c + 1 < this.CH.length) this.go(this.c + 1, 0); else this.keep(); }
  }
  prev() { if (this.s > 0) this.go(this.c, this.s - 1, false); else if (this.c > 0) this.go(this.c - 1, this.CH[this.c - 1].steps.length - 1, false); }

  /* ---------- soru ---------- */
  reply(ok, why, btn) {
    if (this.won) return; if (ok && !this.tried && this.ch.test) this.score = (this.score || 0) + 1; this.mark(ok && !this.tried); this.tried = true; this.won = ok; const w = this.q('.why'), st = this.st; w.textContent = why; w.className = 'why ' + (ok ? 'ok' : 'no'); btn?.classList.add(ok ? 'ok' : 'no');
    if (ok) { for (const b of this.el.querySelectorAll('[data-o]')) b.disabled = true; if (st.after) this.reveal(st); } this.bars();
    const s = this.q('.say'); s.scrollTop = s.scrollHeight; this.foot(); if (this.playing) this.read(why, () => { if (ok) this.next(); });
  }
  /** Doğru cevaptan sonra çözümü şemada gösterir */
  reveal(st) {
    const { show = [], hot = [], f, cam } = st.after, I = this.built.items; I.forEach((q, i) => { const g = this.nodes[i]; if (show.includes(q.id)) { g.classList.remove('off'); g.classList.add('new'); g.style.setProperty('--i', 0); this.vis.add(i); } if (hot.includes(q.id)) g.classList.add('hot'); }); if (f || cam) this.move({ f: f || st.f, cam: cam || st.cam }, true);
  }
  click(e) {
    const b = e.target.closest('button,[data-tap]'); if (!b || (!this.CH && b.dataset.l !== 'x')) return; const d = b.dataset;
    if (d.o !== undefined) { const o = (this.st.pics || this.st.o)[d.o], k = this.st.pics ? 2 : 1; this.reply(!!o[k], o[k + 1], b); return; }
    if (d.tap) { if (!this.st.tap || this.won) return; const ok = d.tap === this.st.tap; b.classList.add(ok ? 'hot' : 'miss'); if (!ok) setTimeout(() => b.classList.remove('miss'), 1400); this.reply(ok, ok ? this.st.yes : typeof this.st.no === 'function' ? this.st.no(d.tap) : this.st.no); return; }
    if (d.ch) { this.go(+d.ch, 0); return; } if (d.d) { this.start(d.d); return; }
    if (d.a?.startsWith('d:')) { if (d.a.length > 2) this.start(d.a.slice(2)); else this.go(this.c, 0); return; }
    if (d.a) { if (d.a === 'again') { this.done = {}; this.go(0, 0); } else { this.done[this.c] = 1; this.keep(); this.close(); this.api[d.a]?.(); } return; }
    ({ x: () => this.close(), next: () => this.next(), prev: () => this.prev(), play: () => (this.playing ? this.pause() : this.play()), toc: () => { const w = dialog('Bölümler', `<div class="menu lstoc">${this.tocRow()}</div>`, { ch: q => { closeDialog(); this.go(+q.dataset.c, 0); } }); w.querySelector('[aria-current]')?.scrollIntoView({ block: 'center' }); } })[d.l]?.();
  }
  key(e) {
    if (!this.on || $('dlg').open || e.ctrlKey || e.metaKey || e.altKey) return; if (e.key === 'Escape') { this.close(); return; } if (!this.CH) return; const f = document.activeElement;
    if (e.key === 'ArrowRight') this.next(); else if (e.key === 'ArrowLeft') this.prev(); else if ((e.key === 'Enter' || e.key === ' ') && f?.dataset.tap) f.dispatchEvent(new MouseEvent('click', { bubbles: true })); else return; e.preventDefault();
  }

  /* ---------- sesli anlatım ---------- */
  play() { this.playing = true; this.foot(); this.tell(); }
  pause() { if (!this.playing) return; this.playing = false; clearTimeout(this.tm); this.u = null; window.speechSynthesis?.cancel(); if (this.on && this.built) this.foot(); }
  tell() { const st = this.st, opt = st.o ? ' ' + st.o.map(o => o[0]).join('. ') + '.' : ''; this.read((st.s || st.t || st.q) + (this.voice ? opt : ''), () => { if (st.q) return; if (st.end || st.menu || st.result) this.pause(); else this.next(); }); }
  /** Metni okur; Türkçe ses yoksa okuma süresi kadar bekler. Bitince done */
  read(t, done) {
    clearTimeout(this.tm); const end = u => { if (!this.playing || (u && this.u !== u)) return; this.u = null; clearTimeout(this.tm); this.tm = setTimeout(() => { if (this.playing) done(); }, 700); };
    if (!this.voice) { this.tm = setTimeout(() => end(), 900 + t.length * 58); return; }
    const S = speechSynthesis, busy = S.speaking || S.pending, u = this.u = Object.assign(new SpeechSynthesisUtterance(spoken(t)), { lang: 'tr-TR', voice: this.voice, rate: 0.98 }); u.onend = () => end(u); u.onerror = e => { if (!/interrupted|canceled/.test(e.error)) end(u); };
    const say = () => { if (this.u !== u) return; S.speak(u); this.tm = setTimeout(() => end(u), 6000 + t.length * 130); }; // bazı telefonlar bitiş olayını atlar
    if (busy) { S.cancel(); this.tm = setTimeout(say, 80); } else say(); // telefon ilk sesi ancak dokunuşun içinde başlatır
  }

  /* ---------- hareket: kamera ve üç boyutlu parça ---------- */
  move(st, anim) {
    cancelAnimationFrame(this.raf); const N = this.now, seq = [].concat(st.f || []), cam0 = N.cam, cam1 = st.cam || FULL, v = this.view, cv = this.q('canvas'); let from = N.p; anim = anim && !still.matches; cv.classList.toggle('off', !seq.length || !v); this.bx.classList.toggle('free', !!seq.at(-1)?.free);
    if (seq.length && v) { const m = seq[0].m; if (this.mesh !== m || v !== this.mv) { this.mesh = m; this.mv = v; this.pk = this.ck = ''; v.section = null; v.setModel(typeof m === 'string' ? this.D.mesh[m] : m); from = null; } this.look(seq.at(-1)); }
    let T = 0; const plan = seq.map(p => { const ms = anim ? p.ms ?? 850 : 0, w = anim ? p.wait || 0 : 0, q = { p, a: T + w, b: T + w + ms }; T = q.b; return q; }), end = Math.max(T, anim ? 700 : 0), t0 = performance.now(), last = seq.at(-1);
    if (!from && plan.length) from = { ...plan[0].p }; if (from && !anim) from = { ...last }; const base = plan.length ? [from, ...plan.map(q => q.p)] : [];
    this.held = this.grab = false; const tick = now => {
      const t = Math.max(0, now - t0); if (!this.grab) { const e = end ? ease(Math.min(1, t / 700)) : 1; N.cam = cam1.map((b, i) => mix(cam0[i], b, anim ? e : 1)); if (t >= 700) this.grab = true; }
      if (plan.length && !this.held) {
        let i = plan.findIndex(q => t < q.b); if (i < 0) i = plan.length - 1; const q = plan[i], k = q.b > q.a ? clamp((t - q.a) / (q.b - q.a), 0, 1) : 1, z = ease(k), a = base[i], b = q.p;
        N.p = { ...b, yaw: mix(a.yaw, turn(a.yaw, b.yaw), z), pitch: mix(a.pitch, b.pitch, z), x: mix(a.x, b.x, z), y: mix(a.y, b.y, z), s: mix(a.s, b.s, z), t: b.t.map((w, j) => mix(a.t[j], w, z)) }; this.slice(b.cut ? [b.cut[0], mix(b.cut[1], b.cut[2], z)] : null);
        if (t >= end && last.sway && anim) N.p.yaw = last.yaw + 16 * Math.sin((t - end) / 1500);
      }
      this.apply(); if (t < end || (last?.sway && anim && !this.held && !document.hidden)) this.raf = requestAnimationFrame(tick);
    };
    tick(t0);
  }
  look(p) { // boyalı yüzler ([yüz numaraları, renk, saydamlık]) ve saydam görünüş
    const v = this.view, k = JSON.stringify([p.paint, p.xray]); if (k === this.pk) return; this.pk = k; v.setStyle(p.xray ? 'xray' : 'edges'); v.clear(v.extra); for (const [ids, col, op] of p.paint || []) if (ids.length) v.extra.add(v.faceMesh(ids, col, op));
  }
  slice(c) { const k = c ? c[1].toFixed(2) : ''; if (k === this.ck || !this.view) return; this.ck = k; this.view.cut(c ? { n: c[0], d: c[1] } : null); }
  /** Tahtanın o anki yakınlığı ve kayması */
  frame() { const W = this.bx.clientWidth, H = this.bx.clientHeight, [x, y, w, h] = this.now.cam, k = Math.min(W / w, H / h); return { W, H, k, ox: W / 2 - (x + w / 2) * k, oy: H / 2 - (y + h / 2) * k }; }
  apply() {
    if (!this.on || !this.now) return; const { W, H, k, ox, oy } = this.frame(); if (!W || !H) return;
    for (const g of this.el.querySelectorAll('.cam')) g.setAttribute('transform', `translate(${ox.toFixed(2)} ${oy.toFixed(2)}) scale(${k.toFixed(4)})`);
    const v = this.view, p = this.now.p; if (!v || !p || this.q('canvas').classList.contains('off')) return; if (v.W !== W || v.H !== H) v.resize();
    v.yaw = p.yaw; v.pitch = p.pitch; v.t = p.t; v.s = p.s * k; v.inset = { l: 2 * (ox + p.x * k) - W, r: 0, t: 2 * (oy + p.y * k) - H, b: 0 }; v.render();
  }
  /** m noktasını sabit tutarak f kat yakınlaştırır, d kadar kaydırır */
  zoom(f, m, d) {
    const { W, H, k, ox, oy } = this.frame(), k0 = Math.min(W / 400, H / 380), q = [(m[0] - d[0] - ox) / k, (m[1] - d[1] - oy) / k], z = clamp(k * f, k0, k0 * 10), w = W / z, h = H / z, mid = (c, size, full) => (size >= full ? full / 2 : clamp(c, size / 2 - 20, full - size / 2 + 20));
    const cx = mid((W / 2 - m[0]) / z + q[0], w, 400), cy = mid((H / 2 - m[1]) / z + q[1], h, 380); this.grab = true; this.now.cam = [cx - w / 2, cy - h / 2, w, h]; this.apply();
  }
  /** Bir parmak: serbest adımda parçayı çevirir, yakınlaşılmışsa kağıdı kaydırır. İki parmak ya da tekerlek: yakınlaştırır */
  touch(el) {
    const P = new Map(); let g = null, pin = null; const at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, pair = () => { const [a, b] = [...P.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]) || 1, m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }, on = (n, f) => el.addEventListener(n, f, { passive: false });
    const hold = e => { try { el.setPointerCapture(e.pointerId); } catch { /* parmak kalkmış olabilir */ } };
    on('pointerdown', e => { P.set(e.pointerId, at(e)); if (P.size > 1) { pin = pair(); g = null; hold(e); } else g = { p: at(e), free: el.classList.contains('free') }; });
    on('pointermove', e => {
      if (!P.has(e.pointerId)) return; const p = at(e); P.set(e.pointerId, p); if (pin && P.size > 1) { const n = pair(); this.zoom(n.d / pin.d, n.m, [n.m[0] - pin.m[0], n.m[1] - pin.m[1]]); pin = n; return; } if (!g) return;
      if (!g.on) { if (Math.hypot(p[0] - g.p[0], p[1] - g.p[1]) < 7) return; g.on = true; hold(e); } const dx = p[0] - g.p[0], dy = p[1] - g.p[1], q = this.now.p; g.p = p;
      if (g.free && q) { this.held = true; this.now.p = { ...q, yaw: q.yaw - dx * 0.45, pitch: clamp(q.pitch + dy * 0.45, -90, 90) }; this.apply(); } else if (!g.free) this.zoom(1, p, [dx, dy]);
    });
    for (const n of ['pointerup', 'pointercancel']) on(n, e => { P.delete(e.pointerId); if (P.size < 2) pin = null; g = null; });
    on('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), at(e), [0, 0]); });
  }
}
