// practice.js — Okuma çalışmaları: her seferinde yeni bir parça, resim ve soru üretir. Çıkan soru dersin bir adımıyla aynı biçimdedir:
// { kind, items: şema öğeleri, step: { q, pics | o | tap, yes, no, f, after } }. after: doğru cevaptan sonra gösterilecekler.
import { P, I, pa, L, ci, tx, T, tip, go, dh, dv, ld, at, thumb, RAD } from './sema.js';
import { solid, faces, mesh, lathe, view, drawing, outline, picture, legible, sound, sign, VIEW, POSE } from './solid.js';

let rnd = Math.random; export const seedWith = f => { rnd = f; }; // sınamada aynı sorular çıksın diye
const pick = a => a[Math.floor(rnd() * a.length)], mix = a => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; }, range = (a, b, s = 5) => a + s * Math.floor(rnd() * ((b - a) / s + 1));
const num = (v, d = 3) => String(+v.toFixed(d)).replace('.', ','), fix = (v, d) => v.toFixed(d).replace('.', ','), low = t => t.toLocaleLowerCase('tr'), cap = t => t[0].toLocaleUpperCase('tr') + t.slice(1);
export const TINT = { on: '#3d55e0', ust: '#0f8f86', sol: '#c2412d' }, HOT = '#e8450c';
const LOOK = { on: { yaw: 0, pitch: 0 }, ust: { yaw: 0, pitch: 90 }, sol: { yaw: -90, pitch: 0 } };

/* ================= rastgele parça ================= */
const CUT = { // ad, [x0, x1, y0, y1, z0, z1]
  basSol: ['basamak', (W, H, D) => [0, range(20, 35), range(15, H - 15), H, 0, D]], basSag: ['basamak', (W, H, D) => [W - range(20, 35), W, range(15, H - 15), H, 0, D]], basOn: ['basamak', (W, H, D) => [0, W, range(15, H - 15), H, D - pick([15, 20]), D]],
  kanalX: ['kanal', (W, H, D) => { const w = pick([10, 15]), a = pick([10, 15, (D - w) / 2]); return [0, W, range(15, H - 10), H, a, a + w]; }], kanalZ: ['kanal', (W, H, D) => { const w = pick([15, 20]), a = pick([15, 20, 25, (W - w) / 2]); return [a, a + w, range(15, H - 10), H, 0, D]; }],
  koseSol: ['köşe boşluğu', (W, H, D) => [0, range(15, 25), 0, H, D - range(15, 20), D]], koseSag: ['köşe boşluğu', (W, H, D) => [W - range(15, 25), W, 0, H, D - range(15, 20), D]],
  olukOn: ['oluk', (W, H, D) => { const w = pick([15, 20]), a = pick([15, 20, 25, (W - w) / 2]); return [a, a + w, 0, H, D - 15, D]; }], olukSol: ['oluk', (W, H, D) => { const w = pick([15, 20]); return [0, 15, 0, H, (D - w) / 2, (D + w) / 2]; }],
};
const make = p => { const s = solid({ size: p.size, cuts: p.cuts.map(c => c.box), holes: p.holes }); s.p = p; return s; };
/** Delik tek bir düz yüzün içinde mi, malzemeyi boydan boya mı geçiyor */
function holeFits(s) { return s.holes.every(h => { const n = { 0: 'sol', 1: 'ust', 2: 'on' }[h.ax], v = view(s, n), [u, w] = h.ax === 1 ? h.c : h.ax === 2 ? [h.c[0], v.h - h.c[1]] : [h.c[1], v.h - h.c[0]], R = h.r + 3; return h.whole && v.regions.some(r => r.loops.length === 1 && r.loops[0].length === 4 && u - R >= Math.min(...r.loops[0].map(q => q[0])) - 1e-6 && u + R <= Math.max(...r.loops[0].map(q => q[0])) + 1e-6 && w - R >= Math.min(...r.loops[0].map(q => q[1])) - 1e-6 && w + R <= Math.max(...r.loops[0].map(q => q[1])) + 1e-6); }); }
const good = s => sound(s) && holeFits(s) && legible(s);
export function part(n = 2, hole = rnd() < 0.45) {
  for (let t = 0; t < 400; t++) {
    const size = [pick([60, 70, 80]), pick([40, 45, 50]), pick([40, 45, 50])], p = { size, cuts: mix(Object.keys(CUT)).slice(0, n).map(k => ({ k, ad: CUT[k][0], box: CUT[k][1](...size) })), holes: [] }; let s = make(p); if (!sound(s) || !legible(s)) continue;
    if (hole) { const c = mix(['on', 'ust', 'sol']).flatMap(k => view(s, k).regions.filter(r => r.loops.length === 1 && r.loops[0].length === 4).map(r => { const X = r.loops[0].map(q => q[0]), Y = r.loops[0].map(q => q[1]), w = Math.max(...X) - Math.min(...X), h = Math.max(...Y) - Math.min(...Y); return { k, w, h, u: (Math.max(...X) + Math.min(...X)) / 2, v: (Math.max(...Y) + Math.min(...Y)) / 2 }; }).filter(q => Math.min(q.w, q.h) >= 15))[0]; if (!c) continue; const r = Math.min(7, Math.floor(Math.min(c.w, c.h) / 2 - 3)), H = size[1]; p.holes = [c.k === 'ust' ? { ax: 1, c: [c.u, c.v], r } : c.k === 'on' ? { ax: 2, c: [c.u, H - c.v], r } : { ax: 0, c: [H - c.v, c.u], r }]; s = make(p); if (!good(s)) continue; }
    return s;
  }
  return make({ size: [60, 45, 40], cuts: [{ k: 'basSol', ad: 'basamak', box: [0, 30, 20, 45, 0, 40] }], holes: [] });
}
/** Aynı parçanın birer yeri değişmiş benzerleri: yanlış şıklar ve nedenleri */
function twins(s) {
  const { size: [W, H, D], cuts, holes } = s.p, out = [], add = (cuts2, holes2, why) => { const q = make({ size: s.p.size, cuts: cuts2, holes: holes2 }); if (sound(q) && holeFits(q)) out.push({ s: q, why }); }, swap = (i, c) => cuts.map((x, j) => (j === i ? c : x));
  cuts.forEach((c, i) => {
    const [a, b, y, Y, z, Z] = c.box; if (a > 0 || b < W) add(swap(i, { ...c, box: [W - b, W - a, y, Y, z, Z] }), holes, `Burada ${c.ad} ters tarafta.`);
    if (y > 0) for (const d of [10, -10]) if (y + d >= 10 && y + d <= H - 5) add(swap(i, { ...c, box: [a, b, y + d, Y, z, Z] }), holes, `Burada ${c.ad} daha ${d > 0 ? 'sığ' : 'derin'}.`);
    if (cuts.length > 1) add(cuts.filter(x => x !== c), holes, `Burada ${c.ad} eksik.`); if (c.k === 'kanalX' || c.k === 'kanalZ') { const k = c.k === 'kanalX' ? 'kanalZ' : 'kanalX', w = k === 'kanalX' ? [0, W, y, H, (D - 15) / 2, (D + 15) / 2] : [(W - 15) / 2, (W + 15) / 2, y, H, 0, D]; add(swap(i, { k, ad: 'kanal', box: w }), holes, 'Burada kanal öbür yöne gidiyor.'); }
    if (c.k === 'basOn') add(swap(i, { k: 'basSol', ad: 'basamak', box: [0, 25, y, H, 0, D] }), holes, 'Burada basamak önde değil, solda.'); if (c.k === 'basSol') add(swap(i, { k: 'basOn', ad: 'basamak', box: [0, W, y, H, D - 15, D] }), holes, 'Burada basamak solda değil, önde.');
  });
  const k = pick(Object.keys(CUT).filter(q => !cuts.some(c => c.k === q))), x = { k, ad: CUT[k][0], box: CUT[k][1](W, H, D) }; add([...cuts, x], holes, `Burada fazladan bir ${x.ad} var.`); if (holes.length) add(cuts, [], 'Burada delik yok.');
  return mix(out);
}

/* ================= küçük resimler ve yerleşim ================= */
const viewPic = v => { const k = Math.min(100 / v.w, 80 / v.h); return thumb([drawing(v, 60 - v.w * k / 2, 50 - v.h * k / 2, k, 1)]); };
const isoBox = ([W, H, D]) => { const a = -POSE.yaw * RAD, b = POSE.pitch * RAD; return [W * Math.cos(a) + D * Math.sin(a), H * Math.cos(b) + (W * Math.sin(a) + D * Math.cos(a)) * Math.sin(b)]; }, isoFit = (size, w, h) => { const [a, b] = isoBox(size); return Math.min(w / a, h / b); };
const partPic = s => thumb([picture(s, { x: 60, y: 50, s: isoFit(s.size, 114, 94) })]);
let tri; export const useTriangles = f => { tri = f; };
const pose = (s, x, y, w, h, o = {}) => ({ m: (s.M ||= mesh(s, tri)), ...POSE, t: s.size.map(v => v / 2), x, y, s: isoFit(s.size, w, h), free: 1, ...o });
const sides = s => { const F = faces(s), of = (ax, sg) => F.map((f, i) => [f, i]).filter(([f]) => f.ax === ax && f.sg === sg).map(q => q[1]); return [[of(2, 1), TINT.on, 0.62], [of(1, 1), TINT.ust, 0.62], [of(0, -1), TINT.sol, 0.62]]; };
const tinted = (v, X, Y, k) => `<path class="tint" style="fill:${TINT[v.name]}" d="${v.regions.map(r => outline(r, X, Y, k)).join('')}"/>` + drawing(v, X, Y, k);
const title = (id, n, x, y) => T(id, x, y, VIEW[n][0], 'n');
/** Şıkları karıştırır; hepsi birbirinden farklı görünsün */
const options = (right, wrong) => mix([right, ...wrong]);
/** Üst üste aynı görünüş sorulmasın */
let lastView = ''; const nextView = (list = ['on', 'ust', 'sol']) => pick(list.filter(k => k !== lastView));
const FROM = { on: 'Mavi tarafından bak. Bu parçanın ön görünüşü hangisi?', ust: 'Yeşil tarafından, yani üstten bak. Üst görünüşü hangisi?', sol: 'Kırmızı tarafından, yani soldan bak. Sol yan görünüşü hangisi?' };

/* ================= görünüş soruları ================= */
/** Üç boyutlu parça → doğru görünüş */
function whichView(lv) {
  for (;;) {
    const s = part(lv), n = nextView(), v = view(s, n), key = w => viewPic(w), have = new Set([key(v)]), W = [], add = (w, why) => { const k = key(w); if (W.length < 2 && !have.has(k)) { have.add(k); W.push([k, 'Yanlış görünüş', 0, why]); } }; if (v.vis.length < 5) continue;
    if (v.edge && rnd() < 0.5) add({ ...v, vis: [...v.vis, ...v.hid.slice(0, v.edge)], hid: v.hid.slice(v.edge) }, 'Dış hat doğru ama içteki kenar arkada kalıyor. Kesik çizgi olmalıydı.');
    const T2 = twins(s); for (const t of T2.slice(0, 1)) add(view(t.s, n), t.why); const o = pick(['on', 'ust', 'sol'].filter(q => q !== n)); add(view(s, o), `Bu, aynı parçanın ${low(VIEW[o][0])}ü.`); for (const t of T2.slice(1)) add(view(t.s, n), t.why); if (W.length < 2) continue;
    lastView = n; const f = pose(s, 200, 185, 290, 260, { paint: sides(s) }); return { kind: 'gor', items: [], step: { q: FROM[n], f, pics: options([key(v), `Doğru ${low(VIEW[n][0])}`, 1, `Doğru. ${n === 'on' ? 'Önden' : n === 'ust' ? 'Üstten' : 'Soldan'} bakınca tam bunu görürsün.`], W), after: { f: { ...f, ...LOOK[n] } } } };
  }
}
/** Üç görünüş → doğru parça */
function whichPart(lv) {
  for (;;) {
    const s = part(lv), key = partPic(s), have = new Set([key]), sg = new Set([sign(s)]), W = []; for (const t of twins(s)) { const k = legible(t.s) && partPic(t.s), g = sign(t.s); if (!k || have.has(k) || sg.has(g)) continue; have.add(k); sg.add(g); W.push([k, 'Yanlış parça', 0, t.why]); if (W.length === 2) break; } if (W.length < 2) continue;
    const [A, B, C] = ['on', 'ust', 'sol'].map(n => view(s, n)), G = 22, k = Math.min(330 / (A.w + C.w + G / 2.2), 290 / (A.h + B.h + G / 2.2)), g = 24, w = (A.w + C.w) * k + g, h = (A.h + B.h) * k + g, X = 200 - w / 2, Y = 190 - h / 2 + 4, cx = X + A.w * k + g;
    return { kind: 'gor', items: at(0, 9, I('A', tinted(A, X, Y, k)), I('B', tinted(B, X, Y + A.h * k + g, k)), I('C', tinted(C, cx, Y, k)), title('tA', 'on', X + A.w * k / 2, Y - 9), title('tB', 'ust', X + A.w * k / 2, Y + h + 19), title('tC', 'sol', cx + C.w * k / 2, Y - 9)),
      step: { q: 'Bu üç görünüş hangi parçanın?', pics: options([key, 'Doğru parça', 1, 'Doğru. Üç görünüş de bu parçayla uyuşuyor.'], W), after: { f: pose(s, cx + C.w * k / 2, Y + A.h * k + g + B.h * k / 2 + 6, C.w * k + 14, B.h * k, { paint: sides(s) }) } } };
  }
}
const FAR = { on: ['daha geride', 'daha önde'], ust: ['daha alçakta', 'daha yüksekte'], sol: ['daha sağda', 'daha solda'] };
const regionItems = (v, X, Y, k) => v.regions.map((r, i) => I('r' + i, `<path class="reg" fill-rule="evenodd" d="${outline(r, X, Y, k)}"/>`, { tap: 'r' + i, name: `${i + 1}. yüz` }));
const wrongRegion = (v, r) => id => { const q = v.regions[+id.slice(1)], d = v.name === 'sol' ? r.lv - q.lv : q.lv - r.lv; return d ? `O değil. Dokunduğun yer turuncu yüzden ${FAR[v.name][d > 0 ? 1 : 0]}.` : 'O değil. Aynı hizada ama başka bir yüz.'; };
/** Turuncu yüz → görünüşte yerine dokun */
function findFace(lv) {
  for (;;) {
    const s = part(lv), n = nextView(), v = view(s, n), F = faces(s); if (v.regions.length < 2) continue; const k = Math.min(270 / v.w, 142 / v.h), big = r => { const X = r.loops[0].map(p => p[0]), Y = r.loops[0].map(p => p[1]); return Math.min(Math.max(...X) - Math.min(...X), Math.max(...Y) - Math.min(...Y)) * k > 20; }; if (!v.regions.every(big)) continue;
    const ok = v.regions.map((r, i) => i).filter(i => v.regions[i].face >= 0 && F[v.regions[i].face].seen > 0.45); if (!ok.length) continue; lastView = n; const i = pick(ok), r = v.regions[i], X = 200 - v.w * k / 2, Y = 226;
    return { kind: 'gor', items: at(0, 9, title('t', n, 200, 214), ...regionItems(v, X, Y, k), I('v', drawing(v, X, Y, k))), step: { q: `Turuncu yüz ${low(VIEW[n][0])}te nerede? Üstüne dokun.`, tap: 'r' + i, yes: 'Doğru. Bu yüz tam orada görünür.', no: wrongRegion(v, r), f: pose(s, 200, 98, 230, 172, { paint: [[[r.face], HOT, 0.9]] }), after: { f: pose(s, 200, 98, 230, 172, { ...LOOK[n], s: Math.min(k, 172 / v.h, 230 / v.w), paint: [[[r.face], HOT, 0.9]] }) } } };
  }
}
/** Ön görünüşteki çizgi → öbür görünüşte hangi yüz */
function traceLine(lv) {
  for (;;) {
    const s = part(lv), n = pick(['ust', 'ust', 'sol']), v = view(s, n), A = view(s, 'on'), i0 = n === 'ust' ? 0 : 1, ext = r => { const q = r.loops[0].map(p => p[i0]); return [Math.min(...q), Math.max(...q)]; }; if (v.regions.length < 3) continue;
    const c = v.regions.map((r, i) => ({ r, i, e: ext(r) })).filter(({ r, i, e }) => r.face >= 0 && r.loops.length === 1 && e[1] - e[0] >= 14 && !v.regions.some((q, j) => { const f = ext(q); return j !== i && q.lv === r.lv && f[0] < e[1] && f[1] > e[0]; }));
    const lines = ({ r, e }) => { const t = n === 'ust' ? A.h - r.lv : r.lv, on = l => l.filter(q => (n === 'ust' ? q[1] === q[3] && q[1] === t && q[0] <= e[0] && q[2] >= e[1] : q[0] === q[2] && q[0] === t && q[1] <= e[0] && q[3] >= e[1])).length; return on(A.vis) ? 1 : on(A.hid.slice(0, A.edge)) ? 2 : 0; }; const ok = c.filter(q => lines(q) && !(q.r.lv === (n === 'ust' ? s.size[1] : 0) && q.e[1] - q.e[0] === (n === 'ust' ? s.size[0] : s.size[1]))); if (!ok.length) continue;
    const q = pick(ok), dash = lines(q) === 2, [a, b] = q.e, g = 30, up = n === 'ust', k = up ? Math.min(215 / A.w, 285 / (A.h + v.h + 12)) : Math.min(345 / (A.w + v.w + 12), 150 / A.h), X = up ? 28 : 200 - ((A.w + v.w) * k + g) / 2, Y = up ? 200 - ((A.h + v.h) * k + g) / 2 : 52, X2 = up ? X : X + A.w * k + g, Y2 = up ? Y + A.h * k + g : Y; if (Math.min(...v.regions.map(r => { const p = r.loops[0].map(z => z[0]), y = r.loops[0].map(z => z[1]); return Math.min(Math.max(...p) - Math.min(...p), Math.max(...y) - Math.min(...y)); })) * k < 20) continue;
    const t = up ? A.h - q.r.lv : q.r.lv, l = up ? [[X + a * k, Y + t * k], [X + b * k, Y + t * k]] : [[X + t * k, Y + a * k], [X + t * k, Y + b * k]], far = q.r.loops[0].map(p => p[1 - i0]), near = Math.min(...far) * k, iz = l.map(p => P([p, up ? [p[0], Y2 + near] : [X2 + near, p[1]]])).join('');
    return { kind: 'gor', items: [...at(0, 9, title('tA', 'on', X + A.w * k / 2, Y - 9), title('tB', n, X2 + v.w * k / 2, up ? Y2 + v.h * k + 19 : Y2 - 9), ...regionItems(v, X2, Y2, k), I('v', drawing(v, X2, Y2, k)), I('A', drawing(A, X, Y, k)), I('l', `<path class="hotl${dash ? ' dash' : ''}" d="${P(l)}"/>`)), ...at(98, 99, I('iz', pa(iz, 'k')))],
      step: { q: `Ön görünüşteki turuncu çizgi aslında ${up ? 'üstten' : 'soldan'} görünen bir yüz. ${VIEW[n][0]}te hangisi? Dokun.`, tap: 'r' + q.i, yes: `Doğru. Çizginin iki ucundan ${up ? 'aşağı in' : 'sağa git'}, bu yüzün kenarlarına gelirsin.`, no: wrongRegion(v, q.r), after: { show: ['iz'], f: pose(s, up ? 322 : 200, up ? 200 : 290, up ? 130 : 210, up ? 150 : 165, { paint: [[[q.r.face], HOT, 0.9]] }) } } };
  }
}

/* ================= ölçü soruları ================= */
const choose = (right, wrong, why, unit = '') => { const seen = new Set([right]), W = wrong.filter(([v]) => v > 0 && !seen.has(v) && seen.add(v)).slice(0, 2); for (let d = 5; W.length < 2; d += 5) if (!seen.has(right + d)) { seen.add(right + d); W.push([right + d, 'Bu sayı resimde yok. Ölçülere bir daha bak.']); } return mix([[right, why, 1], ...W.map(([v, t]) => [v, t, 0])]).map(([v, t, ok]) => [num(v) + unit, ok, t]); };
function block(lv) { // basamaklı blok: önden ve üstten iki görünüş
  const W = range(60, 90), H = range(35, 50), D = range(35, 50), a = range(25, W - 30), b = range(15, H - 15), d = pick([8, 10, 12, 14]), slot = lv > 1 && rnd() < 0.6, w = pick([10, 15]), y = H - pick([5, 10]), p = Math.round(a / 2), s = solid({ size: [W, H, D], cuts: [[0, a, b, H, 0, D], ...(slot ? [[a, W, y, H, (D - w) / 2, (D + w) / 2]] : [])], holes: [{ ax: 1, c: [p, D / 2], r: d / 2 }] });
  const k = Math.min(150 / W, 215 / (H + D)), X = 84, Y = 50, A = view(s, 'on'), B = view(s, 'ust'), x = v => X + v * k, yb = Y + H * k, Yt = yb + 62, yt = Yt + D * k;
  const items = at(0, 9, I('A', drawing(A, X, Y, k)), I('B', drawing(B, X, Yt, k)), dh('W', x(0), x(W), yb + 26, [yb, yb], num(W)), dv('H', Y, yb, X - 46, [x(a), X], num(H)), dv('b', yb - b * k, yb, X - 20, [X, X], num(b)), dh('a', x(0), x(a), Y - 16, [yb - b * k, Y], num(a)), dv('D', Yt, yt, X - 20, [X, X], num(D)), dh('p', x(0), x(p), yt + 24, [yt, Yt + D * k / 2], num(p)), ld('d', [x(p) + d / 2 * k * 0.7, Yt + D * k / 2 - d / 2 * k * 0.7], [x(p) + 22, Yt - 9], 'Ø' + d, 36), slot ? dv('w', Yt + (D - w) / 2 * k, Yt + (D + w) / 2 * k, x(W) + 22, [x(W), x(W)], num(w)) : []);
  const Q = [
    ['Parçanın toplam yüksekliği kaç mm?', H, [[b, `${b}, soldaki alçak kısmın yüksekliği.`], [W, `${W} yatay ölçü, yani genişlik.`]], 'Doğru. En dıştaki dikey ölçü toplam yüksekliktir.', ['H']],
    ['Soldaki alçak kısmın yüksekliği kaç mm?', b, [[H, `${H} toplam yükseklik.`], [a, `${a}, alçak kısmın genişliği.`]], 'Doğru. İçteki kısa dikey ölçü basamağa kadar olan yüksekliktir.', ['b']],
    ['Sağdaki yüksek kısmın genişliği kaç mm?', W - a, [[a, `${a}, soldaki alçak kısmın genişliği.`], [W, `${W} parçanın tamamı.`]], `Doğru. Resimde yazmaz, sen çıkarırsın: ${W} eksi ${a}, ${W - a} eder.`, ['W', 'a']],
    ['Basamak alçak yerden kaç mm yukarı çıkıyor?', H - b, [[b, `${b}, alçak kısmın yerden yüksekliği.`], [H, `${H} yerden en tepeye kadar.`]], `Doğru. ${H} eksi ${b}, ${H - b} eder.`, ['H', 'b']],
    ['Deliğin çapı kaç mm?', d, [[p, `${p}, deliğin yeri. Çapın başında Ø olur.`], [d / 2, `${num(d / 2)} yarıçapı. Ø çap demektir.`]], 'Doğru. Ø işaretinin yanındaki sayı çaptır.', ['d']],
    ['Deliğin ortası sol kenardan kaç mm içeride?', p, [[a, `${a}, basamağın bittiği yer.`], [d, `${d}, deliğin çapı.`]], 'Doğru. Yer ölçüsü kenardan deliğin ortasına kadar verilir.', ['p']],
    ['Bu deliğin yarıçapı kaç mm?', d / 2, [[d, `${d} çapı. Yarıçap onun yarısı.`], [d * 2, 'Yarıçap çapın iki katı değil, yarısıdır.']], `Doğru. Çap ${d}, yarısı ${num(d / 2)}.`, ['d']],
    ['Parçanın önden arkaya derinliği kaç mm?', D, [[W, `${W} soldan sağa genişlik.`], [H, `${H} yükseklik.`]], 'Doğru. Derinlik üst görünüşten okunur.', ['D']],
    ...(slot ? [['Sağdaki kanalın genişliği kaç mm?', w, [[D, `${D} parçanın toplam derinliği.`], [d, `${d}, deliğin çapı.`]], 'Doğru. Kanalın iki kenarı arası üst görünüşte yazıyor.', ['w']], ['Kanalın bir yanında kalan duvar kaç mm kalın?', (D - w) / 2, [[w, `${w}, kanalın kendi genişliği.`], [D - w, `${D - w}, iki duvarın toplamı.`]], `Doğru. ${D} eksi ${w}, kalan ${D - w}. İki duvara bölünce ${num((D - w) / 2)}.`, ['D', 'w']]] : []),
  ], [q, r, wr, why, hot] = pick(Q);
  return { kind: 'olc', items, step: { q, o: choose(r, wr, why), f: pose(s, 325, 195, 126, 150), after: { hot } } };
}
function plate() { // dört delikli plaka
  const W = range(70, 100), D = range(50, 60), t = pick([10, 12, 15]), d = pick([6, 8, 9, 11]), e = pick([12, 15, 18]), f = pick([10, 12, 15]), sx = W - e - pick([15, 20, 25]), sy = D - 2 * f, s = solid({ size: [W, t, D], holes: [[e, f], [e + sx, f], [e, f + sy], [e + sx, f + sy]].map(c => ({ ax: 1, c, r: d / 2 })) }), k = Math.min(195 / W, 125 / D), X = 74, Y = 62, yb = Y + t * k, Yt = yb + 64, x = v => X + v * k, z = v => Yt + v * k, m = W - e - sx;
  const items = at(0, 9, I('A', drawing(view(s, 'on'), X, Y, k)), I('B', drawing(view(s, 'ust'), X, Yt, k)), dv('t', Y, yb, X - 20, [X, X], num(t)), dh('W', x(0), x(W), yb + 26, [yb, yb], num(W)), dv('D', z(0), z(D), X - 22, [X, X], num(D)), dh('e', x(0), x(e), z(D) + 24, [z(D), z(f + sy)], num(e)), dh('s', x(e), x(e + sx), z(D) + 24, [z(f + sy), z(f + sy)], num(sx)), dv('g', z(f), z(f + sy), x(W) + 24, [x(e + sx), x(e + sx)], num(sy)), ld('d', [x(e + sx) + d / 2 * k * 0.7, z(f) - d / 2 * k * 0.7], [x(e + sx) + 22, Yt - 10], '4×Ø' + d, 48));
  const Q = [
    ['Plakada bu delikten kaç tane var?', 4, [[d, `${d}, deliğin çapı.`], [1, 'Resimde bir kez yazar ama başındaki 4× adedi söyler.']], `Doğru. 4×Ø${d}, çapı ${d} olan dört delik demek.`, ['d']],
    ['Plakanın kalınlığı kaç mm?', t, [[D, `${D}, önden arkaya derinlik.`], [e, `${e}, deliğin kenardan uzaklığı.`]], 'Doğru. Kalınlık ön görünüşte yazıyor.', ['t']],
    ['Soldaki ve sağdaki deliğin ortaları arası kaç mm?', sx, [[W, `${W} plakanın toplam genişliği.`], [e, `${e}, soldaki deliğin kenardan uzaklığı.`]], 'Doğru. Delik arası her zaman ortadan ortaya ölçülür.', ['s']],
    ['Sağdaki deliklerin ortası sağ kenardan kaç mm içeride?', m, [[e, `${e} sol taraftaki uzaklık. Sağdaki farklı.`], [W - sx, 'Soldaki uzaklığı da çıkarman gerekiyor.']], `Doğru. ${W} eksi ${e} eksi ${sx}, ${m} eder.`, ['W', 'e', 's']],
    ['Deliklerin çapı kaç mm?', d, [[4, '4 delik sayısı, çapı değil.'], [d / 2, `${num(d / 2)} yarıçapı olurdu.`]], 'Doğru. Ø işaretinden sonraki sayı çaptır.', ['d']],
    ['Öndeki ve arkadaki deliğin ortaları arası kaç mm?', sy, [[D, `${D} plakanın toplam derinliği.`], [sx, `${sx} soldan sağa delik arası.`]], 'Doğru. Bu yöndeki aralık sağdaki dikey ölçüde yazıyor.', ['g']],
  ], [q, r, wr, why, hot] = pick(Q); return { kind: 'olc', items, step: { q, o: choose(r, wr, why), f: pose(s, 338, 74, 104, 90), after: { hot } } };
}
function shaft() { // kademeli mil, tek görünüş
  const d2 = range(35, 50), d1 = range(20, d2 - 10), d3 = pick([15, 20, 25, 30].filter(v => v < d2 - 4 && v !== d1)), l1 = range(20, 35), l2 = range(30, 50), l3 = pick([20, 25, 30, 35].filter(v => v !== l1)), Lg = l1 + l2 + l3, k = Math.min(290 / Lg, 118 / d2), X = 200 - Lg * k / 2, y = 232, R = [[0, l1, d1], [l1, l1 + l2, d2], [l1 + l2, Lg, d3]], x = v => X + v * k, yb = y + d2 * k / 2;
  const box = ([a, b, d]) => P([[x(a), y - d * k / 2], [x(b), y - d * k / 2], [x(b), y + d * k / 2], [x(a), y + d * k / 2]]) + 'Z', dia = ([a, b, d], i) => { const m = x(a) + (b - a) * k * 0.62, h = d * k / 2; return I('d' + (i + 1), pa(`M${m} ${y - h}V${y + h}`, 't') + tip(m, y - h, -90) + tip(m, y + h, 90) + tx(m - 5, y, 'Ø' + d, 'd', 'middle', -90)); };
  const items = at(0, 9, I('m', pa(R.map(box).join(''))), I('c', pa(`M${x(0) - 9} ${y}H${x(Lg) + 9}`, 'c')), ...R.map(dia), dh('l1', x(0), x(l1), yb + 26, [y + d1 * k / 2, yb], num(l1)), dh('l2', x(l1), x(l1 + l2), yb + 26, [yb, yb], num(l2)), dh('L', x(0), x(Lg), yb + 52, [y + d1 * k / 2, y + d3 * k / 2], num(Lg)));
  const M = lathe([[0, d1 / 2], [l1, d1 / 2], [l1, d2 / 2], [l1 + l2, d2 / 2], [l1 + l2, d3 / 2], [Lg, d3 / 2]]), Q = [
    ['En sağdaki ince kısmın boyu yazmıyor. Kaç mm?', l3, [[l1, `${l1} soldaki kısmın boyu.`], [Lg - l1, `Ortadaki ${l2} ölçüsünü de çıkarman gerekiyor.`]], `Doğru. ${Lg} eksi ${l1} eksi ${l2}, ${l3} eder.`, ['L', 'l1', 'l2']],
    ['Milin en kalın yerinin çapı kaç mm?', d2, [[d1, `Ø${d1} soldaki uç.`], [Lg, `${Lg} milin toplam boyu.`]], 'Doğru. En büyük Ø en kalın yerdir.', ['d2']],
    [`Ø${d1} olan kısmın boyu kaç mm?`, l1, [[l2, `${l2}, ortadaki kalın kısmın boyu.`], [d1, `${d1} çapı, boyu değil.`]], 'Doğru. Boylar alttaki yatay ölçülerden okunur.', ['d1', 'l1']],
    ['Milin toplam boyu kaç mm?', Lg, [[l1 + l2, `${l1} artı ${l2} eder, son kısım eksik kalır.`], [d2, `Ø${d2} çap, boy değil.`]], 'Doğru. En alttaki uzun ölçü toplam boydur.', ['L']],
    ['Bu mili hangi çubuktan çıkarırsın?', d2 + 5, [[d2 - 5, `Kalın yeri Ø${d2}. Bu çubuk ona yetmez.`], [d1, `Bu, yalnızca soldaki uca yeter.`]], `Doğru. En kalın yer Ø${d2}. Dışı tornalanabilsin diye çubuk biraz kalın olur.`, ['d2'], 'Ø'],
    [`Ortadaki kısım soldaki uçtan tek yanda kaç mm yüksek?`, (d2 - d1) / 2, [[d2 - d1, 'Bu iki yanın toplamı. Tek yan bunun yarısı.'], [d1, `${d1} soldaki ucun çapı.`]], `Doğru. ${d2} eksi ${d1}, ${d2 - d1}. Bu fark iki yana bölünür, ${num((d2 - d1) / 2)} kalır.`, ['d1', 'd2']],
  ], [q, r, wr, why, hot, pre] = pick(Q), o = choose(r, wr, why); return { kind: 'olc', items, step: { q, o: pre ? o.map(z => [pre + z[0], z[1], z[2]]) : o, f: { m: M, yaw: -32, pitch: 24, t: [Lg / 2, 0, 0], x: 200, y: 84, s: Math.min(210 / Lg, 90 / d2) }, after: { hot } } };
}

/* ================= tolerans soruları ================= */
const IT = [[6, 10, 15, 9], [10, 18, 18, 11], [18, 30, 21, 13], [30, 50, 25, 16]]; // ISO 286: çap aralığı, IT7 ve IT6 (mikron)
function tolerance() {
  const kind = pick(['pm', 'pm', 'pm', 'H7', 'h6']), hole = kind === 'H7' || (kind === 'pm' && rnd() < 0.35), D = pick(kind === 'pm' ? [12, 16, 20, 25, 30, 40, 50, 60] : [10, 12, 16, 20, 25, 30, 40, 50]), it = IT.find(q => D > q[0] && D <= q[1]), tol = pick([0.02, 0.05, 0.1, 0.2]), n = kind === 'pm' ? 2 : 3;
  const [lo, hi] = kind === 'H7' ? [D, D + it[2] / 1000] : kind === 'h6' ? [D - it[3] / 1000, D] : [D - tol, D + tol], w = hi - lo, st = 10 ** -n, where = pick(['in', 'in', 'edge', 'low', 'high']), out = () => Math.max(st, Math.round((0.15 + rnd() * 0.7) * w / st) * st), v = +(where === 'in' ? lo + Math.max(st, Math.round((0.15 + rnd() * 0.7) * w / st) * st) : where === 'edge' ? pick([lo, hi]) : where === 'low' ? lo - out() : hi + out()).toFixed(n);
  const st2 = v < lo - 1e-9 ? 'low' : v > hi + 1e-9 ? 'high' : 'in', label = `Ø${D} ${kind === 'pm' ? '±' + num(tol) : kind}`, a = q => 200 + (q - (lo + hi) / 2) / w * 130, A = fix(lo, n), B = fix(hi, n), V = fix(v, n), part2 = hole ? 'delik' : 'mil';
  const why = { in: Math.abs(v - lo) < 1e-9 || Math.abs(v - hi) < 1e-9 ? `Doğru. Sınır ${A} ile ${B} arası. Tam sınırda olan da uygundur.` : `Doğru. Sınır ${A} ile ${B} arası, ${V} bunun içinde.`, low: `Doğru. En az ${A} olmalıydı. ${hole ? 'Delik biraz daha işlenip büyütülebilir.' : 'Mil küçüldüyse geri dönüşü yok, hurdadır.'}`, high: `Doğru. En çok ${B} olabilirdi. ${hole ? 'Delik büyüdüyse geri dönüşü yok, hurdadır.' : 'Fazlası biraz daha işlenip alınabilir.'}` }[st2], no = `En az ${A}, en çok ${B} olabilir. ${V} nereye düşüyor?`;
  const card = (id, x, t, val) => I(id, `<rect class="card" x="${x}" y="52" width="172" height="96" rx="4"/>${tx(x + 86, 78, t, 's')}${tx(x + 86, 122, val, 'b')}`), X = Math.max(34, Math.min(366, a(v)));
  const items = [...at(0, 9, card('k1', 22, 'Resimde yazan', label), card('k2', 206, `Ölçtüğün ${part2}`, V)), ...at(98, 99, I('cz', `<rect class="band" x="${a(lo)}" y="222" width="130" height="44"/>${pa('M26 244H374')}${tx(a(lo), 292, A, 'd')}${tx(a(hi), 292, B, 'd')}${pa(`M${a(lo)} 236V252M${a(hi)} 236V252`, 't')}`), I('im', `<g class="${st2 === 'in' ? 'ok' : 'nok'}"><circle cx="${X}" cy="204" r="12"/>${st2 === 'in' ? pa(`M${X - 5.5} 204l4 4.5 7-8.5`, 'w2') : pa(`M${X - 4.5} 199.5l9 9m0-9l-9 9`, 'w2')}</g>${pa(`M${X} 216V240`, 'k')}${tx(X, 184, V, 'd')}`))];
  const rows = [['Uygun', 'in'], ['Küçük kalmış', 'low'], ['Büyük kalmış', 'high']].map(([t, k]) => [t, k === st2 ? 1 : 0, k === st2 ? why : no]); return { kind: 'tol', items, step: { q: `Bu ${part2} uygun mu?`, o: rows, after: { show: ['cz', 'im'] } } };
}

/* ================= işaret soruları ================= */
const big = (t, y = 120) => I('b', tx(200, y, t, 'h1')), sk = svg => I('s', `<g transform="translate(200 250)">${svg}</g>`), hat = d => `<path class="hatch" d="${d}"/>` + pa(d);
const SIGNS = [
  () => { const d = pick([10, 16, 25, 40]); return ['Ø' + d, sk(ci(0, 0, 58) + pa('M-58 0H58', 't') + tip(-58, 0, 180) + tip(58, 0, 0)), [`Çapı ${d} mm`, `Yarıçapı ${d} mm`, `${d} tane delik`], 'Ø çap demektir, dairenin bir ucundan öbür ucuna.']; },
  () => { const r = pick([3, 5, 8, 10]); return ['R' + r, sk(pa('M-90 -50H20A40 40 0 0 1 60 -10V60') + pa('M20 -10L48.3 -38.3', 't') + tip(48.3, -38.3, -45)), [`${r} mm yarıçapla yuvarlatılmış köşe`, `Çapı ${r} mm olan delik`, `${r} derece eğik kenar`], 'R yarıçaptır. Ortadan kenara kadar ölçülür.']; },
  () => { const m = pick([6, 8, 10, 12, 16]); return ['M' + m, sk(ci(0, 0, 44) + `<path class="t" d="M52 0A52 52 0 1 0 0 52"/>` + pa('M-70 0H70M0 -70V70', 'c')), [`${m}’lik cıvata dişi`, `Çapı ${m} mm düz delik`, `${m} mm derinlik`], 'M metrik diş demektir, sayı cıvatanın çapıdır.']; },
  () => { const c = pick([1, 1.5, 2]); return [`${num(c)}×45°`, sk(pa('M-90 -50H30L60 -20V60') + pa('M30 -50H78M60 -20V-66', 't')), [`${num(c)} mm, 45 derece pah`, `${num(c)} tane 45 mm delik`, `45 mm boyunda kenar`], 'Pah, keskin kenarın eğik kırılmasıdır.']; },
  () => { const n = pick([3, 4, 6]), d = pick([5, 7, 9, 11]); return [`${n}×Ø${d}`, sk(Array.from({ length: n }, (_, i) => ci((i - (n - 1) / 2) * 44, 0, 14)).join('')), [`Çapı ${d} mm olan ${n} delik`, `Çapı ${n} mm olan ${d} delik`, `${n * d} mm çapında bir delik`], 'Çarpının solundaki sayı adettir.']; },
  () => { const d = pick([6, 8, 10]), h = pick([12, 15, 20]); return ['', sk(tx(-52, -98, 'Ø' + d, 'h1') + pa('M4 -124H32M18 -124V-108', 'g') + tip(18, -98, 90, 12) + tx(64, -98, h, 'h1') + hat('M-90 -50H-18V20L0 32L18 20V-50H90V60H-90Z') + pa('M-18 20H18')), [`${h} mm derinliğinde delik`, `Boydan boya delik`, `${h} tane delik`], 'Aşağı oklu işaret derinliği gösterir. Delik öbür yana çıkmaz.', `Çap ${d}, yanında aşağı ok ve ${h} yazıyor. Ne demek?`, 235]; },
  () => [`Ra ${pick(['0,8', '1,6', '3,2', '6,3'])}`, sk(pa('M-34 26L-52 -4M-34 26L2 -40H70M-52 -4H-16', 'g') + pa('M-90 26H40')), ['Yüzeyin ne kadar düzgün olacağı', 'Köşenin yarıçapı', 'Parçanın sertliği'], 'Ra yüzey pürüzünü mikronla söyler. Sayı küçüldükçe yüzey düzgünleşir.'],
  () => { const v = pick([20, 35, 50]); return [`${v} ±0,1`, sk(`<rect class="band" x="-60" y="-20" width="120" height="40"/>` + pa('M-96 0H96') + tx(-60, 44, num(v - 0.1), 'd') + tx(60, 44, num(v + 0.1), 'd')), [`En az ${num(v - 0.1)}, en çok ${num(v + 0.1)}`, `Tam ${v}, hiç şaşmayacak`, `En az ${v}, en çok ${num(v + 0.2)}`], 'Artı eksi, iki yana da izin verilen farktır.']; },
  () => { const d = pick([20, 25, 30]); return [`Ø${d} H7`, sk(hat('M-80 -56H80V-24H-80ZM-80 24H80V56H-80Z') + pa('M-92 0H92', 'c')), ['Toleransı belli bir delik', 'Toleransı belli bir mil', '7 mm derin bir delik'], 'Büyük harf deliği anlatır, küçük harf mili.']; },
  () => { const d = pick([20, 25, 30]); return [`Ø${d} h6`, sk(pa('M-80 -28H60L68 -20V20L60 28H-80Z') + pa('M-92 0H82', 'c')), ['Toleransı belli bir mil', 'Toleransı belli bir delik', '6 mm uzunluğunda bir mil'], 'Küçük harf mili anlatır, büyük harf deliği.']; },
  () => ['Ölçek 1:2', sk(pa('M-90 30V-30H-30V30Z') + pa('M10 50V-60H90V50Z', 'h') + tx(-60, 62, 'kağıtta', 's') + tx(50, 80, 'gerçekte', 's')), ['Kağıttaki çizim gerçeğin yarısı', 'Kağıttaki çizim gerçeğin iki katı', 'İki parçadan biri yapılacak'], 'İlk sayı kağıt, ikinci sayı parçadır. Yazan ölçü yine gerçek ölçüdür.'],
  () => ['', sk(pa('M-90 -60H90V40H-90Z') + `<path class="h" style="stroke-width:3" d="M-30 -60V40M30 -60V40"/>`), ['Arkada kalan, görünmeyen kenar', 'Kesilecek yer', 'Ölçü çizgisi'], 'Kesik çizgi, orada olan ama o yönden görünmeyen kenardır.', 'Bu kesik çizgiler ne anlatır?'],
  () => ['', sk(ci(0, -10, 50) + `<path class="c" style="stroke-width:2.5" d="M-86 -10H86M0 -96V76"/>`), ['Deliğin ya da yuvarlağın ortası', 'Parçanın kırıldığı yer', 'Boyanacak bölge'], 'Uzun kısa giden ince çizgi eksendir. Yer ölçüleri buraya kadar verilir.', 'Uzun kısa giden bu ince çizgiler ne anlatır?'],
  () => ['', sk(hat('M-90 -60H-24V40H-90ZM24 -60H90V40H24Z') + pa('M-24 -60H24M-24 40H24')), ['Kesilen malzeme', 'Boyanacak yüzey', 'Deliğin içi'], 'Kesitte taralı yer malzemedir. Ortadaki taranmamış yer boştur.', 'Eğik çizgilerle taranan yer nedir?'],
  () => ['', sk(pa('M-60 -52V-4M-84 -4H-36', 'g') + `<rect class="g" x="-96" y="-66" width="192" height="76"/>` + pa('M-24 -66V10M48 -66V10', 'g') + tx(12, -20, '0,05', 'b') + tx(72, -20, 'A', 'b')), ['A yüzeyine dik olacak', 'A yüzeyine paralel olacak', 'A yüzeyi kadar düzgün olacak'], 'Ters T diklik işaretidir. 0,05 ne kadar şaşabileceğini, A neye göre ölçüleceğini söyler.', 'Bu kutu ne istiyor?'],
  () => ['', sk(pa('M-78 -4L-54 -52M-58 -4L-34 -52', 'g') + `<rect class="g" x="-96" y="-66" width="192" height="76"/>` + pa('M-24 -66V10M48 -66V10', 'g') + tx(12, -20, '0,02', 'b') + tx(72, -20, 'A', 'b')), ['A yüzeyine paralel olacak', 'A yüzeyine dik olacak', 'İki kez taşlanacak'], 'Yan yana iki eğik çizgi paralellik işaretidir.', 'Bu kutu ne istiyor?'],
];
/** Torbadan çeker: hepsi bir kez çıkmadan aynısı yeniden gelmez */
const bags = {}; const draw = (key, list) => { if (!bags[key]?.length) bags[key] = mix(list); return bags[key].pop(); };
function signs() { const [t, s, [a, b, c], why, q, y] = draw('isa', SIGNS)(); return { kind: 'isa', items: at(0, 9, ...(t ? [big(t)] : []), t ? s : { ...s, svg: s.svg.replace('200 250', '200 ' + (y || 195)) }), step: { q: q || `Resimde ${t} yazıyor. Ne demek?`, o: mix([[a, 1, 'Doğru. ' + why], [b, 0, why], [c, 0, why]]) } }; }

/* ================= sıradaki soru ================= */
export const KINDS = { gor: ['Görünüşler', 'Parçayı gözünde canlandır'], olc: ['Ölçü okuma', 'Resimden doğru sayıyı bul'], tol: ['Tolerans', 'Ölçtüğün parça uygun mu?'], isa: ['İşaretler', 'Ø, R, M, Ra ne demek?'] };
const MAKE = { gor: [whichView, whichPart, findFace, traceLine], olc: [block, plate, shaft], tol: [tolerance], isa: [signs] };
/** kind: 'kar' karışık ya da KINDS'ten biri. stat: {tür: [doğru, toplam]}; en çok yanlış yapılan tür daha sık gelir. turn: turdaki kaçıncı soru, prev: önceki sorunun türü */
export function question(kind, stat = {}, turn = 0, prev = '') {
  if (kind === 'kar') { const w = Object.keys(KINDS).filter(k => k !== prev).map(k => { const [r, n] = stat[k] || [0, 0]; return [k, ({ gor: 1.6, olc: 1.4, tol: 0.8, isa: 0.8 })[k] * (1 + 2 * (n > 2 ? 1 - r / n : 0.3))]; }); let t = rnd() * w.reduce((a, q) => a + q[1], 0); kind = (w.find(q => (t -= q[1]) <= 0) || w[0])[0]; }
  const [r] = stat[kind] || [0], lv = r > 20 ? 3 : r > 5 || turn > 5 ? 2 : pick([1, 2]); return draw(kind + '*', MAKE[kind])(lv);
}
