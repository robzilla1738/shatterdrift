// A flat proving floor for tests and the debug scene: an island with an edge, walls to break on, steps, ramps, a hill, a rail and two winds.
import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { MapData, V3 } from '../core/types'
import { v3 } from './vec'
/** Collects triangles by hand: quads, blocks and slabs, each with its kind of ground. */
export class Shape {
  pos: number[] = []; idx: number[] = []; surf: number[] = []
  quad(a: V3, b: V3, c: V3, d: V3, s = 1) { const n = this.pos.length / 3; for (const p of [a, b, c, d]) this.pos.push(p.x, p.y, p.z); this.idx.push(n, n + 1, n + 2, n, n + 2, n + 3); this.surf.push(s, s) }
  /** A block standing on `y`, turned by `yaw`; `tilt` lifts its far end to make a ramp. */
  block(x: number, y: number, z: number, w: number, h: number, d: number, yaw = 0, s = 1, tilt = 0) {
    const c = Math.cos(yaw), q = Math.sin(yaw), P = (a: number, b: number, e: number) => v3(x + a * w * c + e * d * q, y + b * h + (e > 0 && b ? tilt : 0), z - a * w * q + e * d * c), p = [P(-1, 0, -1), P(1, 0, -1), P(1, 0, 1), P(-1, 0, 1), P(-1, 1, -1), P(1, 1, -1), P(1, 1, 1), P(-1, 1, 1)]
    this.quad(p[7], p[6], p[5], p[4], s); this.quad(p[0], p[1], p[2], p[3], s); this.quad(p[3], p[2], p[6], p[7], s); this.quad(p[1], p[0], p[4], p[5], s); this.quad(p[2], p[1], p[5], p[6], s); this.quad(p[0], p[3], p[7], p[4], s)
  }
  build() { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeVertexNormals(); return g }
}
/** The same floor with everything a whole war asks for: places for the Crown, shrines, the Titan's bed and two ledges that break away. */
export function warMap(): MapData { return flatMap(44, true) }
export function flatMap(half = 44, war = false): MapData {
  const s = new Shape(), N = 11, c = (half * 2) / N
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = -half + i * c, z = -half + j * c; s.quad(v3(x, 0, z + c), v3(x + c, 0, z + c), v3(x + c, 0, z), v3(x, 0, z), 0) }
  for (const [x, z, w, d] of [[0, half, half, 0], [0, -half, half, 0], [half, 0, 0, half], [-half, 0, 0, half]]) s.quad(v3(x - w, 0, z - d), v3(x + w, 0, z + d), v3(x + w, -7, z + d), v3(x - w, -7, z - d), 1)
  s.block(16, 0, 18, 7, 9, 0.8); s.block(-16, 0, -18, 7, 9, 0.8); s.block(-22, 0, 12, 4, 2.2, 4); s.block(-22, 2.2, 15, 4, 2.2, 1.5); s.block(22, 0, -12, 4, 2.2, 4); s.block(22, 2.2, -15, 4, 2.2, 1.5)
  for (let k = 0; k < 4; k++) s.block(9 + k * 0.9, 0, -24, 0.45, 0.35 * (k + 1), 2.5)
  s.block(13.9, 0, -24, 1.8, 1.4, 2.5); s.block(0, 0, 26, 4, 0.02, 6, 0, 0, 3.2); s.block(0, 0, 36, 4, 3.22, 4, 0, 0); s.block(0, 0, -30, 3, 0.3, 3, 0.6); s.block(0, 5, -30, 2.4, 0.5, 2.4)
  // A low hill, for slopes to slide on.
  const H = (x: number, z: number) => 3.4 * Math.max(0, 1 - ((x + 24) ** 2 + (z + 8) ** 2) / 100) ** 1.5 - 0.02
  for (let i = 0; i < 14; i++) for (let j = 0; j < 14; j++) { const x = -34.5 + i * 1.5, z = -18.5 + j * 1.5, e = 1.5; if (Math.max(H(x, z), H(x + e, z), H(x, z + e), H(x + e, z + e)) > 0) s.quad(v3(x, H(x, z + e), z + e), v3(x + e, H(x + e, z + e), z + e), v3(x + e, H(x + e, z), z), v3(x, H(x, z), z), 0) }
  const rail: V3[] = []; for (let k = 0; k <= 24; k++) { const a = k / 24 * Math.PI; rail.push(v3(Math.cos(a) * 34, 2.2 + Math.sin(a) * 4, -6 - Math.sin(a) * 28)) }
  const nav: MapData['nav'] = [], at = (i: number, j: number) => i * 5 + j
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const to: number[] = []; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + a >= 0 && i + a < 5 && j + b >= 0 && j + b < 5) to.push(at(i + a, j + b)); nav.push({ p: v3((i - 2) * 15, 0, (j - 2) * 15), to }) }
  const breaks: MapData['breaks'] = []
  if (war) for (const z of [0, 1]) { const g = z ? -1 : 1, from = s.idx.length / 3; s.block(g * (half + 7.02), -3, g * -4, 7, 3, 8); breaks.push({ id: 'ledge' + z, tris: [from, s.idx.length / 3], at: z ? 290 : 400, p: v3(g * (half + 7), 0, g * -4) }); nav.push({ p: v3(g * (half + 6), 0, g * -4), to: [z ? at(0, 2) : at(4, 2)] }); nav[z ? at(0, 2) : at(4, 2)].to.push(nav.length - 1) }
  return {
    id: 'range', name: 'Proving Floor', sky: 'day', ground: s.build(), surf: Uint8Array.from(s.surf),
    spawns: [-1, 0, 1].flatMap((k) => [{ team: 0, p: v3(-34, 0.05, k * 4 + 6), yaw: Math.PI / 2 }, { team: 1, p: v3(34, 0.05, k * 4 - 6), yaw: -Math.PI / 2 }]),
    goals: [{ id: 'A', kind: 'well', p: v3(-16, 0, 26), r: 5, value: 1 }, { id: 'B', kind: 'well', p: v3(0, 0, 0), r: 5, value: 1 }, { id: 'C', kind: 'well', p: v3(16, 0, -32), r: 5, value: 1 }, ...(war ? ([[-30, 2], [30, -2], [0, -18], [0, 17]] as const).map(([x, z], k) => ({ id: 'crown' + k, kind: 'crown' as const, p: v3(x, 0, z), r: 5, value: 1 })).concat([[-34, 34], [34, -34]].map(([x, z], k) => ({ id: 'shrine' + k, kind: 'shrine' as never, p: v3(x, 0, z), r: 3.5, value: 1 })), [{ id: 'titan', kind: 'titan' as never, p: v3(0, 0, 0), r: 12, value: 40 }]) : [])],
    camps: [{ p: v3(30, 0, 32), yaw: Math.PI, n: 1 }, { p: v3(-30, 0, -34), yaw: 0, n: 1 }], rails: [{ pts: rail }], geysers: [{ p: v3(32, 0, 14), v: v3(0, 23, 0), r: 1.8 }, { p: v3(-32, 0, 24), v: v3(0, 23, 0), r: 1.8 }],
    blast: { c: v3(), r: half + 34, lo: -28, hi: 60 }, nav, breaks,
  }
}
