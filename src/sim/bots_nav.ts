// Finding the way: the map's waypoints, the next step from any of them to any other, and where the ground ends.
import type { V3 } from '../core/types'
import type { Sim } from './core'
import { touch } from './ground'
import { fdist2, heading, put, set, v3 } from './vec'
type Nav = { next: Map<number, Int16Array>; into: number[][]; dead: Uint8Array }
const navs = new WeakMap<object, Nav>(), T = touch(), D = v3()
const navOf = (m: Sim): Nav => { let n = navs.get(m); if (!n) { const all = m.data.nav, into: number[][] = all.map(() => []); all.forEach((a, i) => a.to.forEach((j) => into[j]?.push(i))); n = { next: new Map(), into, dead: new Uint8Array(all.length) }; navs.set(m, n) } return n }
/** From everywhere the next waypoint on the way to `end`: worked out once, when first asked for. */
function field(m: Sim, end: number): Int16Array {
  const N = navOf(m), had = N.next.get(end); if (had) return had
  const all = m.data.nav, n = all.length, r = new Int16Array(n).fill(-1), dist = new Float64Array(n).fill(1e9), done = new Uint8Array(n); dist[end] = 0; r[end] = end
  for (;;) {
    let u = -1; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < 1e9 && (u < 0 || dist[i] < dist[u])) u = i; if (u < 0) break; done[u] = 1
    for (const i of N.into[u]) { if (done[i] || N.dead[i]) continue; const a = all[i].p, b = all[u].p, d = dist[u] + Math.sqrt(fdist2(a, b)) + Math.max(b.y - a.y, 0) * 1.6 + Math.max(a.y - b.y - 3, 0) * 0.3; if (d < dist[i]) { dist[i] = d; r[i] = u } }
  }
  N.next.set(end, r); return r
}
export function nodeAt(m: Sim, p: V3): number { const N = navOf(m), all = m.data.nav; let b = -1, top = 1e9; for (let i = 0; i < all.length; i++) { if (N.dead[i]) continue; const q = all[i].p, y = q.y - p.y, d = fdist2(q, p) + y * y * (y > 0 ? 6 : 2); if (d < top) { top = d; b = i } } return b }
export const lost = (m: Sim, p: V3) => { const N = navOf(m), all = m.data.nav; let b = -1, top = 1e9; for (let i = 0; i < all.length; i++) { const d = fdist2(all[i].p, p) + (all[i].p.y - p.y) ** 2 * 2; if (d < top) { top = d; b = i } } return b >= 0 && N.dead[b] === 1 }
/** Whether a runner can go from one place straight to another: nothing in the way, and floor all along, steps and short drops allowed. */
export function plain(m: Sim, a: V3, b: V3, most = 34): boolean {
  const x = b.x - a.x, z = b.z - a.z, l = Math.sqrt(x * x + z * z); if (l > most) return false; if (l < 0.5) return true
  let y = a.y; const n = Math.ceil(l / 1.8)
  for (let k = 1; k <= n; k++) { const t = k / n, px = a.x + x * t, pz = a.z + z * t; if (!m.g.below(T, px, y, pz, 1.05, 2.4)) return false; if (!m.g.clear(a.x + x * (k - 1) / n, y + 0.9, a.z + z * (k - 1) / n, px, T.p.y + 0.9, pz)) return false; y = T.p.y }
  return Math.abs(y - b.y) < 2.2
}
const W = v3()
/** The next place to run to from `p` on the way to `end`: as far along the path as can be run to in one line. Read at once: it is reused. */
export function onward(m: Sim, p: V3, end: V3): V3 {
  const all = m.data.nav; if (!all.length || (fdist2(end, p) < 900 && plain(m, p, end))) return put(W, end)
  let a = nodeAt(m, p); const b = nodeAt(m, end); if (a < 0 || b < 0) return put(W, end); const r = field(m, b); if (r[a] < 0) return put(W, end)
  // Standing between two waypoints: not back to the one behind.
  if (r[a] !== a && fdist2(p, all[r[a]].p) < fdist2(all[a].p, all[r[a]].p) + 1) a = fdist2(p, all[a].p) < 16 || plain(m, p, all[r[a]].p) ? r[a] : a
  let best = a; for (let k = 0, q = a; k < 4; k++) { const n = r[q]; if (n === q) { if (plain(m, p, end)) return put(W, end); break } q = n; if (!plain(m, p, all[q].p)) break; best = q }
  return fdist2(all[best].p, p) < 2 && best === b ? put(W, end) : put(W, all[best].p)
}
/** A piece of cliff is cracking: nobody is sent there any more. */
export function fallenLand(m: Sim, t: [number, number]) {
  const N = navOf(m); m.data.nav.forEach((n, i) => { if (N.dead[i] || !m.g.below(T, n.p.x, n.p.y, n.p.z, 1.5, 4)) return; const y = T.p.y; m.g.drop(t[0], t[1]); const same = m.g.below(T, n.p.x, n.p.y, n.p.z, 1.5, 4) && Math.abs(T.p.y - y) < 0.05; m.g.drop(t[0], t[1], false); if (!same) N.dead[i] = 1 }); N.next.clear()
}

/** What lies about a place in twelve directions: metres to a fall (40 if none near) and to a wall that would break someone. */
export type Round = { edge: Float64Array; wall: Float64Array; t: number; near: number }
export const round = (): Round => ({ edge: new Float64Array(12).fill(40), wall: new Float64Array(12).fill(40), t: -99, near: 40 })
const FAR = [2.5, 5, 8, 12, 17]
export function survey(m: Sim, p: V3, o: Round) {
  o.t = m.tick; o.near = 40; const y = m.g.below(T, p.x, p.y, p.z, 1, 12) ? T.p.y : p.y
  for (let k = 0; k < 12; k++) { heading(D, k * 0.5236); o.wall[k] = m.g.ray(T, p.x, y + 1.6, p.z, D.x, 0.06, D.z, 18) && Math.abs(T.n.y) < 0.5 ? T.t : 40; o.edge[k] = 40
    for (const l of FAR) { if (l > o.wall[k]) break; if (!m.g.below(T, p.x + D.x * l, y, p.z + D.z * l, 4, 9)) { o.edge[k] = l; break } } if (o.edge[k] < o.near) o.near = o.edge[k] }
}
/** The best way to throw someone who stands there: off the edge, or for the ripe into stone. Returns how good it is, 0..1. */
export function exit(o: Round, from: V3, to: V3, ripe: number, out: V3): number {
  const a = Math.atan2(to.x - from.x, to.z - from.z); let top = -9, b = 0
  for (let k = 0; k < 12; k++) { const c = Math.cos(k * 0.5236 - a), v = Math.max(1 - o.edge[k] / 20, (1 - o.wall[k] / 15) * ripe * 0.9, 0) * 1.25 + c * 0.45; if (v > top) { top = v; b = k } }
  heading(out, b * 0.5236); return Math.max(1 - o.edge[b] / 20, (1 - o.wall[b] / 15) * ripe * 0.9, 0)
}
export const spread = (o: V3, k: number, r: number, c: V3) => set(o, c.x + Math.sin(k * 2.4) * r, c.y, c.z + Math.cos(k * 2.4) * r)
