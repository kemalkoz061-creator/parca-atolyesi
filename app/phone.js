// phone.js — Telefona kurulan sürüme özel işler: kurulum kartı, internetsiz çalışma, dosya paylaşma, klavye, kaldığı yerden sürme
// Bu dosya main.js'ten önce yüklenir.
import { ext, $, esc, icon, act, toast, dialog, closeDialog } from './ui.js';

const ua = navigator.userAgent, touch = matchMedia('(pointer:coarse)').matches, root = document.documentElement;
const iPhone = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
const installed = navigator.standalone === true || ['standalone', 'fullscreen', 'minimal-ui', 'window-controls-overlay'].some(m => matchMedia(`(display-mode:${m})`).matches);

/* ---------- kaldığı yerden sürme: telefon arka plandaki uygulamayı kapatınca yarım çizim kaybolmasın ---------- */
const OPEN = 'parca-atolyesi/open'; let snap;
const keep = () => { try { const s = snap?.(); if (s?.part && (s.part.own || s.sk || s.cmd)) localStorage.setItem(OPEN, JSON.stringify({ at: Date.now(), ...s })); else localStorage.removeItem(OPEN); } catch { /* yer yoksa son kayıt açılır */ } };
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
const IOS = [['share', 'Safari’de <b>Paylaş</b>’a dokun. Göremiyorsan önce adres çubuğundaki sayfa menüsüne dokun, Paylaş onun içinde.'], ['down', 'Listeyi aşağı kaydır, <b>Ana Ekrana Ekle</b>’yi seç.'], ['check', '<b>Ekle</b>’ye dokun. <b>Web Uygulaması Olarak Aç</b> yazıyorsa açık kalsın.'], ['phone', 'Ana ekrandaki simgesinden aç. İlk açılışta internetin açık olsun, sonra internetsiz de çalışır.']];
const AND = [['menu', 'Chrome’da sağ üstteki üç noktaya dokun.'], ['down', '<b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>’yi seç.'], ['phone', '<b>Yükle</b>’ye dokun, sonra ana ekrandaki simgesinden aç.']];
const PC = [['menu', 'Chrome ya da Edge’de aç.'], ['down', 'Adres çubuğunun sağındaki yükleme simgesine tıkla.'], ['check', '<b>Yükle</b>’yi seç.']];
function install() {
  const steps = iPhone ? IOS : android ? AND : PC, where = touch ? 'Telefona' : 'Bilgisayara';
  const d = dialog(`${where} kur`, `<p>Program kendi simgesiyle açılsın, tam ekran ve internetsiz çalışsın.</p>${ask ? `<div class="acts">${act('ok', 'phone', `${where} kur`, 'main')}${act('_x', '', 'Önce burada dene')}</div>` : `<ol class="how">${steps.map(([i, t]) => `<li>${icon(i)}<span>${t}</span></li>`).join('')}</ol><div class="acts">${act('_x', '', 'Önce burada dene')}</div>`}`, {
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
      const watch = w => w?.addEventListener('statechange', () => { if (w.state === 'activated' && !had && installed) toast('Hazır. Artık internetsiz de açılır.'); if (w.state === 'installed' && had) toast('Yeni sürüm indi. Uygulamayı kapatıp açınca gelir.'); });
      watch(reg.installing); reg.addEventListener('updatefound', () => watch(reg.installing));
    } catch (e) { console.warn('İnternetsiz çalışma kurulamadı', e); }
  };
  const t = setInterval(() => { if ($('load').hidden) { clearInterval(t); start(); } }, 400); // motor indikten sonra: aynı dosya iki kez inmesin
}
navigator.storage?.persist?.().catch(() => {});
