// sema.js — Derste ve okuma çalışmalarında kullanılan şema çizim yardımcıları.
// Şemalar 400 × 380 birimlik bir tahtaya çizilir; her öğe {id, svg} biçimindedir.
/* ================= çizim yardımcıları ================= */
export const RAD = Math.PI / 180, n1 = v => +v.toFixed(2), P = q => 'M' + q.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L'), solid = k => (k === 'v' || k === 't' ? ' pathLength="1"' : '');
export const I = (id, svg, x = {}) => ({ id, svg, ...x });
export const pa = (d, k = 'v') => `<path class="${k}"${solid(k)} d="${d}"/>`;
export const L = (id, q, k = 'v', close) => I(id, pa(P(q) + (close ? 'Z' : ''), k));
export const ci = (x, y, r, k = 'v') => `<circle class="${k}"${solid(k)} cx="${n1(x)}" cy="${n1(y)}" r="${n1(r)}"/>`;
export const tx = (x, y, t, k = 'd', a = 'middle', rot = 0) => `<text class="${k}" x="${n1(x)}" y="${n1(y)}" text-anchor="${a}"${rot ? ` transform="rotate(${rot} ${n1(x)} ${n1(y)})"` : ''}>${t}</text>`;
export const T = (id, x, y, t, k, a, rot) => I(id, tx(x, y, t, k, a, rot));
export const tip = (x, y, a, s = 9) => `<path class="ar" transform="translate(${n1(x)} ${n1(y)}) rotate(${n1(a)})" d="M0 0L${-s} ${n1(s * 0.29)}V${n1(-s * 0.29)}Z"/>`;
/** Ok: a'dan b'ye, ucu b'de */
export const go = (a, b, k = 'k', s = 11) => { const r = Math.atan2(b[1] - a[1], b[0] - a[0]); return pa(P([a, [b[0] - Math.cos(r) * s * 0.8, b[1] - Math.sin(r) * s * 0.8]]), k) + tip(b[0], b[1], r / RAD, s).replace('class="ar"', `class="ar ${k}a"`); };
/** Yatay ölçü: y ölçü çizgisi, ys bağlama çizgilerinin başladığı yer */
export const dh = (id, x1, x2, y, ys, t, o = {}) => { const e = y > ys[0] ? 1 : -1, s = o.s || 1; return I(id, pa(P([[x1, ys[0] + 3 * e * s], [x1, y + 5 * e * s]]) + P([[x2, ys[1] + 3 * e * s], [x2, y + 5 * e * s]]) + P([[x1, y], [x2, y]]), 't') + tip(x1, y, 180, 9 * s) + tip(x2, y, 0, 9 * s) + tx((x1 + x2) / 2 + (o.dx || 0), y - 5 * s, t, o.k || 'd')); };
/** Dikey ölçü */
export const dv = (id, y1, y2, x, xs, t, o = {}) => { const e = x > xs[0] ? 1 : -1, s = o.s || 1, m = (y1 + y2) / 2; return I(id, pa(P([[xs[0] + 3 * e * s, y1], [x + 5 * e * s, y1]]) + P([[xs[1] + 3 * e * s, y2], [x + 5 * e * s, y2]]) + P([[x, y1], [x, y2]]), 't') + tip(x, y1, -90, 9 * s) + tip(x, y2, 90, 9 * s) + tx(x - 5 * s, m + (o.dy || 0), t, o.k || 'd', 'middle', -90)); };
/** Kılavuz çizgisi: ok p'yi gösterir, yazı e'nin üstünde */
export const ld = (id, p, e, t, w = 40, k = 'd') => { const right = e[0] >= p[0], r = Math.atan2(p[1] - e[1], p[0] - e[0]) / RAD, x = right ? e[0] + w : e[0] - w; return I(id, pa(P([p, e, [x, e[1]]]), 't') + tip(p[0], p[1], r) + tx((e[0] + x) / 2, e[1] - 5, t, k)); };
/** Açıklama etiketi ve gösterdiği nokta */
export const nt = (id, x, y, t, to, a = 'middle', from) => I(id, (to ? pa(P([from || [x, y + 5], to]), 'k') + ci(to[0], to[1], 2.6, 'kd') : '') + tx(x, y, t, 'n', a));
export const ring = (id, x, y, w, h, r = 7) => I(id, `<rect class="ring" x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${r}"/>`);
export const at = (a, z, ...items) => items.flat().map(q => ({ ...q, a, z }));
export const back = list => list.map(q => ({ ...q, b: 1 }));
export const thumb = (items, vb = '0 0 120 100') => `<svg viewBox="${vb}" aria-hidden="true">${items.flat().map(q => (typeof q === 'string' ? q : q.svg)).join('')}</svg>`;

/** Parça noktasını (mm) verilen duruşa göre tahtaya düşürür */
export const cast = (p, o) => { const a = o.yaw * RAD, b = o.pitch * RAD, n = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], r = [Math.cos(a), 0, -Math.sin(a)], u = [n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]], d = p.map((v, i) => v - o.t[i]), dot = (x, y) => x[0] * y[0] + x[1] * y[1] + x[2] * y[2]; return [o.x + dot(d, r) * o.s, o.y - dot(d, u) * o.s]; };
/** Birinci açı (Avrupa) ve üçüncü açı (Amerika) izdüşüm işareti */
export const cone = (x, y, first, s = 1) => { const c = first ? x + 74 * s : x + 16 * s, t = first ? x : x + 46 * s; return pa(P([[t, y - 8 * s], [t + 38 * s, y - 16 * s], [t + 38 * s, y + 16 * s], [t, y + 8 * s]]) + 'Z') + ci(c, y, 16 * s) + ci(c, y, 8 * s) + pa(P([[t - 5 * s, y], [t + 43 * s, y]]) + P([[c - 21 * s, y], [c + 21 * s, y]]) + P([[c, y - 21 * s], [c, y + 21 * s]]), 'c'); };
/** Sembol çizimleri: düz gömme, havşa, derinlik */
export const sym = { bore: (x, y, s = 1, k = 'g') => pa(P([[x, y - 9 * s], [x, y], [x + 15 * s, y], [x + 15 * s, y - 9 * s]]), k), sink: (x, y, s = 1, k = 'g') => pa(P([[x, y - 11 * s], [x + 8 * s, y], [x + 16 * s, y - 11 * s]]), k), deep: (x, y, s = 1, k = 'g') => pa(P([[x, y - 12 * s], [x + 14 * s, y - 12 * s]]) + P([[x + 7 * s, y - 12 * s], [x + 7 * s, y - 4 * s]]), k) + tip(x + 7 * s, y + 1, 90, 7 * s) };
