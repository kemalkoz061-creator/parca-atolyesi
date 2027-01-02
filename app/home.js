// home.js — Giriş sayfası: resimli teknik resim ansiklopedisi, ders, örnekler ve kendi parçaların
import { $, esc, icon, act, dialog, closeDialog } from './ui.js';
import { ENTRIES, CHAPTERS, PLATE, plate } from './sozluk.js';
import { SAMPLES, ASMS } from './samples.js';
import { figure } from './ornek.js';

const fold = t => String(t).toLocaleLowerCase('tr').replace(/[ıi̇]/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g').replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c').replace(/’/g, '');
const fig = (svg, box = '0 0 96 72') => `<span class="fig sema"><svg viewBox="${box}" aria-hidden="true">${svg}</svg></span>`;
const ALL = [...ASMS, ...SAMPLES], byId = new Map(ENTRIES.map(e => [e.id, e])), GROUPS = [...new Set(ENTRIES.map(e => e.grup))];
const progress = () => { try { return JSON.parse(localStorage.getItem('parca-atolyesi/ders')) || {}; } catch { return {}; } };

export class Home {
  /** api: {store, item, fresh(), open(id), sample(örnek, resim), parts(), file(), lesson(yer)} */
  constructor(api) {
    this.api = api; this.el = $('home'); this.el.addEventListener('click', e => this.click(e));
    this.el.addEventListener('input', e => { if (e.target.type === 'search') this.find(e.target.value); });
    this.el.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.classList.contains('spot')) { e.preventDefault(); this.entry(e.target.dataset.e, e.target.dataset.n); } });
  }
  get on() { return !this.el.hidden; }
  show() {
    if (!this.on) { this.rest = ['left', 'stage', 'tools'].map($); for (const e of this.rest) e.inert = true; this.el.hidden = false; }
    this.render(); this.el.scrollTop = 0; this.api.changed();
  }
  hide() { if (!this.on) return; this.el.hidden = true; this.el.innerHTML = ''; for (const e of this.rest) e.inert = false; this.api.changed(); }

  /* ---------- sayfa ---------- */
  render() {
    const { store, item } = this.api, L = store.list(), last = L.find(p => p.id === store.last) || L[0], m = progress(), n = CHAPTERS.filter(c => m.done?.[c.c]).length, going = m.c !== undefined && (m.c || m.s || n), at = CHAPTERS[m.c] || CHAPTERS[0];
    const pic = p => (p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : icon('part')), q = (...t) => ` data-q="${esc(fold(t.join(' ')))}"`;
    const tile = (p, body) => `<div class="tile" data-id="${esc(p.id)}"${q(p.name, 'parcalarim')}><button type="button" class="tile" data-h="open">${p.thumb ? `<span class="fig"><img src="${esc(p.thumb)}" alt=""></span>` : `<span class="fig iz">${icon('part')}</span>`}<span><b>${esc(p.name)}</b>${/"kind":"asm"/.test(p.json) ? '<small>Montaj</small>' : ''}</span></button>${body || ''}</div>`;
    this.el.innerHTML = `
      <div class="find"><label>${icon('find')}<input type="search" placeholder="Ara: kesit, tolerans, Ra" aria-label="Ansiklopedide ara" autocomplete="off" enterkeyhint="search"></label></div>
      <div class="book">
        <div class="go">
          <button type="button" class="main" data-h="lesson">${icon('book')}<span><b>${going ? 'Derse devam et' : 'Teknik resim dersine başla'}</b><small>${going ? `${at.c + 1}. ${at.t}${n ? `, ${n} bölüm bitti` : ''}` : 'En baştan, şemalarla anlatır'}</small></span></button>
          ${last ? `<button type="button" class="jump" data-h="open" data-id="${esc(last.id)}">${pic(last)}<span><b>${esc(last.name)}</b><small>Son açtığın parça</small></span></button>` : ''}<button type="button" class="jump" data-h="new">${icon('plus')}<span><b>Yeni parça çiz</b></span></button>
        </div>
        <section data-sec><h2>Bir teknik resimde neler var?</h2><p>Numaraya dokun, ne olduğunu oku.</p><div class="plates"><div class="plate sema"><svg viewBox="0 0 400 300" role="group" aria-label="Numaralı örnek resim">${plate()}</svg></div><ol class="key">${PLATE.map(([id], i) => `<li><button type="button" data-e="${id}" data-n="${i}"><i>${i + 1}</i>${byId.get(id).t}</button></li>`).join('')}</ol></div></section>
        <section data-sec><h2>Ders konuları</h2><div class="grid">${CHAPTERS.map(c => `<button type="button" class="tile" data-h="chapter" data-c="${c.c}"${q(c.t, c.n, 'ders')}>${fig(c.svg)}${m.done?.[c.c] ? `<span class="ok" role="img" aria-label="Bitti">${icon('check')}</span>` : ''}<span><b><span class="no">${c.c + 1}</span>${c.t}</b><small>${c.n}</small></span></button>`).join('')}</div></section>
        <section data-sec><h2>İşaretler ve terimler</h2>${GROUPS.map(G => `<div class="group"><h3>${G}</h3><div class="signs">${ENTRIES.filter(e => e.grup === G).map(e => `<button type="button" class="tile" data-e="${e.id}"${q(e.t, e.ara, G)}>${fig(e.svg)}<span>${e.t}</span></button>`).join('')}</div></div>`).join('')}</section>
        <p class="none" hidden></p>
      </div>
      <div class="book desk">
        <section data-sec class="make"><h2>Kendin çiz</h2><div class="menu">${item('new', 'plus', 'Yeni parça', 'Boş sayfayla başla')}${item('newasm', 'asm', 'Yeni montaj', 'Parçaları birbirine tak')}${item('guide', 'steps', 'Adım adım ilk parçam', 'Delikli plaka çizerek öğren')}${item('file', 'file', 'Dosya aç', 'STEP ya da proje dosyası')}</div></section>
        ${L.length ? `<section data-sec><h2>Parçaların</h2><div class="grid">${L.slice(0, 6).map(p => tile(p)).join('')}</div>${L.length > 6 ? `<div class="acts">${act('parts', 'open', `Hepsini göster (${L.length})`)}</div>` : ''}</section>` : ''}
        <section data-sec><h2>Örnekler</h2><div class="grid">${ALL.map(s => `<div class="tile" data-s="${s.id}"${q(s.name, s.note, 'ornek parca', s.asm ? 'montaj' : '')}><button type="button" class="tile" data-h="sample"><span class="fig iz sema">${figure(s.id)}</span><span><b>${s.name}</b><small>${s.note}</small></span></button><div class="two"><button type="button" data-h="sample" aria-label="${s.name}: ${s.asm ? 'montajı' : 'parçayı'} aç">${s.asm ? 'Montaj' : 'Parça'}</button><button type="button" data-h="draw" aria-label="${s.name}: teknik resmini aç">Resmi</button></div></div>`).join('')}</div></section>
      </div>`;
    for (const [i, s] of this.el.querySelectorAll('.spot').entries()) { s.tabIndex = 0; s.dataset.n = i; s.setAttribute('role', 'button'); s.setAttribute('aria-label', `${i + 1}: ${byId.get(s.dataset.e).t}`); }
  }
  /** Yazdıkça uymayanları gizler */
  find(v) {
    const t = fold(v).trim().split(/\s+/).filter(Boolean), box = this.el; let n = 0;
    for (const e of box.querySelectorAll('[data-q]')) { const ok = t.every(w => e.dataset.q.includes(w)); e.hidden = !ok; if (ok) n++; }
    for (const g of box.querySelectorAll('.group')) g.hidden = !g.querySelector('[data-q]:not([hidden])');
    for (const s of box.querySelectorAll('[data-sec]')) s.hidden = !!t.length && !s.querySelector('[data-q]:not([hidden])'); box.querySelector('.go').hidden = !!t.length;
    const p = box.querySelector('.none'); p.hidden = !!n || !t.length; p.textContent = `“${v.trim()}” için bir şey bulunamadı. Daha kısa yazmayı dene, örneğin “kesit” ya da “çap”.`; box.scrollTop = 0;
  }

  /* ---------- madde ---------- */
  entry(id, n) {
    const e = byId.get(id), plateAt = n !== undefined, list = plateAt ? PLATE.map(p => p[0]) : ENTRIES.map(q => q.id), i = plateAt ? +n : list.indexOf(id), to = k => () => this.entry(list[k], plateAt ? k : undefined);
    for (const s of this.el.querySelectorAll('.spot')) s.classList.toggle('on', plateAt && +s.dataset.n === i);
    dialog(e.t, `<div class="entry"><div class="fig sema"><svg viewBox="0 0 96 72" aria-hidden="true">${e.svg}</svg></div><p>${e.d}</p><div class="acts"><button type="button" class="act" data-a="prev" aria-label="Önceki"${i ? '' : ' disabled'}>${icon('left')}</button>${e.c !== undefined ? act('show', 'book', 'Derste göster') : ''}<button type="button" class="act" data-a="next" aria-label="Sonraki"${i + 1 < list.length ? '' : ' disabled'}>${icon('right')}</button></div></div>`, {
      prev: to(i - 1), next: to(i + 1), show: () => { closeDialog(); this.api.lesson({ c: e.c, s: e.s }); } });
  }
  click(e) {
    const b = e.target.closest('[data-e],[data-h],[data-a]'); if (!b) return; const d = b.dataset, A = this.api;
    if (d.e) { this.entry(d.e, d.n); return; } const id = b.closest('[data-id]')?.dataset.id, s = ALL.find(q => q.id === b.closest('[data-s]')?.dataset.s);
    ({ lesson: () => A.lesson(), chapter: () => A.lesson({ c: +d.c, s: 0 }), open: () => A.open(id), new: () => A.fresh(), newasm: () => A.freshAsm(), guide: () => A.guide(), file: () => A.file(), parts: () => A.parts(), sample: () => A.sample(s), draw: () => A.sample(s, true) })[d.h || d.a]?.();
  }
}
