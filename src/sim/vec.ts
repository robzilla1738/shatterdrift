// Small vector tools that write into their first argument, so that a tick makes no garbage.
import type { V3 } from '../core/types'
export const TAU = Math.PI * 2
export const v3 = (x = 0, y = 0, z = 0): V3 => ({ x, y, z })
export const set = (o: V3, x: number, y: number, z: number) => { o.x = x; o.y = y; o.z = z; return o }
export const put = (o: V3, a: V3) => { o.x = a.x; o.y = a.y; o.z = a.z; return o }
export const own = (a: V3): V3 => ({ x: a.x, y: a.y, z: a.z })
export const add = (o: V3, a: V3, b: V3) => set(o, a.x + b.x, a.y + b.y, a.z + b.z)
export const sub = (o: V3, a: V3, b: V3) => set(o, a.x - b.x, a.y - b.y, a.z - b.z)
export const mul = (o: V3, a: V3, s: number) => set(o, a.x * s, a.y * s, a.z * s)
export const mad = (o: V3, a: V3, b: V3, s: number) => set(o, a.x + b.x * s, a.y + b.y * s, a.z + b.z * s)
export const dot = (a: V3, b: V3) => a.x * b.x + a.y * b.y + a.z * b.z
export const len2 = (a: V3) => a.x * a.x + a.y * a.y + a.z * a.z
export const len = (a: V3) => Math.sqrt(len2(a))
export const flen = (a: V3) => Math.sqrt(a.x * a.x + a.z * a.z)
export const dist2 = (a: V3, b: V3) => { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return x * x + y * y + z * z }
export const fdist2 = (a: V3, b: V3) => { const x = a.x - b.x, z = a.z - b.z; return x * x + z * z }
/** Unit length, or nothing if there is nothing to go by. */
export const norm = (o: V3, a: V3) => { const l = len(a); return l > 1e-9 ? mul(o, a, 1 / l) : set(o, 0, 0, 0) }
/** The level heading of `a`; `b` if it has none. */
export const level = (o: V3, a: V3, b?: V3): V3 => { const l = flen(a); return l > 1e-5 ? set(o, a.x / l, 0, a.z / l) : b ? level(o, b) : set(o, 0, 0, 1) }
/** A level heading lifted by `deg` degrees. */
export const lifted = (o: V3, d: V3, deg: number) => { const a = deg * 0.017453292519943295, c = Math.cos(a), y = Math.sin(a); level(o, d); return set(o, o.x * c, y, o.z * c) }
/** Moves `a` toward `b` by at most `by`. */
export const near = (o: V3, a: V3, b: V3, by: number) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.sqrt(x * x + y * y + z * z); if (l <= by || l < 1e-9) return put(o, b); const k = by / l; return set(o, a.x + x * k, a.y + y * k, a.z + z * k) }
export const mix3 = (o: V3, a: V3, b: V3, t: number) => set(o, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t)
export const heading = (o: V3, yaw: number) => set(o, Math.sin(yaw), 0, Math.cos(yaw))
export const yawOf = (d: V3) => Math.atan2(d.x, d.z)
export const wrap = (a: number) => { while (a > Math.PI) a -= TAU; while (a < -Math.PI) a += TAU; return a }
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
export const sat = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const smooth = (a: number, b: number, x: number) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t) }
export const toward = (a: number, b: number, by: number) => (a < b ? Math.min(a + by, b) : Math.max(a - by, b))
