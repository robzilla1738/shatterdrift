import { T, type N } from '../render/tsl'
import { Batch, HUE, clock, glass, ink, now, rnd, sheet, type Hue } from './pool'
import { LOOK, stuff, type Look } from './looks'
import type { V3 } from '../core/types'
const { float, Fn, attribute, cameraPosition, cross, length, max, mix, normalize, select, smoothstep, step, varying, vec2, vec3, vec4 } = T
/** Strips of stuff through the air, laid a piece at a time and then left: each piece ages by itself. */
export class Ribbons {
  b = new Batch(sheet(5, 2), 6, 1800, 220, 20)
  constructor() {
    const b = this.b, A = b.row(0), B = b.row(1), C = b.row(2), D = b.row(3), E = b.row(4), F = b.row(5)
    // A from, width | B to, width | C way at from, metres along | D way at to, metres along | E born at each end, hue+64*look, seed | F life, widening, flat, rise
    const hue = E.z.mod(64), look = E.z.div(64).floor(), h0 = varying(ink(hue, 0)) as N, h1 = varying(ink(hue, 1)) as N, h2 = varying(ink(hue, 2)) as N, h3 = varying(ink(hue, 3)) as N, vq = varying(vec4(0)) as N, vs = varying(vec2(0)) as N
    const pos = Fn(() => {
      const q = attribute('uv', 'vec2'), x = q.x, x2 = x.mul(x), x3 = x2.mul(x), age = clock.sub(mix(E.x, E.y, x)).toVar(), k = age.div(max(F.x, 1e-3)).toVar(), straight = look.lessThan(0.5)
      const herm = A.xyz.mul(x3.mul(2).sub(x2.mul(3)).add(1)).add(C.xyz.mul(x3.sub(x2.mul(2)).add(x))).add(B.xyz.mul(x2.mul(3).sub(x3.mul(2)))).add(D.xyz.mul(x3.sub(x2))), p = select(straight, mix(A.xyz, B.xyz, x), herm).toVar(); p.y.addAssign(F.w.mul(age))
      const way = select(straight, mix(C.xyz, D.xyz, x), C.xyz.mul(x2.mul(3).sub(x.mul(4)).add(1)).add(D.xyz.mul(x2.mul(3).sub(x.mul(2)))).add(B.xyz.sub(A.xyz).mul(x.sub(x2).mul(6)))), to = select(F.z.greaterThan(0.5), vec3(0, 1, 0), normalize(cameraPosition.sub(p))).toVar(), side0 = cross(way, to), side = side0.div(max(length(side0), 1e-5))
      const on = step(0, age).mul(step(k, 1)).mul(step(1e-4, F.x)), w = mix(A.w, B.w, x).mul(mix(1, F.y, smoothstep(0, 1, k))).mul(on).mul(select(straight, mix(0.34, 1, smoothstep(2, 11, length(cameraPosition.sub(p)))), float(1)))
      vq.assign(vec4(mix(C.w, D.w, x), q.y.mul(2).sub(1), k.clamp(0, 1), E.w)); vs.assign(vec2(look, w)); return p.add(side.mul(q.y.sub(0.5)).mul(w))
    })() as N
    const frag = Fn(() => stuff(['bolt', 'water', 'fire', 'wind', 'streak', 'dust', 'chain', 'frost'], vs.x, vq.x, vq.y, vq.z, vq.w, clock, h0, h1, h2, h3))() as N
    b.mesh.material = glass('ribbons', pos, frag); b.mesh.renderOrder = 11
  }
  /** One piece from a to b. Ways are tangents scaled to the piece's length. */
  piece(live: boolean, a: V3, b: V3, wa: number, wb: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number, ua: number, ub: number, ta: number, tb: number, life: number, hue: Hue, look: Look, seed: number, grow = 1, flat = 0, rise = 0) {
    const o = live ? this.b.hold() : this.b.take(tb + life); if (o < 0) return; const d = this.b.data
    d[o] = a.x; d[o + 1] = a.y; d[o + 2] = a.z; d[o + 3] = wa; d[o + 4] = b.x; d[o + 5] = b.y; d[o + 6] = b.z; d[o + 7] = wb; d[o + 8] = ax; d[o + 9] = ay; d[o + 10] = az; d[o + 11] = ua; d[o + 12] = bx; d[o + 13] = by; d[o + 14] = bz; d[o + 15] = ub; d[o + 16] = ta; d[o + 17] = tb; d[o + 18] = HUE[hue] + 64 * LOOK[look]; d[o + 19] = seed; d[o + 20] = life; d[o + 21] = grow; d[o + 22] = flat; d[o + 23] = rise
  }
  /** A straight strip that is gone after `life`; live ones show `k` of their life. */
  line(a: V3, b: V3, width: number, hue: Hue, look: Look, life: number, o: { end?: number; seed?: number; delay?: number; live?: boolean; k?: number; grow?: number } = {}) {
    const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, t = o.live ? now() - (o.k ?? 0.15) * life : now() + (o.delay ?? 0), s = o.seed ?? rnd(); this.piece(!!o.live, a, b, width, o.end ?? width, x, y, z, x, y, z, 0, Math.hypot(x, y, z), t, t, life, hue, look, s, o.grow ?? 1)
  }
  /** Forked lightning from a to b: kinks that halve, branches that wander off, struck again in new shapes while it lasts. */
  fork(a: V3, b: V3, hue: Hue, o: { width?: number; life?: number; wild?: number; branches?: number; strikes?: number; delay?: number } = {}) {
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); if (len < 0.05) return; const strikes = o.strikes ?? 2, life = (o.life ?? 0.22) / strikes, w = o.width ?? 0.42, wild = (o.wild ?? 0.16)
    for (let s = 0; s < strikes; s++) this.jag(a, b, hue, w * (1 - s * 0.4), life * 1.35, (o.delay ?? 0) + s * life, wild, Math.round((o.branches ?? 4) * Math.min(1, len / 5)), 0)
  }
  private pts = new Float32Array(33 * 3); private sub = new Float32Array(33 * 3)
  private jag(a: V3, b: V3, hue: Hue, width: number, life: number, delay: number, wild: number, branches: number, deep: number) {
    const P = deep ? this.sub : this.pts, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, len = Math.hypot(x, y, z), lv = Math.max(2, Math.min(deep ? 3 : 5, Math.round(Math.log2(len / 0.3)))), n = 1 << lv, flat = Math.hypot(x, z), up = flat < len * 0.02, h = up ? 1 : flat, ux = up ? 1 : -z / h, uz = up ? 0 : x / h, vx = -y * x / (len * h), vy = up ? 0 : h / len, vz = up ? 1 : -y * z / (len * h)
    P[0] = a.x; P[1] = a.y; P[2] = a.z; P[n * 3] = b.x; P[n * 3 + 1] = b.y; P[n * 3 + 2] = b.z; let amp = Math.min(len * wild, Math.max(1.3, len * 0.045))
    for (let s = n; s > 1; s >>= 1, amp *= 0.6) for (let i = s >> 1; i < n; i += s) { const l = (i - (s >> 1)) * 3, r = (i + (s >> 1)) * 3, c = (rnd() - 0.5) * 2 * amp, e = (rnd() - 0.5) * 2 * amp, q = (rnd() - 0.5) * 0.3; P[i * 3] = P[l] + (P[r] - P[l]) * (0.5 + q) + ux * c + vx * e; P[i * 3 + 1] = P[l + 1] + (P[r + 1] - P[l + 1]) * (0.5 + q) + vy * e; P[i * 3 + 2] = P[l + 2] + (P[r + 2] - P[l + 2]) * (0.5 + q) + uz * c + vz * e }
    const t = now() + delay, seed = rnd(), g = (i: number, c: number) => (P[Math.min(i + 1, n) * 3 + c] - P[Math.max(i - 1, 0) * 3 + c]) * 0.5, tip = deep ? 0.08 : 0.55
    for (let i = 0; i < n; i++) { A.x = P[i * 3]; A.y = P[i * 3 + 1]; A.z = P[i * 3 + 2]; B.x = P[i * 3 + 3]; B.y = P[i * 3 + 4]; B.z = P[i * 3 + 5]; const wa = width * (1 - (1 - tip) * i / n), wb = width * (1 - (1 - tip) * (i + 1) / n); this.piece(false, A, B, wa, wb, g(i, 0), g(i, 1), g(i, 2), g(i + 1, 0), g(i + 1, 1), g(i + 1, 2), i, i + 1, t, t, life, hue, 'bolt', seed) }
    if (!deep) for (let k = 0; k < branches; k++) { const i = 1 + Math.floor(rnd() * (n - 1)), l = Math.min(len * (0.1 + rnd() * 0.2), 2.6), q = (rnd() - 0.5) * 2, r = (rnd() - 0.5) * 2; C.x = P[i * 3]; C.y = P[i * 3 + 1]; C.z = P[i * 3 + 2]; D.x = C.x + x / len * l * 0.8 + ux * q * l + vx * r * l; D.y = C.y + y / len * l * 0.8 + vy * r * l; D.z = C.z + z / len * l * 0.8 + uz * q * l + vz * r * l; this.jag(C, D, hue, width * (0.5 - 0.22 * i / n), life * 0.85, delay + 0.01, 0.13, 0, 1)
      if (k % 2 === 0) { const S = this.sub, j = l > 1.2 ? 2 : 1, m = l * (0.35 + rnd() * 0.3); C.x = S[j * 3]; C.y = S[j * 3 + 1]; C.z = S[j * 3 + 2]; D.x = C.x + x / len * m * 0.5 - ux * q * m + vx * r * m; D.y = C.y + y / len * m * 0.5 + (vy * r - 0.3) * m; D.z = C.z + z / len * m * 0.5 - uz * q * m + vz * r * m; this.jag(C, D, hue, width * 0.24, life * 0.7, delay + 0.02, 0.15, 0, 1) } }
  }
}
const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 }, C = { x: 0, y: 0, z: 0 }, D = { x: 0, y: 0, z: 0 }

/** A strip that follows something: call `to` with its place every frame or tick. */
export class Trail {
  on = false; private p = { x: 0, y: 0, z: 0 }; private w = 0; private tx = 0; private ty = 0; private tz = 0; private u = 0; private t = 0; private seed = 0; private n = 0
  constructor(private r: Ribbons) {}
  stop() { this.on = false }
  to(p: V3, width: number, hue: Hue, look: Look, life: number, grow = 1, flat = 0, rise = 0) {
    const t = now(); if (!this.on || t - this.t > 0.2) { this.on = true; this.p.x = p.x; this.p.y = p.y; this.p.z = p.z; this.w = 0; this.u = rnd() * 40; this.t = t; this.seed = rnd(); this.n = 0; return }
    const x = p.x - this.p.x, y = p.y - this.p.y, z = p.z - this.p.z, l = Math.hypot(x, y, z); if (l < 0.04 && t - this.t < 0.08) return; if (l > 12) { this.on = false; return }
    // The way at the join is shared by both pieces, scaled to each one's length.
    const pl = Math.hypot(this.tx, this.ty, this.tz) || 1, k = this.n ? l / pl : 0, ax = this.n ? this.tx * k : x, ay = this.n ? this.ty * k : y, az = this.n ? this.tz * k : z
    this.r.piece(false, this.p, p, this.w, width, ax, ay, az, x, y, z, this.u, this.u + l, this.t, t, life, hue, look, this.seed, grow, flat, rise)
    this.p.x = p.x; this.p.y = p.y; this.p.z = p.z; this.w = width; this.tx = x; this.ty = y; this.tz = z; this.u += l; this.t = t; this.n++
  }
}
void step
