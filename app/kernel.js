// kernel.js — Katı modelleme çekirdeği.
// İşlem listesini (çizim, uzat, delik, radyüs…) sırayla gerçek katı cisme çevirir.
// Geometri motoru: Open CASCADE Technology (LGPL 2.1), replicad-opencascadejs derlemesi.
import init from '../lib/occt.js';
import { findRegions, pickRegions, toPolygon } from './profile.js';
import { Veil, place, shadow, spans, turn, unturn, weld } from './veil.js';
import { PLANES, frameOn, shifted, to3, to2, add, sub, mul, dot, cross, len, unit, viewY } from './geom.js';

let oc, S, C, SH, hollow;
const RAD = Math.PI / 180;

/* ---------- bellek ve hata ---------- */
let bin = [], meshed = [];
const T = o => { bin.push(o); return o; };
/** Motorun döndürdüğü bazı nesnelerin yıkıcısı boş; onları önce boşaltıp belleği elle bırakırız. */
const drop = o => {
  try {
    const { ptr, ptrType } = o.$$, manual = ptrType.registeredClass.rawDestructor === hollow;
    if (o.Nullify) o.Nullify();
    o.delete();
    if (manual) oc._free(ptr);
  } catch { /* zaten silinmiş */ }
};
/** Üçgen ağlarını ve saklanmayan nesneleri siler; ağ silinmezse bellek geri verilmiyor. */
function sweep(keep) {
  for (const s of meshed) oc.BRepTools.Clean(s, true);
  meshed = [];
  for (const o of bin) if (!keep.has(o)) drop(o);
  bin = [];
}
function heldBy(chain) {
  const keep = new Set();
  for (const r of [...chain, ...[...parts.values()].map(p => ({ cur: p }))]) for (const part of [r.cur, ...(r.tools?.tools || [])]) if (part) {
    keep.add(part.shape); for (const q of part.faces) keep.add(q.face); if (part.edges) for (const e of part.edges) keep.add(e.shape);
  }
  return keep;
}
/** Görüntü ağının inceliği (ders dosyası üretilirken kabalaştırılır) */
export const fine = { lin: 0.0006, ang: 0.18 };
function mesh(shape, lin, ang) { T(new oc.BRepMesh_IncrementalMesh_2(shape, lin, false, ang, false)); meshed.push(shape); }
class Err extends Error {}
const fail = m => { throw new Err(m); };
/** Motorun kendisi çöktü mü? Çöktüyse aynı kopyayla devam edilmez, sayfa yenisini açar (engine.js). */
export const crashed = e => e instanceof WebAssembly.RuntimeError || (e instanceof RangeError && /call stack/i.test(e.message)) || /^abort/i.test(e?.message || '');
const crash = id => Object.assign(new Error('Motor durdu'), { crash: id || true });

export async function boot(wasmBinary) {
  oc = await init({ wasmBinary, print() {}, printErr() {} }); bin = []; meshed = []; chain = []; cur = null; parts.clear();
  const probe = new oc.gp_Ax1_1().Location(); hollow = probe.$$.ptrType.registeredClass.rawDestructor;
  S = oc.GeomAbs_SurfaceType; C = oc.GeomAbs_CurveType; SH = oc.TopAbs_ShapeEnum;
}

/* ---------- kısa yapıcılar ---------- */
const Pn = p => T(new oc.gp_Pnt_3(p[0], p[1], p[2]));
const Dr = p => T(new oc.gp_Dir_4(p[0], p[1], p[2]));
const Vc = p => T(new oc.gp_Vec_4(p[0], p[1], p[2]));
const xyz = g => { T(g); return [g.X(), g.Y(), g.Z()]; };
const range = () => T(new oc.Message_ProgressRange_1());

function explore(shape, kind) {
  const out = [], ex = T(new oc.TopExp_Explorer_2(shape, kind, SH.TopAbs_SHAPE));
  for (; ex.More(); ex.Next()) out.push(T(ex.Current()));
  return out;
}
function uniq(list) {
  const map = new Map(), out = [];
  for (const s of list) {
    const h = s.HashCode(1 << 30), b = map.get(h) || [];
    if (b.some(q => q.IsSame(s))) continue;
    b.push(s); map.set(h, b); out.push(s);
  }
  return out;
}
const facesOf = s => uniq(explore(s, SH.TopAbs_FACE)).map(f => T(oc.TopoDS.Face_1(f)));
const solidsOf = s => explore(s, SH.TopAbs_SOLID);
const volume = s => { const g = T(new oc.GProp_GProps_1()); oc.BRepGProp.VolumeProperties_1(s, g, true, false, false); return g.Mass(); };
const isRev = s => s.Orientation_1() === oc.TopAbs_Orientation.TopAbs_REVERSED;

function bbox(s) {
  const b = T(new oc.Bnd_Box_1()); oc.BRepBndLib.AddOptimal(s, b, false, false);
  if (b.IsVoid()) return null;
  const g = b.GetGap(), lo = xyz(b.CornerMin()), hi = xyz(b.CornerMax());
  return [lo.map(v => v + g), hi.map(v => v - g)];
}
const diagOf = s => { const b = bbox(s); return b ? len(sub(b[1], b[0])) + len(b[0]) + len(b[1]) : 100; };

/* ---------- yüzey ve kenar tanıma ---------- */
const canon = d => { const k = d.find(v => Math.abs(v) > 1e-7); return k < 0 ? mul(d, -1) : d; };
function surfInfo(face) {
  const a = T(new oc.BRepAdaptor_Surface_2(face, false)), t = a.GetType();
  const V = (u, v) => xyz(a.Value(u, v));
  if (t === S.GeomAbs_Plane) {
    const pl = T(a.Plane()), n = xyz(T(pl.Axis()).Direction()), p = xyz(pl.Location());
    const old = isRev(face) ? mul(n, -1) : n, left = !pl.Direct(), m = left ? mul(old, -1) : old, c = canon(n); // döndürmeyle oluşan düzlemlerin eksen takımı sol elli olabilir; o zaman yön terstir
    return { k: 'plane', n: m, ...(left ? { n0: old } : {}), p, key: [...c, dot(c, p)] };
  }
  if (t === S.GeomAbs_Cylinder) {
    const cy = T(a.Cylinder()), ax = T(cy.Axis()), d = canon(xyz(ax.Direction())), q = xyz(ax.Location()), p = sub(q, mul(d, dot(q, d)));
    return { k: 'cyl', d, p, r: cy.Radius(), key: [...d, ...p, cy.Radius()] };
  }
  if (t === S.GeomAbs_Cone) {
    const p0 = V(0, 0), p1 = V(Math.PI, 0), q0 = V(0, 1), q1 = V(Math.PI, 1), c0 = mul(add(p0, p1), 0.5), c1 = mul(add(q0, q1), 0.5);
    let d = unit(sub(c1, c0)); const h = len(sub(c1, c0)), r0 = len(sub(p0, c0)), r1 = len(sub(q0, c1)), k = (r1 - r0) / h;
    const apex = sub(c0, mul(d, r0 / k)); if (k < 0) d = mul(d, -1);
    return { k: 'cone', d, p: apex, ang: Math.atan(Math.abs(k)) / RAD, key: [...d, ...apex, Math.abs(k)] };
  }
  if (t === S.GeomAbs_Sphere) { const s = T(a.Sphere()), p = xyz(s.Location()); return { k: 'sph', p, r: s.Radius(), key: [...p, s.Radius()] }; }
  if (t === S.GeomAbs_Torus) {
    const a0 = V(0, 0), a1 = V(Math.PI, 0), i0 = V(0, Math.PI), p = mul(add(a0, a1), 0.5), R0 = len(sub(a0, p)), R1 = dot(sub(i0, p), unit(sub(a0, p)));
    const d = canon(unit(cross(sub(a0, p), sub(V(Math.PI / 2, 0), p))));
    return { k: 'tor', d, p, R: (R0 + R1) / 2, r: Math.abs(R0 - R1) / 2, key: [...d, ...p, R0, R1] };
  }
  const u0 = a.FirstUParameter(), u1 = a.LastUParameter(), v0 = a.FirstVParameter(), v1 = a.LastVParameter();
  const f = v => Math.max(-1e4, Math.min(1e4, v));
  return { k: 'free', key: [...V(f(u0), f(v0)), ...V(f(u1), f(v1)), ...V((f(u0) + f(u1)) / 2, (f(v0) + f(v1)) / 2)] };
}
const sameKey = (a, b) => a.k === b.k && a.key.length === b.key.length && a.key.every((v, i) => Math.abs(v - b.key[i]) < 1e-4);

const vertexAt = p => T(T(new oc.BRepBuilderAPI_MakeVertex(Pn(p))).Vertex());
function distance(a, b) {
  const d = T(new oc.BRepExtrema_DistShapeShape_1());
  d.LoadS1(a); d.LoadS2(b); d.Perform(range());
  if (!d.IsDone() || !d.NbSolution()) return null;
  return { v: d.Value(), a: xyz(d.PointOnShape1(1)), b: xyz(d.PointOnShape2(1)) };
}

/** Yüzeyin üstünde, sınırlarının içinde bir nokta (üçgen ağından). */
function pointOn(face) {
  const loc = T(new oc.TopLoc_Location_1());
  let h = T(oc.BRep_Tool.Triangulation(face, loc, 0));
  if (h.IsNull()) { mesh(face, 0.5, 0.6); h = T(oc.BRep_Tool.Triangulation(face, loc, 0)); }
  if (h.IsNull()) return null;
  const tr = h.get(), M = T(loc.Transformation());
  let best = null, A = -1;
  for (let i = 1; i <= tr.NbTriangles(); i++) {
    const t = T(tr.Triangle(i)), q = [1, 2, 3].map(k => xyz(T(tr.Node(t.Value(k))).Transformed(M))), a = len(cross(sub(q[1], q[0]), sub(q[2], q[0])));
    if (a > A) { A = a; best = mul(add(add(q[0], q[1]), q[2]), 1 / 3); }
  }
  return best;
}

/** Sonuç yüzeylerine, geldikleri kaynak yüzeyin adını verir; böylece ölçü değişse de seçimler bozulmaz. */
function nameFaces(shape, sources, fid, fresh = null) {
  let n = 0;
  return facesOf(shape).map(f => {
    const info = surfInfo(f);
    const hit = sources.filter(s => sameKey(s.info, info));
    let name = null;
    if (hit.length === 1 || (hit.length && hit.every(h => h.name === hit[0].name))) name = hit[0].name;
    else if (hit.length) {
      // Birden çok aday: önce kendi noktası bu yüzeyde kalan en eski işlem, yoksa en yakını
      for (const s of hit) { s.pt = s.pt || pointOn(s.face); if (s.pt) { const d = distance(vertexAt(s.pt), f); if (d && d.v < 1e-5) { name = s.name; break; } } }
      const p = name ? null : pointOn(f);
      if (p) {
        const v = vertexAt(p);
        let best = Infinity;
        for (const s of hit) { const d = distance(v, s.face); if (d && d.v < best - 1e-7) { best = d.v; name = s.name; } }
      }
      name = name || hit[0].name;
    }
    if (!name && fresh) name = fresh(f, info);
    return { face: f, info, name: name || `${fid}:y${n++}` };
  });
}

function edgeTable(faces, seams = null) {
  const map = new Map(), list = [];
  faces.forEach((f, i) => {
    for (const raw of explore(f.face, SH.TopAbs_EDGE)) {
      const h = raw.HashCode(1 << 30), b = map.get(h) || [];
      let e = b.find(q => q.shape.IsSame(raw));
      if (!e) { e = { shape: T(oc.TopoDS.Edge_1(raw)), f: [] }; b.push(e); map.set(h, b); list.push(e); }
      e.f.push(i);
    }
  });
  const out = [];
  for (const e of list) {
    if (oc.BRep_Tool.Degenerated(e.shape)) continue;
    if (e.f.length >= 2 && e.f.every(i => i === e.f[0])) { seams?.push(e); continue; } // silindirin dikiş çizgisi
    const names = [...new Set(e.f.map(i => faces[i].name))].sort();
    out.push({ shape: e.shape, f: [...new Set(e.f)], names: names.length > 1 ? names : [names[0], names[0]], ...curveInfo(e.shape) });
  }
  return out;
}

function curveInfo(edge) {
  const a = T(new oc.BRepAdaptor_Curve_2(edge)), t = a.GetType(), u = a.FirstParameter(), v = a.LastParameter();
  const p0 = xyz(a.Value(u)), p1 = xyz(a.Value(v)), mid = xyz(a.Value((u + v) / 2));
  if (t === C.GeomAbs_Line) return { k: 'line', p0, p1, mid, len: len(sub(p1, p0)) };
  if (t === C.GeomAbs_Circle) {
    const c = T(a.Circle()), full = Math.abs(v - u - Math.PI * 2) < 1e-6;
    return { k: 'circle', p0, p1, mid, c: xyz(c.Location()), d: xyz(T(c.Axis()).Direction()), r: c.Radius(), full, len: c.Radius() * (v - u) };
  }
  const g = T(new oc.GProp_GProps_1()); oc.BRepGProp.LinearProperties(edge, g, false, false);
  return { k: 'curve', p0, p1, mid, len: g.Mass() };
}

/* ---------- seçim çözümleme ---------- */
const nearest = (list, p, get) => { let b = null, d = Infinity; for (const q of list) { const v = len(sub(get(q), p)); if (v < d) { d = v; b = q; } } return [b, d]; };
function findFace(cur, ref) {
  if (!cur) return null;
  const same = cur.faces.filter(f => f.name === ref.n);
  if (same.length === 1) return same[0];
  const pool = same.length ? same : cur.faces.filter(f => f.info.k === ref.k);
  const mid = q => { if (!q.mid) { const g = T(new oc.GProp_GProps_1()); oc.BRepGProp.SurfaceProperties_1(q.face, g, false, false); q.mid = xyz(g.CentreOfMass()); } return q.mid; };
  const [f, d] = nearest(pool, ref.p, mid);
  return same.length || d < 0.5 ? f : null;
}
function findEdge(cur, ref) {
  cur.edges = cur.edges || edgeTable(cur.faces);
  const same = cur.edges.filter(e => e.names[0] === ref.a && e.names[1] === ref.b);
  if (same.length === 1) return same[0];
  const [e, d] = nearest(same.length ? same : cur.edges.filter(q => q.k === ref.k), ref.p, q => q.mid);
  return same.length || d < 0.05 ? e : null;
}
export function planeFrame(plane, cur) {
  if (plane.face) {
    const f = findFace(cur, plane.face) || fail('Çizimin durduğu yüzey artık yok. Çizimi başka bir yüzeye taşı ya da sil.');
    if (f.info.k !== 'plane') fail('Çizim yalnızca düz bir yüzeye yapılabilir.');
    return shifted(frameOn(f.info.p, plane.face.y || !f.info.n0 ? f.info.n : f.info.n0), plane.off || 0); // y: yönü doğru bilinen yeni seçim; eski kayıtlarda çizim aynı yerde kalsın
  }
  return shifted(PLANES[plane.base], plane.off || 0);
}

/* ---------- profil ve katı üretimi ---------- */
function wireOf(segs, F) {
  const mk = T(new oc.BRepBuilderAPI_MakeWire_1());
  for (const g of segs) {
    let e;
    if (g.t === 'l') e = T(new oc.BRepBuilderAPI_MakeEdge_3(Pn(to3(F, g.a)), Pn(to3(F, g.b))));
    else if (g.t === 'c') e = T(new oc.BRepBuilderAPI_MakeEdge_8(T(new oc.gp_Circ_2(T(new oc.gp_Ax2_2(Pn(to3(F, g.o)), Dr(F.n), Dr(F.x))), g.r))));
    else {
      const arc = T(new oc.GC_MakeArcOfCircle_4(Pn(to3(F, g.a)), Pn(to3(F, g.m)), Pn(to3(F, g.b))));
      e = T(new oc.BRepBuilderAPI_MakeEdge_24(T(new oc.Handle_Geom_Curve_2(T(arc.Value()).get()))));
    }
    if (!e.IsDone()) fail('Çizimdeki bir çizgi kullanılamadı. Çok kısa çizgi olabilir.');
    mk.Add_1(T(e.Edge()));
    if (!mk.IsDone()) fail('Çizimin köşeleri birleşmiyor. Uçları üst üste getir.');
  }
  return T(mk.Wire());
}
function faceOf(region, F) {
  const pln = T(new oc.gp_Pln_2(T(new oc.gp_Ax3_3(Pn(F.o), Dr(F.n), Dr(F.x)))));
  const mk = T(new oc.BRepBuilderAPI_MakeFace_16(pln, wireOf(region.outer, F), true));
  for (const h of region.holes) mk.Add(T(oc.TopoDS.Wire_1(T(wireOf(h, F).Reversed()))));
  if (!mk.IsDone()) fail('Bu çizimden yüzey oluşturulamadı.');
  return T(mk.Face());
}
const upright = s => (volume(s) < 0 ? T(s.Reversed()) : s);

function nearestSeg(region, q) {
  let best = null, d = Infinity;
  for (const g of [region.outer, ...region.holes].flat()) {
    let v;
    if (g.t === 'l') {
      const dx = g.b[0] - g.a[0], dy = g.b[1] - g.a[1], t = Math.max(0, Math.min(1, ((q[0] - g.a[0]) * dx + (q[1] - g.a[1]) * dy) / (dx * dx + dy * dy)));
      v = Math.hypot(g.a[0] + dx * t - q[0], g.a[1] + dy * t - q[1]);
    } else {
      v = Math.abs(Math.hypot(q[0] - g.o[0], q[1] - g.o[1]) - g.r);
      if (g.t === 'a') { // yayın dışındaki açılar sayılmaz
        const a = Math.atan2(q[1] - g.o[1], q[0] - g.o[0]), s = Math.min(g.s, g.e), w = Math.abs(g.e - g.s);
        if ((((a - s) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) > w + 1e-3) v = Math.min(Math.hypot(q[0] - g.a[0], q[1] - g.a[1]), Math.hypot(q[0] - g.b[0], q[1] - g.b[1]));
      }
    }
    if (v < d - 1e-9) { d = v; best = g; }
  }
  return best;
}

function profile(f, ctx, axis = null) {
  const sf = ctx.byId[f.sketch] || fail('Bu işlemin çizimi bulunamadı.');
  const F = ctx.frames[f.sketch] || fail('Önce çizimdeki sorunu gider.');
  const found = findRegions(sf.sk, axis);
  if (!found.regions.length) fail(found.open ? 'Çizim kapalı değil. Çizgilerin uçlarını birleştirip kapalı bir şekil yap.' : 'Çizim boş. Önce bir şekil çiz.');
  return { F, sk: sf.sk, regions: pickRegions(found, f.pick) };
}

function extrudeTools(f, ctx) {
  const { F, regions } = profile(f, ctx), cut = f.op === 'cut';
  const sign = (cut && ctx.byId[f.sketch].plane.face ? -1 : 1) * (f.flip ? -1 : 1);
  let a = 0, b = f.depth;
  if (f.end === 'through') { const L = (ctx.cur ? diagOf(ctx.cur.shape) : 200) + len(F.o) + 10; a = f.sym || !ctx.byId[f.sketch].plane.face ? -L : 0; b = L; }
  else if (!(f.depth > 0)) fail('Kalınlık sıfırdan büyük olmalı.');
  else if (f.sym) { a = -f.depth / 2; b = f.depth / 2; }
  if (sign < 0) [a, b] = [-b, -a];
  return regions.map((region, i) => {
    const s = upright(T(T(new oc.BRepPrimAPI_MakePrism_1(faceOf(region, shifted(F, a)), Vc(mul(F.n, b - a)), false, true)).Shape()));
    const faces = facesOf(s).map(face => {
      const info = surfInfo(face), p = pointOn(face), h = dot(sub(p, F.o), F.n);
      const flat = info.k === 'plane' && Math.abs(dot(info.n, F.n)) > 0.9999;
      const name = flat ? `${f.id}:${(Math.abs(h - a) < Math.abs(h - b)) === (sign > 0) ? 'alt' : 'ust'}${i || ''}` : `${f.id}:k${nearestSeg(region, to2(F, p)).id}`;
      return { face, info, name };
    });
    return { shape: s, faces };
  });
}

function axisOf(f, ctx) {
  const F = ctx.frames[f.sketch], sk = ctx.byId[f.sketch]?.sk;
  if (!sk || !F) fail('Bu işlemin çizimi bulunamadı.');
  if (f.axis === 'x') return [[0, 0], [1, 0]];
  if (f.axis === 'y') return [[0, 0], [0, 1]];
  const e = sk.e[f.axis]; if (!e || e.t !== 'l') fail('Dönme ekseni olarak seçilen çizgi yok. Eksen seç.');
  return [[sk.p[e.a].x, sk.p[e.a].y], [sk.p[e.b].x, sk.p[e.b].y]];
}

function revolveTools(f, ctx) {
  const [A, B] = axisOf(f, ctx), { F, regions } = profile(f, ctx, [A, B]);
  const L = Math.hypot(B[0] - A[0], B[1] - A[1]), u = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
  const off = q => (q[0] - A[0]) * -u[1] + (q[1] - A[1]) * u[0];
  for (const r of regions) {
    const d = toPolygon(r.outer).map(off);
    if (Math.min(...d) < -1e-4 && Math.max(...d) > 1e-4) fail('Çizim, dönme ekseninin iki tarafında kalıyor. Şeklin yalnızca yarısını, eksenin bir tarafına çiz.');
  }
  const p3 = to3(F, A), d3 = unit(sub(to3(F, B), p3)), ang = Math.min(360, f.angle || 360), full = ang > 359.999;
  const ax = T(new oc.gp_Ax1_2(Pn(p3), Dr(f.flip ? mul(d3, -1) : d3)));
  const back = p => { // 3B noktayı çizim düzlemine geri döndür
    const w = sub(p, p3), h = dot(w, d3), r = len(sub(w, mul(d3, h)));
    const side = Math.sign(regions[0].outer.map(g => off(g.t === 'c' ? g.o : g.m || [(g.a[0] + g.b[0]) / 2, (g.a[1] + g.b[1]) / 2])).reduce((x, y) => x + y, 0)) || 1;
    return [A[0] + u[0] * h - u[1] * r * side, A[1] + u[1] * h + u[0] * r * side];
  };
  return regions.map((region, i) => {
    let face = faceOf(region, F);
    if (f.sym && !full) { const t = T(new oc.gp_Trsf_1()); t.SetRotation_1(ax, -ang / 2 * RAD); face = T(T(new oc.BRepBuilderAPI_Transform_2(face, t, false)).Shape()); }
    const mk = T(full ? new oc.BRepPrimAPI_MakeRevol_2(face, ax, false) : new oc.BRepPrimAPI_MakeRevol_1(face, ax, ang * RAD, false));
    const s = upright(T(mk.Shape())); let caps = 0;
    const faces = facesOf(s).map(fc => {
      const info = surfInfo(fc), p = pointOn(fc), q = back(p), g = nearestSeg(region, q);
      const cap = !full && info.k === 'plane' && Math.abs(dot(info.n, d3)) < 1e-6 && Math.abs(dot(sub(info.p, p3), info.n)) < 1e-4;
      return { face: fc, info, name: cap ? `${f.id}:uc${caps++}` : `${f.id}:k${g.id}${i ? '-' + i : ''}` };
    });
    return { shape: s, faces };
  });
}

/** Delik profili: düz, havşa, silindirik havşa; kör delikte matkap ucu konisi. */
function holeTools(f, ctx) {
  const F = ctx.cur && planeFrame({ face: f.face }, ctx.cur);
  if (!F) fail('Delik için önce bir parça gerekli.');
  if (!(f.dia > 0)) fail('Delik çapı sıfırdan büyük olmalı.');
  const r = f.dia / 2, L = f.through ? diagOf(ctx.cur.shape) + 10 : f.depth;
  if (!(L > 0)) fail('Delik derinliği sıfırdan büyük olmalı.');
  const pts = [[0, 0]], tag = [];
  const go = (x, y, t) => { pts.push([x, y]); tag.push(t); };
  if (f.kind === 'cbore') {
    if (!(f.cd > f.dia)) fail('Büyük çap, delik çapından büyük olmalı.');
    if (!f.through && f.ch >= L) fail('Büyük çapın derinliği, delik derinliğinden küçük olmalı.');
    go(f.cd / 2, 0, 'ag'); go(f.cd / 2, -f.ch, 'buyuk'); go(r, -f.ch, 'oturma');
  } else if (f.kind === 'csink') {
    if (!(f.cd > f.dia)) fail('Havşa çapı, delik çapından büyük olmalı.');
    const h = (f.cd / 2 - r) / Math.tan((f.ca || 90) / 2 * RAD);
    if (!f.through && h >= L) fail('Havşa, delikten derin kalıyor. Derinliği artır.');
    go(f.cd / 2, 0, 'ag'); go(r, -h, 'havsa');
  } else go(r, 0, 'ag');
  go(r, -L, 'duvar');
  if (!f.through && f.tip !== false) go(0, -L - r / Math.tan(59 * RAD), 'uc'); else go(0, -L, 'dip');
  tag.push('eksen');
  const segs = pts.map((a, i) => ({ t: 'l', a, b: pts[(i + 1) % pts.length], id: tag[i] }));
  if (!f.pts?.length) fail('Deliğin yerini seçmek için yüzeye dokun.');
  return f.pts.map((q, i) => {
    const o = to3(F, q), G = { o, x: F.x, y: F.n, n: mul(F.y, -1) };
    const s = upright(T(T(new oc.BRepPrimAPI_MakeRevol_2(faceOf({ outer: segs, holes: [] }, G), T(new oc.gp_Ax1_2(Pn(o), Dr(F.n))), false)).Shape()));
    const faces = facesOf(s).map(face => {
      const info = surfInfo(face), p = sub(pointOn(face), o), h = dot(p, F.n), g = nearestSeg({ outer: segs.filter(z => z.id !== 'eksen'), holes: [] }, [len(sub(p, mul(F.n, h))), h]);
      return { face, info, name: `${f.id}:${i}${g.id}` };
    });
    return { shape: s, faces };
  });
}

/* ---------- mantıksal işlemler ---------- */
function bool(kind, shape, tools) {
  const A = T(new oc.TopTools_ListOfShape_1()), B = T(new oc.TopTools_ListOfShape_1());
  T(A.Append_1(shape)); for (const t of tools) T(B.Append_1(t));
  const op = T(new oc[`BRepAlgoAPI_${kind}_1`]());
  op.SetArguments(A); op.SetTools(B); op.Build(range());
  if (!op.IsDone() || op.HasErrors()) fail('Bu işlem hesaplanamadı. Ölçüyü biraz değiştirip tekrar dene.');
  return tidy(T(op.Shape()));
}
function tidy(shape) {
  const u = T(new oc.ShapeUpgrade_UnifySameDomain_2(shape, true, true, false));
  u.Build();
  const s = T(u.Shape()), solids = solidsOf(s);
  return solids.length === 1 ? solids[0] : s;
}
function apply(cur, op, tools, fid, note) {
  if (!cur) {
    if (op === 'cut') fail('Kesilecek bir parça yok. Önce Uzat ile parça oluştur.');
    if (tools.length === 1) return { shape: tools[0].shape, faces: tools[0].faces };
    const s = bool('Fuse', tools[0].shape, tools.slice(1).map(t => t.shape));
    return { shape: s, faces: nameFaces(s, tools.flatMap(t => t.faces), fid) };
  }
  const s = bool(op === 'cut' ? 'Cut' : 'Fuse', cur.shape, tools.map(t => t.shape));
  if (!solidsOf(s).length) fail('Bu kesme parçanın tamamını yok ediyor. Ölçüyü küçült.');
  if (op === 'cut' && Math.abs(volume(cur.shape) - volume(s)) < 1e-6) note('Kesme parçaya değmedi. Yönünü ters çevirmeyi dene.');
  return { shape: s, faces: nameFaces(s, [...cur.faces, ...tools.flatMap(t => t.faces)], fid) };
}

function rounded(f, ctx) {
  const cur = ctx.cur || fail('Önce bir parça oluştur.');
  if (!f.edges?.length) fail(f.type === 'fillet' ? 'Yuvarlatılacak kenarlara dokun.' : 'Pah kırılacak kenarlara dokun.');
  const v = f.type === 'fillet' ? f.r : f.d; if (!(v > 0)) fail('Ölçü sıfırdan büyük olmalı.');
  const found = f.edges.map(r => findEdge(cur, r)), lost = found.filter(e => !e).length;
  const edges = [...new Set(found.filter(Boolean))];
  if (!edges.length) fail('Seçtiğin kenarlar artık yok. Kenarları yeniden seç.');
  if (lost) ctx.note(`${lost} kenar bulunamadı; kalanlara uygulandı.`);
  const what = f.type === 'fillet' ? 'Radyüs' : 'Pah', small = `${what} bu kenara sığmıyor. Daha küçük bir ölçü dene.`;
  let mk;
  const run = list => {
    if (f.type === 'fillet') { mk = T(new oc.BRepFilletAPI_MakeFillet(cur.shape, oc.ChFi3d_FilletShape.ChFi3d_Rational)); for (const e of list) mk.Add_2(v, e.shape); }
    else {
      mk = T(new oc.BRepFilletAPI_MakeChamfer(cur.shape));
      for (const e of list) if (f.ang && Math.abs(f.ang - 45) > 1e-6) mk.AddDA(v, f.ang * RAD, e.shape, cur.faces[e.f[0]].face); else mk.Add_2(v, e.shape);
    }
    try { mk.Build(range()); } catch (e) { if (crashed(e)) throw e; fail(small); }
    if (!mk.IsDone()) fail(small);
    const s = T(mk.Shape());
    if (!solidsOf(s).length || !T(new oc.BRepCheck_Analyzer(s, true, false)).IsValid_2()) fail(small);
    return s;
  };
  const raw = run(edges), made = [];
  edges.forEach((e, j) => { const l = T(mk.Generated(e.shape)); while (l.Size()) { made.push([T(l.First_1()), `${f.id}:${j}`]); l.RemoveFirst(); } });
  const one = solidsOf(raw), s = one.length === 1 ? one[0] : raw;
  return { shape: s, faces: nameFaces(s, cur.faces, f.id, fc => made.find(m => m[0].IsSame(fc))?.[1]) };
}

function shell(f, ctx) {
  const cur = ctx.cur || fail('Önce bir parça oluştur.');
  if (!(f.t > 0)) fail('Et kalınlığı sıfırdan büyük olmalı.');
  if (!f.faces?.length) fail('Açık kalacak yüzeye dokun.');
  const open = [...new Set(f.faces.map(r => findFace(cur, r)).filter(Boolean))];
  if (!open.length) fail('Seçtiğin yüzey artık yok. Yeniden seç.');
  const L = T(new oc.TopTools_ListOfShape_1()); for (const o of open) T(L.Append_1(o.face));
  const mk = T(new oc.BRepOffsetAPI_MakeThickSolid()), no = 'Kabuk oluşturulamadı. Et kalınlığını küçült ya da kabuğu radyüsten önce uygula.';
  let s;
  try {
    mk.MakeThickSolidByJoin(cur.shape, L, f.out ? f.t : -f.t, 1e-3, oc.BRepOffset_Mode.BRepOffset_Skin, false, false, oc.GeomAbs_JoinType.GeomAbs_Intersection, false, range());
    if (!mk.IsDone()) fail(no);
    s = tidy(T(mk.Shape()));
  } catch (e) { if (crashed(e)) throw e; fail(no); }
  if (!solidsOf(s).length || volume(s) <= 1e-9 || !T(new oc.BRepCheck_Analyzer(s, true, false)).IsValid_2()) fail(no);
  return { shape: s, faces: nameFaces(s, cur.faces, f.id) };
}

/* ---------- çoğaltma ve aynalama ---------- */
function moved(tool, trsf, tag, copy = false) {
  const s = upright(T(T(new oc.BRepBuilderAPI_Transform_2(tool.shape, trsf, copy)).Shape()));
  const src = tool.faces.map(q => { const face = T(oc.TopoDS.Face_1(T(T(new oc.BRepBuilderAPI_Transform_2(q.face, trsf, copy)).Shape()))); return { face, info: surfInfo(face), name: q.name + tag }; });
  return { shape: s, faces: nameFaces(s, src, tag) };
}
const DIR = { x: [1, 0, 0], y: [0, 1, 0], z: [0, 0, 1] };
function sources(f, ctx) {
  const list = (f.src || []).map(id => ctx.tools[id]).filter(Boolean);
  if (!list.length) fail('Çoğaltılacak işlemi seç (Uzat, Kes, Döndür ya da Delik).');
  return list;
}
function repeated(f, ctx, trsfs) {
  let cur = ctx.cur || fail('Önce bir parça oluştur.'); const all = [];
  for (const src of sources(f, ctx)) {
    const copies = trsfs.flatMap(([t, k, c]) => src.tools.map(q => moved(q, t, `@${f.id}.${k}`, c)));
    all.push({ op: src.op, tools: copies });
    cur = apply(cur, src.op, copies, f.id, ctx.note);
  }
  ctx.tools[f.id] = { op: all[0].op, tools: all.flatMap(a => a.tools) };
  return cur;
}
const count = v => Math.max(1, Math.min(200, Math.round(v || 1)));
function linear(f, ctx) {
  const d = mul(DIR[f.dir] || DIR.x, f.flip ? -1 : 1), d2 = mul(DIR[f.dir2] || DIR.z, f.flip2 ? -1 : 1), n = count(f.n), m = count(f.n2), out = [];
  if (n * m < 2) fail('Adet en az 2 olmalı.');
  if (n * m > 400) fail('Çok fazla kopya. Toplam 400 adedi geçme.');
  if (n > 1 && !(f.step > 0)) fail('Aralık sıfırdan büyük olmalı.');
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) if (i || j) { const t = T(new oc.gp_Trsf_1()); t.SetTranslation_1(Vc(add(mul(d, i * f.step), mul(d2, j * (f.step2 || 0))))); out.push([t, `${i}.${j}`]); }
  return repeated(f, ctx, out);
}
function circular(f, ctx) {
  const n = count(f.n), ang = f.angle || 360, full = ang > 359.999, out = [];
  if (n < 2) fail('Adet en az 2 olmalı.');
  let o = [0, 0, 0], d = DIR[f.axis] || DIR.y;
  if (f.axis?.n) { const q = findFace(ctx.cur, f.axis); if (!q || !q.info.d) fail('Dönme ekseni için silindirik bir yüzey seç.'); o = q.info.p; d = q.info.d; }
  const ax = T(new oc.gp_Ax1_2(Pn(o), Dr(d)));
  for (let i = 1; i < n; i++) { const t = T(new oc.gp_Trsf_1()); t.SetRotation_1(ax, (full ? 360 / n : ang / (n - 1)) * i * RAD); out.push([t, i]); }
  return repeated(f, ctx, out);
}
function mirrored(f, ctx) {
  const cur = ctx.cur || fail('Önce bir parça oluştur.'), F = planeFrame(f.plane || { base: 'right' }, cur), t = T(new oc.gp_Trsf_1());
  t.SetMirror_3(T(new oc.gp_Ax2_2(Pn(F.o), Dr(F.n), Dr(F.x))));
  if (f.src?.length) return repeated(f, ctx, [[t, 'a', true]]);
  return apply(cur, 'add', [moved(cur, t, `@${f.id}`, true)], f.id, ctx.note);
}

function imported(f, ctx) {
  const data = blobs.get(f.blob); if (!data) fail('STEP dosyası bu cihazda yok. Dosyayı yeniden aç.');
  oc.FS.writeFile('/in.step', data);
  const rd = T(new oc.STEPControl_Reader_1());
  if (rd.ReadFile('/in.step') !== oc.IFSelect_ReturnStatus.IFSelect_RetDone) fail('Bu STEP dosyası okunamadı.');
  rd.TransferRoots(range()); oc.FS.unlink('/in.step');
  const s = T(rd.OneShape()), solids = solidsOf(s);
  if (!solids.length) fail('Dosyada katı parça bulunamadı.');
  const shape = solids.length === 1 ? solids[0] : s, tool = { shape, faces: facesOf(shape).map((face, i) => ({ face, info: surfInfo(face), name: `${f.id}:${i}` })) };
  return apply(ctx.cur, 'add', [tool], f.id, ctx.note);
}

const OPS = {
  extrude: (f, ctx) => { const tools = extrudeTools(f, ctx); ctx.tools[f.id] = { op: f.op, tools }; return apply(ctx.cur, f.op, tools, f.id, ctx.note); },
  revolve: (f, ctx) => { const tools = revolveTools(f, ctx); ctx.tools[f.id] = { op: f.op, tools }; return apply(ctx.cur, f.op, tools, f.id, ctx.note); },
  hole: (f, ctx) => { const tools = holeTools(f, ctx); ctx.tools[f.id] = { op: 'cut', tools }; return apply(ctx.cur, 'cut', tools, f.id, ctx.note); },
  fillet: rounded, chamfer: rounded, shell, linear, circular, mirror: mirrored, import: imported,
};

/* ---------- yeniden kurma (önbellekli) ---------- */
const blobs = new Map(), parts = new Map(); // parts: montajdaki parçaların hazır şekilleri
export const setBlob = (id, data) => blobs.set(id, data);
let chain = [], cur = null;

const NOPE = 'Bu işlem bu ölçülerle hesaplanamadı. Ölçüyü değiştirip tekrar dene.';
export function rebuild(features) {
  let prev = '', same = true, n = 0;
  const ctx = { cur: null, byId: {}, frames: {}, tools: {} }, next = [], status = [];
  for (const f of features) {
    const { name, off, ...core } = f, key = prev + '|' + JSON.stringify(core) + (off ? 'x' : '');
    prev = key.length > 4000 ? hash(key) : key; ctx.byId[f.id] = f;
    const old = same && chain[n]; n++;
    if (old && old.key === key) {
      ctx.cur = old.cur; if (old.frame) ctx.frames[f.id] = old.frame; if (old.tools) ctx.tools[f.id] = old.tools;
      next.push(old); status.push(old.status); continue;
    }
    same = false;
    const st = { id: f.id, ok: true }, before = ctx.cur; ctx.note = m => { st.note = m; };
    if (off) st.off = true;
    else if (f.bad) { st.ok = false; st.err = NOPE; } // bu hâliyle motoru çökertmişti
    else try {
      if (f.type === 'sketch') ctx.frames[f.id] = planeFrame(f.plane, ctx.cur);
      else ctx.cur = OPS[f.type](f, ctx);
    } catch (e) {
      if (crashed(e)) throw crash(f.id);
      ctx.cur = before; st.ok = false;
      st.err = e instanceof Err ? e.message : NOPE;
      if (!(e instanceof Err)) st.why = explain(e);
    }
    next.push({ key, cur: ctx.cur, frame: ctx.frames[f.id], tools: ctx.tools[f.id], status: st }); status.push(st);
  }
  // Saklanan şekilleri koru, gerisini sil
  const old = heldBy(chain); chain = next; cur = ctx.cur;
  let m = null; try { m = cur ? model(cur) : null; } catch (e) { throw crashed(e) ? crash(features[features.length - 1]?.id) : e; }
  const out = { status, frames: ctx.frames, model: m }, keep = heldBy(chain);
  sweep(keep);
  for (const o of old) if (!keep.has(o)) drop(o);
  return out;
}
function hash(s) { let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c; } return `#${a >>> 0}.${b >>> 0}.${s.length}`; }
function explain(e) {
  try { if (typeof e === 'number') return oc.OCJS.getStandard_FailureData(e).GetMessageString(); } catch { /* yok */ }
  return String(e?.message || e);
}

/* ---------- ekrana verilecek model ---------- */
function model(cur) {
  const { shape, faces } = cur, B = bbox(shape), size = len(sub(B[1], B[0]));
  mesh(shape, Math.max(0.002, size * fine.lin), fine.ang);
  cur.edges = cur.edges || edgeTable(faces);
  const pos = [], nor = [], idx = [], F = [], tris = [];
  faces.forEach((f, i) => {
    const loc = T(new oc.TopLoc_Location_1()), h = T(oc.BRep_Tool.Triangulation(f.face, loc, 0));
    tris.push({ h, loc });
    const base = pos.length / 3, start = idx.length, rev = isRev(f.face);
    let area = 0, c = [0, 0, 0], away = 0;
    if (!h.IsNull()) {
      const tr = h.get(), M = loc.IsIdentity() ? null : T(loc.Transformation()), nn = tr.NbNodes(), nt = tr.NbTriangles();
      for (let k = 1; k <= nn; k++) { let p = tr.Node(k); if (M) { const q = p.Transformed(M); drop(p); p = q; } pos.push(p.X(), p.Y(), p.Z()); drop(p); nor.push(0, 0, 0); }
      for (let k = 1; k <= nt; k++) {
        const t = tr.Triangle(k); let a = t.Value(1) - 1, b = t.Value(2) - 1, d = t.Value(3) - 1; drop(t);
        if (rev) [b, d] = [d, b];
        a += base; b += base; d += base; idx.push(a, b, d);
        const P = q => [pos[3 * q], pos[3 * q + 1], pos[3 * q + 2]], pa = P(a), pb = P(b), pd = P(d), n = cross(sub(pb, pa), sub(pd, pa)), A = len(n) / 2, m = mul(add(add(pa, pb), pd), 1 / 3);
        for (const q of [a, b, d]) { nor[3 * q] += n[0]; nor[3 * q + 1] += n[1]; nor[3 * q + 2] += n[2]; }
        area += A; c = add(c, mul(m, A));
        if (f.info.d && f.info.p) { const w = sub(m, f.info.p); away += dot(n, sub(w, mul(f.info.d, dot(w, f.info.d)))); }
      }
      for (let q = base; q < base + nn; q++) { const l = Math.hypot(nor[3 * q], nor[3 * q + 1], nor[3 * q + 2]) || 1; nor[3 * q] /= l; nor[3 * q + 1] /= l; nor[3 * q + 2] /= l; }
    }
    const g = T(new oc.GProp_GProps_1()); oc.BRepGProp.SurfaceProperties_1(f.face, g, false, false);
    const { key, ...info } = f.info;
    F.push({ name: f.name, start, count: idx.length - start, area: g.Mass(), c: area ? mul(c, 1 / area) : [0, 0, 0], hole: away < 0, ...info });
  });
  const line = [], E = cur.edges.map(e => {
    const start = line.length / 3, { h, loc } = tris[e.f[0]]; let pts = null;
    if (!h.IsNull()) {
      const ph = T(oc.BRep_Tool.PolygonOnTriangulation_1(e.shape, h, loc));
      if (!ph.IsNull()) { const poly = ph.get(), tr = h.get(), M = loc.IsIdentity() ? null : T(loc.Transformation()); pts = []; for (let k = 1; k <= poly.NbNodes(); k++) { let p = tr.Node(poly.Node(k)); if (M) { const q = p.Transformed(M); drop(p); p = q; } pts.push([p.X(), p.Y(), p.Z()]); drop(p); } }
    }
    for (const p of pts || sample(e.shape)) line.push(...p);
    const { shape, names, f, ...rest } = e;
    return { a: names[0], b: names[1], f, start, count: line.length / 3 - start, ...rest };
  });
  const g = T(new oc.GProp_GProps_1()); oc.BRepGProp.VolumeProperties_1(shape, g, true, false, false);
  // Komşu yüzeyler kenarda yumuşak geçiyorsa (radyüs) kenarı ince çiz
  E.forEach(e => { e.smooth = e.f.length === 2 && smoothAt(e, F, pos, nor, idx); });
  return {
    pos: Float32Array.from(pos), nor: Float32Array.from(nor), idx: Uint32Array.from(idx), line: Float32Array.from(line),
    faces: F, edges: E, box: B, volume: g.Mass(), center: xyz(g.CentreOfMass()), area: F.reduce((s, f) => s + f.area, 0), solids: solidsOf(shape).length,
  };
}
function smoothAt(e, F, pos, nor, idx) {
  const n = e.f.map(i => {
    let best = Infinity, v = null; const f = F[i];
    if (f.k === 'plane') return f.n;
    for (let k = f.start; k < f.start + f.count; k++) { const q = 3 * idx[k], d = (pos[q] - e.mid[0]) ** 2 + (pos[q + 1] - e.mid[1]) ** 2 + (pos[q + 2] - e.mid[2]) ** 2; if (d < best) { best = d; v = [nor[q], nor[q + 1], nor[q + 2]]; } }
    return v;
  });
  return n[0] && n[1] ? dot(n[0], n[1]) > 0.985 : false;
}
function sample(edge, defl = 0.02) {
  const a = T(new oc.BRepAdaptor_Curve_2(edge)), g = T(new oc.GCPnts_TangentialDeflection_2(a, 0.12, defl, 2, 1e-9, 1e-7)), out = [];
  for (let i = 1; i <= g.NbPoints(); i++) out.push(xyz(g.Value(i)));
  return out;
}

/* ---------- ölçme ---------- */
export function measure(a, b) {
  try {
    const pick = r => (r.t === 'f' ? cur.faces[r.i].face : cur.edges[r.i].shape);
    return distance(pick(a), pick(b));
  } finally { sweepKeep(); }
}
const sweepKeep = () => sweep(heldBy(chain)); // hesap artıklarını sil, modeli koru

/* ---------- dosya çıktıları ---------- */
export function toSTEP() {
  try {
    const w = T(new oc.STEPControl_Writer_1());
    oc.Interface_Static.SetIVal('write.step.schema', 5);
    w.Transfer(cur.shape, oc.STEPControl_StepModelType.STEPControl_AsIs, true, range());
    if (w.Write('/out.step') !== oc.IFSelect_ReturnStatus.IFSelect_RetDone) throw new Error('STEP yazılamadı');
    const d = oc.FS.readFile('/out.step'); oc.FS.unlink('/out.step');
    return d;
  } finally { sweepKeep(); }
}
export function toSTL() {
  const m = model(cur), n = m.idx.length / 3, buf = new ArrayBuffer(84 + n * 50), v = new DataView(buf);
  v.setUint32(80, n, true);
  for (let i = 0, o = 84; i < n; i++, o += 50) {
    const p = [0, 1, 2].map(k => { const q = 3 * m.idx[3 * i + k]; return [m.pos[q], m.pos[q + 1], m.pos[q + 2]]; });
    [unit(cross(sub(p[1], p[0]), sub(p[2], p[0]))), ...p].forEach((q, k) => q.forEach((c, j) => v.setFloat32(o + 12 * k + 4 * j, c, true)));
  }
  sweepKeep();
  return new Uint8Array(buf);
}

/* ---------- teknik resim izdüşümü ---------- */
/** Bakış yönü: n izleyiciye doğru, x kağıtta sağ. Kesit: {p, n} düzlemi; n yönündeki yarı atılır. */
export function project(views) {
  try {
    return views.map(v => {
      let shape = cur.shape, cutFaces = null;
      if (v.cut) {
        const L = diagOf(shape) * 2 + 10, F = frameOn(v.cut.p, v.cut.n), q = { ...F, o: add(F.o, sub(v.cut.p, add(F.o, mul(F.n, dot(sub(v.cut.p, F.o), F.n))))) };
        const sq = [[-L, -L], [L, -L], [L, L], [-L, L]].map((a, i, s) => ({ t: 'l', a, b: s[(i + 1) % 4], id: i }));
        const box = upright(T(T(new oc.BRepPrimAPI_MakePrism_1(faceOf({ outer: sq, holes: [] }, q), Vc(mul(F.n, L)), false, true)).Shape()));
        shape = bool('Cut', shape, [box]);
        const d = dot(F.n, v.cut.p);
        cutFaces = facesOf(shape).filter(f => { const i = surfInfo(f); return i.k === 'plane' && Math.abs(Math.abs(dot(i.n, F.n)) - 1) < 1e-6 && Math.abs(dot(F.n, i.p) - d) < 1e-4; });
      }
      return { ...hlr(shape, v), hatch: cutFaces ? cutFaces.map(f => outline(f, v)) : null };
    });
  } finally { sweepKeep(); }
}
function hlr(shape, v) {
  const algo = new oc.HLRBRep_Algo_1(), h = T(new oc.Handle_HLRBRep_Algo_2(algo));
  algo.Add_2(shape, 0);
  algo.Projector_1(T(new oc.HLRAlgo_Projector_2(T(new oc.gp_Ax2_2(Pn([0, 0, 0]), Dr(v.n), Dr(v.x))))));
  algo.Update(); algo.Hide_1();
  const R = new oc.HLRBRep_HLRToShape(h);
  const grab = s => {
    T(s); if (s.IsNull()) return [];
    oc.BRepLib.BuildCurves3d_2(s);
    return explore(s, SH.TopAbs_EDGE).map(e => flat(T(oc.TopoDS.Edge_1(e)))).filter(Boolean);
  };
  const some = names => names.flatMap(n => grab(R[n + '_1']()));
  const out = { vis: some(['VCompound', 'OutLineVCompound']), soft: some(['Rg1LineVCompound']), hid: v.hidden === false ? [] : some(['HCompound', 'OutLineHCompound']) };
  drop(R); algo.OutLinedShapeNullify(); algo.Remove(1);
  return out;
}
/** İzdüşüm kenarını 2B çizgi, daire yayı ya da kırık çizgi olarak verir. */
function flat(edge) {
  const a = T(new oc.BRepAdaptor_Curve_2(edge)), t = a.GetType(), u = a.FirstParameter(), w = a.LastParameter(), at = q => { const p = xyz(a.Value(q)); return [p[0], p[1]]; };
  if (t === C.GeomAbs_Line) { const p = at(u), q = at(w); return Math.hypot(p[0] - q[0], p[1] - q[1]) < 1e-5 ? null : { t: 'l', a: p, b: q }; }
  if (t === C.GeomAbs_Circle) {
    const c = T(a.Circle()), o = xyz(c.Location()), r = c.Radius(), p = at(u), m = at((u + w) / 2), q = at(w);
    if (w - u > Math.PI * 2 - 1e-6) return { t: 'c', o: [o[0], o[1]], r };
    return { t: 'a', o: [o[0], o[1]], r, a: p, m, b: q };
  }
  const pts = sample(edge, 0.01).map(p => [p[0], p[1]]);
  // Aslında düz olan eğrileri çizgiye indir
  const A = pts[0], B = pts[pts.length - 1], L = Math.hypot(B[0] - A[0], B[1] - A[1]);
  if (L > 1e-6 && pts.every(p => Math.abs((p[0] - A[0]) * (B[1] - A[1]) - (p[1] - A[1]) * (B[0] - A[0])) / L < 1e-4)) return { t: 'l', a: A, b: B };
  return L < 1e-6 && pts.length < 3 ? null : { t: 'p', pts };
}
/** Kesit yüzeyinin sınır halkaları (tarama için). */
function outline(face, v) {
  const Y = viewY(v), loops = [];
  for (const w of explore(face, SH.TopAbs_WIRE)) {
    let segs = explore(w, SH.TopAbs_EDGE).map(e => sample(T(oc.TopoDS.Edge_1(e)), 0.01).map(p => [dot(p, v.x), dot(p, Y)]));
    const loop = segs.shift(); if (!loop) continue;
    while (segs.length) { // parçaları uç uca ekle
      const end = loop[loop.length - 1], near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
      let b = 0, d = Infinity, r = false;
      segs.forEach((s, i) => { const x = near(s[0], end), y = near(s[s.length - 1], end); if (x < d) { d = x; b = i; r = false; } if (y < d) { d = y; b = i; r = true; } });
      const s = segs.splice(b, 1)[0]; loop.push(...(r ? s.reverse() : s).slice(1));
    }
    loops.push(loop);
  }
  return loops;
}
/* ---------- montaj ---------- */
/** Parçayı kurar, şeklini montaj için saklar, ağını döndürür */
export function hold(key, features) { const r = rebuild(features); if (cur) parts.set(key, cur); return r; }
/** Montajda artık kullanılmayan parçaları bırakır */
export function keepOnly(keys) { const old = heldBy(chain), ok = new Set(keys); for (const k of [...parts.keys()]) if (!ok.has(k)) parts.delete(k); const keep = heldBy(chain); for (const o of old) if (!keep.has(o)) drop(o); return true; }
/** L: [{k: parça anahtarı, m: 3×4 yerleşim, solid: kesitte kesilmez}] */
const placed = q => { const p = parts.get(q.k) || fail('Montajdaki bir parça hazır değil.'), t = T(new oc.gp_Trsf_1()); t.SetValues(...q.m); return T(p.shape.Moved(T(new oc.TopLoc_Location_2(t)), false)); };
/** Montajı parça adları ve renkleriyle yazar. L'deki her öğede ayrıca name ve col ([r, g, b] 0–1) bulunur */
export function asmSTEP(L) {
  const text = s => T(new oc.TCollection_ExtendedString_2(s, true));
  try {
    const doc = new oc.TDocStd_Document(text('XmlOcaf')), h = T(new oc.Handle_TDocStd_Document_2(doc)); oc.XCAFDoc_ShapeTool.SetAutoNaming(false);
    const top = T(doc.Main()), shapes = T(oc.XCAFDoc_DocumentTool.ShapeTool(top)).get(), colors = T(oc.XCAFDoc_DocumentTool.ColorTool(top)).get();
    for (const q of L) { const n = T(shapes.NewShape()); shapes.SetShape(n, placed(q)); oc.TDataStd_Name.Set_1(n, text(q.name || 'Parça')); if (q.col) colors.SetColor_3(n, T(new oc.Quantity_ColorRGBA_5(...q.col, 1)), oc.XCAFDoc_ColorType.XCAFDoc_ColorSurf); }
    shapes.UpdateAssemblies(); const ws = T(new oc.Handle_XSControl_WorkSession_2(new oc.XSControl_WorkSession())), w = T(new oc.STEPCAFControl_Writer_2(ws, false)); w.SetColorMode(true); w.SetNameMode(true);
    oc.Interface_Static.SetIVal('write.step.assembly', 2); oc.Interface_Static.SetIVal('write.step.schema', 5);
    w.Transfer_1(h, oc.STEPControl_StepModelType.STEPControl_AsIs, null, range());
    if (w.Write('/out.step') !== oc.IFSelect_ReturnStatus.IFSelect_RetDone) throw new Error('STEP yazılamadı');
    const d = oc.FS.readFile('/out.step'); oc.FS.unlink('/out.step'); return d;
  } finally { sweepKeep(); }
}
/** Montaj resmi için şeklin üçgenleri ve kenar eğrileri */
function netOf(shape, faces) {
  const b = bbox(shape), lin = Math.max(0.004, len(sub(b[1], b[0])) * 0.00025), pos = [], idx = []; mesh(shape, lin, 0.12);
  for (const { face } of faces) {
    const loc = T(new oc.TopLoc_Location_1()), h = T(oc.BRep_Tool.Triangulation(face, loc, 0)); if (h.IsNull()) continue;
    const tr = h.get(), M = loc.IsIdentity() ? null : T(loc.Transformation()), base = pos.length / 3 - 1, rev = isRev(face);
    for (let k = 1, n = tr.NbNodes(); k <= n; k++) { let p = tr.Node(k); if (M) { const q = p.Transformed(M); drop(p); p = q; } pos.push(p.X(), p.Y(), p.Z()); drop(p); }
    for (let k = 1, n = tr.NbTriangles(); k <= n; k++) { const t = tr.Triangle(k), a = base + t.Value(1), c = base + t.Value(2), d = base + t.Value(3); drop(t); if (rev) idx.push(a, d, c); else idx.push(a, c, d); }
  }
  const seams = [], lines = edgeTable(faces, seams).map(e => { const c = curve3(e.shape), g = e.f.length === 2 ? oc.BRep_Tool.Continuity_1(e.shape, faces[e.f[0]].face, faces[e.f[1]].face) : oc.GeomAbs_Shape.GeomAbs_C0; if (g !== oc.GeomAbs_Shape.GeomAbs_C0) { c[g === oc.GeomAbs_Shape.GeomAbs_G1 || g === oc.GeomAbs_Shape.GeomAbs_C1 ? 'soft' : 'none'] = 1; c.nrm = along(e.shape, faces[e.f[0]].face); } return c; });
  for (const e of seams) lines.push({ ...curve3(e.shape), none: 1, nrm: along(e.shape, faces[e.f[0]].face) }); // none: kendisi çizilmez; yalnızca bakışta dış hatta denk gelirse çizilir
  return { pos, idx, lines, lin };
}
/** Kenar boyunca üç yerde yüzeyin dikmesi */
function along(edge, face) {
  const c = T(new oc.BRepAdaptor_Curve2d_2(edge, face)), s = T(new oc.BRepAdaptor_Surface_2(face, false)), a = c.FirstParameter(), b = c.LastParameter();
  return [0.15, 0.5, 0.85].map(k => { const q = T(c.Value(a + (b - a) * k)), P = T(new oc.gp_Pnt_1()), U = T(new oc.gp_Vec_1()), W = T(new oc.gp_Vec_1()); s.D1(q.X(), q.Y(), P, U, W); return unit(cross(xyz(U), xyz(W))); });
}
function curve3(edge) {
  const a = T(new oc.BRepAdaptor_Curve_2(edge)), t = a.GetType(), u = a.FirstParameter(), w = a.LastParameter();
  if (t === C.GeomAbs_Line) return { k: 'l', a: xyz(a.Value(u)), b: xyz(a.Value(w)) };
  if (t === C.GeomAbs_Circle) { const c = T(a.Circle()); return { k: 'c', o: xyz(c.Location()), x: xyz(T(c.XAxis()).Direction()), y: xyz(T(c.YAxis()).Direction()), r: c.Radius(), u, w }; }
  return { k: 'p', pts: sample(edge, 0.006) };
}
/** Yuvarlak yüzeylerin bu bakıştaki dış hatları */
function outlines(shape, n, x) {
  const algo = new oc.HLRBRep_Algo_1(), h = T(new oc.Handle_HLRBRep_Algo_2(algo)); algo.Add_2(shape, 0);
  algo.Projector_1(T(new oc.HLRAlgo_Projector_2(T(new oc.gp_Ax2_2(Pn([0, 0, 0]), Dr(n), Dr(x)))))); algo.Update(); algo.ShowAll_1();
  const R = new oc.HLRBRep_HLRToShape(h), s = T(R.OutLineVCompound3d()), out = s.IsNull() ? [] : explore(s, SH.TopAbs_EDGE).map(e => ({ ...curve3(T(oc.TopoDS.Edge_1(e))), rim: 1 }));
  drop(R); algo.OutLinedShapeNullify(); algo.Remove(1); return out;
}
export function asmProject(L, views) {
  try {
    return views.map(v => {
      const hatch = [], S0 = [], Y = viewY(v), whole = c => { // kesilmeyen parça: çizgileri bir kez çıkarılır, sonraki bakışlarda ve eşlerinde yeniden kullanılır
        const p = parts.get(L[c].k) || fail('Montajdaki bir parça hazır değil.'), m = L[c].m, n = unturn(m, v.n), x = unturn(m, v.x), k = [...n, ...x].map(q => Math.round(q * 1e8)).join(); p.net = p.net || netOf(p.shape, p.faces); if (!p.out || p.out.size > 12) p.out = new Map(); if (!p.out.has(k)) p.out.set(k, outlines(p.shape, n, x));
        S0.push({ c, m, net: p.net, out: p.out.get(k) });
      };
      if (!v.cut) L.forEach((_, c) => whole(c)); else {
        const P0 = L.map(placed), size = Math.max(...P0.map(diagOf)) * 2 + 10, cp = add(v.cut.p, mul(unit(v.cut.n), -3e-4)), F0 = frameOn(cp, v.cut.n), F = { ...F0, o: add(F0.o, sub(cp, add(F0.o, mul(F0.n, dot(sub(cp, F0.o), F0.n))))) }, sq = [[-size, -size], [size, -size], [size, size], [-size, size]].map((a, i, s) => ({ t: 'l', a, b: s[(i + 1) % 4], id: i })), box = upright(T(T(new oc.BRepPrimAPI_MakePrism_1(faceOf({ outer: sq, holes: [] }, F), Vc(mul(F.n, size)), false, true)).Shape())), d = dot(F.n, cp); // düzlem saç telinden ince geri kaydırılır ki silindirlerin dikiş çizgisine denk gelmesin
        P0.forEach((s, c) => {
          const b = bbox(s), h = [0, 1, 2, 3, 4, 5, 6, 7].map(i => dot(F.n, [b[i & 1][0], b[(i >> 1) & 1][1], b[(i >> 2) & 1][2]]) - d); if (Math.max(...h) < 1e-6) return whole(c); if (L[c].solid) { if (Math.min(...h) <= -1e-6 && dot(F.n, mul(add(b[0], b[1]), 0.5)) - d <= 1e-3) whole(c); return; } if (Math.min(...h) > -1e-6) return;
          const r = bool('Cut', s, [box]); if (!solidsOf(r).length) return; const faces = facesOf(r).map(face => ({ face })); for (const { face } of faces) { const i = surfInfo(face); if (i.k === 'plane' && Math.abs(Math.abs(dot(i.n, F.n)) - 1) < 1e-6 && Math.abs(dot(F.n, i.p) - d) < 1e-4) hatch.push({ c, loops: outline(face, v) }); }
          S0.push({ c, m: null, net: netOf(r, faces), out: outlines(r, v.n, v.x) });
        });
      }
      const r = { vis: [], soft: [], hid: [] }; if (S0.length) {
        const veil = new Veil(v, Y); for (const q of S0) veil.add(q.net.pos, q.net.idx, q.m); veil.seal();
        const lin = Math.max(...S0.map(q => q.net.lin)), opt = { step: Math.max(0.08, veil.s * Math.hypot(veil.w, veil.h) / 900), off: Math.max(0.006, lin * 0.25), tol: 2.5 * lin + 0.01, min: Math.max(0.05, lin * 4) };
        const edgeOn = (c, m) => c.nrm.every(n => Math.abs(dot(turn(m, n), v.n)) < 1e-5), own = q => q.net.lines.flatMap(c => c.nrm && edgeOn(c, q.m) ? [{ ...c, soft: 0, rim: 1 }] : c.none ? [] : [c]);
        for (const q of S0) for (const c of [...own(q), ...q.out]) { const s = shadow(place(c, q.m), v.x, Y, v.n); if (s) for (const [a, b, on] of spans(c, s, veil, opt)) { if (!on && (c.soft || v.hidden === false)) continue; for (const g of s.draw(a, b)) (on ? c.soft ? r.soft : r.vis : r.hid).push({ ...g, c: q.c }); } }
        for (const k in r) r[k] = weld(r[k]);
      }
      return { ...r, hatch: v.cut ? hatch : null };
    });
  } finally { sweepKeep(); }
}
/** Üst üste binen parçalar: [i, j, ortak hacim, üçgenler] */
export function asmClash(L) {
  try {
    const S0 = L.map(placed), B = S0.map(bbox), out = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      if ([0, 1, 2].some(k => B[i][0][k] > B[j][1][k] - 1e-3 || B[j][0][k] > B[i][1][k] - 1e-3)) continue;
      let s; try { s = bool('Common', S0[i], [S0[j]]); } catch (e) { if (crashed(e)) throw e; continue; } const q = solidsOf(s); if (!q.length) continue; const v = Math.abs(volume(s)); if (v < 1e-3) continue; out.push({ i, j, v, tris: triangles(s) });
    }
    return out;
  } finally { sweepKeep(); }
}
function triangles(shape) {
  const b = bbox(shape), out = []; mesh(shape, Math.max(0.005, len(sub(b[1], b[0])) * 0.004), 0.4);
  for (const f of facesOf(shape)) { const loc = T(new oc.TopLoc_Location_1()), h = T(oc.BRep_Tool.Triangulation(f, loc, 0)); if (h.IsNull()) continue; const tr = h.get(), M = T(loc.Transformation()), P = []; for (let k = 1; k <= tr.NbNodes(); k++) P.push(xyz(T(tr.Node(k)).Transformed(M))); for (let k = 1; k <= tr.NbTriangles(); k++) { const t = T(tr.Triangle(k)); for (const n of [1, 2, 3]) out.push(...P[t.Value(n) - 1]); } }
  return Float32Array.from(out);
}
/** Montajda iki yer arasındaki en kısa uzaklık. a, b: {k, m, t: 'f'|'e', i} */
export function asmMeasure(a, b) {
  try { const pick = q => { const p = parts.get(q.k), t = T(new oc.gp_Trsf_1()); p.edges = p.edges || edgeTable(p.faces); t.SetValues(...q.m); return T((q.t === 'f' ? p.faces[q.i].face : p.edges[q.i].shape).Moved(T(new oc.TopLoc_Location_2(t)), false)); }; return distance(pick(a), pick(b)); } finally { sweepKeep(); }
}
export const isReady = () => !!oc;
export const isValid = () => { try { return T(new oc.BRepCheck_Analyzer(cur.shape, true, false)).IsValid_2(); } finally { sweepKeep(); } };
export const heapTop = () => { const a = oc._malloc(6 << 20); oc._free(a); return a / 1048576; };
