// geom.js — Ortak vektör işlemleri ve düzlem takımları
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = a => Math.hypot(a[0], a[1], a[2]);
export const unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const clean = a => a.map(v => (Math.abs(v) < 1e-12 ? 0 : v));

/** Ana düzlemler. Y yukarı; ön düzlem XY, üst düzlem XZ, sağ düzlem YZ. */
export const PLANES = {
  front: { o: [0, 0, 0], x: [1, 0, 0], y: [0, 1, 0], n: [0, 0, 1] },
  top: { o: [0, 0, 0], x: [1, 0, 0], y: [0, 0, -1], n: [0, 1, 0] },
  right: { o: [0, 0, 0], x: [0, 0, -1], y: [0, 1, 0], n: [1, 0, 0] },
};

/** Bir yüzeyin üstünde çizim için eksen takımı: başlangıç, parça merkezinin yüzeydeki izdüşümü. */
export function frameOn(p, n) {
  n = clean(unit(n));
  const x = Math.abs(n[1]) > 0.9999 ? [1, 0, 0] : clean(unit(cross([0, 1, 0], n)));
  return { o: clean(mul(n, dot(n, p))), x, y: clean(unit(cross(n, x))), n };
}
export const shifted = (F, d) => ({ ...F, o: add(F.o, mul(F.n, d)) });
export const to3 = (F, p) => add(F.o, add(mul(F.x, p[0]), mul(F.y, p[1])));
export const to2 = (F, p) => { const d = sub(p, F.o); return [dot(d, F.x), dot(d, F.y)]; };

/** Teknik resim bakış yönleri: n izleyiciye doğru, x kağıtta sağ. */
export const VIEWS = {
  front: { n: [0, 0, 1], x: [1, 0, 0] },
  back: { n: [0, 0, -1], x: [-1, 0, 0] },
  top: { n: [0, 1, 0], x: [1, 0, 0] },
  bottom: { n: [0, -1, 0], x: [1, 0, 0] },
  left: { n: [-1, 0, 0], x: [0, 0, 1] },
  right: { n: [1, 0, 0], x: [0, 0, -1] },
  iso: { n: unit([1, 1, 1]), x: unit([1, 0, -1]) },
};
export const viewY = v => cross(v.n, v.x);
