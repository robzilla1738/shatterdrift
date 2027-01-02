// What builders of maps share: outlines, ribbons of wall, light solids of stones and bones, and a net of waypoints walked out on the finished ground. No renderer here.
import { BufferGeometry, Float32BufferAttribute } from 'three'
import type { MapData, V3 } from '../core/types'
import { Ground, touch } from '../sim/ground'
import { Shape } from '../sim/testmap'
import { noise2, type Spot } from './nature/chance'
import { HULLS } from './hulls'
export type P2 = { x: number; z: number }
/** A closed line through points, softened and roughened, one point every `step` metres. */
export function outline(pts: readonly (readonly [number, number])[], step = 3, rough = 0.9, flip = false): P2[] {
  const n = pts.length, out: P2[] = []
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [-1, 0, 1, 2].map((k) => pts[(i + k + n) % n]), L = Math.hypot(c[0] - b[0], c[1] - b[1]), m = Math.max(1, Math.round(L / step))
    for (let k = 0; k < m; k++) { const t = k / m, f = (q: 0 | 1) => { const h = 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3), l = b[q] + (c[q] - b[q]) * t; return l + (h - l) * 0.75 }; out.push({ x: f(0), z: f(1) }) }
  }
  // The same roughness on both halves, half a turn apart, keeps the place fair.
  const r = out.map((p) => { const w = Math.sign(p.x || p.z) || 1, x = p.x * w, z = p.z * w; return { x: p.x + (noise2(x * 0.31, z * 0.31) - 0.5) * 2 * rough * w, z: p.z + (noise2(x * 0.31 + 40, z * 0.31 + 9) - 0.5) * 2 * rough * w } })
  return flip ? r.reverse() : r
}
/** Metres inside a closed line (negative outside). */
export function inside(x: number, z: number, l: readonly P2[]) {
  let d = 1e9, c = false; for (let i = 0, j = l.length - 1; i < l.length; j = i++) { const a = l[i], b = l[j], ex = b.x - a.x, ez = b.z - a.z, wx = x - a.x, wz = z - a.z, t = Math.min(1, Math.max(0, (wx * ex + wz * ez) / (ex * ex + ez * ez || 1))), q = (wx - ex * t) ** 2 + (wz - ez * t) ** 2; if (q < d) d = q; if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c }
  return (c ? 1 : -1) * Math.sqrt(d)
}
/** Outward (right hand of the walk) at each point of a line. */
export const normals = (l: readonly P2[], loop: boolean) => l.map((_, i) => { const n = l.length, a = l[loop ? (i - 1 + n) % n : Math.max(0, i - 1)], b = l[loop ? (i + 1) % n : Math.min(n - 1, i + 1)], x = -(b.z - a.z), z = b.x - a.x, k = Math.hypot(x, z) || 1; return { x: x / k, z: z / k } })
const v = (x: number, y: number, z: number): V3 => ({ x, y, z })
export class Solid extends Shape {
  get tris() { return this.surf.length }
  tri(a: V3, b: V3, c: V3, s = 1) { const n = this.pos.length / 3; for (const p of [a, b, c]) this.pos.push(p.x, p.y, p.z); this.idx.push(n, n + 1, n + 2); this.surf.push(s) }
  /** The lip and face of a cliff: a strip of ground `inn` metres deep, then straight down. The drop is on the right hand. */
  wall(l: readonly P2[], o: { top: (x: number, z: number) => number; foot: (x: number, z: number) => number; loop?: boolean; out?: number; inn?: number; cap?: boolean }) {
    const N = normals(l, !!o.loop), out = o.out ?? 0.75, inn = o.inn ?? 2.3, A: V3[] = [], B: V3[] = [], C: V3[] = []
    l.forEach((p, i) => { const n = N[i], y = o.top(p.x, p.z), q = { x: p.x - n.x * inn, z: p.z - n.z * inn }; A.push(v(q.x, o.top(q.x, q.z), q.z)); B.push(v(p.x + n.x * out, y - 0.03, p.z + n.z * out)); C.push(v(p.x + n.x * out, o.foot(p.x + n.x * out, p.z + n.z * out), p.z + n.z * out)) })
    for (let i = 0; i < l.length - (o.loop ? 0 : 1); i++) { const j = (i + 1) % l.length; this.quad(A[i], B[i], B[j], A[j], 0); this.quad(B[i], C[i], C[j], B[j], 1) }
    if (!o.loop && o.cap !== false) for (const i of [0, l.length - 1]) this.tri(A[i], B[i], C[i])
  }
  /** An upright prism: trunks, drums, shelves. */
  drum(x: number, y: number, z: number, r: number, h: number, sides = 6, s = 1, lid = true, turn = 0, r1 = r) { const P = (k: number, t: number) => { const a = turn + (k / sides) * 6.2832, q = t ? r1 : r; return v(x + Math.cos(a) * q, y + h * t, z + Math.sin(a) * q) }; for (let k = 0; k < sides; k++) { this.quad(P(k, 1), P(k + 1, 1), P(k + 1, 0), P(k, 0), s); if (lid && k > 0 && k < sides - 1) this.tri(P(0, 1), P(k + 1, 1), P(k, 1), s) } }
  /** A stone of the kit at a spot, turned and leaning just as the picture shows it. */
  stone(name: string, s: Spot) {
    const [p, t] = HULLS[name], c = Math.cos(s.yaw), q = Math.sin(s.yaw), V: V3[] = []
    for (let i = 0; i < p.length; i += 3) { const X = (p[i] / 100) * s.s, Y = (p[i + 1] / 100) * s.s, Z = (p[i + 2] / 100) * s.s, x = X * c + Z * q, z = Z * c - X * q; V.push(v(s.x + x + s.nx * Y, s.y + Y - x * s.nx - z * s.nz, s.z + z + s.nz * Y)) }
    for (let i = 0; i < t.length; i += 3) this.tri(V[t[i]], V[t[i + 1]], V[t[i + 2]])
  }
  /** A bone along points (straight pieces), as far up as `top`. */
  tube(pts: readonly V3[], r0: number, r1: number, top = 1e9, sides = 8) {
    const R: V3[][] = []; for (let i = 0; i < pts.length; i++) { const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z, l = Math.hypot(dx, dy, dz), d = v(dx / l, dy / l, dz / l), up = Math.abs(d.y) > 0.9 ? v(1, 0, 0) : v(0, 1, 0); let u = v(d.y * up.z - d.z * up.y, d.z * up.x - d.x * up.z, d.x * up.y - d.y * up.x); const k = Math.hypot(u.x, u.y, u.z); u = v(u.x / k, u.y / k, u.z / k); const w = v(d.y * u.z - d.z * u.y, d.z * u.x - d.x * u.z, d.x * u.y - d.y * u.x), r = r0 + (r1 - r0) * (i / (pts.length - 1)); R.push(Array.from({ length: sides }, (_, s) => { const q = (s / sides) * 6.2832, c = Math.cos(q) * r, e = Math.sin(q) * r; return v(p.x + u.x * c + w.x * e, p.y + u.y * c + w.y * e, p.z + u.z * c + w.z * e) })); if (p.y > top) break }
    for (let i = 0; i + 1 < R.length; i++) for (let s = 0; s < sides; s++) { const e = (s + 1) % sides; this.quad(R[i][s], R[i][e], R[i + 1][e], R[i + 1][s], 1) }
    for (const e of [R[0], R[R.length - 1]]) for (let s = 1; s < sides - 1; s++) this.tri(e[0], e[s], e[s + 1])
  }
  geometry() { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setIndex(this.idx); g.computeBoundingBox(); return g }
}
/** A curve through points, one every `step` metres. */
export function curve(p: readonly V3[], step = 1.5): V3[] {
  const out: V3[] = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], m = Math.max(1, Math.round(Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z) / step)), f = (q: 'x' | 'y' | 'z', t: number) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3); for (let k = 0; k < m; k++) out.push(v(f('x', k / m), f('y', k / m), f('z', k / m))) } out.push({ ...p[p.length - 1] }); return out
}
/** Waypoints for bots: the wanted places, and more strewn between them wherever a body can stand, joined where it can walk or safely drop. */
export function walkNet(d: MapData, want: readonly P2[], o: { gap?: number; box: { x: number; z: number; w: number; d: number }; avoid?: (x: number, z: number) => boolean; reach?: number }): MapData['nav'] {
  const g = new Ground(d), t = touch(), gap = o.gap ?? 9, R = 0.62, H = 1.9, P: V3[] = []
  const stand = (x: number, z: number): V3 | null => {
    if (o.avoid?.(x, z) || !g.below(t, x, 60, z, 0, 90) || t.n.y < 0.78) return null; let y = t.p.y; if (!g.below(t, x, y + 2.4, z, 0, 2.5)) return null; y = t.p.y
    if (g.feel(t, x, y + R + 0.25, z, R) || g.feel(t, x, y + H, z, R)) return null
    for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832; if (!g.below(t, x + Math.cos(a) * 1.5, y, z + Math.sin(a) * 1.5, 2, 3)) return null } return v(x, y, z)
  }
  const add = (x: number, z: number, near: number) => { for (let r = 0; r < 2.6; r += 0.5) for (let k = 0; k < (r ? 8 : 1); k++) { const p = stand(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r); if (p && P.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > near || Math.abs(q.y - p.y) > 3)) { P.push(p); return } } }
  for (const w of want) add(w.x, w.z, 2.5); const row = gap * 0.866
  for (let j = 0, z = o.box.z; z < o.box.z + o.box.d; j++, z += row) for (let x = o.box.x + (j % 2) * gap * 0.5; x < o.box.x + o.box.w; x += gap) add(x, z, gap * 0.62)
  const walk = (a: V3, b: V3) => {
    const L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L; let y = a.y
    for (let s = 0.4; s <= L; s += 0.4) {
      const x = a.x + dx * s, z = a.z + dz * s; if (o.avoid?.(x, z)) return false; if (!g.below(t, x, y, z, 1.1, 4.4)) return false; const ny = t.p.y, up = ny - y; if (up > 0.5 || (up > 0.02 && t.n.y < 0.7)) return false; y = ny
      if (g.feel(t, x, y + R + 0.35, z, R) && t.n.y < 0.62) return false; if (g.feel(t, x, y + H, z, R * 0.8)) return false
      for (const e of [-1.1, 1.1]) if (!g.below(t, x - dz * e, y, z + dx * e, 1.6, 5)) return false
    } return Math.abs(y - b.y) < 0.6
  }
  const reach = o.reach ?? gap * 1.55, to = P.map((a, i) => P.flatMap((b, j) => (i !== j && Math.hypot(a.x - b.x, a.z - b.z) < reach && walk(a, b) ? [j] : [])))
  // Only what can be reached from the first place, and can reach it, is kept.
  const flood = (next: number[][]) => { const s = new Set([0]), q = [0]; while (q.length) for (const k of next[q.pop()!]) if (!s.has(k)) { s.add(k); q.push(k) } return s }
  const back: number[][] = P.map(() => []); to.forEach((l, i) => l.forEach((k) => back[k].push(i))); const A = flood(to), B = flood(back), keep = P.map((_, i) => i).filter((i) => A.has(i) && B.has(i)), id = new Map(keep.map((i, k) => [i, k])); return keep.map((i) => ({ p: P[i], to: to[i].filter((k) => id.has(k)).map((k) => id.get(k)!) }))
}
