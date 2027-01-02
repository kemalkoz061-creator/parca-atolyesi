// viewer.js — 3D görünüm: parça, kenarlar, seçim, kesit, düzlemler ve görüş küpü
import * as THREE from '../lib/three.module.min.js';
import { add, sub, mul, dot, cross, unit, len, to3, PLANES } from './geom.js';

const RAD = Math.PI / 180, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const still = matchMedia('(prefers-reduced-motion: reduce)');
export const NAMED = { front: [0, 0], back: [180, 0], right: [90, 0], left: [-90, 0], top: [0, 90], bottom: [0, -90], iso: [40, 28] };

/** Metal görünümü için ışık küresi (matcap) */
function matcap() {
  const n = 256, cv = document.createElement('canvas'); cv.width = cv.height = n;
  const c = cv.getContext('2d'), im = c.createImageData(n, n), L1 = unit([-0.45, 0.62, 0.65]), L2 = unit([0.7, 0.1, 0.55]), H = unit([-0.3, 0.55, 0.9]);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = (i + 0.5) / n * 2 - 1, y = 1 - (j + 0.5) / n * 2, r = Math.hypot(x, y), k = r > 0.995 ? 0.995 / r : 1, N = [x * k, y * k, Math.sqrt(Math.max(0, 1 - Math.min(1, r * k) ** 2))];
    const a = Math.max(0, dot(N, L1)), b = Math.max(0, dot(N, L2)), s = Math.max(0, dot(N, H)) ** 38, band = Math.exp(-(((N[1] + 0.22) / 0.2) ** 2)) * 0.07;
    const v = 0.43 + 0.5 * a ** 1.15 + 0.2 * b + 0.2 * s - band - 0.12 * (1 - N[2]) ** 2, o = 4 * (j * n + i);
    im.data[o] = clamp(v * 250, 0, 255); im.data[o + 1] = clamp(v * 252, 0, 255); im.data[o + 2] = clamp(v * 256, 0, 255); im.data[o + 3] = 255;
  }
  c.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Ekranda sabit kalınlıkta çizgi: her parça için bir dörtgen */
function lineMesh(segs, color, width, bias = 1) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const b = new THREE.InstancedInterleavedBuffer(segs, 6, 1); g.setAttribute('pa', new THREE.InterleavedBufferAttribute(b, 3, 0)); g.setAttribute('pb', new THREE.InterleavedBufferAttribute(b, 3, 3));
  g.instanceCount = segs.length / 6;
  const m = new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(color) }, alpha: { value: 1 }, w: { value: width }, res: { value: new THREE.Vector2(1, 1) }, bias: { value: bias }, clip: { value: new THREE.Vector4(0, 0, 0, 1e9) } },
    vertexShader: `attribute vec3 pa, pb; uniform float w, bias; uniform vec2 res; varying vec3 P;
      void main(){ vec4 a = projectionMatrix * modelViewMatrix * vec4(pa,1.), b = projectionMatrix * modelViewMatrix * vec4(pb,1.);
        vec2 d = (b.xy - a.xy) * res; float l = length(d); d = l < 1e-5 ? vec2(1.,0.) : d / l; vec2 n = vec2(-d.y, d.x);
        vec4 c = mix(a, b, position.x); P = mix(pa, pb, position.x);
        c.xy += (n * position.y + d * (position.x * 2. - 1.) * .5) * w / res; c.z -= bias * .0008; gl_Position = c; }`,
    fragmentShader: 'uniform vec3 col; uniform float alpha; uniform vec4 clip; varying vec3 P; void main(){ if (dot(P, clip.xyz) > clip.w) discard; gl_FragColor = vec4(col, alpha); \n#include <colorspace_fragment>\n }',
    transparent: true, depthWrite: false,
  });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; return o;
}
const segments = (line, list) => { const s = []; for (const e of list) for (let i = e.start; i + 1 < e.start + e.count; i++) for (let q = 0; q < 6; q++) s.push(line[3 * i + q]); return new Float32Array(s); };
const polySegs = lines => { const s = []; for (const l of lines) for (let i = 0; i + 1 < l.length; i++) s.push(...l[i], ...l[i + 1]); return new Float32Array(s); };

/** Çokgeni (varsa iç boşluklarıyla) üçgenlere böler; sıra numaraları [dış, ...iç] noktalarına göredir */
export const triangulate = (outer, holes) => THREE.ShapeUtils.triangulateShape(outer.map(p => new THREE.Vector2(...p)), holes.map(l => l.map(p => new THREE.Vector2(...p))));

export class Viewer {
  constructor(canvas, cube, api) {
    Object.assign(this, { canvas, cube, api, yaw: NAMED.iso[0], pitch: NAMED.iso[1], t: [0, 0, 0], s: 4, inset: { l: 0, r: 0, t: 0, b: 0 }, sel: [], hov: null, ptr: new Map(), lock: false, style: 'edges' });
    const R = this.R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, stencil: true });
    R.setClearColor(0, 0); R.autoClear = false; R.localClippingEnabled = true;
    this.scene = new THREE.Scene(); this.cam = new THREE.OrthographicCamera(); this.cam.matrixAutoUpdate = false;
    this.part = new THREE.Group(); this.marks = new THREE.Group(); this.extra = new THREE.Group(); this.scene.add(this.part, this.marks, this.extra);
    this.mat = new THREE.MeshMatcapMaterial({ matcap: matcap(), color: 0xc3c8ce, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1, side: THREE.DoubleSide });
    const ev = (n, f, el = canvas) => el.addEventListener(n, f.bind(this), { passive: false });
    ev('pointerdown', this.down); ev('pointermove', this.move); ev('pointerup', this.up); ev('pointercancel', this.cancel); ev('contextmenu', e => e.preventDefault());
    ev('pointerleave', () => this.setHover(null));
    ev('wheel', e => { e.preventDefault(); this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.offsetX, e.offsetY); });
    ev('click', this.cubeTap, cube);
    new ResizeObserver(() => this.resize()).observe(canvas.parentElement); this.resize();
  }
  resize() {
    const el = this.canvas.parentElement, w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    const d = Math.min(devicePixelRatio || 1, 2.5); this.W = w; this.H = h; this.R.setPixelRatio(d); this.R.setSize(w, h, false);
    const z = this.cube.clientWidth || 84; this.cube.width = this.cube.height = z * d; this.api.onResize?.(w, h, d);
    if (!this.fitted) this.fit(false); this.invalidate();
  }

  /* ---------- kamera ---------- */
  basis(yaw = this.yaw, pitch = this.pitch) {
    const a = yaw * RAD, b = pitch * RAD, n = [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], r = [Math.cos(a), 0, -Math.sin(a)];
    return { n, r, u: cross(n, r) };
  }
  get center() { const i = this.inset; return [(i.l + this.W - i.r) / 2, (i.t + this.H - i.b) / 2]; }
  screen(p) { const B = this.basis(), d = sub(p, this.t), c = this.center; return [c[0] + dot(d, B.r) * this.s, c[1] - dot(d, B.u) * this.s, dot(d, B.n)]; }
  setCamera() {
    const { n, r, u } = this.basis(), D = this.far = Math.max(50, (this.size || 100) * 3 + len(this.t)), C = this.cam, c = this.center, s = this.s;
    C.matrix.makeBasis(new THREE.Vector3(...r), new THREE.Vector3(...u), new THREE.Vector3(...n)).setPosition(...add(this.t, mul(n, D)));
    C.left = -c[0] / s; C.right = (this.W - c[0]) / s; C.top = c[1] / s; C.bottom = -(this.H - c[1]) / s; C.near = 0.01; C.far = 2 * D; C.updateProjectionMatrix(); C.updateMatrixWorld(true);
  }
  pan(dx, dy) { const B = this.basis(); this.t = add(this.t, add(mul(B.r, -dx / this.s), mul(B.u, dy / this.s))); this.fitted = true; this.touched(); }
  zoom(f, x, y) { const c = this.center, s2 = clamp(this.s * f, 0.02, 4000), B = this.basis(), k = 1 / this.s - 1 / s2; this.t = add(this.t, add(mul(B.r, (x - c[0]) * k), mul(B.u, -(y - c[1]) * k))); this.s = s2; this.fitted = true; this.touched(); }
  orbit(dx, dy) { if (this.lock) return; this.yaw = ((this.yaw - dx * 0.45 + 540) % 360) - 180; this.pitch = clamp(this.pitch + dy * 0.45, -90, 90); this.touched(); }
  touched() { this.anim = null; this.invalidate(); }
  /** İstenen bakışa yumuşakça döner. to: {yaw, pitch, t, s} */
  glide(to, animate = true) {
    const a = { yaw: this.yaw, pitch: this.pitch, t: this.t, s: this.s }, b = { ...a, ...to };
    b.yaw = a.yaw + ((((b.yaw - a.yaw) % 360) + 540) % 360) - 180;
    if (!animate || still.matches) { Object.assign(this, b); this.yaw = ((this.yaw + 540) % 360) - 180; this.anim = null; this.invalidate(); return; }
    const t0 = performance.now();
    this.anim = now => { const k = clamp((now - t0) / 320, 0, 1), e = 1 - (1 - k) ** 3; this.yaw = a.yaw + (b.yaw - a.yaw) * e; this.pitch = a.pitch + (b.pitch - a.pitch) * e; this.t = add(a.t, mul(sub(b.t, a.t), e)); this.s = a.s * (b.s / a.s) ** e; if (k >= 1) { this.yaw = ((this.yaw + 540) % 360) - 180; this.anim = null; } };
    this.invalidate();
  }
  fitTo(box, yaw = this.yaw, pitch = this.pitch, pad = 0.8) {
    const B = this.basis(yaw, pitch), c = mul(add(box[0], box[1]), 0.5), h = mul(sub(box[1], box[0]), 0.5), ext = v => Math.abs(v[0]) * h[0] + Math.abs(v[1]) * h[1] + Math.abs(v[2]) * h[2], i = this.inset;
    const w = Math.max(60, this.W - i.l - i.r), H = Math.max(60, this.H - i.t - i.b);
    return { t: c, s: Math.min(w / (2 * ext(B.r) || 1), H / (2 * ext(B.u) || 1)) * pad };
  }
  fit(animate = true, view) { const b = this.model?.box || [[-40, -40, -40], [40, 40, 40]], [yaw, pitch] = view || [this.yaw, this.pitch]; this.glide({ yaw, pitch, ...this.fitTo(b, yaw, pitch, this.model ? 0.8 : 0.62) }, animate); if (this.W) this.fitted = true; }
  look(name) { this.fit(true, NAMED[name]); }
  /** Çizim düzlemine dik bak ve döndürmeyi kilitle */
  face(F, box) {
    const n = F.n, pitch = Math.asin(clamp(n[1], -1, 1)) / RAD, yaw = Math.abs(n[1]) > 0.9999 ? 0 : Math.atan2(n[0], n[2]) / RAD; this.lock = true; this.frame = F;
    const b = box || [[-45, -45, -45], [45, 45, 45]], q = this.fitTo(b, yaw, pitch, 0.72), on = add(q.t, mul(n, dot(sub(F.o, q.t), n)));
    this.glide({ yaw, pitch, t: on, s: q.s });
  }
  release() { this.lock = false; this.frame = null; }
  /** Çizim ekranının kullandığı 2B görünüm */
  flat() { const F = this.frame, d = sub(this.t, F.o), c = this.center; return { cx: c[0], cy: c[1], s: this.s, u: dot(d, F.x), v: dot(d, F.y) }; }

  /* ---------- model ---------- */
  /** Seçim yapılan model: komut açıkken işlemden önceki hâli */
  get M() { return this.base || this.model; }
  setBase(m) { this.base = m; this.hov = null; this.paintMarks(); }
  clear(g) { for (const o of [...g.children]) { g.remove(o); if (o.shared) o.geometry.deleteAttribute('position'); o.geometry?.dispose(); // ortak nokta dizisi silinirse gövde eski kopyayı çizmeyi sürdürür
      if (o.material && o.material !== this.mat) o.material.dispose(); } }
  setModel(m) {
    this.clear(this.part); this.model = m; this.sel = []; this.hov = null; this.clear(this.marks);
    if (m) {
      const g = this.geo = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(m.nor, 3)); g.setIndex(new THREE.BufferAttribute(m.idx, 1));
      if (m.col) g.setAttribute('color', new THREE.BufferAttribute(m.col, 3)); if (this.mat.vertexColors !== !!m.col) { this.mat.vertexColors = !!m.col; this.mat.needsUpdate = true; } this.mat.color.set(m.col ? '#ffffff' : this.tone || '#c3c8ce'); // montajda her parçanın kendi rengi
      this.body = new THREE.Mesh(g, this.mat); this.body.frustumCulled = false; this.part.add(this.body);
      this.edges = lineMesh(segments(m.line, m.edges.filter(e => !e.smooth)), this.ink || '#1a1d22', 1.6); this.soft = lineMesh(segments(m.line, m.edges.filter(e => e.smooth)), this.ink || '#1a1d22', 1); this.soft.material.uniforms.alpha.value = 0.28;
      this.part.add(this.soft, this.edges); this.size = len(sub(m.box[1], m.box[0])); this.applyStyle();
    } else this.geo = this.body = this.edges = this.soft = null;
    this.cut(this.section); this.invalidate();
  }
  setColor(c) { this.tone = c; if (!this.mat.vertexColors) this.mat.color.set(c); this.invalidate(); }
  /** Montajda parçalar yer değiştirince: diziler yerinde değişti, ekrana yeniden gönder */
  sync() {
    const m = this.model; if (!m || !this.geo) return; this.geo.getAttribute('position').needsUpdate = this.geo.getAttribute('normal').needsUpdate = true;
    for (const [o, s] of [[this.edges, false], [this.soft, true]]) { const d = o.geometry.getAttribute('pa').data; d.array.set(segments(m.line, m.edges.filter(e => !!e.smooth === s))); d.needsUpdate = true; } this.pk = null; this.paintMarks();
  }
  /** Ekran noktasının, p'den geçen ve ekrana paralel düzlemdeki karşılığı */
  lift(x, y, p) { const B = this.basis(), c = this.center, o = add(this.t, add(mul(B.r, (x - c[0]) / this.s), mul(B.u, -(y - c[1]) / this.s))); return add(o, mul(B.n, dot(sub(p, o), B.n))); }
  setInk(c) { this.ink = c; for (const e of [this.edges, this.soft]) if (e) e.material.uniforms.col.value.set(c); this.invalidate(); }
  setStyle(s) { this.style = s; this.applyStyle(); this.invalidate(); }
  applyStyle() { if (!this.body) return; this.edges.visible = this.style !== 'shade'; this.soft.visible = this.style === 'edges'; const x = this.style === 'xray'; this.mat.transparent = x; this.mat.opacity = x ? 0.32 : 1; this.mat.depthWrite = !x; this.edges.material.depthTest = !x; this.mat.needsUpdate = true; }
  faceMesh(ids, color, opacity) {
    const m = this.M, idx = []; for (const i of ids) for (let k = m.faces[i].start; k < m.faces[i].start + m.faces[i].count; k++) idx.push(m.idx[k]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', m === this.model ? this.geo.getAttribute('position') : (m.attr ||= new THREE.BufferAttribute(m.pos, 3))); g.setIndex(idx);
    const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, clippingPlanes: this.plane ? [this.plane] : [] })); o.frustumCulled = false; o.shared = m === this.model; return o;
  }
  setSel(list) { this.sel = list; this.paintMarks(); }
  setHover(h) { if ((h?.t || '') + (h?.i ?? '') === (this.hov?.t || '') + (this.hov?.i ?? '')) return; this.hov = h; this.paintMarks(); }
  paintMarks() {
    this.clear(this.marks); const m = this.M;
    if (m) {
      const put = (list, col, op, w) => {
        const f = list.filter(q => q.t === 'f' && m.faces[q.i]).map(q => q.i), e = list.filter(q => q.t === 'e' && m.edges[q.i]).map(q => m.edges[q.i]);
        if (f.length) this.marks.add(this.faceMesh(f, col, op)); if (e.length) { const l = lineMesh(segments(m.line, e), col, w, 3); l.material.uniforms.clip.value = this.clip4(); this.marks.add(l); }
      };
      if (this.hov && !this.sel.some(q => q.t === this.hov.t && q.i === this.hov.i)) put([this.hov], '#3d55e0', 0.22, 4); put(this.sel, '#ff5a1f', 0.5, 4.2);
    }
    this.invalidate();
  }
  /** Ek çizgiler: kullanılmamış çizimler, seçilen alanlar */
  setExtra(items) {
    this.clear(this.extra);
    for (const q of items) {
      if (q.lines) { const l = lineMesh(polySegs(q.lines), q.color, q.width || 2, 2); if (q.over) l.material.depthTest = false; this.extra.add(l); }
      if (q.tris) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(q.tris, 3)); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: q.color, transparent: true, opacity: q.opacity || 0.2, side: THREE.DoubleSide, depthWrite: false, depthTest: !q.over })); o.frustumCulled = false; o.renderOrder = 2; this.extra.add(o); }
    }
    this.invalidate();
  }
  /** Çizim bölgesini 3B üçgenlere çevirir */
  fill(outer, holes, F) {
    const v = p => new THREE.Vector2(p[0], p[1]), c = outer.map(v), h = holes.map(q => q.map(v)), all = [outer, ...holes].flat(); return THREE.ShapeUtils.triangulateShape(c, h).flat().flatMap(i => to3(F, all[i]));
  }
  /** Parçanın küçük resmi: yalnızca parçanın kapladığı bölge */
  snapshot(w, h, bg) {
    this.render(); const B = this.model.box, P = Array.from({ length: 8 }, (_, i) => this.screen([B[i & 1][0], B[(i >> 1) & 1][1], B[(i >> 2) & 1][2]])), X = P.map(p => p[0]), Y = P.map(p => p[1]), d = this.canvas.width / this.W;
    const mx = (Math.min(...X) + Math.max(...X)) / 2, my = (Math.min(...Y) + Math.max(...Y)) / 2, k = Math.max((Math.max(...X) - Math.min(...X)) / w, (Math.max(...Y) - Math.min(...Y)) / h, 0.01) * 1.12, c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.drawImage(this.canvas, (mx - w * k / 2) * d, (my - h * k / 2) * d, w * k * d, h * k * d, 0, 0, w, h); return c.toDataURL('image/jpeg', 0.75);
  }
  /** Üç ana düzlemi göster (çizim yeri seçmek için) */
  showPlanes(on) {
    this.planes = on ? Object.keys(PLANES) : null; if (!on) { this.setExtra([]); return; }
    const L = this.planeR = this.model ? this.size * 0.42 : 30, col = { front: '#3d55e0', top: '#0f8f86', right: '#c2412d' };
    this.setExtra(this.planes.map(k => { const F = PLANES[k], q = [[-L, -L], [L, -L], [L, L], [-L, L]].map(p => to3(F, p)); return { lines: [[...q, q[0]]], color: col[k], width: 1.6, tris: [q[0], q[1], q[2], q[0], q[2], q[3]].flat(), opacity: this.planeHot === k ? 0.34 : 0.13 }; }));
  }
  planeAt(x, y) {
    if (!this.planes) return null; const c = this.center, B = this.basis(), o = add(this.t, add(mul(B.r, (x - c[0]) / this.s), mul(B.u, -(y - c[1]) / this.s))), hits = [];
    for (const k of this.planes) { const F = PLANES[k], d = dot(B.n, F.n); if (Math.abs(d) < 0.05) continue; const h = -dot(sub(o, F.o), F.n) / d, p = add(o, mul(B.n, h)); if (Math.abs(dot(p, F.x)) < this.planeR && Math.abs(dot(p, F.y)) < this.planeR) hits.push([h, k, Math.hypot(dot(p, F.x), dot(p, F.y))]); }
    return hits.sort((a, b) => b[0] - a[0])[0]?.[1] || null;
  }

  /* ---------- kesit ---------- */
  clip4() { const p = this.plane; return p ? new THREE.Vector4(-p.normal.x, -p.normal.y, -p.normal.z, p.constant) : new THREE.Vector4(0, 0, 0, 1e9); }
  /** sec: {n:[…], d} — n·p > d olan taraf gizlenir */
  cut(sec) {
    this.section = sec; this.plane = sec ? new THREE.Plane(new THREE.Vector3(...mul(sec.n, -1)), sec.d) : null; this.mat.clippingPlanes = this.plane ? [this.plane] : []; this.mat.needsUpdate = true;
    for (const o of this.caps || []) { this.part.remove(o); o.material.dispose(); if (o.own) o.geometry.dispose(); } this.caps = [];
    for (const e of [this.edges, this.soft]) if (e) e.material.uniforms.clip.value = this.clip4();
    if (sec && this.body) {
      for (const [side, op] of [[THREE.BackSide, THREE.IncrementWrapStencilOp], [THREE.FrontSide, THREE.DecrementWrapStencilOp]]) {
        const o = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ side, colorWrite: false, depthWrite: false, depthTest: false, stencilWrite: true, stencilFunc: THREE.AlwaysStencilFunc, stencilFail: op, stencilZFail: op, stencilZPass: op, clippingPlanes: [this.plane] })); o.renderOrder = 1; o.frustumCulled = false; this.part.add(o); this.caps.push(o);
      }
      const L = this.size * 1.2, u = Math.abs(sec.n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], x = unit(cross(u, sec.n)), y = cross(sec.n, x), c = mul(add(this.model.box[0], this.model.box[1]), 0.5), o = add(c, mul(sec.n, sec.d - dot(c, sec.n))), g = new THREE.BufferGeometry();
      const q = [[-L, -L], [L, -L], [L, L], [-L, -L], [L, L], [-L, L]].flatMap(p => add(o, add(mul(x, p[0]), mul(y, p[1])))); g.setAttribute('position', new THREE.Float32BufferAttribute(q, 3));
      const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { a: { value: new THREE.Color('#ff8a4c') }, b: { value: new THREE.Color('#7c2d10') }, k: { value: this.R.getPixelRatio() } }, vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }', fragmentShader: 'uniform vec3 a,b; uniform float k; void main(){ float t = mod(gl_FragCoord.x - gl_FragCoord.y, 9.*k); gl_FragColor = vec4(t < 1.3*k ? b : a, 1.); \n#include <colorspace_fragment>\n }' });
      Object.assign(m, { stencilWrite: true, stencilRef: 0, stencilFunc: THREE.NotEqualStencilFunc, stencilFail: THREE.ReplaceStencilOp, stencilZFail: THREE.ReplaceStencilOp, stencilZPass: THREE.ReplaceStencilOp });
      const cap = new THREE.Mesh(g, m); cap.own = true; cap.renderOrder = 1.1; cap.frustumCulled = false; this.part.add(cap); this.caps.push(cap); this.body.renderOrder = 2;
    }
    this.paintMarks();
  }

  /* ---------- seçme ---------- */
  project() {
    const key = [this.yaw, this.pitch].join(); if (this.pk === key && this.pm === this.M) return this.pj;
    const m = this.M, B = this.basis(), f = a => { const n = a.length / 3, o = new Float32Array(3 * n); for (let i = 0; i < n; i++) { const x = a[3 * i], y = a[3 * i + 1], z = a[3 * i + 2]; o[3 * i] = x * B.r[0] + y * B.r[1] + z * B.r[2]; o[3 * i + 1] = x * B.u[0] + y * B.u[1] + z * B.u[2]; o[3 * i + 2] = x * B.n[0] + y * B.n[1] + z * B.n[2]; } return o; };
    this.pk = key; this.pm = m; return this.pj = { v: f(m.pos), l: f(m.line) };
  }
  plan(x, y) { const c = this.center, B = this.basis(); return [(x - c[0]) / this.s + dot(this.t, B.r), -(y - c[1]) / this.s + dot(this.t, B.u)]; }
  hidden(p3) { return this.section && dot(p3, this.section.n) > this.section.d + 1e-6; }
  ray(u, v) {
    const m = this.M, P = this.project().v, B = this.basis(); let best = -Infinity, tri = -1;
    for (let k = 0; k < m.idx.length; k += 3) {
      const a = 3 * m.idx[k], b = 3 * m.idx[k + 1], c = 3 * m.idx[k + 2], ax = P[a] - u, ay = P[a + 1] - v, bx = P[b] - u, by = P[b + 1] - v, cx = P[c] - u, cy = P[c + 1] - v;
      const w0 = bx * cy - by * cx, w1 = cx * ay - cy * ax, w2 = ax * by - ay * bx; if (!((w0 >= 0 && w1 >= 0 && w2 >= 0) || (w0 <= 0 && w1 <= 0 && w2 <= 0))) continue;
      const A = w0 + w1 + w2; if (Math.abs(A) < 1e-14) continue; const d = (w0 * P[a + 2] + w1 * P[b + 2] + w2 * P[c + 2]) / A; if (d <= best) continue;
      if (this.section && this.hidden(add(add(mul(B.r, u), mul(B.u, v)), mul(B.n, d)))) continue; best = d; tri = k;
    }
    if (tri < 0) return null; return { i: m.faces.findIndex(f => tri >= f.start && tri < f.start + f.count), d: best, p: add(add(mul(B.r, u), mul(B.u, v)), mul(B.n, best)) };
  }
  /** Ekran noktasındaki yüzey ya da kenar. want: 'any' | 'face' | 'edge' */
  pick(x, y, want = 'any', touch = false) {
    if (!this.M) return null; const [u, v] = this.plan(x, y), hit = this.ray(u, v);
    if (want !== 'face') {
      const L = this.project().l, tol = (touch ? (want === 'edge' ? 26 : 15) : want === 'edge' ? 12 : 7) / this.s, slack = this.size * 0.02 + 3 / this.s, B = this.basis(); let d = tol, b = null;
      this.M.edges.forEach((e, i) => {
        if (e.smooth && want !== 'edge') return;
        for (let k = e.start; k + 1 < e.start + e.count; k++) {
          const ax = L[3 * k], ay = L[3 * k + 1], bx = L[3 * k + 3], by = L[3 * k + 4], X = bx - ax, Y = by - ay, t = clamp(((u - ax) * X + (v - ay) * Y) / (X * X + Y * Y || 1), 0, 1), h = Math.hypot(ax + X * t - u, ay + Y * t - v);
          if (h < d) { const w = L[3 * k + 2] + (L[3 * k + 5] - L[3 * k + 2]) * t, r = this.ray(ax + X * t, ay + Y * t); if (r && r.d > w + slack) continue; const p = add(add(mul(B.r, ax + X * t), mul(B.u, ay + Y * t)), mul(B.n, w)); if (this.hidden(p)) continue; d = h; b = { t: 'e', i, p }; }
        }
      });
      if (b) return b; if (want === 'edge') return null;
    }
    return hit ? { t: 'f', i: hit.i, p: hit.p } : null;
  }

  /* ---------- dokunma ve fare ---------- */
  down(e) {
    this.canvas.setPointerCapture(e.pointerId); this.ptr.set(e.pointerId, [e.offsetX, e.offsetY]); this.anim = null;
    this.g = { x: e.offsetX, y: e.offsetY, lx: e.offsetX, ly: e.offsetY, moved: this.ptr.size > 1, mode: e.button === 2 || e.shiftKey || (e.button === 1 && e.ctrlKey) ? 'pan' : 'orbit', btn: e.button, grab: this.ptr.size === 1 && e.button === 0 && !e.shiftKey && !e.ctrlKey && !!this.api.onGrab?.(e.offsetX, e.offsetY, e.pointerType !== 'mouse') }; if (this.ptr.size > 1) { this.pin = this.pair(); this.api.onDrop?.(); }
  }
  pair() { const [a, b] = [...this.ptr.values()]; return { d: Math.hypot(a[0] - b[0], a[1] - b[1]), m: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] }; }
  move(e) {
    if (!this.ptr.has(e.pointerId)) { if (e.pointerType === 'mouse') { this.api.onHover?.(e.offsetX, e.offsetY); } return; }
    this.ptr.set(e.pointerId, [e.offsetX, e.offsetY]);
    if (this.ptr.size > 1) { const n = this.pair(); if (this.pin) { this.pan(n.m[0] - this.pin.m[0], n.m[1] - this.pin.m[1]); this.zoom(n.d / (this.pin.d || 1), ...n.m); } this.pin = n; return; }
    const g = this.g; if (!g) return; if (!g.moved && Math.hypot(e.offsetX - g.x, e.offsetY - g.y) < (e.pointerType === 'mouse' ? 4 : 9)) return;
    if (!g.moved) { g.moved = true; g.lx = e.offsetX; g.ly = e.offsetY; this.setHover(null); }
    if (g.grab) { this.api.onDrag(e.offsetX, e.offsetY); return; } const dx = e.offsetX - g.lx, dy = e.offsetY - g.ly; g.lx = e.offsetX; g.ly = e.offsetY; if (g.mode === 'pan') this.pan(dx, dy); else this.orbit(dx, dy);
  }
  up(e) { this.ptr.delete(e.pointerId); this.pin = null; const g = this.g; if (this.ptr.size) { if (g) { const [q] = this.ptr.values(); g.lx = q[0]; g.ly = q[1]; } return; } this.g = null; if (g?.grab) this.api.onDrop(); if (g && !g.moved && g.btn === 0) this.api.onTap?.(e.offsetX, e.offsetY, e.pointerType !== 'mouse', e.shiftKey || e.ctrlKey || e.metaKey); }
  cancel(e) { this.ptr.delete(e.pointerId); this.pin = null; if (this.g?.grab) this.api.onDrop(); this.g = null; }

  /* ---------- görüş küpü ---------- */
  cubeFaces() {
    const B = this.basis(), F = [['front', 'ÖN', [0, 0, 1], [1, 0, 0]], ['back', 'ARKA', [0, 0, -1], [-1, 0, 0]], ['right', 'SAĞ', [1, 0, 0], [0, 0, -1]], ['left', 'SOL', [-1, 0, 0], [0, 0, 1]], ['top', 'ÜST', [0, 1, 0], [1, 0, 0]], ['bottom', 'ALT', [0, -1, 0], [1, 0, 0]]];
    return F.map(([k, t, n, x]) => ({ k, t, n, x, y: cross(n, x), z: dot(n, B.n) })).filter(f => f.z > 0.02).map(f => { const P = v => [dot(v, B.r), -dot(v, B.u)]; return { ...f, o: P(f.n), ux: P(f.x), uy: P(f.y) }; });
  }
  drawCube() {
    const c = this.cube.getContext('2d'), z = this.cube.width, h = z / 2, R = z * 0.27, css = getComputedStyle(this.cube), ink = css.color, bg = css.borderTopColor; // light-dark() ancak gerçek bir özellikte çözülür
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, z, z); const k = z / 84;
    // eksen oku küpün arkasındaysa önce, önündeyse sonra çizilir
    const B = this.basis(), P = v => [h + dot(v, B.r) * R, h - dot(v, B.u) * R], o = [-1.18, -1.18, -1.18], front = dot(o, B.n) > 0;
    const axes = () => { for (const [i, col, n] of [[0, '#c2412d', 'X'], [1, '#0f8f86', 'Y'], [2, '#3d55e0', 'Z']]) { const e = [...o]; e[i] = 0.72; const a = P(o), b = P(e), l = [...e]; l[i] = 1.02; const t = P(l); c.beginPath(); c.moveTo(...a); c.lineTo(...b); c.strokeStyle = c.fillStyle = col; c.lineWidth = 2 * k; c.stroke(); c.font = `700 ${11 * k}px Barlow, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(n, ...t); } };
    if (!front) axes();
    for (const f of this.cubeFaces()) {
      const q = R / 50; c.setTransform(f.ux[0] * q, f.ux[1] * q, -f.uy[0] * q, -f.uy[1] * q, h + f.o[0] * R, h + f.o[1] * R);
      c.fillStyle = bg; c.fillRect(-50, -50, 100, 100); c.fillStyle = `rgba(40,52,150,${(0.2 * (1 - f.z)).toFixed(3)})`; c.fillRect(-50, -50, 100, 100);
      c.fillStyle = ink; c.font = `700 ${f.t.length > 3 ? 27 : 32}px Barlow, system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(f.t, 0, 2);
      c.setTransform(1, 0, 0, 1, 0, 0); c.beginPath(); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) c.lineTo(h + (f.o[0] + f.ux[0] * a + f.uy[0] * b) * R, h + (f.o[1] + f.ux[1] * a + f.uy[1] * b) * R); c.closePath(); c.strokeStyle = ink; c.lineWidth = 1.3 * k; c.lineJoin = 'round'; c.stroke();
    }
    if (front) axes();
  }
  cubeTap(e) {
    if (this.lock) return; const z = this.cube.clientWidth, h = z / 2, R = z * 0.27, x = (e.offsetX - h) / R, y = (e.offsetY - h) / R; let hit = null;
    for (const f of this.cubeFaces()) { const px = x - f.o[0], py = y - f.o[1], D = f.ux[0] * f.uy[1] - f.ux[1] * f.uy[0], a = (px * f.uy[1] - py * f.uy[0]) / D, b = (f.ux[0] * py - f.ux[1] * px) / D; if (Math.abs(a) <= 1.05 && Math.abs(b) <= 1.05) hit = { f, a, b }; }
    if (!hit) { this.look('iso'); return; }
    const s = v => (Math.abs(v) > 0.62 ? Math.sign(v) : 0), d = unit(add(hit.f.n, add(mul(hit.f.x, s(hit.a)), mul(hit.f.y, s(hit.b)))));
    this.fit(true, Math.abs(d[1]) > 0.999 ? [0, 90 * Math.sign(d[1])] : [Math.atan2(d[0], d[2]) / RAD, Math.asin(d[1]) / RAD]);
  }

  /* ---------- çizdirme ---------- */
  invalidate() { if (!this.raf) this.raf = requestAnimationFrame(n => { this.raf = 0; if (this.anim) this.anim(n); this.render(); if (this.anim) this.invalidate(); }); }
  render() {
    if (!this.W) return; this.setCamera(); const d = this.R.getPixelRatio();
    for (const g of [this.part, this.marks, this.extra]) for (const o of g.children) if (o.material.uniforms?.res) { o.material.uniforms.res.value.set(this.W * d / 2, this.H * d / 2); const u = o.material.uniforms.w; if (o.lw === undefined) o.lw = u.value; u.value = o.lw * d / 2; }
    this.R.clear(); this.R.render(this.scene, this.cam); this.drawCube(); this.api.onView?.();
  }
}
