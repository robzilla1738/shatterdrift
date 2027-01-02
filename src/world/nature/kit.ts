import * as THREE from 'three/webgpu'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { T, type N } from '../../render/tsl'
import { air, sway, cloudLight } from '../../render/air'
import type { Quality } from '../../core/types'
const { Fn, attribute, cos, float, mix, normalMap, normalWorldGeometry, positionGeometry, positionLocal, positionViewDirection, positionWorld, cameraPosition, renderGroup, sin, smoothstep, texture, uniform, vec2, vec3, vec4, transformNormalToView, faceDirection, varying } = T
export type Area = { x: number; z: number; w: number; d: number }
export type Mask = (x: number, z: number) => number

// ---------- chance and noise on the processor ----------
export const rng = (seed: number) => { let s = (seed * 2654435761) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const cell = (i: number, j: number) => { let h = Math.imul(i, 374761393) + Math.imul(j, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** Smooth noise, 0..1, one lump per unit. */
export function noise2(x: number, z: number) { const i = Math.floor(x), j = Math.floor(z), a = x - i, b = z - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), u = cell(i, j), v = cell(i, j + 1); return (u + (cell(i + 1, j) - u) * p) * (1 - q) + (v + (cell(i + 1, j + 1) - v) * p) * q }
export function fbm2(x: number, z: number, o = 4) { let r = 0, a = 0.5, n = 0; for (let k = 0; k < o; k++, a *= 0.5) { r += a * noise2(x + k * 17.3, z - k * 9.7); n += a; x *= 2.03; z *= 2.03 } return r / n }
export const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Distance from a point to a path on the ground, and how far along it (0..1). */
export function pathDist(x: number, z: number, pts: readonly { x: number; z: number }[]) {
  let best = 1e9, at = 0; for (let i = 0; i + 1 < pts.length; i++) { const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.min(1, Math.max(0, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(x - a.x - dx * t, z - a.z - dz * t); if (d < best) { best = d; at = (i + t) / (pts.length - 1) } }
  return { d: best, t: at }
}

// ---------- quality ----------
export type Level = { grass: number; grassFar: number; plants: number; plantFar: number; treeNear: number; treeMid: number; rockNear: number; reflect: number; motes: number; mist: number; triplanar: boolean; shadowPlants: boolean }
export const LEVELS: Record<Quality, Level> = {
  low: { grass: 0.35, grassFar: 34, plants: 0.5, plantFar: 32, treeNear: 9, treeMid: 32, rockNear: 9, reflect: 0, motes: 0.4, mist: 0.5, triplanar: false, shadowPlants: false },
  medium: { grass: 0.6, grassFar: 60, plants: 0.8, plantFar: 48, treeNear: 16, treeMid: 55, rockNear: 14, reflect: 0, motes: 0.7, mist: 0.8, triplanar: true, shadowPlants: false },
  high: { grass: 1, grassFar: 90, plants: 1, plantFar: 65, treeNear: 24, treeMid: 80, rockNear: 20, reflect: 0.5, motes: 1, mist: 1, triplanar: true, shadowPlants: true },
  ultra: { grass: 1.5, grassFar: 130, plants: 1, plantFar: 90, treeNear: 36, treeMid: 120, rockNear: 32, reflect: 0.75, motes: 1.3, mist: 1, triplanar: true, shadowPlants: true },
}

// ---------- things loaded once ----------
export type Surf = 'rock' | 'face' | 'dirt' | 'turf' | 'pebble' | 'bark'
export const maps = {} as Record<Surf | 'leaf' | 'firA' | 'firN' | 'glyph', THREE.Texture>
export type Lod = { geo: THREE.BufferGeometry; tris: number }
/** Stones by name, three levels of detail each. */
export const stones: Record<string, Lod[]> = {}
let loading: Promise<void> | null = null
/** Fetches the surface maps and the stone kit (about 2 MB). Safe to call often. */
export const loadKit = (base = './nature/', bare = false) => (loading ??= (async () => {
  const tl = new THREE.TextureLoader(), names: (keyof typeof maps)[] = ['rock', 'face', 'dirt', 'turf', 'pebble', 'bark', 'leaf', 'glyph', ...(bare ? [] : ['firA', 'firN'] as const)]
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [g] = await Promise.all([gl.loadAsync(base + 'rocks.glb'), ...names.map(async (n) => { const t = await tl.loadAsync(`${base}${n}.webp`); t.wrapS = t.wrapT = n === 'leaf' || n.startsWith('fir') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = n === 'leaf' || n === 'firA' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; maps[n] = t })])
  g.scene.updateMatrixWorld(true)
  g.scene.traverse((o) => { const m = o as THREE.Mesh, k = /^(.+)_(\d)$/.exec(m.name); if (!m.isMesh || !k) return; const geo = plain(m.geometry, m.matrixWorld); (stones[k[1]] ??= [])[+k[2]] = { geo, tris: geo.index!.count / 3 } })
})())
/** Quantised attributes to plain floats, so many kinds may share one material. */
function plain(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  const o = new THREE.BufferGeometry(), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, Q = g.attributes.normal, C = g.attributes.color, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(p, i * 3); v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize().toArray(q, i * 3); c[i * 3] = C.getX(i); c[i * 3 + 1] = C.getY(i); c[i * 3 + 2] = C.getZ(i) }
  o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setIndex(g.index); o.computeBoundingSphere(); return o
}

// ---------- colours of the land: change these for another mood or season ----------
const col = (r: number, g: number, b: number) => uniform(new THREE.Color(r, g, b)).setGroup(renderGroup) as N
export const pal = {
  root: col(0.030, 0.058, 0.010), leaf: col(0.104, 0.146, 0.018), tip: col(0.285, 0.325, 0.066), dry: col(0.370, 0.315, 0.110), lush: col(0.064, 0.118, 0.020),
  moss: col(0.070, 0.092, 0.014), mossHi: col(0.165, 0.185, 0.034), rockLo: col(0.052, 0.050, 0.050), rockHi: col(0.440, 0.405, 0.345), rockTint: col(0.275, 0.228, 0.155), dirtLo: col(0.055, 0.040, 0.024), dirtHi: col(0.270, 0.205, 0.125), fir: col(0.98, 0.9, 0.78),
  /** Rain on everything, 0..1. */ wet: uniform(0).setGroup(renderGroup) as N,
  /** How strongly night flowers burn. */ glow: uniform(0).setGroup(renderGroup) as N,
}
/** Broad colour change over the meadow: x = dry, y = lush, z = light patches. Grass and ground both read it, so they agree. */
export const meadow = Fn(([xz]: N) => {
  const a = (texture(air.noise, xz.mul(0.0061)).level(0) as N).toVar(), b = (texture(air.noise, xz.mul(0.027).add(0.37)).level(0) as N).toVar()
  return vec3(smoothstep(0.5, 0.86, a.g.mul(0.6).add(b.r.mul(0.4))), smoothstep(0.42, 0.8, a.b.mul(0.5).add(b.g.mul(0.5))), smoothstep(0.3, 0.75, b.g))
}) as N
/** Colour of turf at a height in the sward (0 root, 1 tip). */
export const turf = (xz: N, t: N, m: N = meadow(xz)) => {
  const body = mix(mix(pal.leaf, pal.lush, m.y.mul(0.75)), pal.dry.mul(0.62), m.x.mul(0.4)), tip = mix(mix(pal.tip, pal.lush.mul(2.1), m.y.mul(0.5)), pal.dry, m.x.mul(0.45))
  return mix(mix(pal.root, body, smoothstep(0, 0.45, t)), tip, smoothstep(0.35, 1, t)).mul(m.z.mul(0.3).add(0.85))
}

// ---------- leaves: light comes through them ----------
class LeafLight extends THREE.PhysicalLightingModel {
  through: N; wrap: number
  constructor(through: N, wrap: number) { super(); this.through = through; this.wrap = wrap }
  direct(d: any, b: any) {
    const L = d.lightDirection, back = positionViewDirection.dot(L.negate()).max(0).pow(3).mul(1.5).add(0.22), soft = (T.normalView as N).dot(L).negate().add(this.wrap).div(1 + this.wrap).clamp()
    d.reflectedLight.directDiffuse.addAssign(this.through.mul(d.lightColor).mul(back).mul(soft).mul(0.32))
    super.direct(d, b)
  }
}
/** A standard material whose thin parts glow when the sun is behind them. `through` is the colour of that light. */
export class LeafMaterial extends THREE.MeshStandardNodeMaterial {
  through: N = vec3(0.2, 0.3, 0.05); wrap = 0.5
  setupLightingModel() { return new LeafLight(this.through, this.wrap) as any }
}

// ---------- many copies of one plant ----------
/** Where a copy stands: iA = place and size, iB = quarter-turn pair (sin, cos), lean x and z; iC = chance, tint. */
const iA = attribute('iA', 'vec4') as N, iB = attribute('iB', 'vec4') as N, iC = attribute('iC', 'vec2') as N
export const copy = { at: iA, turn: iB, rand: iC }
/** Model point to world point for copies, with the lean of the ground. */
export const place = (p: N) => { const q = p.mul(iA.w), r = vec3(q.x.mul(iB.y).add(q.z.mul(iB.x)), q.y, q.z.mul(iB.y).sub(q.x.mul(iB.x))); return r.add(iA.xyz).sub(vec3(0, r.x.mul(iB.z).add(r.z.mul(iB.w)), 0)).add(vec3(iB.z, 0, iB.w).mul(q.y)) }
export const placeDir = (n: N) => { const r = vec3(n.x.mul(iB.y).add(n.z.mul(iB.x)), n.y, n.z.mul(iB.y).sub(n.x.mul(iB.x))); return r.add(vec3(iB.z, 0, iB.w).mul(r.y)).sub(vec3(0, r.x.mul(iB.z).add(r.z.mul(iB.w)), 0)).normalize() }
/** A surface normal given in world space, for normalNode. */
export const worldNormal = (n: N) => T.cameraViewMatrix.transformDirection(n)
export { sway, cloudLight, air }

export class Spot { constructor(public x: number, public y: number, public z: number, public s: number, public yaw: number, public nx = 0, public nz = 0, public r = 0, public tint = 0) {} }
type Chunk = { c: THREE.Sphere; from: number; n: number; lod: number }
/** Copies of a few shapes, sorted in chunks; each chunk picks a level of detail or vanishes. Buffers change only when the seen set does. */
export class Copies {
  root = new THREE.Group(); private data: Float32Array; private chunks: Chunk[] = []; private meshes: { m: THREE.Mesh; g: THREE.InstancedBufferGeometry; a: THREE.InstancedInterleavedBuffer; n: number }[] = []; private key = ''
  constructor(lods: { geo: THREE.BufferGeometry; mat: THREE.Material; to: number; cast?: boolean }[], spots: Spot[], size: number, public pad = 6) {
    const by = new Map<string, Spot[]>(); for (const s of spots) { const k = `${Math.floor(s.x / size)},${Math.floor(s.z / size)}`; let l = by.get(k); if (!l) by.set(k, (l = [])); l.push(s) }
    const R = lods[0].geo.boundingSphere ?? (lods[0].geo.computeBoundingSphere(), lods[0].geo.boundingSphere!), rr = R.radius + R.center.length(); this.data = new Float32Array(spots.length * 10); let i = 0
    for (const l of by.values()) {
      const b = new THREE.Box3(), v = new THREE.Vector3(), from = i; let big = 0
      for (const s of l) { b.expandByPoint(v.set(s.x, s.y, s.z)); big = Math.max(big, s.s); this.data.set([s.x, s.y, s.z, s.s, Math.sin(s.yaw), Math.cos(s.yaw), s.nx, s.nz, s.r, s.tint], i++ * 10) }
      const c = b.getBoundingSphere(new THREE.Sphere()); c.radius += rr * big; this.chunks.push({ c, from, n: l.length, lod: -1 })
    }
    this.to = lods.map((l) => l.to)
    for (const l of lods) {
      const g = new THREE.InstancedBufferGeometry(); for (const k in l.geo.attributes) g.setAttribute(k, l.geo.attributes[k]); g.setIndex(l.geo.index); g.instanceCount = 0
      const a = new THREE.InstancedInterleavedBuffer(new Float32Array(spots.length * 10), 10); a.setUsage(THREE.DynamicDrawUsage)
      g.setAttribute('iA', new THREE.InterleavedBufferAttribute(a, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(a, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(a, 2, 8))
      const m = new THREE.Mesh(g, l.mat); m.frustumCulled = false; m.castShadow = !!l.cast; m.receiveShadow = true; m.visible = false; this.root.add(m); this.meshes.push({ m, g, a, n: 0 })
    }
  }
  private to: number[]; private sph = new THREE.Sphere()
  update(eye: THREE.Vector3, fr: THREE.Frustum) {
    let hash = 0; for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i], d = Math.max(0, c.c.center.distanceTo(eye) - c.c.radius); let l = -1
      if (d < this.to[this.to.length - 1]) { this.sph.center.copy(c.c.center); this.sph.radius = c.c.radius + this.pad; if (fr.intersectsSphere(this.sph)) { l = 0; while (d >= this.to[l] * (c.lod >= 0 && c.lod <= l ? 1.06 : 1)) l++; l = Math.min(l, this.to.length - 1) } }
      if (l !== c.lod) { c.lod = l; hash = 1 }
    }
    if (!hash && this.key) return; this.key = 'x'
    for (const m of this.meshes) m.n = 0
    for (const c of this.chunks) if (c.lod >= 0) { const m = this.meshes[c.lod]; (m.a.array as Float32Array).set(this.data.subarray(c.from * 10, (c.from + c.n) * 10), m.n * 10); m.n += c.n }
    for (const m of this.meshes) { m.g.instanceCount = m.n; m.m.visible = m.n > 0; m.a.clearUpdateRanges(); if (m.n) { m.a.addUpdateRange(0, m.n * 10); m.a.needsUpdate = true } }
  }
  tris() { return this.meshes.reduce((s, m) => s + (m.n * (m.g.index?.count ?? 0)) / 3, 0) }
  dispose() { for (const m of this.meshes) m.g.dispose() }
}

// ---------- shape helpers ----------
/** A growing heap of triangles with colour, sway and glow. `ex` = (sway 0..1, tone, thinness, glow). */
export class Heap {
  p: number[] = []; n: number[] = []; c: number[] = []; e: number[] = []; u: number[] = []; i: number[] = []
  get count() { return this.p.length / 3 }
  v(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: readonly number[], sw: number, thin = 0, glow = 0, u = 0, v = 0, tone = 1) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.c.push(c[0], c[1], c[2]); this.e.push(sw, tone, thin, glow); this.u.push(u, v); return this.count - 1 }
  t(a: number, b: number, c: number) { this.i.push(a, b, c) }
  q(a: number, b: number, c: number, d: number) { this.i.push(a, b, c, a, c, d) }
  geo() {
    const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('ex', f(this.e, 4)); g.setAttribute('uv', f(this.u, 2))
    g.setIndex(this.i); g.computeBoundingSphere(); return g
  }
}
/** Grass, flowers and mist live on this layer, so mirrors can leave them out. `Nature.update` turns it on for your camera. */
export const SMALL = 7
export const onlySmall = (o: THREE.Object3D) => o.traverse((c) => c.layers.set(SMALL))
export const frustumOf = (c: THREE.Camera, f: THREE.Frustum, m: THREE.Matrix4) => f.setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), (c as any).coordinateSystem ?? THREE.WebGLCoordinateSystem)
