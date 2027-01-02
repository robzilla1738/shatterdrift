import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air, gust } from '../../render/air'
import { CLOSE, copy, Copies, Heap, LeafMaterial, lerp, maps, MIDDLE, pal, place, placeDir, rng, STAND, WIDE, worldNormal, type Level, type Spot } from './kit'
import { lean } from '../../render/lean'
import { card, clearView, clearWay, leafEdge, sheetCut } from './plants'
import { melting } from '../../render/melt'
const { Fn, attribute, cameraPosition, float, length, mix, normalGeometry, normalize, positionGeometry, smoothstep, sin, texture, uv, varying, vec2, vec3, positionWorld } = T
/** Height of the model fir before its copy's size. */
export const FIR_H = 12
export const FIRS = 3
/** One fir: a tapering trunk and whorls of drooping sprays. `v` picks the tree, `lod` 0 or 1. */
/** `lod` 2 only throws shadows over the middle distance. */
export function firShape(v: number, lod: number) {
  const h = new Heap(), r = rng(70 + v), R = (a: number, b: number) => a + r() * (b - a), H = FIR_H, wide = [0.215, 0.18, 0.25][v], bare = [0.13, 0.2, 0.05][v], near = lod === 0, dim = lod === 2
  // Trunk: ex.w = 1 tells the material it is bark.
  const sides = near ? 7 : 4, segs = near ? 7 : 3, bend = (t: number) => [Math.sin(t * 3 + v) * 0.1 * t, Math.cos(t * 2.3 + v * 2) * 0.1 * t], rad = (t: number) => 0.2 * (1 - t) ** 0.9 + 0.012 + Math.max(0, 0.06 - t) * 1.8
  let p = -1; for (let s = 0; s <= segs; s++) { const t = (s / segs) ** 1.25, [bx, bz] = bend(t); let i = -1; for (let k = 0; k <= sides; k++) { const a = (k / sides) * 6.283, c = Math.cos(a), z = Math.sin(a), q = h.v(bx + c * rad(t), t * H - 0.15, bz + z * rad(t), c, 0.1, z, [1, 1, 1], t * t * 0.25, 0, 1, (k / sides) * 1.5, t * 9, lerp(1, 0.3, Math.min(1, Math.max(0, t - bare * 0.7) * 6))); if (i < 0) i = q } if (p >= 0) for (let k = 0; k < sides; k++) h.q(p + k, i + k, i + k + 1, p + k + 1); p = i }
  // Dead snags on the bare foot.
  if (near) for (let k = 0; k < 5; k++) { const y = H * R(0.05, bare + 0.06), a = R(0, 6.28), L = R(0.3, 0.9), c = Math.cos(a), z = Math.sin(a), A = h.v(c * 0.15, y, z * 0.15, 0, 1, 0, [1, 1, 1], 0.02, 0, 1, 0, 0, 0.6), B = h.v(c * 0.15, y + 0.05, z * 0.15, 0, 1, 0, [1, 1, 1], 0.02, 0, 1, 0.1, 0, 0.6), C = h.v(c * L, y - L * 0.25, z * L, 0, 1, 0, [1, 1, 1], 0.05, 0, 1, 0, 0.3, 0.6); h.t(A, B, C) }
  // Boughs in tiers: each leaves the trunk level or a little up, hangs under its own weight and lifts its tip; curtains of twigs hang from it.
  let y = bare, w = 0; while (y < 0.985) {
    const k = (y - bare) / (1 - bare), [bx, bz] = bend(y), full = H * wide * ((1 - k) ** 0.78 * 0.97 + 0.03) * (0.74 + 0.26 * Math.min(1, k * 6)) * (w % 2 ? 0.9 : 1.06), n = Math.round(lerp(near ? 7 : dim ? 5 : 6, near ? 5 : dim ? 3 : 4, k)), off = w * 1.9 + R(0, 0.5), gap = r() < 0.16
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * 6.283 + R(-0.25, 0.25), L = full * R(gap ? 0.5 : 0.74, 1.14) + 0.12, pit = lerp(0.04, 0.62, k ** 1.5) + R(-0.14, 0.12), dr = lerp(1.25, 0.5, k) * R(0.8, 1.15), ww = L * R(0.5, 0.68) * (near ? 1 : dim ? 1.5 : 1.25) + 0.1
      card(h, r() < 0.6 ? 'firA' : 'firB', bx, y * H + R(-0.1, 0.1), bz, a, pit, L, ww, near ? 4 : dim ? 1 : 2, near ? dr : dr * 0.8, 0.5, y * y * 0.25, 0.14 + y * y * 0.3, lerp(0.16, 0.4, k), lerp(0.96, 1.14, k), 0.9, R(-0.3, 0.3), r() < 0.5)
      if (k < 0.8 && near) { const q = L * 0.16; card(h, 'firB', bx + Math.cos(a) * q, y * H + Math.sin(pit) * q - 0.03, bz + Math.sin(a) * q, a + R(-0.16, 0.16), pit - 0.12, L * 0.78, ww * 0.74, 2, dr * 1.1, 0.0, y * y * 0.25, 0.1 + y * y * 0.3, 0.1, 0.66, 0.6, 1.25 * (i % 2 ? 1 : -1)) }
    }
    y += lerp(0.044, 0.027, k) * (near ? 1 : dim ? 1.8 : 1.35) * R(0.82, 1.18); w++
  }
  // A ragged dark heart of skirts behind the sprays, itself painted with twigs: the tree is full from every side and no sky shows between its tiers. ex.w 0.7 marks it.
  { const T0 = near ? 5 : 4, m = near ? 8 : 6; for (let k = 0; k < T0; k++) { const a = bare + 0.015 + ((0.9 - bare) * k) / T0, b = bare + 0.015 + ((0.9 - bare) * (k + 1.25)) / T0, f = (a - bare) / (1 - bare), rr = H * wide * ((1 - f) ** 0.82) * lerp(0.52, 0.34, f) * (0.72 + 0.28 * Math.min(1, f * 6)), [bx, bz] = bend(a), [cx, cz] = bend(Math.min(1, b)); let p0 = -1; for (let i = 0; i <= m; i++) { const q = (i / m) * 6.283 + k * 0.7, j = i % m, s = rr * (j % 2 ? 0.72 : 1.05) * (0.9 + 0.2 * Math.abs(Math.sin(j * 3.1 + k))), c = Math.cos(q), z = Math.sin(q), u = 0.32 + (i / m) * 0.5, lo = h.v(bx + c * s, a * H - (j % 2 ? 0 : 0.14), bz + z * s, c, 0.3, z, [1, 1, 1], a * a * 0.25, 0, 0.7, u, 0.23, lerp(0.34, 0.46, f)), hi = h.v(cx + c * rr * 0.1, Math.min(0.95, b) * H, cz + z * rr * 0.1, c, 0.5, z, [1, 1, 1], b * b * 0.25, 0, 0.7, u, 0.15, 0.1); if (p0 >= 0) h.q(p0, p0 + 1, hi, lo); p0 = lo } } }
  for (let i = 0; i < (near ? 3 : 2); i++) { const [bx, bz] = bend(1); card(h, 'firB', bx, H * 0.945, bz, i * 2.1, 1.35, H * 0.075, 0.24, 1, 0, 0.1, 0.3, 0.34, 0.8, 1.15, 0.4) } return h.geo()
}
const ex = attribute('ex', 'vec4') as N
/** Four greens, each with a clean but soft border: blue-green in the heart, two body greens, young yellow-green at the tips. `e.y` is how far out on its bough a place lies. */
const firTone = (s: N, bk: N, e: N) => {
  const v = smoothstep(0.03, 0.26, s.g).mul(0.62).add(e.y.mul(0.5)).sub(0.14).toVar(), a = smoothstep(0.16, 0.34, v), b = smoothstep(0.46, 0.60, v), c = smoothstep(0.76, 0.92, v)
  return { leaf: mix(mix(mix(vec3(0.0100, 0.0240, 0.0125), vec3(0.032, 0.057, 0.018), a), vec3(0.074, 0.105, 0.025), b), vec3(0.145, 0.172, 0.040), c) as N, bark: mix(vec3(0.035, 0.022, 0.015), vec3(0.24, 0.15, 0.095), bk.z).mul(e.y) as N }
}
/** For the baker alone: trees side by side, painted flat. pass 0 colour, 1 normal, 2 cover. */
export function firBake(pass: number) {
  const m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, fog: false }), s = (texture(maps.leaf, uv()) as N).toVar(), e = varying(ex) as N, bk = texture(maps.bark, uv()) as N, isBark = e.w.greaterThan(0.5), { leaf, bark: bk2 } = firTone(s, bk, e), bark = e.w.lessThan(0.9).select(leaf, bk2)
  m.maskNode = isBark.or(s.a.greaterThan(0.4)); m.colorNode = pass === 0 ? isBark.select(bark, leaf).clamp(0, 1).pow(1 / 2.2) : pass === 1 ? normalize(varying(normalGeometry)).mul(0.5).add(0.5) : vec3(1)
  const root = new THREE.Group(); for (let v = 0; v < FIRS; v++) { const o = new THREE.Mesh(firShape(v, 0), m); o.position.x = (v + 0.5) * FIR_TILE.w; root.add(o) } return root
}
/** Sun let through the needles, warmer than what they throw back. */
const THROUGH = vec3(1.35, 1.7, 0.42)
/** Light of the open sky that finds its way between the boughs, so the shaded side stays green and never goes black. */
const fill = (c: N, k: N) => c.mul(air.skyColor).mul(k).mul(pal.firFill)
let near: LeafMaterial | null = null
export function firMaterial() {
  if (near) return near; const m = (near = new LeafMaterial({ side: THREE.DoubleSide, roughness: 0.75 })); m.name = 'fir'; const e = varying(ex) as N, t = varying(copy.rand) as N, s = (texture(maps.leaf, uv()) as N).toVar(), bk = (texture(maps.bark, uv()) as N).toVar(), isBark = e.w.greaterThan(0.5)
  m.positionNode = Fn(() => { const w = place(positionGeometry).toVar(), g = gust(copy.at.xyz).toVar(), k = copy.at.w, lean = ex.x.mul(k).mul(g.mul(1.3).add(0.25)).mul(air.wind), f = sin(air.time.mul(2.1).add(copy.rand.x.mul(40)).add(positionGeometry.y.mul(0.9)).add(positionGeometry.x.mul(1.1))).mul(ex.x).mul(0.22).mul(g.add(0.4)).mul(air.wind); return w.add(vec3(air.windDir.x.mul(lean), f, air.windDir.y.mul(lean))) })() as N
  m.normalNode = worldNormal(normalize(varying(placeDir(normalGeometry)).add(vec3(s.g.sub(0.12).mul(0.9), 0, s.g.sub(0.12).mul(-0.5))))); melting(m, e.w.greaterThan(0.9).select(clearWay(0.9, 2.4), clearView(3, 5)).mul(isBark.select(1, leafEdge(sheetCut(s.a))))); m.maskShadowNode = (varying(ex) as N).w.greaterThan(0.5).or((texture(maps.leaf, uv()) as N).a.greaterThan(0.3))
  const { leaf, bark: bk2 } = firTone(s, bk, e), bark = e.w.lessThan(0.9).select(leaf, bk2), lf = leaf.mul(mix(vec3(0.84, 1.0, 1.06), vec3(1.16, 1.05, 0.80), t.y)).mul(pal.fir)
  const c = isBark.select(bark, lf).toVar(); m.colorNode = c; m.through = e.w.greaterThan(0.9).select(vec3(0), c.mul(THROUGH).mul(e.y.mul(0.8).add(0.2))); m.wrap = 0.6; m.shine = 0.22; m.aoNode = e.y.mul(0.5).add(0.5).clamp(0, 1); m.emissiveNode = fill(c, e.y.clamp(0.25, 1)); return m
}
// ---------- far trees: one picture that turns to the eye ----------
let farMat: LeafMaterial | null = null
/** Pictures made by tools/nature/bake.sh: FIRS trees side by side, colour and normals. Each tile is FIR_TILE metres wide. */
export const FIR_TILE = { w: 7, h: 13 }
function farFir() {
  if (farMat) return farMat; const m = (farMat = new LeafMaterial({ roughness: 0.9, side: THREE.DoubleSide })); m.name = 'firFar'; const t = varying(copy.rand) as N, a = (texture(maps.firA, uv()) as N).toVar(), nm = (texture(maps.firN, uv()) as N).xyz.mul(2).sub(1)
  const to = cameraPosition.xz.sub(copy.at.xz), d = to.div(length(to).max(0.01)), side = vec2(d.y, d.x.negate())
  m.positionNode = Fn(() => { const q = positionGeometry.mul(copy.at.w), g = gust(copy.at.xyz).mul(positionGeometry.y.div(FIR_H).pow(2)).mul(0.3).mul(air.wind); return vec3(side.x.mul(q.x), q.y, side.y.mul(q.x)).add(copy.at.xyz).add(vec3(air.windDir.x.mul(g), 0, air.windDir.y.mul(g))) })() as N
  const S = varying(vec3(side.x, 0, side.y)) as N, D = varying(vec3(d.x, 0, d.y)) as N; m.normalNode = worldNormal(normalize(S.mul(nm.x).add(vec3(0, 1, 0).mul(nm.y)).add(D.mul(nm.z))))
  m.maskNode = a.a.greaterThan(0.38); const c = a.rgb.mul(mix(vec3(0.84, 1.0, 1.06), vec3(1.16, 1.05, 0.80), t.y)).mul(pal.fir).toVar(); m.colorNode = c; m.through = c.mul(THROUGH).mul(0.8); m.wrap = 0.6; m.shine = 0.22; m.emissiveNode = fill(c, float(0.75)); return m
}
function farShape(v: number) { const g = new THREE.BufferGeometry(), w = FIR_TILE.w / 2, h = FIR_TILE.h; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-w, 0, 0, w, 0, 0, w, h, 0, -w, h, 0]), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3)); const a = v / FIRS, b = (v + 1) / FIRS; g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([a, 1, b, 1, b, 0, a, 0]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]); g.computeBoundingSphere(); return g }
/** A wood. Spot.s = 1 is a 12 m tree. Spots are shared out among the three trees. */
export function firs(spots: Spot[], q: Level) {
  const root = new THREE.Group(), all: Copies[] = [], many = lean.join >= 4 ? 1 : lean.join > 1 ? 2 : FIRS /* kinds of tree: each is three draws */; for (let v = 0; v < many; v++) { const s = spots.filter((_, i) => i % many === v); if (!s.length) continue; const mid = firShape(v, 1), dim = firShape(v, 2), lods: ConstructorParameters<typeof Copies>[0] = [{ geo: firShape(v, 0), mat: firMaterial(), to: q.treeNear, cast: false, also: [{ geo: mid, on: [CLOSE] }, { geo: dim, on: [STAND] }] }, { geo: mid, mat: firMaterial(), to: q.treeMid, cast: false, also: [{ geo: dim, on: [CLOSE, MIDDLE, WIDE] }] }]; if (maps.firA) lods.push({ geo: farShape(v), mat: farFir(), to: 1e4, cast: false }); else lods[1].to = 1e4; if (lean.join >= 4) lods.shift(); const c = new Copies(lods, s, 12, 20); all.push(c); root.add(c.root) }
  return { root, update: (e: THREE.Vector3, f: THREE.Frustum) => { for (const c of all) c.update(e, f) }, tris: () => all.reduce((a, c) => a + c.tris(), 0), dispose: () => { for (const c of all) c.dispose() } }
}
