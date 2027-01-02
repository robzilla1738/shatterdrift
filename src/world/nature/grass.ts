import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air, LeafMaterial, meadow, pal, poolLight, rng, turf, worldNormal, type Level } from './kit'
import { gust, sway } from '../../render/air'
import { bendAt } from './bend'
import type { Terrain } from './terrain'
const { Fn, attribute, cameraPosition, cos, cross, float, fract, instanceIndex, int, mix, normalize, positionGeometry, sin, smoothstep, step, texture, uniform, uniformArray, uint, vec2, vec3, varying, length } = T
const TILE = 6
/** One tuft: blades fanned about a point. position = (side, up, out) before turning; `ba` = (along, chance, angle, lean). */
function tuft(blades: number, segs: number, width: number, seed: number) {
  const r = rng(seed), p: number[] = [], b: number[] = [], o: number[] = [], ix: number[] = []
  for (let k = 0; k < blades; k++) {
    const a = (k / blades) * 6.283 + r() * 1.1, rad = 0.16 * Math.sqrt(r()), ra = r() * 6.283, ln = 0.15 + r() ** 1.5 * 0.95, h = 0.5 + r() * 0.62, c = r(), at = p.length / 3, w = width * (0.75 + r() * 0.5)
    for (let s = 0; s <= segs; s++) { const t = s / segs, ww = (w * (1 - t ** 1.6) * (0.75 + 0.5 * Math.min(1, t * 3))) / 2; for (const q of s === segs ? [0] : [-1, 1]) { p.push(q * ww, t, h); b.push(t, c, a, ln); o.push(Math.cos(ra) * rad, Math.sin(ra) * rad) } }
    for (let s = 0; s < segs - 1; s++) { const i = at + s * 2; ix.push(i, i + 1, i + 3, i, i + 3, i + 2) } const i = at + (segs - 1) * 2; ix.push(i, i + 1, i + 2)
  }
  const g = new THREE.InstancedBufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(p, 3)); g.setAttribute('ba', f(b, 4)); g.setAttribute('bo', f(o, 2)); g.setIndex(ix); g.instanceCount = 0; return g
}
type Ring = { mesh: THREE.Mesh; g: THREE.InstancedBufferGeometry; tiles: THREE.Vector4[]; k: number; to: number; max: number; n: number; tris: number }
export type GrassOpts = { /** Height of the sward in metres. */ height?: number; density?: number; /** Distance it reaches. */ far?: number }
/** A living sward over a Terrain. Whole field is three draws: near, middle and far tufts on the same spots, so nothing pops. */
export class Grass {
  root = new THREE.Group(); private rings: Ring[] = []; private peaks: Float32Array; private gw: number; private gd: number; private box = new THREE.Box3(); private order: { d: number; x: number; z: number }[] = []
  constructor(private land: Terrain, q: Level, o: GrassOpts = {}) {
    const dens = q.grass * (o.density ?? 1), far = o.far ?? q.grassFar, tall = o.height ?? 0.52, A = land.area; this.gw = Math.ceil(A.w / TILE); this.gd = Math.ceil(A.d / TILE); this.peaks = new Float32Array(this.gw * this.gd * 3)
    for (let j = 0; j < this.gd; j++) for (let i = 0; i < this.gw; i++) { const p = land.peak(A.x + i * TILE, A.z + j * TILE, TILE), k = (j * this.gw + i) * 3; this.peaks[k] = p.b; this.peaks[k + 1] = p.lo; this.peaks[k + 2] = p.hi }
    const near = 34 * dens, mid = 13 * dens, low = 4.2 * dens, a = Math.min(7.5, far * 0.3), b = Math.min(26, far * 0.5)
    const add = (blades: number, segs: number, w: number, per: number, to: number, max: number, lod: number) => {
      const g = tuft(blades, segs, w, 5 + lod), k = Math.round(per * TILE * TILE), tiles = Array.from({ length: max }, () => new THREE.Vector4()), u = uniformArray(tiles) as N, m = new THREE.Mesh(g, this.material(u, k, lod, { near, mid, low, a, b, far, tall })); m.frustumCulled = false; m.receiveShadow = true; m.renderOrder = -1; this.root.add(m); this.rings.push({ mesh: m, g, tiles, k, to, max, n: 0, tris: g.index!.count / 3 })
    }
    add(8, 3, 0.0195, near, a, 48, 0); add(7, 2, 0.03, mid, b, 110, 1); add(6, 1, 0.075, low, far, 240, 2)
  }
  private material(tiles: N, K: number, lod: number, d: { near: number; mid: number; low: number; a: number; b: number; far: number; tall: number }) {
    const m = new LeafMaterial({ side: THREE.DoubleSide, roughness: 0.62, metalness: 0 }), ba = attribute('ba', 'vec4') as N, bo = attribute('bo', 'vec2') as N; m.name = 'grass' + lod
    const vCol = T.property('vec3', 'gCol') as N, vN = T.property('vec3', 'gN') as N
    const col = varying(vec3(0), 'vGrassCol') as N, nor = varying(vec3(0, 1, 0), 'vGrassNor') as N, thr = varying(vec3(0), 'vGrassThr') as N, lit = varying(vec3(0), 'vGrassLit') as N
    m.positionNode = Fn(() => {
      const i = instanceIndex.mod(uint(K)).toVar(), tile = tiles.element(instanceIndex.div(uint(K))).toVar(), fi = float(i).add(1)
      // Evenly strewn points; any first part of the list is even too, which is how the far rings thin out.
      const r2 = fract(vec2(fi.mul(0.7548776662), fi.mul(0.5698402909)).add(tile.zw)).toVar(), h1 = fract(sin(fi.mul(12.9898).add(tile.z.mul(78.233))).mul(43758.547)).toVar(), h2 = fract(h1.mul(57.31).add(r2.x.mul(13.7))).toVar()
      const xz = tile.xy.add(r2.mul(TILE)).toVar(), f = (texture(this.land.field, this.land.toUv(xz)).level(0) as N).toVar(), gn = vec3(f.y, float(1).sub(f.y.mul(f.y)).sub(f.z.mul(f.z)).max(0.05).sqrt(), f.z).toVar()
      const eye = cameraPosition.xz.sub(xz).toVar(), dist = length(vec3(eye.x, cameraPosition.y.sub(f.x), eye.y)).toVar()
      const keep = mix(mix(float(d.near), float(d.mid), smoothstep(d.a * 0.35, d.a * 0.92, dist)), float(d.low), smoothstep(d.a, d.b * 0.95, dist)).toVar(), rank = fi.div(TILE * TILE)
      const on = smoothstep(0, 0.12, keep.sub(rank).div(keep)).mul(smoothstep(d.far, d.far * 0.8, dist)).mul(smoothstep(0.0, 0.18, f.w.sub(h2.mul(0.55)))).toVar()
      const md = meadow(xz).toVar(), nz = (texture(air.noise, xz.mul(0.07)).level(0) as N).toVar(), lump = smoothstep(0.28, 0.76, nz.b.mul(0.55).add(nz.g.mul(0.45))).toVar(), hi = float(d.tall).mul(h1.mul(0.55).add(0.55)).mul(lump.mul(0.85).add(0.58)).mul(f.w.mul(0.5).add(0.5)).mul(md.y.mul(0.25).add(0.9)).mul(on).toVar()
      // nothing tall between the lens and the fight
      hi.assign(hi.min(mix(cameraPosition.y.sub(f.x).mul(0.75).sub(0.1).max(0.1), float(3), smoothstep(0.7, 3.4, length(eye)))))
      const ang = ba.z.add(h1.mul(6.283)).toVar(), dir = vec2(cos(ang), sin(ang)).toVar(), t = ba.x, hh = hi.mul(positionGeometry.z).toVar(), lean = ba.w.mul(h2.mul(0.7).add(0.65)).toVar(), wide = mix(float(1), float(1.5), smoothstep(d.a, d.b, dist)).mul(keep.div(d.near).oneMinus().mul(0.5).add(1))
      const comb = vec2(nz.r.sub(0.5), nz.a.sub(0.5)).mul(2.2).add(air.windDir.mul(air.wind.sub(1.3).max(0).mul(0.42).add(0.22))), out = dir.mul(lean).add(comb).mul(t.mul(t)).mul(hh), up = t.mul(hh).mul(t.mul(t).mul(lean).mul(-0.42).add(1))
      const view = normalize(eye).toVar(), side = normalize(mix(vec2(dir.y.negate(), dir.x), vec2(view.y.negate(), view.x).mul(T.sign(dir.y.negate().mul(view.y.negate()).add(dir.x.mul(view.x)).add(1e-4))), lod === 2 ? 0.9 : lod === 1 ? 0.6 : 0.3)), ww = positionGeometry.x.mul(wide).mul(smoothstep(0.02, 0.34, hh).mul(0.75).add(0.25)).mul(on)
      const base = vec3(xz.x.add(bo.x), f.x.sub(0.015).sub(bo.x.mul(f.y).add(bo.y.mul(f.z)).div(gn.y)), xz.y.add(bo.y)).toVar(), q = vec3(out.x.add(side.x.mul(ww)), up, out.y.add(side.y.mul(ww))).toVar()
      const g = gust(base).toVar(), b = bendAt(xz).toVar(), down = b.z.mul(t).mul(0.72)
      q.y.mulAssign(down.oneMinus()); q.xz.addAssign(b.xy.mul(t.mul(hh).mul(1.0))); q.addAssign(sway(base, t.mul(t).mul(hh).mul(1.25)).mul(b.z.oneMinus()))
      const shine = g.mul(0.5).mul(air.wind.clamp(0, 2.6)).mul(t), tt = t.mul(0.94).add(h2.sub(0.5).mul(0.2).mul(t))
      const straw = smoothstep(0.80, 0.9, fract(ba.y.mul(7.3).add(h1.mul(3.1)))).mul(md.x.mul(0.6).add(0.3)).mul(t), c = mix(turf(xz, tt, md), pal.dry.mul(0.9), straw).mul(ba.y.mul(0.5).add(0.72)).mul(lump.mul(0.62).add(0.62)).mul(shine.mul(0.45).add(1)); col.assign(mix(c, turf(xz, float(0.34), md), smoothstep(d.far * 0.35, d.far, dist).mul(0.4)).mul(mix(mix(mix(float(0.62), float(0.2), smoothstep(0.1, 0.42, hh)), float(1), smoothstep(0, 0.85, t)), float(0.9), smoothstep(d.b * 0.5, d.far * 0.8, dist)).mul(b.z.mul(-0.2).add(1))))
      nor.assign(gn.mul(1.0).add(vec3(dir.x, 0, dir.y).mul(t.mul(0.5))).add(vec3(side.x, 0, side.y).mul(T.sign(positionGeometry.x).mul(0.22)))); thr.assign(vec3(t, g, on)); lit.assign(poolLight(base.add(q), true)); return base.add(q)
    })() as N
    m.colorNode = col; m.emissiveNode = col.mul(lit); m.normalNode = worldNormal(normalize(nor)); m.through = mix(pal.tip, pal.lush.mul(2), 0.25).mul(thr.x).mul(1.5); m.wrap = 0.7; m.roughnessNode = mix(float(0.9), float(0.66), thr.x); return m
  }
  update(eye: THREE.Vector3, fr: THREE.Frustum) {
    const A = this.land.area, R = this.rings, far = R[2].to; for (const r of R) r.n = 0; this.order.length = 0
    const i0 = Math.max(0, Math.floor((eye.x - far - A.x) / TILE)), i1 = Math.min(this.gw - 1, Math.floor((eye.x + far - A.x) / TILE)), j0 = Math.max(0, Math.floor((eye.z - far - A.z) / TILE)), j1 = Math.min(this.gd - 1, Math.floor((eye.z + far - A.z) / TILE))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = (j * this.gw + i) * 3; if (this.peaks[k] < 0.05) continue; const x = A.x + i * TILE, z = A.z + j * TILE, dx = Math.max(x - eye.x, 0, eye.x - x - TILE), dz = Math.max(z - eye.z, 0, eye.z - z - TILE), dy = Math.max(this.peaks[k + 1] - eye.y, 0, eye.y - this.peaks[k + 2] - 0.5), d = Math.hypot(dx, dy, dz); if (d > far) continue
      this.box.min.set(x - 0.4, this.peaks[k + 1] - 0.2, z - 0.4); this.box.max.set(x + TILE + 0.4, this.peaks[k + 2] + 0.9, z + TILE + 0.4); if (!fr.intersectsBox(this.box)) continue
      const r = d < R[0].to && R[0].n < R[0].max ? R[0] : d < R[1].to && R[1].n < R[1].max ? R[1] : R[2]; if (r.n >= r.max) continue
      const a = Math.sin(i * 127.1 + j * 311.7) * 43758.5, b = Math.sin(i * 269.5 + j * 183.3) * 43758.5; r.tiles[r.n++].set(x, z, a - Math.floor(a), b - Math.floor(b))
    }
    for (const r of R) { r.g.instanceCount = r.n * r.k; r.mesh.visible = r.n > 0 }
  }
  tris() { return this.rings.reduce((s, r) => s + r.n * r.k * r.tris, 0) }
  dispose() { for (const r of this.rings) r.g.dispose() }
}
