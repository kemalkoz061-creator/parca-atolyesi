// main.js — Programın kendisi: parça, işlemler, paneller ve ekranlar arası geçiş
import { Viewer } from './viewer.js';
import { Sketcher } from './sketcher.js';
import { Engine } from './engine.js';
import { Store } from './store.js';
import { Paper } from './paper.js';
import * as SK from './sketchmodel.js';
import * as D from './drawing.js';
import { limits, general, tidyTol, meaning } from './fits.js';
import { solve } from './solver.js';
import { findRegions, toPolygon, inside, curvesOf } from './profile.js';
import { PLANES, frameOn, shifted, to2, to3, sub, dot, cross, len, mul, unit } from './geom.js';
import { SAMPLES, ASMS, fresh, load } from './samples.js';
import { Guide } from './guide.js';
import { Home } from './home.js';
import { Assembly } from './asm.js';
import { asmDefaults, asmWanted, composeAsm } from './asmpaper.js';
import { figure } from './ornek.js';
import { $, esc, icon, fmt, parse, num, seg, pick, chk, act, txt, setPath, toast, untoast, dialog, closeDialog, saveFile, ext } from './ui.js';

/* ================= sabitler ================= */
export const MATS = {
  steel: { name: 'Çelik (C45)', rho: 7.85, col: '#cdd3d9' }, stainless: { name: 'Paslanmaz çelik (304)', rho: 7.93, col: '#d3d7da' }, alu: { name: 'Alüminyum (6061)', rho: 2.7, col: '#e2e5e7' }, cast: { name: 'Dökme demir (GG25)', rho: 7.2, col: '#8d939a' },
  brass: { name: 'Pirinç', rho: 8.5, col: '#e3bf62' }, bronze: { name: 'Bronz', rho: 8.8, col: '#cb9a5b' }, copper: { name: 'Bakır', rho: 8.96, col: '#df9068' }, ti: { name: 'Titanyum (Ti-6Al-4V)', rho: 4.43, col: '#b9b4ac' }, carbide: { name: 'Sert metal (karbür)', rho: 14.9, col: '#878b92' },
  pom: { name: 'POM (delrin)', rho: 1.41, col: '#f3f2ec' }, abs: { name: 'ABS plastik', rho: 1.04, col: '#e8dcbc' }, pla: { name: 'PLA (3B yazıcı)', rho: 1.24, col: '#86acdc' },
};
/* anma: [kılavuz matkabı, boşluk deliği, imbus baş çapı, imbus baş derinliği, havşa başı] */
const M = { M3: [2.5, 3.4, 6.5, 3.4, 6.72], M4: [3.3, 4.5, 8, 4.4, 8.96], M5: [4.2, 5.5, 10, 5.4, 11.2], M6: [5, 6.6, 11, 6.4, 13.44], M8: [6.8, 9, 15, 8.6, 17.92], M10: [8.5, 11, 18, 10.6, 22.4], M12: [10.2, 13.5, 20, 12.6, 26.88], M16: [14, 17.5, 26, 16.6, 33.6], M20: [17.5, 22, 33, 20.6, 40.32] };
const TYPES = {
  sketch: ['Çizim', 'Sketch', 'sketch'], extrude: ['Uzat', 'Extrude', 'extrude'], revolve: ['Döndür', 'Revolve', 'revolve'], hole: ['Delik', 'Hole', 'hole'], fillet: ['Radyüs', 'Fillet', 'fillet'], chamfer: ['Pah', 'Chamfer', 'chamfer'],
  shell: ['Kabuk', 'Shell', 'shell'], linear: ['Çoğalt', 'Pattern', 'pattern'], circular: ['Çoğalt', 'Pattern', 'pattern'], mirror: ['Aynala', 'Mirror', 'mirror'], import: ['STEP dosyası', 'Import', 'file'],
};
const kindOf = f => (f.type === 'extrude' && f.op === 'cut' ? ['Kes', 'Cut', 'cut'] : TYPES[f.type]);
const PART_TOOLS = [['sketch', 'Çizim', 'sketch'], ['extrude', 'Uzat', 'extrude'], ['cut', 'Kes', 'cut'], ['revolve', 'Döndür', 'revolve'], ['hole', 'Delik', 'hole'], 0, ['fillet', 'Radyüs', 'fillet'], ['chamfer', 'Pah', 'chamfer'], ['shell', 'Kabuk', 'shell'], ['pattern', 'Çoğalt', 'pattern'], ['mirror', 'Aynala', 'mirror'], 0, ['measure', 'Ölç', 'measure'], ['section', 'Kesit', 'section'], ['info', 'Bilgi', 'info']];
const ASM_TOOLS = [['add', 'Parça ekle', 'part'], ['std', 'Hazır parça', 'bolt'], ['mate', 'Birleştir', 'mate'], 0, ['explode', 'Patlat', 'explode'], ['clash', 'Girişim', 'clash'], ['bom', 'Parça listesi', 'bom'], 0, ['measure', 'Ölç', 'measure'], ['section', 'Kesit', 'section'], ['info', 'Bilgi', 'info']];
const SKETCH_TOOLS = [['select', 'Seç', 'select'], 0, ['rect', 'Dikdörtgen', 'rect'], ['circle', 'Daire', 'circle'], ['line', 'Çizgi', 'line'], ['arc', 'Yay', 'arc'], ['slot', 'Kanal', 'slot'], ['poly', 'Çokgen', 'poly'], 0, ['dim', 'Ölçü', 'dim'], ['rel', 'İlişki', 'rel'], ['aux', 'Yardımcı', 'aux'], ['del', 'Sil', 'trash']];
const PAPER_TOOLS = [['pdf', 'PDF indir', 'down'], ['png', 'Resim indir', 'image'], 0, ['cut', 'Kesit', 'section'], ['dimadd', 'Ölçü ekle', 'dim'], ['surf', 'Yüzey işareti', 'rough'], ['dimreset', 'Ölçüleri sıfırla', 'reset'], ['hidden', 'Gizli çizgi', 'hidden'], 0, ['sheet', 'Kağıt, ölçek', 'scale'], ['title', 'Antet', 'title'], ['pfit', 'Sığdır', 'fit'], 0, ['learn', 'Nasıl okunur?', 'book']];
const ASM_PAPER_TOOLS = [['pdf', 'PDF indir', 'down'], ['png', 'Resim indir', 'image'], 0, ['cut', 'Kesit', 'section'], ['ex', 'Patlatılmış', 'explode'], ['bal', 'Numaralar', 'balloon'], ['dimadd', 'Ölçü ekle', 'dim'], ['dimreset', 'Yerleşimi sıfırla', 'reset'], ['hidden', 'Gizli çizgi', 'hidden'], 0, ['sheet', 'Kağıt, ölçek', 'scale'], ['title', 'Antet', 'title'], ['pfit', 'Sığdır', 'fit'], 0, ['learn', 'Nasıl okunur?', 'book']];
const PLANE_TR = { front: 'Ön düzlem', top: 'Üst düzlem', right: 'Sağ düzlem' };

/* ================= durum ================= */
const S = { part: null, model: null, frames: {}, status: new Map(), mode: 'part', cmd: null, sk: null, sel: [], tree: null, hist: [], hi: -1, sec: null, measure: null, after: null, plane: false };
const clone = o => JSON.parse(JSON.stringify(o)), feats = () => S.part.features, byId = id => feats().find(f => f.id === id);
let guide, home, asm; const isAsm = () => S.part?.kind === 'asm';

const store = new Store({ change: () => { if ($('dlg').open && $('dlg').dataset.v === 'parts') partsDialog(); if (home?.on && !home.el.querySelector('input')?.value) { const y = home.el.scrollTop; home.render(); home.el.scrollTop = y; } }, notice: m => toast(m) });
const engine = new Engine({
  progress: p => { $('load').style.setProperty('--p', p); }, ready: () => { if (!viewer) return; $('load').hidden = true; S.ready = true; },
  failed: m => { console.error(m); if (!S.ready) { $('load').hidden = false; $('loadTxt').textContent = 'Modelleme motoru yüklenemedi. İnternet bağlantını kontrol edip sayfayı yenile.'; } else toast('Hesaplama yarıda kaldı. Son işlemi geri almayı dene.'); },
});
let viewer; try { viewer = new Viewer($('gl'), $('cube'), { onTap: tap, onHover: hover, onGrab: (x, y, t) => S.mode === 'part' && isAsm() && !S.loading && asm.onGrab(x, y, t), onDrag: (x, y) => asm.onDrag(x, y), onDrop: () => asm.onDrop(), onView: () => { if (S.mode === 'sketch') sketcher.draw(); }, onResize: (w, h, d) => { const c = $('sk'); c.width = w * d; c.height = h * d; if (S.mode === 'sketch') sketcher.draw(); } }); } catch (e) { $('loadTxt').textContent = 'Bu tarayıcıda 3B görüntü (WebGL) açılamıyor. Sayfayı güncel bir Chrome, Edge ya da Safari ile aç.'; $('load').lastElementChild.hidden = true; $('load').hidden = false; throw e; }
const sketcher = new Sketcher($('sk'), {
  view: () => viewer.flat(), pan: (x, y) => viewer.pan(x, y), zoom: (f, x, y) => viewer.zoom(f, x, y),
  onTool: () => tools(), onChange: () => { sketchPanel(); bar(); guide?.check(); }, onDrag: () => sketchValues(), onPick: focus => { if (focus && matchMedia('(pointer:fine)').matches) focusFirst(); }, onDrawn: () => guide?.check(), topInset: () => ($('coach').hidden && $('hint').hidden ? 0 : $('top').offsetHeight + 4),
});
const paper = new Paper($('paper'), { adding: () => !!S.adding || !!S.surf, onSel: id => { S.psel = id; drawPaper(); paperPanel(); if (id) paper.reveal(id); else paper.rest(); }, onMove: movePaper, onMoved: () => { mine(); commit(); }, onCurve: (hit, at) => (S.surf ? addSurf(hit, at) : addDim(hit, at)) });

/* ================= parça ve geçmiş ================= */
const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const snap = () => { const { id, own, ...d } = S.part; return JSON.stringify(d); };
function commit() { const j = snap(); if (S.hist[S.hi] !== j) { untoast(); S.hist = [...S.hist.slice(0, S.hi + 1), j].slice(-80); S.hi = S.hist.length - 1; saveSoon(); } bar(); guide?.check(); }
function travel(d) {
  if (S.mode === 'sketch') { sketcher.step(d); return; } if (S.cmd || !S.hist[S.hi + d]) return; untoast(); S.hi += d; const { id, own } = S.part; if (isAsm()) { asm.md = null; asm.mode = null; asm.ex = 0; } S.part = { id, own, ...JSON.parse(S.hist[S.hi]) };
  select([]); S.tree = null; saveSoon(); bar(); refresh().then(() => { if (S.mode === 'paper') showPaper(); });
}
let saveT; function saveSoon() { clearTimeout(saveT); saveT = setTimeout(saveNow, 900); }
function saveNow() { clearTimeout(saveT); if (!S.part?.own) return; let t = ''; try { if (S.model && S.mode === 'part' && !S.cmd) t = viewer.snapshot(240, 180, '#e9e9e5'); } catch { /* küçük resimsiz kaydet */ } const { own, ...p } = S.part; store.save(p, t); }
addEventListener('pagehide', saveNow); addEventListener('visibilitychange', () => { if (document.hidden) saveNow(); });

/** STEP'ten gelen parçaların dosyalarını çekirdeğe ver */
async function blobs(list) { for (const f of list) if (f.type === 'import') { const t = await store.getBlob(f.blob); if (t) await engine.call('blob', { id: f.blob, data: new TextEncoder().encode(t) }); } }
/** Parça açılırken S.loading dolu durur; o arada istenen iş, parça hazır olunca yapılır */
function open(part, o) { const me = S.loading = openNow(part, o).finally(() => { if (S.loading === me) S.loading = null; }); return me; }
const later = fn => { if (!S.loading) return false; $('busy').hidden = false; S.loading.then(() => { if (!S.loading) fn(); }); return true; };
async function openNow(part, { own = true, fit = true, back = null } = {}) {
  if (S.part) saveNow(); home?.hide(); leavePaper(); if (S.sk) endSketch(false); S.cmd = null; viewer.setBase(null); S.sec = null; viewer.cut(null); S.measure = null; S.plane = false; viewer.showPlanes(false);
  S.part = { id: part.id || uid(), name: part.name || 'Yeni parça', mat: MATS[part.mat] ? part.mat : 'steel', n: part.n || 1, features: part.features || [], own }; if (part.paper) S.part.paper = part.paper; if (part.comps) { Object.assign(S.part, { kind: 'asm', comps: part.comps, mates: part.mates || [], lib: part.lib || {} }); asm.reset(); } S.back = back; viewer.setExtra([]);
  const news = isAsm() && own ? asm.pull() : 0; S.hist = [snap()]; S.hi = 0; S.sel = []; S.tree = null; if (own) store.last = S.part.id; viewer.fitted = false;
  const old = S.model, wipe = old && setTimeout(() => { if (S.model === old) viewer.setModel(null); }, 200); // uzun sürerse ekranda önceki parça kalmasın
  await blobs(feats());
  viewer.setColor(MATS[S.part.mat].col); layout(); await refresh(); clearTimeout(wipe); if (fit) viewer.fit(false, [40, 28]); if (news) { saveNow(); toast(news > 1 ? `${news} parça yenilendi.` : 'Değişen parça montajda yenilendi.'); }
}
const newPart = () => { closeDialog(); open({ name: nextName('Yeni parça') }).then(() => startPlane()); };
const newAsm = () => { closeDialog(); open({ name: nextName('Yeni montaj'), comps: [], mates: [], lib: {} }); };
const nextName = b => { const have = new Set(store.list().map(p => p.name)); if (!have.has(b)) return b; for (let i = 2; ; i++) if (!have.has(`${b} ${i}`)) return `${b} ${i}`; };
/** Örnek parça değiştirilmeye başlanınca kullanıcının kendi parçası olur */
function mine() { if (!S.part.own) { S.part.own = true; S.part.id = uid(); S.part.name = nextName(S.part.name); store.last = S.part.id; if (isAsm()) asm.adopt(); } }
const nid = () => 'f' + S.part.n++, autoName = (t, f) => { const b = f ? kindOf(f)[0] : TYPES[t][0], k = feats().filter(x => x.name.replace(/ \d+$/, '') === b).length + 1; return `${b} ${k}`; };

/* ================= hesaplatma ================= */
let turn = 0, busyT;
const active = () => (S.cmd ? [...feats().slice(0, S.cmd.i), S.cmd.f] : S.sk && !S.sk.isNew ? feats().slice(0, S.sk.i) : feats());
async function refresh(list = active()) {
  if (isAsm()) { const n = ++turn; clearTimeout(busyT); busyT = setTimeout(() => { $('busy').hidden = !S.ready; }, 260); const ok = await asm.refresh(); if (n === turn) { clearTimeout(busyT); $('busy').hidden = true; } return ok; }
  const n = ++turn; clearTimeout(busyT); busyT = setTimeout(() => { $('busy').hidden = !S.ready; }, 260);
  const r = await engine.rebuild(list); if (!r || n !== turn) return false; clearTimeout(busyT); $('busy').hidden = true;
  S.status = new Map(r.status.map(s => [s.id, s])); S.frames = r.frames; S.model = r.model; viewer.setModel(r.model); if (S.sec) setSection();
  if (S.cmd) { cmdMarks(); cmdStatus(); } else { S.sel = []; if (S.mode === 'part') { overlay(); selPanel(); } } tree(); tools(); guide?.check(); return true;
}

/* ================= genel görünüm ================= */
function layout() { $('app').dataset.mode = S.mode; const k = S.mode === 'sketch'; $('sk').hidden = !k; $('skOk').hidden = $('skNo').hidden = !k; $('menuBtn').hidden = k; $('tabs').hidden = k || !!S.cmd || S.plane; $('back').hidden = !S.back || k || !!S.cmd || S.plane; if (S.back) $('back').lastElementChild.textContent = store.get(S.back)?.name || 'Montaja dön'; $('tabPart').lastChild.textContent = isAsm() ? 'Montaj' : 'Parça'; $('paper').hidden = S.mode !== 'paper'; $('left').classList.toggle('cmd', !!S.cmd || k); bar(); tools(); side(); hint(); tree(); }
function bar() {
  const k = S.mode === 'sketch', H = !!home?.on; $('name').firstElementChild.textContent = H ? 'Parça atölyesi' : k ? S.sk.f.name : S.part?.name || ''; $('homeBtn').hidden = H || k; $('undo').hidden = $('redo').hidden = H;
  $('undo').disabled = k ? !sketcher.canUndo() : !!S.cmd || S.hi <= 0; $('redo').disabled = k ? !sketcher.canRedo() : !!S.cmd || S.hi >= S.hist.length - 1;
}
function tools() {
  const T = S.mode === 'sketch' ? SKETCH_TOOLS : S.mode === 'paper' ? (isAsm() ? ASM_PAPER_TOOLS : PAPER_TOOLS) : isAsm() ? ASM_TOOLS : PART_TOOLS, key = S.mode + (isAsm() ? '-asm' : ''), el = $('tools'), cfg = S.part?.paper;
  const on = id => (S.mode === 'sketch' ? sketcher.tool === id : S.mode === 'paper' ? (id === 'cut' && (cfg?.cut || (isAsm() ? 'front' : 'none')) !== 'none') || (id === 'dimadd' && S.adding) || (id === 'surf' && S.surf) || (id === 'hidden' && (cfg?.hidden ?? !isAsm())) || (['ex', 'bal'].includes(id) && (cfg?.[id] ?? true)) || S.pmode === id : (id === 'section' && S.sec) || (id === 'measure' && S.measure) || (id === 'info' && S.info) || (isAsm() && asm.on(id)));
  const off = id => (S.mode === 'part' ? !S.model && ['hole', 'fillet', 'chamfer', 'shell', 'pattern', 'mirror', 'measure', 'section', 'info', 'explode', 'clash', 'bom'].includes(id) : S.mode === 'sketch' && ['aux', 'del'].includes(id) && !sketcher.sel?.length);
  if (el.dataset.m !== key) { el.dataset.m = key; el.innerHTML = T.map(t => (t ? `<button type="button" data-t="${t[0]}">${icon(t[2])}${t[1]}</button>` : '<hr>')).join(''); el.scrollLeft = 0; }
  for (const b of el.querySelectorAll('button')) { b.setAttribute('aria-pressed', !!on(b.dataset.t)); b.disabled = off(b.dataset.t); b.classList.toggle('next', guide?.target === b.dataset.t); }
}
function side() {
  $('side').innerHTML = `<button id="treeBtn" aria-label="İşlem listesi">${icon('list')}</button><button data-s="fit" aria-label="Ekrana sığdır">${icon('fit')}</button>${S.mode === 'part' ? `<button data-s="style" aria-label="Görünüm biçimi">${icon('shade')}</button>` : ''}`; if (S.mode === 'sketch') $('treeBtn').hidden = true;
}
const SKH = { select: 'Seçmek için dokun, taşımak için sürükle. Ölçü etiketine dokunup değerini değiştirebilirsin.', rect: () => (sketcher.opt.center ? 'Ortasından köşesine doğru sürükle.' : 'Bir köşeden karşı köşeye sürükle.'), circle: 'Merkezden dışarı doğru sürükle.', line: () => (sketcher.pts.length ? 'Sıradaki noktaya dokun. Başladığın noktaya dönünce şekil kapanır.' : 'Çizginin başlayacağı noktaya dokun.'), arc: () => ['Yayın başlangıcına dokun.', 'Bittiği yere dokun.', 'Yayın geçeceği noktaya dokun.'][sketcher.pts.length] || '', slot: 'Kanalın bir ucundan öbür ucuna sürükle.', poly: 'Merkezden dışarı doğru sürükle.', dim: 'Ölçülecek çizgiye dokun. İki şeyin arası için ikisine de dokun, sonra değeri yaz.', rel: 'Bir ya da daha çok çizgi seç, sonra ilişkiyi seç (yatay, dik, eşit, teğet…).' };
function hint(t) {
  if (t === undefined) { if (S.plane) t = S.model ? 'Nereye çizeceksin? Bir düzleme ya da parçanın düz bir yüzeyine dokun.' : 'Nereye çizeceksin? Renkli düzlemlerden birine dokun.'; else if (S.mode === 'sketch') { const h = SKH[sketcher.tool]; t = typeof h === 'function' ? h() : h; } else if (S.mode === 'paper' && S.surf) t = 'İşaretin konacağı kenara ya da daireye dokun.'; else if (S.mode === 'paper' && S.adding) t = S.adding.first ? 'Uzunluğu için ölçünün duracağı yere dokun. İki çizginin arası için ikinci çizgiye dokun.' : 'Ölçülecek çizgiye ya da daireye dokun.'; else t = S.hintText || ''; }
  $('hint').hidden = !t || (guide?.on && !!guide.text); $('hint').textContent = t;
}

/* ================= işlem listesi ================= */
function tree() {
  if (!S.part) return; if (isAsm()) { $('tree').innerHTML = asm.treeHTML(); return; } const used = new Map(); for (const f of feats()) if (f.sketch) used.set(f.sketch, f.id);
  const rows = []; for (const f of feats()) { if (used.has(f.id)) continue; rows.push([f, 0]); if (f.sketch) { const q = byId(f.sketch); if (q) rows.push([q, 1]); } }
  const row = ([f, sub]) => { const st = S.status.get(f.id), bad = st && !st.ok, open = S.tree === f.id; return `<li data-id="${f.id}" class="${sub ? 'sub' : ''}${f.off ? ' off' : ''}" aria-current="${open}"><button type="button" data-a="open" aria-expanded="${open}">${icon(kindOf(f)[2])}<span>${esc(f.name)}</span>${bad ? '<span class="bang" aria-label="sorun var">!</span>' : ''}</button>${bad ? `<p class="err">${esc(st.err)}</p>` : st?.note ? `<p class="note">${esc(st.note)}</p>` : ''}${open ? `<div class="acts">${f.type !== 'import' ? act('edit', 'sketch', 'Düzenle', 'main') : ''}${f.type !== 'sketch' ? act('off', f.off ? 'eye' : 'eyeoff', f.off ? 'Göster' : 'Gizle') : ''}${act('ren', '', 'Adını değiştir')}${act('del', 'trash', 'Sil', 'bad')}</div>` : ''}</li>`; };
  $('tree').innerHTML = `<h2>İşlemler</h2>${rows.length ? `<ol>${rows.map(row).join('')}</ol>` : '<p class="note" style="padding:0 14px">Henüz işlem yok. Çizim’e dokunup başla; yaptığın her adım burada sıralanır ve sonradan değiştirilebilir.</p>'}`;
}
$('tree').onclick = e => {
  const b = e.target.closest('[data-a]'), li = e.target.closest('li'); if (!b) return; const f = byId(li.dataset.id), a = b.dataset.a; if (isAsm()) { if (S.mode === 'part') { stopMeasure(); if (a === 'comp' || a === 'mate') closeTree(); asm.treeClick(a, li.dataset.id); tools(); } return; } if (!f || S.cmd) return;
  if (a === 'open') { S.tree = S.tree === f.id ? null : f.id; tree(); overlay(); }
  else if (a === 'edit') { closeTree(); f.type === 'sketch' ? enterSketch(f, false) : editCmd(f); }
  else if (a === 'off') { mine(); if (f.off) delete f.off; else f.off = true; commit(); refresh(); }
  else if (a === 'ren') rename(f.name, v => { f.name = v; mine(); commit(); tree(); });
  else if (a === 'del') removeFeature(f);
};
const closeTree = () => $('tree').classList.remove('open');
function removeFeature(f) {
  mine(); const gone = new Set([f.id]); if (f.sketch && !feats().some(x => x !== f && x.sketch === f.sketch)) gone.add(f.sketch); if (f.type === 'sketch') for (const x of feats()) if (x.sketch === f.id) gone.add(x.id);
  for (const x of feats()) if (x.src) x.src = x.src.filter(i => !gone.has(i)); S.part.features = feats().filter(x => !gone.has(x.id) && !(x.src && !x.src.length && x.type !== 'mirror')); S.tree = null; commit(); refresh(); toast(`${f.name} silindi.`, 'Geri al', () => travel(-1));
}
function rename(v, fn) { const d = dialog('Adını değiştir', `${txt('ad', 'Ad', v)}<div class="acts">${act('ok', 'check', 'Kaydet', 'main')}</div>`, { ok: go, enter: go }); d.querySelector('input').select(); function go() { const t = d.querySelector('input').value.trim(); if (t) fn(t); d.close(); } }

/* ================= seçim ================= */
const same = (a, b) => a.t === b.t && a.i === b.i;
function select(l) { if (isAsm()) { S.sel = []; asm.sel = []; asm.mark(); asm.panel(); return; } S.sel = l; viewer.setSel(l); selPanel(); }
function hover(x, y) { if (S.mode !== 'part' || (S.loading && isAsm())) return; if (isAsm()) { if (S.model) asm.hover(x, y); return; } if (S.plane) { const k = viewer.planeAt(x, y), h = S.model && viewer.pick(x, y, 'face'); const hot = h && S.model.faces[h.i].k === 'plane' ? null : k; if (hot !== viewer.planeHot) { viewer.planeHot = hot; viewer.showPlanes(true); } viewer.setHover(h && S.model.faces[h.i].k === 'plane' ? h : null); return; } viewer.setHover(viewer.pick(x, y, wants())); }
const wants = () => { const t = S.cmd?.f.type; return t === 'fillet' || t === 'chamfer' ? 'any' : t === 'hole' || t === 'shell' || t === 'circular' || t === 'mirror' ? 'face' : 'any'; };
const seek = (ref, m) => { if (!m) return -1; const L = ref.n !== undefined ? m.faces : m.edges, ok = ref.n !== undefined ? q => q.name === ref.n : q => q.a === ref.a && q.b === ref.b, at = ref.n !== undefined ? q => q.c : q => q.mid; let b = -1, d = Infinity; L.forEach((q, i) => { if (ok(q)) { const v = len(sub(at(q), ref.p)); if (v < d) { d = v; b = i; } } }); return b; };
const refOf = (q, m) => { if (q.t === 'f') { const f = m.faces[q.i]; return { n: f.name, k: f.k, p: f.c, ...(f.k === 'plane' ? { y: 1 } : {}) }; } const e = m.edges[q.i]; return { a: e.a, b: e.b, p: e.mid, k: e.k }; };

function tap(x, y, touch, add) {
  if (S.mode !== 'part' || (S.loading && isAsm())) return; if (isAsm()) { if (S.model) asm.tap(x, y, touch, add); return; } if (S.plane) { choosePlane(x, y); return; } if (S.cmd) { cmdTap(x, y, touch); return; }
  const h = viewer.pick(x, y, 'any', touch); if (S.measure) { if (h) { S.measure = [...S.measure.filter(q => !same(q, h)), h].slice(-2); viewer.setSel(S.measure); measurePanel(); } return; }
  if (!h) { select([]); return; } const has = S.sel.some(q => same(q, h)); select(add || (touch && S.sel.length && S.sel[0].t === h.t) ? (has ? S.sel.filter(q => !same(q, h)) : [...S.sel, h]) : has ? [] : [h]);
}
const FACE = { plane: 'Düz yüzey', cyl: 'Silindir yüzey', cone: 'Konik yüzey', sph: 'Küresel yüzey', tor: 'Yuvarlatma yüzeyi', free: 'Serbest yüzey' };
const area = v => `${fmt(v, v < 100 ? 2 : 0)} mm²`;
function describe(q, m = S.model) { if (q.t === 'f') { const f = m.faces[q.i]; return [f.k === 'cyl' && f.hole ? 'Delik yüzeyi' : FACE[f.k], f.k === 'cyl' ? `Ø${fmt(2 * f.r)}` : f.k === 'cone' ? `${fmt(2 * f.ang, 1)}° koni` : area(f.area)]; } const e = m.edges[q.i]; return e.k === 'circle' ? [e.full ? 'Daire kenar' : 'Yay kenar', `Ø${fmt(2 * e.r)}`] : [e.k === 'line' ? 'Düz kenar' : 'Eğri kenar', `${fmt(e.len, 2)} mm`]; }
function selPanel() {
  if (isAsm()) { asm.panel(); return; } if (S.cmd || S.mode !== 'part' || S.measure || S.sec?.panel || S.info) return; const s = S.sel; if (!s.length) { if (!S.choose) panel(null); return; } S.choose = null;
  const e = s.every(q => q.t === 'e'), one = s.length === 1, [t, v] = describe(s[0]), flat = one && s[0].t === 'f' && S.model.faces[s[0].i].k === 'plane';
  panel({ mini: 1, title: one ? `${t} <small>${v}</small>` : `${s.length} ${e ? 'kenar' : 'yüzey'} seçili`, x: () => select([]), html: `<div class="acts">${e ? act('fillet', 'fillet', 'Radyüs', 'main') + act('chamfer', 'chamfer', 'Pah') : ''}${flat ? act('sketch', 'sketch', 'Buraya çiz', 'main') + act('hole', 'hole', 'Delik') : ''}${!e ? act('shell', 'shell', 'Kabuk') : ''}</div>`, on: a => runTool(a) });
}

/* ================= panel ================= */
const PAPER_HELP = { mini: 1, title: 'Teknik resim', html: '<p class="note">Görünüşler ve ölçüler parçadan kendiliğinden çıkar; parça değişince resim de değişir.</p><p class="note">Bir ölçüyü taşımak için önce ona dokun, sonra sürükle. Eksik ölçüyü “Ölçü ekle” ile koy.</p><p class="note">Seçtiğin ölçüye tolerans yazabilirsin. “Yüzey işareti” ile de kenarlara Ra değeri konur.</p>' };
const ASM_HELP = { mini: 1, title: 'Montaj resmi', html: '<p class="note">Görünüşler, parça numaraları ve parça listesi montajdan kendiliğinden çıkar; montaj değişince resim de değişir.</p><p class="note">Kesitte mil, cıvata ve kama taranmaz, bütün çizilir. Teknik resmin kuralı böyledir.</p><p class="note">Bu resim parçaların nasıl takılacağını gösterir. Üretim ölçüleri her parçanın kendi resmindedir: Montaj sekmesinde parçaya dokun, “Parçayı düzenle” de, sonra Teknik resim’e geç.</p>' };
/** p: {title, html, ok, x, on, input, mini} ya da null */
function panel(p) {
  if (!p && S.mode === 'paper' && matchMedia('(min-width:860px)').matches) p = isAsm() ? ASM_HELP : PAPER_HELP; const el = $('panel'); el.hidden = !p; S.panel = p; if (!p) { el.innerHTML = ''; return; } el.className = p.mini ? 'mini' : ''; const top = el.scrollTop;
  el.innerHTML = `${p.title ? `<header>${p.x ? `<button type="button" data-a="_x" aria-label="${p.ok ? 'Vazgeç' : 'Kapat'}">${icon('close')}</button>` : ''}<h2>${p.title}</h2>${p.ok ? `<button type="button" class="ok" data-a="_ok">${icon('check')}Tamam</button>` : ''}</header>` : ''}<div class="body">${p.html}</div>`; el.scrollTop = top;
}
$('panel').onclick = e => {
  const p = S.panel; if (!p) return; const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.step) { const i = $(b.dataset.for), v = parse(i.value), st = +b.dataset.step, q = Number.isFinite(v) ? v : 0, n = Math.abs(st) === 1 && q > 0 && q <= 1 && st < 0 ? q / 2 : Math.round((q + st) * 1e4) / 1e4; i.value = fmt(n); i.dispatchEvent(new Event('change', { bubbles: true })); return; }
  if (b.dataset.a === '_x') p.x?.(); else if (b.dataset.a === '_ok') p.ok?.(); else if (b.dataset.v !== undefined) p.input?.(b.dataset.k, b.dataset.v, 1); else if (b.dataset.a) p.on?.(b.dataset.a, b);
};
let typeT;
const field = (i, live) => { const p = S.panel; if (!p?.input) return; if (i.type === 'checkbox') p.input(i.dataset.k, i.checked, 1); else if (i.tagName === 'SELECT') p.input(i.dataset.k, i.value, 1); else if (i.type === 'range') p.input(i.dataset.k, +i.value); else if (i.dataset.k) { const v = parse(i.value); i.setAttribute('aria-invalid', !Number.isFinite(v)); if (Number.isFinite(v)) p.input(i.dataset.k, v, 0, live); } };
$('panel').oninput = e => { const i = e.target; if (i.type === 'range') { field(i, true); return; } if (i.type !== 'text' || S.panel?.lazy) return; clearTimeout(typeT); typeT = setTimeout(() => field(i, true), 420); };
$('panel').onchange = e => { clearTimeout(typeT); if (e.target.type !== 'range') field(e.target); };
$('panel').onkeydown = e => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') { e.preventDefault(); e.stopPropagation(); clearTimeout(typeT); const all = [...$('panel').querySelectorAll('input[type=text]')], n = all[all.indexOf(e.target) + 1]; field(e.target); if (S.panel?.lazy) { e.target.blur(); if (n && matchMedia('(pointer:fine)').matches) setTimeout(() => $(n.id)?.select(), 30); } else e.target.blur(); } };
$('panel').addEventListener('focusin', e => { if (e.target.type === 'text') setTimeout(() => e.target.select(), 0); });
const focusFirst = () => { const i = $('panel').querySelector('input[type=text]'); if (i) { i.focus(); i.select(); } };

/* ================= çizim yeri seçme ================= */
function startPlane(after = null) {
  if (S.sel.length === 1 && S.sel[0].t === 'f' && S.model.faces[S.sel[0].i].k === 'plane') { S.after = after; const ref = refOf(S.sel[0], S.model); select([]); newSketch({ face: ref }); return; }
  S.after = after; select([]); S.choose = null; S.plane = true; viewer.showPlanes(true); if (!S.model) viewer.fit(true, [40, 28]);
  panel({ mini: 1, title: 'Çizim düzlemi', x: endPlane, html: `<div class="acts">${Object.entries(PLANE_TR).map(([k, t]) => act(k, '', t)).join('')}</div>`, on: k => { endPlane(); newSketch({ base: k }); } }); layout();
}
function endPlane() { S.plane = false; viewer.planeHot = null; viewer.showPlanes(false); panel(null); layout(); overlay(); }
function choosePlane(x, y) { const h = S.model && viewer.pick(x, y, 'face'), k = viewer.planeAt(x, y); if (h && S.model.faces[h.i].k === 'plane') { const r = refOf(h, S.model); endPlane(); newSketch({ face: r }); } else if (k && !h) { endPlane(); newSketch({ base: k }); } else if (h) toast('Bu yüzey düz değil. Düz bir yüzey seç.'); }

/* ================= çizim ekranı ================= */
function frameFor(plane) { if (plane.base) return shifted(PLANES[plane.base], plane.off || 0); const i = seek(plane.face, S.model), q = S.model?.faces[i]; return i < 0 ? S.frames[S.sk?.f.id] || null : shifted(frameOn(q.p, plane.face.y || !q.n0 ? q.n : q.n0), plane.off || 0); }
function newSketch(plane) { mine(); const f = { id: nid(), type: 'sketch', name: autoName('sketch'), plane, sk: SK.blank() }; enterSketch(f, true); }
async function enterSketch(f, isNew) {
  select([]); S.choose = null; S.info = false; closeTree(); S.sk = { f: clone(f), isNew, i: isNew ? feats().length : feats().indexOf(f) };
  if (!isNew && S.sk.i < feats().length) await refresh(feats().slice(0, S.sk.i));
  const F = frameFor(f.plane) || S.frames[f.id]; if (!F) { S.sk = null; toast('Bu çizimin durduğu yüzey artık yok.'); refresh(); return; }
  if (S.sec) { S.sec = null; viewer.cut(null); } S.mode = 'sketch'; S.F = F; viewer.setExtra([]); const box = sketchBox(F, f); viewer.frame = F; sketcher.open(S.sk.f.sk, sketchRefs(F)); layout(); viewer.face(F, box); hint(); sketchPanel(); guide?.check();
}
function sketchBox(F, f) {
  const pts = []; for (const c of curvesOf(f.sk, false)) for (const p of c.t === 'l' ? [c.a, c.b] : [[c.o[0] - c.r, c.o[1] - c.r], [c.o[0] + c.r, c.o[1] + c.r]]) pts.push(to3(F, p));
  if (f.plane.face && S.model) { const i = seek(f.plane.face, S.model); if (i >= 0) for (const e of S.model.edges) if (e.f.includes(i)) for (let k = e.start; k < e.start + e.count; k++) pts.push([0, 1, 2].map(q => S.model.line[3 * k + q])); } else if (S.model) pts.push(...S.model.box);
  if (!pts.length) return null; pts.push(F.o); return [0, 1].map(s => [0, 1, 2].map(i => Math[s ? 'max' : 'min'](...pts.map(p => p[i]))));
}
/** Parçanın bu düzlemde duran kenarları: çizerken görünür ve yakalanır */
function sketchRefs(F) {
  const lines = [], pts = []; if (S.model) for (const e of S.model.edges) { const l = []; for (let k = e.start; k < e.start + e.count; k++) l.push([0, 1, 2].map(q => S.model.line[3 * k + q])); if (!l.every(p => Math.abs(dot(sub(p, F.o), F.n)) < 2e-3)) continue; lines.push(l.map(p => to2(F, p))); if (e.k === 'circle') pts.push(to2(F, e.c)); if (!e.full) pts.push(to2(F, e.p0), to2(F, e.p1)); } return { lines, pts };
}
function endSketch(keep) {
  const { f, isNew, i } = S.sk, made = Object.values(f.sk.e).some(e => !e.ax); f.sk = sketcher.sk || f.sk; sketcher.close(); viewer.release(); S.sk = null; S.mode = 'part'; panel(null); layout(); viewer.fit(true, [40, 28]);
  if (!keep || (isNew && !made)) { S.after = null; if (keep) toast('Çizim boş olduğu için eklenmedi.'); refresh(); return; }
  if (isNew) feats().push(f); else feats()[i] = f; mine(); commit(); const after = S.after; S.after = null;
  refresh().then(() => { if (!isNew) return; const g = findRegions(f.sk); if (!g.regions.length && after !== 'revolve') { S.tree = f.id; tree(); next(f, 'Çizim kapalı değil. Uzatabilmek için çizgilerin uçlarını birleştirip kapalı bir şekil yap.'); } else if (after) newCmd(after); else next(f); });
}
/** Çizim bitince sıradaki adımı öner */
function next(f, warn) {
  S.choose = f.id; panel({ mini: 1, title: warn ? 'Çizim açık kaldı' : 'Çizim hazır. Şimdi ne yapalım?', x: () => { S.choose = null; panel(null); }, html: warn ? `<p class="note">${warn}</p><div class="acts">${act('edit', 'sketch', 'Çizime dön', 'main')}${act('revolve', 'revolve', 'Döndür')}</div>` : `<div class="acts">${act('extrude', 'extrude', 'Uzat', 'main' + (guide?.target === 'extrude' ? ' next' : ''))}${S.model ? act('cut', 'cut', 'Kes') : ''}${act('revolve', 'revolve', 'Döndür')}</div>`, on: a => { S.choose = null; a === 'edit' ? enterSketch(byId(f.id), false) : newCmd(a); } }); overlay();
}
$('skOk').onclick = () => { document.activeElement?.blur(); setTimeout(() => endSketch(true), 0); };
$('skNo').onclick = () => { const had = sketcher.hi > 0; endSketch(false); if (had) toast('Çizimdeki değişiklikler alınmadı.'); };

function sketchPanel() {
  if (S.mode !== 'sketch' || !sketcher.sk) return; hint(); tools(); const { sk, sel, tool, state, reg } = sketcher, F = SK.fieldsFor(sk, sel), rel = SK.relsFor(sk, sel), on = SK.relsOn(sk, sel), dimSel = sel.length === 1 && sk.k[sel[0]]; S.fields = F; let h = '';
  if (!sel.length || (['rect', 'poly', 'line', 'circle'].includes(tool) && !F.length)) {
    if (tool === 'rect') h += seg('center', 'Başlangıç', sketcher.opt.center, [[true, 'Ortadan'], [false, 'Köşeden']]); if (tool === 'poly') h += num('n', 'Kenar sayısı', sketcher.opt.n, '');
    const b = S.sk.f.plane; if (tool === 'select' && b.base) h += num('off', 'Düzlemi kaydır', b.off || 0);
  }
  if (F.length) h += `<div class="pair">${F.map((f, i) => `<label class="fld" for="f-q${i}">${f.label}<div class="in${f.k ? '' : ' free'}"><input id="f-q${i}" data-k="q${i}" type="text" inputmode="decimal" enterkeyhint="done" autocomplete="off" value="${fmt(f.v)}"><span>${f.unit}</span></div></label>`).join('')}</div>`;
  const R = (rel.length && (tool === 'rel' || sel.length > 1 || (tool === 'select' && !F.length)) ? rel.map(([t], i) => act('r' + i, '', t)).join('') : '') + (['select', 'rel'].includes(tool) ? on.map(([k, t]) => act('x' + k, 'close', t)).join('') : '') + (dimSel ? act('del', 'trash', 'Ölçüyü sil', 'bad') : ''); if (R) h += `<div class="acts">${R}</div>`;
  const made = Object.values(sk.e).some(e => !e.ax); if (made && !sel.length) h += `<p class="note">${reg.regions.length ? (state.dof ? `Şekil kapalı. ${state.dof} yönde hâlâ oynayabilir; ölçü verdikçe çizgiler beyazlaşıp sabitlenir.` : 'Şekil kapalı ve her ölçüsü belli.') : 'Şekil henüz kapalı değil. Uçları birleştir.'}</p>`;
  S.rels = rel; if (!h) { panel(null); return; }
  panel({ mini: 1, lazy: 1, html: h, on: sketchAct, input: (k, v) => {
    if (k === 'center') { sketcher.opt.center = v === 'true'; sketchPanel(); return; } if (k === 'n') { sketcher.opt.n = Math.max(3, Math.min(24, Math.round(v))); $('f-n').value = sketcher.opt.n; return; }
    if (k === 'off') { S.sk.f.plane.off = v; const F2 = shifted(PLANES[S.sk.f.plane.base], v); S.F = F2; viewer.frame = F2; sketcher.refs = sketchRefs(F2); viewer.invalidate(); return; }
    const f = S.fields[+k.slice(1)]; if (!f || Math.abs(f.v - v) < 1e-9 && f.k) return; const err = SK.setDim(sketcher.sk, f.spec, v); if (err) { toast(err); sketchPanel(); } else sketcher.changed();
  } });
}
function sketchValues() { if (!S.fields) return; const F = SK.fieldsFor(sketcher.sk, sketcher.sel); F.forEach((f, i) => { const e = $('f-q' + i); if (e && e !== document.activeElement) e.value = fmt(f.v, 2); }); }
function sketchAct(a) {
  if (a === 'del') { sketcher.removeSel(); return; } if (a[0] === 'x') { delete sketcher.sk.k[a.slice(1)]; sketcher.changed(); return; }
  if (a[0] === 'r') { const r = S.rels[+a.slice(1)][1]; if (r === 'merge') { sketcher.mergeSel(); return; } let err = null; for (const c of r) err = SK.addRel(sketcher.sk, c) || err; if (err) toast(err); sketcher.sel = []; sketcher.changed(); }
}

/* ================= işlem komutları ================= */
const lastSketch = () => { const used = new Set(feats().map(f => f.sketch)); return [...feats()].reverse().find(f => f.type === 'sketch' && !used.has(f.id)); };
const solidSrc = () => feats().filter(f => ['extrude', 'revolve', 'hole', 'linear', 'circular'].includes(f.type) && !f.off);
function newCmd(t) {
  const model = S.model, sel = S.sel, base = { extrude: { type: 'extrude', op: 'add', end: 'blind', depth: 10 }, cut: { type: 'extrude', op: 'cut', end: 'blind', depth: 5 }, revolve: { type: 'revolve', op: 'add', angle: 360 }, hole: { type: 'hole', kind: 'simple', dia: 8, through: true, depth: 15, pts: [] }, fillet: { type: 'fillet', r: 2, edges: [] }, chamfer: { type: 'chamfer', d: 1, ang: 45, edges: [] }, shell: { type: 'shell', t: 2, faces: [] }, pattern: { type: 'circular', axis: 'y', n: 6, angle: 360, dir: 'x', step: 20, src: [] }, mirror: { type: 'mirror', plane: { base: 'right' }, src: [] } }[t], f = clone(base);
  if (['extrude', 'cut', 'revolve'].includes(t)) {
    const s = (S.tree && byId(S.tree)?.type === 'sketch' && byId(S.tree)) || lastSketch(); if (!s) { toast('Önce bir şekil çizmen gerekiyor. Çizim yerini seç.'); startPlane(t); return; } f.sketch = s.id;
    const c = curvesOf(s.sk), R = c.map(q => (q.t === 'l' ? Math.hypot(q.a[0] - q.b[0], q.a[1] - q.b[1]) : 2 * q.r)), big = Math.max(...R, 8); if (t === 'extrude') f.depth = nice(big / 4); if (t === 'cut') { f.depth = nice(big / 6); if (s.plane.base) { f.end = 'through'; } }
    if (t === 'revolve') { f.axis = bestAxis(s.sk); if (model && s.plane.face) f.op = 'add'; }
  }
  if (t === 'fillet' || t === 'chamfer') f.edges = sel.filter(q => q.t === 'e').map(q => refOf(q, model)); if (t === 'shell') f.faces = sel.filter(q => q.t === 'f').map(q => refOf(q, model));
  if (t === 'hole' && sel[0]?.t === 'f' && model.faces[sel[0].i].k === 'plane') { f.face = refOf(sel[0], model); f.pts = [holeSpot(model.faces[sel[0].i], sel[0].p)]; }
  if (t === 'pattern') { const L = solidSrc(), pickd = L.find(q => q.id === S.tree) || L[L.length - 1]; if (!pickd) { toast('Çoğaltmak için önce bir Uzat, Kes ya da Delik işlemi yap.'); return; } f.src = [pickd.id]; f.axis = guessAxis(pickd); }
  mine(); f.id = 'f' + S.part.n; f.name = autoName(null, f); begin(f, true);
}
const nice = v => { const p = 10 ** Math.floor(Math.log10(v)), k = v / p; return (k < 1.5 ? 1 : k < 3.5 ? 2 : k < 7.5 ? 5 : 10) * p; };
function bestAxis(sk) { const aux = Object.keys(sk.e).find(i => sk.e[i].t === 'l' && sk.e[i].c && !sk.e[i].ax); if (aux) return aux; const P = Object.entries(sk.p).filter(([i]) => !['px', 'py'].includes(i)).map(p => p[1]), on = q => P.filter(p => Math.abs(p[q]) < 1e-6).length; return on('x') > on('y') ? 'ey' : 'ex'; }
/** Çoğaltma ekseni: deliğin yönüyle aynı */
function guessAxis(f) { const n = f.face ? (S.model.faces[seek(f.face, S.model)]?.n || [0, 1, 0]) : S.frames[f.sketch]?.n || [0, 1, 0], i = n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))); return 'xyz'[i]; }
/** Deliğin merkezini yakınındaki daire/yüz merkezine ya da 1 mm ızgaraya oturt */
function holeSpot(face, p) {
  const F = frameOn(face.p, face.n), q = to2(F, p), M0 = viewer.M, i = M0.faces.indexOf(face), tol = 14 / viewer.s, C = [[0, 0]]; for (const e of M0.edges) if (e.f.includes(i) && e.k === 'circle') C.push(to2(F, e.c)); const b = [1e9, 1e9, -1e9, -1e9]; for (const e of M0.edges) if (e.f.includes(i)) for (let k = e.start; k < e.start + e.count; k++) { const w = to2(F, [0, 1, 2].map(j => M0.line[3 * k + j])); b[0] = Math.min(b[0], w[0]); b[1] = Math.min(b[1], w[1]); b[2] = Math.max(b[2], w[0]); b[3] = Math.max(b[3], w[1]); }
  C.push([(b[0] + b[2]) / 2, (b[1] + b[3]) / 2]); const c = C.map(z => [Math.hypot(z[0] - q[0], z[1] - q[1]), z]).sort((x, y) => x[0] - y[0])[0]; const g = c[0] < tol ? c[1] : q.map(v => Math.round(v)); return g.map(v => Math.round(v * 1000) / 1000);
}
async function begin(f, isNew) { select([]); S.choose = null; S.tree = null; closeTree(); S.info = false; stopMeasure(); S.cmd = { f, isNew, i: isNew ? feats().length : feats().findIndex(x => x.id === f.id), base: S.model, frames: S.frames }; if (!isNew) { await refreshBase(); } viewer.setBase(S.cmd.base); layout(); cmdPanel(); if (S.model) roomFor(); refresh(); guide?.check(); }
async function refreshBase() { const r = await engine.rebuild(feats().slice(0, S.cmd.i)); if (r) { S.cmd.base = r.model; S.cmd.frames = r.frames; } }
const editCmd = f => begin(clone(f), false);
/** Panel açılınca parça ekrana sığmıyorsa sığdır */
function roomFor() { requestAnimationFrame(() => requestAnimationFrame(() => { const b = (viewer.M || S.model)?.box; if (!b) return; let out = false; for (let i = 0; i < 8; i++) { const p = viewer.screen([b[i & 1][0], b[(i >> 1) & 1][1], b[(i >> 2) & 1][2]]); if (p[0] < 0 || p[1] < 0 || p[0] > viewer.W || p[1] > viewer.H) out = true; } if (out) viewer.fit(true); })); }
function endCmd(ok) {
  const { f, isNew, i } = S.cmd, st = S.status.get(f.id);
  if (ok) { if (!st?.ok) { toast(st?.err || 'Hesaplama bitince tekrar dene.'); return; } if (isNew) { S.part.n++; feats().push(f); } else feats()[i] = f; mine(); }
  S.cmd = null; viewer.setBase(null); S.hintText = ''; panel(null); layout(); if (ok) commit(); refresh().then(() => { if (ok && isNew) setTimeout(saveSoon, 0); });
}

const REV = f => { const sk = byId(f.sketch)?.sk; if (!sk) return []; let a = 0, l = 0; return [['ex', 'Yatay eksen (X)'], ['ey', 'Dikey eksen (Y)'], ...Object.keys(sk.e).filter(i => sk.e[i].t === 'l' && !sk.e[i].ax).sort((p, q) => (sk.e[q].c || 0) - (sk.e[p].c || 0)).map(i => { const q = sk.e[i], n = Math.hypot(sk.p[q.a].x - sk.p[q.b].x, sk.p[q.a].y - sk.p[q.b].y); return [i, q.c ? `Yardımcı çizgi ${++a}` : `Çizgi ${++l} (${fmt(n, 1)} mm)`]; })]; };
const sketchOpts = f => feats().filter((x, j) => x.type === 'sketch' && j < S.cmd.i).map(x => [x.id, x.name]);
const FORM = {
  extrude(f) {
    const cut = f.op === 'cut', q = sketchOpts(f), g = findRegions(byId(f.sketch)?.sk || SK.blank());
    return (q.length > 1 ? pick('sketch', 'Çizim', f.sketch, q) : '') + seg('op', 'İşlem', f.op, [['add', 'Ekle'], ['cut', 'Kes']]) + (cut ? seg('end', 'Derinlik', f.end, [['blind', 'Ölçüyle'], ['through', 'Boydan boya']]) : '') + (f.end === 'through' && cut ? '' : num('depth', cut ? 'Kesme derinliği' : 'Kalınlık', f.depth)) +
      `<div class="acts">${act('flip', 'flip', 'Yönü çevir')}${act('sym', '', 'İki yana eşit', f.sym ? 'on' : '')}</div>` + (g.cells.length > 1 ? `<p class="note">${f.pick?.length ? 'Seçtiğin alanlar kullanılıyor.' : 'Çizimde birden çok kapalı alan var. İstediğin alanlara dokunup seçebilirsin.'}</p>${f.pick?.length ? `<div class="acts">${act('unpick', 'reset', 'Alan seçimini temizle')}</div>` : ''}` : '');
  },
  revolve: f => (sketchOpts(f).length > 1 ? pick('sketch', 'Çizim', f.sketch, sketchOpts(f)) : '') + seg('op', 'İşlem', f.op, [['add', 'Ekle'], ['cut', 'Kes']]) + pick('axis', 'Dönme ekseni', f.axis, REV(f)) + num('angle', 'Açı', f.angle, '°', 15) + (f.angle < 360 ? `<div class="acts">${act('flip', 'flip', 'Yönü çevir')}${act('sym', '', 'İki yana eşit', f.sym ? 'on' : '')}</div>` : ''),
  hole(f) {
    const m = f.th || Object.keys(M).find(k => M[k][f.kind === 'tap' ? 0 : 1] === f.dia) || ''; let h = seg('kind', 'Tür', f.kind, [['simple', 'Düz'], ['tap', 'Diş'], ['cbore', 'İmbus'], ['csink', 'Havşa']]);
    h += pick('size', f.kind === 'tap' ? 'Diş ölçüsü' : 'Cıvataya göre', m, [...(f.kind === 'tap' ? [] : [['', 'Kendi ölçüm']]), ...Object.keys(M).map(k => [k, f.kind === 'tap' ? `${k} (matkap ${fmt(M[k][0])})` : `${k} (delik ${fmt(M[k][1])})`])]);
    if (f.kind !== 'tap') h += num('dia', 'Delik çapı', f.dia, 'mm', 1); if (f.kind === 'cbore') h += num('cd', 'Baş çapı', f.cd) + num('ch', 'Baş derinliği', f.ch); if (f.kind === 'csink') h += num('cd', 'Havşa çapı', f.cd) + num('ca', 'Havşa açısı', f.ca || 90, '°', 5);
    h += seg('through', 'Derinlik', f.through, [[true, 'Boydan boya'], [false, 'Ölçüyle']]) + (f.through ? '' : num('depth', 'Delik derinliği', f.depth));
    h += `<p class="note">${f.pts.length ? 'Yeni delik eklemek için aynı yüzeye tekrar dokun. Konumlar yüzeydeki başlangıç noktasına göredir.' : 'Deliğin yeri için düz bir yüzeye dokun.'}</p>`; if (f.pts.length) h += `<div class="pts">${f.pts.map((p, i) => `<div><b>${i + 1}</b><label class="in">X<input id="f-pts-${i}-0" data-k="pts.${i}.0" type="text" inputmode="decimal" autocomplete="off" value="${fmt(p[0])}"></label><label class="in">Y<input id="f-pts-${i}-1" data-k="pts.${i}.1" type="text" inputmode="decimal" autocomplete="off" value="${fmt(p[1])}"></label><button type="button" data-a="pt${i}" aria-label="${i + 1}. deliği sil">${icon('trash')}</button></div>`).join('')}</div>`; return h;
  },
  fillet: f => num('r', 'Yarıçap', f.r, 'mm', 1) + picked(f.edges, 'kenar', 'Yuvarlatılacak kenarlara dokun. Bir yüzeye dokunursan bütün kenarları seçilir.'),
  chamfer: f => num('d', 'Pah ölçüsü', f.d, 'mm', 1) + num('ang', 'Açı', f.ang || 45, '°', 5) + picked(f.edges, 'kenar', 'Pah kırılacak kenarlara dokun. Bir yüzeye dokunursan bütün kenarları seçilir.'),
  shell: f => num('t', 'Et kalınlığı', f.t, 'mm', 1) + picked(f.faces, 'açık yüzey', 'Açık kalacak yüzeye dokun (örneğin kutunun üstü).') + `<div class="acts">${act('out', '', 'Kalınlığı dışa ver', f.out ? 'on' : '')}</div>`,
  circular: f => patHead(f) + pick('axis', 'Eksen', f.axis?.n ? 'pick' : f.axis, [['y', 'Y ekseni (yukarı)'], ['x', 'X ekseni (sağa)'], ['z', 'Z ekseni (öne)'], ...(f.axis?.n ? [['pick', 'Seçtiğin silindir']] : [])]) + num('n', 'Toplam adet', f.n, '') + num('angle', 'Açı', f.angle, '°', 15) + '<p class="note">Başka bir eksen için silindirik bir yüzeye dokun.</p>',
  linear: f => patHead(f) + seg('dir', 'Yön', f.dir, [['x', 'X'], ['y', 'Y'], ['z', 'Z']]) + num('n', 'Toplam adet', f.n, '') + num('step', 'Aralık', f.step) + `<div class="acts">${act('flip', 'flip', 'Yönü çevir')}${act('two', '', 'İkinci yön', f.n2 > 1 ? 'on' : '')}</div>` + (f.n2 > 1 ? seg('dir2', '2. yön', f.dir2 || 'z', [['x', 'X'], ['y', 'Y'], ['z', 'Z']]) + num('n2', '2. adet', f.n2, '') + num('step2', '2. aralık', f.step2) : ''),
  mirror: f => seg('plane', 'Ayna düzlemi', f.plane.base || 'face', [['right', 'Sağ'], ['top', 'Üst'], ['front', 'Ön'], ...(f.plane.face ? [['face', 'Seçilen']] : [])]) + pick('what', 'Aynalanacak', f.src[0] || '', [['', 'Tüm parça'], ...solidSrc().map(q => [q.id, q.name])]) + '<p class="note">Başka bir düzlem için parçanın düz bir yüzeyine dokun.</p>',
};
const picked = (l, w, t) => (l.length ? `<div class="acts"><p class="note" style="align-self:center;flex:1">${l.length} ${w} seçili</p>${act('clear', 'reset', 'Temizle')}</div>` : `<p class="note">${t}</p>`);
const patHead = f => seg('type', 'Dizilim', f.type, [['circular', 'Dairesel'], ['linear', 'Doğrusal']]) + pick('what', 'Çoğaltılan', f.src[0], solidSrc().filter((q, i) => q.id !== f.id).map(q => [q.id, q.name]));

function cmdPanel() {
  const { f } = S.cmd, [t, en] = kindOf(f); panel({ title: `${t}<small>${en}</small>`, x: () => endCmd(false), ok: () => { document.activeElement?.blur(); clearTimeout(typeT); const r = [...$('panel').querySelectorAll('input[type=text]')].some(i => i.dataset.k && Number.isFinite(parse(i.value)) && fmt(getPath(f, i.dataset.k)) !== fmt(parse(i.value)) && (setPath(f, i.dataset.k, parse(i.value)), true)); if (r || S.waiting) refresh().then(() => endCmd(true)); else endCmd(true); }, html: FORM[f.type](f) + '<p class="err" id="perr" hidden></p>', input: cmdInput, on: cmdAct });
  $('panel').querySelectorAll('.act.on').forEach(b => b.setAttribute('aria-pressed', true)); cmdStatus();
}
const getPath = (o, k) => k.split('.').reduce((q, p) => q?.[p], o) ?? 0;
function cmdStatus() { const e = $('perr'); if (!e || !S.cmd) return; const s = S.status.get(S.cmd.f.id), f = S.cmd.f, wait = (f.edges && !f.edges.length) || (f.faces && !f.faces.length) || (f.pts && !f.pts.length); e.textContent = s && !s.ok ? s.err : s?.note || ''; e.hidden = !e.textContent || wait; }
function cmdInput(k, v, redraw) {
  const f = S.cmd.f, bool = { true: true, false: false };
  if (k === 'size') { delete f.th; if (v) { const m = M[v]; if (f.kind === 'tap') { f.th = v; f.dia = m[0]; } else { f.dia = m[1]; f.cd = f.kind === 'csink' ? m[4] : m[2]; f.ch = m[3]; } } }
  else if (k === 'kind') { f.kind = v; delete f.th; const s = Object.keys(M).find(q => M[q][1] === f.dia || M[q][0] === f.dia) || 'M8', m = M[s]; if (v === 'tap') { f.th = s; f.dia = m[0]; } else if (v !== 'simple') { f.dia = m[1]; f.cd = v === 'csink' ? m[4] : m[2]; f.ch = m[3]; if (v === 'csink') f.ca = 90; } }
  else if (k === 'what') f.src = v ? [v] : []; else if (k === 'plane') f.plane = v === 'face' ? f.plane : { base: v }; else if (k === 'axis' && v === 'pick') return;
  else if (k === 'type') { f.type = v; f.n = f.n || 3; f.step = f.step || 20; } else if (k === 'sketch') { f.sketch = v; delete f.pick; if (f.type === 'revolve') f.axis = bestAxis(byId(v).sk); }
  else if (k === 'n' || k === 'n2') { v = Math.max(1, Math.round(v)); f[k] = v; } else setPath(f, k, v in bool ? bool[v] : v);
  if (f.type === 'extrude' && f.op === 'add') f.end = 'blind'; if (redraw) cmdPanel(); cmdMarks(); refresh();
}
function cmdAct(a) { const f = S.cmd.f; if (a === 'flip' || a === 'sym' || a === 'out') f[a] = !f[a]; else if (a === 'clear') { if (f.edges) f.edges = []; else f.faces = []; } else if (a === 'unpick') delete f.pick; else if (a === 'two') { if (f.n2 > 1) f.n2 = 1; else Object.assign(f, { n2: 2, step2: f.step2 || f.step, dir2: f.dir2 || (f.dir === 'z' ? 'x' : 'z') }); } else if (a.startsWith('pt')) f.pts.splice(+a.slice(2), 1); cmdPanel(); cmdMarks(); refresh(); }
const toggle = (l, r) => { const i = l.findIndex(q => (r.n !== undefined ? q.n === r.n : q.a === r.a && q.b === r.b) && len(sub(q.p, r.p)) < 1e-3); if (i >= 0) l.splice(i, 1); else l.push(r); };
function cmdTap(x, y, touch) {
  const { f } = S.cmd, m = S.cmd.base;
  if (f.type === 'extrude') { const F = S.cmd.frames[f.sketch] || S.frames[f.sketch], sk = byId(f.sketch)?.sk; if (!F || !sk) return; const g = findRegions(sk); if (g.cells.length < 2) return; const p = onPlane(x, y, F); if (!p) return; const c = g.cells.find(q => inside(q.poly, p) && !q.holePolys.some(h => inside(h, p))); if (!c) return; f.pick = f.pick || []; const i = f.pick.findIndex(q => inside(c.poly, q) && !c.holePolys.some(h => inside(h, q))); if (i >= 0) f.pick.splice(i, 1); else f.pick.push(c.pt); if (!f.pick.length) delete f.pick; }
  else if (f.edges) { const h = viewer.pick(x, y, 'edge', touch) || viewer.pick(x, y, 'face', touch); if (!h) return; if (h.t === 'e') toggle(f.edges, refOf(h, m)); else { const L = m.edges.map((e, i) => ({ t: 'e', i })).filter(q => m.edges[q.i].f.includes(h.i) && !m.edges[q.i].smooth).map(q => refOf(q, m)), has = r => f.edges.some(q => q.a === r.a && q.b === r.b && len(sub(q.p, r.p)) < 1e-3), all = L.every(has); for (const r of L) if (all || !has(r)) toggle(f.edges, r); } }
  else { const h = viewer.pick(x, y, 'face', touch); if (!h) return; const q = m.faces[h.i], r = refOf(h, m);
    if (f.type === 'shell') toggle(f.faces, r); else if (f.type === 'hole') { if (q.k !== 'plane') { toast('Delik için düz bir yüzeye dokun.'); return; } if (f.face && (f.face.n !== r.n || !f.face.y || len(sub(f.face.p, r.p)) > 1e-3)) f.pts = []; f.face = r; f.pts.push(holeSpot(q, h.p)); }
    else if (f.type === 'circular') { if (!q.d) { toast('Eksen için silindirik bir yüzeye dokun.'); return; } f.axis = r; } else if (f.type === 'mirror') { if (q.k !== 'plane') { toast('Ayna için düz bir yüzeye dokun.'); return; } f.plane = { face: r }; } else return; }
  cmdPanel(); cmdMarks(); refresh();
}
function onPlane(x, y, F) { const B = viewer.basis(), c = viewer.center, o = viewer.t.map((v, i) => v + B.r[i] * (x - c[0]) / viewer.s - B.u[i] * (y - c[1]) / viewer.s), d = dot(B.n, F.n); if (Math.abs(d) < 0.02) return null; const h = -dot(sub(o, F.o), F.n) / d; return to2(F, o.map((v, i) => v + B.n[i] * h)); }
/** Komuttaki seçimleri ve çizimi 3B ekranda göster */
function cmdMarks() {
  const { f, base: m } = S.cmd, l = []; for (const r of f.edges || []) { const i = seek(r, m); if (i >= 0) l.push({ t: 'e', i }); } for (const r of f.faces || []) { const i = seek(r, m); if (i >= 0) l.push({ t: 'f', i }); }
  if (f.axis?.n) { const i = seek(f.axis, m); if (i >= 0) l.push({ t: 'f', i }); } if (f.plane?.face) { const i = seek(f.plane.face, m); if (i >= 0) l.push({ t: 'f', i }); } viewer.setSel(l); overlay();
}
const lines3 = (sk, F) => curvesOf(sk).map(c => { if (c.t === 'l') return [to3(F, c.a), to3(F, c.b)]; const n = Math.max(8, Math.ceil(c.w / 0.12)); return Array.from({ length: n + 1 }, (_, i) => to3(F, [c.o[0] + c.r * Math.cos(c.s + c.w * i / n), c.o[1] + c.r * Math.sin(c.s + c.w * i / n)])); });
function overlay() {
  if (S.plane || S.mode !== 'part' || !S.part) return; const out = [], blue = '#3d55e0', used = new Set(feats().map(f => f.sketch)), f = S.cmd?.f;
  for (const q of feats()) if (q.type === 'sketch' && S.frames[q.id] && (!used.has(q.id) || S.tree === q.id || byId(S.tree)?.sketch === q.id) && q.id !== f?.sketch) out.push({ lines: lines3(q.sk, S.frames[q.id]), color: blue, width: S.tree === q.id ? 3 : 2.2, over: S.tree === q.id });
  if (f?.sketch && byId(f.sketch)) {
    const sk = byId(f.sketch).sk, F = S.frames[f.sketch] || S.cmd.frames[f.sketch]; if (F) { out.push({ lines: lines3(sk, F), color: blue, width: 2.6, over: true }); const g = findRegions(sk); if (g.cells.length > 1) for (const c of g.cells) { const on = f.pick?.some(p => inside(c.poly, p) && !c.holePolys.some(h => inside(h, p))); out.push({ tris: viewer.fill(c.poly, c.holePolys, F), color: on ? '#ff5a1f' : blue, opacity: on ? 0.4 : 0.14, over: true }); }
      if (f.type === 'revolve') { const e = sk.e[f.axis], A = e ? [sk.p[e.a].x, sk.p[e.a].y] : [0, 0], B = e ? [sk.p[e.b].x, sk.p[e.b].y] : [1, 0], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], R = curvesOf(sk).flatMap(c => (c.t === 'l' ? [c.a, c.b] : [[c.o[0] - c.r, c.o[1]], [c.o[0] + c.r, c.o[1]]])).map(p => (p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1]), lo = Math.min(0, ...R) - 8, hi = Math.max(0, ...R) + 8, st = (hi - lo) / 24; out.push({ lines: Array.from({ length: 24 }, (_, i) => [lo + st * i, lo + st * (i + (i % 2 ? 0.3 : 0.75))]).map(([a, b]) => [to3(F, [A[0] + u[0] * a, A[1] + u[1] * a]), to3(F, [A[0] + u[0] * b, A[1] + u[1] * b])]), color: '#ff5a1f', width: 2.4, over: true }); } }
  }
  if (f?.type === 'hole' && f.face) { const i = seek(f.face, S.cmd.base); if (i >= 0) { const q = S.cmd.base.faces[i], F = frameOn(q.p, f.face.y || !q.n0 ? q.n : q.n0), r = f.dia * 0.8; out.push({ lines: f.pts.flatMap(p => [[to3(F, [p[0] - r, p[1]]), to3(F, [p[0] + r, p[1]])], [to3(F, [p[0], p[1] - r]), to3(F, [p[0], p[1] + r])]]), color: '#ff5a1f', width: 2.4, over: true }); } }
  viewer.setExtra(out);
}

/* ================= ölç, kesit, bilgi ================= */
function stopMeasure() { if (S.measure) { S.measure = null; viewer.setSel([]); } if (S.sec) S.sec.panel = false; S.info = false; }
async function measurePanel() {
  if (isAsm()) { asm.measurePanel(); return; } const L = S.measure, m = S.model; let h = '<p class="note">Bir kenara ya da yüzeye dokun. İki şeyin arasını ölçmek için ikincisine de dokun.</p>'; const row = (a, b) => `<dt>${a}</dt><dd>${b}</dd>`, mm = v => `${fmt(v)} mm`;
  if (L.length === 1) { const q = L[0], o = q.t === 'f' ? m.faces[q.i] : m.edges[q.i]; let r = ''; if (q.t === 'e') r = o.k === 'circle' ? row('Çap', mm(2 * o.r)) + row('Yarıçap', mm(o.r)) + row(o.full ? 'Çevre' : 'Yay uzunluğu', mm(o.len)) : row('Uzunluk', mm(o.len)); else r = (o.r ? row('Çap', mm(2 * o.r)) : '') + (o.k === 'cone' ? row('Koni açısı', `${fmt(2 * o.ang, 2)}°`) : '') + row('Alan', area(o.area)); h = `<dl><dt>${describe(q)[0]}</dt><dd></dd>${r}</dl>${h}`; }
  if (L.length === 2) {
    const o = L.map(q => (q.t === 'f' ? m.faces[q.i] : m.edges[q.i])), d = await engine.call('measure', { a: L[0], b: L[1] }).catch(() => null); if (S.measure !== L) return; let r = d ? row('En kısa uzaklık', mm(d.v)) : '';
    const ax = q => (q.k === 'circle' ? [q.c, q.d] : q.k === 'cyl' || q.k === 'cone' ? [q.p, q.d] : null), A = ax(o[0]), B = ax(o[1]); if (A && B) { const w = sub(B[0], A[0]), par = Math.abs(dot(unit(A[1]), unit(B[1]))) > 0.99999, c = o[0].k === 'circle' && o[1].k === 'circle' ? len(w) : par ? len(sub(w, mul(A[1], dot(w, A[1])))) : null; if (c !== null) r += row('Merkezden merkeze', mm(c)); }
    const di = q => (q.k === 'plane' ? q.n : q.k === 'line' ? unit(sub(q.p1, q.p0)) : null), a = di(o[0]), b = di(o[1]); if (a && b) { let g = Math.acos(Math.min(1, Math.abs(dot(a, b)))) * 180 / Math.PI; if ((o[0].k === 'plane') !== (o[1].k === 'plane')) g = 90 - g; if (g < 0.01 && o[0].k === 'plane' && o[1].k === 'plane') r += row('Düzlemler arası', mm(Math.abs(dot(sub(o[1].p, o[0].p), a)))); else r += row('Aradaki açı', `${fmt(g, 2)}°`); } h = `<dl>${r}</dl>${h}`;
  }
  panel({ mini: 1, title: 'Ölç', x: () => { S.measure = null; select([]); panel(null); tools(); }, html: h });
}
const AX = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
function setSection() { const s = S.sec, i = 'xyz'.indexOf(s.axis), B = S.model?.box; if (!B) { viewer.cut(null); return; } const v = B[0][i] + (B[1][i] - B[0][i]) * s.at; viewer.cut({ n: s.flip ? mul(AX[s.axis], -1) : AX[s.axis], d: s.flip ? -v : v }); }
function sectionPanel() { S.sec.panel = true; panel({ mini: 1, title: 'Kesit görünümü', x: () => { S.sec = null; viewer.cut(null); panel(null); tools(); }, html: seg('axis', 'Kesme yönü', S.sec.axis, [['z', 'Önden'], ['x', 'Yandan'], ['y', 'Üstten']]) + `<input type="range" min="0.02" max="0.98" step="0.005" data-k="at" value="${S.sec.at}" aria-label="Kesitin yeri"><div class="acts">${act('flip', 'flip', 'Öbür tarafı göster')}${act('keep', 'check', 'Kesit açık kalsın')}</div>`, input: (k, v, r) => { S.sec[k] = v; setSection(); if (r) sectionPanel(); }, on: a => { if (a === 'flip') { S.sec.flip = !S.sec.flip; setSection(); } else { S.sec.panel = false; panel(null); } } }); }
function infoPanel() {
  if (isAsm()) { asm.infoPanel(); return; } const m = S.model, mat = MATS[S.part.mat], g = m.volume / 1e6 * mat.rho, d = [0, 1, 2].map(i => m.box[1][i] - m.box[0][i]); S.info = true;
  panel({ mini: 1, title: 'Parça bilgisi', x: () => { S.info = false; panel(null); }, html: pick('mat', 'Malzeme', S.part.mat, Object.entries(MATS).map(([k, v]) => [k, v.name])) + `<dl><dt>Kütle</dt><dd class="big">${g >= 1 ? fmt(g, 3) + ' kg' : fmt(g * 1000, 1) + ' g'}</dd><dt>Dış ölçüler (X × Y × Z)</dt><dd>${d.map(v => fmt(v, 2)).join(' × ')} mm</dd><dt>Hacim</dt><dd>${fmt(m.volume / 1000, 3)} cm³</dd><dt>Yüzey alanı</dt><dd>${fmt(m.area / 100, 2)} cm²</dd><dt>Yoğunluk</dt><dd>${fmt(mat.rho)} g/cm³</dd></dl>`, input: (k, v) => { mine(); S.part.mat = v; viewer.setColor(MATS[v].col); commit(); infoPanel(); } });
}

/* ================= araç düğmeleri ================= */
function runTool(t) {
  if (isAsm() && later(() => runTool(t))) return;
  if (S.mode === 'sketch') { if (t === 'aux') sketcher.toggleAux(); else if (t === 'del') sketcher.removeSel(); else { sketcher.setTool(sketcher.tool === t && t !== 'select' ? 'select' : t); sketchPanel(); } return; } if (S.mode === 'paper') { paperTool(t); return; }
  if (S.plane && t !== 'sketch') endPlane(); if (S.cmd) return; if (isAsm()) { if (['measure', 'section', 'info'].includes(t)) { if (asm.md) asm.endMate(false); if (asm.mode) { asm.mode = null; viewer.setExtra([]); } } else { if (S.sec && !S.sec.panel) S.sec.panel = false; asm.run(t); tools(); return; } }
  if (t === 'measure') { const on = !S.measure; stopMeasure(); select([]); S.measure = on ? [] : null; if (on) measurePanel(); else panel(null); tools(); return; }
  if (t === 'section') { const had = S.sec; stopMeasure(); select([]); if (had && !had.panel) S.sec = had; else if (had) { S.sec = null; viewer.cut(null); panel(null); tools(); return; } S.sec = S.sec || { axis: 'z', at: 0.5 }; setSection(); sectionPanel(); tools(); return; }
  if (t === 'info') { stopMeasure(); select([]); infoPanel(); tools(); return; } if (S.measure || S.info || S.sec?.panel) { stopMeasure(); panel(null); }
  if (t === 'sketch') { if (S.plane) endPlane(); else startPlane(); return; } newCmd(t);
}
$('tools').onclick = e => { const b = e.target.closest('button'); if (b) runTool(b.dataset.t); };
$('side').onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.id === 'treeBtn') { $('tree').classList.toggle('open'); return; } if (b.dataset.s === 'fit') { if (S.mode === 'sketch') viewer.face(S.F, sketchBox(S.F, S.sk.f)); else viewer.fit(); } else { const o = ['edges', 'shade', 'xray'], n = o[(o.indexOf(viewer.style) + 1) % 3]; viewer.setStyle(n); toast({ edges: 'Gölgeli ve kenarlı', shade: 'Yalnızca gölgeli', xray: 'Saydam: iç kenarlar da görünür' }[n]); } };
let at0; for (const e of ['gl', 'sk', 'paper'].map($)) { // dokununca parmağın altına kayan düğmeye kendiliğinden basılmasın
  const P = t => [t.clientX, t.clientY]; e.addEventListener('touchstart', q => { at0 = q.touches.length === 1 ? P(q.touches[0]) : null; }, { passive: true });
  e.addEventListener('touchend', q => { if (at0 && len(sub([...P(q.changedTouches[0]), 0], [...at0, 0])) < 12 && q.cancelable && !q.target.closest('button')) q.preventDefault(); }, { passive: false });
}
$('stage').addEventListener('pointerdown', e => { if (!e.target.closest('#side')) closeTree(); });
$('undo').onclick = () => travel(-1); $('redo').onclick = () => travel(1); $('name').onclick = () => { if (S.mode === 'sketch') return; rename(S.part.name, v => { mine(); S.part.name = v; commit(); bar(); if (S.mode === 'paper') drawPaper(); }); };
$('tabPart').innerHTML = icon('part') + 'Parça'; $('tabPaper').innerHTML = icon('paper') + 'Teknik resim'; $('tabPart').onclick = () => { if (S.mode === 'paper') { leavePaper(); layout(); overlay(); selPanel(); } }; $('tabPaper').onclick = () => { if (S.mode !== 'paper') showPaper(); };
addEventListener('keydown', e => {
  if (lesson?.on) return; if ($('dlg').open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) { if (e.key === 'Escape') document.activeElement.blur(); return; } const k = e.key.toLowerCase(), c = e.ctrlKey || e.metaKey;
  if (c && k === 'z') { e.preventDefault(); travel(e.shiftKey ? 1 : -1); } else if (c && k === 'y') { e.preventDefault(); travel(1); } else if (k === 'escape') { if (S.mode === 'sketch') { if (sketcher.pts.length) { sketcher.pts = []; sketcher.draw(); } else sketcher.setTool('select'); } else if (S.cmd) endCmd(false); else if (S.plane) endPlane(); else if (isAsm() && S.mode === 'part' && (asm.md || asm.mode)) S.panel?.x?.(); else if (S.mode === 'paper') { S.adding = S.psel = S.pmode = null; S.surf = false; panel(null); drawPaper(); paper.rest(); } else { stopMeasure(); select([]); panel(null); tools(); } }
  else if (k === 'enter') { if (S.cmd || asm.md) S.panel?.ok?.(); else if (S.mode === 'sketch') $('skOk').click(); } else if (k === 'delete' || k === 'backspace') { if (S.mode === 'sketch') sketcher.removeSel(); else if (S.mode === 'paper' && S.psel) paperTool('dimdel'); else if (isAsm()) { if (S.mode === 'part' && asm.sel.length) asm.remove(asm.sel); } else if (S.tree && !S.cmd) removeFeature(byId(S.tree)); }
  else if (!c && S.mode === 'sketch') { const t = { l: 'line', r: 'rect', c: 'circle', a: 'arc', d: 'dim', s: 'select' }[k]; if (t) runTool(t); } else if (!c && k === 'f') (S.mode === 'paper' ? paper : viewer).fit();
});

/* ================= teknik resim ================= */
/** Resmin ayarları. Hep aynı nesne döner; yoksa açık kalan panel eski kopyayı değiştirir. */
const cfg = () => { const p = S.part.paper ||= {}, d = isAsm() ? asmDefaults() : D.paperDefaults(); for (const k in d) if (p[k] === undefined) p[k] = d[k]; return p; }, today = () => new Date().toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
async function showPaper() {
  if (S.cmd || later(showPaper)) return; if (!S.model) { toast('Teknik resim için önce bir parça oluştur.'); return; } stopMeasure(); S.choose = null; select([]); if (S.plane) endPlane(); panel(null); S.mode = 'paper'; S.adding = null; S.surf = false; S.psel = null; S.pmode = null; home.hide(); layout(); panel(null); $('tabPart').setAttribute('aria-selected', false); $('tabPaper').setAttribute('aria-selected', true); await projectPaper(); guide?.check();
}
function leavePaper() { if (S.mode !== 'paper') return; S.mode = 'part'; S.adding = null; S.surf = false; S.pmode = null; panel(null); $('tabPart').setAttribute('aria-selected', true); $('tabPaper').setAttribute('aria-selected', false); }
async function projectPaper() {
  if (isAsm()) { await projectAsm(); return; }
  const w = D.wanted(S.model, cfg()), k = Object.keys(w), m = S.model; $('busy').hidden = false; try { const r = await engine.call('project', { views: k.map(q => w[q]) }); if (m !== S.model || S.mode !== 'paper') return; S.proj = {}; k.forEach((q, i) => { S.proj[q] = { ...r[i], cutAt: w[q].cut?.p }; }); dropStale(); drawPaper(); } catch (e) { console.error(e); toast('Teknik resim çıkarılamadı. Parçayı biraz değiştirip tekrar dene.'); } finally { $('busy').hidden = true; }
}
async function projectAsm() {
  const c = cfg(), m = S.model, w = asmWanted(asm, c), k = Object.keys(w.main), L = asm.shown(); $('busy').hidden = false; if (c.ex) asm.off = asm.spreadOut();
  try {
    await asm.ensure(true); const r = await engine.call('asmProject', { list: asm.list(L), views: k.map(q => w.main[q]) }), iso = w.iso ? (await engine.call('asmProject', { list: asm.list(L, c.ex), views: [w.iso] }))[0] : null; if (m !== S.model || S.mode !== 'paper') return;
    S.proj = iso ? { iso } : {}; k.forEach((q, i) => { S.proj[q] = { ...r[i], cutAt: w.main[q].cut?.p }; }); drawPaper();
  } catch (e) { console.error(e); toast('Montaj resmi çıkarılamadı. Parçaları kontrol edip tekrar dene.'); } finally { $('busy').hidden = true; }
}
function drawPaper() { if (!S.proj) return; const c = cfg(); S.doc = isAsm() ? composeAsm({ asm, proj: S.proj, cfg: c, today: today(), mass: asm.mass() }) : D.compose(S.part, S.model, S.proj, c, MATS[S.part.mat], today()); if (c.rm.length || Object.keys(c.tl).length) c.ks = S.doc.keys; else delete c.ks; paper.set(S.doc, S.psel); if (S.adding?.first) markCurve(); tools(); hint(); }
/** Parça değişince yerini kaybeden, elle eklenmiş ölçü ve işaretleri kaldırır. Kapalı ya da kesitli görünüştekiler silinmez, yalnızca çizilmez. */
function dropStale() {
  if (S.pm === S.model) return; S.pm = S.model; const c = cfg(), T = Object.keys(c.tl);
  if (c.ks && (T.length || c.rm.length)) { // tolerans ve silinen ölçüler, değişen ölçünün yeni hâline taşınır
    const now = D.compose(S.part, S.model, S.proj, c, MATS[S.part.mat], today()).keys, bare = L => L.map(k => k.slice(k.indexOf('/') + 1)), to = { ...D.carry(c.ks, now, c.rm), ...D.carry(bare(c.ks), bare(now), T) }, moved = T.filter(k => to[k] && to[k].split('|')[2] !== k.split('|')[2]), lost = T.filter(k => !to[k]);
    c.tl = Object.fromEntries(T.filter(k => to[k]).map(k => [to[k], c.tl[k]])); c.rm = c.rm.map(k => to[k]).filter(Boolean); const say = [moved.length && `Değeri değişen ölçünün toleransı duruyor (${moved.map(k => c.tl[to[k]]).join(', ')}), kontrol et.`, lost.length && `Yeri kalmayan tolerans kaldırıldı: ${lost.length}.`].filter(Boolean).join(' '); if (say) S.tell = say;
  }
  const ok = d => !S.proj[d.v] || S.proj[d.v].hatch || D.attached(S.proj[d.v].vis, d), a = c.add.filter(ok), b = c.sf.filter(ok), n = c.add.length - a.length, m = c.sf.length - b.length;
  if (n || m) { c.add = a; c.sf = b; S.tell = [`Parça değiştiği için elle eklediğin ${[n && `${n} ölçü`, m && `${m} yüzey işareti`].filter(Boolean).join(' ve ')} kaldırıldı.`, S.tell].filter(Boolean).join(' '); }
  if (S.tell) { toast(S.tell); S.tell = ''; }
}
let moveR; function movePaper(id, dx, dy) {
  const c = cfg(), q = c.sf.find(z => z.id === id), L = q && S.doc.marks.find(z => z.id === id)?.line;
  if (L) { const [a, b] = L, w = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / w, (b[1] - a[1]) / w], k = Math.min(w / 2, 1 / S.doc.s), t = Math.max(k, Math.min(w - k, (q.p[0] - a[0]) * u[0] + (q.p[1] - a[1]) * u[1] + (dx * u[0] - dy * u[1]) / S.doc.s)); q.p = [a[0] + u[0] * t, a[1] + u[1] * t]; } // kenarın üstündeki işaret kenar boyunca kayar
  else { const m = c.mv[id] || [0, 0]; c.mv[id] = [m[0] + dx, m[1] + dy]; }
  if (!moveR) moveR = requestAnimationFrame(() => { moveR = 0; drawPaper(); });
}
const TOLS = { hole: ['H7', 'H8', '±0,1'], shaft: ['h6', 'k6', '±0,1'], slot: ['N9', 'P9', '±0,1'], len: ['±0,05', '±0,1', '±0,2'], rad: ['±0,2', '±0,5'] }, RA = { '0,4': 'İnce taşlama, honlama.', '0,8': 'Taşlama ya da çok ince tornalama.', '1,6': 'İnce tornalama, ince frezeleme, raybalama.', '3,2': 'Normal tornalama ve frezeleme.', '6,3': 'Kaba tornalama ve frezeleme.', '12,5': 'Çok kaba işleme, testere kesimi.' };
/** Seçili ölçünün altındaki açıklama: yazılan tolerans neye izin veriyor, yazılmadıysa hangisi geçerli */
function tolNote(d) {
  const c = cfg(), t = c.tl[d.key], n = d.nom, rad = n.kind === 'r', show = (lo, hi) => { const k = Math.max(...[lo, hi].map(v => (String(Math.round(v * 1e4) / 1e4).split('.')[1] || '').length)); return [lo, hi].map(v => v.toFixed(k).replace('.', ',')); };
  if (!t) { const g = general(n.val, c.tol, rad); if (!g) return 'Tolerans yazmazsan antetteki genel tolerans geçerli olur.'; const [a, b] = show(n.val - g, n.val + g); return `Yazmazsan antetteki ${esc(c.tol)} geçerli: ${a} ile ${b} mm arası uygun.`; }
  const L = rad && /^[a-z]/i.test(t) ? null : limits(n.val, t); if (!L) return 'Bunun sınırlarını hesaplayamıyorum. Resme yazdığın gibi konur.'; const [a, b] = show(L.lo, L.hi);
  const wrong = d.use === 'hole' && L.hole === false ? ` Küçük harf mil içindir; delikte büyük harf yazılır: ${t.toUpperCase()}.` : d.use === 'shaft' && L.hole ? ` Büyük harf delik içindir; milde küçük harf yazılır: ${t.toLowerCase()}.` : ''; return `En az <b>${a}</b>, en çok <b>${b} mm</b>.${wrong || ' ' + meaning(t, d.use === 'slot' ? 'w' : n.kind)}`;
}
function setTol(v) { const c = cfg(), t = tidyTol(v), k = S.doc.dims.find(z => z.id === S.psel)?.key; if (!k) return; if (t) c.tl[k] = t; else delete c.tl[k]; mine(); commit(); drawPaper(); paperPanel(); }
function paperPanel() {
  const c = cfg(), id = S.psel, no = isAsm() && /^no(\d+)$/.exec(id || ''); if (no) { const r = asm.bom().find(z => z.no === +no[1]); panel({ mini: 1, title: `${no[1]} numara`, x: () => { S.psel = null; drawPaper(); panel(null); paper.rest(); }, html: `<p class="note">${r ? `${esc(r.name)}, ${r.n} adet.` : ''} Yerini değiştirmek için numarayı sürükle.</p>${c.mv[id] ? `<div class="acts">${act('dimback', 'reset', 'Yerine geri koy')}</div>` : ''}`, on: paperTool }); return; }
  const q = id && c.sf.find(z => z.id === id), d = id && S.doc.dims.find(z => z.id === id); if (!q && !d) { S.psel = null; if (!S.pmode) panel(null); return; }
  const x = () => { S.psel = null; drawPaper(); panel(null); paper.rest(); }, back = c.mv[id] ? act('dimback', 'reset', 'Yerine geri koy') : '', tight = h => h.replace('class="row', 'class="row tight');
  if (q) { const line = !!S.doc.marks.find(z => z.id === id)?.line; panel({ mini: 1, title: 'Yüzey işareti', x, html: tight(seg('ra', 'Ra', q.ra, Object.keys(RA).map(v => [v, v]))) + tight(seg('k', 'Talaş', q.k, [['bar', 'Kaldırılır'], ['any', 'Fark etmez'], ['no', 'Kaldırılmaz']])) + `<p class="note">${q.k === 'no' ? 'Yüzey döküm, dövme ya da çekme hâliyle kalır.' : RA[q.ra] || ''} ${line ? 'Kenar boyunca kaydırabilirsin.' : 'Yerini sürükleyerek değiştir.'}</p><div class="acts">${act('sfmore', '', 'Bir tane daha')}${q.d ? act('sfflip', '', 'Öbür yana al') : ''}${back}${act('dimdel', 'trash', 'Sil', 'bad')}</div>`, input: (k, v) => { q[k] = v; S.sfl = { ra: q.ra, k: q.k }; mine(); commit(); drawPaper(); paperPanel(); }, on: paperTool }); return; }
  const o = TOLS[d.use], t = c.tl[d.key] || ''; panel({ mini: 1, title: `Ölçü <small>${esc(d.base)}</small>`, x, html: (o ? tight(seg('tl', 'Tolerans', t, [['', 'Yok'], ...o.map(z => [z, z])])) + `<label class="fld row tight" for="f-tl2">Başka tolerans<div class="in"><input class="t" id="f-tl2" data-t="tl" type="text" autocomplete="off" autocapitalize="off" maxlength="20" value="${esc(o.includes(t) ? '' : t)}" placeholder="${{ hole: 'G7 ya da +0,02/0', shaft: 'g6 ya da 0/−0,02', slot: 'JS9 ya da ±0,02' }[d.use] || '±0,02 ya da +0,1/0'}"></div></label><p class="note">${tolNote(d)}</p>` : '<p class="note">Yerini değiştirmek için ölçüyü sürükle.</p>') + `<div class="acts">${back}${act('dimdel', 'trash', 'Bu ölçüyü sil', 'bad')}</div>`, input: (k, v) => { if (k === 'tl') setTol(v); }, on: paperTool });
}
/** Yüzey işareti: dokunulan kenara ya da daireye konur ve hemen seçili gelir */
function addSurf(hit, at) {
  const c = cfg(), e = hit?.c, v = hit && S.doc.V[hit.v]; if (!hit || !(e.t === 'l' || e.r)) { toast(hit ? 'Bu eğriye işaret konamıyor. Düz bir kenara ya da daireye dokun.' : 'Bir kenara ya da daireye dokun.'); return; }
  const m = { id: 'yz' + (c.seq = (c.seq || 0) + 1), v: hit.v, ra: '1,6', k: 'bar', ...S.sfl };
  if (e.t !== 'l') { const o = v.at(e.o); Object.assign(m, { o: e.o, r: e.r, span: D.arcSpan(e) || undefined, ang: Math.atan2(o[1] - at[1], at[0] - o[0]) }); }
  else { const w = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]), u = [(e.b[0] - e.a[0]) / w, (e.b[1] - e.a[1]) / w], k = Math.min(w / 2, 1 / S.doc.s), x = v.q[0] + (at[0] - v.x) / S.doc.s, y = v.q[3] - (at[1] - v.y) / S.doc.s, t = Math.max(k, Math.min(w - k, (x - e.a[0]) * u[0] + (y - e.a[1]) * u[1])); m.p = [e.a[0] + u[0] * t, e.a[1] + u[1] * t]; m.d = u; m.n = D.openSide(S.model, v, m.p, u); }
  Object.assign(m, D.settle(S.doc, m)); mine(); c.sf.push(m); S.surf = false; S.psel = m.id; commit(); drawPaper(); paperPanel(); paper.reveal(m.id);
}
function paperTool(t) {
  if (t === 'learn') { openLesson(); return; } const c = cfg(); if (t !== 'dimadd') S.adding = null; if (t !== 'surf') S.surf = false; if (!['sheet', 'title', 'cut'].includes(t)) S.pmode = null;
  if (t === 'pdf') { saveFile(`${S.part.name} teknik resim.pdf`, D.toPDF(S.doc, S.part.name)); return; }
  if (t === 'png') { D.toCanvas(S.doc, document.createElement('canvas'), 200).toBlob(b => saveFile(`${S.part.name} teknik resim.png`, b), 'image/png'); return; }
  if (t === 'dimadd') { S.adding = S.adding ? null : {}; S.psel = null; S.pmode = null; panel(null); drawPaper(); return; } if (t === 'surf' || t === 'sfmore') { S.surf = t === 'sfmore' || !S.surf; S.adding = null; S.psel = null; S.pmode = null; panel(null); drawPaper(); paper.rest(); return; } if (t === 'pfit') { paper.fit(); return; }
  if (t === 'sfflip') { const q = c.sf.find(z => z.id === S.psel); q.n = -q.n; delete c.mv[q.id]; delete q.e; Object.assign(q, D.settle(S.doc, q)); mine(); commit(); drawPaper(); paperPanel(); paper.reveal(q.id); return; }
  if (t === 'dimreset') { const b = clone(c); Object.assign(c, { mv: Object.fromEntries(Object.entries(c.mv).filter(([k]) => c.sf.some(q => q.id === k))), rm: [], add: [], tl: {} }); S.psel = null; panel(null); commit(); drawPaper(); toast('Ölçüler ilk hâline döndü.', 'Geri al', () => { Object.assign(cfg(), b); commit(); drawPaper(); }); return; }
  if (t === 'dimdel') { const i = c.add.findIndex(d => d.id === S.psel), j = c.sf.findIndex(d => d.id === S.psel); if (i >= 0) c.add.splice(i, 1); else if (j >= 0) c.sf.splice(j, 1); else { const q = S.doc.dims.find(z => z.id === S.psel); if (q) { c.rm.push(`${q.v}/${q.key}`); delete c.tl[q.key]; } } if (i >= 0 || j >= 0) { delete c.mv[S.psel]; delete c.tl[S.psel]; } S.psel = null; mine(); panel(null); commit(); drawPaper(); paper.rest(); return; } if (t === 'dimback') { delete c.mv[S.psel]; commit(); drawPaper(); paperPanel(); return; }
  if (t === 'ex' || t === 'bal') { c[t] = !c[t]; mine(); S.psel = null; panel(null); commit(); if (t === 'ex') projectPaper(); else drawPaper(); return; }
  if (t === 'hidden') { c.hidden = !c.hidden; commit(); projectPaper(); return; } S.psel = null; if (S.pmode === t) { S.pmode = null; panel(null); tools(); return; } S.pmode = t;
  const close = () => { S.pmode = null; panel(null); tools(); }, set = (k, v, r) => { c[k] = v === 'true' ? true : v === 'false' ? false : v; commit(); if (r) form(); };
  const form = () => { if (t === 'cut') panel({ mini: 1, title: 'Kesit görünüş', x: close, html: seg('cut', 'Kesilen görünüş', c.cut, [['none', 'Yok'], ['front', 'Ön'], ['side', 'Yan']]) + '<p class="note">Parça ortasından kesilmiş gibi çizilir; kesilen yerler taranır, A-A oklarıyla nereden kesildiği gösterilir.</p>', input: (k, v) => { set(k, v, 1); projectPaper(); } });
    else if (t === 'sheet') panel({ mini: 1, title: 'Kağıt ve ölçek', x: close, html: seg('size', 'Kağıt', c.size, isAsm() ? [['A4', 'A4'], ['A3', 'A3'], ['A2', 'A2']] : [['A4', 'A4 yatay'], ['A4D', 'A4 dikey'], ['A3', 'A3']]) + pick('scale', 'Ölçek', String(c.scale), [['0', `Otomatik (${D.scaleName(S.doc.s)})`], ...D.SCALES.map(s => [String(s), D.scaleName(s)])]) + `<div class="acts">${act('v-top', '', 'Üst görünüş', (c.top ?? !!S.proj.top) ? 'on' : '')}${act('v-side', '', 'Yan görünüş', c.side ? 'on' : '')}${act('v-iso', '', 'Üç boyutlu resim', c.iso ? 'on' : '')}</div>`, input: (k, v) => { set(k, k === 'scale' ? +v : v); drawPaper(); if (k === 'size') paper.fit(); form(); }, on: a => { const k = a.slice(2); c[k] = k === 'top' ? !(c.top ?? !!S.proj.top) : !c[k]; if (k === 'side' && !c.side && c.cut === 'side') c.cut = 'none'; commit(); projectPaper().then(form); } });
    else panel({ mini: 1, title: 'Antet', x: close, html: `<div class="pair">${txt('by', 'Çizen', c.by, 'Adın')}${txt('no', 'Resim no', c.no)}${txt('tol', 'Genel tolerans', c.tol)}${txt('ra', 'Yüzey', c.ra)}</div><p class="note">Parça adı ve malzeme parçadan gelir. Adı değiştirmek için üstteki ada, malzeme için Parça sekmesinde Bilgi’ye dokun.</p>` });
    $('panel').querySelectorAll('.act.on').forEach(b => b.setAttribute('aria-pressed', true)); }; form(); tools();
}
$('panel').addEventListener('change', e => { const k = e.target.dataset.t; if (k === 'tl') { setTol(e.target.value); return; } if (k && S.mode === 'paper') { cfg()[k] = e.target.value.trim(); mine(); commit(); drawPaper(); } });
function markCurve() { const p = S.adding.first.p, g = document.createElementNS('http://www.w3.org/2000/svg', 'path'); g.setAttribute('d', 'M' + p.map(q => q.join(' ')).join('L')); g.setAttribute('fill', 'none'); g.setAttribute('stroke', '#e8450c'); g.setAttribute('stroke-width', '0.9'); paper.svg.append(g); }
/** Elle ölçü: daire → çap, çizgi → uzunluk, iki paralel çizgi → aralık */
function addDim(hit, at) {
  const c = cfg(), a = S.adding, id = 'el' + (c.seq = (c.seq || 0) + 1), v = S.doc.V, push = d => { mine(); c.add.push({ id, ...d }); S.adding = {}; commit(); drawPaper(); };
  if (hit && hit.c.t !== 'l' && hit.c.r) { const q = hit.c, w = v[hit.v].at(q.o), full = q.t === 'c'; push({ v: hit.v, t: 'lead', o: q.o, r: q.r, span: D.arcSpan(q) || undefined, L: [(full ? 'Ø' : 'R') + D.num(full ? 2 * q.r : q.r)], ang: Math.atan2(w[1] - at[1], at[0] - w[0]) }); return; }
  const line = hit?.c.t === 'l' ? hit : null; if (!a.first) { if (line) { a.first = line; drawPaper(); } else toast(hit ? 'Eğri çizgiler ölçülemiyor. Düz bir çizgi ya da daire seç.' : 'Bir çizgiye ya da daireye dokun.'); return; }
  const f = a.first, A = f.c.a, B = f.c.b, L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L], V = v[f.v]; let P = A, Q = B;
  if (line && line.v === f.v && line.c !== f.c) { const n = line.c, w = Math.hypot(n.b[0] - n.a[0], n.b[1] - n.a[1]), cr = Math.abs(u[0] * (n.b[1] - n.a[1]) - u[1] * (n.b[0] - n.a[0])) / w; if (cr > 1e-4) { toast('İki çizgi paralel değil; aradaki ölçü verilemez.'); a.first = null; drawPaper(); return; } const d = (n.a[0] - A[0]) * -u[1] + (n.a[1] - A[1]) * u[0]; if (Math.abs(d) < 1e-3) { toast('Bu iki çizgi aynı hizada.'); return; } P = A; Q = [A[0] - u[1] * d, A[1] + u[0] * d]; at = V.at([(P[0] + Q[0]) / 2, (P[1] + Q[1]) / 2]).map((z, i) => z + [u[0], -u[1]][i] * 10); }
  const p = V.at(P), q = V.at(Q), val = Math.hypot(P[0] - Q[0], P[1] - Q[1]), hor = Math.abs(P[1] - Q[1]) < 1e-6, ver = Math.abs(P[0] - Q[0]) < 1e-6, d = { v: f.v, t: 'lin', a: P, b: Q, val, txt: D.num(val) };
  if (hor) push({ ...d, side: at[1] > (V.y + V.h / 2) ? 'b' : 't', off: 1, pos: at }); else if (ver) push({ ...d, side: at[0] > V.x + V.w / 2 ? 'r' : 'l', off: 1, pos: at }); else { let w = [q[0] - p[0], q[1] - p[1]]; const h = Math.hypot(...w); w = [w[0] / h, w[1] / h]; if (w[0] < -1e-6) w = [-w[0], -w[1]]; push({ ...d, side: 'free', off: (at[0] - p[0]) * w[1] + (at[1] - p[1]) * -w[0] }); }
}

/* ================= menü ================= */
const item = (a, ic, t, s) => `<button type="button" data-a="${a}">${icon(ic)}<span><b>${t}</b>${s ? `<small>${s}</small>` : ''}</span></button>`;
$('menuBtn').onclick = () => { if (S.cmd) return; dialog('Menü', `<div class="menu">${home.on ? '' : item('home', 'home', 'Giriş sayfası', 'Ansiklopedi, ders, parçaların')}${item('new', 'plus', 'Yeni parça', 'Boş sayfayla başla')}${item('newasm', 'asm', 'Yeni montaj', 'Parçaları birbirine tak')}${item('parts', 'open', 'Parçalarım', 'Kaydettiğin parçalar ve montajlar')}${item('samples', 'star', 'Örnekler', 'Hazır montaj ve parçalar')}${item('import', 'file', 'Dosya aç', 'STEP ya da proje dosyası')}${item('export', 'down', 'İndir', 'STEP, STL ya da proje dosyası')}${item('lesson', 'book', 'Teknik resim dersi', 'Nasıl okunur? En baştan, şemalarla')}${item('guide', 'steps', 'Adım adım ilk parçam', 'Delikli plaka çizerek öğren')}${item('help', 'help', 'Yardım', 'Hareketler ve terimler')}${ext.menu.map(m => item(m.id, m.icon, m.title, m.note)).join('')}</div>`, { ...Object.fromEntries(ext.menu.map(m => [m.id, () => { closeDialog(); m.run(); }])), home: () => { closeDialog(); goHome(); }, new: newPart, newasm: newAsm, parts: partsDialog, samples: samplesDialog, import: () => { closeDialog(); fileIn.click(); }, export: exportDialog, lesson: () => { closeDialog(); openLesson(); }, guide: () => { closeDialog(); guide.start(); }, help: helpDialog }); };
function partsDialog() {
  const L = store.list(), when = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' }); const d = dialog('Parçalarım', L.length ? `<div class="cards">${L.map(p => `<div class="card" data-id="${esc(p.id)}"><button type="button" data-a="go">${p.thumb ? `<img src="${esc(p.thumb)}" alt="">` : `<span class="ph">${icon('part')}</span>`}<b>${esc(p.name)}</b></button><div class="row2"><small>${when(p.at)}</small><span style="display:flex"><button type="button" data-a="copy" aria-label="${esc(p.name)}: kopyala">${icon('copy')}</button><button type="button" data-a="rm" aria-label="${esc(p.name)}: sil">${icon('trash')}</button></span></div></div>`).join('')}</div><p class="note">${store.cloud ? 'Parçalar Claude hesabına kaydedilir; telefonda ve bilgisayarda aynı listeyi görürsün.' : 'Parçalar yalnızca bu cihazda duruyor. Uygulamayı ya da tarayıcı verisini silersen onlar da gider; arada bir yedek al.'}</p><div class="acts">${act('backup', 'down', 'Hepsini yedekle')}${act('restore', 'open', 'Yedek aç')}</div>` : `<p class="note">Henüz kaydedilmiş parçan yok. Çizdiğin parçalar kendiliğinden buraya kaydedilir.</p><div class="acts">${act('restore', 'open', 'Yedek aç')}</div>`, {
    backup: () => { closeDialog(); backup(); }, restore: () => { closeDialog(); fileIn.click(); },
    go: b => { saveNow(); const p = store.get(b.closest('.card').dataset.id); closeDialog(); if (p) open(p); }, copy: b => { const p = store.get(b.closest('.card').dataset.id), id = uid(); store.save({ ...p, id, name: nextName(p.name + ' kopya') }, store.d.parts[p.id].thumb); store.last = S.part.id; partsDialog(); },
    rm: b => { const c = b.closest('.card'), id = c.dataset.id; if (b.dataset.sure) { store.remove(id); if (S.part.id === id) { S.part.own = false; open(fresh(SAMPLES[0]), { own: false }); } partsDialog(); } else { b.dataset.sure = 1; b.innerHTML = 'Sil?'; b.style.color = 'var(--err)'; b.style.fontWeight = 700; } } }); d.dataset.v = 'parts';
}
$('dlg').addEventListener('close', () => { if (!$('dlg').open) $('dlg').dataset.v = ''; }); // kapanıp hemen başka pencere açıldıysa onun adı silinmesin
const allFeats = p => [...p.features, ...Object.values(p.lib || {}).flatMap(q => q.features)];
/** Bütün parçaları tek dosyaya yazar; “Dosya aç” ya da “Yedek aç” ile başka cihazda geri yüklenir */
async function backup() {
  saveNow(); const L = [], blobs = {}; for (const q of store.list()) { const { id, ...part } = store.get(q.id); L.push({ id, at: q.at, thumb: q.thumb, part }); for (const f of allFeats(part)) if (f.type === 'import' && !blobs[f.blob]) blobs[f.blob] = await store.getBlob(f.blob); }
  saveFile(`Parça yedeği ${new Date().toLocaleDateString('tr-TR')}.json`, JSON.stringify({ parcaAtolyesi: 1, yedek: L, blobs }));
}
async function openSample(s, paper) { let p; try { p = await load(s); } catch (e) { console.error(e); toast('Örnek açılamadı. İnternet bağlantını kontrol edip tekrar dene.'); return; } await open(p, { own: false }); if (paper) showPaper(); }
function samplesDialog() { const L = [...ASMS, ...SAMPLES]; dialog('Örnekler', `<div class="menu">${L.map(s => item(s.id, s.asm ? 'asm' : s.id === 'mil' ? 'revolve' : s.id === 'kutu' ? 'shell' : s.id === 'somun' ? 'poly' : s.id === 'braket' ? 'part' : 'pattern', s.name, s.note)).join('')}</div>`, Object.fromEntries(L.map(s => [s.id, () => { closeDialog(); openSample(s); }]))); }
function exportDialog() {
  const no = !S.model; if (isAsm() && asm.md) asm.endMate(false); dialog('İndir', no ? '<p>İndirilecek bir parça yok. Önce bir parça oluştur.</p>' : `<div class="menu">${item('step', 'file', 'STEP dosyası', isAsm() ? 'Bütün parçalar adlarıyla, SolidWorks ve FreeCAD’de montaj olarak açılır' : 'SolidWorks, FreeCAD, Fusion ve CAM programlarında açılır')}${item('stl', 'part', 'STL dosyası', '3B yazıcı için')}${item('pdf', 'paper', 'Teknik resim (PDF)', 'Teknik resim sekmesinden indirilir')}${item('json', 'down', 'Proje dosyası', 'Bu programda yeniden açıp düzenlemek için')}</div>`, {
    step: async () => { closeDialog(); const d = await (isAsm() ? asm.step() : engine.call('step')).catch(e => { console.error(e); return null; }); d ? saveFile(`${S.part.name}.step`, d) : toast('STEP dosyası hazırlanamadı.'); }, stl: async () => { closeDialog(); const d = await (isAsm() ? asm.stl() : engine.call('stl')).catch(() => null); d ? saveFile(`${S.part.name}.stl`, d) : toast('STL dosyası hazırlanamadı.'); },
    pdf: () => { closeDialog(); showPaper(); }, json: async () => { closeDialog(); const { own, id, ...p } = S.part, blobs = {}; for (const f of allFeats(S.part)) if (f.type === 'import') blobs[f.blob] = await store.getBlob(f.blob); saveFile(`${S.part.name}.json`, JSON.stringify({ parcaAtolyesi: 1, ...p, blobs })); } });
}
const fileIn = Object.assign(document.createElement('input'), { type: 'file', accept: '.step,.stp,.json', hidden: true, id: 'file' }); document.body.append(fileIn); if (navigator.maxTouchPoints > 1) fileIn.removeAttribute('accept'); // telefon .step uzantısını tanımaz, dosyayı seçtirmez
fileIn.onchange = () => { const f = fileIn.files[0]; fileIn.value = ''; if (f) openFile(f); };
async function openFile(f) {
  try {
    const t = await f.text(), name = f.name.replace(/\.[^.]+$/, ''); saveNow();
    if (/\.json$/i.test(f.name)) { const p = JSON.parse(t); if (!p.parcaAtolyesi || !Array.isArray(p.yedek || p.features)) throw 0; for (const [k, v] of Object.entries(p.blobs || {})) if (typeof v === 'string') await store.putBlob(k, v);
      if (p.yedek) { const n = store.restore(p.yedek); if (home.on) home.render(); toast(n ? `${n} parça geri yüklendi.` : 'Yedekteki parçalar zaten burada.', 'Göster', partsDialog); return; } await open({ name: String(p.name || name), mat: p.mat, n: +p.n || 100, features: p.features, paper: p.paper, ...(Array.isArray(p.comps) ? { comps: p.comps, mates: p.mates, lib: p.lib } : {}) }); saveNow(); return; }
    if (!t.startsWith('ISO-10303')) throw 0; const id = uid(); await store.putBlob(id, t); await open({ name, n: 2, features: [{ id: 'f1', type: 'import', name: f.name, blob: id }] }); saveNow(); if (!S.model) toast('Bu STEP dosyasında katı parça bulunamadı.');
  } catch { toast('Bu dosya açılamadı. STEP (.step, .stp) ya da bu programın proje dosyasını seç.'); }
}
addEventListener('dragover', e => e.preventDefault()); addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f) openFile(f); });
function helpDialog() {
  const G = [['sketch', 'Çizim', 'Sketch', 'Bir düzlemin üstüne yapılan iki boyutlu şekil. Her parça bununla başlar.'], ['extrude', 'Uzat', 'Extrude', 'Şekle kalınlık verir, katı cisim yapar.'], ['cut', 'Kes', 'Cut', 'Şekli parçadan oyup çıkarır.'], ['revolve', 'Döndür', 'Revolve', 'Yarım profili eksen etrafında çevirir. Mil gibi torna parçaları böyle çizilir.'], ['hole', 'Delik', 'Hole Wizard', 'Düz, dişli, imbus başlı ya da havşa başlı delik açar.'], ['fillet', 'Radyüs', 'Fillet', 'Keskin kenarı yuvarlatır.'], ['chamfer', 'Pah', 'Chamfer', 'Keskin kenarı eğik keser. 1×45° gibi yazılır.'], ['shell', 'Kabuk', 'Shell', 'Parçanın içini boşaltır, ince duvar bırakır.'], ['pattern', 'Çoğalt', 'Pattern', 'Deliği ya da çıkıntıyı dairesel veya sıralı çoğaltır.'], ['mirror', 'Aynala', 'Mirror', 'Bir düzleme göre simetriğini ekler.'], ['paper', 'Teknik resim', 'Drawing', 'Parçanın ön, üst ve yan görünüşünü ölçüleriyle kağıda döker.'], ['dim', 'Tolerans', 'Tolerance', 'Teknik resimde bir ölçüye dokununca yanına ±0,1 ya da H7 gibi tolerans yazılır.'], ['rough', 'Yüzey işareti', 'Surface Finish', 'Bir kenara Ra 1,6 gibi yüzey düzgünlüğü işareti koyar.'], ['asm', 'Montaj', 'Assembly', 'Parçaları bir araya getirir. Menüden “Yeni montaj” ile başlar.'], ['mate', 'Birleştir', 'Mate', 'İki parçanın yüzeyini ya da kenarını birbirine oturtur.'], ['bolt', 'Hazır parça', 'Toolbox', 'Cıvata, somun, pul, rulman, kama ve pim; ölçüleri standarttan gelir.'], ['explode', 'Patlat', 'Exploded View', 'Parçaları takılma sırasıyla birbirinden ayırıp gösterir.'], ['clash', 'Girişim', 'Interference Detection', 'Birbirinin içine giren parçaları bulur.'], ['bom', 'Parça listesi', 'Bill of Materials', 'Kaç parça var, malzemesi ve standardı ne, tablo olarak verir.']];
  dialog('Yardım', `<h3>Ekranda gezinme</h3><p>Bir parmakla sürükle: döndür. İki parmakla: kaydır ve yakınlaştır. Kenara ya da yüzeye dokun: seç. Farede sol tuş döndürür, sağ tuş kaydırır, tekerlek yakınlaştırır. Sağ üstteki küpün bir yüzüne dokunursan parçaya o yönden bakarsın.</p><h3>Araçlar</h3><p class="note">Ortadaki İngilizce ad, aynı komutun SolidWorks’teki adıdır.</p><div class="gloss">${G.map(([i, t, en, s]) => `<div>${icon(i)}<span><b>${t}</b> <i>${en}</i><br>${s}</span></div>`).join('')}</div><h3>Sayı yazma</h3><p>Ölçü kutularına 12,5 gibi sayı ya da 80/2 gibi işlem yazabilirsin.</p><h3>Bu programın sınırları</h3><p>Sac metal, mukavemet analizi ve CAM yoktur. Üretime göndereceğin resmin ölçülerini mutlaka kontrol et.</p><h3>Kullanılan açık kaynaklar</h3><p class="note">Katı modelleme: Open CASCADE Technology 7 (LGPL 2.1), replicad-opencascadejs derlemesi. 3B görüntü: three.js (MIT). Teknik resim yazısı: Hershey yazı tipleri, Dr. A. V. Hershey, U.S. National Bureau of Standards.</p>`);
}

/* ================= teknik resim dersi ================= */
let lesson; const LESSON = '#teknik-resim';
/** Ders dosyaları ancak ders açılınca yüklenir */
async function openLesson(at) {
  if (lesson?.on) return; saveNow(); try { if (!lesson) { const { Lesson } = await import('./lesson.js'); lesson = new Lesson({ paper: () => showPaper(), guide: () => { home.hide(); guide.start(); }, closed: () => { if (home.on) home.render(); } }); } await lesson.open(at); } catch (e) { console.error(e); toast('Ders açılamadı. İnternet bağlantını kontrol edip tekrar dene.'); }
}
addEventListener('hashchange', () => { if (location.hash === LESSON) openLesson(); });

/* ================= açılış ================= */
asm = new Assembly({ S, viewer, engine, store, MATS, panel, tools, tree, commit, mine, refOf, seek, uid, blobs, samples: SAMPLES, figure, fresh, undo: () => travel(-1), stop: () => { stopMeasure(); tools(); }, section: setSection, paper: () => showPaper(), busy: v => { $('busy').hidden = !v; },
  openPart: pid => { const id = S.part.id; saveNow(); open(store.get(pid), { back: id }); } });
$('back').onclick = () => { const p = store.get(S.back); if (p) { saveNow(); open(p); } };
home = new Home({ store, item, changed: () => layout(), fresh: newPart, freshAsm: newAsm, file: () => fileIn.click(), parts: partsDialog, guide: () => { home.hide(); guide.start(); }, lesson: openLesson,
  open: id => { const p = store.get(id); if (S.part?.id === id && S.part.own) { home.hide(); if (S.mode === 'paper') { leavePaper(); layout(); } } else if (p) open(p); }, sample: openSample });
function goHome() { if (S.cmd || S.mode === 'sketch') { toast('Önce açık işlemi bitir ya da vazgeç.'); return; } if (S.plane) endPlane(); stopMeasure(); closeTree(); saveNow(); home.show(); }
$('homeBtn').onclick = goHome;
guide = new Guide({ S, sketcher, el: $('coach'), icon, changed: () => { tools(); hint(); }, startNew: () => { return open({ name: nextName('Delikli plaka') }); }, seenAll: () => { store.seen = 1; } });
const ink = () => viewer.setInk(matchMedia('(prefers-color-scheme:dark)').matches && document.documentElement.dataset.theme !== 'light' || document.documentElement.dataset.theme === 'dark' ? '#0b0c0e' : '#1a1d22');
async function boot(hot) {
  ink(); const was = hot?.part || (store.last && store.get(store.last));
  if (!was) fetch(new URL('./first.json', import.meta.url)).then(r => r.json()).then(m => { if (!S.model && !S.ready) { for (const [k, T] of [['pos', Float32Array], ['nor', Float32Array], ['idx', Uint32Array], ['line', Float32Array]]) m[k] = T.from(m[k]); S.model = m; viewer.setModel(m); viewer.fit(false, [40, 28]); tools(); } }).catch(() => {});
  if (was) open(was, { own: hot?.part ? hot.part.own : true }).then(() => { if (hot?.part) resume(hot); }); else open(fresh(SAMPLES[0]), { own: false });
  if (!hot?.part || hot.home || (hot.cold && !hot.sk && !hot.cmd)) home.show(); store.connect(); // açılışta giriş sayfası; yarım kalmış çizim varsa doğrudan ona dönülür
  if (hot?.lesson || location.hash === LESSON) openLesson(hot?.lesson);
}
/** Sayfanın yeni sürümü yayınlanınca açık çizim, açık komut ya da teknik resim kaldığı yerden sürsün */
async function resume(h) {
  const f = (h.sk || h.cmd)?.f, g = f && byId(f.id); if (h.paper) showPaper(); else if (h.cmd && (h.cmd.isNew || g)) begin(f, h.cmd.isNew);
  else if (h.sk?.isNew) enterSketch(f, true); else if (h.sk && g) { await enterSketch(g, false); if (S.sk) { S.sk.f.plane = f.plane; for (const q of ['n', 'p', 'e', 'k', 'g']) sketcher.sk[q] = f.sk[q]; sketcher.changed(); } }
}
window.claude?.hot?.snapshot(() => ({ lesson: lesson?.state, home: home.on, part: S.part, paper: S.mode === 'paper', sk: S.mode === 'sketch' && S.sk ? { f: { ...S.sk.f, sk: sketcher.sk }, isNew: S.sk.isNew } : null, cmd: S.cmd ? { f: S.cmd.f, isNew: S.cmd.isNew } : null })); if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
Object.assign(globalThis, { __pa: { S, viewer, sketcher, engine, store, paper, runTool, guide, home, asm, refresh, open, get lesson() { return lesson; } } }); // hata ayıklama için
