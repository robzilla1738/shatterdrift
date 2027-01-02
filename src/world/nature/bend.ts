import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air } from '../../render/air'
const { Fn, length, smoothstep, texture, uniform, vec3, renderGroup } = T
// A soft map of pressed grass around the eye: bodies leave trails that rise again, blasts run outward in a ring.
const S = 128, SIZE = 56, CELL = SIZE / S
const state = new Float32Array(S * S * 3), bytes = new Uint8Array(S * S * 4).fill(128), map = new THREE.DataTexture(bytes, S, S, THREE.RGBAFormat)
map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = map.minFilter = THREE.LinearFilter; map.needsUpdate = true; for (let i = 0; i < S * S; i++) bytes[i * 4 + 2] = 0
const at = uniform(new THREE.Vector2()).setGroup(renderGroup) as N
type Wave = { x: number; z: number; r: number; t: number; f: number }
const waves: Wave[] = [], /** Rows with anything pressed in them: the others are passed over. */ rows = new Uint8Array(S); let busy = true, late = 0, odd = false
/** Push grass about a place: `f` 0..1. `dx,dz` lean a way instead of outward. */
export function press(x: number, z: number, r: number, f = 1, dx = 0, dz = 0) {
  const n = Math.ceil(r / CELL), ci = Math.round(x / CELL), cj = Math.round(z / CELL); busy = true
  for (let j = -n; j <= n; j++) { rows[(((cj + j) % S) + S) % S] = 1; for (let i = -n; i <= n; i++) {
    const wx = (ci + i) * CELL - x, wz = (cj + j) * CELL - z, d = Math.hypot(wx, wz); if (d > r) continue
    const k = (((cj + j) % S) + S) % S * S + (((ci + i) % S) + S) % S, w = (1 - d / r) ** 0.5 * f, q = d + 0.05
    state[k * 3] += ((dx || dz ? dx : wx / q) * w - state[k * 3]) * w; state[k * 3 + 1] += ((dx || dz ? dz : wz / q) * w - state[k * 3 + 1]) * w; state[k * 3 + 2] = Math.max(state[k * 3 + 2], w * (dx || dz ? 0.45 : 1))
  } }
}
/** A ring of wind running out from a blow or landing. */
export const blast = (x: number, z: number, r: number, f = 1) => { if (waves.length < 12) waves.push({ x, z, r, t: 0, f }) }
export function tickBend(dt: number, eye: THREE.Vector3) {
  at.value.set(eye.x, eye.z)
  for (const a of air.actors.array as THREE.Vector4[]) if (a.w > 0) press(a.x, a.z, a.w * 1.5, 1)
  for (let i = waves.length - 1; i >= 0; i--) { const w = waves[i]; w.t += dt / 0.55; if (w.t >= 1) { waves.splice(i, 1); continue } const R = w.r * (1 - (1 - w.t) ** 2), m = Math.max(6, Math.ceil((R * 6.28) / 1.1)), f = w.f * (1 - w.t) ** 0.7; for (let k = 0; k < m; k++) { const a = (k / m) * 6.2832, c = Math.cos(a), s = Math.sin(a); press(w.x + c * R, w.z + s * R, 1.3, f, c, s) } }
  late += dt; odd = !odd; if (!busy || odd) return; const k = Math.exp(-late * 1.5); late = 0; let any = 0 // every other picture: grass is slower than the eye
  for (let j = 0; j < S; j++) { if (!rows[j]) continue; let live = 0; for (let i = j * S, e = i + S; i < e; i++) { const o = i * 3, p = i * 4; if (state[o + 2] < 0.004) { if (bytes[p + 2]) { state[o] = state[o + 1] = state[o + 2] = 0; bytes[p] = bytes[p + 1] = 128; bytes[p + 2] = 0 } continue } live = 1; state[o] *= k; state[o + 1] *= k; state[o + 2] *= k; bytes[p] = 128 + state[o] * 127; bytes[p + 1] = 128 + state[o + 1] * 127; bytes[p + 2] = state[o + 2] * 255 } rows[j] = live; any |= live }
  map.needsUpdate = true; busy = !!any
}
/** xy = lean over the ground, z = flattening, at a ground place. */
export const bendAt = Fn(([xz]: N) => { const b = texture(map, xz.div(SIZE).add(0.5 / S)).level(0) as N, k = smoothstep(SIZE * 0.5, SIZE * 0.42, length(xz.sub(at))); return vec3(b.xy.sub(0.502).mul(2), b.z).mul(k) }) as N
