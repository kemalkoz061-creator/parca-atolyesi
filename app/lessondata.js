// lessondata.js — "Teknik resim" dersinin içeriği: bölümler, adımlar, şemalar ve sorular.
// Şemalar 400 × 380 birimlik bir tahtaya çizilir. Her çizim öğesi hangi adımda gelip hangi adımda gideceğini bilir:
//   at(gelir, gider, ...öğeler). Adımlar: t metin, hot vurgulanan öğeler, f üç boyutlu parçanın duruşu, cam yakınlaşma, q soru.

import { RAD, n1, P, I, pa, L, ci, tx, T, tip, go, dh, dv, ld, nt, ring, at, back, thumb, cast } from './sema.js';
import { solid, mesh, faces, picture, view, drawing } from './solid.js';
import { triangulate } from './viewer.js';

/* ================= basamaklı blok: 60 × 35 × 40, solda Ø12 delik, sağda kanallı yüksek kısım ================= */
const MID = [30, 17.5, 20], ISO = { m: 'blok', yaw: -40, pitch: 28, t: MID }, COL = { on: '#3d55e0', ust: '#0f8f86', sol: '#c2412d' };
const front = (X, Y, k) => { // X sol kenar, Y alt kenar
  const x = v => X + v * k, y = v => Y - v * k;
  return { x, y, face: [[0, 0], [60, 0], [60, 35], [38, 35], [38, 15], [0, 15]].map(p => [x(p[0]), y(p[1])]), hole: P([[x(13), y(0)], [x(13), y(15)]]) + P([[x(25), y(0)], [x(25), y(15)]]), slot: P([[x(38), y(23)], [x(60), y(23)]]), axis: P([[x(19), y(-3)], [x(19), y(18)]]) };
};
const upper = (X, Y, k) => { // Y arka kenar
  const x = v => X + v * k, z = v => Y + v * k;
  return { x, z, face: [[0, 0], [60, 0], [60, 40], [0, 40]].map(p => [x(p[0]), z(p[1])]), edges: P([[x(38), z(0)], [x(38), z(40)]]) + P([[x(38), z(11)], [x(60), z(11)]]) + P([[x(38), z(29)], [x(60), z(29)]]), c: [x(19), z(20), 6 * k], axis: P([[x(10), z(20)], [x(28), z(20)]]) + P([[x(19), z(11)], [x(19), z(29)]]) };
};
const leftv = (X, Y, k) => {
  const z = v => X + v * k, y = v => Y - v * k;
  return { z, y, face: [[0, 0], [40, 0], [40, 35], [29, 35], [29, 23], [11, 23], [11, 35], [0, 35]].map(p => [z(p[0]), y(p[1])]), edge: P([[z(0), y(15)], [z(40), y(15)]]), hole: P([[z(14), y(0)], [z(14), y(15)]]) + P([[z(26), y(0)], [z(26), y(15)]]), axis: P([[z(20), y(-3)], [z(20), y(18)]]) };
};
const drawF = (id, v) => [L(id, v.face, 'v', 1), I(id + 'h', pa(v.hole, 'h') + pa(v.slot, 'h')), I(id + 'c', pa(v.axis, 'c'))];
const drawU = (id, v) => [I(id, pa(P(v.face) + 'Z') + pa(v.edges) + ci(...v.c)), I(id + 'c', pa(v.axis, 'c'))];
const drawL = (id, v) => [I(id, pa(P(v.face) + 'Z') + pa(v.edge)), I(id + 'h', pa(v.hole, 'h')), I(id + 'c', pa(v.axis, 'c'))];
const tint = (id, q, c) => I(id, `<path class="tint" style="fill:${c}" d="${P(q)}Z"/>`);
/** Bloğun çizilmiş üç boyutlu resmi (küçük resimler için) */
const pic = o => {
  const F = [['p2', [[38, 23, 11], [60, 23, 11], [60, 23, 29], [38, 23, 29]]], ['p1', [[38, 23, 11], [60, 23, 11], [60, 35, 11], [38, 35, 11]]], ['p2', [[38, 35, 0], [60, 35, 0], [60, 35, 11], [38, 35, 11]]], ['p3', [[38, 15, 0], [38, 35, 0], [38, 35, 11], [38, 23, 11], [38, 23, 29], [38, 35, 29], [38, 35, 40], [38, 15, 40]]], ['p2', [[38, 35, 29], [60, 35, 29], [60, 35, 40], [38, 35, 40]]], ['p2', [[0, 15, 0], [38, 15, 0], [38, 15, 40], [0, 15, 40]]], ['p4', Array.from({ length: 28 }, (_, i) => [19 + 6 * Math.cos(i * Math.PI / 14), 15, 20 + 6 * Math.sin(i * Math.PI / 14)])], ['p3', [[0, 0, 0], [0, 15, 0], [0, 15, 40], [0, 0, 40]]], ['p1', [[0, 0, 40], [60, 0, 40], [60, 35, 40], [38, 35, 40], [38, 15, 40], [0, 15, 40]]]];
  return F.map(([k, q]) => `<path class="${k}" d="${P(q.map(p => cast(p, { ...ISO, ...o })))}Z"/>`).join('');
};
/** Birinci açı (Avrupa) ve üçüncü açı (Amerika) izdüşüm işareti */
const cone = (x, y, first, s = 1) => { const c = first ? x + 74 * s : x + 16 * s, t = first ? x : x + 46 * s; return pa(P([[t, y - 8 * s], [t + 38 * s, y - 16 * s], [t + 38 * s, y + 16 * s], [t, y + 8 * s]]) + 'Z') + ci(c, y, 16 * s) + ci(c, y, 8 * s) + pa(P([[t - 5 * s, y], [t + 43 * s, y]]) + P([[c - 21 * s, y], [c + 21 * s, y]]) + P([[c, y - 21 * s], [c, y + 21 * s]]), 'c'); };
/** Sembol çizimleri: düz gömme, havşa, derinlik */
const sym = { bore: (x, y, s = 1, k = 'g') => pa(P([[x, y - 9 * s], [x, y], [x + 15 * s, y], [x + 15 * s, y - 9 * s]]), k), sink: (x, y, s = 1, k = 'g') => pa(P([[x, y - 11 * s], [x + 8 * s, y], [x + 16 * s, y - 11 * s]]), k), deep: (x, y, s = 1, k = 'g') => pa(P([[x, y - 12 * s], [x + 14 * s, y - 12 * s]]) + P([[x + 7 * s, y - 12 * s], [x + 7 * s, y - 4 * s]]), k) + tip(x + 7 * s, y + 1, 90, 7 * s) };

/* ================= bölümler ================= */
export function chapters(D) {
  const C = [], PAINT = ['on', 'ust', 'sol'].map(k => [D.yuz[k], COL[k], 0.62]);

  /* ---------- 1 ---------- */
  {
    const K = 1.75, F = front(66, 134, K), U = upper(66, 196, K), S = leftv(232, 134, K), big = { ...ISO, x: 200, y: 185, s: 3.3 }, foto = { ...ISO, x: 200, y: 176, s: 2.9 }, e = (a, b, o) => { const p = cast(a, foto), q = cast(b, foto); return [[p[0] + o[0], p[1] + o[1]], [q[0] + o[0], q[1] + o[1]]]; };
    const ask = (id, a, b, o, tp) => { const [p, q] = e(a, b, o), r = Math.atan2(q[1] - p[1], q[0] - p[0]) / RAD; return I(id, pa(P([p, q]), 'k') + tip(...p, r + 180, 9).replace('ar"', 'ar ka"') + tip(...q, r, 9).replace('ar"', 'ar ka"') + tx(...tp, '?', 'ask')); };
    const man = (x, y, hat) => `<circle class="man" cx="${x}" cy="${y}" r="15"/><path class="man" d="M${x - 31} ${y + 62}C${x - 31} ${y + 34} ${x - 18} ${y + 23} ${x} ${y + 23}S${x + 31} ${y + 34} ${x + 31} ${y + 62}Z"/>${hat ? `<path class="hat" d="M${x - 21} ${y - 5}H${x + 21}M${x - 16} ${y - 6}A16 15 0 0 1 ${x + 16} ${y - 6}Z"/>` : ''}`;
    const mini = (x, y, k) => { const f = front(x, y, k), u = upper(x, y + 9 * k, k), s = leftv(x + 72 * k, y, k); return pa(P(f.face) + 'Z' + P(u.face) + 'Z' + u.edges + P(s.face) + 'Z' + s.edge, 'm') + ci(...u.c, 'm'); };
    C.push({ title: 'Teknik resim nedir?', items: [
      ...back(at(1, 2, I('foto', '<rect class="card" x="42" y="42" width="316" height="272" rx="6"/><rect class="shot" x="54" y="54" width="292" height="222"/>' + tx(200, 301, 'Fotoğraf', 'n')))),
      ...at(1, 2, ask('s1', [0, 0, 40], [60, 0, 40], [-8, 14], [214, 268]), ask('s2', [60, 0, 40], [60, 35, 40], [13, 4], [322, 186]), (() => { const c = cast([19, 15, 20], foto); return I('s3', pa(P([[118, 104], c]), 'k') + ci(...c, 2.6, 'kd') + tx(114, 98, '?', 'ask')); })()),
      ...back(at(2, 3, I('sayfa', '<rect class="card" x="22" y="34" width="356" height="286" rx="3"/>'))),
      ...at(2, 3, drawF('F', F), drawL('S', S), drawU('U', U), dh('d60', F.x(0), F.x(60), 162, [134, 134], '60'), dv('d35', F.y(35), F.y(0), 40, [F.x(38), 66], '35'), dv('d40', U.z(0), U.z(40), 40, [66, 66], '40'), ld('d12', [U.x(19) + 6, U.z(20) + 8.5], [U.x(19) + 30, 290], 'Ø12', 36)),
      ...at(3, 4, I('cizen', man(66, 120) + tx(66, 206, 'Çizen', 'n')), I('kagit', '<rect class="card" x="138" y="104" width="124" height="92" rx="3"/>' + mini(154, 141, 0.78)), I('ok1', go([106, 152], [134, 152])), I('ok2', go([266, 152], [294, 152])), I('yapan', man(334, 120, 1) + tx(334, 206, 'Yapan', 'n')), I('fikir', pic({ x: 66, y: 275, s: 1.25 })), I('ayni', tx(200, 279, 'aynı parça', 'n') + pa('M122 288H150M250 288H278', 'k'))),
      ...back(at(4, 9, I('son', '<rect class="card" x="30" y="150" width="200" height="146" rx="3"/>'))), ...at(4, 9, I('son2', mini(52, 208, 1.2)), I('esit', tx(247, 238, '=', 'eq'))),
    ], steps: [
      { t: 'Elinde bir parça var ve ustaya aynısını yaptıracaksın. Ona bu parçayı nasıl anlatırsın?', f: { ...big, sway: 1, free: 1 } },
      { t: 'Fotoğrafını göndersen şeklini görür. Ama boyu kaç, deliği kaç milimetre, fotoğraftan anlaşılmaz.', f: foto },
      { t: 'Teknik resim bunu çözer. Parçanın önden, üstten ve yandan görünüşü çizilir, ölçüleri üstüne yazılır.', f: { ...ISO, x: 296, y: 243, s: 1.6 } },
      { t: 'Kuralları herkes için aynıdır. Çizen başka şehirde, yapan başka ülkede olsa bile aynı parçayı anlar.', f: { ...ISO, x: 334, y: 275, s: 1.25 } },
      { t: 'Kısacası teknik resim, parçanın ölçülü tarifidir. Bu derste onu okumayı öğreneceksin.', f: { ...ISO, x: 326, y: 222, s: 1.75, sway: 1, free: 1 } },
      { q: 'Usta hangisine bakarak parçayı doğru ölçüde yapabilir?', only: [], pics: [
        [thumb([pic({ x: 60, y: 50, s: 1.35 })]), 'Yalnızca fotoğraf', 0, 'Fotoğrafta şekil var ama ölçü yok.'],
        [thumb([mini(16, 42, 0.8)]), 'Ölçüsüz çizim', 0, 'Görünüşler doğru ama ölçü yazmıyor. Usta boyunu bilemez.'],
        [thumb([(() => { const f = front(34, 62, 1.15); return [pa(P(f.face) + 'Z', 'm'), dh('a', f.x(0), f.x(60), 84, [62, 62], '60', { k: 'd tm' }), dv('b', f.y(35), f.y(0), 18, [f.x(38), 34], '35', { k: 'd tm' })]; })()]), 'Ölçülü çizim', 1, 'Doğru. Görünüş ve ölçü bir aradaysa parça yapılabilir.'],
      ], f: { ...ISO, x: 200, y: 190, s: 3, sway: 1, free: 1 } },
    ] });
  }

  /* ---------- 2 ---------- */
  {
    const K = 2.3, F = front(45, 122, K), U = upper(45, 186, K), S = leftv(246, 122, K), at0 = { m: 'blok', t: MID, s: K, paint: PAINT }, PF = { ...at0, yaw: 0, pitch: 0, x: F.x(30), y: F.y(17.5) }, PU = { ...at0, yaw: 0, pitch: 90, x: U.x(30), y: U.z(20) }, PL = { ...at0, yaw: -90, pitch: 0, x: S.z(20), y: S.y(17.5) }, corner = { ...ISO, x: 305, y: 262, s: 1.95, paint: PAINT };
    const box = (x, y, w, h, t) => `<rect class="t" pathLength="1" x="${x}" y="${y}" width="${w}" height="${h}"/>${tx(x + w / 2, y + h / 2 + 5, t, 's')}`;
    C.push({ title: 'Görünüşler', items: [
      ...at(1, 6, tint('Ff', F.face, COL.on), drawF('F', F), T('Fn', F.x(30), 30, 'Ön görünüş', 'n')),
      ...at(2, 6, tint('Uf', U.face, COL.ust), drawU('U', U), T('Un', U.x(30), U.z(40) + 20, 'Üst görünüş', 'n')),
      ...at(3, 6, tint('Sf', S.face, COL.sol), drawL('S', S), T('Sn', S.z(20), 30, 'Sol yan görünüş', 'n')),
      ...at(2, 3, I('yon1', go([26, 88], [26, 224]))), ...at(3, 4, I('yon2', go([112, 146], [284, 146]))),
      ...at(4, 5, I('hiza', [0, 38, 60].map(v => pa(P([[F.x(v), F.y(0) + 3], [U.x(v), U.z(0) - 3]]), 'k')).join('') + [0, 15, 35].map(v => pa(P([[F.x(60) + 3, F.y(v)], [S.z(0) - 3, S.y(v)]]), 'k')).join(''))),
      ...at(6, 9, T('a1', 98, 40, 'Türkiye ve Avrupa', 'n'), I('b1', box(38, 66, 70, 42, 'Ön') + box(38, 128, 70, 48, 'Üst') + box(128, 66, 44, 42, 'Sol')), I('c1', cone(50, 228, true)), T('e1', 98, 276, '1. açı', 's'),
        T('a2', 302, 40, 'Amerika', 'n'), I('b2', box(294, 128, 70, 42, 'Ön') + box(294, 62, 70, 48, 'Üst') + box(230, 128, 44, 42, 'Sol')), I('c2', cone(254, 228, false)), T('e2', 302, 276, '3. açı', 's'), I('orta', pa('M200 52V270', 'k'))),
    ], steps: [
      { t: 'Parçaya çaprazdan bakınca yüzleri eğik ve kısa görünür. Ölçü alabilmek için her yüze tam karşıdan bakarız.', f: { ...ISO, x: 200, y: 180, s: 3.2, paint: PAINT, sway: 1, free: 1 } },
      { t: 'Önce tam önünden bak. Mavi yüz tam karşında. Kağıda çizilen bu şekil ön görünüştür.', f: PF },
      { t: 'Şimdi parçayı aşağı doğru devir. Üstü sana döndü. Bu üst görünüş, ön görünüşün altına çizilir.', f: [{ ...PF, ms: 1 }, { ...PU, ms: 1500, wait: 250 }] },
      { t: 'Başa dön, bu kez sağa devir. Sol yanı sana döndü. Bu sol yan görünüş, ön görünüşün sağına çizilir.', f: [{ ...PF, ms: 700 }, { ...PL, ms: 1500, wait: 250 }] },
      { t: 'Görünüşler hep hizalıdır. Öndeki genişlik üsttekiyle, öndeki yükseklik yandakiyle aynı hizadadır.', f: corner, hot: ['hiza'] },
      { t: 'Renkleri takip et: mavi önde, yeşil üstte, kırmızı yanda. Üçünü birleştirince parça gözünde canlanır.', f: { ...corner, sway: 1, free: 1 } },
      { t: 'Amerikan resimlerinde dizilim terstir, üst görünüş üste konur. Hangisi olduğunu bu koni işareti söyler.', hot: ['c1', 'c2'] },
      { q: 'Bu parçaya tam üstten bakarsan ne görürsün?', only: [], f: { m: 'q1', yaw: -38, pitch: 30, t: [0, 15, 0], x: 200, y: 190, s: 3.4, free: 1, sway: 1 }, pics: [
        [thumb(['<path class="m" d="M22 32H98V62H22ZM42 32V4H78V32"/>'], '0 -14 120 100'), 'Altta geniş, üstte dar dikdörtgen', 0, 'Bu, parçanın önden görünüşü.'],
        [thumb(['<path class="m" d="M20 10H100V90H20Z"/>', ci(60, 50, 21, 'm')]), 'Kare içinde daire', 1, 'Doğru. Üstten bakınca kare plaka ve üstündeki yuvarlak göbek görünür.'],
        [thumb([ci(60, 50, 26, 'm')]), 'Yalnızca daire', 0, 'Göbek yuvarlak, ama altındaki kare plaka da görünür.'],
      ] },
    ] });
  }

  /* ---------- 3 ---------- */
  {
    const F = front(26, 142, 2.6), U = upper(26, 196, 2.6), row = (id, y, smp, t, t2) => I(id, smp + tx(214, y + 21, t, 'n', 'start') + (t2 ? tx(214, y + 38, t2, 's', 'start') : '')), S = (y, k) => pa(`M214 ${y}H292`, k);
    C.push({ title: 'Çizgiler', items: [
      ...at(0, 9, drawF('F', F), drawU('U', U)),
      ...at(1, 9, row('l1', 60, S(60, 'v'), 'Kalın düz çizgi', 'görünen kenar')),
      ...at(2, 9, row('l2', 132, S(132, 'h'), 'Kesik çizgi', 'arkada kalan kenar')),
      ...at(3, 9, row('l3', 204, S(204, 'c'), 'Eksen çizgisi', 'deliğin ortası')),
      ...at(4, 9, row('l4', 276, S(276, 't'), 'İnce düz çizgi', 'ölçü ve tarama'), dh('d', F.x(0), F.x(60), 170, [142, 142], '60')),
    ], steps: [
      { t: 'Resimdeki her çizginin bir anlamı var. Kalınlığı ve şekli sana ne olduğunu söyler.', f: { ...ISO, x: 312, y: 185, s: 1.75, sway: 1, free: 1 } },
      { t: 'Kalın düz çizgi, gördüğün kenardır. Parçanın dış hatları böyle çizilir.', hot: ['F', 'U', 'l1'], f: { ...ISO, x: 312, y: 250, s: 1.55 } },
      { t: 'Kesik çizgi, orada olan ama arkada kaldığı için görünmeyen kenardır. Burada deliğin yanlarını ve kanalın tabanını gösteriyor.', hot: ['Fh', 'l2'], f: { ...ISO, x: 312, y: 268, s: 1.6, xray: 1 } },
      { t: 'Uzun, kısa, uzun giden ince çizgiye eksen denir. Deliğin ya da yuvarlak parçanın tam ortasını gösterir.', hot: ['Fc', 'Uc', 'l3'] },
      { t: 'İnce düz çizgi yardımcıdır. Ölçüler ve kesitlerdeki taramalar ince çizilir.', hot: ['d', 'l4'] },
      { t: 'Özetle: kalın çizgi görünen kenar, kesik çizgi arkadaki kenar, eksen çizgisi orta, ince çizgi ölçü.' },
      { q: 'Ön görünüşteki bu iki dikey kesik çizgi ne anlatıyor?', only: ['F', 'Fh', 'Fc'], extra: [ring('r', F.x(13) - 9, F.y(15) - 8, 12 * 2.6 + 18, 15 * 2.6 + 16)], cam: [0, 20, 208, 160], o: [
        ['Deliğin görünmeyen yanlarını', 1, 'Doğru. Delik parçanın içinden geçiyor, önden bakınca yanları görünmez.'], ['Kesilecek yeri', 0, 'Kesim yeri kesik çizgiyle değil, harfli oklarla gösterilir.'], ['Parçanın orada kırık olduğunu', 0, 'Kırık değil. Kesik çizgi, arkada kalan kenar demektir.'],
      ] },
    ] });
  }

  /* ---------- 4 ---------- */
  {
    const K = 2.5, F = front(112, 158, K), U = upper(112, 222, K), ruler = `<g transform="rotate(-4 190 186)"><rect class="card" x="88" y="172" width="206" height="30" rx="3"/>${Array.from({ length: 20 }, (_, i) => pa(`M${98 + i * 10} 172v${i % 5 ? 7 : 12}`, 't')).join('')}${[0, 1, 2, 3].map(i => tx(98 + i * 50, 197, String(i), 's')).join('')}</g>`;
    C.push({ title: 'Ölçüler', items: [
      ...at(0, 9, drawF('F', F), drawU('U', U).map(q => ({ ...q, skip: [1] }))),
      ...at(1, 9, dh('d60', F.x(0), F.x(60), 186, [158, 158], '60')),
      ...at(1, 2, I('n1', pa('M236 206L198 180', 'k') + tx(238, 217, 'sayı', 'n9')), I('n2', pa('M160 206V189', 'k') + tx(160, 217, 'ölçü çizgisi', 'n9')), I('n3', pa('M84 196L110 180', 'k') + tx(76, 206, 'bağlama çizgisi', 'n9'))),
      ...at(2, 3, T('mm', 306, 120, '60 mm', 'b'), T('cm', 306, 143, '= 6 cm', 'n')),
      ...at(3, 9, dv('d35', F.y(35), F.y(0), 58, [F.x(38), 112], '35'), dv('d15', F.y(15), F.y(0), 86, [112, 112], '15')),
      ...at(4, 9, dh('d19', U.x(0), U.x(19), 350, [322, U.z(29) + 2], '19'), ld('d12', [U.x(19) + 10.6, U.z(20) - 10.6], [U.x(19) + 33, 208], 'Ø12', 38), dv('d40', U.z(0), U.z(40), 86, [112, 112], '40')),
      ...at(4, 5, nt('orta', 300, 262, 'deliğin ortası', [U.x(19), U.z(20)], 'middle', [262, 266])),
      ...at(5, 6, I('tekrar', `<g class="ghost">${dh('x', U.x(0), U.x(60), 352, [322, 322], '60').svg}</g>${pa(`M${U.x(30) - 16} 336l32 24m0-24l-32 24`, 'no')}`)),
      ...at(6, 7, I('cetvel', ruler + pa('M306 170l34 34m0-34l-34 34', 'no'))),
    ].map(q => (q.id === 'd19' ? { ...q, skip: [5] } : q)), steps: [
      { t: 'Şekli okudun, sıra boyutta. Ölçüler görünüşün dışına, ince çizgilerle yazılır.', f: { ...ISO, x: 326, y: 190, s: 1.5 } },
      { t: 'Her ölçüde üç şey vardır: yanlardaki bağlama çizgileri, aralarındaki oklu ölçü çizgisi ve üstündeki sayı.', cam: [36, 60, 290, 170], hot: ['d60'] },
      { t: 'Sayı milimetredir, yanına mm yazılmaz. 60 görürsen 60 milimetre, yani 6 santim anla.', hot: ['d60'] },
      { t: 'Dikey ölçülerin yazısı yan yatar. Okumak için başını sola eğ. Burada toplam yükseklik 35, basamak 15.', hot: ['d35', 'd15'] },
      { t: 'Deliğin iki şeyi ölçülür: çapı ve yeri. Yeri her zaman kenardan deliğin ortasına kadar verilir.', hot: ['d19', 'd12'] },
      { t: 'Her ölçü resimde bir kez yazılır. Genişlik önde yazıyorsa üst görünüşte tekrar edilmez.', hot: ['d60'] },
      { t: 'Kağıdı cetvelle ölçme. Resim küçültülmüş olabilir; doğru olan yazan sayıdır.', hot: ['d60'] },
      { q: 'Bu parçanın toplam yüksekliği kaç mm?', o: [['15', 0, '15, yalnızca alttaki basamağın yüksekliği.'], ['35', 1, 'Doğru. En dıştaki dikey ölçü toplam yüksekliği verir.'], ['60', 0, '60 yatay ölçü, yani parçanın genişliği.']] },
    ] });
  }

  /* ---------- 5 ---------- */
  {
    const K = 2.15, X = 58, Y = 262, x = v => X + v * K, u = r => Y - r * K, d = r => Y + r * K, sx = 330, both = f => f(1) + f(-1), y = (r, s) => Y - s * r * K;
    const out = pa(P([[x(0), u(6.5)], [x(1.5), u(8)], [x(24), u(8)], [x(24), u(11.5)], [x(25), u(12.5)], [x(59), u(12.5)]]) + `A${n1(3 * K)} ${n1(3 * K)} 0 0 0 ${n1(x(62))} ${n1(u(15.5))}` + `L${n1(x(62))} ${n1(u(22))}L${n1(x(80))} ${n1(u(22))}L${n1(x(80))} ${n1(d(22))}L${n1(x(62))} ${n1(d(22))}L${n1(x(62))} ${n1(d(15.5))}A${n1(3 * K)} ${n1(3 * K)} 0 0 0 ${n1(x(59))} ${n1(d(12.5))}L${n1(x(25))} ${n1(d(12.5))}L${n1(x(24))} ${n1(d(11.5))}L${n1(x(24))} ${n1(d(8))}L${n1(x(1.5))} ${n1(d(8))}L${n1(x(0))} ${n1(d(6.5))}Z`) + pa(P([[x(1.5), u(8)], [x(1.5), d(8)]]) + P([[x(24), u(8)], [x(24), d(8)]]) + P([[x(25), u(12.5)], [x(25), d(12.5)]]) + P([[x(62), u(15.5)], [x(62), d(15.5)]]));
    const holes = [45, 135, 225, 315].map(a => [sx + 17 * K * Math.cos(a * RAD), Y - 17 * K * Math.sin(a * RAD)]), mil = { m: 'mil', yaw: -32, pitch: 24, t: [40, 0, 0], x: 205, y: 98, s: 2.45 };
    const cut = (c, tara, cizgi, g, t1, t2) => `<path class="hatch" d="${tara(c, 128, 196)}"/>` + pa(cizgi(c, 128, 196)) + pa(`M${c} 116V206`, 'c') + g + tx(c, 244, t1, 'n') + tx(c, 262, t2, 's'), W = 52;
    C.push({ title: 'Harfler ve işaretler', items: [
      ...at(0, 7, I('mil', out), I('milc', pa(P([[x(-4), Y], [x(84), Y]]), 'c')), I('dis', both(s => pa(P([[x(0.8), y(6.77, s)], [x(22), y(6.77, s)]]), 't')) + pa(P([[x(22), u(8)], [x(22), d(8)]]), 'v'))),
      ...at(1, 7, I('d25', pa(P([[x(44), u(12.5)], [x(44), d(12.5)]]), 't') + tip(x(44), u(12.5), -90) + tip(x(44), d(12.5), 90) + tx(x(44) - 5, Y, 'Ø25', 'd', 'middle', -90)), dv('d44', u(22), d(22), x(80) + 24, [x(80), x(80)], 'Ø44')),
      ...at(3, 7, ld('r3', [x(61.1), u(13.4)], [x(52), u(29)], 'R3', 30)),
      ...at(4, 7, dv('m16', u(8), d(8), 34, [x(1.5), x(1.5)], 'M16', { dy: 0 })),
      ...at(5, 7, ld('pah', [x(0.75), d(7.25)], [x(6), d(26)], '1,5×45°', 62)),
      ...at(6, 7, I('yan', ci(sx, Y, 22 * K) + ci(sx, Y, 12.5 * K) + ci(sx, Y, 8 * K) + ci(sx, Y, 6.5 * K) + holes.map(h => ci(...h, 3 * K)).join('')), I('yanc', pa(P([[sx - 52, Y], [sx + 52, Y]]) + P([[sx, Y - 52], [sx, Y + 52]]), 'c')), ld('dort', [holes[0][0] - 1, holes[0][1] - 3 * K], [holes[0][0] - 8, 196], '4×Ø6', 44)),
      ...at(7, 9,
        I('y1', cut(66, (c, t, b) => `M${c - W} ${t}H${c - 24}V${t + 28}H${c - 13}V${b}H${c - W}ZM${c + W} ${t}H${c + 24}V${t + 28}H${c + 13}V${b}H${c + W}Z`, (c, t, b) => `M${c - W} ${t}H${c - 24}V${t + 28}H${c - 13}V${b}M${c + W} ${t}H${c + 24}V${t + 28}H${c + 13}V${b}M${c - W} ${b}H${c + W}M${c - 24} ${t}H${c + 24}M${c - 13} ${t + 28}H${c + 13}`, sym.bore(58, 100), 'Düz gömme', 'cıvata başı için')),
        I('y2', cut(200, (c, t, b) => `M${c - W} ${t}H${c - 28}L${c - 13} ${t + 15}V${b}H${c - W}ZM${c + W} ${t}H${c + 28}L${c + 13} ${t + 15}V${b}H${c + W}Z`, (c, t, b) => `M${c - W} ${t}H${c - 28}L${c - 13} ${t + 15}V${b}M${c + W} ${t}H${c + 28}L${c + 13} ${t + 15}V${b}M${c - W} ${b}H${c + W}M${c - 28} ${t}H${c + 28}M${c - 13} ${t + 15}H${c + 13}`, sym.sink(192, 101), 'Havşa', 'konik başlı vida')),
        I('y3', cut(334, (c, t, b) => `M${c - W} ${t}H${c - 14}V${t + 40}L${c} ${t + 48}L${c + 14} ${t + 40}V${t}H${c + W}V${b}H${c - W}Z`, (c, t, b) => `M${c - W} ${t}H${c + W}M${c - 14} ${t}V${t + 40}L${c} ${t + 48}L${c + 14} ${t + 40}V${t}M${c - 14} ${t + 40}H${c + 14}M${c - W} ${b}H${c + W}`, sym.deep(327, 100), 'Derinlik', 'deliğin derinliği'))),
    ], steps: [
      { t: 'Sayıların başındaki harfler kısaltmadır. Hepsini bu milin üstünde görelim.', f: { ...mil, sway: 1, free: 1 } },
      { t: 'Ø çap demektir. Ø25, çapı 25 milimetre olan yuvarlak kısım.', s: 'Bu işaret çap demektir. Çap 25, çapı 25 milimetre olan yuvarlak kısım.', hot: ['d25', 'd44'], f: mil },
      { t: 'Ø varsa şekil yuvarlaktır. Onun için mil gibi parçalar çoğu zaman tek görünüşle anlatılır.', s: 'Çap işareti varsa şekil yuvarlaktır. Onun için mil gibi parçalar çoğu zaman tek görünüşle anlatılır.', hot: ['d25', 'd44'], f: { ...mil, yaw: 0, pitch: 0, s: K, x: x(40), y: 98 } },
      { t: 'R yarıçaptır. R3, iki yüzeyin birleştiği köşe 3 milimetre yarıçapla yuvarlatılmış demek. Atölyede radyüs denir.', hot: ['r3'], f: { ...mil, yaw: -52, pitch: 16, s: 3.1, t: [52, 0, 0] } },
      { t: 'M metrik diştir. M16, 16’lık cıvata dişi demek. Diş dibi resimde ince çizgiyle gösterilir.', hot: ['m16', 'dis'], f: { ...mil, yaw: -28, pitch: 20, s: 3.4, t: [20, 0, 0] } },
      { t: '1,5×45° pahtır. Keskin uç 1,5 milimetre, 45 derece eğik kesilir.', hot: ['pah'], f: { ...mil, yaw: -50, pitch: 18, s: 3.6, t: [14, 0, 0] } },
      { t: '4×Ø6, aynı delikten dört tane var demek. Her birine ayrı ölçü yazılmaz.', hot: ['dort'], f: { ...mil, yaw: -62, pitch: 18, s: 2.4 } },
      { t: 'Cıvata deliklerinde bu üç işareti görürsün: düz gömme yuva, konik havşa ve derinlik.' },
      { q: 'Resimde M8 yazıyor. Ne yapılacak?', only: [], f: { ...mil, y: 190, s: 3.2, sway: 1, free: 1 }, o: [['8 mm yarıçap verilecek', 0, 'Yarıçap R ile yazılır: R8.'], ['8 tane delik delinecek', 0, 'Adet çarpı işaretiyle yazılır: 8×Ø6 gibi.'], ['8’lik cıvata için diş açılacak', 1, 'Doğru. M metrik diş, 8 cıvatanın çapıdır.']] },
    ] });
  }

  /* ---------- 6 ---------- */
  {
    const v = (id, X, Y, k, t) => { const F = front(X, Y, k); return [I(id, pa(P(F.face) + 'Z') + pa(F.hole, 'h') + pa(F.axis, 'c')), dh(id + 'd', F.x(0), F.x(60), Y + (k < 1 ? 22 : 26), [Y, Y], '60'), T(id + 't', F.x(30), Y - 35 * k - 14, t, 'b')]; };
    C.push({ title: 'Ölçek', items: [...at(0, 9, v('bir', 262, 110, 1.4, '1:1')), ...at(0, 9, v('yarim', 66, 110, 0.7, '1:2')), ...at(0, 9, v('iki', 104, 310, 2.8, '2:1'))].map(q => (/^(yarim|iki)/.test(q.id) ? { ...q, skip: [1] } : q)), steps: [
      { t: 'Büyük parça kağıda sığmaz, küçük parça zor görünür. Bu yüzden resim küçültülür ya da büyütülür.' },
      { t: '1:1 gerçek boy demek. Kağıttaki çizim parçayla aynı büyüklüktedir.', hot: ['birt'] },
      { t: '1:2 yarı boyda, 2:1 iki kat büyük çizilmiş demek. İlk sayı kağıt, ikinci sayı parçadır.', hot: ['yarimt', 'ikit'] },
      { t: 'Ama üstündeki sayı hiç değişmez. Üçünde de 60 yazar, çünkü yazan sayı parçanın gerçek ölçüsüdür.', hot: ['bird', 'yarimd', 'ikid'] },
      { q: 'Ölçek 1:2, ölçü 80 yazıyor. Parçanın gerçek boyu kaç mm?', o: [['40', 0, '40, çizginin kağıttaki boyu. Parça 80 mm.'], ['80', 1, 'Doğru. Yazan sayı gerçek ölçüdür; çizgi kağıtta 40 mm görünür.'], ['160', 0, 'Yazan sayı zaten gerçek ölçü, çarpmana gerek yok.']] },
    ] });
  }

  /* ---------- 7 ---------- */
  {
    const K = 2.35, X = 56, Y = 288, x = v => X + v * K, y = r => Y - r * K, sx = 312, prof = s => [[0, 10], [0, 30], [10, 30], [10, 21], [48, 21], [48, 15], [28, 15], [28, 10]].map(p => [x(p[0]), y(p[1] * s)]), rect = (a, b, r) => P([[x(a), y(r)], [x(b), y(r)], [x(b), y(-r)], [x(a), y(-r)]]) + 'Z', B = { m: 'burc', yaw: 38, pitch: 24, t: [24, 0, 0], x: 200, y: 104, s: 2.5 };
    C.push({ title: 'Kesit', items: [
      ...at(1, 2, I('dis', pa(rect(0, 10, 30)) + pa(rect(10, 48, 21))), I('gizli', pa(P([[x(0), y(10)], [x(28), y(10)], [x(28), y(15)], [x(48), y(15)]]) + P([[x(0), y(-10)], [x(28), y(-10)], [x(28), y(-15)], [x(48), y(-15)]]) + P([[x(28), y(10)], [x(28), y(-10)]]), 'h'))),
      ...at(1, 9, I('eks', pa(P([[x(-4), Y], [x(52), Y]]), 'c'), { skip: [2] })),
      ...at(3, 9, I('tara', `<path class="hatch" d="${P(prof(1))}Z${P(prof(-1))}Z"/>`), I('kes', pa(P(prof(1)) + 'Z') + pa(P(prof(-1)) + 'Z') + pa(P([[x(0), y(10)], [x(0), y(-10)]]) + P([[x(28), y(10)], [x(28), y(-10)]]) + P([[x(48), y(15)], [x(48), y(-15)]])))),
      ...at(4, 5, nt('mal', 248, 222, 'malzeme', [x(30), y(18)], 'start', [244, 218]), nt('bos', 248, 284, 'boşluk', [x(38), y(4)], 'start', [244, 280])),
      ...at(5, 9, I('yan', ci(sx, Y, 30 * K) + ci(sx, Y, 21 * K) + ci(sx, Y, 10 * K)), I('yanc', pa(P([[sx - 76, Y], [sx + 76, Y]]), 'c')), I('aa', pa(P([[sx, Y - 82], [sx, Y + 82]]), 'c') + pa(P([[sx, Y - 84], [sx, Y - 70]]) + P([[sx, Y + 70], [sx, Y + 84]]), 'w') + go([sx, Y - 84], [sx - 24, Y - 84], 'y') + go([sx, Y + 84], [sx - 24, Y + 84], 'y') + tx(sx - 34, Y - 79, 'A', 'b') + tx(sx - 34, Y + 90, 'A', 'b')), T('ad', x(24), y(30) - 9, 'KESİT A-A', 'd')),
    ], steps: [
      { t: 'Bu burcun içinde basamaklı bir delik var. Dışarıdan bakınca içini göremiyorsun.', f: { ...B, y: 180, s: 3.3, sway: 1, free: 1 } },
      { t: 'İçini kesik çizgilerle göstermek mümkün. Ama çizgiler çoğaldıkça resmi okumak zorlaşır.', hot: ['gizli'], f: B },
      { t: 'Bunun yerine parçayı ortadan kestiğimizi hayal ederiz. Öndeki yarısı kalkınca içi ortaya çıkar.', f: [{ ...B, ms: 500, y: 180, s: 3.3 }, { ...B, y: 180, s: 3.3, ms: 1700, wait: 300, cut: [[0, 0, 1], 31, 0] }] },
      { t: 'Bu görünüşe kesit denir. Kesilen yüzey ince eğik çizgilerle taranır.', hot: ['tara'], f: { ...B, cut: [[0, 0, 1], 0, 0], yaw: 20 } },
      { t: 'Taralı yer malzemedir. Taranmamış yer boşluktur, yani deliğin içi.', f: { ...B, cut: [[0, 0, 1], 0, 0], yaw: 20 } },
      { t: 'Nereden kesildiğini öbür görünüşteki A okları gösterir. Okun yönü, baktığın yöndür.', hot: ['aa', 'ad'], f: { ...B, cut: [[0, 0, 1], 0, 0], yaw: 20 } },
      { t: 'Parça gerçekte kesilmez. Kesit yalnızca içini anlatmak için yapılan bir çizimdir.', f: { ...B, sway: 1, free: 1 } },
      { q: 'Kesit resminde taralı yer neyi gösterir?', f: { ...B, cut: [[0, 0, 1], 0, 0], yaw: 20 }, hot: ['tara'], o: [['Kesilen malzemeyi', 1, 'Doğru. Testerenin değdiği malzeme taranır.'], ['Deliğin içini', 0, 'Deliğin içi boştur. Boş yer taranmaz.'], ['Boyanacak yüzeyi', 0, 'Tarama boya değil, kesilen malzeme demektir.']] },
    ] });
  }

  /* ---------- 8 ---------- */
  {
    const a = v => 40 + (v - 19.8) * 800, h = v => 40 + (v - 19.98) * 6400, pin = (y, t) => I('p' + y, `<path class="p1" d="M70 ${y - 19}H190V${y + 19}H70Z"/><ellipse class="p2" cx="190" cy="${y}" rx="8" ry="19"/><path class="p1" d="M70 ${y - 19}A8 19 0 0 0 70 ${y + 19}"/>` + pa(`M40 ${y - 19}V${y + 19}`, 't') + tip(40, y - 19, -90, 7) + tip(40, y + 19, 90, 7) + tx(222, y + 8, t, 'b', 'start'));
    const mark = (id, v, ok, t) => I(id, `<g class="${ok ? 'ok' : 'nok'}"><circle cx="${a(v)}" cy="150" r="12"/>${ok ? pa(`M${a(v) - 5.5} 150l4 4.500 7-8.500`, 'w2') : pa(`M${a(v) - 4.5} 145.500l9 9m0-9l-9 9`, 'w2')}</g>${pa(`M${a(v)} 162V186`, 'k')}${tx(a(v), 130, t, 'd')}`);
    const axis = (y, ticks, f, sm) => pa(`M36 ${y}H364`, 'v') + ticks.map(([v, t]) => pa(`M${n1(f(v))} ${y - 6}V${y + 6}`, 't') + (t ? tx(f(v), y + (sm ? 24 : 31), t, sm ? 's' : 'd') : '')).join('');
    C.push({ title: 'Tolerans', items: [
      ...at(0, 1, T('ist', 200, 50, 'İstenen: 20', 'b'), pin(108, '19,98'), pin(178, '20,03'), pin(248, '20,01')),
      ...at(1, 3, T('yazi', 200, 68, '20 ±0,1', 'h1'), I('bant', `<rect class="band" x="${a(19.9)}" y="166" width="160" height="38"/>`), I('eksen', axis(190, [[19.8, '19,8'], [19.9, '19,9'], [20, '20'], [20.1, '20,1'], [20.2, '20,2']], a)), nt('az', a(19.9), 256, 'en az', null), nt('cok', a(20.1), 256, 'en çok', null)),
      ...at(2, 3, mark('m1', 19.98, 1, '19,98'), mark('m2', 20.05, 1, '20,05'), mark('m3', 20.15, 0, '20,15')),
      ...at(4, 6, I('sifir', pa(`M${h(20)} 100V300`, 'k'))), ...at(3, 6, I('o2', axis(196, [[19.98, '19,980'], [19.987], [20, '20,000'], [20.021, '20,021']], h, 1)), I('H7', `<rect class="band" x="${h(20)}" y="120" width="${h(20.021) - h(20)}" height="46"/>` + tx((h(20) + h(20.021)) / 2, 149, 'Ø20 H7', 'b') + tx((h(20) + h(20.021)) / 2, 108, 'delik', 'n'))),
      ...at(4, 6, I('h6', `<rect class="band two" x="${h(19.987)}" y="246" width="${h(20) - h(19.987)}" height="46"/>` + tx((h(19.987) + h(20)) / 2, 275, 'Ø20 h6', 'b') + tx((h(19.987) + h(20)) / 2, 312, 'mil', 'n') + tx(h(19.987), 240, '19,987', 's'))),
      ...at(4, 5, I('gecme', `<path class="hatch" d="M252 268h96v20h-96zM252 326h96v-20h-96z"/>${pa('M252 268h96v20h-96zM252 326h96v-20h-96z')}<path class="p1" d="M206 288.500h72v17h-72z"/>${go([222, 338], [258, 338])}`)),
      ...at(6, 7, (() => { const F = front(120, 160, 2.4); return [I('gF', pa(P(F.face) + 'Z')), dh('g60', F.x(0), F.x(60), 190, [160, 160], '60')]; })(), I('gk', `<rect class="card" x="96" y="236" width="208" height="56" rx="2"/>${tx(106, 253, 'Genel tolerans', 's', 'start')}${tx(106, 279, 'ISO 2768-m', 'b', 'start')}`), T('gs', 200, 326, '59,7 ile 60,3 arası uygun', 'n')),
      ...at(8, 9, pin(110, 'Ø25 h6'), ...['Yok', 'h6', 'k6', '±0,1'].map((t, i) => I('sec' + i, `<rect class="${i === 1 ? 'band' : 'cell'}" x="${46 + i * 78}" y="196" width="74" height="44" rx="4"/>${tx(83 + i * 78, 224, t, 'b')}`)), T('sinir', 200, 280, 'en az 24,987, en çok 25,000', 'n')),
      ...at(7, 8, ...[['±0,3', 46], ['±0,1', 84], ['±0,05', 138], ['±0,01', 224]].map(([t, H], i) => I('f' + i, `<rect class="${i === 3 ? 'bar hotbar' : 'bar'}" x="${52 + i * 78}" y="${300 - H}" width="56" height="${H}"/>${tx(80 + i * 78, 322, t, 'd')}`)), I('fok', pa('M40 300H366', 't') + tx(40, 58, 'işçilik ve fiyat', 'n', 'start'))),
    ], steps: [
      { t: 'Hiçbir parça tam tamına 20 milimetre çıkmaz. Biri 19,98 olur, öbürü 20,03. Bu normaldir.' },
      { t: 'Tolerans, kabul edilen farktır. 20 ±0,1 yazıyorsa parça en az 19,9, en çok 20,1 olabilir.', hot: ['bant', 'yazi'] },
      { t: 'Arada kalan parça uygundur. 20,15 çıkan parça sınırı aşmıştır, uygun değildir.' },
      { t: 'Harfle yazılan tolerans da vardır. Ø20 H7 delik, 20,000 ile 20,021 arasında olmalı.', s: 'Harfle yazılan tolerans da vardır. Çap 20, büyük ha 7 delik, 20 ile 20 virgül sıfır yirmi bir arasında olmalı.', hot: ['H7'] },
      { t: 'Ø20 h6 mil ise 19,987 ile 20,000 arasında olur. Böylece mil deliğe girer, ama hemen hiç boşluk kalmaz.', s: 'Çap 20, küçük ha 6 mil ise 19 virgül 987 ile 20 arasında olur. Böylece mil deliğe girer, ama hemen hiç boşluk kalmaz.', hot: ['h6'] },
      { t: 'Kolay kural: büyük harf deliği, küçük harf mili anlatır.', hot: ['H7', 'h6'] },
      { t: 'Yanında tolerans yazmayan ölçü için antete bak. Genel tolerans ISO 2768-m ise 60 ölçüsü 0,3 eksik ya da fazla olabilir.', hot: ['gk'] },
      { t: 'Aralık daraldıkça işçilik uzar, parça pahalanır. Onun için dar tolerans yalnızca gereken yere yazılır.' },
      { t: 'Bunu kendi parçanda da yapabilirsin. Teknik resim sekmesinde bir ölçüye dokun, toleransını seç.', hot: ['sec1'] },
      { q: '20 ±0,1 yazan yeri ölçtün, 20,15 çıktı. Parça uygun mu?', only: [], show: ['yazi', 'bant', 'eksen', 'm3'], o: [['Evet, fark çok küçük', 0, 'Küçük görünür ama sınır 20,1. 20,15 dışarıda kalır.'], ['Hayır, en çok 20,1 olabilirdi', 1, 'Doğru. Ölçü sınırın dışındaysa parça uygun değildir.'], ['Evet, yuvarlayınca 20 eder', 0, 'Ölçüde yuvarlama yapılmaz, sınıra bakılır.']] },
    ] });
  }

  /* ---------- 9 ---------- */
  {
    const mark = (x, y, t, s = 1) => pa(`M${x} ${y}l${-9 * s} ${-15 * s}M${x} ${y}l${18 * s} ${-31 * s}h${54 * s}M${x - 9 * s} ${y - 15 * s}h${18 * s}`, 'g') + tx(x + 46 * s, y - 14 * s, t, 'd'), F = front(90, 250, 3.4);
    const wave = (y, A, n, seed) => { let s = seed, r = () => (s = (s * 16807) % 2147483647) / 2147483647, q = []; for (let i = 0; i <= n; i++) q.push([128 + i * 232 / n, y + (i % 2 ? -1 : 1) * A * (0.55 + 0.45 * r())]); return q; };
    const prof = (id, y, A, n, t, t2, seed) => { const q = wave(y, A, n, seed); return I(id, `<path class="fillp" d="${P(q)}L360 ${y + 26}L128 ${y + 26}Z"/>` + pa(P(q), 'v') + tx(40, y + 1, t, 'd', 'start') + tx(40, y + 19, t2, 's', 'start')); };
    const G = [['Düzlük', x => pa(`M${x - 18} 9l10-18h26l-10 18z`, 'g')], ['Diklik', x => pa(`M${x} -13V11M${x - 16} 11h32`, 'g')], ['Paralellik', x => pa(`M${x - 11} 12l10-25M${x + 1} 12l10-25`, 'g')], ['Eş eksenlilik', x => ci(x, 0, 14, 'g') + ci(x, 0, 7, 'g')], ['Konum', x => ci(x, 0, 10, 'g') + pa(`M${x - 17} 0h34M${x} -17v34`, 'g')], ['Salgı', x => pa(`M${x - 11} 11L${x + 7} -7`, 'g') + tip(x + 12, -12, -45, 10)]];
    C.push({ title: 'Yüzey ve geometri', items: [
      ...at(0, 1, I('b', pa(P(F.face) + 'Z')), I('isa', mark(F.x(9), F.y(15), 'Ra 3,2', 1.25)), nt('yz', 58, 150, 'bu yüzey', [F.x(2.5), F.y(15)], 'middle')),
      ...at(1, 2, I('buyut', (() => { const q = wave(170, 26, 15, 77).map(p => [p[0] * 1.2 - 90, p[1]]); return `<path class="fillp" d="${P(q)}L${n1(q[15][0])} 262L${n1(q[0][0])} 262Z"/>` + pa(P(q), 'v') + pa(`M46 170H352`, 'c') + tx(200, 98, 'yüzeyin çok büyütülmüş hâli', 'n') + tx(200, 300, '1 mikron = 0,001 mm', 'd'); })())),
      ...at(2, 3, prof('r1', 90, 17, 15, 'Ra 6,3', 'kaba', 11), prof('r2', 180, 9, 26, 'Ra 3,2', 'normal', 23), prof('r3', 270, 2.6, 52, 'Ra 0,8', 'ince', 37)),
      ...at(3, 4, ...[['bar', 'talaş', 'kaldırılır'], ['no', 'talaş', 'kaldırılmaz'], ['any', 'fark', 'etmez']].map(([k, a, b], i) => { const x = 62 + i * 126, y = 190; return I('s' + k, pa(`M${x - 32} ${y}H${x + 68}`, 'm') + pa(`M${x} ${y}l-20 -34M${x} ${y}l40 -69h32`, 'g') + (k === 'bar' ? pa(`M${x - 20} ${y - 34}h40`, 'g') : k === 'no' ? ci(x, y - 23, 11.5, 'g') : '') + tx(x + 14, y + 34, a, 'n') + tx(x + 14, y + 54, b, 'n')); })),
      ...at(4, 5, (() => { const B = front(120, 196, 2.6); return [I('ab', pa(P(B.face) + 'Z')), I('ayri', mark(B.x(5.5), B.y(15), 'Ra 0,8', 1.05)), I('antet', `<rect class="card" x="96" y="244" width="208" height="62" rx="2"/>${tx(108, 263, 'Yüzey', 's', 'start')}${tx(108, 292, 'Ra 3,2 (', 'b', 'start')}${tx(206, 292, ')', 'b', 'start')}` + pa('M186 280l5 11 11 -21', 'g'))]; })()),
      ...at(5, 6, (() => { const B = front(100, 268, 3.2), x = 128, y = 92; return [I('gb', pa(P(B.face) + 'Z')), I('ref', `<path class="gf" d="M${n1(B.x(20) - 8)} 282l8 -13 8 13z"/>` + pa(`M${n1(B.x(20))} 282V296`, 'g') + `<rect class="g" x="${n1(B.x(20) - 12)}" y="296" width="24" height="24"/>` + tx(B.x(20), 314, 'A', 'b')), I('duv', pa(P([[B.x(38), B.y(15)], [B.x(38), B.y(35)]]), 'hotl')), I('kutu', `<rect class="g" x="${x - 74}" y="${y - 18}" width="122" height="34"/>` + pa(`M${x - 40} ${y - 18}v34M${x + 18} ${y - 18}v34`, 'g') + pa(`M${x - 57} ${y - 11}V${y + 9}M${x - 69} ${y + 9}h24`, 'g') + tx(x - 11, y + 6, '0,05', 'b') + tx(x + 33, y + 6, 'A', 'b') + go([x - 11, y + 16], [B.x(38) - 1, B.y(24)], 'g'))]; })()),
      ...at(6, 7, ...G.map(([t, f], i) => I('g' + i, `<g transform="translate(${78 + (i % 3) * 122} ${108 + (i > 2) * 122})"><rect class="cell" x="-50" y="-44" width="100" height="100" rx="4"/>${f(0)}${tx(0, 43, t, 'n')}</g>`))),
    ], steps: [
      { t: 'Bu işaret yüzeyin ne kadar düzgün olacağını söyler. Ucu hangi yüzeye değiyorsa onun için geçerlidir.', hot: ['isa'] },
      { t: 'Yüzeye mikroskopla baksan tepeler ve çukurlar görürsün. Ra bunların ortalamasıdır, mikronla ölçülür.' },
      { t: 'Sayı küçüldükçe yüzey düzgünleşir. Ra 6,3 kaba, Ra 3,2 normal, Ra 0,8 ince işlenmiş yüzeydir.' },
      { t: 'Üçgeni kapalıysa yüzeyden talaş kaldırılacak. Yuvarlak varsa hiç kaldırılmayacak. Açıksa fark etmez.' },
      { t: 'Antette Ra 3,2 yazıp yanına parantezli işaret konmuşsa: ayrı işareti olmayan bütün yüzeyler Ra 3,2 olacak.', hot: ['antet'] },
      { t: 'Kutulu işaretler şekil ve konum içindir. Bu kutu, okun gösterdiği duvar A yüzeyine 0,05 milimetre içinde dik olacak diyor.', hot: ['kutu', 'duv'] },
      { t: 'En sık göreceklerin bunlar: düzlük, diklik, paralellik, eş eksenlilik, konum ve salgı.' },
      { t: 'Kendi parçanda denemek için Teknik resim sekmesinde “Yüzey işareti”ne, sonra bir kenara dokun.', only: ['b', 'isa'], hot: ['isa'] },
      { q: 'Hangi yüzey daha düzgündür?', show: ['r1', 'r2', 'r3'], only: [], o: [['Ra 6,3', 0, 'En kaba olan bu. Sayı büyüdükçe yüzey kabalaşır.'], ['Ra 3,2', 0, 'Normal işlenmiş yüzey. Daha düzgünü var.'], ['Ra 0,8', 1, 'Doğru. Sayı ne kadar küçükse yüzey o kadar düzgündür.']] },
    ] });
  }

  /* ---------- 10 ---------- */
  {
    const cells = [['ad', 14, 96, 168, 62, 'Parça adı', 'Basamaklı blok', 'b'], ['mal', 182, 96, 118, 62, 'Malzeme', 'Çelik (C45)', 'd'], ['olc', 300, 96, 86, 62, 'Ölçek', '1:1', 'b'], ['ciz', 14, 158, 84, 52, 'Çizen', 'A. Yılmaz', 'd'], ['tar', 98, 158, 84, 52, 'Tarih', '31.12.2026', 'd'], ['tol', 182, 158, 118, 52, 'Genel tolerans', 'ISO 2768-m', 'd'], ['yuz', 300, 158, 86, 52, 'Yüzey', 'Ra 3,2', 'd'], ['no', 14, 210, 168, 52, 'Resim no', 'TR-014', 'd'], ['bir', 182, 210, 118, 52, 'Ölçü birimi', 'mm', 'd'], ['izd', 300, 210, 86, 52, 'İzdüşüm', '', 'd']];
    C.push({ title: 'Antet', items: [
      ...back(at(0, 1, I('sayfa', '<rect class="card" x="24" y="50" width="352" height="250"/>'))), ...at(0, 1, I('cerceve', pa('M40 62H364V288H40Z', 'v') + pa(P(front(90, 150, 1.1).face) + 'Z' + P(leftv(200, 150, 1.1).face) + 'Z' + P(upper(90, 180, 1.1).face) + 'Z', 'm') + pa('M196 238H364M196 238V288M196 256H364M196 272H364M270 238V288M322 238V256', 't')), ring('yer', 190, 232, 180, 62, 4)),
      ...back(at(1, 9, I('zemin', '<rect class="card" x="14" y="96" width="372" height="166"/>'))),
      ...at(1, 9, ...cells.map(([id, x, y, w, h, c, v, k]) => I(id, `<rect class="cel" x="${x}" y="${y}" width="${w}" height="${h}"/>${tx(x + 7, y + 16, c, 's', 'start')}${v ? tx(x + 7, y + h - 14, v, k, 'start') : cone(x + 13, y + 34, true, 0.62)}`, { tap: id, name: c }))),
    ], steps: [
      { t: 'Kağıdın sağ altındaki tabloya antet denir. Parçanın kimlik kartı gibidir. Resme bakmaya buradan başla.', hot: ['yer'] },
      { t: 'Önce parçanın adı ve resim numarası. Numara, resimler birbirine karışmasın diye verilir.', hot: ['ad', 'no'] },
      { t: 'Malzeme, parçanın neyden yapılacağını söyler. Burada C45 çelik.', hot: ['mal'] },
      { t: 'Ölçek, çizimin ne kadar küçültüldüğünü ya da büyütüldüğünü söyler. Burada 1:1, yani gerçek boy.', hot: ['olc'] },
      { t: 'Genel tolerans ve yüzey, üstünde ayrıca bir şey yazmayan her ölçü ve yüzey için geçerlidir.', hot: ['tol', 'yuz'] },
      { t: 'Çizen ve tarih de önemlidir. Elindeki resmin en yeni hâli olduğundan emin ol, eski resimle parça yapma.', hot: ['ciz', 'tar'] },
      { q: 'Parça hangi malzemeden yapılacak? Cevabın yazdığı kutuya dokun.', tap: 'mal', yes: 'Doğru. Malzeme kutusunda C45 çelik yazıyor.', no: 'Orada yazmıyor. Üst sıradaki kutulara bak.' },
    ] });
  }

  C[0].part = 'Temeller';

  /* ================= okuma: programın kendi çıkardığı gerçek resimler ================= */
  /** Gerçek resmi tahtaya koyar: kağıt, ölçü halkaları, bölgeye yakınlaşma */
  const paperOf = (key, id = 'kagit') => {
    const G = D.kagit[key], k = 388 / G.W, ox = 6, oy = 40, X = v => ox + v * k, Y = v => oy + v * k, tr = `translate(${ox} ${oy}) scale(${n1(k * 1000) / 1000})`;
    return { G, k, X, Y, V: G.V, all: [0, 10, 400, 340], items: [I(id + '0', `<rect class="sheetbg" x="${ox}" y="${oy}" width="388" height="${n1(G.H * k)}"/>`), I(id, `<g stroke-linecap="round" stroke-linejoin="round" transform="${tr}">${G.svg}</g>`)],
      area: (a, b, c, d) => { const w = Math.max((c - a) * k, (d - b) * k * 1.05), h = w / 1.05; return [X((a + c) / 2) - w / 2, Y((b + d) / 2) - h / 2, w, h]; }, dim: (i, name = 'o' + i) => { const q = G.hot.find(h => h.id.startsWith(i)); return ring(name, X(q.c[0] - q.w / 2) - 1.5, Y(q.c[1] - q.h / 2) - 1.5, q.w * k + 3, q.h * k + 3, 3); }, box: (name, a, b, c, d, r = 4) => ring(name, X(a), Y(b), (c - a) * k, (d - b) * k, r) };
  };
  const SIX = ['Antet: ad, malzeme, ölçek', 'Görünüşler: genel şekil', 'En büyük ölçüler', 'Basamak, kanal, delik', 'Tolerans ve yüzey', 'Eksik varsa sor'], six = (id, y0 = 52) => I(id, SIX.map((t, i) => `<circle class="num" cx="62" cy="${y0 + i * 50}" r="16"/>${tx(62, y0 + 6 + i * 50, i + 1, 'nn')}${tx(92, y0 + 6 + i * 50, t, 'l', 'start')}`).join(''));

  /* ---------- 11 ---------- */
  {
    const S = paperOf('blok'), { V, area, dim, box } = S, vr = (n, v, p = 4) => box(n, v[0] - p, v[1] - p, v[0] + v[2] + p, v[1] + v[3] + p), views = [44, 26, 230, 158];
    C.push({ part: 'Okuma', title: 'Okuma sırası', items: [...at(0, 1, six('alti')), ...at(1, 9, S.items), ...at(9, 10, six('alti2')),
      ...at(2, 3, box('oant', 107, 164, 287, 200)), ...at(3, 4, vr('og1', V.front), vr('og2', V.side), vr('og3', V.top)), ...at(4, 5, dim('genelX'), dim('genelY'), dim('genelZ')), ...at(5, 6, dim('kadX0'), dim('kadY0'), dim('kadYs0'), dim('kadZ1')), ...at(6, 7, dim('deltop'), dim('yertop')), ...at(7, 8, box('otol', 183.5, 178.5, 229.5, 189.5, 3), box('oyuz', 230, 178.5, 259, 189.5, 3)),
    ], steps: [
      { t: 'Eline yeni bir resim gelince nereden başlayacaksın? Hep aynı altı adımı izle, hiçbir şeyi kaçırmazsın.' },
      { t: 'Şimdi bu sırayla gerçek bir resim okuyalım. İki parmağınla büyütüp istediğin yere bakabilirsin.', cam: S.all },
      { t: 'Bir, antet. Adı basamaklı blok, malzemesi C45 çelik, ölçeği 1:1. Kütlesi 370 gram.', cam: area(104, 150, 290, 204) },
      { t: 'İki, görünüşler. Önden L gibi, yandan kanallı, üstten delikli. Köşedeki üç boyutlu resim de yardım eder.', cam: area(48, 22, 270, 160) },
      { t: 'Üç, en büyük ölçüler: 60, 40 ve 35. Keseceğin ham malzeme bunlardan biraz büyük olmalı.', cam: area(...views) },
      { t: 'Dört, basamak ve kanal. Taban 15 yüksek, basamak soldan 38’de. Kanal 18 geniş, tabanı yerden 23 yukarıda.', cam: area(...views) },
      { t: 'Yine dört, delik. Çapı 12, ortası soldan 19’da. Öbür yönde ölçü yok, çünkü delik tam ortada. Eksen çizgisi bunu gösteriyor.', cam: area(52, 86, 162, 160) },
      { t: 'Beş, tolerans ve yüzey. Ölçülerin yanında özel bir şey yok, demek ki antetteki ISO 2768-m ve Ra 3,2 geçerli.', cam: area(104, 150, 290, 204) },
      { t: 'Altı, eksik var mı? Bir ölçü eksikse ya da bir yeri anlamadıysan işe başlamadan sor. Tahminle parça yapılmaz.', cam: S.all },
      { t: 'Altı adımı aklında tut. İstersen bu ekranın resmini çek, elinin altında dursun.' },
      { q: 'Yeni bir resim aldın. Önce nereye bakarsın?', only: [], f: { ...ISO, x: 200, y: 190, s: 3, sway: 1, free: 1 }, o: [['Deliklerin çapına', 0, 'Delikler dördüncü adım. Önce parçanın ne olduğunu öğren.'], ['Antete', 1, 'Doğru. Ad, malzeme, ölçek ve birim orada yazar.'], ['Toleranslara', 0, 'Tolerans beşinci adım. Önce antet.']] },
    ] });
  }

  /* ---------- 12: kutudan oyarak gözünde canlandırma ---------- */
  {
    const cut1 = [0, 38, 15, 35, 0, 40], cut2 = [38, 60, 23, 35, 11, 29], M = [solid({ size: [60, 35, 40] }), solid({ size: [60, 35, 40], cuts: [cut1] }), solid({ size: [60, 35, 40], cuts: [cut1, cut2] })].map(s => mesh(s, triangulate));
    const K = 2.3, F = front(36, 122, K), U = upper(36, 176, K), Sv = leftv(226, 122, K), pos = { ...ISO, x: 306, y: 246, s: 1.9 }, st = (m, o = {}) => ({ ...pos, m, ...o }), R = (id, x, y, w, h) => I(id, `<rect class="yok" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"/>`), O = (id, ...q) => I(id, q.map(([x, y, w, h]) => `<rect class="kut" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"/>`).join(''));
    const reg = (id, x, y, w, h, n) => I(id, `<rect class="reg" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}"/>`, { tap: id, name: n });
    C.push({ title: 'Gözünde canlandırma', items: [
      ...at(0, 9, drawF('F', F), drawU('U', U), drawL('S', Sv)), ...at(0, 9, T('Fn', F.x(30), F.y(35) - 10, 'Ön', 'n'), T('Un', U.x(30), U.z(40) + 18, 'Üst', 'n'), T('Sn', Sv.z(20), Sv.y(35) - 10, 'Sol yan', 'n')),
      ...at(1, 2, O('kutu', [F.x(0), F.y(35), 60 * K, 35 * K], [U.x(0), U.z(0), 60 * K, 40 * K], [Sv.z(0), Sv.y(35), 40 * K, 35 * K])), ...at(2, 3, R('bos1', F.x(0), F.y(35), 38 * K, 20 * K)), ...at(3, 4, R('bos2', Sv.z(11), Sv.y(35), 18 * K, 12 * K)),
      ...at(4, 5, I('hiza', pa(P([[F.x(13), F.y(0) + 3], [U.x(13), U.z(20)]]) + P([[F.x(25), F.y(0) + 3], [U.x(25), U.z(20)]]), 'k')), I('dlk', pa(F.hole, 'h') + ci(...U.c))),
      ...at(5, 6, I('yuz', `<path class="alan" d="${P([[U.x(0), U.z(0)], [U.x(38), U.z(0)], [U.x(38), U.z(40)], [U.x(0), U.z(40)]])}Z"/>` + pa(P([[F.x(0), F.y(15)], [F.x(38), F.y(15)]]) + P([[Sv.z(0), Sv.y(15)], [Sv.z(40), Sv.y(15)]]), 'hotl'))),
      ...at(6, 7, reg('a', U.x(0), U.z(0), 38 * K, 40 * K, 'Alçak basamağın üstü'), reg('b', U.x(38), U.z(0), 22 * K, 11 * K, 'Arkadaki yüksek yer'), reg('kn', U.x(38), U.z(11), 22 * K, 18 * K, 'Kanalın tabanı'), reg('c', U.x(38), U.z(29), 22 * K, 11 * K, 'Öndeki yüksek yer'), I('cizgi', `<path class="hotl dash" d="${P([[F.x(38), F.y(23)], [F.x(60), F.y(23)]])}"/>`)), ...at(98, 99, I('iz', pa(P([[F.x(38), F.y(23)], [F.x(38), U.z(20)]]) + P([[F.x(60), F.y(23)], [F.x(60), U.z(20)]]), 'k'))),
    ], steps: [
      { t: 'Okumanın en zor kısmı, düz görünüşlerden parçayı gözünde canlandırmak. Kolay yolu şu: parçayı bir kutudan oyar gibi düşün.', f: st('blok', { sway: 1, free: 1 }) },
      { t: 'Önce en dış ölçülere bak. 60 genişlik, 35 yükseklik, 40 derinlik. Parça bu kutunun içinde bir yerde.', f: st(M[0], { sway: 1, free: 1 }) },
      { t: 'Ön görünüşe bak: sol üst köşe boş. Demek ki kutunun sol üstü, önden arkaya boydan boya kesilmiş.', f: st(M[1], { sway: 1, free: 1 }) },
      { t: 'Şimdi yan görünüş: üstte bir çentik var. Demek ki yüksek kısımda soldan sağa bir kanal açılmış.', f: st(M[2], { sway: 1, free: 1 }) },
      { t: 'Üstte bir daire, önde aynı hizada iki kesik çizgi var. İkisi birlikte delik demektir, hem de boydan boya.', f: st('blok', { sway: 1, free: 1 }), hot: ['dlk'] },
      { t: 'Bir yüzü üç görünüşte de bul. Basamağın üstü, üstten bakınca bir alandır; önden ve yandan bakınca yalnızca bir çizgi.', f: st('blok', { sway: 1, free: 1, paint: [[[D.basamak], '#e8450c', 0.9]] }) },
      { q: 'Öndeki turuncu kesik çizgi, üst görünüşte hangi yüz? Üstüne dokun.', tap: 'kn', yes: 'Doğru. Çizginin iki ucundan aşağı in, kanalın tabanına gelirsin. Yanlardaki duvarlar onu önden saklıyor.', no: id => (id === 'a' ? 'O basamağın üstü. Önden bakınca daha solda ve kalın çizgidir.' : 'O yüksek yerin üstü. Önden bakınca en tepedeki çizgidir.'), after: { show: ['iz'], f: st('blok', { free: 1, paint: [[[D.taban], '#e8450c', 0.9]] }) } },
    ] });
  }

  /* ---------- 13: torna parçası ---------- */
  {
    const S = paperOf('mil'), { area, dim, box } = S, A = [46, 28, 196, 98], mil = { m: 'kmil', yaw: -32, pitch: 24, t: [67.5, 0, 0], x: 200, y: 190, s: 2.35 };
    C.push({ title: 'Torna parçası okuma', items: [...at(0, 12, S.items),
      ...at(2, 3, dim('t25'), dim('cap17'), dim('cap15'), dim('cap10')), ...at(3, 4, dim('kadX0'), dim('kadX1'), dim('kadX2'), dim('genelX')), ...at(5, 6, dim('kanalg'), dim('kanalb'), dim('kanaly')), ...at(6, 7, dim('kama')), ...at(7, 8, dim('t25', 'ot2'), box('ora', 56.5, 36.6, 81.5, 46.4)), ...at(9, 10, dim('f3k')), ...at(98, 99, box('cev', 163, 76, 190, 90)),
    ], steps: [
      { t: 'Tornada yapılan parçaların resmi biraz farklıdır. Bu bir mil. Kendi ekseni etrafında döndüğü için hep yuvarlaktır.', only: [], f: { ...mil, sway: 1, free: 1 } },
      { t: 'Resminden de belli: ortasından boydan boya eksen çizgisi geçiyor, ölçülerin başında Ø var. İkisini görünce torna parçası de.', cam: S.all },
      { t: 'Önce çapları oku, soldan sağa: 25, 35, 30, 20. En büyüğü 35. Ham çubuk bundan biraz kalın seçilir, mesela 40.', cam: area(...A) },
      { t: 'Sonra boyları oku. Bunlar alttaki yatay ölçüler: 30, 50, 30. Hepsinin altındaki uzun ölçü toplam boy, 135.', cam: area(...A) },
      { q: 'En sağdaki ince kısmın boyu yazmıyor. Kaç mm olduğunu bul.', cam: area(...A), o: [['20', 0, '20 o kısmın çapı, boyu değil.'], ['25', 1, 'Doğru. 135 eksi 30, 50 ve 30; geriye 25 kalır. Yazılmayan ölçü böyle bulunur.'], ['30', 0, 'Yanındaki kısmın boyu 30. Son kısmı toplamdan çıkararak bul.']], after: { show: ['cev'] } },
      { t: 'Üstteki uzun yuva kama kanalıdır, dişliyi mile kilitleyen kama buraya oturur. Genişliği 10, boyu 36, soldan 37’de başlıyor.', cam: area(50, 100, 196, 160) },
      { t: 'Derinliği yandan okunur. Kanalın tabanından milin altına 30 yazıyor. Çap 35 olduğuna göre kanal 5 derin.', cam: area(210, 28, 288, 90) },
      { t: 'Soldaki uçta iki işaret var: h6 ve Ra 0,8. Dar tolerans ile düzgün yüzey bir aradaysa orası çoğu zaman taşlanır, rulman gibi bir parça oturur.', cam: area(48, 30, 100, 84) },
      { q: 'Ø25 h6 yazan yeri ölçtün, 25,01 çıktı. Uygun mu?', s: 'Çap 25, küçük ha altı yazan yeri ölçtün, 25 virgül sıfır bir çıktı. Uygun mu?', cam: area(48, 30, 100, 84), o: [['Evet, fark çok az', 0, 'h6 milde üst sınır tam 25,000. 25,01 bunu aşıyor.'], ['Hayır, en çok 25,000 olabilir', 1, 'Doğru. Küçük h milde üst sınır yazan sayının kendisidir. Biraz daha taşlanırsa kurtulur.'], ['Resimden anlaşılmaz', 0, 'Anlaşılır. Küçük h ile yazılan mil, yazan çapı hiç geçmez.']] },
      { t: '2× 1,5×45° iki uçta da pah var demek. Hem eli kesmesin hem de mil yerine kolay girsin diye kırılır.', cam: area(140, 24, 200, 74) },
      { t: 'Hepsini birleştir: Ø40 çubuktan 135 boyunda, dört çaplı, bir kama kanallı, sol ucu taşlanmış bir mil. Resmi okudun.', only: [], f: { ...mil, sway: 1, free: 1 } },
    ] });
  }

  /* ---------- 14: kesitli resim ---------- */
  {
    const S = paperOf('flans'), { V, area, dim, box } = S, fl = { m: 'flans', yaw: -30, pitch: 30, t: [0, 18, 0], x: 200, y: 190, s: 2.6 }, FA = [48, 14, 186, 84], TA = [52, 80, 172, 160];
    C.push({ title: 'Kesitli resim okuma', items: [...at(0, 14, S.items),
      ...at(2, 3, box('oa1', 60, 118, 70, 138), box('oa2', 134, 118, 144, 138)), ...at(4, 5, dim('ic16')), ...at(5, 6, dim('cap60'), dim('cap30'), dim('genelY'), dim('kadY0')), ...at(7, 8, dim('deltop'), dim('halkatop')), ...at(9, 10, dim('f8k'), dim('f9k')), ...at(98, 99, dim('genelY', 'c40'), dim('kadY0', 'c14'), dim('deltop', 'c6')),
    ], steps: [
      { t: 'Bu bir flanş: boruyu ya da mili başka bir parçaya cıvatayla bağlayan yuvarlak parça. İçi delik olduğu için resmi kesitli çizilir.', only: [], f: { ...fl, sway: 1, free: 1 } },
      { t: 'Resimde iki ipucu var: üstte KESİT A-A yazıyor, ön görünüş de taralı. Demek ki içini görüyorsun.', s: 'Resimde iki ipucu var: üstte kesit A A yazıyor, ön görünüş de taralı. Demek ki içini görüyorsun.', cam: area(...FA) },
      { t: 'Önce nereden kesildiğini bul. Üst görünüşte A okları arasındaki çizgi tam ortadan geçiyor. Oklar baktığın yönü gösterir.', cam: area(...TA) },
      { t: 'Öndeki yarıyı kaldırdığını düşün. Kesit görünüş, geriye kalan yarının kesilen yüzüdür.', only: [], f: [{ ...fl, ms: 500 }, { ...fl, yaw: 0, pitch: 14, ms: 1700, wait: 300, cut: [[0, 0, 1], 61, 0] }] },
      { t: 'Taralı yerler malzeme, beyaz yerler boşluk. Ortadaki boşluk Ø32 mil deliği. Yanlardaki iki dar boşluk cıvata delikleri.', cam: area(...FA) },
      { t: 'Dış ölçüler: taban Ø120, üstteki göbek Ø60. Taban 14 kalın, parçanın tamamı 40 yüksek.', cam: area(...FA) },
      { q: 'Göbek, tabanın üstünden kaç mm yukarı çıkıyor?', cam: area(...FA), o: [['14', 0, '14 tabanın kalınlığı.'], ['40', 0, '40 en alttan en üste kadar olan yükseklik.'], ['26', 1, 'Doğru. 40 eksi 14, 26 eder.']], after: { show: ['c40', 'c14'] } },
      { t: '6×Ø11 eşit aralıklı: aynı delikten altı tane, bir çemberin üstüne eşit dizilmiş. O çemberin çapı da Ø94.', cam: area(...TA) },
      { q: 'Yan yana iki cıvata deliğinin arası kaç derecedir?', cam: area(...TA), o: [['45°', 0, '45 derece olsaydı sekiz delik sığardı.'], ['60°', 1, 'Doğru. Tam daire 360 derece, altıya bölünce 60 eder.'], ['90°', 0, '90 derece dört delikte olur.']], after: { show: ['c6'] } },
      { t: 'R6, göbekle tabanın birleştiği köşenin yuvarlaklığı. 3× 1,5×45° ise üç kenarda aynı pah var demek.', cam: area(...FA) },
      { t: 'Ölçeğe de dikkat et: 1:2 yazıyor. Kağıtta 60 mm görünen taban gerçekte 120 mm. Sen hep yazan sayıya bak.', cam: area(104, 150, 290, 204) },
      { t: 'İşte okuduğun parça. Çevirip bak: resimde gördüğün her şey üstünde.', only: [], f: { ...fl, sway: 1, free: 1 } },
    ] });
  }

  /* ---------- 15: en çok karışanlar ---------- */
  {
    const size = [70, 45, 45], on = solid({ size, cuts: [[0, 70, 25, 45, 28, 45]] }), arka = solid({ size, cuts: [[0, 70, 25, 45, 0, 17]] }), A = view(on, 'on'), B = view(arka, 'on'), k = 2, sheet2 = (x, r, no) => `<rect class="card" x="${x}" y="96" width="150" height="180" rx="3"/>${`<g transform="translate(${x + 26} 118)">${pa(P(front(0, 56, 1.6).face) + 'Z', 'm')}</g>`}${tx(x + 75, 214, 'TR-014', 'd')}${tx(x + 75, 254, `Revizyon ${r}`, 'b')}${no ? pa(`M${x + 24} 112l102 148m0-148l-102 148`, 'no') : ''}`;
    C.push({ title: 'En çok karışanlar', items: [
      ...at(0, 1, I('c1', ci(104, 170, 34) + pa('M70 170H138', 't') + tip(70, 170, 180) + tip(138, 170, 0) + tx(104, 163, 'Ø20', 'd')), I('c2', ci(278, 170, 68) + pa('M278 170H346', 't') + tip(346, 170, 0) + ci(278, 170, 2, 'v') + tx(312, 163, 'R20', 'd')), T('c1t', 104, 272, 'çapı 20', 'n'), T('c2t', 278, 272, 'çapı 40', 'n')),
      ...at(1, 2, I('d1', ci(108, 160, 46) + pa('M46 160H170M108 98V222', 'c')), T('d1t', 108, 252, 'Ø10', 'b'), T('d1a', 108, 276, 'düz delik', 'n'), I('d2', ci(292, 160, 39) + '<path class="t" d="M338 160A46 46 0 1 0 292 206"/>' + pa('M230 160H354M292 98V222', 'c')), T('d2t', 292, 252, 'M10', 'b'), T('d2a', 292, 276, 'dişli delik', 'n')),
      ...at(2, 3, I('g1', drawing(A, 30, 60, k)), I('g2', drawing(B, 230, 60, k)), I('p1', picture(on, { x: 100, y: 250, s: 1.45 })), I('p2', picture(arka, { x: 300, y: 250, s: 1.45 })), T('g1t', 100, 176, 'basamak önde', 'n'), T('g2t', 300, 176, 'basamak arkada', 'n')),
      ...at(3, 4, I('inc', '<rect class="card" x="60" y="84" width="280" height="190" rx="4"/>' + tx(200, 128, 'UNITS: INCH', 's') + tx(200, 180, '.500', 'h1') + tx(200, 236, '0,5 × 25,4 = 12,7 mm', 'b'))),
      ...at(4, 5, I('rA', sheet2(36, 'A', 1)), I('rB', sheet2(214, 'B'))),
    ], steps: [
      { t: 'R ile Ø en çok karışandır. R yarıçap, Ø çap. R20 yazan yuvarlak, Ø20’nin iki katı büyüktür.', s: 'Yarıçap ile çap en çok karışandır. re 20 yazan yuvarlak, çap 20 yazanın iki katı büyüktür.' },
      { t: 'Ø10 düz delik, M10 dişli deliktir. M10 için önce 8,5 matkapla delinir, sonra diş açılır.' },
      { t: 'Kesik çizgiyi görünen kenar sanma. Bu iki parçanın dış hattı aynı. Birinde basamak önde, öbüründe arkada. Farkı yalnızca çizgi söylüyor.' },
      { t: 'Amerikan resimlerinde ölçü inç olabilir. 1 inç 25,4 mm eder. Antette birime bak, inç yazıyorsa her sayıyı 25,4 ile çarp.' },
      { t: 'Resim değişince yeni harf ya da numara alır, buna revizyon denir. Eski revizyonla yapılan parça işe yaramaz, elindekinin son hâli olduğunu sor.' },
      { q: 'Köşede R10 yazıyor. O yayı tam daireye tamamlasan çapı kaç mm olur?', only: [], f: { ...ISO, x: 200, y: 190, s: 3, sway: 1, free: 1 }, o: [['5', 0, 'Yarıçapı ikiye bölme, ikiyle çarp.'], ['10', 0, '10 yarıçap. Çap onun iki katı.'], ['20', 1, 'Doğru. Çap, yarıçapın iki katıdır.']] },
      { q: 'Antette INCH yazıyor, ölçü 2.000. Kaç mm eder?', only: [], f: { ...ISO, x: 200, y: 190, s: 3, sway: 1, free: 1 }, o: [['2', 0, '2 inç yazıyor, 2 mm değil.'], ['50,8', 1, 'Doğru. 2 çarpı 25,4, 50,8 eder.'], ['2000', 0, 'Amerikan yazımında nokta virgül yerine geçer: 2.000 iki demektir.']] },
    ] });
  }

  /* ---------- 16: L braketi kendin oku ---------- */
  {
    const S = paperOf('braket'), { area, dim, box } = S, br = { m: 'braket', yaw: 38, pitch: 28, t: [35, 26, 0], x: 200, y: 190, s: 3 };
    const gen = area(70, 34, 212, 162);
    C.push({ title: 'Sıra sende', items: [...at(0, 10, S.items), ...at(98, 99, box('sMal', 183.5, 164, 229.5, 178), dim('genelX', 's70'), dim('kadX0', 's10'), dim('kadY0', 's10b'), dim('deltop', 's9'), dim('yerside', 's42'), dim('yertop1', 's28'), dim('f4k', 's4'))], steps: [
      { t: 'Sıra sende. Bu bir L braketin resmi. İki parmağınla büyüt, her yerine bak, sonra Devam de. Sorularda cevabı resimden bulacaksın.', cam: S.all },
      { q: 'Parça hangi malzemeden yapılacak?', cam: area(100, 120, 292, 206), o: [['Çelik', 0, 'Malzeme kutusuna bir daha bak.'], ['Alüminyum', 1, 'Doğru. Antette Alüminyum (6061) yazıyor.'], ['Pirinç', 0, 'Malzeme kutusuna bir daha bak.']], after: { show: ['sMal'], cam: area(104, 150, 290, 204) } },
      { q: 'Parçanın soldan sağa gerçek genişliği kaç mm?', cam: gen, o: [['35', 0, '35 kağıttaki boyu. Ölçek 1:2 olduğu için yarısı görünüyor.'], ['70', 1, 'Doğru. Ölçek 1:2 olsa da yazan sayı gerçek ölçüdür.'], ['140', 0, 'Yazan sayıyı çarpma. O zaten gerçek ölçü.']], after: { show: ['s70'], cam: area(74, 38, 146, 100) } },
      { q: 'İki kolun da et kalınlığı kaç mm?', cam: gen, o: [['8', 0, '8 iç köşenin yarıçapı, başında R var.'], ['10', 1, 'Doğru. Hem dik kolda hem tabanda 10 yazıyor.'], ['16', 0, '16 yan duvardaki deliğin çapı.']], after: { show: ['s10', 's10b'], cam: area(74, 38, 146, 100) } },
      { q: '2×Ø9 yazısının hemen altındaki satır ne demek?', s: 'İki çarpı çap 9 yazısının hemen altındaki satır ne demek?', cam: area(74, 100, 154, 156), o: [['Cıvata başı için 15 çapında, 5 derin yuva', 1, 'Doğru. Cıvatanın başı bu yuvaya gömülür, dışarı çıkmaz.'], ['15 tane 5 mm delik', 0, 'Adet çarpı işaretiyle yazılır. Burada Ø15 çap demek.'], ['Delik 15 mm derin olacak', 0, 'Derinlik aşağı oklu işaretten sonra yazar, yani 5.']], after: { show: ['s9'] } },
      { q: 'Yan duvardaki deliğin ortası yerden kaç mm yukarıda?', cam: gen, o: [['16', 0, '16 deliğin çapı.'], ['42', 1, 'Doğru. Sol yan görünüşte yerden deliğin ortasına 42 yazıyor.'], ['60', 0, '60 parçanın toplam yüksekliği.']], after: { show: ['s42'], cam: area(150, 38, 206, 96) } },
      { q: 'Tabandaki iki deliğin ortaları arası kaç mm?', cam: gen, o: [['15', 0, '15 cıvata başı yuvasının çapı.'], ['28', 1, 'Doğru. Üst görünüşün sağındaki dikey ölçü.'], ['50', 0, '50, deliklerin soldan uzaklığı. Parçanın derinliği de 50.']], after: { show: ['s28'], cam: area(74, 100, 154, 156) } },
      { q: 'Kaç köşe 10 mm yarıçapla yuvarlatılacak?', cam: gen, o: [['1', 0, 'Bir kez yazılmış ama başında 4× var.'], ['2', 0, 'Üst görünüşte iki tanesi görünüyor. Öbür ikisi dik kolun tepesinde.'], ['4', 1, 'Doğru. 4×R10: ikisi tabanda, ikisi dik kolun üst köşelerinde.']], after: { show: ['s4'], cam: area(74, 100, 154, 156) } },
      { t: 'Bütün bir resmi kendin okudun. Parça bu. Çevir, sorulardaki yerleri üstünde bul.', only: [], f: { ...br, sway: 1, free: 1 } },
    ] });
  }

  /* ---------- 17: sınav ---------- */
  {
    const S = paperOf('blok'), F = front(48, 262, 5), H = (id, d, n) => I(id, `<path class="hit" d="${d}"/>`, { tap: id, name: n }), T2 = solid({ size: [60, 42, 36], cuts: [[0, 20, 12, 42, 0, 36], [40, 60, 12, 42, 0, 36]], holes: [{ ax: 2, c: [30, 29], r: 6 }] }), FC = faces(T2), of = (ax, sg) => FC.map((f, i) => [f, i]).filter(([f]) => f.ax === ax && f.sg === sg).map(q => q[1]);
    const q2 = { m: mesh(T2, triangulate), yaw: -36, pitch: 26, t: [30, 21, 18], x: 200, y: 190, s: 3.3, sway: 1, free: 1, paint: [[of(2, 1), COL.on, 0.62], [of(1, 1), COL.ust, 0.62], [of(0, -1), COL.sol, 0.62]] };
    C.push({ title: 'Kendini dene', test: 1, items: [...at(0, 1, S.items), ...at(2, 3, drawF('F', F), H('hv', P(F.face) + 'Z', 'Kalın düz çizgi'), H('hh', F.hole + F.slot, 'Kesik çizgi'), H('hc', F.axis, 'Uzun kısa ince çizgi'))], steps: [
      { q: 'Üst görünüşe bak. Kanalın genişliği kaç mm?', cam: S.area(56, 96, 164, 160), o: [['11', 0, '11, kanalın kenardan uzaklığı.'], ['18', 1, 'Doğru. Kanalın iki kenarı arası 18.'], ['40', 0, '40, parçanın toplam derinliği.']] },
      { q: 'Mavi tarafından bak. Bu parçanın ön görünüşü hangisi?', f: q2, pics: [
        [thumb(['<path class="m" d="M16 78H104V60H75V16H45V60H16Z"/>']), 'Ters T, deliksiz', 0, 'Şekil doğru ama delik önden görünür, dairesi eksik.'], [thumb(['<path class="m" d="M16 24H104V77H16ZM45 24V77M75 24V77"/>']), 'Dikdörtgen, içinde iki çizgi', 0, 'Bu, parçanın üstten görünüşü.'], [thumb(['<path class="m" d="M16 78H104V60H75V16H45V60H16Z"/>', ci(60, 35, 9, 'm')]), 'Ters T, içinde daire', 1, 'Doğru. Önden bakınca ters T ve delik görünür.'],
      ] },
      { q: 'Eksen çizgisi hangisi? Üstüne dokun.', tap: 'hc', yes: 'Doğru. Uzun kısa giden ince çizgi deliğin ortasını gösterir.', no: 'O değil. Uzun, kısa, uzun giden ince çizgiyi ara.' },
      { q: 'Delik Ø20 H7, mil Ø20 h6. Mil deliğe girer mi?', s: 'Delik çap 20 büyük ha yedi, mil çap 20 küçük ha altı. Mil deliğe girer mi?', f: { m: 'mil', yaw: -32, pitch: 24, t: [40, 0, 0], x: 200, y: 190, s: 3.2, sway: 1, free: 1 }, o: [['Evet, neredeyse boşluksuz', 1, 'Doğru. Mil en çok 20,000, delik en az 20,000 olabilir.'], ['Hayır, mil daha büyük', 0, 'Küçük h ile yazılan mil hiçbir zaman 20,000’i geçmez.'], ['Evet, içinde sallanır', 0, 'Aradaki boşluk en fazla 0,034 mm. Sallanmaz.']] },
      { q: 'Ölçek 2:1, ölçü 30 yazıyor. Kağıttaki çizgi kaç mm görünür?', f: { ...ISO, x: 200, y: 190, s: 3, sway: 1, free: 1 }, o: [['15', 0, 'Bu, 1:2 ölçekte olurdu.'], ['30', 0, '30 parçanın gerçek ölçüsü. Kağıtta iki katı görünür.'], ['60', 1, 'Doğru. 2:1 iki kat büyük çizim demek.']] },
      { q: 'Resimde bir ölçü eksik. Ne yaparsın?', f: { ...ISO, x: 200, y: 190, s: 3, sway: 1, free: 1 }, o: [['Kağıttan cetvelle ölçerim', 0, 'Kağıt küçültülmüş olabilir, yanıltır.'], ['Resmi çizene sorarım', 1, 'Doğru. Eksik ölçü çizene sorulur ve resme yazdırılır.'], ['Göz kararı yaparım', 0, 'Tahminle yapılan parça çoğu zaman hurda olur.']] },
      { end: 1, t: 'Dersi bitirdin. Okumayı elinde tutmanın yolu tekrar etmek. Okuma çalışmasında her seferinde yeni bir parça çıkar.', f: { ...ISO, x: 200, y: 190, s: 3.2, sway: 1, free: 1 } },
    ] });
  }

  /* ---------- okuma çalışması: soruları practice.js üretir ---------- */
  {
    const s = solid({ size: [70, 45, 45], cuts: [[0, 30, 20, 45, 0, 45], [45, 60, 30, 45, 0, 45]] }), [A, B, G] = ['on', 'ust', 'sol'].map(n => view(s, n)), k = 1.9, X = 60, Y = 70, g = 26;
    C.push({ part: 'Çalışma', title: 'Okuma çalışması', drill: 1, menu: { items: at(0, 1, I('A', drawing(A, X, Y, k)), I('G', drawing(G, X + 70 * k + g, Y, k)), I('B', drawing(B, X, Y + 45 * k + g, k))), step: { menu: 1, t: 'Ne çalışmak istersin? Her soruda yeni bir parça çıkar, istediğin kadar tekrar edebilirsin.', f: { m: mesh(s, triangulate), yaw: -40, pitch: 28, t: [35, 22.5, 22.5], x: X + 70 * k + g + 45, y: Y + 45 * k + g + 44, s: 1.3, sway: 1, free: 1 } } },
      result: (res, step) => ({ step, items: at(0, 1, I('sn', tx(200, 128, `${res.filter(v => v).length} / ${res.length}`, 'h1') + res.map((v, i) => { const x = 74 + (i % 5) * 63, y = 196 + (i > 4) * 62; return `<g class="${v ? 'ok' : 'nok'}"><circle cx="${x}" cy="${y}" r="20"/>${v ? pa(`M${x - 9} ${y}l7 7 12-14`, 'w2') : pa(`M${x - 7} ${y - 7}l14 14m0-14l-14 14`, 'w2')}</g>`; }).join(''))) }) });
  }
  return C;
}

/** Yazıdaki kısaltmaları sesli okunacak hâle getirir */
export const spoken = t => t.replace(/(\d+)×Ø/g, '$1 çarpı çap ').replace(/Ø(\d)/g, 'çap $1').replace(/Ø/g, 'çap işareti').replace(/ ?↧(\d)/g, ', derinliği $1').replace(/⌴/g, 'düz gömme').replace(/⌵/g, 'havşa').replace(/±/g, 'artı eksi ').replace(/(\d)× ?(\d)/g, '$1 çarpı $2').replace(/ × /g, ' çarpı ').replace(/°/g, ' derece').replace(/1:1/g, 'bire bir').replace(/1:2/g, 'bire iki').replace(/2:1/g, 'ikiye bir').replace(/\bH7\b/g, 'büyük ha yedi').replace(/\bh6\b/g, 'küçük ha altı').replace(/ISO 2768-m/g, 'iso yirmi yedi altmış sekiz em').replace(/\bM(\d+)/g, 'em $1').replace(/\bR(\d+)/g, 're $1').replace(/\bC45\b/g, 'ce kırk beş').replace(/\bRa\b/g, 'ra').replace(/\bmm\b/g, 'milimetre').replace(/ \/ /g, ' bölü ').replace(/’/g, '');
