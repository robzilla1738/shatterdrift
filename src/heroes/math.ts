// Turns and places in flat arrays: no objects, no garbage. A quaternion is x y z w at a[i..i+3].
export type F = Float32Array | Float64Array | number[]
export const qmul = (o: F, k: number, a: F, i: number, b: F, j: number) => { const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[k] = aw * bx + ax * bw + ay * bz - az * by; o[k + 1] = aw * by - ax * bz + ay * bw + az * bx; o[k + 2] = aw * bz + ax * by - ay * bx + az * bw; o[k + 3] = aw * bw - ax * bx - ay * by - az * bz }
/** inverse(a) * b */
export const qdiv = (o: F, k: number, a: F, i: number, b: F, j: number) => { const ax = -a[i], ay = -a[i + 1], az = -a[i + 2], aw = a[i + 3], bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; o[k] = aw * bx + ax * bw + ay * bz - az * by; o[k + 1] = aw * by - ax * bz + ay * bw + az * bx; o[k + 2] = aw * bz + ax * by - ay * bx + az * bw; o[k + 3] = aw * bw - ax * bx - ay * by - az * bz }
export const qmix = (o: F, k: number, a: F, i: number, b: F, j: number, t: number) => { let bx = b[j], by = b[j + 1], bz = b[j + 2], bw = b[j + 3]; const ax = a[i], ay = a[i + 1], az = a[i + 2], aw = a[i + 3]; if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw } const s = 1 - t, x = ax * s + bx * t, y = ay * s + by * t, z = az * s + bz * t, w = aw * s + bw * t, l = 1 / (Math.sqrt(x * x + y * y + z * z + w * w) || 1); o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = w * l }
export const qaxis = (o: F, k: number, x: number, y: number, z: number, a: number) => { const s = Math.sin(a / 2); o[k] = x * s; o[k + 1] = y * s; o[k + 2] = z * s; o[k + 3] = Math.cos(a / 2) }
/** o = a turned by q */
export const qrot = (o: F, k: number, q: F, i: number, x: number, y: number, z: number) => { const qx = q[i], qy = q[i + 1], qz = q[i + 2], qw = q[i + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x); o[k] = x + qw * tx + qy * tz - qz * ty; o[k + 1] = y + qw * ty + qz * tx - qx * tz; o[k + 2] = z + qw * tz + qx * ty - qy * tx }
/** smallest turn from unit a to unit b */
export const qswing = (o: F, k: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number) => { const d = ax * bx + ay * by + az * bz; if (d < -0.9999) { const y = Math.abs(ax) < 0.9; qaxis(o, k, y ? 0 : -az, y ? az : 0, y ? -ay : ax, Math.PI); return } const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, w = 1 + d, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w); o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = w * l }
export const clamp = (x: number, a: number, b: number) => (x < a ? a : x > b ? b : x)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const step = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) }
export const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); return (a < 0 ? a + Math.PI * 2 : a) - Math.PI }
/** Moves a toward b so that the gap shrinks by e every 1/k seconds. */
export const ease = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt)
