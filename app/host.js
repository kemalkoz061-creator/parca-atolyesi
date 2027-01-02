// host.js — Çekirdeği yükler ve komutları çalıştırır (işçi iş parçacığında ya da gerekirse sayfanın kendisinde)
import * as K from './kernel.js';

const FILE = '../lib/occt.bin', BYTES = 4568968; // dosya boyutu ilerleme çubuğu için
/** Telefon sürümünde dosya sıkıştırılmış gelir; öyleyse aç */
const unpack = async b => (b[0] === 0x1f && b[1] === 0x8b ? new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer() : b.buffer);
export async function load(report) {
  const r = await fetch(new URL(FILE, import.meta.url));
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (!r.body?.getReader) { await K.boot(await unpack(new Uint8Array(await r.arrayBuffer()))); return; }
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; report(Math.min(0.97, got / BYTES)); }
  const all = new Uint8Array(got); let o = 0; for (const p of parts) { all.set(p, o); o += p.length; }
  await K.boot(await unpack(all)); report(1);
}
export const crashed = K.crashed;
export function handle(cmd, a) {
  if (cmd === 'rebuild') return K.rebuild(a.features);
  if (cmd === 'blob') return K.setBlob(a.id, a.data) && true;
  return { hold: () => K.hold(a.key, a.features), keepOnly: () => K.keepOnly(a.keys), asmProject: () => K.asmProject(a.list, a.views), asmClash: () => K.asmClash(a.list), asmStep: () => K.asmSTEP(a.list), asmMeasure: () => K.asmMeasure(a.a, a.b), measure: () => K.measure(a.a, a.b), step: K.toSTEP, stl: K.toSTL, project: () => K.project(a.views) }[cmd]();
}
export const moves = r => { const t = []; const m = r?.model; if (m) t.push(m.pos.buffer, m.nor.buffer, m.idx.buffer, m.line.buffer); if (r instanceof Uint8Array && r.byteLength === r.buffer.byteLength) t.push(r.buffer); return t; };
