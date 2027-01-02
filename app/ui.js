// ui.js — Küçük arayüz yardımcıları: sayı okuma, form alanları, pencere, bildirim
import { icon } from './icons.js';
import { fmt } from './sketcher.js';

export const $ = id => document.getElementById(id);
export const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export { icon, fmt };
/** Telefona kurulan sürüm (phone.js) doldurur: dosya kaydetme yolu ve menüye eklenen satırlar */
export const ext = { save: null, menu: [] };

/** "12,5", "40/2", "3*(8+2)" gibi yazıları sayıya çevirir; anlaşılmazsa NaN */
export function parse(t) {
  const s = String(t).replace(/,/g, '.').replace(/[×x]/gi, '*').replace(/\s|mm|°/g, ''); let i = 0;
  const atom = () => { if (s[i] === '-') { i++; return -atom(); } if (s[i] === '+') { i++; return atom(); } if (s[i] === '(') { i++; const v = sum(); if (s[i++] !== ')') return NaN; return v; } const m = /^\d*\.?\d+|^\d+\.?/.exec(s.slice(i)); if (!m) return NaN; i += m[0].length; return parseFloat(m[0]); };
  const prod = () => { let v = atom(); while (s[i] === '*' || s[i] === '/') { const o = s[i++], w = atom(); v = o === '*' ? v * w : v / w; } return v; };
  const sum = () => { let v = prod(); while (s[i] === '+' || s[i] === '-') { const o = s[i++], w = prod(); v = o === '+' ? v + w : v - w; } return v; };
  if (!s) return NaN; const v = sum(); return i === s.length && Number.isFinite(v) ? Math.round(v * 1e6) / 1e6 : NaN;
}

const fid = k => 'f-' + k.replace(/\./g, '-');
export const num = (k, label, v, unit = 'mm', st = 1) => `<div class="num"><label for="${fid(k)}">${label}</label><div class="box"><button type="button" data-step="-${st}" data-for="${fid(k)}" aria-label="${label}: azalt">${icon('minus')}</button><input id="${fid(k)}" data-k="${k}" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${fmt(v)}"><span>${unit}</span><button type="button" data-step="${st}" data-for="${fid(k)}" aria-label="${label}: artır">${icon('plus')}</button></div></div>`;
export const seg = (k, label, v, opts) => `<div class="row${opts.length > 3 || opts.reduce((n, o) => n + o[1].length, 0) > 17 ? ' wide' : ''}"><span class="lab">${label}</span><div class="seg" role="group" aria-label="${label}">${opts.map(([val, t]) => `<button type="button" data-k="${k}" data-v="${val}" aria-pressed="${val === v}">${t}</button>`).join('')}</div></div>`;
export const pick = (k, label, v, opts) => `<div class="row"><label class="lab" for="${fid(k)}">${label}</label><select id="${fid(k)}" data-k="${k}">${opts.map(([val, t]) => `<option value="${esc(val)}"${val === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select></div>`;
export const chk = (k, label, v) => `<label class="chk"><input type="checkbox" id="${fid(k)}" data-k="${k}"${v ? ' checked' : ''}>${label}</label>`;
export const act = (a, ic, t, cls = '') => `<button type="button" class="act ${cls}" data-a="${a}">${ic ? icon(ic) : ''}${t}</button>`;
export const txt = (k, label, v, ph = '') => `<label class="fld" for="${fid(k)}">${label}<div class="in"><input class="t" id="${fid(k)}" data-t="${k}" type="text" autocomplete="off" maxlength="60" value="${esc(v)}" placeholder="${esc(ph)}"></div></label>`;

export function setPath(o, k, v) { const p = k.split('.'); let q = o; while (p.length > 1) q = q[p.shift()]; q[p[0]] = v; }

/* ---------- bildirim ---------- */
let tt;
export function toast(msg, label, fn) {
  const t = $('toast'); t.textContent = msg; if (label) { const b = document.createElement('button'); b.textContent = label; b.onclick = () => { t.hidden = true; fn(); }; t.append(b); }
  t.hidden = false; clearTimeout(tt); tt = setTimeout(() => { t.hidden = true; }, label ? 7000 : Math.max(2600, msg.length * 70));
}

/** “Geri al” yazan bildirim, başka bir iş yapılınca kalksın; yoksa yeni işi geri alır */
export const untoast = () => { const t = $('toast'); if (t.querySelector('button')) t.hidden = true; };

/* ---------- pencere ---------- */
export function dialog(title, html, on = {}) {
  const d = $('dlg'); d.dataset.v = ''; d.innerHTML = `<div><header><h2>${esc(title)}</h2><button type="button" data-a="_x" aria-label="Kapat">${icon('close')}</button></header>${html}</div>`;
  d.onclick = e => { if (e.target === d) { d.close(); return; } const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a; if (a === '_x') { d.close(); return; } on[a]?.(b, d); };
  d.oninput = e => on.input?.(e.target, d); d.onchange = e => on.change?.(e.target, d); d.onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.stopPropagation(); if (on.enter) on.enter(d); else e.target.blur(); } };
  if (!d.open) d.showModal(); return d;
}
export const closeDialog = () => { if ($('dlg').open) $('dlg').close(); };

/* ---------- dosya indirme ---------- */
let dl;
export async function saveFile(name, data) {
  const safe = name.replace(/[^\p{L}\p{N} ._-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (ext.save) return ext.save(safe, data);
  try { dl = dl === undefined && window.claude?.use ? await claude.use('downloads') : dl; } catch { dl = null; }
  if (!dl) { toast('Bu görünümde dosya indirilemiyor. Sayfayı Claude uygulamasında ya da claude.ai’de aç.'); return false; }
  try { await dl.save({ filename: safe, data }); toast(`${safe} kaydedildi.`); return true; }
  catch (e) {
    if (e?.code === 'declined') return false;
    toast({ host_unavailable: 'Bu telefonda indirme desteklenmiyor. Aynı sayfayı bilgisayardaki tarayıcıda açıp indir.', rate_limited: 'Bir indirme penceresi zaten açık. Biraz bekleyip tekrar dene.', too_large: 'Dosya çok büyük.', extension_not_enabled: 'Bu dosya türü burada indirilemiyor.' }[e?.code] || 'Dosya indirilemedi. Tekrar dene.'); return false;
  }
}
