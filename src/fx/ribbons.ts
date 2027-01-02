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
    // A from, width | B to, width | C way at from, metres along | D way at to, metres along | E born at each end, hue+64*look, seed | F life, widening, flat (a quarter: a held bolt, which no veil thins), rise
    const hue = E.z.mod(64), look = E.z.div(64).floor(), h0 = varying(ink(hue, 0)) as N, h1 = varying(ink(hue, 1)) as N, h2 = varying(ink(hue, 2)) as N, h3 = varying(ink(hue, 3)) as N, vq = varying(vec4(0)) as N, vs = varying(vec3(0)) as N
    const pos = Fn(() => {
      const q = attribute('uv', 'vec2'), x = q.x, x2 = x.mul(x), x3 = x2.mul(x), age = clock.sub(mix(E.x, E.y, x)).toVar(), k = age.div(max(F.x, 1e-3)).toVar(), straight = look.lessThan(0.5)
      const herm = A.xyz.mul(x3.mul(2).sub(x2.mul(3)).add(1)).add(C.xyz.mul(x3.sub(x2.mul(2)).add(x))).add(B.xyz.mul(x2.mul(3).sub(x3.mul(2)))).add(D.xyz.mul(x3.sub(x2))), p = select(straight, mix(A.xyz, B.xyz, x), herm).toVar(); p.y.addAssign(F.w.mul(age))
      const way = select(straight, mix(C.xyz, D.xyz, x), C.xyz.mul(x2.mul(3).sub(x.mul(4)).add(1)).add(D.xyz.mul(x2.mul(3).sub(x.mul(2)))).add(B.xyz.sub(A.xyz).mul(x.sub(x2).mul(6)))), to = select(F.z.greaterThan(0.5), vec3(0, 1, 0), normalize(cameraPosition.sub(p))).toVar(), side0 = cross(way, to), side = side0.div(max(length(side0), 1e-5))
      const on = step(0, age).mul(step(k, 1)).mul(step(1e-4, F.x)), w = mix(A.w, B.w, x).mul(mix(1, F.y, smoothstep(0, 1, k))).mul(on).mul(select(straight, mix(0.34, 1, smoothstep(2, 11, length(cameraPosition.sub(p)))), float(1)))
      vq.assign(vec4(mix(C.w, D.w, x), q.y.mul(2).sub(1), k.clamp(0, 1), E.w)); vs.assign(vec3(look, w, select(F.z.greaterThan(0.1).and(F.z.lessThan(0.4)), float(1), float(0)))); return p.add(side.mul(q.y.sub(0.5)).mul(w))
    })() as N
    const frag = Fn(() => stuff(['bolt', 'water', 'fire', 'wind', 'streak', 'dust', 'chain', 'frost'], vs.x, vq.x, vq.y, vq.z, vq.w, clock, h0, h1, h2, h3))() as N
    const f = frag.toVar(), held = vec4(f.rgb.mul(mix(1, mix(0.4, 1.25, smoothstep(0.45, 0.8, f.w)), vs.z)), f.w) // a held bolt is a clean line with little haze
    b.mesh.material = glass('ribbons', pos, held, undefined, vs.z); b.mesh.renderOrder = 11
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
  /** One bold bolt held between two places that may move: a few hard kinks, limbs that leave it and wander off. Draw it every frame; a new `seed` is a new stroke. `power` 0..1 thins it as it dies. */
  arc(a: V3, b: V3, hue: Hue, seed: number, o: { /** 0..1: how far limbs reach out. */ reach?: number; /** Share of the usual number of kinks. */ kinks?: number; width?: number; limbs?: number; power?: number; wild?: number; end?: number; twin?: boolean } = {}) {
    const P = this.pts, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, len = Math.hypot(x, y, z); if (len < 0.05) return; const flat = Math.hypot(x, z), up = flat < len * 0.02, h = up ? 1 : flat, ux = up ? 1 : -z / h, uz = up ? 0 : x / h, vx = -y * x / (len * h), vy = up ? 0 : h / len, vz = up ? 1 : -y * z / (len * h)
    const n = Math.max(3, Math.min(14, Math.round(len / 0.75 * (o.kinks ?? 1)))), amp = Math.min(len * (o.wild ?? 0.07), 0.75), w = (o.width ?? 1) * (0.55 + 0.45 * (o.power ?? 1)), dim = 1 - (o.power ?? 1), end = o.end ?? 0.7
    // Every other kink goes the other way, by uneven amounts: that is what makes it read as lightning and not as string. A slow bow carries the whole.
    const bow = die(seed + 0.7) * amp * 0.9, lift = die(seed + 1.9) * amp * 0.5; for (let i = 0; i <= n; i++) { const t = i / n, q = i && i < n ? t + die(seed + i * 3.1) * 0.3 / n : t, hold = Math.min(1, Math.min(t, 1 - t) * 5), c = (Math.sin(t * 3.14159) * bow + (i % 2 ? 1 : -1) * (0.35 + 0.65 * Math.abs(die(seed + i * 7.7))) * amp * 0.62) * hold, e = (Math.sin(t * 3.14159) * lift + die(seed + i * 5.3) * amp * 0.5) * hold; P[i * 3] = a.x + x * q + ux * c + vx * e; P[i * 3 + 1] = a.y + y * q + vy * e; P[i * 3 + 2] = a.z + z * q + uz * c + vz * e }
    this.run(P, n, w, w * end, hue, seed, dim); const S = this.sub
    for (let k = 0; k < (o.limbs ?? 0); k++) { // limbs: leave at a kink, outward, and thin to nothing
      const i = Math.max(1, Math.min(n - 1, Math.round(n * (0.16 + 0.68 * (k + 0.5 + die(seed + k * 11.3) * 0.35) / (o.limbs ?? 1))))), m = 4, l = Math.min(len * 0.34, 2.9) * (o.reach ?? 1) * (0.62 + 0.38 * Math.abs(die(seed + k * 4.9))), s = i % 2 ? 1 : -1, r = die(seed + k * 9.1) * 0.55, q = l / len * 0.72 / (0.3 + 0.7 * (o.reach ?? 1))
      for (let j = 0; j <= m; j++) { const t = j / m, c = t * l * 0.5 * s + (j && j < m ? (j % 2 ? 1 : -1) * l * 0.1 * s : 0), e = t * l * r + (j ? die(seed + k * 13 + j * 2.3) * l * 0.07 : 0), g = i * 3; S[j * 3] = P[g] + x * q * t + ux * c + vx * e; S[j * 3 + 1] = P[g + 1] + y * q * t + vy * e; S[j * 3 + 2] = P[g + 2] + z * q * t + uz * c + vz * e }
      this.run(S, m, w * 0.52, w * 0.1, hue, seed, dim)
      const g = 6, d = l * 0.34; A2.x = S[g]; A2.y = S[g + 1]; A2.z = S[g + 2]; S[0] = A2.x; S[1] = A2.y; S[2] = A2.z; for (let j = 1; j <= 2; j++) { const t = j / 2, c = -s * d * t * 0.35 + (j === 1 ? s * d * 0.16 : 0), e = (r > 0 ? -1 : 1) * d * t * 0.8; S[j * 3] = A2.x + x / len * d * t * 0.8 + ux * c + vx * e; S[j * 3 + 1] = A2.y + y / len * d * t * 0.8 + vy * e; S[j * 3 + 2] = A2.z + z / len * d * t * 0.8 + uz * c + vz * e } this.run(S, 2, w * 0.28, w * 0.06, hue, seed, dim)
    }
    if (o.twin && n > 5) { // a second strand leaves the first and finds it again
      const i0 = 1 + Math.round(Math.abs(die(seed + 21)) * 1.5), i1 = Math.min(n - 1, i0 + Math.max(3, Math.round(n * 0.45))), m = Math.min(i1 - i0, 7), s = i0 % 2 ? -1 : 1, f = i0 * 3, g = i1 * 3; for (let j = 0; j <= m; j++) { const t = j / m, c = Math.sin(t * 3.14159) * amp * 1.5 * s + (j && j < m ? (j % 2 ? 1 : -1) * amp * 0.3 : 0), e = Math.sin(t * 3.14159) * amp * die(seed + 31) * 0.8; S[j * 3] = P[f] + (P[g] - P[f]) * t + ux * c + vx * e; S[j * 3 + 1] = P[f + 1] + (P[g + 1] - P[f + 1]) * t + vy * e; S[j * 3 + 2] = P[f + 2] + (P[g + 2] - P[f + 2]) * t + uz * c + vz * e } this.run(S, m, w * 0.4, w * 0.34, hue, seed, dim)
    }
  }
  /** Lays a chain of `n` straight live pieces through points, mitred at the joins. */
  private run(P: Float32Array, n: number, wa: number, wb: number, hue: Hue, seed: number, spent: number) {
    const t = now() - spent * 0.9, g = (i: number, c: number) => { const l = Math.max(i - 1, 0) * 3, m = i * 3, r = Math.min(i + 1, n) * 3, p = Math.hypot(P[m] - P[l], P[m + 1] - P[l + 1], P[m + 2] - P[l + 2]) || 1, q = Math.hypot(P[r] - P[m], P[r + 1] - P[m + 1], P[r + 2] - P[m + 2]) || 1; return (P[m + c] - P[l + c]) / p + (P[r + c] - P[m + c]) / q }
    for (let i = 0; i < n; i++) { const k = i * 3; A.x = P[k]; A.y = P[k + 1]; A.z = P[k + 2]; B.x = P[k + 3]; B.y = P[k + 4]; B.z = P[k + 5]; this.piece(true, A, B, wa + (wb - wa) * i / n, wa + (wb - wa) * (i + 1) / n, g(i, 0), g(i, 1), g(i, 2), g(i + 1, 0), g(i + 1, 1), g(i + 1, 2), i, i + 1, t, t, 1, hue, 'bolt', seed, 1, 0.25) }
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
const die = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return (x - Math.floor(x)) * 2 - 1 }
const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 }, C = { x: 0, y: 0, z: 0 }, D = { x: 0, y: 0, z: 0 }, A2 = { x: 0, y: 0, z: 0 }

/** A strip that follows something: call `to` with its place every frame or tick. */
export class Trail {
  on = false; private p = { x: 0, y: 0, z: 0 }; private w = 0; private tx = 0; private ty = 0; private tz = 0; private u = 0; private t = 0; private seed = 0; private n = 0
  constructor(private r: Ribbons) {}
  /** Lets go: the last piece runs out to a point. */
  stop() { if (!this.on) return; this.on = false; if (this.n < 1 || this.w < 0.02) return; const l = Math.hypot(this.tx, this.ty, this.tz) || 1, k = Math.max(l, this.w * 1.1) / l, t = now(), x = this.tx * k, y = this.ty * k, z = this.tz * k; TIP.x = this.p.x + x; TIP.y = this.p.y + y; TIP.z = this.p.z + z; if (t - this.t < 0.2) this.r.piece(false, this.p, TIP, this.w, 0, x, y, z, x, y, z, this.u, this.u + l * k, this.t, t, this.life * 0.8, this.hue, this.look, this.seed, this.grow, this.flat, this.rise) }
  private life = 0; private hue: Hue = 'dust'; private look: Look = 'dust'; private grow = 1; private flat = 0; private rise = 0; private run = 0
  to(p: V3, width: number, hue: Hue, look: Look, life: number, grow = 1, flat = 0, rise = 0) {
    const t = now(); if (!this.on || t - this.t > 0.2) { this.on = true; this.p.x = p.x; this.p.y = p.y; this.p.z = p.z; this.w = 0; this.u = rnd() * 40; this.t = t; this.seed = rnd(); this.n = 0; this.run = 0; this.life = life; this.hue = hue; this.look = look; this.grow = grow; this.flat = flat; this.rise = rise; return }
    const x = p.x - this.p.x, y = p.y - this.p.y, z = p.z - this.p.z, l = Math.hypot(x, y, z); if (l < 0.04 && t - this.t < 0.08) return; if (l > 12) { this.on = false; return } this.run += l; if (!flat) { const s = Math.min(1, this.run / (width * 2.2 + 0.01)); width *= s * (2 - s) } // it starts as a point
    // The way at the join is shared by both pieces, scaled to each one's length.
    const pl = Math.hypot(this.tx, this.ty, this.tz) || 1, k = this.n ? l / pl : 0, ax = this.n ? this.tx * k : x, ay = this.n ? this.ty * k : y, az = this.n ? this.tz * k : z
    this.r.piece(false, this.p, p, this.w, width, ax, ay, az, x, y, z, this.u, this.u + l, this.t, t, life, hue, look, this.seed, grow, flat, rise)
    this.p.x = p.x; this.p.y = p.y; this.p.z = p.z; this.w = width; this.tx = x; this.ty = y; this.tz = z; this.u += l; this.t = t; this.n++
  }
}
const TIP = { x: 0, y: 0, z: 0 }
void step
