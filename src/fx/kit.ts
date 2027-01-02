import * as THREE from 'three/webgpu'
import { blast, press } from '../world/nature/bend'
import type { Element, Kind, Match, V3 } from '../core/types'
import { Bits } from './bits'
import { Chips, Flats } from './chips'
import { Blades, Floors, Shells, frame, type Lie } from './forms'
import { Lamps } from './lamps'
import { Ghosts, Made } from './made'
import { grain, clock, crowd, now, rnd, type Hue } from './pool'
import { Ribbons } from './ribbons'
export const EL: Record<Element, Hue> = { stone: 'stone', ice: 'ice', bolt: 'bolt', aether: 'aether', wind: 'wind', water: 'water', fire: 'fire', steel: 'steel', void: 'void' }
export const KIND_HUE: Record<Kind, Hue> = { wren: 'aether', vane: 'bolt', bastion: 'steel', sera: 'water', kael: 'fire', golem: 'void', titan: 'void' }
export const v = (x = 0, y = 0, z = 0): V3 => ({ x, y, z })
export const UP = v(0, 1, 0)
export type Level = { lamps: number; much: number; weather: number }
export const QUALITY: Record<string, Level> = { low: { lamps: 1, much: 0.5, weather: 900 }, medium: { lamps: 2, much: 0.75, weather: 1600 }, high: { lamps: 4, much: 1, weather: 2400 }, ultra: { lamps: 6, much: 1.2, weather: 3200 } }
type Foot = { y: number; n: V3; surf: number; hit: boolean }
const T = { hit: false, t: 0, n: v(0, 1, 0), p: v(), surf: 0, raised: 0 }, P = v(), S = v(), G = v(), H = v()
/** The workshop: every drawing tool and the blows they are put together from. */
export class Kit {
  root = new THREE.Group(); much = 1; eye = new THREE.Vector3(); heat = 0; level: Level
  bits: Bits; stones: Chips; ice: Chips; flats: Flats; rib: Ribbons; blades: Blades; shells: Shells; floors: Floors; lamps: Lamps; made = new Made(); ghosts: Ghosts; m: Match | null = null
  private batches
  constructor(readonly scene: THREE.Object3D, quality: string) {
    this.level = QUALITY[quality] ?? QUALITY.high; grain.k = quality === 'low' ? 0.62 : quality === 'medium' ? 0.8 : 1; const s = () => this.much
    this.bits = new Bits(s); this.stones = new Chips(false, s); this.ice = new Chips(true, s); this.flats = new Flats(s); this.rib = new Ribbons(); this.blades = new Blades(); this.shells = new Shells(); this.floors = new Floors(); this.lamps = new Lamps(scene, this.level.lamps, this.eye); this.ghosts = new Ghosts(this.root)
    this.batches = [this.bits.b, this.stones.b, this.ice.b, this.flats.b, this.rib.b, this.blades.b, this.shells.b, this.floors.b]; for (const b of this.batches) this.root.add(b.mesh); this.floors.b.mesh.layers.set(7); this.root.add(this.made.root); this.root.name = 'effects'; scene.add(this.root)
  }
  flush(dt: number) { this.heat *= Math.exp(-dt * 3.2); crowd.value = Math.min(1, Math.max(0, (this.heat - 3) / 9)); this.much = this.level.much * (1 - crowd.value * 0.45); const t = now(); this.ghosts.tick(t); this.lamps.tick(); for (const b of this.batches) b.flush(t) }
  clear() { for (const c of this.known) c.r = -1; for (const b of this.batches) b.clear(); this.heat = 0; this.ghosts.clear(); this.lamps.clear() }
  dispose() { this.lamps.dispose(); this.ghosts.dispose(); this.made.dispose(); for (const b of this.batches) b.dispose(); this.root.removeFromParent() }
  get draws() { return this.batches.filter((b) => b.mesh.visible).length }
  /** How much of an effect this far off is worth drawing. */
  near(p: V3) { const d = Math.hypot(p.x - this.eye.x, p.y - this.eye.y, p.z - this.eye.z); return d < 26 ? 1 : d < 60 ? 0.6 : d < 120 ? 0.3 : 0.12 }

  // ---------- the ground ----------
  private foot: Foot = { y: 0, n: v(0, 1, 0), surf: 0, hit: false }
  private below(x: number, y: number, z: number, up: number, down: number) { const g = (this.m as any)?.g; if (g) return g.below(T, x, y, z, up, down) as boolean; T.p.x = x; T.p.y = 0; T.p.z = z; T.n.x = T.n.z = 0; T.n.y = 1; T.surf = 0; return y < down }
  /** What is underfoot: shared, read it at once. */
  under(p: V3, down = 4, up = 1): Foot { const f = this.foot, h = this.below(p.x, p.y, p.z, up, down); f.hit = h; f.y = h ? T.p.y : p.y - 1e3; f.surf = T.surf; f.n.x = T.n.x; f.n.y = T.n.y; f.n.z = T.n.z; return f }
  /** How the ground lies within `r`: shared, read it at once. Null over nothing. */
  lie(p: V3, r: number): Lie | null {
    const t = now(); for (const c of this.known) if (c.x === p.x && c.y === p.y && c.z === p.z && c.r === r && t - c.t < 0.6 && t >= c.t) return c.none ? null : c.lie
    const c = this.known[this.knownI++ & 15]; c.x = p.x; c.y = p.y; c.z = p.z; c.r = r; c.t = t; const l = this.feel(p, r, c.lie); c.none = !l; return l
  }
  private known = Array.from({ length: 16 }, () => ({ x: 0, y: 0, z: 0, r: -1, t: -9, none: false, lie: { y: 0, x: 0, z: 0, xx: 0, zz: 0 } as Lie })); private knownI = 0
  private feel(p: V3, r: number, o: Lie): Lie | null {
    if (!this.below(p.x, p.y, p.z, 1.5, 5)) return null; const y = T.p.y, e = Math.max(r * 0.62, 0.3), at = (x: number, z: number) => this.below(p.x + x, y, p.z + z, 1.6, 2.4) && Math.abs(T.p.y - y) < e * 1.4 ? T.p.y : NaN
    const a = at(-e, 0), b = at(e, 0), c = at(0, -e), d = at(0, e), slope = (l: number, h: number) => l === l && h === h ? (h - l) / (2 * e) : h === h ? (h - y) / e : l === l ? (y - l) / e : 0, curve = (l: number, h: number) => l === l && h === h ? Math.max(-0.25, Math.min(0.25, (l + h - 2 * y) / (2 * e * e))) : 0
    o.y = y; o.x = slope(a, b); o.z = slope(c, d); o.xx = curve(a, b); o.zz = curve(c, d); return o
  }

  // ---------- what blows are made of ----------
  /** Whatever the ground is made of, thrown up: turf and petals, chips, or water. `s` about 0.3 (a landing) to 2 (a great blow). */
  turf(p: V3, s: number, dir: V3 | null = null, chunks = true) {
    const f = this.under(p), q = this.near(p); if (!f.hit) return; const y = f.y, surf = f.surf; P.x = p.x; P.y = y + 0.05; P.z = p.z; const way = dir ?? UP, cone = dir ? 0.6 : 1.1
    if (surf === 4) { this.splash(P, s); return }
    if (surf === 0) {
      if (chunks) this.stones.spray(P, way, { n: (3 + 8 * s) * q, hue: 'soil', size: [0.05 + 0.03 * s, 0.1 + 0.09 * s], speed: [2 + 2 * s, 4.5 + 4.5 * s], cone, floor: y, life: [0.9, 1.9], jit: 0.2 * s })
      this.flats.spray(P, way, { n: (8 + 14 * s) * q, kind: 'grass', speed: [2 + 2 * s, 5 + 5 * s], cone: cone + 0.1, floor: y, jit: 0.35 * s + 0.1, gravity: 9, drag: 1.5 }); if (s > 0.35) this.flats.spray(P, way, { n: (2 + 6 * s) * q, kind: 'petal', speed: [2 + s, 5 + 3 * s], cone: cone + 0.2, floor: y, jit: 0.5 * s, gravity: 4, life: [2, 4] })
      this.puff(P, 0.45 * s, 'dust', 1.5 + 2.5 * s, way)
    } else { if (chunks) this.stones.spray(P, way, { n: (4 + 9 * s) * q, size: [0.05 + 0.03 * s, 0.1 + 0.1 * s], speed: [2 + 2 * s, 4.5 + 5 * s], cone, floor: y, life: [0.9, 2], jit: 0.2 * s }); this.puff(P, 0.6 * s, 'dust', 4 + 4 * s, way) }
  }
  puff(p: V3, s: number, hue: Hue, n: number, way: V3 | null = UP, fast = 1) { this.bits.spray(p, way, { n: n * 0.75 * this.near(p), mark: 'puff', hue, lit: true, solid: hue === 'smoke' ? 0.75 : 0.55, size: [0.45 + 0.6 * s, 0.75 + 1.1 * s], grow: 2.1, life: [0.35 + 0.15 * s, 0.7 + 0.35 * s], speed: [0.8 * fast, (1.8 + 2.4 * s) * fast], cone: 1.5, drag: 3.2, gravity: -0.6, spin: 0.06, jit: 0.3 * s, hold: 0.02, wind: 0.6 }) }
  splash(p: V3, s: number, axis: V3 = UP) { const q = this.near(p); this.shells.put('crown', p, 0.15 + 0.2 * s, 0.5 + 0.75 * s, 0.6 + 0.8 * s, 0.38 + 0.12 * s, 'water', { axis }); this.drops(p, s, axis); if (axis === UP) this.floors.put('splash', p, this.lie(p, s), 0.7 + 0.8 * s, 0.5, 'water'); void q }
  drops(p: V3, s: number, way: V3 | null = UP, v0?: V3) { const q = this.near(p); this.bits.spray(p, way, { n: (5 + 9 * s) * q, mark: 'drop', hue: 'water', size: [0.06 + 0.03 * s, 0.13 + 0.07 * s], speed: [2.5 + 2 * s, 5 + 5 * s], cone: 0.95, gravity: 15, drag: 0.5, stretch: 0.035, life: [0.35, 0.8], solid: 0.9 }, v0); this.bits.spray(p, way, { n: (2 + 3 * s) * q, mark: 'splash', hue: 'foam', size: [0.14 + 0.12 * s, 0.3 + 0.22 * s], speed: [1.5, 3 + 3 * s], cone: 1, gravity: 9, grow: 1.5, life: [0.22, 0.42], solid: 0.9 }, v0) }
  sparks(p: V3, d: V3 | null, hue: Hue, n: number, fast: number, o: { cone?: number; size?: number; gravity?: number; life?: number } = {}) { const z = o.size ?? 0.07; this.bits.spray(p, d, { n: n * this.near(p), mark: 'spark', hue, size: [z * 0.6, z * 1.25], speed: [fast * 0.4, fast], cone: o.cone ?? 0.6, drag: 3.4, gravity: o.gravity ?? 6, stretch: 0.05, life: [0.16 * (o.life ?? 1), 0.42 * (o.life ?? 1)], solid: 0.6, hold: 0.5 }) }
  embers(p: V3, n: number, fast = 3, r = 0.3, hue: Hue = 'fire') { this.bits.spray(p, UP, { n: n * this.near(p), mark: 'chunk', hue, size: [0.03, 0.075], speed: [fast * 0.3, fast], cone: 1.2, drag: 1.3, gravity: -1.6, life: [0.6, 1.5], spin: 0.7, solid: 0.5, wind: 1.1, jit: r, hold: 0.5 }) }
  flames(p: V3, s: number, n: number, way: V3 | null = UP, v0?: V3) { this.bits.spray(p, way, { n: n * this.near(p), mark: 'flame', hue: 'fire', size: [0.3 + 0.3 * s, 0.55 + 0.6 * s], grow: 0.75, speed: [1 + s, 3 + 2.5 * s], cone: 0.7, drag: 2.4, gravity: -5, life: [0.22, 0.5], jit: 0.2 * s, solid: 0.85, rot: (rnd() - 0.5) * 0.6, hold: 0.2 }, v0) }
  cold(p: V3, n: number, s = 0.5, way: V3 | null = null) { this.bits.spray(p, way, { n: n * this.near(p), mark: 'puff', hue: 'foam', lit: true, solid: 0.4, size: [0.3 * s + 0.15, 0.6 * s + 0.3], grow: 1.8, speed: [0.5, 2.2], cone: way ? 0.9 : 3.15, drag: 3, life: [0.35, 0.8], gravity: 0.5, jit: 0.2, hold: 0.1, wind: 0.5 }); this.bits.spray(p, way, { n: n * 0.7 * this.near(p), mark: 'flake', hue: 'ice', size: [0.08, 0.16], speed: [0.8, 3], cone: way ? 1 : 3.15, drag: 2.4, gravity: 1.5, spin: 0.4, life: [0.5, 1.1], solid: 0.4 }) }
  /** One clean ring that runs out across the line of a blow. */
  ring(p: V3, n: V3, hue: Hue, r: number, life: number, look: 'edge' | 'wind' | 'water' | 'dust' | 'fire' = 'edge', thick = 0.16) { const q = frame(n); q.multiply(FLAT); this.blades.cut(p, q, r * 0.42, 6.2832, r * thick, life, hue, look, { wipe: 0, cup: 0, grow: 2.4 }) }

  /** A blow lands: a star behind the one struck, shards that say which way it went, and what its stuff does. */
  impact(p: V3, d: V3, s: number, hue: Hue, mine = false) {
    const q = this.near(p), e = this.eye, x = p.x - e.x, y = p.y - e.y, z = p.z - e.z, l = Math.hypot(x, y, z) || 1, back = 0.45; this.heat += 0.3 + s * 0.9; S.x = p.x + x / l * back; S.y = p.y + y / l * back; S.z = p.z + z / l * back; const star: Hue = hue === 'stone' ? 'steel' : hue
    if (s > 1.45 && (mine || l < 24)) this.inked(S, 1.6 + s * 0.8, star)
    this.bits.spray(S, null, { n: 1, mark: 'star', hue: star, size: [0.75 + 1.15 * s, 0.75 + 1.15 * s], grow: 1.3, life: [0.09 + 0.05 * s, 0.09 + 0.05 * s], solid: 0.75, hold: 0.25 }); if (s > 0.4) this.bits.spray(p, null, { n: 1, mark: 'glint', hue: star, size: [1.1 + 1.5 * s, 1.1 + 1.5 * s], life: [0.13, 0.13], solid: 0.2, rot: rnd() * 1.5, hold: 0.05 })
    this.sparks(p, d, star, 4 + 9 * s, 9 + 13 * s, { cone: 0.5, size: 0.06 + 0.035 * s }); G.x = -d.x; G.y = -d.y + 0.3; G.z = -d.z; this.sparks(p, G, star, 2 + 3 * s, 5 + 5 * s, { cone: 1.1, size: 0.05 }); this.lamps.flash(p, star, 1.5 + 3.5 * s, 0.14 + 0.1 * s, 6 + 3 * s)
    if (s > 0.75) this.ring(p, d, star, 0.8 + 0.75 * s, 0.2 + 0.06 * s)
    switch (hue) {
      case 'ice': this.ice.spray(p, d, { n: (3 + 7 * s) * q, hue: 'ice', size: [0.1, 0.2 + 0.12 * s], speed: [3 + 2 * s, 7 + 6 * s], cone: 0.9, floor: this.under(p).y, glow: 0.8 }); this.cold(p, 2 + 2 * s, 0.4 + 0.3 * s); break
      case 'stone': case 'steel': this.stones.spray(p, d, { n: (hue === 'stone' ? 4 + 9 * s : 2 + 2 * s) * q, size: [0.05, 0.12 + 0.1 * s], speed: [3 + 2 * s, 7 + 7 * s], cone: 0.9, floor: this.under(p).y }); if (hue === 'stone') this.puff(p, 0.35 * s, 'dust', 2 + 3 * s, d, 1.6); else this.sparks(p, d, 'gold', 4 + 7 * s, 8 + 8 * s, { cone: 1, gravity: 16, life: 1.6, size: 0.05 }); break
      case 'bolt': case 'aether': case 'void': for (let i = 0, n = Math.round((2 + 2.5 * s) * q); i < n; i++) { const a = rnd() * 6.28, b = rnd() * 2 - 0.9, r = (0.7 + rnd() * 0.8) * (0.5 + s * 0.8); H.x = p.x + Math.cos(a) * r; H.y = p.y + b * r * 0.7; H.z = p.z + Math.sin(a) * r; this.rib.fork(p, H, hue, { width: 0.16 + 0.1 * s, life: 0.16 + 0.05 * s, wild: 0.3, branches: 1, strikes: 1 }) } break
      case 'water': this.splash(p, 0.5 + s * 0.7, d); break
      case 'fire': this.flames(p, 0.35 + 0.5 * s, 3 + 4 * s, d); this.embers(p, 4 + 8 * s, 4 + 3 * s); break
      case 'wind': this.ring(p, d, 'wind', 1 + s, 0.35, 'wind', 0.5); break
    }
  }
  /** One frame of ink: black rays and a white heart, behind the one struck. Only for the heaviest. */
  inked(p: V3, size: number, hue: Hue) { this.bits.spray(p, null, { n: 1, mark: 'spikes', hue: 'ink', size: [size * 1.55, size * 1.55], grow: 1.05, life: [0.075, 0.075], solid: 1, hold: 0.9 }); this.bits.spray(p, null, { n: 1, mark: 'star', hue: 'ink', size: [size * 0.8, size * 0.8], life: [0.06, 0.06], solid: 1, hold: 0.9 }); void hue }
  /** The ground gives way under a great blow. */
  quake(p: V3, r: number, s: number, hue: Hue, power = 0.6) {
    const lie = this.lie(p, r), q = this.near(p); this.heat += s; if (!lie) return; P.x = p.x; P.y = lie.y + 0.05; P.z = p.z; const f = this.under(p).surf; this.floors.put('cracks', P, this.lie(p, r), r * 0.95, 2.4 + s * 0.5, hue, { power, lift: 0.1 }); this.floors.put('shock', P, this.lie(p, r), r * 1.1, 0.34 + 0.05 * s, hue === 'stone' ? 'foam' : hue, { lift: 0.25 })
    this.shells.put('skirt', P, r * 0.35, r * 1.05, 0.9 + 0.5 * s, 0.6 + 0.12 * s, 'dust', { power: 0.9 }); this.turf(P, 0.7 * s); for (let i = 0, n = Math.round(7 * q); i < n; i++) { const a = i / n * 6.283 + rnd(), c = Math.cos(a), e = Math.sin(a); G.x = p.x + c * r * 0.5; G.y = P.y; G.z = p.z + e * r * 0.5; H.x = c * 0.6; H.y = 1; H.z = e * 0.6; this.stones.spray(G, H, { n: 2, hue: f === 0 && i % 2 ? 'soil' : 'stone', size: [0.14, 0.26 + 0.12 * s], speed: [3, 5 + 3 * s], cone: 0.4, floor: P.y, life: [1, 2.2] }) }
    this.press(p, r, 0.9); this.lamps.flash(P, hue === 'stone' ? 'steel' : hue, 3 + 2 * s, 0.25, r * 1.6)
  }
  /** Petals and leaves carried round on a ring of air, as the wind does here. */
  whirl(p: V3, r: number, life: number, hue: Hue = 'foam', n = 26) {
    const f = this.under(p, 6), q = this.near(p); G.x = p.x; G.y = f.hit ? f.y + 0.12 : p.y; G.z = p.z; this.shells.put('ring', G, r * 0.45, r, 0.5, life, hue, { spin: 0.18, power: 0.8 }); for (let i = 0; i < 3; i++) this.flats.spray(G, UP, { n: n * q * [0.5, 0.35, 0.3][i], kind: (['petal', 'leaf', 'grass'] as const)[i], about: G, swirl: 2.6, jit: r, speed: [0.5, 2.4], cone: 1.2, lift: 1.2, gravity: 2.2, floor: f.hit ? f.y : -1e4, life: [life * 1.4, life * 2.8] }); this.press(p, r, 0.8)
  }
  press(p: V3, r: number, f = 1) { if (this.under(p, 2).hit) blast(p.x, p.z, r, f) }
  lean(p: V3, r: number, f: number, dx: number, dz: number) { press(p.x, p.z, r, f, dx, dz) }
  tick(dt: number) { clock.value += dt }
}
const FLAT = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
