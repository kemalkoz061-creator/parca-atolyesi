// sw.js — Programın bütün dosyalarını telefonda saklar; internet olmasa da açılır. SURUM ve DOSYALAR derlemede yazılır.
const V = 'parca-atolyesi-8f3e550788a8', FILES = {"./":"464e8387d92808e9","app/asm.js":"806b13cc5153cabe","app/asmpaper.js":"c43c39bc8ef3b827","app/drawing.js":"c9a84cf279557bd0","app/engine.js":"b0afcfff6b17d918","app/first.json":"aa111441846db82e","app/fits.js":"f9cbf42d91241608","app/font.js":"8143a0dca5de852e","app/geom.js":"f96e8cd219686ed5","app/guide.js":"41547745bb6dd356","app/hazir.js":"ee1d40f2a1668ba9","app/home.js":"fd615c668b301ef5","app/host.js":"4fe8cf50fbd3ac0b","app/icons.js":"2632d11b00aa5624","app/kernel.js":"0f16893d328bca73","app/lesson.js":"ef59ff29fa4e0ca2","app/lesson.json":"534cf0accab0d592","app/lessondata.js":"4f5bddbf72b0dc2e","app/main.js":"b38de90be2cecf20","app/mates.js":"934a76120dd305a9","app/ornek.js":"306e15331c9387a4","app/paper.js":"e4d4eac973e08c0d","app/phone.js":"ab91d1a996abed3d","app/practice.js":"8f45debb498cb9c3","app/profile.js":"0aa8784781dc0568","app/samples.js":"d42307e6b4bd10e3","app/sema.js":"db94a610ab358934","app/sketcher.js":"22f67e956cd075eb","app/sketchmodel.js":"0109a5fecfadbc81","app/solid.js":"3d9665dfa34a3bff","app/solver.js":"197d6385b58de324","app/sozluk.js":"61e40953318ee5ae","app/store.js":"d64a279e73ba6aec","app/ui.js":"99b3d008e937c1d2","app/veil.js":"106a6702ed1e3d63","app/viewer.js":"a49b2475370d6f54","app/worker.js":"2afce6077dce645b","app/yatak.json":"ab494e1fe6a758bd","fonts/barlow-latin-400.woff2":"ecda3dececea6918","fonts/barlow-latin-500.woff2":"2bb52fb4fc06f72b","fonts/barlow-latin-600.woff2":"87bea23eaaaeb69e","fonts/barlow-latin-700.woff2":"988f33884418f5bf","fonts/barlow-latin-ext-400.woff2":"e3e71cb865bb5da7","fonts/barlow-latin-ext-500.woff2":"e0fa23d661d59935","fonts/barlow-latin-ext-600.woff2":"f21603eb295aff16","fonts/barlow-latin-ext-700.woff2":"4d9140023b113919","fonts/barlow-semi-condensed-latin-500.woff2":"8f2a870811f1f343","fonts/barlow-semi-condensed-latin-600.woff2":"45e423d6c56a508c","fonts/barlow-semi-condensed-latin-ext-500.woff2":"a9f3bf2a7ebc74bb","fonts/barlow-semi-condensed-latin-ext-600.woff2":"d33dde0c505cc0c1","icons/icon-180.png":"e495beb61f090443","icons/icon-192.png":"db8aefbf0ea12756","icons/icon-32.png":"7e06a4a0dee6b712","icons/icon-512.png":"91c3f0a2728ffba9","icons/mask-192.png":"33f1a5ca1f974c37","icons/mask-512.png":"2a8774858f78d998","lib/occt.bin":"bd190e7071d3754e","lib/occt.js":"f1fd45b0b2110f61","lib/three.module.min.js":"08fd7545d13d2c7f","manifest.webmanifest":"ba212e9de98df011"}; // {yol: içeriğin SHA-256 özetinin başı}
const at = u => new URL(u, self.registration.scope).href;
const sum = async b => [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].slice(0, 8).map(v => v.toString(16).padStart(2, '0')).join('');
/** Değişmeyen dosyayı eldeki sürümden kopyalar, yalnızca değişeni indirir; içeriği tutmayan dosyayı kabul etmez */
async function put(c, u, old) {
  for (const o of old) { const hit = await o.match(at(u)); if (hit && await sum(await hit.clone().arrayBuffer()) === FILES[u]) { await c.put(at(u), hit); return; } }
  for (const cache of ['no-cache', 'reload']) {
    const r = await fetch(at(u), { cache }); if (!r.ok) throw new Error(u + ' ' + r.status); const b = await r.arrayBuffer();
    if (await sum(b) === FILES[u]) { const h = new Headers(r.headers); h.delete('content-encoding'); h.delete('content-length'); await c.put(at(u), new Response(b, { headers: h })); return; }
  }
  throw new Error(u + ' henüz yenilenmemiş'); // sunucu dosyaları sırayla yeniliyor olabilir; sonraki denemede alınır
}
const tell = async m => { for (const c of await self.clients.matchAll({ includeUncontrolled: true })) c.postMessage(m); };
self.addEventListener('install', e => e.waitUntil((async () => {
  const names = (await caches.keys()).filter(k => k.startsWith('parca-atolyesi-') && k !== V), old = await Promise.all(names.map(k => caches.open(k))), c = await caches.open(V), L = Object.keys(FILES); let n = 0;
  for (let i = 0; i < L.length; i += 6) { await Promise.all(L.slice(i, i + 6).map(u => put(c, u, old))); n += 6; tell({ inen: Math.min(1, n / L.length) }); }
})()));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('parca-atolyesi-') && k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'gec') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => { const c = await caches.open(V), hit = await c.match(r.mode === 'navigate' ? at('./') : r, { ignoreSearch: true }); return hit || fetch(r); })());
});
