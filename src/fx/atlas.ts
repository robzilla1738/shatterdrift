import * as THREE from 'three/webgpu'
// Sixteen drawn marks, 128 pixels each, kept as heights: a mark is wherever its height is above a level, so it can swell, thin and tear with a clean edge. Red is the height, green the light inside.
export const MARK = { dot: 0, star: 1, puff: 2, flame: 3, drop: 4, spark: 5, glint: 6, wisp: 7, fork: 8, splash: 9, bubble: 10, flake: 11, spikes: 12, chunk: 13, plus: 14, arrow: 15 } as const
export type Mark = keyof typeof MARK
const S = 192, G = 4
const hash = (i: number, s: number) => { const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return x - Math.floor(x) }, clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t) }
const wave = (x: number, s: number) => { const i = Math.floor(x), t = x - i, k = t * t * (3 - 2 * t); return hash(i, s) * (1 - k) + hash(i + 1, s) * k }
/** Rays round a centre, each with its own length. */
const rays = (a: number, n: number, s: number, lo: number, hi: number, sharp: number) => { const k = ((a / 6.28318 + 1) % 1) * n, i = Math.floor(k), t = Math.abs(k - i - 0.5) * 2; return lo + (hi - lo) * (0.35 + 0.65 * hash(i % n, s)) * Math.pow(1 - t, sharp) }
const seg = (x: number, y: number, ax: number, ay: number, bx: number, by: number) => { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)); return Math.hypot(x - ax - dx * t, y - ay - dy * t) }
const blobs = (n: number, s: number, spread: number, big: number) => Array.from({ length: n }, (_, i) => { const a = i * 2.4 + hash(i, s), r = i ? spread * Math.sqrt(hash(i, s + 1) * 0.7 + 0.3) : 0; return [Math.cos(a) * r, Math.sin(a) * r, big * (0.55 + 0.45 * hash(i, s + 2)) * (i ? 1 : 1.25)] })
const PUFF = blobs(11, 3, 0.48, 0.42), WET = blobs(13, 9, 0.66, 0.2), FORK = (() => { const l: number[][] = []; const go = (x: number, y: number, a: number, n: number, w: number, s: number) => { for (let i = 0; i < n; i++) { const b = a + (hash(i, s) - 0.5) * 1.7, d = 0.2 + hash(i, s + 5) * 0.12, X = x + Math.cos(b) * d, Y = y + Math.sin(b) * d; l.push([x, y, X, Y, w * (1 - i / n * 0.7)]); if (i && n > 3 && hash(i, s + 9) > 0.35) go(X, Y, b + (hash(i, s + 3) > 0.5 ? 0.9 : -0.9), 2, w * 0.6, s + i * 7); x = X; y = Y } }; go(-0.85, 0, 0, 7, 0.055, 4); return l })()
const union = (x: number, y: number, l: number[][]): [number, number] => { let d = -9, g = 0.5; for (const [a, b, r] of l) { const q = 1 - Math.hypot(x - a, y - b) / r; if (q > d) { d = q; g = 0.5 + (y - b) / r * 0.42 - (x - a) / r * 0.22 } } return [d, g] }
function at(k: number, x: number, y: number): [number, number] { // x, y in -1..1, y up
  const r = Math.hypot(x, y), a = Math.atan2(y, x), rim = clamp((1 - Math.max(Math.abs(x), Math.abs(y))) * 9)
  switch (k) {
    case 0: return [1 - r, 1 - r]
    case 1: { const l = Math.max(rays(a, 9, 2, 0.26, 1, 1.9), rays(a + 0.3, 15, 7, 0.2, 0.62, 2)); return [1 - r / l, 1 - r] }
    case 2: { // smoke: lobes that melt into one another, thin toward the rim, lit from above and the left
      let d = 0, g = 0, w = 0; for (const [p, q, s] of PUFF) { const k = Math.max(0, 1 - ((x - p) ** 2 + (y - q) ** 2) / (s * s * 1.7)), c = k * k; d += c; g += c * ((y - q) * 0.75 - (x - p) * 0.35) / s; w += c }
      return [clamp((1 - Math.exp(-d * 1.15)) * ss(1, 0.6, r)), clamp(0.5 + (w > 0.01 ? g / w * 0.42 : 0) + y * 0.24)] }
    case 3: { const t = (y + 1) / 2, c = Math.sin(t * 4.6 + 0.4) * 0.17 * t, w = 0.52 * Math.pow(Math.sin(Math.pow(clamp(t), 0.55) * 3.1416), 0.9) * (1 - t * 0.35) + 0.001, d = 1 - Math.abs(x - c) / w, lick = 1 - seg(x, y, 0.16, -0.25, 0.42, 0.42) / (0.16 * clamp(1 - (y + 0.3) * 0.7)); return [Math.max(d * ss(0, 0.16, t) * (1 - t * 0.28), lick * 0.7), clamp(1 - t)] }
    case 4: { const t = (x + 1) / 2, w = 0.34 * Math.pow(t, 0.9) * Math.sqrt(clamp(1 - Math.pow(t, 7))) * 1.2 + 0.001; return [1 - Math.abs(y) / w, clamp(0.5 + y * 1.6 + (t > 0.62 && t < 0.8 && y > 0.05 && y < 0.16 ? 0.6 : 0))] }
    case 5: { const t = (x + 1) / 2, w = 0.2 * Math.pow(t, 1.3) * ss(1, 0.86, t) + 0.0005; return [(1 - Math.abs(y) / w) * (0.35 + t * 0.65), t] }
    case 6: { const q = Math.pow(Math.abs(x), 0.5) + Math.pow(Math.abs(y), 0.5); return [clamp(1.0 - q * 0.97), 1 - r] }
    case 7: { const t = (x + 1) / 2, c = Math.sin(t * 5.2) * 0.34 * (1 - t * 0.3), w = 0.17 * Math.sin(Math.pow(clamp(t), 0.7) * 3.1416) + 0.001; return [1 - Math.abs(y - c) / w, clamp(0.5 + (y - c) * 2)] }
    case 8: { let d = -1; for (const [p, q, X, Y, w] of FORK) d = Math.max(d, 1 - seg(x, y, p, q * 0.9, X, Y * 0.9) / (w * 2.1)); return [clamp(d), d] }
    case 9: { const [d, g] = union(x, y, WET), t = 1 - r / rays(a, 11, 5, 0.3, 0.95, 1.4); return [Math.max(d, t), clamp(g)] }
    case 10: { const d = 1 - Math.abs(r - 0.78) / 0.15, hi = 1 - Math.hypot(x + 0.3, y - 0.36) / 0.17; return [clamp(Math.max(d, hi)), 0.7] }
    case 11: { const s = Math.abs((((a / 1.0472) % 1) + 1) % 1 - 0.5) * 1.0472, X = Math.cos(0.5236 - s) * r, Y = Math.sin(0.5236 - s) * r, d = Math.max(1 - Y / 0.07, 1 - seg(X, Y, 0.45, 0, 0.66, 0.2) / 0.06, 1 - seg(X, Y, 0.7, 0, 0.84, 0.14) / 0.05) * ss(0.98, 0.9, r); return [clamp(d), 1 - r] }
    case 12: { const l = Math.max(rays(a, 15, 11, 0.2, 1, 1.8), rays(a + 0.1, 22, 17, 0.18, 0.6, 1.7)); return [1 - r / l, 1 - r] }
    case 13: { const n = 6, i = Math.round(a / 6.28318 * n), c = i / n * 6.28318 + (hash(i + 9, 3) - 0.5) * 0.35; return [1 - Math.cos(a - c) * r / (0.62 + 0.2 * hash(i + 9, 8)), clamp(0.5 + y * 0.5)] }
    case 14: { const A = Math.abs(x), B = Math.abs(y); return [1 - Math.min(Math.max(A / 0.2, B / 0.66), Math.max(A / 0.66, B / 0.2)) ** 1.0 * 0.96, clamp(0.5 + y * 0.6)] }
    default: { const t = y - 0.5 + Math.abs(x) * 0.95; return [Math.min(1 - Math.abs(t) / 0.24, (1 - Math.abs(x) / 0.84) * 3), 0.7] }
  } void rim
}
let map: THREE.DataTexture | null = null
export function atlas() {
  if (map) return map; const W = S * G, d = new Uint8Array(W * W * 4)
  for (let k = 0; k < G * G; k++) for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = ((i + 0.5) / S) * 2.12 - 1.06, y = ((j + 0.5) / S) * 2.12 - 1.06, e = clamp((1.06 - Math.max(Math.abs(x), Math.abs(y))) * 14), [r, g] = at(k, x, y), o = (((k >> 2) * S + j) * W + (k & 3) * S + i) * 4; d[o] = clamp(r) * e * 255; d[o + 1] = clamp(g) * 255; d[o + 2] = 0; d[o + 3] = 255 }
  map = new THREE.DataTexture(d, W, W, THREE.RGBAFormat); map.magFilter = THREE.LinearFilter; map.minFilter = THREE.LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true; return map
}
