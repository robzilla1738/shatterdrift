import { WILD, type MapData, type Match, type V3 } from '../core/types'
import { iconImage } from './icons'
const N = 512, G = 128
// Muted by day; by night slate and moonlight, so that the signs upon it are what one sees.
const TINT = [[98, 112, 74], [146, 148, 142], [118, 94, 68], [84, 168, 128], [78, 130, 156]], NIGHT = [[62, 76, 92], [104, 116, 134], [80, 76, 82], [70, 148, 128], [60, 112, 150]]
/** The land seen from above, drawn once from its solid triangles, and a coarse grid that knows where there is floor. North is +Z; east is -X, since yaw turns toward +X. */
export class Atlas {
  pic = document.createElement('canvas'); x1: number; z1: number; size: number; top = new Float32Array(G * G).fill(-1e9)
  constructor(d: MapData) {
    const P = d.ground.getAttribute('position'), I = d.ground.index!, n = I.count / 3
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (y < d.blast.lo - 2 || Math.hypot(x - d.blast.c.x, z - d.blast.c.z) > d.blast.r * 1.2) continue; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
    const s = this.size = Math.max(x1 - x0, z1 - z0) * 1.06 || 1; this.x1 = (x0 + x1 + s) / 2; this.z1 = (z0 + z1 + s) / 2
    const H = new Float32Array(N * N).fill(-1e9), L = new Float32Array(N * N), S = new Uint8Array(N * N), k = N / s
    for (let t = 0; t < n; t++) {
      const a = I.getX(t * 3), b = I.getX(t * 3 + 1), c = I.getX(t * 3 + 2), ax = (this.x1 - P.getX(a)) * k, ay = (this.z1 - P.getZ(a)) * k, bx = (this.x1 - P.getX(b)) * k, by = (this.z1 - P.getZ(b)) * k, cx = (this.x1 - P.getX(c)) * k, cy = (this.z1 - P.getZ(c)) * k
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(area) < 1e-6) continue
      const ha = P.getY(a), hb = P.getY(b), hc = P.getY(c), gx = ((hb - ha) * (cy - ay) - (hc - ha) * (by - ay)) / area * k, gy = ((hc - ha) * (bx - ax) - (hb - ha) * (cx - ax)) / area * k, q = Math.sqrt(1 + gx * gx + gy * gy), li = (1 + 0.75 * gx + 0.75 * gy) / q
      const X0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), X1 = Math.min(N - 1, Math.ceil(Math.max(ax, bx, cx))), Y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), Y1 = Math.min(N - 1, Math.ceil(Math.max(ay, by, cy)))
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        const u = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area, v = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area; if (u < -0.001 || v < -0.001 || u + v > 1.001) continue
        const h = ha + (hb - ha) * u + (hc - ha) * v, i = y * N + x; if (h > H[i]) { H[i] = h; L[i] = li; S[i] = d.surf[t] ?? 0 }
      }
    }
    let lo = 1e9, hi = -1e9; for (const h of H) if (h > -1e8) { lo = Math.min(lo, h); hi = Math.max(hi, h) }
    const c = this.pic.getContext('2d')!; this.pic.width = this.pic.height = N; const im = c.createImageData(N, N), D = im.data, night = d.id === 'hollow'
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x, h = H[i]; if (h < -1e8) continue
      const g = (y * G / N | 0) * G + (x * G / N | 0); if (h > this.top[g]) this.top[g] = h
      let edge = 0, rim = 0
      for (let r = 1; r <= 4; r++) { const a = H[i - r] ?? -1e9, b = H[i + r] ?? -1e9, e = H[i - r * N] ?? -1e9, f = H[i + r * N] ?? -1e9; if (Math.min(a, b, e, f) < h - 4) { edge = 1 - (r - 1) / 5; rim = Math.max(e, a) < h - 4 ? 1 : 0; break } }
      const q = S[i], L0 = night ? NIGHT : TINT, w = L0[q] ?? L0[0], step = Math.abs((h / 2.5) % 1) < 0.1 ? 0.93 : 1, m = (0.5 + 0.62 * Math.min(1.25, Math.max(0, L[i])) + 0.3 * (h - lo) / (hi - lo + 1)) * step * (1 - edge * 0.5) + edge * rim * 0.5, grain = 0.95 + 0.1 * (((x * 73 ^ y * 151) % 17) / 17)
      for (let j = 0; j < 3; j++) D[i * 4 + j] = Math.min(255, w[j] * m * grain * 0.9)
      D[i * 4 + 3] = 255
    }
    c.putImageData(im, 0, 0)
  }
  /** Height of the floor at a place, or a very low number over nothing. */
  floor(x: number, z: number) { const i = (this.x1 - x) / this.size * G | 0, j = (this.z1 - z) / this.size * G | 0; return i < 0 || j < 0 || i >= G || j >= G ? -1e9 : this.top[j * G + i] }
  /** Nearest place with a floor, written to `out`. */
  shore(p: V3, out: V3) {
    const ci = (this.x1 - p.x) / this.size * G, cj = (this.z1 - p.z) / this.size * G; let best = 1e9, bi = -1
    for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const h = this.top[j * G + i]; if (h < -1e8) continue; const d = (i + 0.5 - ci) ** 2 + (j + 0.5 - cj) ** 2 + Math.max(0, h - p.y - 4) ** 2 * 0.6; if (d < best) { best = d; bi = j * G + i } }
    if (bi < 0) return false
    out.x = this.x1 - (bi % G + 0.5) / G * this.size; out.z = this.z1 - ((bi / G | 0) + 0.5) / G * this.size; out.y = this.top[bi]; return true
  }
}
export const GOAL_HUE = '#e9f1f4'
/** Draws the round map. */
export class Compass {
  c: CanvasRenderingContext2D; w = 0; d = 1
  constructor(public cv: HTMLCanvasElement) { this.c = cv.getContext('2d')! }
  size(css: number, dpr: number) { const w = Math.round(css * dpr); if (w !== this.w) { this.w = w; this.cv.width = this.cv.height = w } }
  draw(m: Match, a: Atlas | null, yaw: number, fov: number, turns: boolean, teams: [string, string], sees?: (id: number) => boolean) {
    const c = this.c, W = this.w, R = W * 0.43, you = m.f[m.you], o = W / 2, t = m.t; if (!W || !you) return
    const reach = a ? Math.max(28, Math.min(62, a.size * 0.3)) : 40, k = R / reach, rot = turns ? yaw : 0, cs = Math.cos(rot), sn = Math.sin(rot), px = you.p.x, pz = you.p.z
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, W); c.save(); c.beginPath(); c.arc(o, o, R, 0, 7); c.fillStyle = 'rgba(13,20,27,.62)'; c.fill(); c.clip()
    if (a) { c.translate(o, o); c.rotate(rot); const s = k * a.size; c.globalAlpha = 0.86; c.drawImage(a.pic, (px - a.x1) * k, (pz - a.z1) * k, s, s); c.globalAlpha = 1; c.setTransform(1, 0, 0, 1, 0, 0) }
    c.strokeStyle = 'rgba(225,238,244,.13)'; c.lineWidth = Math.max(1, W / 260); for (const q of [0.34, 0.68]) { c.beginPath(); c.arc(o, o, R * q, 0, 7); c.stroke() } c.beginPath(); c.moveTo(o - R, o); c.lineTo(o + R, o); c.moveTo(o, o - R); c.lineTo(o, o + R); c.stroke()
    const look = turns ? -Math.PI / 2 : -Math.PI / 2 - yaw, half = Math.min(1.1, fov * Math.PI / 360 * 1.5), g = c.createRadialGradient(o, o, 0, o, o, R * 0.95); g.addColorStop(0, 'rgba(240,248,252,.42)'); g.addColorStop(1, 'rgba(240,248,252,.05)'); c.fillStyle = g; c.beginPath(); c.moveTo(o, o); c.arc(o, o, R * 0.95, look - half, look + half); c.fill()
    c.restore()
    c.strokeStyle = 'rgba(8,12,16,.55)'; c.lineWidth = W * 0.022; c.beginPath(); c.arc(o, o, R, 0, 7); c.stroke(); c.strokeStyle = 'rgba(226,238,243,.85)'; c.lineWidth = Math.max(1, W / 190); c.beginPath(); c.arc(o, o, R, 0, 7); c.stroke(); c.strokeStyle = 'rgba(226,238,243,.35)'; c.beginPath(); c.arc(o, o, R * 1.045, 0, 7); c.stroke()
    const put = (x: number, z: number, lim: number): [number, number, boolean] => { const mx = (px - x) * k, my = (pz - z) * k, X = mx * cs - my * sn, Y = mx * sn + my * cs, d = Math.hypot(X, Y), L = R * lim; return d > L ? [o + X / d * L, o + Y / d * L, true] : [o + X, o + Y, false] }
    const dia = (x: number, y: number, r: number) => { c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath() }
    for (const q of m.goals) {
      if (!q.open) continue
      const [x, y, off] = put(q.p.x, q.p.z, 1), r = W * (off ? 0.042 : 0.058), hue = q.team === 0 ? teams[0] : q.team === 1 ? teams[1] : GOAL_HUE
      if (!off && q.kind !== 'camp') { c.strokeStyle = hue; c.globalAlpha = 0.5; c.lineWidth = W / 200; c.beginPath(); c.arc(x, y, Math.max(r, q.r * k), 0, 7); c.stroke(); c.globalAlpha = 1 }
      dia(x, y, r); c.fillStyle = '#10181f'; c.fill(); c.strokeStyle = hue; c.lineWidth = W / 130; c.stroke(); if (q.kind === 'well') { let n = 0; for (const e of m.goals) { if (e === q) break; if (e.kind === 'well') n++ } c.font = `700 ${Math.round(r * 1.15)}px Drift, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('ABCDEF'[n], x, y + r * 0.07); continue } const im = iconImage(q.kind, '#fff', hue); if (im.complete && im.naturalWidth) c.drawImage(im, x - r * 0.52, y - r * 0.52, r * 1.04, r * 1.04)
    }
    for (let i = 0; i < m.f.length; i++) {
      const f = m.f[i]; if (i === m.you || f.stance === 'dead') continue
      const mine = f.team === you.team; if (!mine && f.team !== WILD && sees && !sees(i)) continue
      const [x, y, off] = put(f.p.x, f.p.z, 0.94); if (off && !mine && f.kind !== 'titan') continue
      const r = W * (f.kind === 'titan' ? 0.05 : f.kind === 'golem' ? 0.026 : 0.034); c.lineWidth = W / 110; c.strokeStyle = 'rgba(8,12,16,.9)'
      if (mine) { c.save(); c.translate(x, y); c.rotate(rot - f.yaw); c.beginPath(); c.moveTo(0, -r * 1.3); c.lineTo(r, r); c.lineTo(0, r * 0.45); c.lineTo(-r, r); c.closePath(); c.stroke(); c.fillStyle = teams[0]; c.fill(); c.restore() } else { dia(x, y, r); c.stroke(); c.fillStyle = f.team === WILD ? '#c08bff' : teams[1]; c.fill(); if (f.broken && Math.sin(t * 18) > 0) { c.fillStyle = '#fff'; c.fill() } }
    }
    c.save(); c.translate(o, o); c.rotate(turns ? 0 : -yaw); const r = W * 0.045; c.beginPath(); c.moveTo(0, -r * 1.35); c.lineTo(r * 0.95, r); c.lineTo(0, r * 0.45); c.lineTo(-r * 0.95, r); c.closePath(); c.lineWidth = W / 90; c.strokeStyle = 'rgba(8,12,16,.85)'; c.stroke(); c.fillStyle = '#fff'; c.fill(); c.restore()
    c.font = `600 ${Math.round(W * 0.074)}px Drift, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = W / 60; c.strokeStyle = 'rgba(8,12,16,.8)'
    for (let i = 0; i < 4; i++) { const q = rot - Math.PI / 2 + i * Math.PI / 2, x = o + Math.cos(q) * R * 1.085, y = o + Math.sin(q) * R * 1.085 + W * 0.004, s = 'NESW'[i]; c.strokeText(s, x, y); c.fillStyle = i ? '#dfe9ed' : '#ffe3a8'; c.fillText(s, x, y) }
  }
}
