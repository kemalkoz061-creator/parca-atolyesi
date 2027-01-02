// samples.js — Hazır örnek parçalar. Hepsi programın kendi işlemleriyle kurulu; ölçüleri değiştirilebilir.
import { Pen } from './sketchmodel.js';

const plane = (n, p) => ({ n, k: 'plane', p });
const round = (a, b, p) => ({ a, b, p, k: 'circle' });
const straight = (a, b, p) => ({ a, b, p, k: 'line' });
const sketch = (id, name, on, draw) => { const P = new Pen(); draw(P); return { id, type: 'sketch', name, plane: on, sk: P.done() }; };

function flange() {
  return [
    sketch('f1', 'Çizim 1', { base: 'top' }, P => P.dim({ t: 'dd', e: P.circle('p0', 60), v: 120 })),
    { id: 'f2', type: 'extrude', name: 'Taban', sketch: 'f1', op: 'add', end: 'blind', depth: 14 },
    sketch('f3', 'Çizim 2', { face: plane('f2:ust', [0, 14, 0]) }, P => P.dim({ t: 'dd', e: P.circle('p0', 30), v: 60 })),
    { id: 'f4', type: 'extrude', name: 'Göbek', sketch: 'f3', op: 'add', end: 'blind', depth: 26 },
    { id: 'f5', type: 'hole', name: 'Mil deliği', face: plane('f4:ust', [0, 40, 0]), pts: [[0, 0]], kind: 'simple', dia: 32, through: true },
    { id: 'f6', type: 'hole', name: 'Cıvata deliği', face: plane('f2:ust', [0, 14, 0]), pts: [[47, 0]], kind: 'simple', dia: 11, through: true },
    { id: 'f7', type: 'circular', name: '6 delik', src: ['f6'], axis: 'y', n: 6, angle: 360 },
    { id: 'f8', type: 'fillet', name: 'Göbek radyüsü', edges: [round('f2:ust', 'f4:ke1', [-30, 14, 0])], r: 6 },
    { id: 'f9', type: 'chamfer', name: 'Pahlar', edges: [round('f2:ke1', 'f2:ust', [-60, 14, 0]), round('f4:ke1', 'f4:ust', [-30, 40, 0]), round('f4:ust', 'f5:0duvar', [-16, 40, 0])], d: 1.5, ang: 45 },
  ];
}

function shaft() {
  const E = {};
  const f1 = sketch('f1', 'Yarım profil', { base: 'front' }, P => {
    const q = [[0, 0], [0, 12.5], [30, 12.5], [30, 17.5], [80, 17.5], [80, 15], [110, 15], [110, 10], [135, 10], [135, 0]], id = ['p0', ...q.slice(1).map(a => P.pt(...a))], l = [];
    for (let i = 0; i < id.length; i++) { const e = P.line(id[i], id[(i + 1) % id.length]); l.push(e); if (i < id.length - 1) P.rel({ t: i % 2 ? 'h' : 'v', e }); }
    P.rel({ t: 'pl', p: id[9], e: 'ex' });
    [[1, 30], [3, 50], [5, 30], [7, 25]].forEach(([i, v]) => P.dim({ t: 'd', a: id[i], b: id[i + 1], v }));
    [[1, 12.5], [3, 17.5], [5, 15], [7, 10]].forEach(([i, v]) => P.dim({ t: 'dl', p: id[i], e: 'ex', v })); E.l = l;
  }), k = i => `f2:k${E.l[i]}`, pair = (i, j) => [k(i), k(j)].sort();
  return [f1,
    { id: 'f2', type: 'revolve', name: 'Mil', sketch: 'f1', op: 'add', axis: 'ex', angle: 360 },
    { id: 'f3', type: 'chamfer', name: 'Uç pahları', edges: [round(...pair(0, 1), [0, -12.5, 0]), round(...pair(7, 8), [135, -10, 0])], d: 1.5, ang: 45 },
    sketch('f4', 'Kama kanalı çizimi', { base: 'top', off: 17.5 }, P => { const a = P.pt(42, 0), b = P.pt(68, 0), z = P.slot(a, b, 10); P.rel({ t: 'h', a, b }); P.rel({ t: 'pl', p: a, e: 'ex' }); P.dim({ t: 'd', a, b, v: 26 }); P.dim({ t: 'dd', e: z.a1, v: 10 }); P.dim({ t: 'dx', a: 'p0', b: a, v: 42 }); }),
    { id: 'f5', type: 'extrude', name: 'Kama kanalı', sketch: 'f4', op: 'cut', end: 'blind', depth: 5, flip: true },
  ];
}

function bracket() {
  let L;
  const f1 = sketch('f1', 'L profil', { base: 'front' }, P => {
    const q = [[0, 0], [70, 0], [70, 10], [10, 10], [10, 60], [0, 60]], id = ['p0', ...q.slice(1).map(a => P.pt(...a))]; L = id.map((a, i) => P.line(a, id[(i + 1) % 6])); L.forEach((e, i) => P.rel({ t: i % 2 ? 'v' : 'h', e }));
    P.dim({ t: 'd', a: id[0], b: id[1], v: 70 }); P.dim({ t: 'd', a: id[5], b: id[0], v: 60 }); P.dim({ t: 'd', a: id[1], b: id[2], v: 10 }); P.dim({ t: 'd', a: id[4], b: id[5], v: 10 });
  }), k = i => `f2:k${L[i]}`, e = (a, b, p) => straight(...[a, b].sort(), p);
  return [f1,
    { id: 'f2', type: 'extrude', name: 'Gövde', sketch: 'f1', op: 'add', end: 'blind', depth: 50, sym: true },
    { id: 'f3', type: 'fillet', name: 'İç radyüs', edges: [e(k(2), k(3), [10, 10, 0])], r: 8 },
    { id: 'f4', type: 'fillet', name: 'Köşe radyüsü', edges: [e(k(1), 'f2:ust', [70, 5, 25]), e(k(1), 'f2:alt', [70, 5, -25]), e(k(4), 'f2:ust', [5, 60, 25]), e(k(4), 'f2:alt', [5, 60, -25])], r: 10 },
    { id: 'f5', type: 'hole', name: 'Taban delikleri', face: plane(k(2), [42, 10, 0]), pts: [[50, 14], [50, -14]], kind: 'cbore', dia: 9, cd: 15, ch: 5, through: true },
    { id: 'f6', type: 'hole', name: 'Yan delik', face: plane(k(3), [10, 39, 0]), pts: [[0, 42]], kind: 'simple', dia: 16, through: true },
  ];
}

function nut() {
  let h; const f1 = sketch('f1', 'Altıgen', { base: 'top' }, P => { h = P.poly('p0', 9.5, 6); P.rel({ t: 'h', e: h.l[0] }); P.dim({ t: 'dd', e: h.c, v: 19 }); });
  return [f1,
    { id: 'f2', type: 'extrude', name: 'Altıgen gövde', sketch: 'f1', op: 'add', end: 'blind', depth: 10.8 },
    { id: 'f3', type: 'hole', name: 'M12 diş', face: plane('f2:ust', [0, 10.8, 0]), pts: [[0, 0]], kind: 'tap', th: 'M12', dia: 10.2, through: true },
    { id: 'f4', type: 'chamfer', name: 'Ağız pahı', edges: [round('f2:ust', 'f3:0duvar', [-5.1, 10.8, 0]), round('f2:alt', 'f3:0duvar', [-5.1, 0, 0])], d: 1, ang: 45 },
  ];
}

function box() {
  let r; const f1 = sketch('f1', 'Taban çizimi', { base: 'top' }, P => { r = P.rect(-45, -30, 45, 30, { center: 'p0' }); P.dim({ t: 'd', a: r.a, b: r.b, v: 90 }); P.dim({ t: 'd', a: r.b, b: r.c, v: 60 }); });
  const k = i => `f2:k${r.l[i]}`, e = (i, j, x, z) => straight(...[k(i), k(j)].sort(), [x, 17.5, z]);
  return [f1,
    { id: 'f2', type: 'extrude', name: 'Gövde', sketch: 'f1', op: 'add', end: 'blind', depth: 35 },
    { id: 'f3', type: 'fillet', name: 'Köşeler', edges: [e(0, 1, 45, 30), e(1, 2, 45, -30), e(2, 3, -45, -30), e(3, 0, -45, 30)], r: 8 },
    { id: 'f4', type: 'shell', name: 'İçini boşalt', faces: [plane('f2:ust', [0, 35, 0])], t: 2.5 },
    { id: 'f5', type: 'hole', name: 'Kablo deliği', face: plane(k(1), [45, 17.5, 0]), pts: [[0, 18]], kind: 'simple', dia: 12, depth: 6, tip: false },
  ];
}

export const SAMPLES = [
  { id: 'flans', name: 'Flanş', note: 'Göbek, cıvata delikleri, radyüs', mat: 'steel', make: flange },
  { id: 'mil', name: 'Kademeli mil', note: 'Döndürme ve kama kanalı', mat: 'steel', make: shaft, paper: { tl: { 'c0:0.0,0.0,0.0|0|25.00': 'h6' }, sf: [{ id: 'yz1', v: 'front', ra: '0,8', k: 'bar', p: [9, 12.5], d: [1, 0], n: 1 }], seq: 1 } }, // rulman oturan uç: dar tolerans, taşlanmış yüzey
  { id: 'braket', name: 'L braket', note: 'Gömme başlı cıvata delikleri', mat: 'alu', make: bracket },
  { id: 'somun', name: 'M12 somun', note: 'Altıgen ve diş', mat: 'brass', make: nut },
  { id: 'kutu', name: 'Kutu', note: 'İçi boşaltılmış gövde', mat: 'pom', make: box },
];
/** Hazır montajlar; verisi istenince yüklenir */
export const ASMS = [{ id: 'yatak', name: 'Rulmanlı yatak', note: 'Mil, rulman, kasnak; 10 parçalı montaj', asm: 1 }];
/** Örneği açılacak hale getirir */
export const load = async s => { if (!s.asm) return fresh(s); const r = await fetch(new URL(`./${s.id}.json`, import.meta.url)); if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); };
export const fresh = s => { const features = s.make(); return { name: s.name, mat: s.mat, features, n: features.length + 1, ...(s.paper && { paper: JSON.parse(JSON.stringify(s.paper)) }) }; };
