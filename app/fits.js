// fits.js — Tolerans hesabı: H7, h6, ±0,1 gibi yazıların en az ve en çok kaç mm'ye izin verdiği
// Geçme toleransları ISO 286 (500 mm'ye kadar), genel toleranslar ISO 2768-1.
const UPTO = [3, 6, 10, 18, 30, 50, 80, 120, 180, 250, 315, 400, 500]; // anma ölçüsü aralıklarının üst sınırı
const IT = { // tolerans kalitesi → mikron
  5: [4, 5, 6, 8, 9, 11, 13, 15, 18, 20, 23, 25, 27], 6: [6, 8, 9, 11, 13, 16, 19, 22, 25, 29, 32, 36, 40], 7: [10, 12, 15, 18, 21, 25, 30, 35, 40, 46, 52, 57, 63], 8: [14, 18, 22, 27, 33, 39, 46, 54, 63, 72, 81, 89, 97],
  9: [25, 30, 36, 43, 52, 62, 74, 87, 100, 115, 130, 140, 155], 10: [40, 48, 58, 70, 84, 100, 120, 140, 160, 185, 210, 230, 250], 11: [60, 75, 90, 110, 130, 160, 190, 220, 250, 290, 320, 360, 400],
};
const GAP = { // boşluk veren harfler: anma ölçüsünden uzaklık
  d: [20, 30, 40, 50, 65, 80, 100, 120, 145, 170, 190, 210, 230], e: [14, 20, 25, 32, 40, 50, 60, 72, 85, 100, 110, 125, 135], f: [6, 10, 13, 16, 20, 25, 30, 36, 43, 50, 56, 62, 68], g: [2, 4, 5, 6, 7, 9, 10, 12, 14, 15, 17, 18, 20], h: Array(13).fill(0),
};
const GRIP = { k: [0, 1, 1, 1, 2, 2, 2, 3, 3, 4, 4, 4, 5], m: [2, 4, 6, 7, 8, 9, 11, 13, 15, 17, 20, 21, 23], n: [4, 8, 10, 12, 15, 17, 20, 23, 27, 31, 34, 37, 40], p: [6, 12, 15, 18, 22, 26, 32, 37, 43, 50, 56, 62, 68] }; // sıkı geçen miller: alt sınır
const J = [2, 2, 2, 3, 4, 5, 7, 9, 11, 13, 16, 18, 20]; // j5 ve j6'nın alt sınırı (eksi)
const r3 = v => Math.round(v * 1e6) / 1e6, dec = t => parseFloat(t.replace(',', '.').replace('−', '-'));

/** Yazılan toleransı düzeltir: "+-0.1" → "±0,1", "H 7" → "H7", "+0,02 0" → "+0,02/0" */
export const tidyTol = t => String(t || '').trim().replace(/\s+/g, ' ').replace(/(\d)\.(\d)/g, '$1,$2').replace(/^(\+\s*\/?\s*-|\+-|-\+)\s*/, '±').replace(/^±\s+/, '±').replace(/^([A-Za-z]{1,2}) (\d+)$/, '$1$2').replace(/(^|[\s/])-(?=\d)/g, '$1−').replace(/^([+−]?\d*,?\d+)\s*[ /]\s*([+−]?\d*,?\d+)$/, '$1/$2').slice(0, 20);

/** val anma ölçüsü, t tolerans yazısı → {lo, hi} ya da null (anlaşılmadı) */
export function limits(val, t) {
  t = tidyTol(t); let m; if (!(val > 0) || !t) return null;
  if ((m = /^±(\d*,?\d+)$/.exec(t))) { const d = dec(m[1]); return { lo: r3(val - d), hi: r3(val + d) }; }
  if ((m = /^([+−]?\d*,?\d+)\/([+−]?\d*,?\d+)$/.exec(t))) { const a = dec(m[1]), b = dec(m[2]); return { lo: r3(val + Math.min(a, b)), hi: r3(val + Math.max(a, b)) }; }
  if (!(m = /^([defghkmnpDEFGHKMNP]|js|JS|j)(\d{1,2})$/.exec(t)) || val > 500) return null;
  const i = UPTO.findIndex(u => val <= u), q = +m[2], w = IT[q]?.[i], c = m[1], lc = c.toLowerCase(), hole = c !== lc, out = (a, b) => ({ lo: r3(val + a / 1000), hi: r3(val + b / 1000), hole }); if (w === undefined) return null;
  if (lc === 'js') return out(-w / 2, w / 2); if (lc === 'j') return q < 7 ? out(-J[i], w - J[i]) : null; if (GAP[lc]) { const g = GAP[lc][i]; return hole ? out(g, g + w) : out(-g - w, -g); }
  const g = GRIP[lc][i]; if (!hole) return lc === 'k' && q > 7 ? out(0, w) : out(g, g + w);
  // sıkı geçen delikler: üst sınır milin alt sınırının tersidir; ince kalitelerde aradaki kalite farkı eklenir
  if ('km'.includes(lc) && q > 8 || q < 6) return null; if (lc === 'n' && q > 8) { const u = i ? 0 : -4; return out(u - w, u); }
  const d = i && q <= (lc === 'p' ? 7 : 8) ? w - IT[q - 1][i] : 0, up = m[0] === 'M6' && i === 10 ? -9 : d - g; return out(up - w, up);
}

const G_UPTO = [6, 30, 120, 400, 1000, 2000], GEN = { f: [0.05, 0.1, 0.15, 0.2, 0.3, 0.5], m: [0.1, 0.2, 0.3, 0.5, 0.8, 1.2], c: [0.2, 0.5, 0.8, 1.2, 2, 3] };
/** Antetteki genel toleransın (ör. ISO 2768-m) bu ölçüye izin verdiği sapma; radyüs ve pah için ayrı çizelge vardır. Bilinmiyorsa null */
export function general(val, name, edge = false) {
  const m = /2768\s*-?\s*1?\s*-?\s*([fmc])/i.exec(name || ''); if (!m || !(val >= 0.5) || val > 2000) return null; const k = m[1].toLowerCase();
  if (edge) return (k === 'c' ? [0.4, 1, 2] : [0.2, 0.5, 1])[val <= 3 ? 0 : val <= 6 ? 1 : 2]; if (k === 'c' && val > 3 && val <= 6) return 0.3; return GEN[k][G_UPTO.findIndex(u => val <= u)];
}

/** Resimdeki ölçü yazısı → {kind: 'd' çap | 'r' yarıçap | 'l' uzunluk, val}; diş ve pah gibi başka yazılarda null */
export function nominal(t) { const m = /^(?:\d+×\s?)?(Ø|R)?(\d+(?:,\d+)?)(.*)$/.exec(t || ''); if (!m || /^\s?×/.test(m[3])) return null; return { kind: m[1] === 'Ø' ? 'd' : m[1] === 'R' ? 'r' : 'l', val: dec(m[2]) }; }
/** Toleransı sayının hemen arkasına koyar: "4×Ø9 ↧20" + H7 → "4×Ø9 H7 ↧20" */
export const withTol = (t, tol) => t.replace(/^((?:\d+×\s?)?[ØR]?\d+(?:,\d+)?)/, (_, a) => `${a} ${tol}`);

const WORDS = { // harf → atölyedeki karşılığı
  H: 'Delik tam ölçüde ya da biraz büyük olur.', G: 'Delik biraz büyük olur, mil içinde rahat kayar.', F: 'Delik belirgin büyük olur, mil içinde rahat döner.', E: 'Delik iyice bol olur.', D: 'Delik iyice bol olur.', JS: 'Delik ölçünün iki yanına eşit pay alır.',
  K: 'Delik mile ucu ucuna gelir, hafif tutar. Rulman yuvalarında görülür.', M: 'Delik biraz dar olur, parça hafif çakılarak oturur.', N: 'Delik dar olur, parça çakılarak oturur.', P: 'Delik iyice dar olur, parça sıkı geçer.',
  h: 'Mil tam ölçüde ya da biraz ince olur. H7 deliğe elle girer.', g: 'Mil biraz ince olur. H7 delikte rahat kayar ve döner.', f: 'Mil belirgin ince olur, yağlı yatakta döner.', e: 'Mil iyice ince olur, bol geçer.', d: 'Mil iyice ince olur, bol geçer.', js: 'Mil ölçünün iki yanına eşit pay alır.', j: 'Mil ölçünün iki yanına pay alır, elle ya da hafif vurarak geçer.',
  k: 'Mil biraz kalın olur. Rulman ve dişli hafif vurarak geçer.', m: 'Mil kalın olur, parça çakılarak geçer.', n: 'Mil kalın olur, parça sıkı çakılır.', p: 'Mil iyice kalın olur, parça presle geçer.',
};
/** Harfli toleransın tek cümlelik anlamı; slot: kama kanalı gibi genişlikler */
export function meaning(t, kind) { const m = /^([A-Za-z]{1,2})\d{1,2}$/.exec(tidyTol(t)); if (!m) return ''; if (kind === 'w') return { N: 'Kama kanalında normal geçme.', P: 'Kama kanalında sıkı geçme.', H: 'Genişlik tam ölçüde ya da biraz büyük olur.', D: 'Kama kanalında bol, kayar geçme.' }[m[1]] || ''; if (kind === 'l') return { H: 'Ölçü tam ya da biraz büyük olur.', h: 'Ölçü tam ya da biraz küçük olur.', js: 'Ölçü iki yana eşit pay alır.', JS: 'Ölçü iki yana eşit pay alır.' }[m[1]] || ''; const q = +/\d+$/.exec(tidyTol(t))[0]; return (WORDS[m[1]] || '') + (m[1] !== 'H' ? '' : q === 7 ? ' En sık yazılan delik toleransı budur.' : q > 7 ? ' H7’den geniştir, işlemesi daha kolaydır.' : ''); }
