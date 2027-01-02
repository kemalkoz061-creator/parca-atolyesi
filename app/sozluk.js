// sozluk.js — Giriş sayfasındaki ansiklopedinin maddeleri: işaretler, çizgiler, görünüşler. Her madde {id, t, ara, svg, d, c, s}
// c ve s, konunun "Teknik resim" dersindeki bölümü ve adımıdır (sıfırdan sayılır).
import { n1, P, pa, ci, tx, tip, go, dh, dv, ld, cast, cone, sym } from './sema.js';

const box = (x, y, w, h, k = 'm') => pa(`M${x} ${y}h${w}v${h}h${-w}Z`, k);
/** Dikdörtgen alana 45° tarama */
const hat = (x, y, w, h, s = 6.5) => { let d = ''; for (let c = s; c < w + h; c += s) d += `M${n1(x + Math.max(0, c - h))} ${n1(y + Math.min(h, c))}L${n1(x + Math.min(w, c))} ${n1(y + Math.max(0, c - w))}`; return pa(d, 'hl'); };
const big = (t, x = 48, y = 47, k = 'sg') => tx(x, y, t, k), g = (...q) => q.map(v => (typeof v === 'string' ? v : v.svg)).join('');
/** Basamaklı bloğun üç boyutlu küçük resmi; seçilen yüz boyanır */
export const iso = (hot = '', o = {}) => {
  const C = { on: '#3d55e0', ust: '#0f8f86', sol: '#c2412d' }, W = { yaw: -40, pitch: 28, t: [30, 17.5, 20], x: 48, y: 37, s: 0.98, ...o };
  return [['sol', 'p3', [[38, 15, 0], [38, 35, 0], [38, 35, 40], [38, 15, 40]]], ['ust', 'p2', [[38, 35, 0], [60, 35, 0], [60, 35, 40], [38, 35, 40]]], ['sol', 'p3', [[0, 0, 0], [0, 15, 0], [0, 15, 40], [0, 0, 40]]], ['ust', 'p2', [[0, 15, 0], [38, 15, 0], [38, 15, 40], [0, 15, 40]]], ['on', 'p1', [[0, 0, 40], [60, 0, 40], [60, 35, 40], [38, 35, 40], [38, 15, 40], [0, 15, 40]]]]
    .map(([n, k, q]) => `<path class="${k}"${hot === n ? ` style="fill:${C[n]}"` : ''} d="${P(q.map(p => cast(p, W)))}Z"/>`).join('');
};
const el = (x, y, k = 1, c = 'm') => pa(`M${x} ${y}h${60 * k}v${-35 * k}h${-22 * k}v${20 * k}h${-38 * k}Z`, c); // bloğun ön görünüşü
/* yüzey işareti: ucu (x, y); tür '' temel, 'bar' talaş kaldırılacak, 'no' kaldırılmayacak */
const mark = (x, y, t, k = '', s = 1) => pa(`M${x} ${y}l${-9 * s} ${-15 * s}M${x} ${y}l${18 * s} ${-31 * s}h${(t ? 12 + t.length * 7.4 : 10) * s}${k === 'bar' ? `M${x - 9 * s} ${y - 15 * s}h${18 * s}` : ''}`, 'g') + (k === 'no' ? ci(x, y - 10.5 * s, 5.2 * s, 'g') : '') + (t ? tx(x + 21 * s, y - 13 * s, t, 'd', 'start') : '');
/* geometrik tolerans kutusu */
const GEO = { duz: 'M-9 5l6-10h12l-6 10z', dog: 'M-9 0h18', dai: 'M-7.500 0a7.500 7.500 0 1 0 15 0a7.500 7.500 0 1 0-15 0', sil: 'M-5 0a5 5 0 1 0 10 0a5 5 0 1 0-10 0M-10 8L-3-8M3 8L10-8', par: 'M-7 8L-1-8M1 8L7-8', dik: 'M0-8V7M-9 7h18', egi: 'M9 7H-9L7-7', kon: 'M-6 0a6 6 0 1 0 12 0a6 6 0 1 0-12 0M-10 0h20M0-10v20', ese: 'M-8 0a8 8 0 1 0 16 0a8 8 0 1 0-16 0M-4 0a4 4 0 1 0 8 0a4 4 0 1 0-8 0', sim: 'M-6-5.500h12M-10 0h20M-6 5.500h12', sal: 'M-7 7L3-3', tsa: 'M-10 7L-3 0M0 7L7 0M-10 7H0' };
const at0 = (x, y, s) => `<g transform="translate(${x} ${y})">${s}</g>`, geo = k => pa(GEO[k], 'g') + (k === 'sal' ? tip(7, -7, -45, 9) : k === 'tsa' ? tip(0, -3, -45, 8) + tip(10, -3, -45, 8) : '');
const frame = (k, v, r) => { const w = r ? [26, 38, 20] : [28, 44], x = 94 - w.reduce((a, b) => a + b); let u = x; return g(box(x, 14, w.reduce((a, b) => a + b), 26), ...w.slice(0, -1).map(q => pa(`M${u += q} 14v26`, 'm')), at0(x + w[0] / 2, 27, geo(k)), tx(x + w[0] + w[1] / 2, 32.5, v, 'd'), r ? tx(x + w[0] + w[1] + w[2] / 2, 32.5, r, 'd') : '', pa(`M${x} 27H5V56`, 't'), tip(5, 62, 90, 9), pa('M2 62H44', 'v')); };

/* ---------- maddeler ---------- */
const E = [];
const add = (grup, L) => L.forEach(([id, t, ara, svg, d, c, s]) => E.push({ grup, id, t, ara, svg, d, c, s }));

add('Görünüşler', [
  ['on', 'Ön görünüş', 'önden bakış front', iso('on'), 'Parçanın tam karşısından bakınca gördüğün şekil. Parçayı en iyi anlatan yüz ön görünüş seçilir, öbürleri ona göre yerleşir.', 1, 1],
  ['ust', 'Üst görünüş', 'tepeden top', iso('ust'), 'Parçaya tam tepeden bakınca gördüğün şekil. Bizim kullandığımız düzende ön görünüşün altına çizilir.', 1, 2],
  ['yan', 'Yan görünüş', 'soldan sol left', iso('sol'), 'Parçaya soldan bakınca gördüğün şekil. Bizim kullandığımız düzende ön görünüşün sağına çizilir.', 1, 3],
  ['izo', 'İzometrik görünüş', 'üç boyutlu perspektif', iso(), 'Üç yüzü birden gösteren resim. Şekli kafanda canlandırmaya yarar. Ölçü ondan okunmaz, görünüşlerden okunur.', 11, 0],
  ['isoe', 'ISO E, birinci açı', 'avrupa izdüşüm first angle iso e', cone(5, 36, true, 1), 'Avrupa’nın ve Türkiye’nin dizilimi: üstten görünen alta, soldan görünen sağa çizilir. Antette bu koni işareti varsa resim bu düzendedir.', 1, 6],
  ['isoa', 'ISO A, üçüncü açı', 'amerika izdüşüm third angle iso a', cone(6, 36, false, 1), 'Amerika’nın dizilimi: üstten görünen üste, sağdan görünen sağa çizilir. İşaretin dairesi solda, konisi sağdadır. Karıştırırsan parça ters yapılır.', 1, 6],
  ['kesit', 'Kesit görünüş', 'section a-a', g(box(16, 14, 64, 44), hat(16, 14, 20, 44), hat(60, 14, 20, 44), pa('M36 14V58M60 14V58'), pa('M48 6V66', 'c')), 'Parça ortadan kesilmiş gibi çizilir, içi görünür. Taralı yer malzeme, boş yer deliktir. Parça gerçekte kesilmez.', 6, 3],
  ['yarim', 'Yarım kesit', 'half section', g(box(16, 14, 64, 44), hat(60, 14, 20, 44), pa('M60 14V58M48 14V58'), pa('M48 6V66', 'c')), 'Simetrik parçanın bir yarısı dışarıdan, öbür yarısı kesilmiş çizilir. Tek resimde hem dışını hem içini görürsün.', 6, 2],
  ['detay', 'Detay görünüş', 'büyütme detail z', g(pa('M6 60V30H24V18H40'), ci(24, 30, 9, 't'), tx(11, 22, 'Z', 'd'), ci(70, 32, 21, 't'), pa('M54 45H70V19'), tx(70, 68, 'Z 5:1', 's')), 'Küçük bir yerin büyütülmüş resmi. Daire içine alınır, harf verilir. Yanında kendi ölçeği yazar: Z 5:1, beş kat büyük demek.', 5, 2],
]);
add('Çizgiler', [
  ['kalin', 'Görünen kenar', 'kalın düz çizgi', g(el(18, 54, 1, 'v')), 'Kalın, kesiksiz çizgi. O yönden bakınca gözünle gördüğün kenarları ve dış hatları gösterir.', 2, 1],
  ['kesik', 'Görünmeyen kenar', 'kesik çizgi gizli hidden', g(box(16, 16, 64, 40), pa('M38 16V56M58 16V56', 'h')), 'Kesik çizgi. Arkada ya da içeride kaldığı için o yönden görünmeyen kenarı gösterir. Yandan bakınca deliğin duvarları böyle çizilir.', 2, 2],
  ['eksen', 'Eksen çizgisi', 'orta çizgi center nokta', g(ci(48, 36, 20), pa('M18 36H78M48 6V66', 'c')), 'Uzun, kısa, uzun giden ince çizgi. Deliklerin ve yuvarlak parçaların tam ortasından geçer. Parçanın üstünde böyle bir kenar yoktur.', 2, 3],
  ['ince', 'Ölçü çizgisi', 'bağlama uzatma ince', g(pa('M16 34H80V60H16Z', 'm'), dh('x', 16, 80, 20, [34, 34], '60')), 'Uçlarında ok olan ince çizgi. Ölçünün nereden nereye olduğunu gösterir. Onu kenara bağlayan ince çizgilere bağlama çizgisi denir.', 3, 1],
  ['tarama', 'Tarama', 'kesit eğik çizgi hatch', g(box(18, 14, 60, 44), hat(18, 14, 60, 44)), '45 derece eğik ince çizgiler. Kesitte bıçağın gerçekten kestiği dolu malzemeyi gösterir. Montaj resminde her parçanın taraması farklı yöne ya da aralığa çizilir.', 6, 4],
  ['kesme', 'Kesme çizgisi', 'kesit yeri oklar section line', g(ci(48, 36, 21, 'm'), pa('M14 36H82', 'c'), pa('M10 36h10M76 36h10', 'v'), go([12, 36], [12, 20], 'g', 8), go([84, 36], [84, 20], 'g', 8), tx(12, 14, 'A', 'd'), tx(84, 14, 'A', 'd')), 'Parçanın nereden kesildiğini gösterir. Okların yönü baktığın yöndür. A harfi, hangi kesite gideceğini söyler: KESİT A-A.', 6, 5],
  ['kopma', 'Koparma çizgisi', 'kırık dalgalı kısaltma break', g(pa('M40 20H8V52H40M56 20H88V52H56', 'm'), pa('M40 14c-7 8 7 14 0 22s7 14 0 22M56 14c-7 8 7 14 0 22s7 14 0 22', 't')), 'Elle çizilmiş gibi dalgalı ya da zikzaklı ince çizgi. Uzun bir parçanın ortası kısaltıldıysa iki yanına konur. Ölçü yine gerçek boydur.', 2, 4],
  ['ikinokta', 'Hareket çizgisi', 'iki noktalı kesik ince komşu parça', g(box(10, 30, 46, 28), pa('M56 34H86V54H56', 'ph2')), 'Uzun, kısa, kısa, uzun giden ince çizgi. Parçanın oynayınca geleceği öbür yeri ya da yanında duran komşu parçayı gösterir. O parçanın kendisi bu resme ait değildir.', 2, 0],
]);
add('Ölçü işaretleri', [
  ['cap', 'Çap Ø', 'ø diameter yuvarlak', g(ci(34, 41, 20), pa('M9 41H59M34 16V66', 'c'), ld('x', [46.500, 25.500], [54, 19], 'Ø20', 36)), 'Ø gördüysen şekil yuvarlaktır ve sayı bir uçtan öbür uca ölçüdür. Ø20, çapı 20 mm.', 4, 1],
  ['yaricap', 'Yarıçap R', 'radius radyüs yuvarlatma', g(pa('M10 60V32A22 22 0 0 1 32 10H84', 'v'), go([32, 32], [16.4, 16.4], 't', 9), tx(46, 44, 'R5', 'd')), 'Merkezden yaya olan uzaklık. R5 yazan köşe 5 mm yarıçapla yuvarlatılacak. Tam daireye tamamlasan çapı 10 olurdu.', 4, 3],
  ['kure', 'Küre SØ', 'sr küresel top sphere', g(ci(36, 36, 24), pa('M12 36a24 8 0 0 0 48 0', 't'), tx(76, 24, 'SØ30', 'd')), 'Başındaki S küre demek. SØ30, çapı 30 mm olan top. SR15 yazarsa yarıçapı 15 mm olan küre yüzeyidir.'],
  ['kare', 'Kare □', 'kare kesit dört köşe square', g(box(12, 18, 40, 40), pa('M12 18l40 40M52 18l-40 40', 't'), box(62, 28, 11, 11, 'g'), tx(85, 39, '20', 'd')), 'Kesit kare demek. □20, 20’ye 20 kare. Düz bir yüzeyin içinde ince çarpı çizgi varsa orası da düz bir yüzdür, yuvarlak değildir.'],
  ['metrik', 'Metrik diş M', 'vida kılavuz pafta cıvata thread', g(box(10, 20, 56, 32), pa('M10 25H66M10 47H66', 't'), pa('M4 36H76', 'c'), tx(82, 24, 'M12', 'd')), 'M12, dışı 12 mm olan metrik vida dişi. M12×1,25 yazarsa ince diş demektir, 1,25 iki diş arasıdır. Diş dibi ince çizgiyle gösterilir.', 4, 4],
  ['adet', 'Kaç tane? 6×', 'adet tekrar eşit aralıklı', g(ci(32, 38, 24), ...Array.from({ length: 6 }, (_, i) => ci(32 + 15 * Math.cos(i * Math.PI / 3), 38 + 15 * Math.sin(i * Math.PI / 3), 3.6)), tx(74, 22, '6×Ø5', 'd')), '6×Ø5, aynı delikten altı tane var demek. Ölçü bir kez yazılır, hepsi için geçerlidir.', 4, 6],
  ['pah', 'Pah 1×45°', 'chamfer kırık köşe', g(pa('M10 58V14H64L82 32V58', 'v'), ld('x', [73, 23], [60, 42], '1×45°', -1) && '', pa('M64 14H90M82 32V8', 't'), tx(44, 42, '1×45°', 'd')), 'Keskin kenar 1 mm, 45 derece eğik kesilir. Eli kesmesin, karşı parça kolay girsin diye yapılır.', 4, 5],
  ['derin', 'Derinlik ↧', 'kör delik depth', g(box(8, 22, 40, 40), pa('M20 22V46L28 52L36 46V22', 'm'), sym.deep(60, 40, 1.1), tx(86, 40, '20', 'd')), 'Aşağı oklu işaretin yanındaki sayı, deliğin ne kadar derin olduğudur. ↧20, deliğin dibi yüzeyden 20 mm aşağıda.', 4, 7],
  ['duzgomme', 'Düz gömme ⌴', 'imbus fatura counterbore silindirik', g(box(8, 18, 46, 44), pa('M18 18V34H44V18M25 34V62M37 34V62', 'm'), sym.bore(64, 30, 1), tx(74, 52, 'Ø15', 'd')), 'İmbus cıvatanın başı içeri girsin diye deliğin ağzı düz tabanlı genişletilir. ⌴Ø15 ↧8,6: 15 mm çapında, 8,6 mm derin.', 4, 7],
  ['havsa', 'Havşa ⌵', 'countersink konik gömme', g(box(8, 18, 46, 44), pa('M17 18L25 30V62M45 18L37 30V62M25 30H37', 'm'), sym.sink(64, 30, 1), tx(74, 52, '90°', 'd')), 'Havşa başlı vidanın başı yüzeyle bir olsun diye deliğin ağzı koni şeklinde açılır. ⌵Ø17,9×90° gibi yazılır.', 4, 7],
  ['yardimci', 'Yardımcı ölçü ( )', 'parantez reference bilgi', g(pa('M12 40H84V62H12Z', 'm'), dh('x', 12, 84, 24, [40, 40], '(135)')), 'Parantez içindeki ölçü bilgi içindir. Öbür ölçülerden zaten çıkar, parça ona göre kontrol edilmez.', 12, 3],
  ['teorik', 'Kutulu ölçü', 'teorik tam basic', g(ci(24, 52, 8), ci(76, 52, 8), pa('M24 38V10M76 38V10M24 20H76', 't'), tip(24, 20, 180), tip(76, 20, 0), `<rect class="m kap" x="36" y="9" width="28" height="21"/>`, tx(50, 25, '50', 'd')), 'Çerçeve içindeki ölçü tam yerini söyler ve kendi toleransı yoktur. Ne kadar kayabileceğini yanındaki konum toleransı kutusu belirler.', 8, 6],
  ['konik', 'Koniklik', 'taper eğim 1:10', g(pa('M10 24L70 14V58L10 48Z', 'm'), pa('M4 36H78', 'c'), pa('M28 8l13-3.500v7z', 'g'), tx(60, 12, '1:10', 's')), 'Çapın boy ilerledikçe ne kadar değiştiğini söyler. 1:10, her 10 mm’de çap 1 mm değişir demek. Küçük üçgen koninin yönünü gösterir.'],
]);
add('Tolerans', [
  ['pm', 'Artı eksi ±', 'sapma fark', g(big('20', 34, 46), tx(74, 45, '±0,1', 'd')), '20 ±0,1: 19,9 ile 20,1 arasında çıkan her parça uygundur. Dışına çıkan uygun değildir.', 7, 1],
  ['h7', 'Delik toleransı H7', 'geçme büyük harf', g(box(8, 14, 44, 44), hat(8, 14, 12, 44, 6), hat(40, 14, 12, 44, 6), pa('M20 14V58M40 14V58', 'v'), tx(74, 42, 'H7', 'b')), 'Büyük harf delik içindir. H, deliğin anma ölçüsünden küçük olmayacağını söyler. Ø25 H7, 25,000 ile 25,021 arasıdır.', 7, 3],
  ['h6', 'Mil toleransı h6', 'geçme küçük harf', g(pa('M20 8h20v56h-20z', 'v'), pa('M30 2V70', 'c'), tx(68, 42, 'h6', 'b')), 'Küçük harf mil içindir. h, milin anma ölçüsünden büyük olmayacağını söyler. Ø25 h6, 24,987 ile 25,000 arasıdır.', 7, 4],
  ['gecme', 'Geçme H7/h6', 'alıştırma fit boşluk sıkı', g(hat(8, 12, 22, 48, 6), hat(66, 12, 22, 48, 6), pa('M30 12V60M66 12V60', 'v'), box(33, 6, 30, 60), tx(48, 40, 'H7', 's'), tx(48, 53, 'h6', 's')), 'Yan yana iki harf, delik ile milin birbirine nasıl oturacağını söyler. Önce delik yazılır. H7/h6 elle kayarak girer, H7/p6 presle çakılır.', 7, 5],
  ['genel', 'Genel tolerans', 'iso 2768 m antet', g(box(8, 18, 80, 36), tx(48, 33, 'ISO 2768', 's'), tx(48, 48, 'm', 'd')), 'Yanında tolerans yazmayan bütün ölçüler için geçerlidir, antette durur. ISO 2768-m ise 30 ile 120 mm arası ölçü ±0,3, 6 ile 30 arası ±0,2 oynayabilir.', 7, 6],
]);
add('Yüzey işaretleri', [
  ['ra', 'Yüzey düzgünlüğü Ra', 'pürüzlülük roughness', g(pa('M6 62H90', 'v'), mark(30, 62, 'Ra 1,6', 'bar')), 'Yüzeydeki çiziklerin ortalama yüksekliği, mikrometre olarak. Sayı küçüldükçe yüzey düzgündür. Ra 3,2 normal, Ra 0,8 ince işlenmiş yüzeydir.', 8, 2],
  ['talas', 'Talaş kaldırılacak', 'işlenecek torna freze kapalı', g(pa('M14 62H82', 'v'), mark(44, 62, '', 'bar', 1.2)), 'Üçgeni kapalı işaret. Bu yüzey tornada, frezede ya da taşlamada işlenecek demek.', 8, 3],
  ['talasyok', 'Talaş kaldırılmayacak', 'ham döküm hadde yuvarlak', g(pa('M14 62H82', 'v'), mark(44, 62, '', 'no', 1.2)), 'İçinde yuvarlak olan işaret. Yüzey döküm, dövme ya da çekme çıktığı gibi kalacak, dokunulmayacak.', 8, 3],
  ['obur', 'Öbür yüzeyler (√)', 'genel antet hepsi', g(pa('M15 54l-7.500-13M15 54l15-26h34M7.500 41h15', 'g'), tx(47, 42, 'Ra 3,2', 's'), tx(80, 46, '(√)', 'd')), 'Antetin yanında durur. Üstünde ayrıca işaret olmayan bütün yüzeyler bu değere göre işlenir.', 8, 4],
]);
add('Şekil ve konum', [
  ['duz', 'Düzlük', 'flatness düzlem', frame('duz', '0,05'), 'Yüzeyin en yüksek ve en alçak yeri arasında en çok 0,05 mm olabilir. Yüzey kendi içinde ölçülür, başka yüzeye bakılmaz.', 8, 6],
  ['dog', 'Doğrusallık', 'straightness çizgi', frame('dog', '0,02'), 'Çizginin ya da milin ekseninin ne kadar eğri olabileceğini sınırlar.'],
  ['dai', 'Dairesellik', 'yuvarlaklık roundness oval', frame('dai', '0,01'), 'Milin ya da deliğin tek bir kesitte ne kadar oval olabileceğini sınırlar.'],
  ['sil', 'Silindiriklik', 'cylindricity', frame('sil', '0,02'), 'Yuvarlaklığı boydan boya ister: hem oval olmayacak hem de bir ucu kalın, öbür ucu ince kalmayacak.'],
  ['dik', 'Diklik', 'perpendicularity gönye 90', frame('dik', '0,1', 'A'), 'Gösterilen yüzey A yüzeyine göre 90 derece duracak. En çok 0,1 mm kaçabilir.', 8, 5],
  ['par', 'Paralellik', 'parallelism', frame('par', '0,05', 'A'), 'Gösterilen yüzey A yüzeyiyle hep aynı uzaklıkta kalacak. Bir ucu öbüründen en çok 0,05 mm farklı olabilir.', 8, 6],
  ['egi', 'Eğiklik', 'açısallık angularity', frame('egi', '0,1', 'A'), 'Yüzey A’ya göre resimde yazan açıda duracak. Ölçüm derece değil, mm olarak yapılır.'],
  ['kon', 'Konum', 'position delik yeri', frame('kon', 'Ø0,2', 'A'), 'Deliğin ortası, olması gereken yerin çevresinde 0,2 mm çapında bir dairenin içinde kalacak. Cıvata deliklerinde çok görürsün.', 8, 6],
  ['ese', 'Eş eksenlilik', 'merkezlilik concentricity coaxiality', frame('ese', 'Ø0,03', 'A'), 'İki silindirin ekseni aynı doğru üstünde olacak. Kademeli millerde rulman oturan yerler için istenir.', 8, 6],
  ['sim', 'Simetri', 'symmetry ortalı', frame('sim', '0,1', 'A'), 'Kanal ya da yuva, A’nın tam ortasında duracak. Kama kanallarında kullanılır.'],
  ['sal', 'Salgı', 'runout yalpa komparatör', frame('sal', '0,02', 'A'), 'Parça A ekseninde bir tur döndürülür, komparatör ibresi en çok 0,02 mm oynar. Torna ve taşlama işlerinde en pratik kontroldür.', 8, 6],
  ['tsa', 'Toplam salgı', 'total runout', frame('tsa', '0,05', 'A'), 'Parça dönerken komparatör boydan boya da gezdirilir. Bütün yüzeyde ibre en çok bu kadar oynar.'],
  ['ref', 'Dayanak harfi A', 'referans datum üçgen', g(pa('M6 20H90', 'v'), `<path class="ar" d="M40 20h16l-8 13z"/>`, pa('M48 33V42', 't'), box(37, 42, 22, 22), tx(48, 58, 'A', 'd')), 'Üçgen ayaklı kutu. Ölçmeye nereden başlanacağını gösterir. Tolerans kutusundaki A harfi bu yüzeyi anlatır.', 8, 5],
]);
add('Kağıt ve antet', [
  ['antet', 'Antet', 'title block tablo kimlik', g(box(4, 8, 88, 56, 't'), box(40, 38, 52, 26), pa('M40 47H92M40 55.500H92M66 47V64', 't')), 'Kağıdın sağ altındaki tablo. Parçanın adı, resim numarası, malzemesi, ölçeği, genel toleransı ve çizen burada yazar. Okumaya buradan başla.', 9, 0],
  ['olcek', 'Ölçek', 'scale 1:2 2:1', g(el(8, 54, 0.9), el(66, 54, 0.45), tx(35, 68, '2:1', 's'), tx(80, 68, '1:1', 's')), 'İlk sayı kağıt, ikinci sayı gerçek. 1:2 yarı boyda, 2:1 iki kat büyük çizilmiş demek. Yazan ölçü her zaman gerçek boydur.', 5, 2],
  ['kagit', 'Kağıt boyları', 'a4 a3 a2 a1 a0', g(box(6, 8, 84, 58), pa('M48 8V66M48 37H90', 'm'), tx(27, 42, 'A3', 'd'), tx(69, 28, 'A4', 'd'), tx(69, 57, 'A4', 'd')), 'A4 297×210, A3 420×297, A2 594×420 mm. Her boy bir küçüğünün iki katıdır: iki A4 yan yana bir A3 eder.', 5, 0],
  ['malzeme', 'Malzeme', 'çelik c45 42crmo4 alüminyum', g(box(8, 18, 80, 36), tx(48, 33, 'Malzeme', 's'), tx(48, 48, 'C45', 'd')), 'Parçanın neyden yapılacağı antette yazar. C45 ıslah edilebilen karbon çeliğidir, yüzde 0,45 karbon içerir.', 9, 2],
  ['revizyon', 'Revizyon', 'değişiklik revision', g(box(6, 12, 84, 48), pa('M6 28H90M6 44H90M26 12V60', 'm'), tx(16, 25, 'B', 'd'), tx(16, 41, 'A', 'd'), tx(58, 24.5, 'Ø11 oldu', 's'), tx(58, 40.5, 'İlk resim', 's')), 'Resim her değişince yeni harf ya da numara alır. Elindeki eskiyse parça yanlış çıkar. İşe başlamadan en son hâli olduğunu sor.', 14, 4],
]);
export const ENTRIES = E;

/* ---------- dersin bölümleri: küçük resim ve tek cümle ---------- */
const V3 = (x, y, k, q = 15 * k) => el(x, y, k) + pa(`M${x} ${y + q}h${60 * k}v${40 * k}h${-60 * k}ZM${x + 38 * k} ${y + q}v${40 * k}`, 'm') + pa(`M${x + 60 * k + q} ${y}v${-35 * k}h${40 * k}v${35 * k}ZM${x + 60 * k + q} ${y - 15 * k}h${40 * k}`, 'm');
const num = (x, y, n) => `<circle class="num" cx="${x}" cy="${y}" r="9"/>` + tx(x, y + 5, n, 'nn');
export const CHAPTERS = [
  ['Teknik resim nedir?', 'Fotoğraftan farkı ne?', iso('', { x: 23, y: 36, s: 0.6 }) + tx(47, 41, '=', 'd') + box(55, 14, 38, 44, 't') + V3(59, 30, 0.25)],
  ['Görünüşler', 'Önden, üstten, yandan', V3(10, 34, 0.68)],
  ['Çizgiler', 'Kalın, kesik, eksen', pa('M10 14H86', 'v') + pa('M10 30H86', 'h') + pa('M10 46H86', 'c') + pa('M10 62H86', 't')],
  ['Ölçüler', 'Nereden nereye, kaç mm', g(pa('M30 34H84V62H30Z', 'm'), dh('x', 30, 84, 18, [34, 34], '60'), dv('y', 34, 62, 17, [30, 30], '35'))],
  ['Harfler ve işaretler', 'Ø, R, M ve ötekiler', tx(22, 34, 'Ø', 'sg') + tx(54, 62, 'R', 'sg') + tx(74, 32, 'M', 'sg')],
  ['Ölçek', 'Büyütme, küçültme', g(el(8, 54, 0.9), el(66, 54, 0.45), tx(35, 68, '2:1', 's'), tx(80, 68, '1:1', 's'))],
  ['Kesit', 'İçini görmek', E.find(e => e.id === 'kesit').svg],
  ['Tolerans', 'Ne kadar fark olur?', g(pa('M8 50H88M48 50V40', 't'), `<rect class="band" x="34" y="26" width="28" height="24"/>`, tx(48, 18, '20 ±0,1', 'd'), tx(34, 64, '19,9', 's'), tx(64, 64, '20,1', 's'))],
  ['Yüzey ve geometri', 'Ra, diklik, paralellik', g(pa('M6 62H90', 'v'), mark(30, 62, 'Ra 1,6', 'bar'))],
  ['Antet', 'Parçanın kimlik kartı', E.find(e => e.id === 'antet').svg],
  ['Okuma sırası', 'Altı adımda oku', box(8, 8, 80, 56, 't') + num(24, 26, 1) + num(50, 26, 2) + num(24, 50, 3) + pa('M36 26H40', 'k') + pa('M44 35L32 44', 'k') + box(52, 44, 36, 20, 't')],
  ['Gözünde canlandırma', 'Düz resimden parçaya', V3(4, 28, 0.36) + go([46, 36], [56, 36], 'k', 7) + iso('', { x: 76, y: 38, s: 0.5 })],
  ['Torna parçası okuma', 'Kademeli mil', pa('M8 26V46H24V52H54V49H70V44H86V28H70V23H54V20H24V26Z', 'm') + pa('M24 26V46M54 23V49M70 28V44', 'm') + pa('M3 36H92', 'c')],
  ['Kesitli resim okuma', 'Flanş', pa('M8 60V44H32V16H64V44H88V60Z', 'm') + hat(8, 44, 12, 16, 5) + hat(24, 44, 14, 16, 5) + hat(32, 16, 8, 28, 5) + hat(56, 16, 8, 28, 5) + hat(58, 44, 14, 16, 5) + hat(76, 44, 12, 16, 5) + pa('M40 16V60M56 16V60M20 44V60M24 44V60M72 44V60M76 44V60', 'm') + pa('M48 8V68', 'c')],
  ['En çok karışanlar', 'R mi, Ø mi?', tx(26, 46, 'R', 'sg') + pa('M48 18V54', 't') + tx(70, 46, 'Ø', 'sg')],
  ['Sıra sende', 'Bir resmi baştan sona sen oku', pa('M20 60V10H30V50H78V60Z', 'm') + pa('M52 50V60M62 50V60', 'h') + tx(62, 36, '?', 'sg')],
  ['Kendini dene', 'Altı soruluk sınav', [18, 36, 54].map((y, i) => box(12, y - 7, 14, 14, 't') + pa(`M36 ${y}H84`, 't') + (i < 2 ? pa(`M15 ${y}l4 4 6-9`, 'g') : '')).join('')],
  ['Okuma çalışması', 'Her seferinde yeni sorular', V3(6, 30, 0.42) + tx(74, 46, '?', 'sg')],
].map(([t, n, svg], i) => ({ t, n, svg, c: i }));

/* ---------- baştaki levha: bir teknik resimde neler var? ---------- */
/* [madde, numaranın yeri, gösterdiği yer (yoksa numara görünüşün içindedir)] */
export const PLATE = [['antet', 236, 180, [244, 196]], ['on', 163, 103], ['yan', 249, 107.5], ['ust', 163, 188], ['kalin', 207, 68, [184, 68]], ['kesik', 36, 138, [94, 113]], ['eksen', 36, 188, [85, 188]], ['ince', 207, 20, [166, 32]], ['cap', 36, 272, [127, 251]], ['h7', 156, 284, [176, 254]], ['ra', 92, 64, [113, 84]], ['isoe', 358, 180, [358, 200]]];
export function plate() {
  const k = 1.9, X = 70, Y = 122, x = v => X + v * k, y = v => Y - v * k, Z = 150, z = v => Z + v * k, w = v => 236 + v * k; // ön görünüşün sol altı; üst görünüşün arkası; yan görünüşün solu
  const draw = g(
    `<rect class="t" x="4" y="4" width="392" height="292"/>`,
    pa(P([[x(0), y(0)], [x(60), y(0)], [x(60), y(35)], [x(38), y(35)], [x(38), y(15)], [x(0), y(15)]]) + 'Z'), pa(P([[x(13), y(0)], [x(13), y(15)]]) + P([[x(25), y(0)], [x(25), y(15)]]) + P([[x(38), y(23)], [x(60), y(23)]]), 'h'), pa(P([[x(19), y(-4)], [x(19), y(18)]]), 'c'),
    pa(P([[x(0), z(0)], [x(60), z(0)], [x(60), z(40)], [x(0), z(40)]]) + 'Z' + P([[x(38), z(0)], [x(38), z(40)]]) + P([[x(38), z(11)], [x(60), z(11)]]) + P([[x(38), z(29)], [x(60), z(29)]])), ci(x(19), z(20), 6 * k), pa(P([[x(8), z(20)], [x(30), z(20)]]) + P([[x(19), z(9)], [x(19), z(31)]]), 'c'),
    pa(P([[w(0), y(0)], [w(40), y(0)], [w(40), y(35)], [w(29), y(35)], [w(29), y(23)], [w(11), y(23)], [w(11), y(35)], [w(0), y(35)]]) + 'Z' + P([[w(0), y(15)], [w(40), y(15)]])), pa(P([[w(14), y(0)], [w(14), y(15)]]) + P([[w(26), y(0)], [w(26), y(15)]]), 'h'), pa(P([[w(20), y(-4)], [w(20), y(18)]]), 'c'),
    dh('p1', x(0), x(60), 32, [y(15), y(35)], '60'), dv('p2', y(35), y(0), 46, [x(38), x(0)], '35'), dh('p4', w(0), w(40), 32, [y(35), y(35)], '40'),
    ld('p3', [x(19) + 6 * k * 0.72, z(20) + 6 * k * 0.69], [x(19) + 22, 251], 'Ø12 H7', 58), pa(`M${x(25)} ${y(15)}l-5.400-9M${x(25)} ${y(15)}l10.800-18.600h9M${x(25) - 5.4} ${y(15) - 9}h10.800`, 'g'),
    `<rect class="v" x="216" y="196" width="180" height="100"/>`, pa('M216 232H396M216 264H396M320 196V296', 't'), tx(268, 218.500, 'Basamaklı blok', 's'), cone(321, 214, true, 0.72), tx(268, 253.500, 'C45', 'd'), tx(358, 253.500, '1:1', 'd'), tx(268, 284.500, 'ISO 2768-m', 's'), tx(358, 284.500, 'Ra 3,2', 's'));
  return draw + PLATE.map(([e, a, b, to], i) => { const r = to ? Math.hypot(to[0] - a, to[1] - b) : 1; return `<g class="spot" data-e="${e}">${to ? pa(P([[a + (to[0] - a) * 10 / r, b + (to[1] - b) * 10 / r], to]), 'k') : ''}<circle class="hitc" cx="${a}" cy="${b}" r="18"/><circle class="num" cx="${a}" cy="${b}" r="10.5"/>${tx(a, b + 5, i + 1, 'nn')}</g>`; }).join('');
}
