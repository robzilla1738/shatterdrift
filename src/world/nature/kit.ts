import * as THREE from 'three/webgpu'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { T, type N } from '../../render/tsl'
import { air, sway, cloudLight } from '../../render/air'
import { lean } from '../../render/lean'
import type { Quality } from '../../core/types'
const { Fn, attribute, cos, float, mix, normalMap, normalWorldGeometry, positionGeometry, positionLocal, positionViewDirection, positionWorld, cameraPosition, renderGroup, sin, smoothstep, texture, uniform, vec2, vec3, vec4, transformNormalToView, faceDirection, varying } = T
import { fbm2, lerp, noise2, pathDist, rng, Spot, sstep, type Area, type Mask } from './chance'
export { fbm2, lerp, noise2, pathDist, rng, Spot, sstep, type Area, type Mask }

// ---------- quality ----------
// Distances for trees, stones and plants are those of `high`; `lean.detail` shortens or stretches them for the other levels.
export type Level = { grass: number; grassFar: number; plants: number; plantFar: number; treeNear: number; treeMid: number; rockNear: number; reflect: number; motes: number; mist: number; triplanar: boolean; shadowPlants: boolean }
export const LEVELS: Record<Quality, Level> = {
  low: { grass: 0.35, grassFar: 34, plants: 0.5, plantFar: 32, treeNear: 15, treeMid: 60, rockNear: 20, reflect: 0, motes: 0.4, mist: 0.5, triplanar: false, shadowPlants: false },
  medium: { grass: 0.6, grassFar: 60, plants: 0.8, plantFar: 48, treeNear: 15, treeMid: 60, rockNear: 20, reflect: 0, motes: 0.7, mist: 0.8, triplanar: true, shadowPlants: false },
  high: { grass: 0.96, grassFar: 90, plants: 1, plantFar: 65, treeNear: 15, treeMid: 60, rockNear: 20, reflect: 0.5, motes: 1, mist: 1, triplanar: true, shadowPlants: true },
  ultra: { grass: 1.5, grassFar: 130, plants: 1, plantFar: 90, treeNear: 15, treeMid: 60, rockNear: 20, reflect: 0.75, motes: 1.3, mist: 1, triplanar: true, shadowPlants: true },
}

// ---------- things loaded once ----------
export type Surf = 'rock' | 'face' | 'dirt' | 'turf' | 'pebble' | 'bark' | 'hewn'
export const maps = {} as Record<Surf | 'leaf' | 'firA' | 'firN' | 'glyph', THREE.Texture>
export type Lod = { geo: THREE.BufferGeometry; tris: number }
/** Stones by name, three levels of detail each. */
export const stones: Record<string, Lod[]> = {}
let loading: Promise<void> | null = null
/** Fetches the surface maps and the stone kit (about 2 MB). Safe to call often. */
export const loadKit = (base = './nature/', bare = false) => (loading ??= (async () => {
  const tl = new THREE.TextureLoader(), names: (keyof typeof maps)[] = ['rock', 'face', 'dirt', 'turf', 'pebble', 'bark', 'hewn', 'leaf', 'glyph', ...(bare ? [] : ['firA', 'firN'] as const)]
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [g] = await Promise.all([gl.loadAsync(base + 'rocks.glb'), ...names.map(async (n) => { const t = await tl.loadAsync(`${base}${n}.webp`); t.wrapS = t.wrapT = n === 'leaf' || n.startsWith('fir') ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = n === 'leaf' || n === 'firA' ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; maps[n] = t })])
  g.scene.updateMatrixWorld(true)
  g.scene.traverse((o) => { const m = o as THREE.Mesh, k = /^(.+)_(\d)$/.exec(m.name); if (!m.isMesh || !k) return; const geo = plain(m.geometry, m.matrixWorld); (stones[k[1]] ??= [])[+k[2]] = { geo, tris: geo.index!.count / 3 } })
})())
/** More stones from a file of the same make (three levels each, `name_0..2`), for one place alone. */
export const loadStones = async (url: string) => { const g = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(url); g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { const m = o as THREE.Mesh, k = /^(.+)_(\d)$/.exec(m.name); if (!m.isMesh || !k) return; const geo = plain(m.geometry, m.matrixWorld); (stones[k[1]] ??= [])[+k[2]] = { geo, tris: geo.index!.count / 3 } }) }
/** Quantised attributes to plain floats, so many kinds may share one material. */
function plain(g: THREE.BufferGeometry, m: THREE.Matrix4) {
  const o = new THREE.BufferGeometry(), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(m), P = g.attributes.position, Q = g.attributes.normal, C = g.attributes.color, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), c = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(m).toArray(p, i * 3); v.fromBufferAttribute(Q, i).applyMatrix3(nm).normalize().toArray(q, i * 3); c[i * 3] = C.getX(i); c[i * 3 + 1] = C.getY(i); c[i * 3 + 2] = C.getZ(i) }
  o.setAttribute('position', new THREE.BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.BufferAttribute(q, 3)); o.setAttribute('color', new THREE.BufferAttribute(c, 3)); o.setIndex(g.index); o.computeBoundingSphere(); return o
}

// ---------- colours of the land: change these for another mood or season ----------
const col = (r: number, g: number, b: number) => uniform(new THREE.Color(r, g, b)).setGroup(renderGroup) as N
export const pal = {
  root: col(0.028, 0.046, 0.007), leaf: col(0.110, 0.151, 0.012), tip: col(0.325, 0.368, 0.050), dry: col(0.520, 0.405, 0.135), lush: col(0.070, 0.118, 0.015),
  moss: col(0.070, 0.092, 0.014), mossHi: col(0.165, 0.185, 0.034), rockLo: col(0.052, 0.050, 0.050), rockHi: col(0.440, 0.405, 0.345), rockTint: col(0.275, 0.228, 0.155), dirtLo: col(0.055, 0.040, 0.024), dirtHi: col(0.270, 0.205, 0.125), fir: col(1.38, 1.3, 0.98), /** How much of the sky's light reaches in between the boughs of firs. */ firFill: uniform(0.95).setGroup(renderGroup) as N, /** Over ferns, ivy and shrubs. */ frond: col(1, 1, 1),
  /** Rain on everything, 0..1. */ wet: air.wet,
  /** How much leaves and blades shine: 1 by day; less under a hard moon, or they look frosted. */ sheen: uniform(1).setGroup(renderGroup) as N,
  /** Over carved stone (wells, standing stones, shrines): darker at night, when it has stood in the wet for ages. */ carved: col(1, 1, 1),
  /** How strongly night flowers burn. */ glow: uniform(0).setGroup(renderGroup) as N,
}
/** Broad colour change over the meadow: x = dry, y = lush, z = light patches. Grass and ground both read it, so they agree. */
export const meadow = Fn(([xz]: N) => {
  const a = (texture(air.noise, xz.mul(0.0061)).level(0) as N).toVar(), b = (texture(air.noise, xz.mul(0.027).add(0.37)).level(0) as N).toVar()
  return vec3(smoothstep(0.5, 0.86, a.g.mul(0.6).add(b.r.mul(0.4))), smoothstep(0.42, 0.8, a.b.mul(0.5).add(b.g.mul(0.5))), smoothstep(0.3, 0.75, b.g))
}) as N
/** Tussocks: how full the sward stands, 0 in the hollows between, 1 on a clump. Blades take their height from it, ground and far tufts their tone. */
export const clump = Fn(([xz]: N) => { const n = (texture(air.noise, xz.mul(0.07)).level(0) as N).toVar(); return smoothstep(0.28, 0.76, n.b.mul(0.55).add(n.g.mul(0.45))) }) as N
/** Colour of turf at a height in the sward (0 root, 1 tip). */
export const turf = (xz: N, t: N, m: N = meadow(xz)) => {
  const body = mix(mix(pal.leaf, pal.lush, m.y.mul(0.75)), pal.dry.mul(0.62), m.x.mul(0.4)), tip = mix(mix(pal.tip, pal.lush.mul(2.1), m.y.mul(0.5)), pal.dry, m.x.mul(0.45))
  return mix(mix(pal.root, body, smoothstep(0, 0.45, t)), tip, smoothstep(0.35, 1, t)).mul(m.z.mul(0.3).add(0.85))
}

// ---------- small lights that never move ----------
const dark = new THREE.DataTexture(new Uint16Array(4), 1, 1, THREE.RGBAFormat, THREE.HalfFloatType); dark.needsUpdate = true
/** Glowing flowers, mushrooms and the like light what stands round them: all of them painted once into one picture seen from above (rgb light, a = its height), which every ground, blade and stone reads. Costs one look-up, however many there are. */
export const pools = { tex: texture(dark) as N, box: uniform(new THREE.Vector4(0, 0, 1, 1)).setGroup(renderGroup) as N }
/** Light of the pools at a world place. Multiply by the surface's colour. `flat` for the vertex stage. */
export const poolLight = (p: N, flat = false): N => { const q = pools.tex.sample(p.xz.sub(pools.box.xy).mul(pools.box.zw)), s = (flat ? q.level(0) : q) as N; return s.rgb.mul(p.y.sub(s.a).abs().mul(-0.75).exp()) }
export type Pool = { x: number; y: number; z: number; /** Reach in metres. */ r: number; c: readonly [number, number, number] }
/** Paints the lights of a place. Returns how to put them out again. */
export function paintPools(l: Pool[], A: Area, floor: Mask, N = 256) {
  const C = new Float32Array(N * N * 4), sx = A.w / N, sz = A.d / N; for (const q of l) { const i0 = Math.max(1, Math.floor((q.x - q.r - A.x) / sx)), i1 = Math.min(N - 2, Math.ceil((q.x + q.r - A.x) / sx)), j0 = Math.max(1, Math.floor((q.z - q.r - A.z) / sz)), j1 = Math.min(N - 2, Math.ceil((q.z + q.r - A.z) / sz)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(A.x + (i + 0.5) * sx - q.x, A.z + (j + 0.5) * sz - q.z) / q.r; if (d >= 1) continue; const k = (1 - d * d) ** 2 / (1 + d * d * 5), o = (j * N + i) * 4; for (let n = 0; n < 3; n++) C[o + n] += q.c[n] * k; C[o + 3] += q.y * k * (q.c[0] + q.c[1] + q.c[2]) } }
  const H = new Uint16Array(N * N * 4), f = THREE.DataUtils.toHalfFloat; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const o = (j * N + i) * 4, w = C[o] + C[o + 1] + C[o + 2]; for (let n = 0; n < 3; n++) H[o + n] = f(C[o + n] / (1 + w * 0.16)); H[o + 3] = f(w > 1e-4 ? C[o + 3] / w : floor(A.x + (i + 0.5) * sx, A.z + (j + 0.5) * sz)) }
  const t = new THREE.DataTexture(H, N, N, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; pools.tex.value = t; pools.box.value.set(A.x, A.z, 1 / A.w, 1 / A.d); return () => { pools.tex.value = dark; t.dispose() }
}

// ---------- leaves: light comes through them ----------
class LeafLight extends THREE.PhysicalLightingModel {
  constructor(public through: N, public wrap: number, public shine: number) { super() }
  direct(d: any, b: any) {
    const L = d.lightDirection, back = positionViewDirection.dot(L.negate()).max(0).pow(3).mul(1.5).add(0.22), soft = (T.normalView as N).dot(L).negate().add(this.wrap).div(1 + this.wrap).clamp()
    d.reflectedLight.directDiffuse.addAssign(this.through.mul(d.lightColor).mul(back).mul(soft).mul(0.32))
    const was = d.reflectedLight.directSpecular.toVar(); super.direct(d, b); d.reflectedLight.directSpecular.assign(mix(was, d.reflectedLight.directSpecular, pal.sheen.mul(this.shine)))
  }
  indirect(b: any) { super.indirect(b); b.context.reflectedLight.indirectSpecular.mulAssign(pal.sheen.mul(this.shine)) }
}
/** A standard material whose thin parts glow when the sun is behind them. `through` is the colour of that light. */
export class LeafMaterial extends THREE.MeshStandardNodeMaterial {
  through: N = vec3(0.2, 0.3, 0.05); wrap = 0.5; /** Gloss against other leaves. */ shine = 1
  setupLightingModel() { return new LeafLight(this.through, this.wrap, this.shine) as any }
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

type Chunk = { c: THREE.Sphere; from: number; n: number; lod: number; /** The first so many are enough from afar. */ few: number; far: boolean }
type Also = { geo: THREE.BufferGeometry; /** Layers it shows on, of those below. */ on: number[]; cast?: boolean }
/** Copies of a few shapes, sorted in chunks; each chunk picks a level of detail or vanishes. Buffers change only when the seen set does. */
export class Copies {
  root = new THREE.Group(); private data: Float32Array; private chunks: Chunk[] = []; private meshes: { m: THREE.Mesh; g: THREE.InstancedBufferGeometry; a: THREE.InstancedInterleavedBuffer; n: number; twins: THREE.Mesh[]; /** What lies in the buffer, as chunk numbers with their share; `i` runs along it, `same` is how much of it still stands. */ has: Int32Array; i: number; same: number }[] = []; private key = ''
  constructor(lods: { geo: THREE.BufferGeometry; mat: THREE.Material; to: number; cast?: boolean; /** Lighter shapes that take its place for the sun's maps or the mirror. */ also?: Also[] }[], spots: Spot[], size: number, public pad = 6, /** Beyond this many metres only copies with a chance under one half are drawn; the material must have shrunk the rest away by then. */ private thin = 1e9) {
    const by = new Map<string, Spot[]>(); for (const s of spots) { const k = `${Math.floor(s.x / size)},${Math.floor(s.z / size)}`; let l = by.get(k); if (!l) by.set(k, (l = [])); l.push(s) }
    const R = lods[0].geo.boundingSphere ?? (lods[0].geo.computeBoundingSphere(), lods[0].geo.boundingSphere!), rr = R.radius + R.center.length(); this.data = new Float32Array(spots.length * 10); let i = 0
    for (const l of by.values()) {
      if (thin < 1e9) l.sort((a, b) => a.r - b.r)
      const b = new THREE.Box3(), v = new THREE.Vector3(), from = i; let big = 0
      for (const s of l) { b.expandByPoint(v.set(s.x, s.y, s.z)); big = Math.max(big, s.s); this.data.set([s.x, s.y, s.z, s.s, Math.sin(s.yaw), Math.cos(s.yaw), s.nx, s.nz, s.r, s.tint], i++ * 10) }
      const c = b.getBoundingSphere(new THREE.Sphere()); c.radius += rr * big; this.chunks.push({ c, from, n: l.length, lod: -1, few: thin < 1e9 ? l.filter((s) => s.r < 0.5).length : l.length, far: false })
    }
    this.to = lods.map((l) => l.to); const all = new THREE.Sphere().makeEmpty(); for (const q of this.chunks) all.union(q.c); all.radius += 1.5 // what stands together is left out of every picture, the sun's too, that does not reach it
    for (const l of lods) {
      const g = new THREE.InstancedBufferGeometry(); for (const k in l.geo.attributes) g.setAttribute(k, l.geo.attributes[k]); g.setIndex(l.geo.index); g.instanceCount = 0
      const a = new THREE.InstancedInterleavedBuffer(new Float32Array(spots.length * 10), 10) // no DynamicDrawUsage: three sends such a buffer anew for every picture, changed or not
      g.setAttribute('iA', new THREE.InterleavedBufferAttribute(a, 4, 0)); g.setAttribute('iB', new THREE.InterleavedBufferAttribute(a, 4, 4)); g.setAttribute('iC', new THREE.InterleavedBufferAttribute(a, 2, 8))
      const m = new THREE.Mesh(g, l.mat); g.boundingSphere = all; m.matrixAutoUpdate = false; m.castShadow = !!l.cast; m.receiveShadow = true; m.visible = false; if (lods.length > 2) m.layers.set(l === lods[0] ? NEAR : l === lods[lods.length - 1] ? FAR : MID); this.root.add(m)
      const twins = (l.also ?? []).map((t) => { const h = new THREE.InstancedBufferGeometry(); for (const k in t.geo.attributes) h.setAttribute(k, t.geo.attributes[k]); for (const k of ['iA', 'iB', 'iC']) h.setAttribute(k, g.getAttribute(k)); h.setIndex(t.geo.index); h.instanceCount = 0; const o = new THREE.Mesh(h, l.mat); h.boundingSphere = all; o.matrixAutoUpdate = false; o.castShadow = t.cast ?? true; o.receiveShadow = true; o.visible = false; o.layers.disableAll(); for (const n of t.on) o.layers.enable(n); o.userData.keep = true; this.root.add(o); return o }); this.meshes.push({ m, g, a, n: 0, twins, has: new Int32Array(this.chunks.length).fill(-1), i: 0, same: -1 })
    }
  }
  private to: number[]; private sph = new THREE.Sphere()
  update(eye: THREE.Vector3, fr: THREE.Frustum) {
    const L = this.to.length - 1; let hash = 0; for (let i = 0; i < this.chunks.length; i++) {
      const c = this.chunks[i], d = Math.max(0, c.c.center.distanceTo(eye) - c.c.radius); let l = -1
      if (d < this.to[this.to.length - 1]) { this.sph.center.copy(c.c.center); this.sph.radius = c.c.radius + this.pad; if (fr.intersectsSphere(this.sph)) { l = 0; while (l < L && d >= this.to[l] * lean.detail * (c.lod >= 0 && c.lod <= l ? 1.06 : 1)) l++; } }
      const far = d > this.thin + (c.far ? 0 : 1); if (l !== c.lod || (far !== c.far && l >= 0)) { c.lod = l; c.far = far; hash = 1 }
    }
    if (!hash && this.key) return; this.key = 'x'
    for (const m of this.meshes) { m.n = m.i = 0; m.same = -1 }
    for (let q = 0; q < this.chunks.length; q++) { const c = this.chunks[q]; if (c.lod < 0) continue; const m = this.meshes[c.lod], n = c.far ? c.few : c.n, id = q * 2 + (c.far ? 1 : 0), k = m.i++; if (m.same < 0 && m.has[k] === id) { m.n += n; continue } if (m.same < 0) m.same = m.n; m.has[k] = id; const A = m.a.array, D = this.data; for (let i = c.from * 10, e = i + n * 10, o = m.n * 10; i < e; ) A[o++] = D[i++]; m.n += n }
    for (const m of this.meshes) { m.g.instanceCount = m.n; m.m.visible = m.n > 0; for (const t of m.twins) { (t.geometry as THREE.InstancedBufferGeometry).instanceCount = m.n; t.visible = m.n > 0 } if (m.same >= 0 && m.n > m.same) { let from = m.same * 10, to = m.n * 10; for (const r of m.a.updateRanges) { from = Math.min(from, r.start); to = Math.max(to, r.start + r.count) } m.a.clearUpdateRanges(); m.a.addUpdateRange(from, to - from); m.a.needsUpdate = true } if (m.same >= 0 && m.i < m.has.length) m.has[m.i] = -1 /* what lay behind may be written over */ }
  }
  tris() { return this.meshes.reduce((s, m) => s + (m.n * (m.g.index?.count ?? 0)) / 3, 0) }
  dispose() { for (const m of this.meshes) { m.g.dispose(); for (const t of m.twins) t.geometry.dispose() } }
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
/** Layers of the nearest, middle and farthest shapes of copied things: the sun's closest shadow map draws only the first of them, its widest only the others. */
export const NEAR = 5, MID = 4, FAR = 6
/** Layers no eye ever sees: STAND for the sun's middle map and the mirror, CLOSE, MIDDLE and WIDE for one map alone. */
export const STAND = 10, CLOSE = 11, MIDDLE = 9, WIDE = 12
export const onlySmall = (o: THREE.Object3D) => o.traverse((c) => { if (!c.userData.keep) c.layers.set(SMALL) })
export const frustumOf = (c: THREE.Camera, f: THREE.Frustum, m: THREE.Matrix4) => f.setFromProjectionMatrix(m.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse), (c as any).coordinateSystem ?? THREE.WebGLCoordinateSystem)
