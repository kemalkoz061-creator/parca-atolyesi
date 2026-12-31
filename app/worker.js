// worker.js — Ağır hesapları ekranı dondurmadan yapan iş parçacığı
import { load, handle, moves, crashed } from './host.js';
const ready = load(p => postMessage({ load: p }));
ready.then(() => postMessage({ load: 1, ready: true }), e => postMessage({ fail: String(e?.message || e) }));
onmessage = async ({ data: { id, cmd, args } }) => {
  try { await ready; const r = handle(cmd, args); postMessage({ id, r }, moves(r)); } catch (e) { postMessage({ id, err: String(e?.message || e), crash: e?.crash || crashed(e) }); }
};
