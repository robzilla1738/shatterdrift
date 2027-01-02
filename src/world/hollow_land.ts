// Moonhollow in plain numbers: the shape of the ground, where things stand, and what bodies run on. No renderer here; hollow.ts dresses it.
// A ravine seen from above: north (-z) the hands on their promontory over the gulf, two arms of the gulf reaching in, terraces beyond them, a stream through the middle, rifts in the south. East mirrors west.
import { standing, standSolids } from './standing'
import type { Goal, MapData, V3 } from '../core/types'
import { Solid, curve, walkNet, type P2 } from './land'
import { brook } from './nature/brook'
import { fbm2, lerp, noise2, pathDist, sstep, Spot } from './nature/chance'
const v = (x: number, y: number, z: number): V3 => ({ x, y, z }), hyp = Math.hypot
const capsule = (x: number, z: number, a: P2, b: P2) => pathDist(x, z, [a, b]).d
// ---------- the gulf ----------
/** Pieces that break away in the last act: place, size, and the clock at which they go. */
export const PIECES = [{ id: 'tongue-w', x: -29, z: -29, r: 6.2, at: 520 }, { id: 'tongue-e', x: 29, z: -29, r: 6.2, at: 520 }, { id: 'bridge-w', x: -16.5, z: 22, r: 4.9, at: 400 }, { id: 'bridge-e', x: 16.5, z: 22, r: 4.9, at: 400 }, { id: 'brow-w', x: -12.6, z: -35, r: 5, at: 270 }, { id: 'brow-e', x: 12.6, z: -35, r: 5, at: 270 }] as const
/** Metres of firm ground before the drop, as if the loose pieces were already gone. */
export function firm(X: number, z: number) {
  const x = Math.abs(X), w = (noise2(x * 0.17 + 7, z * 0.17) - 0.5) * 2.6 + (noise2(x * 0.5, z * 0.5 + 9) - 0.5) * 0.9
  const arm = capsule(x, z, { x: 13.4, z: -14.5 }, { x: 18.5, z: -40 }) - 6.1 - sstep(-16, -30, z) * 1.5, gulf = z + 25.5, cape = 12.2 - hyp(x, (z + 35.5) * 0.92), neck = Math.min(7.5 - x, z + 40), north = Math.max(gulf, cape, neck)
  const rift = capsule(x, z, { x: 9.6, z: 20 }, { x: 23.5, z: 24.5 }) - 3.0
  let d = Math.min(Math.max(arm, cape), north, rift) + w * (x < 4 && z < -40 ? 0.4 : 0.75); for (const p of PIECES) d = Math.min(d, hyp(X - p.x, z - p.z) - p.r - piece(X, z, 0)); return d
}
const piece = (x: number, z: number, _k: number) => (noise2(Math.abs(x) * 0.6 + 20, z * 0.6) - 0.5) * 1.2
/** Metres inside a loose piece. */
export const loose = (p: { x: number; z: number; r: number }, x: number, z: number) => p.r + piece(x, z, 0) - hyp(x - p.x, z - p.z)
/** Firm or loose: metres of ground before the drop while everything still stands. */
export const ground = (x: number, z: number) => { let d = firm(x, z); for (const p of PIECES) d = Math.max(d, loose(p, x, z) + 0.02); return d }
/** Metres before the foot of the ravine's walls. */
export function room(X: number, z: number) {
  const x = Math.abs(X), R = 15, qx = x - (47 - R) + sstep(-20, -40, z) * -3, qz = z - (44 - R), d = R - hyp(Math.max(qx, 0), Math.max(qz, 0)) - Math.min(Math.max(qx, qz), 0)
  return d + (noise2(x * 0.12 + 3, z * 0.12) - 0.5) * 4.5 + (noise2(x * 0.33, z * 0.33 + 5) - 0.5) * 1.4
}
// ---------- the stream ----------
const LV = (t: number) => 1.75 - 1.72 * sstep(0, 0.78, t) - 0.06 * t
export const MAIN = [{ x: 0.5, z: 45 }, { x: -3.5, z: 38 }, { x: -6.5, z: 31 }, { x: -3, z: 24 }, { x: 1.5, z: 17 }, { x: 2.5, z: 9 }, { x: 0, z: 1 }], WEST = [{ x: 1.5, z: 2 }, { x: -4, z: -2 }, { x: -9, z: -5.2 }, { x: -13.5, z: -9.5 }], EAST = WEST.map((p) => ({ x: -p.x, z: p.z }))
const main = brook(MAIN, { width: 5.4, depth: 0.36, level: LV }), west = brook(WEST, { width: 6.8, depth: 0.34, level: (t) => 0.0 - t * 0.28 }), east = brook(EAST, { width: 6.8, depth: 0.34, level: (t) => 0.0 - t * 0.28 }), BR = [main, west, east]
export const stream = { edge: (x: number, z: number) => Math.min(...BR.map((b) => b.edge(x, z).d)), level: (x: number, z: number) => { let b = main, d = 1e9; for (const s of BR) { const e = s.edge(x, z).d; if (e < d) { d = e; b = s } } return b.level(x, z) }, paint: (x: number, z: number, p: Parameters<typeof main.paint>[2]) => { for (const b of BR) b.paint(x, z, p) },
  flow(x: number, z: number, o: { x: number; z: number }) { const l = z > 2 ? MAIN : x < 0 ? WEST : EAST, t = pathDist(x, z, l).t * (l.length - 1), i = Math.min(l.length - 2, Math.floor(t)), a = l[i], b = l[i + 1], k = hyp(b.x - a.x, b.z - a.z), s = (z > 2 ? 0.5 : 0.35) * sstep(0.5, -1.4, stream.edge(x, z)); o.x = ((b.x - a.x) / k) * s; o.z = ((b.z - a.z) / k) * s } }
// ---------- places ----------
export const HANDS = { x: 7.2, z: -39.5, s: 1.32, star: v(0, 17.2, -39.8) }, TERRACE = 3.3
const G = (id: string, kind: Goal['kind'], x: number, z: number, r: number, value = 1) => ({ id, kind, x, z, r, value })
export const GOALS = [G('A', 'well', -28.5, 11, 5), G('B', 'well', 0, 3, 5), G('C', 'well', 28.5, 11, 5), G('crown-hands', 'crown', 0, -29, 5), G('crown-glade', 'crown', 0, 33, 5), G('crown-west', 'crown', -31, -14, 5), G('crown-east', 'crown', 31, -14, 5), G('shrine-west', 'shrine', -41, -12, 3.5), G('shrine-east', 'shrine', 41, -12, 3.5), G('anvil', 'anvil', 0, -17.5, 3), G('titan', 'titan', 0, 14, 7)]
export const CAMPS = [{ x: -28.5, z: 34, yaw: 2.4 }, { x: 28.5, z: 34, yaw: -2.4 }]
export const SPAWNS = [[41, 24], [43, 19.5], [38.5, 28.5]] as const
/** Roots across the arms: from the neck to the terraces. */
export const ROOTS = [-1, 1].map((s) => [v(s * 4.9, 1.25, -18.5), v(s * 7.4, 2.15, -18.9), v(s * 13, 3.5, -19.4), v(s * 19, 4.3, -19.1), v(s * 23.2, 4.1, -18.1), v(s * 26, 3.3, -17.2)]), ROOT_R = 1.25
/** Living cables one may ride: from the terraces round the outside of the gulf to the feet of the hands. */
export const RAILS = [-1, 1].map((s) => curve([v(s * 38, 4.9, -21), v(s * 37.5, 6.1, -30), v(s * 31, 6.6, -41), v(s * 20, 5.6, -48), v(s * 9.5, 3.6, -45.5), v(s * 4, 2.9, -42.5)], 1.6))
/** Lone pillars in the gulf to leap between. */
export const STACKS = [[21.6, -33, 1.7, 2.6], [20, -13, 1.5, 0.9]].flatMap(([x, z, r, y]) => [-1, 1].map((s) => ({ x: x * s, z, r, y })))
type Stone = { n: string; x: number; z: number; s: number; yaw: number; sink?: number; moss?: number; wet?: number }
/** Great stones. Those standing in pairs are walls of the same worth on either side. */
export const STONES: Stone[] = [
  { n: 'outcrop0', x: -20.6, z: -2.9, s: 2.3, yaw: 2.6, sink: 0.55, moss: 0.74 }, { n: 'crag0', x: -18.4, z: -1.6, s: 1.1, yaw: 0.9, sink: 0.4, moss: 0.72 }, // the crystal's counterweight
  ...[-1, 1].flatMap((k): Stone[] => [{ n: 'crag1', x: k * 37.5, z: 5.2, s: 1.05, yaw: k * 1.2, sink: 0.45, moss: 0.7 }, { n: 'outcrop1', x: k * 10.5, z: 11.2, s: 1.3, yaw: k * 0.9 + 1, sink: 0.4, moss: 0.62, wet: 0.2 }, { n: 'outcrop0', x: k * 20.5, z: 15.6, s: 1.15, yaw: k * 2.1, sink: 0.35, moss: 0.7 }, { n: 'outcrop2', x: k * 11.5, z: 31.5, s: 1.35, yaw: k * 0.4, sink: 0.35, moss: 0.72 },
    { n: 'shard0', x: k * 11.6, z: -41.2, s: 1.5, yaw: k > 0 ? 0.5 : 3.6, sink: 0.3, moss: 0.66 }, { n: 'shard1', x: k * 11.2, z: -36.6, s: 0.95, yaw: k > 0 ? 0.2 : 3.3, sink: 0.25, moss: 0.66 }, { n: 'boulder2', x: k * 3.2, z: -42.6, s: 0.75, yaw: k * 2, sink: 0.3, moss: 0.7 }, { n: 'boulder1', x: k * 34.8, z: 20.5, s: 1.3, yaw: k, sink: 0.35, moss: 0.66 }, { n: 'scan1', x: k * 23.8, z: -12, s: 1.15, yaw: k * 2.5, sink: 0.3, moss: 0.6 },
    { n: 'shard0', x: k * 44, z: -14.5, s: 1.2, yaw: k > 0 ? 3 : 0, sink: 0.3, moss: 0.6 }, { n: 'shard1', x: k * 43.4, z: -8.6, s: 1.1, yaw: k > 0 ? 3.4 : 0.3, sink: 0.3, moss: 0.6 }, { n: 'boulder0', x: k * 7.8, z: -9.2, s: 0.85, yaw: k * 1.4, sink: 0.35, moss: 0.55, wet: 0.5 }, { n: 'crag0', x: k * 18.5, z: 37.5, s: 0.95, yaw: k * 1.9, sink: 0.4, moss: 0.72 }]),
]
export const CRYSTAL = { x: 20.6, z: -2.6, s: 1, yaw: -0.25 }
/** Flat stones to step across the water on. */
export const SLABS: Stone[] = [[0.4, -3.9, 1.1], [-1.7, -2.6, 0.85], [1.9, -1.6, 0.95], [-0.3, -6.2, 1.0], [-3.1, 0.2, 0.8], [3.3, 1.1, 0.85], [-5.4, -4.4, 0.9], [6.1, -4.9, 0.95], [-8.6, -7.4, 1.15], [9.1, -7.9, 1.2], [4.6, 5.2, 0.8], [-0.4, 8.9, 0.9], [3.8, 12.6, 1.0], [0.3, 16.2, 0.85], [-2.9, 21.4, 1.0], [-4.9, 26.8, 0.9], [-5.2, 33.6, 1.05]].map(([x, z, s], i) => ({ n: `slab${i % 3}`, x, z, s, yaw: i * 2.1, wet: 0.95, moss: 0.3 }))
// ---------- the land ----------
const flats = [...GOALS.map((g) => ({ x: g.x, z: g.z, r: g.r })), ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: 4 })), { x: -41, z: 24, r: 5 }, { x: 41, z: 24, r: 5 }]
function raw(X: number, z: number) {
  const x = Math.abs(X), ramp = lerp(1.3, 11, sstep(30, 34.5, x)), t = sstep(-0.5 + sstep(30, 34.5, x) * 5, -0.5 + sstep(30, 34.5, x) * 5 - ramp, z + (noise2(x * 0.3, 4) - 0.5) * 2) * sstep(21.2, 22.6, x + (noise2(z * 0.4, 8) - 0.5) * 1.2)
  return 0.62 + (fbm2(x * 0.055 + 3, z * 0.055, 3) - 0.5) * 2.1 * sstep(2, 12, hyp(x, z - 2)) + (fbm2(x * 0.22, z * 0.22 + 9, 2) - 0.5) * 0.42 + sstep(20, 44, x) * 1.3 + sstep(14, 42, z) * 1.5 + sstep(-11, -21, z) * 1.15 * sstep(20, 13, x) + t * TERRACE
}
/** Height of the turf, paying no heed to drops and walls. */
const level = new Map<object, number>()
export function turfY(x: number, z: number) {
  let h = raw(x, z); for (const f of flats) { const d = hyp(x - f.x, z - f.z); if (d < f.r + 3) { let y = level.get(f); if (y === undefined) { y = (raw(f.x, f.z) + raw(-f.x, f.z)) / 2; level.set(f, y) } h = lerp(h, y + (h - y) * 0.18, sstep(f.r + 3, f.r - 1.5, d)) } }
  const w = room(x, z); h += sstep(7, 0, w) * 1.3; for (const b of BR) h = b.carve(x, z, h); return h
}
/** As seen: falling away at every lip, rising at the walls. */
export const wallTop = (x: number, z: number) => 15.5 + (fbm2(x * 0.03 + 8, z * 0.03, 2) - 0.5) * 15 + sstep(-5, 30, z) * -2 + sstep(20, 46, -x) * sstep(14, -14, Math.abs(z + 8)) * 7
export function landY(x: number, z: number, d = ground(x, z)) { const w = room(x, z); let h = turfY(x, z); if (d < 0.1) h -= 26 * sstep(0.1, -1.7, d); if (w < -0.4) h = lerp(h, wallTop(x, z) + Math.min(-w, 30) * 0.12, sstep(-0.4, -2.4, w)); return h }

// ---------- outlines ----------
/** Lines where a field crosses `at`, the greater side on the left of the walk. */
export function lips(f: (x: number, z: number) => number, at: number, A = { x: -60, z: -58, w: 120, d: 112 }, s = 1): P2[][] {
  const nx = Math.round(A.w / s), nz = Math.round(A.d / s), H = new Float64Array((nx + 1) * (nz + 1)), q = (i: number, j: number) => H[j * (nx + 1) + i]; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) H[j * (nx + 1) + i] = f(A.x + i * s, A.z + j * s) - at || 1e-9
  const next = new Map<string, string>(), P = new Map<string, P2>(), E = (i: number, j: number, k: number, l: number) => { const [a, b, c, d] = i < k || j < l ? [i, j, k, l] : [k, l, i, j], id = `${a},${b},${c},${d}`, u = q(a, b), t = u / (u - q(c, d)); if (!P.has(id)) P.set(id, { x: A.x + (a + (c - a) * t) * s, z: A.z + (b + (d - b) * t) * s }); return id }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) for (const T of [[[i, j], [i, j + 1], [i + 1, j + 1]], [[i, j], [i + 1, j + 1], [i + 1, j]]]) { const up = T.map(([a, b]) => q(a, b) > 0), n = up.filter(Boolean).length; if (!n || n === 3) continue; const k = up.indexOf(n === 1), a = T[k], b = T[(k + 1) % 3], c = T[(k + 2) % 3], e = E(a[0], a[1], b[0], b[1]), g = E(a[0], a[1], c[0], c[1]); n === 1 ? next.set(e, g) : next.set(g, e) }
  const out: P2[][] = [], heads = new Set(next.keys()); for (const b of next.values()) heads.delete(b); const run = (a: string) => { const l: P2[] = [P.get(a)!]; let k: string | undefined = a; for (;;) { const n: string | undefined = next.get(k!); next.delete(k!); if (!n) break; l.push(P.get(n)!); k = n } if (l.length > 4) out.push(l) }; for (const h of heads) run(h); while (next.size) run(next.keys().next().value!)
  return out.map((l) => { let m = l; for (let r = 0; r < 2; r++) m = m.map((p, i) => (i && i < m.length - 1 ? { x: (m[i - 1].x + p.x * 2 + m[i + 1].x) / 4, z: (m[i - 1].z + p.z * 2 + m[i + 1].z) / 4 } : p)); return m.filter((_, i) => i % 2 === 0 || i === m.length - 1) })
}

// ---------- what bodies meet ----------
/** Ground as few triangles as keep its shape: right-angled halves split only where the land asks for it, cut clean at the lips, with a sheer face below (or above, at the walls). */
function skin(S: Solid, x0: number, z0: number, N: number, s: number, inn: (x: number, z: number) => number, up: (x: number, z: number) => boolean, close = 0.14) {
  const W = N + 1, H = new Float32Array(W * W), D = new Float32Array(W * W), err = new Float32Array(W * W); for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) { const x = x0 + i * s, z = z0 + j * s; D[j * W + i] = inn(x, z); H[j * W + i] = turfY(x, z) }
  const ids: number[][] = []; for (let k = 0; k < 2; k++) ids.push(k ? [N, N, 0, 0, 0, N] : [0, 0, N, N, N, 0])
  const miss = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number): number => { const mx = (ax + bx) >> 1, mz = (az + bz) >> 1, m = mz * W + mx; let e = Math.abs((H[az * W + ax] + H[bz * W + bx]) / 2 - H[m]); const near = Math.min(Math.abs(D[m]), 9); if (D[m] < -2.5 * s && D[az * W + ax] < 0 && D[bz * W + bx] < 0) e = 0; else if (near < 1.1 && Math.abs(ax - bx) + Math.abs(az - bz) > 2) e += 1; if (Math.abs(ax - cx) + Math.abs(az - cz) > 1) e = Math.max(e, miss(cx, cz, ax, az, mx, mz), miss(bx, bz, cx, cz, mx, mz)); err[m] = Math.max(err[m], e); return err[m] }
  for (const t of ids) miss(t[0], t[1], t[2], t[3], t[4], t[5]); for (const t of ids) miss(t[0], t[1], t[2], t[3], t[4], t[5])
  const at = (i: number, j: number) => ({ p: v(x0 + i * s, H[j * W + i], z0 + j * s), d: D[j * W + i] }), LOW = -19
  const put = (q: { p: V3; d: number }[]) => {
    const o: { p: V3; cut: boolean }[] = []; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3]; if (a.d > 0) o.push({ p: a.p, cut: false }); if (a.d > 0 !== b.d > 0) { const t = a.d / (a.d - b.d); o.push({ p: v(lerp(a.p.x, b.p.x, t), lerp(a.p.y, b.p.y, t), lerp(a.p.z, b.p.z, t)), cut: a.d > 0 }) } }
    if (o.length < 3) return; const wet = stream.edge(o[0].p.x, o[0].p.z) < 0 ? 4 : 0; for (let k = 1; k + 1 < o.length; k++) S.tri(o[0].p, o[k].p, o[k + 1].p, wet)
    for (let k = 0; k < o.length; k++) if (o[k].cut) { const a = o[k].p, b = o[(k + 1) % o.length].p; if (up((a.x + b.x) / 2, (a.z + b.z) / 2)) { const A = v(a.x, 38, a.z), B1 = v(b.x, 38, b.z); S.quad(a, A, B1, b, 1) } else S.quad(a, v(a.x, LOW, a.z), v(b.x, LOW, b.z), b, 1) }
  }
  const walk = (ax: number, az: number, bx: number, bz: number, cx: number, cz: number) => { const mx = (ax + bx) >> 1, mz = (az + bz) >> 1; if (Math.abs(ax - cx) + Math.abs(az - cz) > 1 && err[mz * W + mx] > close) { walk(cx, cz, ax, az, mx, mz); walk(bx, bz, cx, cz, mx, mz) } else put([at(ax, az), at(bx, bz), at(cx, cz)]) }
  for (const t of ids) walk(t[0], t[1], t[2], t[3], t[4], t[5])
}
/** The carved things at the places, the same list for eyes and rules. */
export const STANDS = standing(GOALS, CAMPS)
/** Slab, leaning stone or any of the kit as it stands. */
export const spotOf = (q: Stone) => new Spot(q.x, turfY(q.x, q.z) - (q.sink ?? 0.15) * (q.n.startsWith('slab') ? 1 : q.s), q.z, q.s, q.yaw)
const OUT = 0.55
let made: MapData | null = null
export function hollowData(): MapData {
  if (made) return made; const S = new Solid(), breaks: MapData['breaks'] = []
  skin(S, -64, -76, 128, 1, (x, z) => Math.min(firm(x, z) + OUT, room(x, z) + 0.9), (x, z) => room(x, z) + 0.9 < firm(x, z) + OUT)
  for (const p of PIECES) { const a = S.tris; skin(S, p.x - 8, p.z - 8, 16, 1, (x, z) => loose(p, x, z) + OUT, () => false); breaks.push({ id: p.id, tris: [a, S.tris], at: p.at, p: v(p.x, turfY(p.x, p.z), p.z) }) }
  for (const q of STONES) S.stone(q.n, spotOf(q))
  standSolids(S, STANDS, turfY); for (const q of SLABS) { const s = spotOf(q); S.drum(q.x, s.y - 0.1, q.z, q.s * 1.05, 0.3, 7, 1, true, q.yaw, q.s * 0.86) }
  { const { x, z, yaw } = CRYSTAL, y = turfY(x, z), c = Math.cos(yaw), k = Math.sin(yaw), R = [[5.05, 3.75, -0.3], [4.95, 3.7, 1.3], [4.0, 2.9, 2.9], [2.2, 1.6, 3.9]].map(([a, b, h]) => Array.from({ length: 10 }, (_, i) => { const t = (i / 10) * 6.2832, X = Math.cos(t) * a, Z = Math.sin(t) * b; return v(x + X * c + Z * k, y + h, z + Z * c - X * k) })); for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) S.quad(R[r + 1][i], R[r + 1][(i + 1) % 10], R[r][(i + 1) % 10], R[r][i], 3); for (let i = 1; i < 9; i++) S.tri(R[3][0], R[3][i + 1], R[3][i], 3) }
  for (const s of [-1, 1]) { const y = turfY(HANDS.x * s, HANDS.z); const K = HANDS.s, H = (dx: number, dy: number) => v(s * (HANDS.x + dx * K), y + dy * K, HANDS.z); S.tube([H(-0.2, -1), H(-0.1, 2.5), H(0, 5), H(1.6, 7.6), H(2.9, 12.5)], 2.55 * K, 1.6 * K, 1e9, 8) }
  for (const l of ROOTS) { const p = curve(l, 1.4); for (let i = 0; i + 1 < p.length; i++) { const e = (q: V3, n: V3) => { const k = hyp(n.x - q.x, n.z - q.z); return { x: (-(n.z - q.z) / k) * ROOT_R, z: ((n.x - q.x) / k) * ROOT_R } }, A = e(p[i], p[i + 1]), B1 = i + 2 < p.length ? e(p[i + 1], p[i + 2]) : A, a = v(p[i].x + A.x, p[i].y, p[i].z + A.z), b = v(p[i].x - A.x, p[i].y, p[i].z - A.z), c = v(p[i + 1].x - B1.x, p[i + 1].y, p[i + 1].z - B1.z), d = v(p[i + 1].x + B1.x, p[i + 1].y, p[i + 1].z + B1.z), dn = (q: V3) => v(q.x, q.y - 1.5, q.z); S.quad(d, c, b, a, 2); S.quad(a, dn(a), dn(d), d, 2); S.quad(c, dn(c), dn(b), b, 2); S.quad(dn(a), dn(b), dn(c), dn(d), 2) } }
  for (const s of STACKS) S.drum(s.x, -19, s.z, s.r * 1.25, 19 + s.y, 8, 1, true, 0.3, s.r)
  const on = (x: number, z: number, up = 0) => v(x, turfY(x, z) + up, z)
  const d: MapData = {
    id: 'hollow', name: 'Moonhollow', sky: 'hollow', ground: S.geometry(), surf: Uint8Array.from(S.surf),
    spawns: [-1, 1].flatMap((s) => SPAWNS.map(([x, z]) => ({ team: s < 0 ? 0 : 1, p: on(x * s, z, 0.06), yaw: Math.atan2(-x * s, 4 - z) }))),
    goals: GOALS.map(({ x, z, ...g }) => ({ ...g, p: on(x, z) })), camps: CAMPS.map((c) => ({ p: on(c.x, c.z), yaw: c.yaw, n: 1 })), rails: RAILS.map((pts) => ({ pts })),
    geysers: [-1, 1].flatMap((s) => [{ p: on(s * 26.5, 2.6), v: v(s * 1.5, 19.5, -7), r: 1.7 }, { p: on(s * 23.6, -23), v: v(s * -13.5, 17.5, -6), r: 1.7 }]),
    blast: { c: v(0, 0, -2), r: 70, lo: -16, hi: 46 }, nav: [], breaks,
  }
  d.nav = walkNet(d, [...GOALS, ...CAMPS, ...SPAWNS.flatMap(([x, z]) => [{ x, z }, { x: -x, z }]), ...PIECES], { gap: 8.5, box: { x: -46, z: -48, w: 92, d: 92 }, avoid: (x, z) => ground(x, z) < 1.1 && !ROOTS.some((l) => pathDist(x, z, l).d < 0.8) })
  bridges(d.nav); return (made = d)
}
/** Ways over the roots, which the net is too wide for. */
function bridges(nav: MapData['nav']) {
  for (const l of ROOTS) { const p = curve(l, 5.5), ids = p.map((q, i) => { if (i === 0 || i === p.length - 1) { const s = Math.sign(q.x), e = i ? { x: s * 27.5, z: -16.5 } : { x: s * 3.4, z: -18.4 }; nav.push({ p: v(e.x, turfY(e.x, e.z), e.z), to: [] }) } else nav.push({ p: { ...q }, to: [] }); return nav.length - 1 }); ids.forEach((k, i) => { if (i) nav[k].to.push(ids[i - 1]); if (i + 1 < ids.length) nav[k].to.push(ids[i + 1]) })
    for (const k of [ids[0], ids[ids.length - 1]]) { const near = nav.map((n, i) => ({ i, d: hyp(n.p.x - nav[k].p.x, n.p.z - nav[k].p.z) + Math.abs(n.p.y - nav[k].p.y) * 3 })).filter((n) => !ids.includes(n.i)).sort((a, b) => a.d - b.d).slice(0, 3); for (const n of near) { nav[k].to.push(n.i); nav[n.i].to.push(k) } } }
}
