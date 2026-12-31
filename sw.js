// sw.js — Programın bütün dosyalarını telefonda saklar; internet olmasa da açılır. SURUM ve DOSYALAR derlemede yazılır.
const V = 'parca-atolyesi-58f26988ad30', FILES = ["./","app/drawing.js","app/engine.js","app/first.json","app/fits.js","app/font.js","app/geom.js","app/guide.js","app/host.js","app/icons.js","app/kernel.js","app/lesson.js","app/lesson.json","app/lessondata.js","app/main.js","app/paper.js","app/phone.js","app/practice.js","app/profile.js","app/samples.js","app/sema.js","app/sketcher.js","app/sketchmodel.js","app/solid.js","app/solver.js","app/store.js","app/ui.js","app/viewer.js","app/worker.js","fonts/barlow-latin-400.woff2","fonts/barlow-latin-500.woff2","fonts/barlow-latin-600.woff2","fonts/barlow-latin-700.woff2","fonts/barlow-latin-ext-400.woff2","fonts/barlow-latin-ext-500.woff2","fonts/barlow-latin-ext-600.woff2","fonts/barlow-latin-ext-700.woff2","fonts/barlow-semi-condensed-latin-500.woff2","fonts/barlow-semi-condensed-latin-600.woff2","fonts/barlow-semi-condensed-latin-ext-500.woff2","fonts/barlow-semi-condensed-latin-ext-600.woff2","icons/icon-180.png","icons/icon-192.png","icons/icon-32.png","icons/icon-512.png","icons/mask-192.png","icons/mask-512.png","lib/occt.bin","lib/occt.js","lib/three.module.min.js","manifest.webmanifest"];
const at = u => new URL(u, self.registration.scope).href;
async function put(c, u) {
  const r = await fetch(at(u), { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status);
  await c.put(at(u), r.redirected ? new Response(await r.blob(), { headers: r.headers }) : r); // yönlendirilmiş yanıt sayfa olarak açılamaz
}
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(async c => { for (let i = 0; i < FILES.length; i += 6) await Promise.all(FILES.slice(i, i + 6).map(u => put(c, u))); })));
self.addEventListener('activate', e => e.waitUntil((async () => { for (const k of await caches.keys()) if (k.startsWith('parca-atolyesi-') && k !== V) await caches.delete(k); await self.clients.claim(); })()));
self.addEventListener('message', e => { if (e.data === 'gec') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET' || !r.url.startsWith(self.registration.scope)) return;
  e.respondWith((async () => { const c = await caches.open(V), hit = await c.match(r.mode === 'navigate' ? at('./') : r, { ignoreSearch: true }); return hit || fetch(r); })());
});
