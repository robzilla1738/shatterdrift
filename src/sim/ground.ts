// The solid world. three-mesh-bvh sorts the map's triangles once; here its tree is laid flat and walked without a stack or any garbage.
import { MeshBVH } from 'three-mesh-bvh'
import type { MapData, V3, Zone } from '../core/types'
import { clamp, set, v3 } from './vec'

/** One contact: how far (along a ray, or how deep), which way out, where, and what kind of ground. */
export type Touch = { hit: boolean; t: number; n: V3; p: V3; surf: number; /** 1 a raised wall or pillar, else 0. */ raised: number }
export const touch = (): Touch => ({ hit: false, t: 0, n: v3(0, 1, 0), p: v3(), surf: 1, raised: 0 })

/** Half width, half depth and height of things that kits raise. */
export const SOLID: Record<string, [number, number, number] | undefined> = { wall: [3.5, 0.55, 4.2], pillar: [0.95, 0.95, 3.2] }
/** How many metres tall a raised thing stands now: it comes up fast and sinks at the end. */
export const risen = (z: Zone) => { const s = SOLID[z.kind]; return s ? s[2] * clamp(z.t / 0.1, 0.05, 1) * clamp((z.life - z.t) / 0.25, 0, 1) : 0 }

const Q = v3()
export class Ground {
  readonly n: number
  /** Nine numbers to a triangle, its normal, kind of ground, and whether it has fallen away. */
  private t: Float64Array; private m: Float64Array; private s: Uint8Array; private gone: Uint8Array
  private order: Uint32Array; private box: Float64Array; private skip: Int32Array; private from: Int32Array; private num: Int32Array; private nodes = 0
  /** Triangles near the body being moved. */
  private near = new Int32Array(8192); private nn = 0
  solids: Zone[] = []
  constructor(d: MapData) {
    const g = d.ground, pos = g.attributes.position, ix = g.index, n = (ix ? ix.count : pos.count) / 3
    this.n = n; this.t = new Float64Array(n * 9); this.m = new Float64Array(n * 3); this.s = new Uint8Array(n); this.gone = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      for (let k = 0; k < 3; k++) { const a = ix ? ix.getX(i * 3 + k) : i * 3 + k; this.t[i * 9 + k * 3] = pos.getX(a); this.t[i * 9 + k * 3 + 1] = pos.getY(a); this.t[i * 9 + k * 3 + 2] = pos.getZ(a) }
      const t = this.t, o = i * 9, ux = t[o + 3] - t[o], uy = t[o + 4] - t[o + 1], uz = t[o + 5] - t[o + 2], wx = t[o + 6] - t[o], wy = t[o + 7] - t[o + 1], wz = t[o + 8] - t[o + 2]
      const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.sqrt(x * x + y * y + z * z)
      if (l < 1e-10) this.gone[i] = 2
      this.m[i * 3] = l ? x / l : 0; this.m[i * 3 + 1] = l ? y / l : 1; this.m[i * 3 + 2] = l ? z / l : 0; this.s[i] = d.surf[i] ?? 1
    }
    // `indirect` leaves the map's own triangle order alone: `surf` and `breaks` count on it.
    const b = new MeshBVH(g, { indirect: true, targetLeafSize: 6, strategy: 2 }), rows: number[][] = [], deep: number[] = []
    b.traverse((depth: number, leaf: boolean, bx: ArrayLike<number>, a: number, c: number) => { deep.push(depth); rows.push([bx[0], bx[1], bx[2], bx[3], bx[4], bx[5], leaf ? a : 0, leaf ? c : 0]); return false })
    const N = (this.nodes = rows.length); this.box = new Float64Array(N * 6); this.skip = new Int32Array(N); this.from = new Int32Array(N); this.num = new Int32Array(N)
    for (let i = 0; i < N; i++) { const r = rows[i]; for (let k = 0; k < 3; k++) { this.box[i * 6 + k] = r[k] - 1e-4; this.box[i * 6 + 3 + k] = r[k + 3] + 1e-4 } this.from[i] = r[6]; this.num[i] = r[7]; let j = i + 1; while (j < N && deep[j] > deep[i]) j++; this.skip[i] = j }
    this.order = new Uint32Array(n); for (let i = 0; i < n; i++) this.order[i] = b.resolveTriangleIndex(i)
  }
  /** Lets a piece of cliff fall out of the world, or puts it back. */
  drop(a: number, b: number, gone = true) { for (let i = a; i < b; i++) if (this.gone[i] !== 2) this.gone[i] = gone ? 1 : 0 }

  /** Notes every triangle that touches a box, for `ball` to try. */
  gather(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) {
    const B = this.box, N = this.nodes, t = this.t; let i = 0, n = 0
    while (i < N) {
      const o = i * 6
      if (B[o] > x1 || B[o + 3] < x0 || B[o + 1] > y1 || B[o + 4] < y0 || B[o + 2] > z1 || B[o + 5] < z0) { i = this.skip[i]; continue }
      for (let k = this.from[i], e = k + this.num[i]; k < e; k++) {
        const q = this.order[k], p = q * 9
        if (this.gone[q] || (t[p] > x1 && t[p + 3] > x1 && t[p + 6] > x1) || (t[p] < x0 && t[p + 3] < x0 && t[p + 6] < x0) || (t[p + 1] > y1 && t[p + 4] > y1 && t[p + 7] > y1) || (t[p + 1] < y0 && t[p + 4] < y0 && t[p + 7] < y0) || (t[p + 2] > z1 && t[p + 5] > z1 && t[p + 8] > z1) || (t[p + 2] < z0 && t[p + 5] < z0 && t[p + 8] < z0)) continue
        if (n < 8192) this.near[n++] = q
      }
      i++
    }
    this.nn = n
  }
  /** The deepest overlap of a ball with the gathered triangles and raised things. `o.t` must hold the least depth worth telling. */
  ball(o: Touch, x: number, y: number, z: number, r: number) {
    o.hit = false; let best = o.t
    for (let k = 0; k < this.nn; k++) {
      const q = this.near[k]; closest(this.t, q * 9, x, y, z)
      const dx = x - Q.x, dy = y - Q.y, dz = z - Q.z, l2 = dx * dx + dy * dy + dz * dz
      if (l2 >= r * r) continue
      const l = Math.sqrt(l2), d = r - l; if (d <= best) continue
      best = d; o.hit = true; o.t = d; o.surf = this.s[q]; o.raised = 0; set(o.p, Q.x, Q.y, Q.z)
      if (l > 1e-5) set(o.n, dx / l, dy / l, dz / l); else set(o.n, this.m[q * 3], this.m[q * 3 + 1], this.m[q * 3 + 2])
    }
    for (const w of this.solids) {
      const s = SOLID[w.kind]!, h = risen(w), X = w.dir.z, Z = -w.dir.x, px = x - w.p.x, py = y - w.p.y, pz = z - w.p.z
      if (px * px + pz * pz > 36 + r * r || py > h + r || py < -r - 0.5) continue
      const a = px * X + pz * Z, b = px * w.dir.x + pz * w.dir.z, ca = clamp(a, -s[0], s[0]), cb = clamp(b, -s[1], s[1]), cy = clamp(py, -0.5, h), da = a - ca, db = b - cb, dy = py - cy, l2 = da * da + db * db + dy * dy
      if (l2 >= r * r) continue
      const l = Math.sqrt(l2); let d = r - l
      if (l > 1e-4) { if (d <= best) continue; set(o.n, (da * X + db * w.dir.x) / l, dy / l, (da * Z + db * w.dir.z) / l) }
      else { // Inside: out through the nearest side, or the top.
        const ea = s[0] - Math.abs(a), eb = s[1] - Math.abs(b), et = h - py, e = Math.min(ea, eb, et); d = r + e; if (d <= best) continue
        if (e === et) set(o.n, 0, 1, 0); else if (e === ea) { const g = a < 0 ? -1 : 1; set(o.n, X * g, 0, Z * g) } else { const g = b < 0 ? -1 : 1; set(o.n, w.dir.x * g, 0, w.dir.z * g) }
      }
      best = d; o.hit = true; o.t = d; o.surf = 1; o.raised = 1; set(o.p, x - o.n.x * r, y - o.n.y * r, z - o.n.z * r)
    }
    return o.hit
  }
  /** Whether a ball anywhere overlaps something solid. */
  feel(o: Touch, x: number, y: number, z: number, r: number) { this.gather(x - r, y - r, z - r, x + r, y + r, z + r); o.t = 1e-4; return this.ball(o, x, y, z, r) }

  /** First solid thing along a ray; `d` must be a unit vector. `o.t` is `far` if nothing is met. */
  ray(o: Touch, x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number, any = false) {
    const B = this.box, N = this.nodes, t = this.t, ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let i = 0, best = far, tri = -1
    while (i < N) {
      const b = i * 6
      const ax = (B[b] - x) * ix, bx = (B[b + 3] - x) * ix, ay = (B[b + 1] - y) * iy, by = (B[b + 4] - y) * iy, az = (B[b + 2] - z) * iz, bz = (B[b + 5] - z) * iz
      const lo = Math.max(Math.min(ax, bx), Math.min(ay, by), Math.min(az, bz), 0), hi = Math.min(Math.max(ax, bx), Math.max(ay, by), Math.max(az, bz), best)
      if (!(lo <= hi)) { i = this.skip[i]; continue }
      for (let k = this.from[i], e = k + this.num[i]; k < e; k++) {
        const q = this.order[k]; if (this.gone[q]) continue
        const p = q * 9, ux = t[p + 3] - t[p], uy = t[p + 4] - t[p + 1], uz = t[p + 5] - t[p + 2], wx = t[p + 6] - t[p], wy = t[p + 7] - t[p + 1], wz = t[p + 8] - t[p + 2]
        const cx = dy * wz - dz * wy, cy = dz * wx - dx * wz, cz = dx * wy - dy * wx, det = ux * cx + uy * cy + uz * cz
        if (det > -1e-12 && det < 1e-12) continue
        const s = 1 / det, ex = x - t[p], ey = y - t[p + 1], ez = z - t[p + 2], u = (ex * cx + ey * cy + ez * cz) * s; if (u < -1e-7 || u > 1 + 1e-7) continue
        const fx = ey * uz - ez * uy, fy = ez * ux - ex * uz, fz = ex * uy - ey * ux, v = (dx * fx + dy * fy + dz * fz) * s; if (v < -1e-7 || u + v > 1 + 1e-7) continue
        const h = (wx * fx + wy * fy + wz * fz) * s; if (h >= 0 && h < best) { best = h; tri = q; if (any) { o.hit = true; o.t = h; return true } }
      }
      i++
    }
    return this.met(o, x, y, z, dx, dy, dz, best, tri, ix, iy, iz)
  }
  private met(o: Touch, x: number, y: number, z: number, dx: number, dy: number, dz: number, best: number, tri: number, ix: number, iy: number, iz: number) {
    void ix; void iz; o.hit = tri >= 0; o.t = best; o.raised = 0
    if (tri >= 0) { const g = this.m[tri * 3] * dx + this.m[tri * 3 + 1] * dy + this.m[tri * 3 + 2] * dz > 0 ? -1 : 1; set(o.n, this.m[tri * 3] * g, this.m[tri * 3 + 1] * g, this.m[tri * 3 + 2] * g); o.surf = this.s[tri] }
    for (const w of this.solids) {
      const s = SOLID[w.kind]!, X = w.dir.z, Z = -w.dir.x, px = x - w.p.x, py = y - w.p.y, pz = z - w.p.z, h = risen(w), a = px * X + pz * Z, b = px * w.dir.x + pz * w.dir.z, da = dx * X + dz * Z, db = dx * w.dir.x + dz * w.dir.z
      const ia = 1 / (da || 1e-12), ib = 1 / (db || 1e-12), a0 = Math.min((-s[0] - a) * ia, (s[0] - a) * ia), a1 = Math.max((-s[0] - a) * ia, (s[0] - a) * ia), b0 = Math.min((-s[1] - b) * ib, (s[1] - b) * ib), b1 = Math.max((-s[1] - b) * ib, (s[1] - b) * ib), y0 = Math.min((-0.5 - py) * iy, (h - py) * iy), y1 = Math.max((-0.5 - py) * iy, (h - py) * iy)
      const lo = Math.max(a0, b0, y0), hi = Math.min(a1, b1, y1); if (lo < 0 || lo > hi || lo >= o.t) continue
      o.hit = true; o.t = lo; o.raised = 1; o.surf = 1
      if (lo === a0) { const g = da > 0 ? -1 : 1; set(o.n, X * g, 0, Z * g) } else if (lo === b0) { const g = db > 0 ? -1 : 1; set(o.n, w.dir.x * g, 0, w.dir.z * g) } else set(o.n, 0, dy > 0 ? -1 : 1, 0)
    }
    set(o.p, x + dx * o.t, y + dy * o.t, z + dz * o.t)
    return o.hit
  }
  sight(o: Touch, p: V3, d: V3, far: number) { return this.ray(o, p.x, p.y, p.z, d.x, d.y, d.z, far) }
  /** The floor under a point, looked for from `up` above it to `down` below. */
  below(o: Touch, x: number, y: number, z: number, up: number, down: number) {
    // Asked hundreds of times a tick, so it has its own short way: a point in a flat triangle, seen from above.
    const B = this.box, N = this.nodes, t = this.t, top = y + up, low = y - down; let i = 0, h = low, tri = -1
    while (i < N) {
      const b = i * 6; if (B[b] > x || B[b + 3] < x || B[b + 2] > z || B[b + 5] < z || B[b + 1] > top || B[b + 4] < h) { i = this.skip[i]; continue }
      for (let k = this.from[i], e = k + this.num[i]; k < e; k++) {
        const q = this.order[k]; if (this.gone[q]) continue
        const p = q * 9, ux = t[p + 3] - t[p], uz = t[p + 5] - t[p + 2], wx = t[p + 6] - t[p], wz = t[p + 8] - t[p + 2], det = ux * wz - uz * wx; if (det > -1e-12 && det < 1e-12) continue
        const s = 1 / det, ex = x - t[p], ez = z - t[p + 2], u = (ex * wz - ez * wx) * s; if (u < -1e-7 || u > 1 + 1e-7) continue; const v = (ux * ez - uz * ex) * s; if (v < -1e-7 || u + v > 1 + 1e-7) continue
        const a = t[p + 1] + u * (t[p + 4] - t[p + 1]) + v * (t[p + 7] - t[p + 1]); if (a <= top && a > h) { h = a; tri = q }
      }
      i++
    }
    return this.met(o, x, top, z, 0, -1, 0, tri < 0 ? up + down : top - h, tri, 1e12, -1, 1e12)
  }
  /** Whether nothing solid stands between two points. */
  open(a: V3, b: V3) { return this.clear(a.x, a.y, a.z, b.x, b.y, b.z) }
  clear(x: number, y: number, z: number, X: number, Y: number, Z: number) { const dx = X - x, dy = Y - y, dz = Z - z, l = Math.sqrt(dx * dx + dy * dy + dz * dz); return l < 0.01 || !this.ray(SEE, x, y, z, dx / l, dy / l, dz / l, l - 0.05, true) }
}
const SEE = touch()

/** Nearest point of a triangle, into Q (Ericson). */
function closest(t: Float64Array, o: number, x: number, y: number, z: number) {
  const ax = t[o], ay = t[o + 1], az = t[o + 2], ux = t[o + 3] - ax, uy = t[o + 4] - ay, uz = t[o + 5] - az, wx = t[o + 6] - ax, wy = t[o + 7] - ay, wz = t[o + 8] - az
  const px = x - ax, py = y - ay, pz = z - az, d1 = ux * px + uy * py + uz * pz, d2 = wx * px + wy * py + wz * pz
  if (d1 <= 0 && d2 <= 0) { Q.x = ax; Q.y = ay; Q.z = az; return }
  const uu = ux * ux + uy * uy + uz * uz, uw = ux * wx + uy * wy + uz * wz, ww = wx * wx + wy * wy + wz * wz, d3 = d1 - uu, d4 = d2 - uw
  if (d3 >= 0 && d4 <= d3) { Q.x = ax + ux; Q.y = ay + uy; Q.z = az + uz; return }
  const d5 = d1 - uw, d6 = d2 - ww
  if (d6 >= 0 && d5 <= d6) { Q.x = ax + wx; Q.y = ay + wy; Q.z = az + wz; return }
  const vc = d1 * d4 - d3 * d2
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const k = d1 / (d1 - d3); Q.x = ax + ux * k; Q.y = ay + uy * k; Q.z = az + uz * k; return }
  const vb = d5 * d2 - d1 * d6
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const k = d2 / (d2 - d6); Q.x = ax + wx * k; Q.y = ay + wy * k; Q.z = az + wz * k; return }
  const va = d3 * d6 - d5 * d4, e = d4 - d3, g = d5 - d6
  if (va <= 0 && e >= 0 && g >= 0) { const k = e / (e + g); Q.x = ax + ux + (wx - ux) * k; Q.y = ay + uy + (wy - uy) * k; Q.z = az + uz + (wz - uz) * k; return }
  const s = 1 / (va + vb + vc), v = vb * s, w = vc * s
  Q.x = ax + ux * v + wx * w; Q.y = ay + uy * v + wy * w; Q.z = az + uz * v + wz * w
}
