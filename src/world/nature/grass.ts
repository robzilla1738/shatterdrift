import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air, LeafMaterial, meadow, pal, poolLight, rng, turf, worldNormal, type Level } from './kit'
import { gust, sway } from '../../render/air'
import { bendAt } from './bend'
import { lean } from '../../render/lean'
import type { Terrain } from './terrain'
const { Fn, attribute, cameraPosition, renderGroup, cos, cross, float, fract, instanceIndex, int, mix, normalize, positionGeometry, sin, smoothstep, step, texture, uniform, uniformArray, uint, vec2, vec3, varying, length } = T
const TILE = 6, HALF = TILE / 2, MOST = 960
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
type Ring = { mesh: THREE.Mesh; g: THREE.InstancedBufferGeometry; k: number; to: number; tile: number; n: number; tris: number; at: number[] }
const mine = (k: string): N => (uniform(0) as N).onObjectUpdate(({ object }: any) => object.userData[k])
export type GrassOpts = { /** Height of the sward in metres. */ height?: number; density?: number; /** Distance it reaches. */ far?: number }
/** A living sward over a Terrain. Six draws of one material: rings of tufts on the same spots, each only as dense and as finely cut as its nearest blade needs, so nothing pops and little is drawn in vain. */
export class Grass {
  root = new THREE.Group(); private rings: Ring[] = []; private peaks: Float32Array; private gw: number; private gd: number; private box = new THREE.Box3();
  constructor(private land: Terrain, q: Level, o: GrassOpts = {}) {
    const dens = q.grass * (o.density ?? 1), far = o.far ?? q.grassFar, tall = o.height ?? 0.52, A = land.area; this.gw = Math.ceil(A.w / TILE); this.gd = Math.ceil(A.d / TILE); this.peaks = new Float32Array(this.gw * this.gd * 3)
    for (let j = 0; j < this.gd; j++) for (let i = 0; i < this.gw; i++) { const p = land.peak(A.x + i * TILE, A.z + j * TILE, TILE), k = (j * this.gw + i) * 3; this.peaks[k] = p.b; this.peaks[k + 1] = p.lo; this.peaks[k + 2] = p.hi }
    const near = 34 * dens, mid = 13 * dens, low = 4.2 * dens, a = Math.min(7.5, far * 0.3), b = Math.min(26, far * 0.5), ss = (x: number, y: number, v: number) => { const t = Math.min(1, Math.max(0, (v - x) / (y - x))); return t * t * (3 - 2 * t) }, c = b * 1.75, e = c * 1.6
    // the same sum as in the shader: tufts a square metre at a distance
    const keep = (d: number) => (near + (mid - near) * ss(a * 0.35, a * 0.92, d)) * (1 - ss(a, b * 0.95, d)) + low * (1 - 0.34 * ss(c, e, d)) * ss(a, b * 0.95, d)
    const mat = this.material({ near, mid, low, a, b, c, e, far, tall }); let from = 0
    const ball = new THREE.Box3(new THREE.Vector3(A.x, this.peaks.reduce((q, v, i) => (i % 3 === 1 && this.peaks[i - 1] >= 0.05 ? Math.min(q, v) : q), 1e3) - 1, A.z), new THREE.Vector3(A.x + A.w, this.peaks.reduce((q, v, i) => (i % 3 === 2 && this.peaks[i - 2] >= 0.05 ? Math.max(q, v) : q), -1e3) + 2, A.z + A.d)).getBoundingSphere(new THREE.Sphere())
    const add = (blades: number, segs: number, w: number, to: number, tile: number, seed: number, flat: number) => {
      if (to <= from) return; const g = tuft(blades, segs, w, seed), k = Math.ceil(keep(from) * tile * tile), m = new THREE.Mesh(g, mat), u = m.userData; u.k = k; u.at = 0; u.tile = tile; u.flat = flat; m.name = 'grass'; g.boundingSphere = ball; m.matrixAutoUpdate = false; m.receiveShadow = true; m.renderOrder = -1; this.root.add(m); this.rings.push({ mesh: m, g, k, to, tile, n: 0, tris: g.index!.count / 3, at: [] }); from = to
    }
    // a small plot gets by with half the draws
    const small = Math.max(land.area.w, land.area.d) < 30; if (small && lean.join >= 4) { add(6, 1, 0.06, far, HALF, 7, 0.8); return }
    if (small || lean.join >= 4) { add(8, 2, 0.0195, a, HALF, 5, 0.3); add(7, 2, 0.03, b * 0.86, HALF, 6, 0.6); add(6, 1, 0.075, far, HALF, 7, 0.9); return }
    add(8, 3, 0.0195, a * 0.56, HALF, 5, 0.3); add(8, 2, 0.0195, a, HALF, 5, 0.3); add(7, 2, 0.03, a + (b - a) * 0.36, HALF, 6, 0.6); add(7, 2, 0.03, b * 0.86, HALF, 6, 0.6); add(6, 1, 0.075, Math.min(c, far), HALF, 7, 0.9); add(6, 1, 0.075, far, TILE, 7, 0.9)
  }
  private tiles = Array.from({ length: MOST }, () => new THREE.Vector4())
  private material(d: { near: number; mid: number; low: number; a: number; b: number; c: number; e: number; far: number; tall: number }) {
    const tiles = uniformArray(this.tiles).setGroup(renderGroup) as N, K = mine('k').toInt() as N, AT = mine('at').toInt() as N, SIZE = mine('tile') as N, flat = mine('flat') as N
    const m = new LeafMaterial({ side: THREE.DoubleSide, roughness: 0.62, metalness: 0 }), ba = attribute('ba', 'vec4') as N, bo = attribute('bo', 'vec2') as N; m.name = 'grass'
    const vCol = T.property('vec3', 'gCol') as N, vN = T.property('vec3', 'gN') as N
    const col = varying(vec3(0), 'vGrassCol') as N, nor = varying(vec3(0, 1, 0), 'vGrassNor') as N, thr = varying(vec3(0), 'vGrassThr') as N, lit = varying(vec3(0), 'vGrassLit') as N
    m.positionNode = Fn(() => {
      const no = int(instanceIndex).toVar(), i = no.mod(K).toVar(), tile = tiles.element(no.div(K).add(AT)).toVar(), fi = float(i).add(1)
      // Evenly strewn points; any first part of the list is even too, which is how the far rings thin out.
      const r2 = fract(vec2(fi.mul(0.7548776662), fi.mul(0.5698402909)).add(tile.zw)).toVar(), h1 = fract(sin(fi.mul(12.9898).add(tile.z.mul(78.233))).mul(43758.547)).toVar(), h2 = fract(h1.mul(57.31).add(r2.x.mul(13.7))).toVar()
      const xz = tile.xy.add(r2.mul(SIZE)).toVar(), f = (texture(this.land.field, this.land.toUv(xz)).level(0) as N).toVar(), gn = vec3(f.y, float(1).sub(f.y.mul(f.y)).sub(f.z.mul(f.z)).max(0.05).sqrt(), f.z).toVar()
      const eye = cameraPosition.xz.sub(xz).toVar(), dist = length(vec3(eye.x, cameraPosition.y.sub(f.x), eye.y)).toVar()
      const keep = mix(mix(float(d.near), float(d.mid), smoothstep(d.a * 0.35, d.a * 0.92, dist)), float(d.low).mul(smoothstep(d.c, d.e, dist).mul(-0.34).add(1)), smoothstep(d.a, d.b * 0.95, dist)).toVar(), rank = fi.div(SIZE.mul(SIZE))
      const on = smoothstep(0, 0.12, keep.sub(rank).div(keep)).mul(smoothstep(d.far, d.far * 0.8, dist)).mul(smoothstep(0.0, 0.18, f.w.sub(h2.mul(0.55)))).toVar()
      const md = meadow(xz).toVar(), nz = (texture(air.noise, xz.mul(0.07)).level(0) as N).toVar(), lump = smoothstep(0.28, 0.76, nz.b.mul(0.55).add(nz.g.mul(0.45))).toVar(), hi = float(d.tall).mul(h1.mul(0.55).add(0.55)).mul(lump.mul(0.85).add(0.58)).mul(f.w.mul(0.5).add(0.5)).mul(md.y.mul(0.25).add(0.9)).mul(on).toVar()
      // nothing tall between the lens and the fight
      hi.assign(hi.min(mix(cameraPosition.y.sub(f.x).mul(0.75).sub(0.1).max(0.1), float(3), smoothstep(0.7, 3.4, length(eye)))))
      const ang = ba.z.add(h1.mul(6.283)).toVar(), dir = vec2(cos(ang), sin(ang)).toVar(), t = ba.x, hh = hi.mul(positionGeometry.z).toVar(), lean = ba.w.mul(h2.mul(0.7).add(0.65)).toVar(), wide = mix(float(1), float(1.5), smoothstep(d.a, d.b, dist)).mul(keep.div(d.near).oneMinus().mul(0.5).add(1)).mul(smoothstep(d.c, d.e, dist).mul(0.42).add(1))
      const comb = vec2(nz.r.sub(0.5), nz.a.sub(0.5)).mul(2.2).add(air.windDir.mul(air.wind.sub(1.3).max(0).mul(0.42).add(0.22))), out = dir.mul(lean).add(comb).mul(t.mul(t)).mul(hh), up = t.mul(hh).mul(t.mul(t).mul(lean).mul(-0.42).add(1))
      const view = normalize(eye).toVar(), side = normalize(mix(vec2(dir.y.negate(), dir.x), vec2(view.y.negate(), view.x).mul(T.sign(dir.y.negate().mul(view.y.negate()).add(dir.x.mul(view.x)).add(1e-4))), flat)), ww = positionGeometry.x.mul(wide).mul(smoothstep(0.02, 0.34, hh).mul(0.75).add(0.25)).mul(on)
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
    const A = this.land.area, R = this.rings, last = R.length - 1, far = R[last].to, near = R[last].tile === TILE ? R[last - 1].to : far, B = this.box; for (const r of R) r.n = 0
    const i0 = Math.max(0, Math.floor((eye.x - far - A.x) / TILE)), i1 = Math.min(this.gw - 1, Math.floor((eye.x + far - A.x) / TILE)), j0 = Math.max(0, Math.floor((eye.z - far - A.z) / TILE)), j1 = Math.min(this.gd - 1, Math.floor((eye.z + far - A.z) / TILE))
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const k = (j * this.gw + i) * 3; if (this.peaks[k] < 0.05) continue; const x = A.x + i * TILE, z = A.z + j * TILE, lo = this.peaks[k + 1], hi = this.peaks[k + 2], dy = Math.max(lo - eye.y, 0, eye.y - hi - 0.5), dx = Math.max(x - eye.x, 0, eye.x - x - TILE), dz = Math.max(z - eye.z, 0, eye.z - z - TILE), d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > far) continue
      B.min.set(x - 0.4, lo - 0.2, z - 0.4); B.max.set(x + TILE + 0.4, hi + 0.9, z + TILE + 0.4); if (!fr.intersectsBox(B)) continue
      if (d >= near) { this.put(R[last], x, z); continue }
      for (let c = 0; c < 4; c++) { // near by, quarter by quarter
        const X = x + (c & 1) * HALF, Z = z + (c >> 1) * HALF, ex = Math.max(X - eye.x, 0, eye.x - X - HALF), ez = Math.max(Z - eye.z, 0, eye.z - Z - HALF), e = Math.sqrt(ex * ex + dy * dy + ez * ez); B.min.x = X - 0.4; B.min.z = Z - 0.4; B.max.x = X + HALF + 0.4; B.max.z = Z + HALF + 0.4; if (e > far || !fr.intersectsBox(B)) continue
        let r = 0; while (r < last && (e >= R[r].to || R[r].tile === TILE)) r++; if (R[r].tile === TILE) r--; this.put(R[r], X, Z)
      }
    }
    // all rings read one list of tiles, each from its own place on
    let at = 0; for (const r of R) { const n = Math.min(r.n, MOST - at), T = r.at, u = r.mesh.userData; u.at = at; u.k = Math.ceil(r.k * lean.grass); for (let q = 0; q < n; q++) { const x = T[q * 2], z = T[q * 2 + 1], i = Math.round((x - A.x) / HALF), j = Math.round((z - A.z) / HALF), a = Math.sin(i * 127.1 + j * 311.7) * 43758.5, b = Math.sin(i * 269.5 + j * 183.3) * 43758.5; this.tiles[at + q].set(x, z, a - Math.floor(a), b - Math.floor(b)) } at += n; r.n = n; r.g.instanceCount = n * u.k; r.mesh.visible = n > 0 }
  }
  private put(r: Ring, x: number, z: number) { r.at[r.n * 2] = x; r.at[r.n * 2 + 1] = z; r.n++ }
  tris() { return this.rings.reduce((s, r) => s + r.n * r.k * r.tris, 0) }
  dispose() { for (const r of this.rings) r.g.dispose() }
}
