// Signs over the field keep out of each other's way, and out of the way of the fixed parts of the screen.
export type Spot = { x: number; y: number; /** At the rim: it slides along the rim. */ off: boolean; /** Half its size. */ r: number; /** The greater stands still and the lesser moves. */ w: number }
export type Box = { x0: number; y0: number; x1: number; y1: number }
/** The rim is an oval about the middle; `rx`, `ry` its half-axes, `down` a flatter lower half, where your own numbers live. */
export type Rim = { cx: number; cy: number; rx: number; ry: number; down: number }
const onRim = (s: Spot, R: Rim) => { const dx = s.x - R.cx, dy = s.y - R.cy, e = Math.hypot(dx / R.rx, dy / (dy > 0 ? R.down : R.ry)) || 1; s.x = R.cx + dx / e; s.y = R.cy + dy / e }
export function spread(s: Spot[], n: number, R: Rim, keep: Box[] = []) {
  for (let i = 0; i < n; i++) if (s[i].off) onRim(s[i], R)
  for (let k = 0; k < 10; k++) {
    let moved = false
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = s[i], b = s[j], need = a.r + b.r; let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= need) continue; const p = need - d + 0.5
      // Two in one place part along the rim, or side by side.
      if (d < 0.5) { if (a.off || b.off) { dx = -(a.y - R.cy); dy = a.x - R.cx } else { dx = 1; dy = 0 } d = Math.hypot(dx, dy) || 1 }
      const t = a.w + b.w, ka = b.w / t, kb = a.w / t; a.x -= dx / d * p * ka; a.y -= dy / d * p * ka; b.x += dx / d * p * kb; b.y += dy / d * p * kb; moved = true
    }
    for (let i = 0; i < n; i++) {
      const a = s[i]; if (a.off) onRim(a, R)
      // Out of a box toward the middle of the screen, by the shorter way.
      for (const q of keep) { const l = a.x - (q.x0 - a.r), r = q.x1 + a.r - a.x, u = a.y - (q.y0 - a.r), v = q.y1 + a.r - a.y; if (l <= 0 || r <= 0 || u <= 0 || v <= 0) continue; const h = (q.x0 + q.x1) / 2 < R.cx ? r : l, g = (q.y0 + q.y1) / 2 < R.cy ? v : u; if (h < g) a.x += h === r ? r : -l; else a.y += g === v ? v : -u; moved = true }
    }
    if (!moved) break
  }
}
