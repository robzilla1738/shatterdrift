import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air, sway } from '../../render/air'
import { CLOSE, copy, Copies, Heap, LeafMaterial, lerp, maps, pal, poolLight, place, placeDir, rng, worldNormal, type Level, type Spot } from './kit'
import { lean } from '../../render/lean'
import { bendAt } from './bend'
import { melting } from '../../render/melt'
const { Fn, attribute, cameraPosition, float, fract, length, mix, normalGeometry, normalize, positionGeometry, smoothstep, sin, texture, uniform, uv, varying, vec2, vec3, positionWorld } = T
type C3 = readonly [number, number, number]
const mixC = (a: C3, b: C3, t: number): C3 => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
const GREEN: C3 = [0.07, 0.13, 0.025], PALE: C3 = [0.17, 0.25, 0.06], DARK: C3 = [0.03, 0.065, 0.018]
export type PlantKind = 'daisy' | 'buttercup' | 'lupin' | 'heather' | 'glowflower' | 'bell' | 'fern' | 'shrub' | 'ivy' | 'herb' | 'seed' | 'tuft' | 'mushroom'

// ---------- pieces ----------
/** A thin stem, as a ribbon pair. Returns its top. */
function stem(h: Heap, x: number, z: number, y0: number, H: number, lx: number, lz: number, w: number, a: C3, b: C3, full: number, cross = true) {
  const S = 3; for (const o of cross ? [0, 1] : [0]) { let p = -1; for (let s = 0; s <= S; s++) { const t = s / S, px = x + lx * t * t, pz = z + lz * t * t, y = y0 + H * t, c = mixC(a, b, t), ww = w * (1 - t * 0.4), i = h.v(px - (o ? 0 : ww), y, pz - (o ? ww : 0), 0, 1, 0.2, c, (y / full) ** 1.4, 0.4); h.v(px + (o ? 0 : ww), y, pz + (o ? ww : 0), 0, 1, 0.2, c, (y / full) ** 1.4, 0.4); if (p >= 0) h.q(p, p + 1, i + 1, i); p = i } }
  return [x + lx, y0 + H, z + lz] as const
}
/** A leaf blade lying along a direction, folded at the rib. */
function blade(h: Heap, x: number, y: number, z: number, yaw: number, pitch: number, L: number, w: number, a: C3, b: C3, sw: number, droop = 0.3, thin = 0.7, S = 2) {
  const cx = Math.cos(yaw), cz = Math.sin(yaw); let p = -1, px = x, py = y, pz = z, q = pitch; for (let s = 0; s <= S; s++) { const t = s / S, ww = w * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.9)) * (s === S ? 0.05 : 1), c = mixC(a, b, t), ny = Math.cos(q), nr = -Math.sin(q), i = h.v(px - cz * ww, py + ww * 0.25, pz + cx * ww, cx * nr, ny, cz * nr, c, sw, thin); h.v(px, py, pz, cx * nr, ny, cz * nr, mixC(c, PALE, 0.2), sw, thin); h.v(px + cz * ww, py + ww * 0.25, pz - cx * ww, cx * nr, ny, cz * nr, c, sw, thin); if (p >= 0) { h.q(p, p + 1, i + 1, i); h.q(p + 1, p + 2, i + 2, i + 1) } p = i; px += (cx * Math.cos(q) * L) / S; pz += (cz * Math.cos(q) * L) / S; py += (Math.sin(q) * L) / S; q -= droop / S * 2 }
}
/** A flower head facing a way: petals round a button. */
function head(h: Heap, p: readonly number[], n: number, r: number, cup: number, inner: C3, outer: C3, button: C3, br: number, tilt: number, yaw: number, sw: number, glow: number, point: number, far: boolean, r0: () => number) {
  const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw), put = (x: number, y: number, z: number, c: C3, thin = 0.8, g = glow) => { const y1 = y * ct - z * st, z1 = y * st + z * ct; return h.v(p[0] + x * cy + z1 * sy, p[1] + y1, p[2] + z1 * cy - x * sy, st * sy * 0.5, 1, st * cy * 0.5, c, sw, thin, g) }
  for (let k = 0; k < n; k++) { const a = (k / n) * 6.283 + r0() * 0.12, L = r * (0.9 + r0() * 0.18), w = (3.0 * r) / n, c = Math.cos(a), s = Math.sin(a), u = cup * L * (0.8 + r0() * 0.5); const A = put(c * br * 0.5, 0, s * br * 0.5, inner), m = 0.62, B1 = put(c * L * m - s * w * 0.5, u * 0.6 - w * 0.1, s * L * m + c * w * 0.5, mixC(inner, outer, 0.6)), B2 = put(c * L * m + s * w * 0.5, u * 0.6 - w * 0.1, s * L * m - c * w * 0.5, mixC(inner, outer, 0.6))
    if (far) { h.t(A, B1, B2); continue } const e = (1 - point) * 0.34 * w, D1 = put(c * L - s * e, u, s * L + c * e, outer), D2 = put(c * L + s * e, u, s * L - c * e, outer); h.t(A, B1, B2); h.q(B1, D1, D2, B2) }
  const M = put(0, br * 0.7, 0, button, 0.2, glow * 1.2), m = far ? 4 : 7; let a0 = -1, a1 = -1; for (let k = 0; k <= m; k++) { const a = (k / m) * 6.283, q = put(Math.cos(a) * br, br * 0.1, Math.sin(a) * br, mixC(button, DARK, 0.25), 0.2, glow); if (k) h.t(M, q, a1); a1 = q; if (a0 < 0) a0 = q }
}
// ---------- leaf sheet pieces ----------
const SHEET = { firA: [0.01, 0.0, 0.985, 0.375], firB: [0.01, 0.375, 0.985, 0.25], fern: [0.01, 0.628, 0.98, 0.182], shrub: [0.008, 0.815, 0.48, 0.182], ivy: [0.502, 0.822, 0.49, 0.172] } as const
/** A bent card from the leaf sheet growing along a direction; it droops, then `lift`s at the end. `peak` raises the middle like a roof. */
export function card(h: Heap, k: keyof typeof SHEET, x: number, y: number, z: number, yaw: number, pitch: number, L: number, w: number, S: number, droop: number, peak: number, sw0: number, sw1: number, shade0: number, shade1: number, out: number, roll = 0, flip = false) {
  const R = SHEET[k], cx = Math.cos(yaw), cz = Math.sin(yaw); let p = -1, r = 0, py = y, q = pitch; const cr = Math.cos(roll), sr = Math.sin(roll)
  for (let s = 0; s <= S; s++) {
    const t = s / S, nx = -Math.sin(q) * cx, ny = Math.cos(q), nz = -Math.sin(q) * cz, sh = lerp(shade0, shade1, t), sw = lerp(sw0, sw1, t), bx = x + cx * r, bz = z + cz * r; let i = -1
    for (const e of [-1, 0, 1]) { const o = e * w * 0.5, lx = -cz * o * cr, ly = (e ? -peak * w * 0.5 : 0) + o * sr, lz = cx * o * cr, N0 = [nx - cz * e * peak * 1.4 + cx * out, ny, nz + cx * e * peak * 1.4 + cz * out], l = Math.hypot(...N0); const v = h.v(bx + lx, py + ly, bz + lz, N0[0] / l, N0[1] / l, N0[2] / l, [1, 1, 1], sw, 1, 0, R[0] + R[2] * t, R[1] + R[3] * (0.5 + (flip ? -e : e) * 0.5), sh); if (i < 0) i = v }
    if (p >= 0) { h.q(p, p + 1, i + 1, i); h.q(p + 1, p + 2, i + 2, i + 1) } p = i; r += (Math.cos(q) * L) / S; py += (Math.sin(q) * L) / S; q += k[0] !== 'f' || k === 'fern' || s < S * 0.5 ? -droop / S : (droop * 1.15) / S
  }
}

// ---------- plants ----------
export function shape(kind: PlantKind, lod: number, seed = 1): THREE.BufferGeometry {
  const h = new Heap(), r = rng(seed * 31 + kind.length * 7 + kind.charCodeAt(0)), R = (a: number, b: number) => a + r() * (b - a), far = lod > 0, few = lod > 1
  const scatter = (n: number, rad: number, f: (x: number, z: number, a: number, i: number) => void) => { for (let i = 0; i < n; i++) { const a = i * 2.4 + R(0, 0.8), d = rad * Math.sqrt((i + 0.4) / n); f(Math.cos(a) * d, Math.sin(a) * d, a, i) } }
  if (kind === 'daisy' || kind === 'glowflower' || kind === 'buttercup') {
    const D = { daisy: { n: 4, H: [0.34, 0.6], pet: 15, r: 0.052, cup: -0.06, a: [0.72, 0.70, 0.66], b: [0.92, 0.90, 0.86], c: [0.85, 0.5, 0.03], br: 0.017, glow: 0, pt: 0.35 }, buttercup: { n: 5, H: [0.32, 0.58], pet: 6, r: 0.036, cup: 0.5, a: [0.75, 0.40, 0.01], b: [0.95, 0.66, 0.03], c: [0.6, 0.35, 0.02], br: 0.012, glow: 0, pt: 0 }, glowflower: { n: 4, H: [0.3, 0.55], pet: 8, r: 0.06, cup: 0.28, a: [0.55, 0.9, 1.0], b: [0.06, 0.42, 0.95], c: [0.85, 1, 0.9], br: 0.012, glow: 1, pt: 0.9 } }[kind] as any
    scatter(D.n, 0.22, (x, z, a) => { const H = R(D.H[0], D.H[1]), t = stem(h, x, z, 0, H, R(-0.06, 0.06), R(-0.06, 0.06), far ? 0.006 : 0.0035, DARK, PALE, 0.6, !far); head(h, t, few ? 4 : far ? Math.min(7, D.pet) : D.pet, D.r * R(0.8, 1.15) * (few ? 1.3 : far ? 1.15 : 1), D.cup, D.a, D.b, D.c, D.br, R(0.1, 0.75), a + R(-1, 1), (t[1] / 0.6) ** 1.4, D.glow, D.pt, far, r); if (!far) for (let k = 0; k < 3; k++) blade(h, x, 0.01, z, a + k * 2.1, R(0.5, 1), R(0.1, 0.18), 0.014, GREEN, PALE, 0.05) })
  } else if (kind === 'lupin') {
    const leafy = (x: number, y: number, z: number, L: number, yaw: number) => { const m = few ? 3 : far ? 5 : 9; for (let k = 0; k < m; k++) blade(h, x, y, z, yaw + (k / m) * 6.283, R(0.1, 0.45), L * R(0.8, 1.1), L * (few ? 0.4 : far ? 0.24 : 0.15), GREEN, [0.12, 0.22, 0.05], 0.25 + y * 0.3, 0.9, 0.8, far ? 1 : 2) }
    scatter(few ? 4 : far ? 6 : 11, 0.3, (x, z, a) => { const H = R(0.16, 0.42), lx = Math.cos(a) * R(0.05, 0.2), lz = Math.sin(a) * R(0.05, 0.2), t = stem(h, x * 0.5, z * 0.5, 0, H, lx, lz, 0.005, DARK, GREEN, 1, false); leafy(t[0], t[1], t[2], R(0.1, 0.16), a) })
    scatter(5, 0.24, (x, z, a, i) => {
      const H = R(0.72, 1.0) - i * 0.06, sp = R(0.34, 0.44), lx = R(-0.07, 0.07), lz = R(-0.07, 0.07), hue = R(0, 1); stem(h, x, z, 0, H, lx, lz, 0.007, GREEN, [0.16, 0.12, 0.2], 1, !far)
      const n = few ? 11 : far ? 26 : 74; for (let k = 0; k < n; k++) { const t = k / (n - 1), y = H - sp + sp * 1.04 * t, q = (y / H) ** 2, an = k * 2.39996, rad = 0.056 * (1 - t ** 2.2 * 0.86) * (1 - Math.max(0, 0.12 - t) * 3), cx = x + lx * q, cz = z + lz * q, c = Math.cos(an), s = Math.sin(an), lo: C3 = mixC([0.17, 0.07, 0.56], [0.30, 0.10, 0.54], hue), hi: C3 = mixC([0.46, 0.33, 0.92], [0.64, 0.42, 0.86], hue), b = mixC(mixC(lo, hi, R(0.1, 0.9)), [0.34, 0.36, 0.42], Math.max(0, t - 0.78) * 3.4), w = (few ? 0.05 : far ? 0.032 : 0.0185) * (1 - t * 0.45), sw = (y / 1) ** 1.5
        const o = h.v(cx + c * rad * 0.15, y - 0.004, cz + s * rad * 0.15, c * 0.6, 0.6, s * 0.6, mixC(b, [0.05, 0.02, 0.15], 0.6), sw, 0.7), l = h.v(cx + c * rad * 0.75 - s * w, y + 0.003, cz + s * rad * 0.75 + c * w, c * 0.7 - s * 0.3, 0.6, s * 0.7 + c * 0.3, b, sw, 0.8), m = h.v(cx + c * rad * 0.75 + s * w, y + 0.003, cz + s * rad * 0.75 - c * w, c * 0.7 + s * 0.3, 0.6, s * 0.7 - c * 0.3, b, sw, 0.8), e = h.v(cx + c * rad * 1.15, y + 0.016 * (1 - t), cz + s * rad * 1.15, c * 0.6, 0.9, s * 0.6, mixC(b, [0.8, 0.75, 0.95], 0.35), sw, 0.8); h.t(o, l, m); h.t(l, e, m) } })
  } else if (kind === 'heather') {
    scatter(few ? 8 : far ? 12 : 34, 0.3, (x, z, a) => { const H = R(0.3, 0.56), lx = Math.cos(a) * R(0.05, 0.26), lz = Math.sin(a) * R(0.05, 0.26), br: C3 = [0.07, 0.05, 0.03]; stem(h, x * 0.55, z * 0.55, 0, H, lx, lz, 0.004, br, GREEN, 0.7, false); const n = few ? 4 : far ? 8 : 24; for (let k = 0; k < n; k++) { const t = (k + 0.3) / n, y = H * (0.2 + t * 0.82), q = (y / H) ** 2, an = k * 2.4 + a, pink = t > 0.34, c = Math.cos(an), s = Math.sin(an), w = (few ? 0.055 : far ? 0.03 : 0.0135) * (pink ? 1 : 1.3) * (1.15 - t * 0.5), cx = x * 0.55 + lx * q, cz = z * 0.55 + lz * q, b: C3 = pink ? mixC([0.42, 0.08, 0.27], [0.80, 0.36, 0.58], R(0, 1)) : mixC(DARK, GREEN, R(0, 1)), sw = (y / 0.7) ** 1.5; const A = h.v(cx, y - 0.005, cz, c * 0.5, 0.7, s * 0.5, mixC(b, DARK, 0.4), sw, 0.5), B = h.v(cx + c * w - s * w * 0.8, y + 0.006, cz + s * w + c * w * 0.8, c * 0.5, 0.8, s * 0.5, b, sw, 0.6), D = h.v(cx + c * w + s * w * 0.8, y + 0.006, cz + s * w - c * w * 0.8, c * 0.5, 0.8, s * 0.5, b, sw, 0.6), E = h.v(cx + c * w * 1.7, y + w * 1.1, cz + s * w * 1.7, c * 0.4, 1, s * 0.4, mixC(b, [0.9, 0.7, 0.8], pink ? 0.3 : 0), sw, 0.6); h.t(A, B, D); h.t(B, E, D) } })
  } else if (kind === 'bell') {
    scatter(6, 0.2, (x, z, a, i) => { const H = R(0.3, 0.55), t = stem(h, x, z, 0, H, R(-0.1, 0.1), R(-0.1, 0.1), 0.004, DARK, GREEN, 0.6, !far); head(h, t, far ? 5 : 7, 0.034, 0.65, [0.32, 0.14, 0.55], [0.60, 0.34, 0.82], [0.9, 0.8, 0.5], 0.008, R(0.2, 1), a, (H / 0.6) ** 1.4, i % 2 ? 0.25 : 0, 0.5, far, r); if (!far) blade(h, x, 0, z, a, 0.9, 0.16, 0.012, GREEN, PALE, 0.05) })
  } else if (kind === 'herb') { // low broad leaves that break up the grass
    scatter(few ? 3 : far ? 7 : 16, 0.2, (x, z, a) => { const H = R(0.05, 0.2); for (let k = 0; k < 3; k++) blade(h, x, H, z, a + k * 2.1, R(-0.1, 0.5), R(0.06, 0.13) * (few ? 1.5 : 1), R(0.022, 0.036) * (few ? 1.6 : 1), GREEN, [0.15, 0.25, 0.05], 0.2, 0.5, 0.8, 1) })
  } else if (kind === 'tuft') { // short turf for ledges and the tops of stones
    scatter(few ? 4 : far ? 9 : 30, 0.17, (x, z, a) => blade(h, x, -0.02, z, a + R(-0.7, 0.7), R(0.95, 1.5), R(0.12, 0.3), few ? 0.024 : far ? 0.011 : 0.0055, [0.035, 0.055, 0.010], mixC([0.16, 0.21, 0.035], [0.30, 0.33, 0.07], R(0, 1)), 0.25, R(0.5, 1.3), 0.8, far ? 1 : 3))
  } else if (kind === 'seed') { // tall grass in seed
    scatter(few ? 3 : far ? 5 : 9, 0.2, (x, z, a) => { const H = R(0.62, 1.0), lx = Math.cos(a) * R(0.05, 0.25), lz = Math.sin(a) * R(0.05, 0.25), t = stem(h, x, z, 0, H, lx, lz, 0.0032, PALE, [0.34, 0.30, 0.12], 1, !far), m = far ? 2 : 9; for (let k = 0; k < m; k++) { const f = k / m, y = t[1] - 0.02 + f * 0.17, w = (far ? 0.016 : 0.010) * (1 - f * 0.5), an = k * 2.4; blade(h, t[0] + lx * 0.3 * f, y, t[2] + lz * 0.3 * f, an, 1.1, far ? 0.09 : 0.035, w, [0.26, 0.21, 0.08], [0.48, 0.42, 0.20], 1, 0.1, 0.6, 1) } for (let k = 0; k < 2; k++) blade(h, x, 0, z, a + k * 3, 1.2, R(0.3, 0.5), 0.006, GREEN, PALE, 0.3, 0.9, 0.6, far ? 1 : 3) })
  } else if (kind === 'mushroom') { // lanterns of the dark: pale stems, caps that burn from within
    const side = few ? 5 : far ? 6 : 10; scatter(far ? 5 : 7, 0.24, (x, z, a, i) => { const H = (i ? R(0.08, 0.3) : 0.42), w = H * R(0.34, 0.46) + 0.02, t = stem(h, x, z, -0.03, H, Math.cos(a) * H * 0.22, Math.sin(a) * H * 0.22, 0.008 + H * 0.02, [0.16, 0.26, 0.28], [0.5, 0.8, 0.8], 1.6, true), ring = (r0: number, y: number, c: C3, g: number, n: number) => { let s = -1; for (let k = 0; k <= side; k++) { const b = (k / side) * 6.283, v = h.v(t[0] + Math.cos(b) * r0, t[1] + y, t[2] + Math.sin(b) * r0, Math.cos(b) * 0.7, n, Math.sin(b) * 0.7, c, 0.1, 0.6, g); if (s < 0) s = v } return s }
      const top: C3 = i % 3 === 1 ? [0.26, 0.07, 0.62] : [0.01, 0.30, 0.40], low: C3 = i % 3 === 1 ? [0.62, 0.24, 1.0] : [0.10, 0.95, 0.80], e = h.v(t[0], t[1] + w * 0.62, t[2], 0, 1, 0, top, 0.1, 0.6, 0.35), A = ring(w * 0.62, w * 0.42, top, 0.45, 0.8), B = ring(w, 0, low, 1.1, 0.2), C = far ? -1 : ring(w * 0.25, w * 0.14, low, 1.6, -1); for (let k = 0; k < side; k++) { h.t(e, A + k + 1, A + k); h.q(A + k, A + k + 1, B + k + 1, B + k); if (C >= 0) h.q(B + k, B + k + 1, C + k + 1, C + k) } })
  } else if (kind === 'fern') {
    const n = far ? 8 : 13; for (let i = 0; i < n; i++) { const a = i * 2.4 + R(-0.2, 0.2), L = R(0.7, 1.05) * (i < 4 ? 0.8 : 1); card(h, 'fern', Math.cos(a) * 0.04, 0.02, Math.sin(a) * 0.04, a, i < 4 ? R(1.3, 1.5) : R(0.95, 1.3), L, L * 0.34, far ? 3 : 7, R(1.3, 1.9), 0.10, 0.05, 0.75, 0.45, 1.05, 0) }
  } else if (kind === 'shrub') {
    const n = far ? 34 : 104; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, a = i * 2.4, up = Math.acos(1 - t * 0.98), rr = R(0.05, 0.42), y = 0.06 + Math.cos(up) * rr * 1.1, x = Math.cos(a) * Math.sin(up) * rr, z = Math.sin(a) * Math.sin(up) * rr, L = R(0.28, 0.42) * (far ? 1.4 : 1); card(h, 'shrub', x, y, z, a + R(-0.6, 0.6), Math.PI / 2 - up + R(-0.5, 0.5), L, L * 0.74, 2, 0.5, 0.12, 0.15, 0.5, 0.34, 0.95, 0.5, R(-0.9, 0.9), r() < 0.5) }
  } else if (kind === 'ivy') { // hangs from its root down -y, against a wall behind (-z)
    for (let i = 0; i < 6; i++) { const L = R(0.9, 1.9); card(h, 'ivy', R(-0.55, 0.55), R(-0.1, 0.15), R(0.02, 0.12), Math.PI / 2, -1.25, L, 0.62, 3, 0.32, 0.05, 0.02, 0.3, 0.8, 1, 0.3, 0, r() < 0.5) }
  }
  return h.geo()
}

// ---------- materials ----------
const ex = attribute('ex', 'vec4') as N
/** From here on half the flowers stand for all of them. */
const THIN = 30
/** World place of a swaying copy; it shrinks away near the end of its range. */
export const livePlace = (far: N, tall: number, soft = 1, thin = false) => Fn(() => {
  const d = length(cameraPosition.sub(copy.at.xyz)), k = smoothstep(far, far.mul(0.78), d.add(copy.rand.x.mul(far).mul(0.12))).mul(smoothstep(0.6, 2.7, d)).mul(thin ? copy.rand.x.lessThan(0.5).select(smoothstep(THIN - 9, THIN, d).mul(0.3).add(1), smoothstep(THIN, THIN - 9, d)) : 1), w = place(positionGeometry.mul(k)).toVar(), b = bendAt(copy.at.xz).toVar(), s = ex.x.mul(copy.at.w).mul(tall)
  return w.add(sway(copy.at.xyz.add(positionGeometry.mul(0.6)), s).mul(soft)).add(vec3(b.x, b.z.mul(-0.7), b.y).mul(s).mul(0.8))
})() as N
let flowerMat: LeafMaterial | null = null, sheetMat: LeafMaterial | null = null
const far = uniform(60) as N
function flowers() {
  if (flowerMat) return flowerMat; const m = (flowerMat = new LeafMaterial({ side: THREE.DoubleSide, roughness: 0.7 })); m.name = 'flowers'; const c = varying(attribute('color', 'vec3')) as N, e = varying(ex) as N, t = varying(copy.rand) as N
  m.positionNode = livePlace(far, 0.9, 1, true); m.normalNode = worldNormal(normalize(varying(placeDir(normalGeometry)))); const k = mix(c, c.mul(vec3(1.18, 0.9, 1.05)), fract(t.x.mul(7.7)).mul(0.6)).mul(t.x.mul(0.3).add(0.85)).mul(smoothstep(-0.25, 0.35, e.x).mul(0.5).add(0.5)).toVar()
  m.colorNode = k; m.through = k.mul(e.z).mul(1.1); m.wrap = 0.8; m.emissiveNode = c.mul(e.w).mul(pal.glow).mul(sin(air.time.mul(1.3).add(t.x.mul(40))).mul(0.18).add(0.9)).add(k.mul(poolLight(positionWorld)).mul(float(1).sub(e.w.min(1)))); melting(m, clearWay(0.2, 0.9)); m.maskShadowNode = T.bool(true) as N; return m
}
/** Cards cut from the leaf sheet. Cut-out keeps its thickness far off by lowering the bar. */
export const sheetCut = (a: N) => a.sub(smoothstep(6, 90, length(cameraPosition.sub(positionWorld))).mul(-0.22).add(0.42))
/** A clear way from the lens to the body it follows: whatever grows across it melts. 1 is kept whole. */
export const wayTo = (wide = 1) => { const h = air.hero as N, s = h.xyz.sub(cameraPosition), q = positionWorld.sub(cameraPosition) as N, t = q.dot(s).div(s.dot(s).max(0.01)) as N, off = length(q.sub(s.mul(t))) as N, r = h.w.mul(t.mul(0.5).add(0.5)).mul(wide) as N; return smoothstep(r.mul(0.62), r.add(0.001), off).max(smoothstep(0.86, 0.98, t)) as N }
/** Leaves between you and the fight melt, so a wood never hides your own hero; at the sides of the picture they stay, as a frame. How much is kept, 0..1. */
export const clearView = (from: number, to: number) => { const d = length(cameraPosition.sub(positionWorld)) as N, o = (T.screenUV as N).sub(0.5).abs(), side = smoothstep(0.2, 0.42, o.x.max(o.y.sub(0.1))); return smoothstep(from, to, d).max(side.mul(smoothstep(from * 0.35, from * 0.8, d))).min(wayTo()) as N }
/** The edge of a cut leaf, soft over one pixel instead of a stair. */
export const leafEdge = (cut: N) => cut.div((T.fwidth(cut) as N).max(0.02)).add(0.5).clamp(0, 1) as N
/** The same as `clearView` for bark, blossom, posts and cloth, which melt only across that way and right before the lens. */
export const clearWay = (near = 0.5, far = 1.5, wide = 1) => wayTo(wide).min(smoothstep(near, far, length(cameraPosition.sub(positionWorld)))) as N
function sheet() {
  if (sheetMat) return sheetMat; const m = (sheetMat = new LeafMaterial({ side: THREE.DoubleSide, roughness: 0.62 })), s = (texture(maps.leaf, uv()) as N).toVar(), e = varying(ex) as N, t = varying(copy.rand) as N; m.name = 'sheet'
  m.positionNode = livePlace(far, 0.6); m.normalNode = worldNormal(normalize(varying(placeDir(normalGeometry)))); melting(m, clearView(1.2, 2.8).mul(leafEdge(sheetCut(s.a)))); m.maskShadowNode = (texture(maps.leaf, uv()) as N).a.greaterThan(0.35)
  const c = s.rgb.mul(mix(vec3(0.92, 0.84, 0.6), vec3(1.25, 0.98, 0.55), t.y)).mul(e.y).mul(t.x.mul(0.3).add(0.9)).mul(1.15).mul(pal.frond).toVar(); m.colorNode = c; m.emissiveNode = c.mul(poolLight(positionWorld)); m.through = c.mul(vec3(1.5, 1.5, 0.6)); m.wrap = 0.6; return m
}
const SHEETED: PlantKind[] = ['fern', 'shrub', 'ivy'], CAST: PlantKind[] = ['shrub', 'fern', 'lupin', 'heather']
/** Strews one kind of plant at given spots. */
export function plants(kind: PlantKind, spots: Spot[], q: Level, seed = 1) {
  far.value = q.plantFar; const mat = SHEETED.includes(kind) ? sheet() : flowers(), cast = CAST.includes(kind) && q.shadowPlants, n = kind === 'shrub' ? 11 : kind === 'daisy' ? 6.5 : 4.5, thin = /^(daisy|buttercup|lupin|heather|herb|seed|bell|tuft)$/.test(kind) && spots.length > 60
  // weaker machines do without the finest shape: one draw less a kind, and nobody kneels to look
  const l: ConstructorParameters<typeof Copies>[0] = [{ geo: shape(kind, 0, seed), mat, to: n, cast: false, also: cast ? [{ geo: shape(kind, 1, seed), on: [CLOSE] }] : [] }, { geo: shape(kind, 1, seed), mat, to: thin ? 11 : q.plantFar, cast: cast && kind === 'shrub' }, ...(thin ? [{ geo: shape(kind, 2, seed), mat, to: q.plantFar }] : [])]
  if (lean.join > 1) l.shift(); return new Copies(l, spots, 4, 2, SHEETED.includes(kind) ? 1e9 : THIN)
}
