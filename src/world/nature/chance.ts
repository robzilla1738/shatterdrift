// Chance, noise and the places where things stand: plain numbers, no renderer, so the rules of a map can use them too.
export type Area = { x: number; z: number; w: number; d: number }
export type Mask = (x: number, z: number) => number
/** The firs now standing (a tree of `s` 1 is 12 m tall), so that an eye can be led round them. */
export const standingFirs: { x: number; y: number; z: number; s: number }[] = []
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
export class Spot { constructor(public x: number, public y: number, public z: number, public s: number, public yaw: number, public nx = 0, public nz = 0, public r = 0, public tint = 0) {} }

export type CliffOpts = { /** Metres down from the top. */ depth?: number; /** Size of the blocks; 1 is a 2.7 m wide, 4.7 m tall column. */ size?: number; /** Height of the lip at a place; the land's own by default. */ top?: (x: number, z: number) => number; /** Steps and shelves in front, 0..1. */ shelves?: number; moss?: number; wet?: number; seed?: number; /** Closed ring. */ loop?: boolean; /** No third row of shelves, far out and low, where a skin of rock shows the foot. */ near?: boolean; /** Ivy and herbs on the ledges, 0..1. */ dress?: number; solid?: boolean }
/** Where the blocks of a cliff stand. The path runs along the lip; the drop is on its right hand as you walk it. */
export function cliffSpots(path: readonly { x: number; z: number }[], o: CliffOpts, top: (x: number, z: number) => number) {
  const r = rng(o.seed ?? 3), S = o.size ?? 1.25, depth = o.depth ?? 12, sh = o.shelves ?? 0.6, blocks: Spot[][] = [[], [], [], [], []], ledge: Spot[] = [], hang: Spot[] = [], /** Blocks that only carry others; a skin of rock may stand for them. */ low = new Set<Spot>(), /** The course right at the lip; where a skin of rock reaches the turf some of it may be left out. */ rim = new Set<Spot>(), pts = o.loop ? [...path, path[0]] : path, step = 1.75 * S, H = 4.6
  let carry = 0; for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, ox = -dz, oz = dx; let d = carry
    for (; d < L; d += step * (0.8 + r() * 0.35)) {
      const x = a.x + dx * d, z = a.z + dz * d, y = top(x, z), big = noise2(x * 0.13 + 9, z * 0.13), face = Math.atan2(ox, oz)
      const put = (u: number, yy: number, s: number, dep: number) => { let at = yy; for (let k = 0; at > y - dep; k++) { const q = s * (1 + k * 0.1), X = x + ox * (u + k * 0.25 * s) + dx * (r() - 0.5) * 0.7, Z = z + oz * (u + k * 0.25 * s) + dz * (r() - 0.5) * 0.7; at -= H * q * (k ? 0.9 : 0.985); const w = (r() * 5) | 0, b = new Spot(X, at, Z, q, r() * 6.283, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06, r(), r()); if (k) low.add(b); else if (u < 0.3) rim.add(b); blocks[w].push(b) } }
      put((-0.6 + big * 0.35) * S, y - 0.06 - r() * 0.16, S * (0.95 + r() * 0.25), depth)
      // Shelves run on for a few blocks at one height, then step.
      const run = noise2(x * 0.17 + 31, z * 0.17 + 4), step1 = Math.floor(noise2(x * 0.11 + 60, z * 0.11) * 4), step2 = Math.floor(noise2(x * 0.09 + 90, z * 0.09) * 4), shelf = (u: number, drop: number, s: number) => { put(u, y - drop, s, depth); ledge.push(new Spot(x + ox * u, y - drop - 0.03, z + oz * u, 0.7 + r() * 0.5, r() * 6.28, 0, 0, r(), r())) }
      if (run > 0.72 - sh * 0.42) shelf((0.8 + r() * 0.3) * S, 0.45 + step1 * 0.75 * S + r() * 0.3, S * (0.8 + r() * 0.3))
      if (run > 0.86 - sh * 0.38 && r() < 0.85) shelf((1.9 + r() * 0.5) * S, 2.3 + step1 * 0.75 * S + step2 * 0.9 * S + r() * 0.35, S * (0.78 + r() * 0.35))
      if (!o.near && run > 0.98 - sh * 0.36 && r() < 0.7) shelf((3.0 + r() * 0.6) * S, 5.2 + step2 * 1.3 * S + r() * 0.5, S * (0.8 + r() * 0.35))
      if (r() < 0.5) hang.push(new Spot(x + ox * 0.62 * S, y - 0.1, z + oz * 0.62 * S, 0.7 + r() * 0.8, face, 0, 0, r(), r()))
    }
    carry = d - L
  }
  return { blocks, ledge, hang, low, rim }
}
