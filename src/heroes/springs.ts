import * as THREE from 'three/webgpu'
import { clamp, qdiv, qmul, qrot, qswing } from './math'
// Cloth and hair on chains of bones: each joint is a weight on a stick that wants its drawn shape, is late to follow, feels wind, and stays out of the legs and back.
export type Spring = { /** Pull back to the drawn shape, 1/s. */ stiff: number; /** Speed kept each second's 60th. */ keep: number; gravity: number; /** Share of the body's own travel it does not feel. */ carry: number; wind: number; r: number; /** Least cosine from the drawn direction. */ most: number; /** The same for joints below the first. */ next: number }
const S = (stiff: number, keep: number, gravity: number, carry: number, wind: number, r: number, most: number, next = most): Spring => ({ stiff, keep, gravity, carry, wind, r, most, next })
export const SPRING: Record<string, Spring> = { cloak: S(13, 0.91, 11, 0.87, 0.9, 0.085, 0.2), mantle: S(20, 0.85, 17, 0.87, 0.8, 0.085, 0.45, 0.8), skirt: S(16, 0.87, 6, 0.84, 0.6, 0.026, 0.3), tail: S(12, 0.91, 6, 0.62, 1.1, 0.035, -0.2), tab: S(20, 0.87, 5, 0.84, 0.7, 0.03, 0.2), hair: S(60, 0.88, 3, 0.72, 0.6, 0, 0.5), hood: S(70, 0.84, 0, 0.72, 0.3, 0, 0.8), gown: S(14, 0.88, 6, 0.83, 0.7, 0.05, 0.25), ribbon: S(4.5, 0.93, 9, 0.55, 0.8, 0.03, -0.96), silk: S(4, 0.93, 2.5, 0.45, 1.5, 0.02, -0.8), plate: S(34, 0.84, 9, 0.8, 0.05, 0, 0.72), other: S(40, 0.86, 3, 0.7, 0.5, 0, 0.3) }
type Joint = { b: THREE.Bone; parent: THREE.Object3D; len: number; col: number; row: number; s: Spring; soft: number }
/** A capsule in the way: from bone a to bone b (places in their own space), radius. */
export type Bar = { a: THREE.Object3D; b: THREE.Object3D; r: number; za?: number; zb?: number }
export class Springs {
  private j: Joint[] = []; private tip: Float64Array; private old: Float64Array; private rest: Float32Array; private dir: Float32Array; private q: Float64Array; private side: { a: number; b: number; d: number }[] = []; private bars: Bar[]; private bp: Float64Array; private fresh = true; private late = 0; private t = 0; private lx = 0; private ly = 0; private lz = 0; readonly wind = new THREE.Vector3(0.6, 0, 0.3)
  constructor(root: THREE.Object3D, bars: Bar[]) {
    const all = new Map<string, THREE.Bone>(); root.traverse((o) => { if (/^sp_/.test(o.name) && !all.has(o.name)) all.set(o.name, o as THREE.Bone) }); const names = [...all.keys()].filter((n) => !n.endsWith('_end')).sort((a, b) => a.localeCompare(b, 'en', { numeric: true })), rows = new Map<string, number>()
    for (const n of names) { const [, g, c, r] = n.split('_'), nx = all.get(`sp_${g}_${c}_${+r + 1}`) ?? all.get(`sp_${g}_${c}_end`); if (!nx) continue; rows.set(n, this.j.length); const b = all.get(n)!; this.j.push({ b, parent: b.parent!, len: nx.position.length(), col: +c, row: +r, s: SPRING[g] ?? SPRING.other, soft: 1 / (1 + +r * 0.35) }) }
    const n = this.j.length; this.tip = new Float64Array(n * 3); this.old = new Float64Array(n * 3); this.rest = new Float32Array(n * 4); this.dir = new Float32Array(n * 3); this.q = new Float64Array(n * 4 + 24); this.bars = bars; this.bp = new Float64Array(bars.length * 6)
    this.j.forEach((j, i) => { j.b.quaternion.toArray(this.rest, i * 4); const m = /^sp_([^_]+)_(\d+)_(\d+)$/.exec(j.b.name)!, nx = all.get(`sp_${m[1]}_${m[2]}_${+m[3] + 1}`) ?? all.get(`sp_${m[1]}_${m[2]}_end`)!; nx.position.clone().normalize().toArray(this.dir, i * 3) })
    root.updateMatrixWorld(true); const a = new THREE.Vector3(), b = new THREE.Vector3(), end = (j: Joint, o: THREE.Vector3, i: number) => o.fromArray(this.dir, i * 3).multiplyScalar(j.len).applyMatrix4(j.b.matrixWorld)
    this.j.forEach((j, i) => { const m = /^sp_([^_]+)_(\d+)_(\d+)$/.exec(j.b.name)!, k = rows.get(`sp_${m[1]}_${+m[2] + 1}_${m[3]}`); if (k !== undefined) this.side.push({ a: i, b: k, d: end(j, a, i).distanceTo(end(this.j[k], b, k)) }) })
  }
  get size() { return this.j.length }
  reset() { this.fresh = true }
  /** After the body is posed and its world matrices are right. */
  update(dt: number) {
    const J = this.j, n = J.length; if (!n) return; const T = this.tip, O = this.old, Q = this.q, W = n * 4, root = J[0].parent.matrixWorld.elements; this.t += dt; this.late = Math.min(this.late + dt, 0.05); let steps = Math.floor(this.late * 90 + 1e-6); if (this.fresh) steps = 1; this.late -= steps / 90; const h = 1 / 90
    for (let i = 0; i < this.bars.length; i++) { const b = this.bars[i], A = b.a.matrixWorld.elements, B = b.b.matrixWorld.elements, za = b.za ?? 0, zb = b.zb ?? 0; this.bp[i * 6] = A[12] + A[8] * za; this.bp[i * 6 + 1] = A[13] + A[9] * za; this.bp[i * 6 + 2] = A[14] + A[10] * za; this.bp[i * 6 + 3] = B[12] + B[8] * zb; this.bp[i * 6 + 4] = B[13] + B[9] * zb; this.bp[i * 6 + 5] = B[14] + B[10] * zb }
    const mx = root[12] - this.lx, my = root[13] - this.ly, mz = root[14] - this.lz, jump = mx * mx + my * my + mz * mz > 9; this.lx = root[12]; this.ly = root[13]; this.lz = root[14]; if (jump) this.fresh = true
    for (let i = 0; i < n * 3 && !this.fresh; i += 3) { const c = J[i / 3].s.carry; T[i] += mx * c; T[i + 1] += my * c; T[i + 2] += mz * c; O[i] += mx * c; O[i + 1] += my * c; O[i + 2] += mz * c }
    for (let k = 0; k < Math.max(1, steps); k++) {
      const move = steps > 0
      for (let i = 0; i < n; i++) {
        const j = J[i], s = j.s, i3 = i * 3, i4 = i * 4, head = this.world(j, i, W)
        // where the drawn pose would put the tip
        qmul(Q, W + 4, Q, W, this.rest, i4); qrot(Q, W + 8, Q, W + 4, this.dir[i3], this.dir[i3 + 1], this.dir[i3 + 2]); const rx = Q[W + 8], ry = Q[W + 9], rz = Q[W + 10]
        if (this.fresh) { T[i3] = O[i3] = head[0] + rx * j.len; T[i3 + 1] = O[i3 + 1] = head[1] + ry * j.len; T[i3 + 2] = O[i3 + 2] = head[2] + rz * j.len }
        let x = T[i3], y = T[i3 + 1], z = T[i3 + 2]
        if (move) {
          const g = Math.sin(this.t * 2.1 + j.col * 0.9 - j.row * 0.8) * 0.6 + Math.sin(this.t * 3.7 + j.col * 1.7 - j.row) * 0.4 + 0.7, wx = this.wind.x * s.wind * g * 3, wz = this.wind.z * s.wind * g * 3, kp = s.keep, a = h * h
          const ox = O[i3], oy = O[i3 + 1], oz = O[i3 + 2]; O[i3] = x; O[i3 + 1] = y; O[i3 + 2] = z; const pull = Math.min(1, s.stiff * j.soft * 60 * a * 0.22)
          x += (x - ox) * kp + wx * a; y += (y - oy) * kp + (this.wind.y * s.wind * 3 - s.gravity) * a; z += (z - oz) * kp + wz * a; x += (head[0] + rx * j.len - x) * pull; y += (head[1] + ry * j.len - y) * pull; z += (head[2] + rz * j.len - z) * pull
        }
        if (s.r > 0) for (let b = 0; b < this.bars.length; b++) { const P = this.bp, o = b * 6, ax = P[o], ay = P[o + 1], az = P[o + 2], bx = P[o + 3] - ax, by = P[o + 4] - ay, bz = P[o + 5] - az, u = clamp(((x - ax) * bx + (y - ay) * by + (z - az) * bz) / (bx * bx + by * by + bz * bz + 1e-9), 0, 1), dx = x - ax - bx * u, dy = y - ay - by * u, dz = z - az - bz * u, r = this.bars[b].r + s.r, d = dx * dx + dy * dy + dz * dz; if (d < r * r && d > 1e-9) { const e = r / Math.sqrt(d); x = ax + bx * u + dx * e; y = ay + by * u + dy * e; z = az + bz * u + dz * e } }
        // keep its length and its reach
        let dx = x - head[0], dy = y - head[1], dz = z - head[2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6; dx /= l; dy /= l; dz /= l; const c = dx * rx + dy * ry + dz * rz; const most = j.row ? s.next : s.most; if (c < most) { const f = (most - c) * 1.02; dx += rx * f; dy += ry * f; dz += rz * f; l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; dx /= l; dy /= l; dz /= l }
        T[i3] = head[0] + dx * j.len; T[i3 + 1] = head[1] + dy * j.len; T[i3 + 2] = head[2] + dz * j.len
        qswing(Q, W + 12, rx, ry, rz, dx, dy, dz); qmul(Q, i4, Q, W + 12, Q, W + 4)
      }
      // neighbours hold hands
      if (move) for (const e of this.side) { const a = e.a * 3, b = e.b * 3, dx = T[b] - T[a], dy = T[b + 1] - T[a + 1], dz = T[b + 2] - T[a + 2], l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, lo = e.d * 0.8, hi = e.d * 1.06, f = l < lo ? (l - lo) / l * 0.48 : l > hi ? (l - hi) / l * 0.48 : 0; if (f) { T[a] += dx * f; T[a + 1] += dy * f; T[a + 2] += dz * f; T[b] -= dx * f; T[b + 1] -= dy * f; T[b + 2] -= dz * f } }
      this.fresh = false
    }
    for (let i = 0; i < n; i++) { const j = J[i]; this.world(j, i, W); qdiv(Q, W + 16, Q, W, Q, i * 4); j.b.quaternion.set(Q[W + 16], Q[W + 17], Q[W + 18], Q[W + 19]) }
  }
  private hp: [number, number, number] = [0, 0, 0]
  /** World place of a joint (returned) and its parent's turn (at Q[W]). */
  private world(j: Joint, i: number, W: number) {
    const o = this.hp, Q = this.q, T = this.tip, p = i > 0 && this.j[i - 1].b === j.parent ? i - 1 : -1
    if (p >= 0) { for (let k = 0; k < 4; k++) Q[W + k] = Q[p * 4 + k]; o[0] = T[p * 3]; o[1] = T[p * 3 + 1]; o[2] = T[p * 3 + 2] }
    else { const e = j.parent.matrixWorld.elements, v = j.b.position; o[0] = e[0] * v.x + e[4] * v.y + e[8] * v.z + e[12]; o[1] = e[1] * v.x + e[5] * v.y + e[9] * v.z + e[13]; o[2] = e[2] * v.x + e[6] * v.y + e[10] * v.z + e[14]; turnOf(e, Q, W) }
    return o
  }
}
/** A matrix's turn, scale removed. */
export function turnOf(e: ArrayLike<number>, o: Float64Array | Float32Array, k: number) {
  const sx = 1 / (Math.hypot(e[0], e[1], e[2]) || 1), sy = 1 / (Math.hypot(e[4], e[5], e[6]) || 1), sz = 1 / (Math.hypot(e[8], e[9], e[10]) || 1), a = e[0] * sx, b = e[4] * sy, c = e[8] * sz, d = e[1] * sx, f = e[5] * sy, g = e[9] * sz, h = e[2] * sx, i = e[6] * sy, j = e[10] * sz, t = a + f + j
  if (t > 0) { const s = 0.5 / Math.sqrt(t + 1); o[k + 3] = 0.25 / s; o[k] = (i - g) * s; o[k + 1] = (c - h) * s; o[k + 2] = (d - b) * s }
  else if (a > f && a > j) { const s = 2 * Math.sqrt(1 + a - f - j); o[k + 3] = (i - g) / s; o[k] = 0.25 * s; o[k + 1] = (b + d) / s; o[k + 2] = (c + h) / s }
  else if (f > j) { const s = 2 * Math.sqrt(1 + f - a - j); o[k + 3] = (c - h) / s; o[k] = (b + d) / s; o[k + 1] = 0.25 * s; o[k + 2] = (g + i) / s }
  else { const s = 2 * Math.sqrt(1 + j - a - f); o[k + 3] = (d - b) / s; o[k] = (c + h) / s; o[k + 1] = (g + i) / s; o[k + 2] = 0.25 * s }
}
