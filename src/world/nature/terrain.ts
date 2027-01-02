import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air, clump, fbm2, maps, meadow, pal, poolLight, turf, worldNormal, sstep, type Area, type Mask } from './kit'
import { wrap } from './stone'
import { lean } from '../../render/lean'
const { Fn, float, max, mix, normalWorldGeometry, normalize, positionWorld, positionGeometry, smoothstep, texture, uniform, vec2, vec3, vec4, varying, sin } = T
/** What lies on the ground at a place, each 0..1. `grass` scales the sward's height and thickness. */
export type Paint = { grass: number; dirt: number; moss: number; wet: number; pebble: number }
export type TerrainOpts = { area: Area; /** The rock of its steep places: `hewn` is broken in planes, the plain one lies in courses. */ rock?: 'rock' | 'hewn'; /** Metres between points. */ step?: number; height: Mask; paint?: (x: number, z: number, p: Paint) => void; /** True where there is no ground at all. */ hole?: (x: number, z: number) => boolean; /** Keeps only squares whose middle passes: two grounds cut this way fit without a gap. */ cell?: (x: number, z: number) => boolean; /** Glints of light under water: surface height. */ water?: Mask; /** Rock shows where the normal's y falls under this. */ steep?: number; /** Ground throws shadows too (dear; only for steep land without cliffs). */ cast?: boolean; /** Softer ground colour for places without blades. */ far?: boolean }
/** Ground from a height function, with the maps grass and plants stand on. */
export class Terrain {
  root = new THREE.Group(); nx: number; nz: number; step: number; area: Area; H: Float32Array; field: THREE.DataTexture; look: THREE.DataTexture; dens: Float32Array
  /** World place to map place. */ toUv: N; private opt: TerrainOpts
  constructor(o: TerrainOpts) {
    const s = (this.step = o.step ?? 0.5), a = (this.area = o.area), nx = (this.nx = Math.round(a.w / s) + 1), nz = (this.nz = Math.round(a.d / s) + 1); this.opt = o
    const H = (this.H = new Float32Array(nx * nz)), F = new Uint16Array(nx * nz * 4), L = new Uint8Array(nx * nz * 4), D = (this.dens = new Float32Array(nx * nz)), holes = new Uint8Array(nx * nz), hf = THREE.DataUtils.toHalfFloat, steep = o.steep ?? 0.72
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x = a.x + i * s, z = a.z + j * s, k = j * nx + i; H[k] = o.height(x, z); if (o.hole?.(x, z)) holes[k] = 1 }
    const at = (i: number, j: number) => H[Math.min(nz - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))], p: Paint = { grass: 1, dirt: 0, moss: 0, wet: 0, pebble: 0 }, pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = a.x + i * s, z = a.z + j * s, dx = (at(i - 1, j) - at(i + 1, j)) / (2 * s), dz = (at(i, j - 1) - at(i, j + 1)) / (2 * s), l = Math.hypot(dx, 1, dz), ny = 1 / l
      p.grass = 1; p.dirt = p.moss = p.wet = p.pebble = 0; o.paint?.(x, z, p); const g = Math.max(0, p.grass * (1 - p.dirt * 1.15) * (1 - p.pebble * 1.3) * sstep(steep - 0.1, steep + 0.12, ny)); D[k] = holes[k] ? 0 : g
      F[k * 4] = hf(H[k]); F[k * 4 + 1] = hf(dx / l); F[k * 4 + 2] = hf(dz / l); F[k * 4 + 3] = hf(D[k]); L[k * 4] = p.dirt * 255; L[k * 4 + 1] = p.moss * 255; L[k * 4 + 2] = p.wet * 255; L[k * 4 + 3] = p.pebble * 255
      pos[k * 3] = x; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = z; nor[k * 3] = dx / l; nor[k * 3 + 1] = ny; nor[k * 3 + 2] = dz / l
    }
    const tex = (d: any, type: THREE.TextureDataType) => { const t = new THREE.DataTexture(d, nx, nz, THREE.RGBAFormat, type); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t }
    this.field = tex(F, THREE.HalfFloatType); this.look = tex(L, THREE.UnsignedByteType); this.toUv = (xz: N) => xz.sub(vec2(a.x, a.z)).div(s).add(0.5).div(vec2(nx, nz))
    const mat = this.material(), P = new THREE.BufferAttribute(pos, 3), NN = new THREE.BufferAttribute(nor, 3), C = nx * nz < 4000 || lean.join >= 4 ? 4000 : lean.join > 1 ? 260 : 144
    for (let cj = 0; cj < nz - 1; cj += C) for (let ci = 0; ci < nx - 1; ci += C) {
      const ix: number[] = []; for (let j = cj; j < Math.min(cj + C, nz - 1); j++) for (let i = ci; i < Math.min(ci + C, nx - 1); i++) { const q = j * nx + i; if (holes[q] || holes[q + 1] || holes[q + nx] || holes[q + nx + 1] || (o.cell && !o.cell(a.x + (i + 0.5) * s, a.z + (j + 0.5) * s))) continue; Math.abs(H[q] - H[q + nx + 1]) < Math.abs(H[q + 1] - H[q + nx]) ? ix.push(q, q + nx, q + nx + 1, q, q + nx + 1, q + 1) : ix.push(q, q + nx, q + 1, q + 1, q + nx, q + nx + 1) }
      if (!ix.length) continue; const g = new THREE.BufferGeometry(); g.setAttribute('position', P); g.setAttribute('normal', NN); g.setIndex(ix); const b = new THREE.Box3(), v = new THREE.Vector3(); for (const q of ix) b.expandByPoint(v.fromBufferAttribute(P, q)); g.boundingBox = b; g.boundingSphere = b.getBoundingSphere(new THREE.Sphere())
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = o.cast ?? false; m.name = 'ground'; this.root.add(m)
    }
  }
  /** Ground height at a place, between the points. */
  height(x: number, z: number) { const u = Math.min(this.nx - 1.001, Math.max(0, (x - this.area.x) / this.step)), v = Math.min(this.nz - 1.001, Math.max(0, (z - this.area.z) / this.step)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.nx + i, H = this.H; return (H[k] * (1 - a) + H[k + 1] * a) * (1 - b) + (H[k + this.nx] * (1 - a) + H[k + this.nx + 1] * a) * b }
  slope(x: number, z: number, o: { x: number; z: number }) { const e = this.step; o.x = (this.height(x - e, z) - this.height(x + e, z)) / (2 * e); o.z = (this.height(x, z - e) - this.height(x, z + e)) / (2 * e); return o }
  /** How thick the sward stands here, 0 = bare. */
  grassAt(x: number, z: number) { const i = Math.round((x - this.area.x) / this.step), j = Math.round((z - this.area.z) / this.step); return i < 0 || j < 0 || i >= this.nx || j >= this.nz ? 0 : this.dens[j * this.nx + i] }
  /** Plain triangles for bodies to stand on, every `k` points. */
  solid(k = 2) {
    const nx = Math.floor((this.nx - 1) / k) + 1, nz = Math.floor((this.nz - 1) / k) + 1, p = new Float32Array(nx * nz * 3), ix: number[] = []; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const q = j * nx + i; p[q * 3] = this.area.x + i * k * this.step; p[q * 3 + 1] = this.H[j * k * this.nx + i * k]; p[q * 3 + 2] = this.area.z + j * k * this.step; if (i < nx - 1 && j < nz - 1 && !this.opt.hole?.(p[q * 3] + (k * this.step) / 2, p[q * 3 + 2] + (k * this.step) / 2)) ix.push(q, q + nx, q + nx + 1, q, q + nx + 1, q + 1) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(ix); return g
  }
  private material() {
    const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }), o = this.opt, p = positionWorld as N, n = normalize(normalWorldGeometry).toVar(), L = (texture(this.look, this.toUv(p.xz)) as N).toVar(), steep = o.steep ?? 0.72; m.name = 'terrain'
    const near = (k: Parameters<typeof wrap>[0], s: number) => { const u = p.xz.mul(s), a = texture(maps[k], u) as N, b = texture(maps[k], vec2(u.y.negate(), u.x).mul(0.31).add(0.2)) as N; return mix(a, b, 0.4).toVar() }
    const big = (texture(air.noise, p.xz.mul(0.033)) as N).toVar(), sm = (texture(air.noise, p.xz.mul(0.21)) as N).toVar(), md = meadow(p.xz).toVar(), tu = near('turf', 0.55), di = near('dirt', 0.36), pe = near('pebble', 0.3)
    const close = o.far ? float(0) : smoothstep(4, 30, T.length(T.cameraPosition.sub(p))).oneMinus().mul((texture(this.field, this.toUv(p.xz)) as N).w), g = turf(p.xz, tu.z.mul(0.42).add(sm.g.mul(0.16)).add(o.far ? 0.3 : 0.14).mul(close.mul(-0.55).add(1)), md).mul(close.mul(-0.3).add(1)).mul(o.far ? float(0.95) : clump(p.xz).mul(0.5).add(0.66))
    // From afar no blade can be told from another, but their clumps, hollows and herbs still can: three sizes of them, so wide views are not bald.
    const wide = smoothstep(28, 85, T.length(T.cameraPosition.sub(p))).toVar(), herb = (texture(air.noise, p.xz.mul(0.09).add(0.6)) as N).toVar(), tuft = (texture(air.noise, p.xz.mul(0.043)) as N).a, sward = mix(float(1), smoothstep(0.32, 0.68, herb.b.mul(0.5).add(tuft.mul(0.5))).mul(0.55).add(0.66), wide), lawn = mix(g, g.mul(vec3(0.72, 0.84, 0.78)), smoothstep(0.52, 0.66, herb.r.mul(0.6).add(big.b.mul(0.4))).mul(wide).mul(0.8)).mul(sward)
    const dirt = mix(pal.dirtLo, pal.dirtHi, di.z.mul(0.8).add(sm.r.mul(0.3))), peb = mix(pal.rockLo.mul(0.8), pal.rockHi.mul(pal.glow.mul(-0.63).add(0.85)), pe.z).mul(mix(vec3(1), vec3(1.05, 0.95, 0.78), big.g)), st = wrap(o.rock ?? 'rock', p, n, o.rock === 'hewn' ? 0.1 : 0.3).toVar()
    const edge = (a: N, h: N) => smoothstep(0.36, 0.64, a.add(h.sub(0.5).mul(0.5))), wd = edge(L.x, di.z.mul(0.6).add(sm.b.mul(0.5))).toVar(), wp = edge(L.w, pe.z.mul(0.7).add(0.15)).toVar(), wr = smoothstep(steep + 0.07, steep - 0.07, n.y.add(st.w.sub(0.5).mul(0.22)).add(sm.g.sub(0.5).mul(0.2))).toVar()
    const moss = mix(pal.moss.mul(0.6), pal.mossHi, tu.z), wm = smoothstep(0.35, 0.65, L.y.add(tu.z.sub(0.5).mul(0.5)))
    let rock = mix(pal.rockLo, pal.rockHi, smoothstep(0.02, 1.0, st.w)) as N; rock = mix(rock, pal.rockTint.mul(st.w.add(0.3)), big.b.mul(0.5)); rock = mix(rock, moss, smoothstep(0.55, 0.75, n.y.mul(0.8).add(sm.b.mul(0.4))))
    const wet = L.z.max(pal.wet).toVar(), rough = mix(float(0.95), pal.glow.mul(0.2).add(0.36), smoothstep(0.45, 1, wet)) // under a hard moon a wet bank would blind
    let c = mix(mix(mix(mix(lawn, moss, wm.mul(0.8)), dirt, wd), peb, wp), rock, wr).mul(mix(float(1), pal.glow.mul(-0.14).add(0.42), wet)) as N
    const d = (s: N, k: number) => vec3(s.x.sub(0.5), 0, s.y.sub(0.5).negate()).mul(k), flat = n.add(mix(mix(d(tu, 1.3), d(di, 1.5), wd), d(pe, 1.9), wp))
    m.colorNode = c; m.emissiveNode = c.mul(poolLight(p)); m.roughnessNode = rough; m.normalNode = worldNormal(normalize(mix(flat, st.xyz, wr))); return m
  }
  /** Where blades grow densest in a box, for skipping bare tiles. */
  peak(x: number, z: number, w: number) { let b = 0, lo = 1e9, hi = -1e9; const s = this.step, i0 = Math.max(0, Math.floor((x - this.area.x) / s)), i1 = Math.min(this.nx - 1, Math.ceil((x + w - this.area.x) / s)), j0 = Math.max(0, Math.floor((z - this.area.z) / s)), j1 = Math.min(this.nz - 1, Math.ceil((z + w - this.area.z) / s)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const k = j * this.nx + i; b = Math.max(b, this.dens[k]); lo = Math.min(lo, this.H[k]); hi = Math.max(hi, this.H[k]) } return { b, lo, hi } }
  dispose() { this.field.dispose(); this.look.dispose(); this.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()) }
}
