import * as THREE from 'three/webgpu'
import type { Quality } from '../../core/types'
import { Copies, LEVELS, SMALL, Spot, frustumOf, onlySmall, loadKit, rng, stones, type Area, type Level, type Mask } from './kit'
import { fine, stoneMaterial, type StoneOpts } from './stone'
import { Terrain, type TerrainOpts } from './terrain'
import { Grass, type GrassOpts } from './grass'
import { tickBend } from './bend'
import { plants, type PlantKind } from './plants'
import { firs, FIR_H } from './firs'
import { cliffSpots, titanBone, type BoneOpts, type CliffOpts } from './cliff'
import { makeWater, type WaterOpts } from './water'
import { birds, crystalBoulder, mistCards, motes, type MoteKind } from './drift'
export { press, blast } from './bend'
export { pal, fbm2, noise2, pathDist, sstep, lerp, rng, Spot, LEVELS } from './kit'
export type { Area, Mask } from './kit'
export type { PlantKind } from './plants'
export { brook } from './water'
export { boneMaterial } from './cliff'
export { stoneMaterial, Terrain, Grass }

type Live = { update?(eye: THREE.Vector3, fr: THREE.Frustum, t: number, dt: number): void; tris?(): number; dispose?(): void }
/** The landscape kit. `const n = await makeNature('high')`, call its makers, add `n.root` to the scene and run `n.update` each frame. */
export class Nature {
  root = new THREE.Group(); q: Level; land!: Terrain; private live: Live[] = []; private fr = new THREE.Frustum(); private m = new THREE.Matrix4(); private eye = new THREE.Vector3()
  private solids: { g: THREE.BufferGeometry; m: THREE.Matrix4; surf: number }[] = []; private mats = new Map<string, THREE.Material>()
  constructor(public quality: Quality) { this.q = LEVELS[quality]; fine.triplanar = this.q.triplanar }
  own<L extends Live & { root: THREE.Object3D }>(l: L) { this.live.push(l); this.root.add(l.root); return l }
  /** Ground from a height function. The first is the one everything stands on. */
  terrain(o: TerrainOpts, solid = true) { const t = new Terrain(o); this.root.add(t.root); this.land ??= t; if (solid) this.solids.push({ g: t.solid(), m: new THREE.Matrix4(), surf: 0 }); this.live.push(t as Live); return t }
  grass(o: GrassOpts = {}, land = this.land) { const g = this.own(new Grass(land, this.q, o)); onlySmall(g.root); return g }
  stone(o: StoneOpts = {}) { const k = JSON.stringify(o); if (o.carve) return stoneMaterial(o); let m = this.mats.get(k); if (!m) this.mats.set(k, (m = stoneMaterial(o))); return m }
  /** Stones of one shape at given spots. Names: col0-4, outcrop0-2, boulder0-3, slab0-2, shard0-1, stone0-2, crag0-1, scan0-3, tooth0-2. */
  rocks(name: string, spots: Spot[], o: StoneOpts & { solid?: boolean } = {}) {
    const { solid = !name.startsWith('stone'), ...look } = o, k = stones[name], mat = this.stone({ copies: true, ...look }), R = this.q.rockNear
    if (solid) for (const s of spots) { const m = new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, s.yaw, 0)), new THREE.Vector3(s.s, s.s, s.s)); this.solids.push({ g: k[2].geo, m, surf: 1 }) }
    return this.own(new Copies([{ geo: k[0].geo, mat, to: R, cast: true }, { geo: k[1].geo, mat, to: R * 3, cast: true }, { geo: k[2].geo, mat, to: 1e4, cast: true }], spots, 14, 14))
  }
  /** Strews a kind over an area: `density` per square metre where the mask is 1. Plants keep to ground that bears grass unless `bare`. */
  scatter(kind: PlantKind | 'fir', mask: Mask, density: number, area: Area = this.land.area, o: { size?: [number, number]; seed?: number; bare?: boolean; gap?: number; clump?: number } = {}) { const s = this.spots(mask, density * (kind === 'fir' ? 1 : this.q.plants), area, { ...o, lean: kind === 'fir' ? 0 : 0.6, sink: kind === 'fir' ? 0.1 : 0.01, bare: o.bare ?? kind === 'fir' }); return this.plant(kind, s) }
  /** The same at given spots. */
  plant(kind: PlantKind | 'fir', spots: Spot[]) { if (kind === 'fir') { for (const s of spots) this.addSolid(this.post, new THREE.Matrix4().compose(new THREE.Vector3(s.x, s.y, s.z), new THREE.Quaternion(), new THREE.Vector3(s.s, s.s, s.s)), 2); return this.own(firs(spots, this.q)) } const p = this.own(plants(kind, spots, this.q)); if (kind !== 'shrub') onlySmall(p.root); return p }
  private post = new THREE.CylinderGeometry(0.16, 0.26, FIR_H * 0.5, 6, 1, true).translate(0, FIR_H * 0.25, 0)
  /** Spots by chance: even first, then thinned by the mask. */
  spots(mask: Mask, density: number, A: Area = this.land.area, o: { size?: [number, number]; seed?: number; bare?: boolean; gap?: number; lean?: number; sink?: number; clump?: number } = {}) {
    const r = rng(o.seed ?? Math.round(density * 977 + A.x * 3 + A.z)), out: Spot[] = [], [lo, hi] = o.size ?? [0.8, 1.2], sl = { x: 0, z: 0 }, gap = o.gap ?? 0, grid = new Map<string, Spot[]>(), n = Math.round(density * A.w * A.d)
    for (let i = 0; i < n; i++) {
      const x = A.x + r() * A.w, z = A.z + r() * A.d, k = mask(x, z), a = r(), b = r(), c = r(), d = r(), e = r(); if (a >= k || (!o.bare && this.land.grassAt(x, z) < 0.3)) continue
      if (gap) { const gx = Math.floor(x / gap), gz = Math.floor(z / gap); let hit = false; for (let u = -1; u <= 1 && !hit; u++) for (let v = -1; v <= 1 && !hit; v++) for (const s of grid.get(`${gx + u},${gz + v}`) ?? []) if (Math.hypot(s.x - x, s.z - z) < gap) hit = true; if (hit) continue; const key = `${gx},${gz}`; (grid.get(key) ?? (grid.set(key, []), grid.get(key)!)).push({ x, z } as Spot) }
      this.land.slope(x, z, sl); const q = o.lean ?? 0.6; out.push(new Spot(x, this.land.height(x, z) - (o.sink ?? 0.01), z, lo + (hi - lo) * b * (0.6 + 0.4 * k), c * 6.283, sl.x * q, sl.z * q, d, e))
    } return out
  }
  rock(name: string, x: number, z: number, size = 1, yaw = 0, sink = 0.15, o: StoneOpts & { solid?: boolean } = {}) { return this.rocks(name, [new Spot(x, this.land.height(x, z) - sink * size, z, size, yaw)], o) }
  /** A rock face along a lip (the drop on the right hand of the walk), stepped, with turfed ledges and hanging ivy. */
  cliff(path: readonly { x: number; z: number }[], o: CliffOpts = {}) {
    const c = cliffSpots(path, o, o.top ?? ((x, z) => this.land.height(x, z))), look = { moss: o.moss ?? 0.62, wet: o.wet ?? 0, solid: o.solid ?? true }, root = new THREE.Group(), all = c.blocks.map((b, i) => (b.length ? this.rocks(`col${i}`, b, look) : null)), dress = o.dress ?? 0.7, r = rng(o.seed ?? 8)
    for (const a of all) if (a) root.add(a.root); this.root.add(root); const pick = (l: Spot[], k: number) => l.filter(() => r() < k)
    if (dress) { const e = pick(c.ledge, dress); this.plant('seed', e.filter((_, i) => i % 2 === 0)); this.plant('herb', e.map((s) => new Spot(s.x, s.y, s.z, s.s * 1.5, s.yaw, 0, 0, s.r, s.tint))); this.plant('heather', e.filter((_, i) => i % 5 === 1)); this.plant('ivy', pick(c.hang, dress * 0.6)) } return { root, ...c }
  }
  /** A carved titan rib or horn along a curve. */
  bone(pts: THREE.Vector3[], o: BoneOpts) { const b = titanBone(pts, o); this.root.add(b.mesh); this.addSolid(b.solid); return b.mesh }
  water(o: Omit<WaterOpts, 'land'> & { land?: Terrain }) { const w = this.own(makeWater({ ...o, land: o.land ?? this.land }, this.q)); w.mesh.layers.set(SMALL); return w }
  /** Banks of mist strewn where the mask allows; size in metres. */
  mist(mask: Mask, density: number, area: Area = this.land.area, o: { size?: [number, number]; color?: number; strength?: number; height?: number; seed?: number } = {}) { const s = this.spots(mask, density * this.q.mist, area, { size: o.size ?? [6, 13], bare: true, seed: o.seed }); const m = this.own(mistCards(this.land, s, o)); onlySmall(m.root); return m }
  motes(kind: MoteKind, count: number, o?: Parameters<typeof motes>[2]) { const m = this.own(motes(kind, Math.round(count * this.q.motes), o)); onlySmall(m.root); return m }
  birds(count: number, c: { x: number; y: number; z: number }, radius?: number) { return this.own(birds(count, c, radius)) }
  crystal(x: number, z: number, size = 7, yaw = 0, seed?: number) { const c = crystalBoulder(size, seed); c.mesh.position.set(x, this.land.height(x, z) - size * 0.02, z); c.mesh.rotation.y = yaw; c.mesh.updateMatrixWorld(true); this.root.add(c.mesh); this.addSolid(c.solid, c.mesh.matrixWorld.clone(), 3); return c.mesh }
  /** All solid triangles so far, world space, with the surface of each. */
  solid() {
    let nv = 0, ni = 0; for (const s of this.solids) { nv += s.g.attributes.position.count; ni += s.g.index!.count } const p = new Float32Array(nv * 3), ix = new Uint32Array(ni), surf = new Uint8Array(ni / 3), v = new THREE.Vector3(); let a = 0, b = 0
    for (const s of this.solids) { const q = s.g.attributes.position, I = s.g.index!; for (let i = 0; i < q.count; i++) v.fromBufferAttribute(q, i).applyMatrix4(s.m).toArray(p, (a + i) * 3); for (let i = 0; i < I.count; i++) ix[b + i] = I.getX(i) + a; surf.fill(s.surf, b / 3, (b + I.count) / 3); a += q.count; b += I.count }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return { ground: g, surf }
  }
  addSolid(g: THREE.BufferGeometry, m = new THREE.Matrix4(), surf = 1) { this.solids.push({ g, m, surf }) }
  update(camera: THREE.Camera, t: number, dt: number) { camera.layers.enable(SMALL); camera.updateMatrixWorld(); frustumOf(camera, this.fr, this.m); this.eye.setFromMatrixPosition(camera.matrixWorld); tickBend(dt, this.eye); for (const l of this.live) l.update?.(this.eye, this.fr, t, dt) }
  tris() { return this.live.reduce((s, l) => s + (l.tris?.() ?? 0), 0) }
  dispose() { for (const l of this.live) l.dispose?.() }
}
export async function makeNature(quality: Quality = 'high', base?: string) { await loadKit(base); return new Nature(quality) }
