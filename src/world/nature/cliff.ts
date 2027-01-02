import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { maps, noise2, rng, Spot } from './kit'
import { stoneMaterial } from './stone'
const { attribute, mix, normalize, smoothstep, texture, varying, vec3 } = T
export type CliffOpts = { /** Metres down from the top. */ depth?: number; /** Size of the blocks; 1 is a 2.7 m wide, 4.7 m tall column. */ size?: number; /** Height of the lip at a place; the land's own by default. */ top?: (x: number, z: number) => number; /** Steps and shelves in front, 0..1. */ shelves?: number; moss?: number; wet?: number; seed?: number; /** Closed ring. */ loop?: boolean; /** Ivy and herbs on the ledges, 0..1. */ dress?: number; solid?: boolean }
/** Where the blocks of a cliff stand. The path runs along the lip; the drop is on its right hand as you walk it. */
export function cliffSpots(path: readonly { x: number; z: number }[], o: CliffOpts, top: (x: number, z: number) => number) {
  const r = rng(o.seed ?? 3), S = o.size ?? 1.25, depth = o.depth ?? 12, sh = o.shelves ?? 0.6, blocks: Spot[][] = [[], [], [], [], []], ledge: Spot[] = [], hang: Spot[] = [], pts = o.loop ? [...path, path[0]] : path, step = 1.75 * S, H = 4.6
  let carry = 0; for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, ox = -dz, oz = dx; let d = carry
    for (; d < L; d += step * (0.8 + r() * 0.35)) {
      const x = a.x + dx * d, z = a.z + dz * d, y = top(x, z), big = noise2(x * 0.13 + 9, z * 0.13), face = Math.atan2(ox, oz)
      const put = (u: number, yy: number, s: number, dep: number) => { let at = yy; for (let k = 0; at > y - dep; k++) { const q = s * (1 + k * 0.1), X = x + ox * (u + k * 0.25 * s) + dx * (r() - 0.5) * 0.7, Z = z + oz * (u + k * 0.25 * s) + dz * (r() - 0.5) * 0.7; at -= H * q * (k ? 0.9 : 0.985); blocks[(r() * 5) | 0].push(new Spot(X, at, Z, q, r() * 6.283, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06, r(), r())) } }
      put((-0.6 + big * 0.35) * S, y - 0.06 - r() * 0.16, S * (0.95 + r() * 0.25), depth)
      // Shelves run on for a few blocks at one height, then step.
      const run = noise2(x * 0.17 + 31, z * 0.17 + 4), step1 = Math.floor(noise2(x * 0.11 + 60, z * 0.11) * 4), step2 = Math.floor(noise2(x * 0.09 + 90, z * 0.09) * 4), shelf = (u: number, drop: number, s: number) => { put(u, y - drop, s, depth); ledge.push(new Spot(x + ox * u, y - drop - 0.03, z + oz * u, 0.7 + r() * 0.5, r() * 6.28, 0, 0, r(), r())) }
      if (run > 0.72 - sh * 0.42) shelf((0.8 + r() * 0.3) * S, 0.45 + step1 * 0.75 * S + r() * 0.3, S * (0.8 + r() * 0.3))
      if (run > 0.86 - sh * 0.38 && r() < 0.85) shelf((1.9 + r() * 0.5) * S, 2.3 + step1 * 0.75 * S + step2 * 0.9 * S + r() * 0.35, S * (0.78 + r() * 0.35))
      if (run > 0.98 - sh * 0.36 && r() < 0.7) shelf((3.0 + r() * 0.6) * S, 5.2 + step2 * 1.3 * S + r() * 0.5, S * (0.8 + r() * 0.35))
      if (r() < 0.5) hang.push(new Spot(x + ox * 0.62 * S, y - 0.1, z + oz * 0.62 * S, 0.7 + r() * 0.8, face, 0, 0, r(), r()))
    }
    carry = d - L
  }
  return { blocks, ledge, hang }
}

// ---------- the titan's bones ----------
export type BoneOpts = { /** Radius at the foot and at the tip. */ r0: number; r1: number; /** Length of one block in metres. */ block?: number; /** Where glyph panels sit, in metres along, and which way they look (world direction). */ glyphs?: { at: number; len: number; face: { x: number; y: number; z: number }; wide?: number }[]; seed?: number; moss?: number; /** Blunt, broken end. */ broken?: boolean; /** 0 round, 1 square. */ square?: number; segs?: number; sides?: number; glow?: N }
/** A colossal carved rib, horn or finger along a curve: jointed blocks, chipped faces, weathered signs. Returns the mesh and a light solid. */
export function titanBone(pts: THREE.Vector3[], o: BoneOpts) {
  const curve = new THREE.CatmullRomCurve3(pts), L = curve.getLength(), sides = o.sides ?? 40, segs = o.segs ?? Math.min(260, Math.round(L * 3.2)), r = rng(o.seed ?? 5), sq = o.square ?? 0.8, B = o.block ?? 5, nb = Math.max(1, Math.round(L / B)), cuts = Array.from({ length: nb + 1 }, (_, i) => (i === 0 || i === nb ? i / nb : (i + (r() - 0.5) * 0.35) / nb) * L), off = cuts.map(() => [(r() - 0.5) * 0.09, (r() - 0.5) * 0.09, 0.95 + r() * 0.1])
  const P: number[] = [], C: number[] = [], U: number[] = [], G: number[] = [], ix: number[] = [], fr = frames(curve, segs), p = new THREE.Vector3(), q = new THREE.Vector3(), chips = Array.from({ length: Math.round(L * 1.6) }, () => ({ at: r() * L, a: r() * 6.283, w: 0.35 + r() * 0.9, d: 0.04 + r() * 0.09 })), turns = (o.glyphs ?? []).map((g) => { fr.at((g.at + g.len / 2) / L, p); return Math.atan2(fr.b.x * g.face.x + fr.b.y * g.face.y + fr.b.z * g.face.z, fr.n.x * g.face.x + fr.n.y * g.face.y + fr.n.z * g.face.z) - 0.4 })
  // Rings gather at the joints, so the grooves are crisp.
  const rows: number[] = []; for (let i = 0; i <= segs; i++) rows.push((i / segs) * L); for (const c of cuts.slice(1, -1)) rows.push(c - 0.14, c - 0.06, c, c + 0.06, c + 0.14); rows.sort((a, b) => a - b)
  for (const s of rows) {
    const t = s / L, b = Math.max(0, Math.min(nb - 1, cuts.findIndex((c) => c > s) - 1)), R = (o.r0 + (o.r1 - o.r0) * t ** 1.15) * off[b][2] * (o.broken || t < 0.97 ? 1 : Math.sqrt(Math.max(0.0, 1 - ((t - 0.97) / 0.03) ** 2))), near = Math.min(...cuts.slice(1, -1).map((c) => Math.abs(c - s)), 9), groove = Math.exp(-((near / 0.09) ** 2)), bevel = Math.exp(-(((near - 0.2) / 0.14) ** 2)); fr.at(t, p)
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * 6.28318, ca = Math.cos(a + 0.4), sa = Math.sin(a + 0.4), box = 1 / Math.max(Math.abs(ca), Math.abs(sa)), m = 1 + (Math.min(box, 1.22) - 1) * sq; let f = m * (1 - groove * 0.085 - Math.exp(-((near / 0.3) ** 2)) * 0.03) + (noise2(s * 0.5 + 40, Math.cos(a) * 2 + 9) + noise2(Math.sin(a) * 2, s * 0.5 + 7) - 1) * 0.09 + Math.abs(noise2(s * 0.8 + 30, Math.cos(a) * 3 + b * 7) + noise2(s * 0.8, Math.sin(a) * 3 + b * 5) - 1) * 0.11, edge = bevel * 0.7 + Math.max(0, box - 1.16) * 1.4, crack = groove
      for (const c of chips) { const da = Math.atan2(Math.sin(a - c.a), Math.cos(a - c.a)) * R, d = Math.hypot(da, s - c.at) / (c.w * Math.max(1, R * 0.6)); if (d < 1) { f -= c.d * Math.min(1, (1 - d) * 2.2); if (d > 0.8) edge += 0.35 } }
      let gu = 0, gv = 0, gs = 0; for (let gi = 0; gi < turns.length; gi++) { const g = o.glyphs![gi], da = Math.atan2(Math.sin(a - turns[gi]), Math.cos(a - turns[gi])) * R, w = g.wide ?? g.len * 0.5, u = da / w + 0.5, v = (s - g.at) / g.len; if (u > -0.06 && u < 1.06 && v > -0.04 && v < 1.04) { gu = u; gv = 1 - v; f -= 0.02; gs = Math.min(1, Math.min(u + 0.06, 1.06 - u, (v + 0.04) * 2, (1.04 - v) * 2) * 12) } }
      q.copy(p).addScaledVector(fr.n, (ca + off[b][0] * 0.5) * R * f).addScaledVector(fr.b, (sa + off[b][1] * 0.5) * R * f); P.push(q.x, q.y, q.z); C.push(1 - groove * 0.75, Math.min(1, edge * 0.8), Math.min(1, crack)); U.push(a * R, s); G.push(gu, gv, gs)
    }
  }
  const w = sides + 1, n = rows.length; for (let j = 0; j < n - 1; j++) for (let k = 0; k < sides; k++) { const a = j * w + k; ix.push(a, a + 1, a + w, a + 1, a + w + 1, a + w) }
  if (o.broken) { const c = P.length / 3; fr.at(1, p); P.push(p.x, p.y, p.z); C.push(0.9, 0.3, 0); U.push(0, L); G.push(0, 0, 0); for (let k = 0; k < sides; k++) ix.push((n - 1) * w + k, (n - 1) * w + k + 1, c) }
  const g = new THREE.BufferGeometry(), f = (a: number[], k: number) => new THREE.BufferAttribute(new Float32Array(a), k); g.setAttribute('position', f(P, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('uv', f(U, 2)); g.setAttribute('gl', f(G, 3)); g.setIndex(ix); g.computeVertexNormals()
  const nn = g.attributes.normal; for (let j = 0; j < n; j++) { const a = j * w, b = a + sides; for (const c of ['X', 'Y', 'Z'] as const) { const m = (nn[`get${c}`](a) + nn[`get${c}`](b)) / 2; nn[`set${c}`](a, m); nn[`set${c}`](b, m) } } tangents(g)
  const mesh = new THREE.Mesh(g, boneMaterial(o.moss ?? 0.72, o.glow)); mesh.castShadow = mesh.receiveShadow = true
  // Collision: fewer rings and sides.
  const lp: number[] = [], li: number[] = [], lk = 10, ls = Math.max(3, Math.round(L / 1.6)); for (let j = 0; j <= ls; j++) { const t = j / ls, R = (o.r0 + (o.r1 - o.r0) * t ** 1.15) * 1.03; fr.at(t, p); for (let k = 0; k < lk; k++) { const a = (k / lk) * 6.283; q.copy(p).addScaledVector(fr.n, Math.cos(a) * R).addScaledVector(fr.b, Math.sin(a) * R); lp.push(q.x, q.y, q.z); if (j < ls) { const A = j * lk + k, B = j * lk + ((k + 1) % lk); li.push(A, B, A + lk, B, B + lk, A + lk) } } }
  const solid = new THREE.BufferGeometry(); solid.setAttribute('position', f(lp, 3)); solid.setIndex(li); return { mesh, solid }
}
function frames(c: THREE.CatmullRomCurve3, n: number) { const F = c.computeFrenetFrames(n), o = { n: new THREE.Vector3(), b: new THREE.Vector3(), at(t: number, p: THREE.Vector3) { const f = Math.min(n - 1e-4, t * n), i = f | 0, k = f - i; o.n.copy(F.normals[i]).lerp(F.normals[i + 1], k).normalize(); o.b.copy(F.binormals[i]).lerp(F.binormals[i + 1], k).normalize(); c.getPointAt(Math.min(1, t), p) } }; return o }
/** Direction of growing glyph-u across the surface, for turning the carving's slopes to the world. */
function tangents(g: THREE.BufferGeometry) { const p = g.attributes.position, G = g.attributes.gl, n = g.attributes.normal, t = new Float32Array(p.count * 3), I = g.index!, a = new THREE.Vector3(), b = new THREE.Vector3(), N = new THREE.Vector3(); for (let i = 0; i < I.count; i += 3) { const [A, B, C] = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], u1 = G.getX(B) - G.getX(A), v1 = G.getY(B) - G.getY(A), u2 = G.getX(C) - G.getX(A), v2 = G.getY(C) - G.getY(A), d = u1 * v2 - u2 * v1; if (Math.abs(d) < 1e-9 || !(G.getZ(A) && G.getZ(B) && G.getZ(C))) continue; a.fromBufferAttribute(p, B).sub(b.fromBufferAttribute(p, A)).multiplyScalar(v2 / d); b.subVectors(N.fromBufferAttribute(p, C), b).multiplyScalar(-v1 / d); a.add(b).normalize(); for (const k of [A, B, C]) { t[k * 3] += a.x; t[k * 3 + 1] += a.y; t[k * 3 + 2] += a.z } } for (let i = 0; i < p.count; i++) { a.fromArray(t, i * 3); N.fromBufferAttribute(n, i); a.addScaledVector(N, -a.dot(N)).normalize().toArray(t, i * 3) } g.setAttribute('gt', new THREE.BufferAttribute(t, 3)) }
/** The titan's stone. Geometry with `gl` (glyph u, v, strength) and `gt` (its tangent) shows carved signs. */
export function boneMaterial(moss = 0.72, glow?: N) {
  const gl = varying(attribute('gl', 'vec3')) as N, gt = varying(attribute('gt', 'vec3')) as N
  return stoneMaterial({ map: 'face', moss, scale: 0.3, lift: 0.12, carve: (_p: N, n: N) => { const s = (texture(maps.glyph, gl.xy.clamp(0.002, 0.998)) as N).toVar(), d = s.z.mul(gl.z), t = normalize(gt.add(vec3(1e-5))), b = n.cross(t), k = s.xy.sub(0.5).mul(2).mul(gl.z); return { dark: smoothstep(0.15, 0.8, d), normal: t.mul(k.x).sub(b.mul(k.y)).mul(1.25), glow: glow ? glow.mul(smoothstep(0.4, 0.9, d)) : undefined } } })
}
