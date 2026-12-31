// phone.js — Telefona kurulan sürüme özel işler: kurulum kartı, internetsiz çalışma, dosya paylaşma, klavye, kaldığı yerden sürme
// Bu dosya main.js'ten önce yüklenir.
import { ext, $, esc, icon, act, toast, dialog, closeDialog } from './ui.js';

const ua = navigator.userAgent, touch = matchMedia('(pointer:coarse)').matches, root = document.documentElement;
const iPhone = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const installed = navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia(`(display-mode:${m})`).matches);

/* ---------- kaldığı yerden sürme: telefon arka plandaki uygulamayı kapatınca yarım çizim kaybolmasın ---------- */
const OPEN = 'parca-atolyesi/open'; let snap;
const keep = () => { try { const s = snap?.(); if (s?.part && (s.part.own || s.sk || s.cmd || s.lesson)) localStorage.setItem(OPEN, JSON.stringify({ at: Date.now(), ...s })); else localStorage.removeItem(OPEN); } catch { /* yer yoksa son kayıt açılır */ } };
const back = () => { try { const s = JSON.parse(localStorage.getItem(OPEN)); localStorage.removeItem(OPEN); return s && Date.now() - s.at < 3 * 864e5 ? s : {}; } catch { return {}; } };
window.claude = { hot: { snapshot: f => { snap = f; }, ready: go => go(back()) } };
addEventListener('visibilitychange', () => { if (document.hidden) keep(); }); addEventListener('pagehide', keep);

/* ---------- klavye açılınca ekran görünen alana sığsın ---------- */
const vv = window.visualViewport;
if (vv && touch) {
  const fit = () => {
    if (vv.scale > 1.02) return; const kb = root.clientHeight - vv.height > 120; root.classList.toggle('kb', kb);
    root.style.setProperty('--vh', kb ? `${Math.round(vv.height)}px` : '100%'); root.style.setProperty('--vt', kb ? `${Math.round(vv.offsetTop)}px` : '0px');
    if (kb) requestAnimationFrame(() => document.activeElement?.scrollIntoView?.({ block: 'nearest' })); else scrollTo(0, 0);
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit);
}
for (const t of ['gesturestart', 'gesturechange']) document.addEventListener(t, e => e.preventDefault()); // iki parmak yalnızca parçayı büyütsün

/* ---------- dosya verme: telefonda paylaşma ekranı, bilgisayarda indirme ---------- */
const TYPE = { pdf: 'application/pdf', png: 'image/png', json: 'application/json', step: 'model/step', stl: 'model/stl' };
const size = n => (n < 1e6 ? `${Math.max(1, Math.round(n / 1000))} KB` : `${(n / 1e6).toFixed(1).replace('.', ',')} MB`);
function download(f) { const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(f), download: f.name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
ext.save = async (name, data) => {
  const f = new File([data], name, { type: TYPE[name.split('.').pop().toLowerCase()] || 'application/octet-stream' });
  if (!touch || !navigator.canShare?.({ files: [f] })) { download(f); toast(`${name} indirildi.`); return true; }
  dialog('Dosya hazır', `<p><b>${esc(name)}</b>, ${size(f.size)}</p><div class="acts">${act('share', 'share', 'Kaydet ya da gönder', 'main')}</div><p class="note">${iPhone ? 'Açılan listeden “Dosyalar’a Kaydet” ile telefona kaydedebilir, WhatsApp ya da Mail ile gönderebilirsin.' : 'Açılan listeden kaydedebilir ya da bir uygulamayla gönderebilirsin.'}</p>`, {
    share: async () => { try { await navigator.share({ files: [f] }); closeDialog(); } catch (e) { if (e?.name !== 'AbortError') { closeDialog(); download(f); } } } }); return true;
};

/* ---------- telefona kurma ---------- */
let ask = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; if ($('dlg').open && $('dlg').dataset.v === 'kur') install(); });
addEventListener('appinstalled', () => { ask = null; closeDialog(); toast('Kuruldu. Ana ekrandaki simgesinden açabilirsin.'); });
// iPhone'da Paylaş'ın yeri değişiyor: Chrome'da adresin yanında, Safari 27'de üç çizginin, 26'da üç noktanın içinde, eskilerde alt çubukta
const SF = /CriOS|FxiOS|EdgiOS/.test(ua) ? 0 : +(ua.match(/Version\/(\d+)/) || [])[1] || 0;
/** Tarayıcının kendi çubuğunun küçük resmi; dokunulacak yer turuncu halkalı */
const SHARE = (x, y) => `<path d="M${x - 5} ${y - 1}h-3v11h16v-11h-3M${x} ${y + 5}v-14M${x - 4} ${y - 5}l4-4 4 4"/>`, ring = (x, y) => `<circle class="hot" cx="${x}" cy="${y}" r="17"/>`, txt = (x, y, t) => `<text x="${x}" y="${y}">${t}</text>`, tabs = (x, y) => `<path d="M${x - 7} ${y - 7}h10v10h-10zM${x - 3} ${y + 3}v4h10v-10h-4"/>`, more = (x, y) => [-6, 0, 6].map(d => `<circle class="dot" cx="${x + d}" cy="${y}" r="1.8"/>`).join('');
const bar = body => `<svg class="where" viewBox="0 0 300 52" role="img" aria-label="Dokunacağın yer">${body}</svg>`, pill = (x, w) => `<rect class="bg" x="${x}" y="6" width="${w}" height="40" rx="20"/>`;
const PIC = SF === 0 ? bar(pill(6, 288) + SHARE(32, 27) + ring(32, 26) + txt(150, 31, 'adres') + more(268, 26)) : SF >= 27 ? bar(pill(4, 40) + '<path d="M28 18l-8 8 8 8"/>' + pill(54, 192) + '<path d="M70 20h16M70 26h16M70 32h10"/>' + ring(78, 26) + txt(160, 31, 'adres') + '<path d="M232 21a7 7 0 1 0 1 7M233 17v5h-5"/>' + pill(256, 40) + tabs(276, 26)) : SF >= 26 ? bar(pill(4, 40) + '<path d="M28 18l-8 8 8 8"/>' + pill(54, 192) + txt(150, 31, 'adres') + pill(256, 40) + more(276, 26) + ring(276, 26)) : bar(pill(4, 292) + '<path d="M34 18l-8 8 8 8M88 18l8 8-8 8"/>' + SHARE(150, 27) + ring(150, 26) + '<path d="M204 18v16c4-2 8-2 10 0 2-2 6-2 10 0V18c-4-2-8-2-10 0-2-2-6-2-10 0zM214 18v16"/>' + tabs(268, 26));
const IOS = [(SF === 0 ? 'Yukarıdaki adresin yanında <b>Paylaş</b> simgesi var, ona dokun.' : SF >= 27 ? 'Ekranın en altında, adresin solundaki <b>üç çizgiye</b> dokun. Açılan menüden <b>Paylaş</b>’ı seç.' : SF >= 26 ? 'Adresin yanındaki <b>üç noktaya</b> dokun, <b>Paylaş</b>’ı seç.' : 'Ekranın altındaki <b>Paylaş</b> simgesine dokun.') + PIC,
  SF >= 27 ? 'Sağdaki yuvarlak <b>aşağı oka</b> dokun, <b>Ana Ekrana Ekle</b>’yi seç.' : 'Listeyi aşağı kaydır, <b>Ana Ekrana Ekle</b>’yi seç.', '<b>Ekle</b>’ye dokun. <b>Web Uygulaması Olarak Aç</b> yazıyorsa açık kalsın.', 'Ana ekrandaki simgesinden aç. İlk açılışta internetin açık olsun, sonra internetsiz de çalışır.'];
const AND = ['Chrome’da sağ üstteki <b>üç noktaya</b> dokun.', '<b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>’yi seç.', '<b>Yükle</b>’ye dokun, sonra ana ekrandaki simgesinden aç.'];
const PC = ['Chrome ya da Edge’de aç.', 'Adres çubuğunun sağındaki yükleme simgesine tıkla.', '<b>Yükle</b>’yi seç.'];
function install() {
  const steps = iPhone ? IOS : android ? AND : PC, where = touch ? 'Telefona' : 'Bilgisayara';
  const d = dialog(`${where} kur`, `<p>Program kendi simgesiyle açılsın, tam ekran ve internetsiz çalışsın.</p>${ask ? `<div class="acts">${act('ok', 'phone', `${where} kur`, 'main')}${act('_x', '', 'Önce burada dene')}</div>` : `<p>Bunu ${iPhone ? 'telefonun' : 'tarayıcının'} kendi menüsünden yapıyorsun:</p><ol class="how">${steps.map(t => `<li>${t}</li>`).join('')}</ol><div class="acts">${act('_x', '', 'Kapat, önce burada dene')}</div>`}`, {
    ok: async () => { const a = ask; ask = null; closeDialog(); a?.prompt(); } });
  d.dataset.v = 'kur'; d.tabIndex = -1; d.focus(); // kendiliğinden açılınca kapatma düğmesi çerçeveli görünmesin
}
if (!installed) {
  ext.menu.push({ id: 'install', icon: 'phone', title: touch ? 'Telefona kur' : 'Bilgisayara kur', note: 'Kendi simgesiyle, tam ekran açılsın', run: install });
  const K = 'parca-atolyesi/kur'; let seen; try { seen = localStorage.getItem(K); localStorage.setItem(K, '1'); } catch { /* sorun değil */ }
  if (touch && !seen) addEventListener('load', () => setTimeout(install, 400)); // ilk gelişte kurulum yolunu göster
}

/* ---------- internetsiz çalışma ---------- */
if ('serviceWorker' in navigator && isSecureContext) {
  const start = async () => {
    try {
      const had = !!navigator.serviceWorker.controller, reg = await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
      const fresh = w => toast('Yeni sürüm indi.', 'Şimdi geç', () => { navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); w.postMessage('gec'); }); // düğmeye basılmazsa bir sonraki açılışta gelir
      const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'activated' && !had && installed) toast('Hazır. Artık internetsiz de açılır.'); if (w.state === 'installed' && had) fresh(w); });
      if (reg.waiting && had) fresh(reg.waiting); watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing)); // sürüm, motor yüklenirken inmiş olabilir
    } catch (e) { console.warn('İnternetsiz çalışma kurulamadı', e); }
  };
  const t = setInterval(() => { if ($('load').hidden) { clearInterval(t); start(); } }, 400); // motor indikten sonra: aynı dosya iki kez inmesin
}
navigator.storage?.persist?.().catch(() => {});
