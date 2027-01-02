// Titan's Crest in numbers: the lie of the land, every stone, tree, rib and goal, and the light solids the rules run on. Half of it is written down; the other half is the same, half a turn about the middle.
// South (+z) is the blue side. From a spawn hill a slope runs through a gate of ribs to a meadow, then up the crest. West lies the big quarter with a well and a wood, east the small one with a Crown place; a pit and a land bridge part them from the other side.
import { standing, standSolids } from './standing'
import type { MapData, V3 } from '../core/types'
import { cliffSpots, fbm2, noise2, pathDist, rng, Spot, sstep } from './nature/chance'
import { Ground, touch } from '../sim/ground'
import { Solid, curve, inside, outline, walkNet, type P2 } from './land'
type XZ = [number, number]
const neg = (l: XZ[]): XZ[] => l.map(([x, z]) => [-x, -z])
const COAST: XZ[] = [[-66, -3], [-70, 9], [-66, 24], [-56, 35.5], [-43, 42], [-30, 45], [-21, 46.5], [-18.5, 52], [-22, 60], [-26, 69], [-22.5, 79], [-12, 85], [2, 86], [15, 83], [24, 75.5], [26, 66], [22, 57], [18.5, 51], [21.5, 44.5], [32, 42], [44, 37.5], [55, 30], [60.5, 23.5], [52, 20.2], [48.6, 18.6], [47.8, 14], [48.6, 9.9], [56, 9.2], [64, 8.6]]
const PIT: XZ[] = [[41.8, 9.8], [35, 8.2], [28.5, 8], [24.8, 12.4], [28, 17], [34.5, 18.6], [41.4, 18.4], [42.2, 14]]
export const LAND = outline([...COAST, ...neg(COAST)], 2.9, 0.75)
export const PITS = [outline([...PIT].reverse(), 2.4, 0.4), outline(neg([...PIT].reverse()), 2.4, 0.4)]
// PIT is written the same way round as the coast; a hole is walked the other way, so its drop too lies on the right.
const ring = (n: number, f: (a: number) => number, a0 = 0, a1 = 6.2832): XZ[] => Array.from({ length: n }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n, r = f(a); return [Math.cos(a) * r, -Math.sin(a) * r] })
const TOP = outline(ring(14, (a) => 13 + Math.sin(a * 4 + 0.7) * 0.9), 2.6, 0.5), wing = (w: number) => { const o: XZ[] = [], k = 9; for (let i = 0; i <= k; i++) { const a = -0.98 + (i / k) * 1.96; o.push([Math.cos(a) * 20.6 * w, -Math.sin(a) * 20.6 * w]) } for (let i = k; i >= 0; i--) { const a = -0.98 + (i / k) * 1.96; o.push([Math.cos(a) * 11 * w, -Math.sin(a) * 11 * w]) } return outline(o, 2.6, 0.4) }
/** Raised steps of the crest: everything inside stands at least so high. */
export const STEPS = [{ l: wing(1), y: 3.1 }, { l: wing(-1), y: 3.1 }, { l: TOP, y: 6.2 }]
/** How far inland (negative: over the cloud). */
export const inland = (x: number, z: number) => { let d = inside(x, z, LAND); for (const p of PITS) d = Math.min(d, -inside(x, z, p)); return d }

// ---------- places ----------
const pair = <T,>(x: number, z: number, f: (x: number, z: number, k: number) => T): T[] => [f(x, z, 0), f(-x, -z, 1)]
const G = (id: string, kind: MapData['goals'][0]['kind'], x: number, z: number, r: number, value = 1) => ({ id, kind, x, z, r, value })
export const GOALS = [G('A', 'well', -42, 17, 4.6), G('B', 'well', 0, 0, 4.6), G('C', 'well', 42, -17, 4.6), G('crest', 'crown', 0, 0, 5.5), G('south', 'crown', 38, 30.5, 5), G('north', 'crown', -38, -30.5, 5), G('east', 'crown', 57.5, -2, 5), G('west', 'crown', -57.5, 2, 5), G('dawn', 'shrine', 29, -1, 3.2), G('dusk', 'shrine', -29, 1, 3.2), G('anvil1', 'anvil', -10.5, 41, 2.6), G('anvil2', 'anvil', 10.5, -41, 2.6), G('titan', 'titan', 0, 0, 12)]
export const CAMPS = [...pair(-52, 26, (x, z, k) => ({ x, z, yaw: k ? -0.9 : 2.2, n: 1 })), ...pair(25, 29.5, (x, z, k) => ({ x, z, yaw: k ? -0.3 : 2.8, n: 1 }))]
/** How a well's four standing stones are turned, clear of walls and rails. */
export const wellTurn = (id: string) => (id === 'B' ? 1.45 : 0.65)
/** The carved things at the places, the same list for eyes and rules. */
export const STANDS = standing(GOALS.map((g) => ({ ...g, turn: wellTurn(g.id) })), CAMPS)
/** Long clear runs downhill, worn bare by sliding; the other half has them too, half a turn round. */
export const SLIDES: [number, number][][] = [[[1.5, 11], [1, 20], [0.5, 27], [-0.5, 35]], [[-5.6, 62], [-7.6, 58.5], [-8.5, 54], [-7.5, 47], [-5, 41]]]
const FLAT = [...GOALS.filter((g) => g.kind !== 'titan' && g.id !== 'crest' && g.id !== 'B').map((g) => ({ x: g.x, z: g.z, r: g.r })), ...CAMPS.map((c) => ({ x: c.x, z: c.z, r: 4 }))]
const roll = (x: number, z: number) => (fbm2(x * 0.045 + 5, z * 0.045, 3) + fbm2(5 - x * 0.045, -z * 0.045, 3) - 1) * 1.7, mound = (x: number, z: number, cx: number, cz: number, r: number, h: number) => h * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / (r * r))
const base = (x: number, z: number) => {
  const a = Math.abs(z), w = Math.abs(x), two = (cx: number, cz: number, r: number, h: number) => mound(x, z, cx, cz, r, h) + mound(x, z, -cx, -cz, r, h)
  const h = roll(x, z) * sstep(12, 24, Math.hypot(x, z)) + 4.8 * sstep(47, 64, a) + 1.4 * sstep(40, 62, w) + two(-42, 31, 11, 2) + two(-25, 30, 7, -0.5) + two(0, 35, 9, -0.7) + two(50, 27, 7, 0.8)
  return h * (1 - sstep(30, 14, a) * sstep(18, 8, w)) + 6.2 * sstep(31, 12.6, a) * sstep(17.5, 5.5, w)
}
/** Springs: each runs a few steps over the grass, then falls. `lip` is the last point on land. */
const RILLS: { p: XZ[]; w: number; deep: number }[] = [{ p: [[20.9, 9.6], [22.6, 10.4], [24.4, 11.4], [26.2, 12.0]], w: 1.1, deep: 11 }, { p: [[-38.5, 36.6], [-37.6, 39.4], [-37.9, 42.0], [-38.2, 45.6]], w: 1.5, deep: 26 }, { p: [[16.6, 54.5], [18.4, 55.6], [21.6, 56.4]], w: 1.2, deep: 26 }]
export const rills = [0, 1].flatMap((k) => RILLS.map((r) => ({ w: r.w, deep: r.deep, p: (k ? neg(r.p) : r.p).map(([x, z]) => ({ x, z })) })))
export const rillAt = (x: number, z: number) => { let d = 9; for (const r of rills) { const a = r.p[0]; if (Math.abs(a.x - x) < 14 && Math.abs(a.z - z) < 14) d = Math.min(d, pathDist(x, z, r.p).d / r.w) } return d }
const flats = FLAT.map((f) => ({ ...f, y: base(f.x, f.z) }))
/** Height of the land. `slack` draws the steps' edges in by so many metres (for the coarse solid, whose walls stand before them). */
export function height(x: number, z: number, slack = 0) {
  let h = base(x, z); for (const f of flats) { const d = Math.hypot(x - f.x, z - f.z); if (d < f.r + 5) h += (f.y - h) * sstep(f.r + 5, f.r - 0.5, d) }
  h -= 0.16 * sstep(1.3, 0.5, rillAt(x, z)); if (x * x + z * z < 676) for (const s of STEPS) { const d = inside(x, z, s.l); if (d > slack) h = Math.max(h, s.y + roll(x * 2, z * 2) * 0.05) } return h
}
/** What the height would be without the steps: the foot of their walls. */
const foot = (x: number, z: number) => { let h = base(x, z); if (x * x + z * z < 676) for (const s of STEPS) if (s.y < 6 && inside(x, z, s.l) > 0) h = Math.max(h, s.y); return h }

// ---------- three pieces that fall, each on both sides at once ----------
export const BREAKS = [{ id: 'rim', x: -59, z: 41.5, r: 12.5, at: 500 }, { id: 'brink', x: 52.8, z: 37.8, r: 9.2, at: 360 }, { id: 'hill', x: -28, z: 72, r: 10, at: 220 }].flatMap((b) => [{ ...b, half: 0 }, { ...b, x: -b.x, z: -b.z, half: 1 }])
export const broken = (x: number, z: number) => BREAKS.findIndex((b) => Math.hypot(x - b.x, z - b.z) < b.r)

// ---------- stones ----------
type Put = [name: string, x: number, z: number, size: number, yaw: number, sink: number, lx?: number, lz?: number]
const STONES: Put[] = [
  // spawn hill
  ['outcrop0', -6.9, 69.0, 1.2, 0.9, 1.15, 0.12, 0.08], ['outcrop1', 7.4, 67.6, 1.25, 2.6, 1.15, -0.14, 0.1], ['scan1', -11.2, 66.6, 0.75, 2, 0.2], ['boulder1', -13.6, 64, 0.8, 1, 0.3], ['boulder0', 13.8, 68, 0.85, 2, 0.3], ['scan3', 15.5, 75, 0.9, 0.4, 0.3], ['tooth1', -16.5, 76, 1.2, 1.1, 0.2],
  // the slope and the gate
  ['scan0', 6.5, 54, 1.0, 1, 0.25], ['boulder2', -5.5, 51.5, 0.85, 0.4, 0.3], ['outcrop2', 9.5, 45.5, 0.85, 1.9, 0.8, 0.06, -0.08],
  // the meadow under the crest
  ['outcrop0', -14.5, 30.5, 1.0, 3.6, 0.9, 0.08, -0.08], ['scan3', 2.5, 36.5, 0.95, 2.2, 0.35], ['boulder3', -5.2, 29.5, 1.0, 1.2, 0.35], ['scan1', 13.5, 34.5, 1.05, 0.2, 0.3], ['outcrop1', 16.8, 22.8, 0.85, 5.2, 0.85, -0.05, 0.05], ['boulder0', 5.0, 24.2, 0.9, 2.4, 0.35],
  // round the crest
  ['scan0', 17.2, 5.5, 0.95, 2.8, 0.25], ['boulder1', 16.4, -6.2, 1.05, 0.5, 0.3], ['tooth0', 24.6, 4.6, 1.2, 0.3, 0.2], ['scan2', 33.2, -5.8, 1.1, 1.2, 0.3], ['boulder2', 23.4, -12.2, 1.1, 2.0, 0.35],
  // west quarter: well A and the wood
  ['outcrop2', -50.5, 21.8, 0.95, 0.4, 0.85, 0.07, 0.05], ['scan3', -34, 13.2, 1.05, 1.0, 0.35], ['boulder3', -45.5, 8.2, 1.1, 2.9, 0.35], ['crag1', -61, 13.5, 0.62, 0.6, 0.6], ['scan1', -37.5, 25.5, 1.0, 2.6, 0.3], ['boulder0', -28.5, 21.5, 1.05, 0.9, 0.35], ['tooth2', -47, 35.5, 1.3, 0.7, 0.2], ['outcrop1', -30, 37, 1.0, 4.2, 0.95, 0.08, 0.05], ['boulder2', -22.5, 13.2, 1.0, 1.9, 0.35], ['scan0', -52.5, 11.8, 0.95, 3.4, 0.25], ['boulder1', -24, 33.6, 0.9, 5, 0.3],
  // east quarter
  ['outcrop0', 45.5, 27.3, 0.9, 2.2, 0.85, -0.06, 0.06], ['scan1', 31, 24.4, 1.0, 1.5, 0.3], ['boulder3', 32.5, 36.8, 0.95, 0.2, 0.35], ['tooth1', 20.3, 36.2, 1.15, 2.4, 0.2], ['boulder0', 52.5, 24.6, 0.8, 1.2, 0.3],
  // the east tip
  ['scan3', 50.5, 4.6, 1.0, 2.7, 0.35], ['outcrop2', 61.5, 3.9, 0.85, 1.0, 0.8, -0.06, 0.04], ['boulder1', 43.5, 3.2, 1.05, 0.7, 0.35], ['tooth0', 50.2, -6.5, 1.2, 2.2, 0.2], ['scan0', 37, 1.8, 1.0, 1.7, 0.25],
]
/** Hewn blocks of old titan work: x, z, half length, height, half depth, turn, lean. Made to be broken upon. */
export type Block = { x: number; y: number; z: number; w: number; h: number; d: number; yaw: number; tilt: number; seed: number; sign: boolean }
const BLOCKS: [number, number, number, number, number, number, number?][] = [
  // tall ones on the crest
  [8.9, -5.6, 1.35, 2.9, 0.5, 0.96], [6.2, 8.6, 1.35, 2.6, 0.5, -0.62],
  // meadow and gate
  [-9.4, 35.6, 2.5, 1.5, 0.55, 0.35], [8.2, 39.6, 2.3, 1.3, 0.5, -0.5], [-12.8, 24.2, 2.1, 2.4, 0.5, 1.15], [9.8, 30.2, 1.9, 2.3, 0.5, 0.75], [-3.6, 20.4, 1.7, 1.2, 0.45, 0.1],
  // well A
  [-42.6, 24.6, 2.6, 2.6, 0.55, 0.08], [-35.6, 18.6, 2.2, 1.5, 0.5, 1.45], [-48.3, 14.6, 2.2, 2.4, 0.5, 1.9], [-39.5, 8.4, 2.5, 1.5, 0.5, -0.3],
  // wood and paths
  [-32.5, 29.5, 2.2, 2.2, 0.5, 0.8], [-25.3, 25.8, 1.8, 1.3, 0.5, -0.4],
  // east quarter and tip
  [37.5, 37.2, 2.3, 2.4, 0.5, 0.25], [43.9, 32.9, 2.0, 1.5, 0.5, 1.2], [33.3, 30.6, 1.9, 1.5, 0.5, 1.6], [57, 5.0, 2.3, 2.3, 0.5, 0.1], [52.4, 0.2, 2.0, 1.5, 0.5, 1.35], [33, 3.4, 1.9, 2.2, 0.5, 0.15], [30.6, -7.2, 2.0, 1.4, 0.5, -0.35],
]
const turn = (k: number, x: number, z: number): [number, number] => (k ? [-x, -z] : [x, z])
export const stones = new Map<string, Spot[]>()
for (const k of [0, 1]) for (const [n, x, z, s, yaw, sink, a = 0, b = 0] of STONES) { const [X, Z] = turn(k, x, z), q = k ? -1 : 1; if (!stones.has(n)) stones.set(n, []); stones.get(n)!.push(new Spot(X, height(X, Z) - sink * s * (n.startsWith('outcrop') ? 1 : 0.9), Z, s, yaw + k * Math.PI, a * q, b * q, noise2(X, Z), noise2(Z, X))) }
export const blocks: Block[] = [0, 1].flatMap((k) => BLOCKS.map(([x, z, w, h, d, yaw], i) => { const [X, Z] = turn(k, x, z), c = Math.cos(yaw) * w, s = Math.sin(yaw) * w, y = Math.min(height(X, Z), height(X + c * (k ? -1 : 1), Z - s * (k ? -1 : 1)), height(X - c * (k ? -1 : 1), Z + s * (k ? -1 : 1))) - 0.25; return { x: X, y, z: Z, w, h: h + 0.25, d, yaw: yaw + k * Math.PI, tilt: 0, seed: i * 2 + k, sign: h > 2 } }))

// ---------- ribs ----------
export type Rib = { pts: V3[]; r0: number; r1: number; block: number; signs: number[]; face: V3; seed: number }
const P3 = (a: [number, number, number][], k: number): V3[] => a.map(([x, y, z]) => ({ x: k ? -x : x, y, z: k ? -z : z }))
const RIBS: { p: [number, number, number][]; r0: number; r1: number; block: number; signs: number[]; face: [number, number, number] }[] = [
  { p: [[13.4, -4, 47.5], [17.6, 2, 47], [21.6, 9.5, 46.4], [24.2, 18.5, 45.6], [24.6, 28, 44.6], [21.4, 37.5, 43.4]], r0: 3.8, r1: 1.65, block: 6.4, signs: [13, 19.6, 32.5], face: [-0.5, 0.2, 1] },
  { p: [[-13.4, -4, 46.5], [-17.6, 2, 46], [-21.6, 9.5, 45.6], [-24.2, 18.5, 44.9], [-24.6, 28, 44], [-21.4, 37.5, 42.8]], r0: 3.8, r1: 1.65, block: 6.4, signs: [13, 19.6, 26], face: [0.5, 0.2, 1] },
  { p: [[61, -5, -12.5], [66, 2, -13.5], [70.5, 12, -13], [70.5, 24, -11], [65, 35, -8.5], [56, 42, -6]], r0: 4.6, r1: 1.5, block: 7.4, signs: [15, 24, 33], face: [-1, 0.1, 0.4] },
  { p: [[56, -5, 26.5], [62, 2, 28], [67, 11, 28.5], [67.8, 21, 27.5], [63.5, 30, 25.5]], r0: 3.65, r1: 1.6, block: 6.8, signs: [14, 22], face: [-1, 0.1, -0.3] },
]
export const ribs: Rib[] = [0, 1].flatMap((k) => RIBS.map((r, i) => ({ pts: P3(r.p, k), r0: r.r0, r1: r.r1, block: r.block, signs: r.signs, face: P3([r.face], k)[0], seed: 11 + i * 3 + k })))
/** Ribs that broke long ago and lie in the grass. */
const LYING: { a: XZ; b: XZ; r: number }[] = [{ a: [-35.5, 33.5], b: [-26.8, 28.8], r: 1.35 }, { a: [39.5, 23.6], b: [46.2, 23.2], r: 1.1 }, { a: [-60.5, 20.5], b: [-58.5, 27.5], r: 1.3 }]
export const lying = [0, 1].flatMap((k) => LYING.map((l, i) => { const [ax, az] = turn(k, ...l.a), [bx, bz] = turn(k, ...l.b), m = [(ax + bx) / 2, (az + bz) / 2]; const y = (x: number, z: number, e: number) => height(x, z) + l.r * 0.35 + e; return { pts: [{ x: ax, y: y(ax, az, -0.1), z: az }, { x: m[0], y: y(m[0], m[1], 0.25), z: m[1] }, { x: bx, y: y(bx, bz, -0.05), z: bz }], r0: l.r, r1: l.r * 0.86, seed: 40 + i * 2 + k } }))

// ---------- winds and rails ----------
const E3 = (x: number, y: number, z: number, k: number): V3 => ({ x: k ? -x : x, y, z: k ? -z : z })
export const SHELF = { x: 30.5, z: 12.8, y: -6.5, r: 3.6 }
export const geysers = [0, 1].flatMap((k) => [
  { x: 23.6, z: -6.6, v: [-5.2, 19, 0.9] as const }, { x: -11.8, z: 21.2, v: [3.2, 20, -3.4] as const }, { x: SHELF.x, z: SHELF.z, v: [-2.6, 24, -4.6] as const, y: SHELF.y }, { x: -22.4, z: 68, v: [5, 21, -9] as const },
].slice(0, 3).map((g) => { const [x, z] = turn(k, g.x, g.z); return { p: { x, y: g.y ?? height(x, z), z }, v: E3(g.v[0], g.v[1], g.v[2], k), r: 1.7 } }))
export const rails = [0, 1].flatMap((k) => [
  curve([E3(17.5, 7.6, 70, k), E3(24.5, 8.2, 62, k), E3(30, 7.8, 53, k), E3(38.5, 6.6, 46.5, k), E3(50, 5.4, 40, k), E3(61, 4.8, 30, k), E3(65.5, 4.4, 19, k), E3(62.5, 3.9, 9.5, k), E3(56, 3.3, 4.4, k)], 2),
  curve([E3(9.8, 8.0, 5.4, k), E3(16.5, 8.3, 8.6, k), E3(24, 7.4, 12, k), E3(33, 5.8, 16.2, k), E3(40.5, 4.4, 21, k), E3(44.5, 3.4, 25, k)], 2)])

// ---------- cliffs ----------
export type Cliff = { path: P2[]; loop: boolean; size: number; depth: number; top: (x: number, z: number) => number; spots: ReturnType<typeof cliffSpots> }
const sure = (x: number, z: number) => height(x, z), cliff = (path: P2[], o: { loop?: boolean; near?: boolean; size: number; depth: number; shelves: number; seed: number }, top = sure): Cliff => ({ path, loop: !!o.loop, size: o.size, depth: o.depth, top, spots: cliffSpots(path, o, top) })
/** Runs of a closed line where a test holds. */
function runs(l: P2[], ok: (p: P2, i: number) => boolean) { const n = l.length, f = l.map(ok), out: P2[][] = []; if (f.every(Boolean)) return [l]; const s = f.indexOf(false); let run: P2[] = []; for (let k = 0; k <= n; k++) { const i = (s + k) % n; if (f[i] && k < n) run.push(l[i]); else { if (run.length > 1) out.push(run); run = [] } } return out }
const bridge = (p: P2) => Math.abs(Math.abs(p.x) - 45) < 4.6 && Math.abs(Math.abs(p.z) - 14) < 6 && p.x * p.z > 0
/** Not on a falling piece; runs a little way past the crack, so nothing gapes. */
const whole = (p: P2) => !BREAKS.some((b) => Math.hypot(p.x - b.x, p.z - b.z) < b.r - 2.2)
/** Where each piece parts from the land, walked with the piece on the right. */
export const cuts = BREAKS.map((b) => { const arc: P2[] = []; for (let k = 0; k <= 64; k++) { const a = (k / 64) * 6.2832, w = b.half ? a + Math.PI : a; arc.push({ x: b.x + Math.cos(w) * b.r, z: b.z + Math.sin(w) * b.r }) } arc.pop(); const r = runs(arc, (p) => inland(p.x, p.z) > 0.3).sort((p, q) => q.length - p.length)[0]; return r.filter((_, i) => i % 3 === 0 || i === r.length - 1) })
export const cliffs = {
  coast: runs(LAND, (p) => whole(p) && !bridge(p)).map((p, i) => cliff(p, { near: true, size: 1.3, depth: 15, shelves: 0.7, seed: 4 + i })),
  pits: PITS.map((p, i) => cliff(p, { loop: true, size: 1.1, depth: 11, shelves: 0.35, seed: 31 + i })),
  bridges: [...runs(LAND, bridge)].map((p, i) => cliff(p, { size: 0.72, depth: 2.6, shelves: 0, seed: 60 + i })),
  steps: STEPS.flatMap((s, k) => runs(s.l, (p) => s.y - foot(p.x * 1.07, p.z * 1.07) > 0.7).map((p, i) => cliff(p, { size: k === 2 ? 0.74 : 0.7, depth: 3.2, shelves: 0.2, seed: 70 + k * 4 + i }, () => s.y))),
  /** Outer lip of each falling piece, then the fresh face it leaves behind. */
  falling: BREAKS.map((b, k) => cliff(runs(LAND, (p) => Math.hypot(p.x - b.x, p.z - b.z) < b.r + 1.5).sort((p, q) => q.length - p.length)[0], { near: true, size: 1.3, depth: 9, shelves: 0.4, seed: 90 + k })),
  scars: cuts.map((p, k) => cliff(p, { size: 1.15, depth: 11, shelves: 0.1, seed: 100 + k })),
}

// ---------- firs ----------
const clear = (x: number, z: number, r: number) => { for (const g of GOALS) if (g.kind !== 'titan' && Math.hypot(x - g.x, z - g.z) < g.r + r) return false; for (const c of CAMPS) if (Math.hypot(x - c.x, z - c.z) < 4.5 + r) return false; for (const g of geysers) if (Math.hypot(x - g.p.x, z - g.p.z) < 2.6 + r) return false; for (const l of stones.values()) for (const s of l) if (Math.hypot(x - s.x, z - s.z) < s.s * 1.5 + 0.5) return false; for (const b of blocks) if (Math.hypot(x - b.x, z - b.z) < b.w + 1) return false; for (const l of rails) for (const p of l) if (Math.hypot(x - p.x, z - p.z) < 2.2) return false; for (const l of lying) for (const p of l.pts) if (Math.hypot(x - p.x, z - p.z) < 3.4) return false; if (rillAt(x, z) < 2.4) return false; for (const r of ribs) for (const p of r.pts.slice(0, 2)) if (Math.hypot(x - p.x, z - p.z) < r.r0 + 1.2) return false; return true }
/** Woods: centre, radius, how thick. */
const WOODS: [number, number, number, number][] = [[-44, 31.5, 9, 0.9], [-33, 38.5, 6.5, 0.9], [-29, 17, 5, 0.55], [-60, 9, 5, 0.5], [26, 38, 5, 1], [43.5, 35, 4.5, 0.8], [-24, 38.5, 4.5, 1], [57, 15.2, 4, 0.6], [22.5, 21, 4.5, 0.5], [37, -6.5, 4, 0.45], [-22.5, 76.5, 4.5, 1], [22, 74, 4.5, 1], [18.5, 60.5, 3, 0.9], [-19, 61, 3, 0.8], [-63, -2, 4, 0.6], [-15.5, 54.5, 2.6, 0.9], [15, 52.6, 2.4, 0.9], [-17.5, 39.5, 4, 0.9], [16.5, 39.5, 3.4, 0.9], [-20, 27.5, 3.4, 0.6], [20, 68, 3.4, 0.9], [-21, 67, 3, 0.7]]
export const firs: Spot[] = []
{ const r = rng(77), half: Spot[] = []; for (const [cx, cz, rad, thick] of WOODS) for (let i = 0; i < rad * rad * 3 * thick; i++) { const a = r() * 6.2832, d = rad * Math.sqrt(r()), x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d, s = 0.58 + r() * 0.55 * (1 - d / rad / 2), i2 = inland(x, z); if (i2 < 1.5 || Math.hypot(x, z) < 22 || !clear(x, z, 0.8) || half.some((q) => Math.hypot(q.x - x, q.z - z) < 2.7)) continue; if (broken(x, z) < 0) half.push(new Spot(x, 0, z, s, r() * 6.28, 0, 0, r(), r())) } for (const k of [0, 1]) for (const s of half) { const [x, z] = turn(k, s.x, s.z); firs.push(new Spot(x, height(x, z) - 0.1, z, s.s, s.yaw + k * 1.7, 0, 0, k ? 1 - s.r : s.r, k ? 1 - s.tint : s.tint)) } }

// ---------- what the rules stand on ----------
let made: MapData | null = null
/** Patches every spot of firm land that the coarse pieces left open or too low, so nobody ever drops through a seam. */
function darn(s: Solid, near: (x: number, z: number) => number) {
  const g = new Ground({ ground: s.geometry(), surf: Uint8Array.from(s.surf) } as MapData), t = touch(), H = (x: number, z: number): V3 => ({ x, y: height(x, z) - 0.02, z })
  const go = (x0: number, x1: number, z0: number, z1: number, w: number) => { for (let x = x0; x < x1; x += w) for (let z = z0; z < z1; z += w) {
    const q = near(x, z), up = x * x + z * z < 700; if (q < -2 || (q > 4 && !up)) continue; const i = inland(x, z); if (i < 0.2 || (i > 3 && !up)) continue; const y = height(x, z); if (g.below(t, x, y + 0.5, z, 0, 1.15) || broken(x, z) >= 0) continue
    const r = Math.max(w < 0.2 ? 0.22 : 0.35, w * 0.7), c = [H(x - r, z - r), H(x - r, z + r), H(x + r, z + r), H(x + r, z - r)], ys = c.map((p) => p.y); if (Math.max(...ys) - Math.min(...ys) < (w < 0.2 ? 2.7 : up ? 1.9 : 1.2)) s.quad(c[0], c[1], c[2], c[3], 0)
  } }
  go(-71.5, 72, -88, 88, 0.5); for (const k of [-1, 1]) go(k < 0 ? -52.5 : 47.5, k < 0 ? -47.5 : 52.5, k < 0 ? -21.5 : 7.5, k < 0 ? -7.5 : 21.5, 0.2); for (const k of [-1, 1]) { go(k * 45.5 - 0.9, k * 45.5 + 0.9, k * -40.25 - 0.9, k * -40.25 + 0.9, 0.12); go(k * 9.8 - 0.9, k * 9.8 + 0.9, k * -8.3 - 0.9, k * -8.3 + 0.9, 0.12) } // closer looks at the narrow seams: the land bridges, one turn of the coast, one step of the hill
}
export function crestData(): MapData {
  if (made) return made; const s = new Solid(), C = 1.6, N = 110, at = (i: number) => (i - N / 2) * C, Hs = new Float32Array((N + 1) * (N + 1)), I = new Float32Array((N + 1) * (N + 1)), q = (i: number, j: number): V3 => ({ x: at(i), y: Hs[j * (N + 1) + i], z: at(j) })
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = at(i), z = at(j), k = j * (N + 1) + i; I[k] = Math.abs(x) < 74 && Math.abs(z) < 89 ? inland(x, z) : -9; if (I[k] > -2) Hs[k] = height(x, z, 1.3) }
  const cell = (want: number) => { for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i, low = Math.min(I[k], I[k + 1], I[k + N + 1], I[k + N + 2]); if (low < 0.1) continue; let b = -1; for (const [a, c] of [[0, 0], [1, 0], [0, 1], [1, 1]]) b = Math.max(b, broken(at(i + a), at(j + c))); if (b !== want) continue; const [p, r, t, u] = [q(i, j), q(i, j + 1), q(i + 1, j + 1), q(i + 1, j)]; if (Math.abs(p.y - t.y) < Math.abs(r.y - u.y)) { s.tri(p, r, t, 0); s.tri(p, t, u, 0) } else { s.tri(p, r, u, 0); s.tri(u, r, t, 0) } } }
  cell(-1); const down = (d: number) => (x: number, z: number) => height(x, z) - d
  for (const c of [...cliffs.coast, ...cliffs.pits]) s.wall(c.path, { top: c.top, foot: down(c.loop ? 12 : 14), loop: c.loop })
  for (const c of cliffs.bridges) s.wall(c.path, { top: c.top, foot: down(3.2), out: 0.55, inn: 2 })
  for (const c of cliffs.steps) s.wall(c.path, { top: c.top, foot: (x, z) => foot(x, z) - 0.6, out: 0.5, inn: 3.4, loop: c.loop })
  for (const c of cliffs.scars) s.wall(c.path, { top: c.top, foot: down(12), inn: 2.3, out: 0.3, cap: false })
  // Under the land bridges, so nobody rises through them.
  for (const k of [-1, 1]) for (const z of [10, 14]) s.quad({ x: k * 42, y: height(k * 42, k * z) - 3.1, z: k * z }, { x: k * 48.4, y: height(k * 48, k * z) - 3.1, z: k * z }, { x: k * 48.4, y: height(k * 48, k * (z + 4)) - 3.1, z: k * (z + 4) }, { x: k * 42, y: height(k * 42, k * (z + 4)) - 3.1, z: k * (z + 4) }, 1)
  for (const c of [...cliffs.coast, ...cliffs.pits, ...cliffs.steps]) for (const l of c.spots.ledge) { const r = c.size * 0.92, t = c.top(l.x, l.z); if (t - l.y < 8) s.drum(l.x, l.y - 2.2, l.z, r, 2.2, 6, 1) }
  for (const k of [-1, 1]) s.drum(SHELF.x * k, SHELF.y - 3, SHELF.z * k, SHELF.r, 3, 9, 1)
  for (const [n, l] of stones) for (const p of l) s.stone(n, p); for (const b of blocks) s.block(b.x, b.y, b.z, b.w, b.h, b.d, b.yaw, 1)
  for (const r of ribs) s.tube(curve(r.pts, 3), r.r0, r.r1, 16, 8); for (const r of lying) s.tube(r.pts, r.r0, r.r1, 1e9, 7); for (const f of firs) s.drum(f.x, f.y - 0.3, f.z, 0.3 * f.s, 7 * f.s, 5, 2, false, 0, 0.16 * f.s)
  // The stonework of the places, as dressing.ts sets it up.
  standSolids(s, STANDS, height); for (const g of GOALS) { const y = (x: number, z: number) => height(x, z)
    if (g.kind === 'crown' && g.r <= 5.2) for (let k = 0; k < 5; k++) { const w = (k / 5) * 6.2832 + 0.3, x = g.x + Math.sin(w) * (g.r + 0.35), z = g.z + Math.cos(w) * (g.r + 0.35); s.block(x, y(x, z) - 0.3, z, 0.37, 0.95, 0.24, w, 1) } }
  const breaks: MapData['breaks'] = BREAKS.map((b, k) => { const a = s.tris; cell(k); const c = cliffs.falling[k]; s.wall(c.path, { top: c.top, foot: down(8) }); const x = b.x * (1 - (b.r * 0.45) / Math.hypot(b.x, b.z)), z = b.z * (1 - (b.r * 0.45) / Math.hypot(b.x, b.z)); return { id: b.id + b.half, tris: [a, s.tris], at: b.at, p: { x, y: height(x, z), z } } })
  darn(s, (x, z) => I[Math.round(z / C + N / 2) * (N + 1) + Math.round(x / C + N / 2)]); const P = (x: number, z: number, up = 0): V3 => ({ x, y: height(x, z) + up, z }), goals = GOALS.map((g) => ({ id: g.id, kind: g.kind, p: P(g.x, g.z), r: g.r, value: g.value }))
  made = {
    id: 'crest', name: "Titan's Crest", sky: 'crest', ground: s.geometry(), surf: Uint8Array.from(s.surf), goals, camps: CAMPS.map((c) => ({ p: P(c.x, c.z), yaw: c.yaw, n: c.n })),
    spawns: ([[0, 76.5], [-4.5, 74.5], [4.5, 74.5], [0, 70.5], [-15.5, 71], [16, 71.5]] as XZ[]).flatMap(([x, z]) => pair(x, z, (X, Z, k) => ({ team: k, p: P(X, Z, 0.05), yaw: k ? 0 : Math.PI }))),
    rails: rails.map((pts) => ({ pts })), geysers, blast: { c: { x: 0, y: 0, z: 0 }, r: 112, lo: -26, hi: 62 }, nav: [], breaks,
  }
  made.nav = walkNet(made, [{ x: 0, z: 74 }, { x: 0, z: -74 }, ...goals.map((g) => g.p), ...CAMPS, ...pair(45, 14, (x, z) => ({ x, z })), ...pair(45, 21.5, (x, z) => ({ x, z })), ...pair(45, 6.5, (x, z) => ({ x, z }))], { gap: 9.5, box: { x: -72, z: -88, w: 144, d: 176 }, avoid: (x, z) => broken(x, z) >= 0 }); return made
}
/** A corner of the same land to practise in: you on the hill, still figures down the slope, one golem. */
export function rangeData(): MapData {
  const d = crestData(), P = (x: number, z: number): V3 => ({ x, y: height(x, z) + 0.05, z }); return { ...d, id: 'range', name: 'Proving Ground', goals: [], breaks: [], camps: [{ p: P(13, 27.5), yaw: 0.2, n: 1 }], spawns: [{ team: 0, p: P(0, 60), yaw: Math.PI }, { team: 0, p: P(-9, 58), yaw: Math.PI }, { team: 0, p: P(9, 58), yaw: Math.PI }, { team: 1, p: P(0, 50), yaw: 0 }, { team: 1, p: P(-3.5, 41), yaw: 0 }, { team: 1, p: P(4.5, 32), yaw: 0 }] }
}
