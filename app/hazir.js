// hazir.js — Hazır (standart) parçalar: cıvata, somun, pul, rulman, kama, pim. Hepsi programın kendi işlemleriyle kurulur.
// Ölçüler ilgili standarttandır (ISO 4014/4017, ISO 4762, ISO 10642, ISO 4032, ISO 7089, ISO 15 rulman boyutları, DIN 6885 A, ISO 2338).
import { Pen } from './sketchmodel.js';

/* anma: [adım, cıvata anahtar ağzı, cıvata baş boyu, imbus baş çapı, imbus anahtarı, imbus yuva derinliği, somun boyu, pul iç, pul dış, pul kalınlığı, havşa baş çapı, havşa imbus anahtarı] */
const M = {
  M3: [0.5, 5.5, 2, 5.5, 2.5, 1.3, 2.4, 3.2, 7, 0.5, 6, 2], M4: [0.7, 7, 2.8, 7, 3, 2, 3.2, 4.3, 9, 0.8, 8, 2.5], M5: [0.8, 8, 3.5, 8.5, 4, 2.5, 4.7, 5.3, 10, 1, 10, 3], M6: [1, 10, 4, 10, 5, 3, 5.2, 6.4, 12, 1.6, 12, 4],
  M8: [1.25, 13, 5.3, 13, 6, 4, 6.8, 8.4, 16, 1.6, 16, 5], M10: [1.5, 16, 6.4, 16, 8, 5, 8.4, 10.5, 20, 2, 20, 6], M12: [1.75, 18, 7.5, 18, 10, 6, 10.8, 13, 24, 2.5, 24, 8], M16: [2, 24, 10, 24, 14, 8, 14.8, 17, 30, 3, 30, 10], M20: [2.5, 30, 12.5, 30, 17, 10, 18, 21, 37, 3, 36, 12],
};
const LEN = [6, 8, 10, 12, 16, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 110, 120];
/* rulman: [iç çap, dış çap, genişlik] */
const B = { 608: [8, 22, 7], 6000: [10, 26, 8], 6001: [12, 28, 8], 6002: [15, 32, 9], 6003: [17, 35, 10], 6004: [20, 42, 12], 6005: [25, 47, 12], 6006: [30, 55, 13], 6007: [35, 62, 14], 6008: [40, 68, 15], 6200: [10, 30, 9], 6201: [12, 32, 10], 6202: [15, 35, 11], 6203: [17, 40, 12], 6204: [20, 47, 14], 6205: [25, 52, 15], 6206: [30, 62, 16], 6207: [35, 72, 17], 6208: [40, 80, 18], 6209: [45, 85, 19], 6210: [50, 90, 20], 6300: [10, 35, 11], 6301: [12, 37, 12], 6302: [15, 42, 13], 6303: [17, 47, 14], 6304: [20, 52, 15], 6305: [25, 62, 17], 6306: [30, 72, 19], 6307: [35, 80, 21], 6308: [40, 90, 23] };
/* kama (A biçimi): genişlik × yükseklik: [mil çapı en az, en çok, milde kanal derinliği] */
const K = { '4×4': [10, 12, 2.5], '5×5': [12, 17, 3], '6×6': [17, 22, 3.5], '8×7': [22, 30, 4], '10×8': [30, 38, 5], '12×8': [38, 44, 5], '14×9': [44, 50, 5.5], '16×10': [50, 58, 6] };
const KL = [10, 12, 14, 16, 18, 20, 22, 25, 28, 32, 36, 40, 45, 50, 56, 63, 70, 80], PIN = { 3: 0.5, 4: 0.63, 5: 0.8, 6: 1.2, 8: 1.6, 10: 2, 12: 2.5 };

const sk = (id, name, base, draw) => { const P = new Pen(); draw(P); return { id, type: 'sketch', name, plane: { base }, sk: P.done() }; };
const circle = (id, name, d) => sk(id, name, 'top', P => P.dim({ t: 'dd', e: P.circle('p0', d / 2), v: d })), hexa = (id, name, s) => sk(id, name, 'top', P => { const h = P.poly('p0', s / 2, 6); P.rel({ t: 'h', e: h.l[0] }); P.dim({ t: 'dd', e: h.c, v: s }); });
const up = (id, name, sketch, depth, x = {}) => ({ id, type: 'extrude', name, sketch, op: 'add', end: 'blind', depth, ...x }), rim = (a, b, p) => { [a, b] = [a, b].sort(); return { a, b, p, k: 'circle' }; }, pl = (n, p) => ({ n, k: 'plane', p });
/** Altıgenin köşelerini 30 derece kıran dönel kesme: y yüksekliğinde, yukarı ya da aşağı bakan yüzde */
const crown = (i, s, y, dirn) => { const r = s / 2 * 0.96, R = s / 2 / Math.cos(Math.PI / 6) + 1, h = (R - r) * Math.tan(Math.PI / 6); return [sk(`f${i}`, 'Köşe kırma çizimi', 'front', P => { const a = P.pt(r, y), b = P.pt(R, y), c = P.pt(R, y - dirn * h); P.line(a, b); P.line(b, c); P.line(c, a); }), { id: `f${i + 1}`, type: 'revolve', name: 'Köşe kırma', sketch: `f${i}`, op: 'cut', axis: 'y', angle: 360 }]; };
const d0 = m => +m.slice(1);

function hexBolt(m, L) { const [p, s, k] = M[m], d = d0(m); return [hexa('f1', 'Altıgen', s), up('f2', 'Baş', 'f1', k), ...crown(3, s, k, 1), circle('f5', 'Gövde çizimi', d), up('f6', 'Gövde', 'f5', L, { flip: true }), { id: 'f7', type: 'chamfer', name: 'Uç pahı', edges: [rim('f6:ust', 'f6:ke1', [-d / 2, -L, 0])], d: +(p * 0.6).toFixed(2), ang: 45 }]; }
function imbus(m, L) { const [p, , , dk, s, t] = M[m], d = d0(m); return [circle('f1', 'Baş çizimi', dk), up('f2', 'Baş', 'f1', d), circle('f3', 'Gövde çizimi', d), up('f4', 'Gövde', 'f3', L, { flip: true }), { ...hexa('f5', 'Anahtar yuvası çizimi', s), plane: { face: pl('f2:ust', [0, d, 0]) } }, { id: 'f6', type: 'extrude', name: 'Anahtar yuvası', sketch: 'f5', op: 'cut', end: 'blind', depth: t }, { id: 'f7', type: 'chamfer', name: 'Pahlar', edges: [rim('f2:ust', 'f2:ke1', [-dk / 2, d, 0]), rim('f4:ust', 'f4:ke1', [-d / 2, -L, 0])], d: +(p * 0.6).toFixed(2), ang: 45 }]; }
function flush(m, L) { const [p, , , , , , , , , , dk, s] = M[m], d = d0(m), h = (dk - d) / 2, c = +(p * 0.6).toFixed(2); return [sk('f1', 'Yarım profil', 'front', P => { const q = [[0, 0], [dk / 2, 0], [d / 2, -h], [d / 2, -L + c], [d / 2 - c, -L], [0, -L]], id = ['p0', ...q.slice(1).map(a => P.pt(...a))]; id.forEach((a, i) => P.line(a, id[(i + 1) % id.length])); }), { id: 'f2', type: 'revolve', name: 'Gövde', sketch: 'f1', op: 'add', axis: 'y', angle: 360 }, hexa('f3', 'Anahtar yuvası çizimi', s), { id: 'f4', type: 'extrude', name: 'Anahtar yuvası', sketch: 'f3', op: 'cut', end: 'blind', depth: +(h * 0.65).toFixed(2), flip: true }]; }
function nut(m) { const [p, s, , , , , h] = M[m], d = d0(m), dr = +(d - p).toFixed(2); return [hexa('f1', 'Altıgen', s), up('f2', 'Gövde', 'f1', h), ...crown(3, s, h, 1), ...crown(5, s, 0, -1), { id: 'f7', type: 'hole', name: 'Diş', face: pl('f2:ust', [0, h, 0]), pts: [[0, 0]], kind: 'tap', th: m, dia: dr, through: true }, { id: 'f8', type: 'chamfer', name: 'Ağız pahı', edges: [rim('f2:ust', 'f7:0duvar', [-dr / 2, h, 0]), rim('f2:alt', 'f7:0duvar', [-dr / 2, 0, 0])], d: +(p * 0.6).toFixed(2), ang: 45 }]; }
function washer(m) { const q = M[m]; return [sk('f1', 'Halka', 'top', P => { P.dim({ t: 'dd', e: P.circle('p0', q[8] / 2), v: q[8] }); P.dim({ t: 'dd', e: P.circle('p0', q[7] / 2), v: q[7] }); }), up('f2', 'Pul', 'f1', q[9])]; }
function bearing(no) {
  const [d, D, b] = B[no], r0 = d / 2, R0 = D / 2, rm = (r0 + R0) / 2, rb = 0.15 * (D - d), g = rb * 1.03; let ax; const t = (R0 - r0) * 0.3, h = Math.sqrt(g * g - (rm - r0 - t) ** 2), c = Math.min(1, b * 0.07), n = Math.max(6, Math.round(2.9 * (D + d) / (D - d)));
  const half = (P, a, e, s) => { // a taşıyan yüz, e yuvarlanma yolu tarafı
    const q = [[a, c], [a + s * c, 0], [e, 0], [e, b / 2 - h], [e, b / 2 + h], [e, b], [a + s * c, b], [a, b - c]].map(p => P.pt(...p)), o = P.pt(rm, b / 2); q.forEach((p, i) => { const z = q[(i + 1) % 8]; if (i === 3) { if (s > 0) P.arc(o, z, p); else P.arc(o, p, z); } else P.line(p, z); });
  };
  return [sk('f1', 'Bilezikler', 'front', P => { half(P, r0, r0 + t, 1); half(P, R0, R0 - t, -1); }), { id: 'f2', type: 'revolve', name: 'Bilezikler', sketch: 'f1', op: 'add', axis: 'y', angle: 360 },
    sk('f3', 'Bilya çizimi', 'front', P => { const a = P.pt(rm, b / 2 - rb), z = P.pt(rm, b / 2 + rb), o = P.pt(rm, b / 2); P.arc(o, a, z); ax = P.line(z, a); }), { id: 'f4', type: 'revolve', name: 'Bilya', sketch: 'f3', op: 'add', axis: ax, angle: 360 }, { id: 'f5', type: 'circular', name: `${n} bilya`, src: ['f4'], axis: 'y', n, angle: 360 }];
}
function key(size, L) { const [b, h] = size.split('×').map(Number); return [sk('f1', 'Kama çizimi', 'top', P => { const a = P.pt(-(L - b) / 2, 0), z = P.pt((L - b) / 2, 0); const q = P.slot(a, z, b); P.rel({ t: 'h', a, b: z }); P.dim({ t: 'dd', e: q.a1, v: b }); P.dim({ t: 'd', a, b: z, v: L - b }); }), up('f2', 'Kama', 'f1', h)]; }
function pin(d, L) { const c = PIN[d]; return [circle('f1', 'Çember', +d), up('f2', 'Pim', 'f1', L), { id: 'f3', type: 'chamfer', name: 'Uç pahları', edges: [rim('f2:ust', 'f2:ke1', [-d / 2, L, 0]), rim('f2:alt', 'f2:ke1', [-d / 2, 0, 0])], d: c, ang: 45 }]; }

const sizes = Object.keys(M), down = [0, -1, 0];
/** Türler: ölçü listeleri, ad, işlem listesi ve takılma yeri (port: cıvatada baş altı, somunda alt yüz, rulmanda iç çap kenarı) */
export const KINDS = [
  { id: 'imbus', t: 'İmbus cıvata', std: 'ISO 4762', icon: 'hole', size: ['Anma', sizes, 'M8'], len: ['Boy', LEN, 25], name: (s, l) => `İmbus ${s}×${l}`, make: imbus, port: s => ({ k: 'rim', p: [0, 0, 0], d: down, r: d0(s) / 2 }) },
  { id: 'civata', t: 'Altı köşe cıvata', std: 'ISO 4017', icon: 'poly', size: ['Anma', sizes, 'M8'], len: ['Boy', LEN, 30], name: (s, l) => `Cıvata ${s}×${l}`, make: hexBolt, port: s => ({ k: 'rim', p: [0, 0, 0], d: down, r: d0(s) / 2 }) },
  { id: 'havsa', t: 'Havşa başlı cıvata', std: 'ISO 10642', icon: 'chamfer', size: ['Anma', sizes, 'M6'], len: ['Boy', LEN, 20], name: (s, l) => `Havşa başlı ${s}×${l}`, make: flush, port: s => ({ k: 'rim', p: [0, 0, 0], d: down, r: d0(s) / 2 }) },
  { id: 'somun', t: 'Somun', std: 'ISO 4032', icon: 'poly', size: ['Anma', sizes, 'M8'], name: s => `Somun ${s}`, make: nut, port: s => ({ k: 'rim', p: [0, 0, 0], d: down, r: d0(s) / 2 }) },
  { id: 'pul', t: 'Pul', std: 'ISO 7089', icon: 'circle', size: ['Anma', sizes, 'M8'], name: s => `Pul ${s.slice(1)}`, make: washer, port: s => ({ k: 'rim', p: [0, 0, 0], d: down, r: M[s][7] / 2 }) },
  { id: 'rulman', t: 'Bilyalı rulman', std: 'ISO 15', icon: 'pattern', size: ['Numara', Object.keys(B), '6205'], name: s => `Rulman ${s}`, make: bearing, port: s => ({ k: 'rim', p: [0, 0, 0], d: down, r: B[s][0] / 2 }), info: s => `İç çap ${B[s][0]}, dış çap ${B[s][1]}, genişlik ${B[s][2]} mm` },
  { id: 'kama', t: 'Kama', std: 'DIN 6885 A', icon: 'slot', size: ['Kesit', Object.keys(K), '10×8'], len: ['Boy', KL, 32], name: (s, l) => `Kama ${s}×${l}`, make: key, port: () => ({ k: 'plane', p: [0, 0, 0], n: down }), info: s => `Ø${K[s][0]} ile Ø${K[s][1]} arası millerde, milde kanal ${String(K[s][2]).replace('.', ',')} mm derin` },
  { id: 'pim', t: 'Silindirik pim', std: 'ISO 2338', icon: 'hole', size: ['Çap', Object.keys(PIN), '6'], len: ['Boy', LEN, 20], name: (s, l) => `Pim ${s}×${l}`, make: pin, port: s => ({ k: 'rim', p: [0, 0, 0], d: down, r: s / 2 }) },
];
/** Montaja konacak parça kaydı */
export function ready(kind, size, L) { const k = KINDS.find(q => q.id === kind), features = k.make(size, L); return { pid: `s-${kind}-${size}${k.len ? '-' + L : ''}`, name: k.name(size, L), std: k.std, mat: 'steel', features, n: features.length + 1, port: k.port(size, L), ...(M[size] && kind !== 'pul' ? { th: size } : {}), gr: { imbus: '8.8', civata: '8.8', havsa: '8.8', somun: '8', pul: '200 HV', kama: 'C45', pim: 'Çelik' }[kind] || '' }; }
export const TABLES = { M, B, K };
