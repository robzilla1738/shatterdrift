import { T, type N } from '../render/tsl'
import { aa, bands, daylight, lay, noise } from './pool'
const { Fn, If, abs, clamp, float, max, min, mix, pow, sin, smoothstep, vec2, vec3, vec4 } = T
// How each stuff is drawn on a strip, a blade or a turned shell. Everywhere: u = metres along (the way it flows), v = -1..1 across, `s` its seed, `t` seconds, `k` 0..1 how spent it is.
/** Water: clear body, dark line, streaks running with it, and foam where it thins and breaks. */
export const water = Fn(([u, v, k, s, t, h, m, d]: N) => {
  const n1 = noise(vec2(u.mul(0.11).sub(t.mul(0.5)), v.mul(0.13).add(s))).toVar(), n2 = noise(vec2(u.mul(0.3).sub(t.mul(1.1)), v.mul(0.2).add(s.mul(3.7)))).toVar(), av = abs(v)
  const e = float(1).sub(av).add(n1.b.sub(0.5).mul(0.42)).add(n2.g.sub(0.5).mul(0.3)).sub(k.mul(k).mul(1.15)).toVar(), a = aa(e, 0.1).toVar(), line = aa(e, 0.19).oneMinus(), foam = aa(e, 0.2).mul(aa(e, n2.a.mul(0.34).add(0.2)).oneMinus())
  const ridge = aa(n2.b.mul(0.62).add(n1.a.mul(0.38)).add(k.mul(0.1)), 0.63, 1.5), sheen = aa(n1.g.mul(0.7).add(n2.a.mul(0.3)), 0.52, 2), body = mix(m.mul(0.5), m, sheen)
  const c = mix(mix(mix(body, h.mul(0.8), ridge.mul(0.85)), h, foam), d, line.mul(0.8)), cover = mix(float(0.66), float(0.95), max(foam, max(line, ridge)))
  return lay(c, a.mul(cover), 0.92)
}) as N
/** Fire: tongues licking back along it, dark at the edge, white in the heart. */
export const fire = Fn(([u, v, k, s, t, h, m, d]: N) => {
  const n1 = noise(vec2(u.mul(0.17).sub(t.mul(0.95)), v.mul(0.2).add(s).add(t.mul(0.13)))).toVar(), n2 = noise(vec2(u.mul(0.42).sub(t.mul(1.9)), v.mul(0.34).add(s.mul(5.1)))).toVar()
  const e = float(1).sub(abs(v)).mul(0.95).add(n1.g.sub(0.5).mul(1.05)).add(n2.b.sub(0.5).mul(0.55)).sub(k.mul(1.25)).sub(0.06).toVar(), a = aa(e, 0.06)
  return lay(bands(e, d, m, h, float(0.17), mix(float(0.62), float(1.15), k)), a, 0.9)
}) as N
/** Wind: a few brush lines, tapering and broken, with air between them. */
export const wind = Fn(([u, v, k, s, t, h, m, d]: N) => {
  const n = noise(vec2(u.mul(0.06).sub(t.mul(0.35)), s)).toVar(), w = v.add(n.g.sub(0.5).mul(0.5)).toVar(), c = float(0).toVar(), q = noise(vec2(u.mul(0.05).sub(t.mul(0.6)), v.mul(0.5).add(s.mul(2.3)))).toVar()
  const line = (at: number, wide: number, f: N) => { const e = float(1).sub(abs(w.sub(at)).div(float(wide).mul(f.sub(k.mul(0.75)).mul(2.1).clamp(0.02, 1)))); return aa(e, 0.02, 1.5).mul(smoothstep(0.28, 0.5, f.sub(k.mul(0.45)))) }
  c.assign(max(line(0.02, 0.2, q.g), max(line(-0.48, 0.1, q.b), max(line(0.5, 0.12, q.a), line(0.78, 0.05, q.r))))); const veil = float(1).sub(v.mul(v)).max(0).mul(k.oneMinus()).mul(n.b.mul(0.24))
  const col = mix(mix(d.mul(2), m, 0.75), h, aa(abs(w.sub(0.02)).oneMinus(), 0.93, 2).mul(0.8)); return lay(col, c.mul(0.82).add(veil.mul(c.oneMinus())), 0.55)
}) as N
/** Lightning: a hard white line in its colour, and its glow. */
export const bolt = Fn(([u, v, k, s, t, h, m, d, g]: N) => {
  const av = abs(v), thin = k.oneMinus().pow(0.6), e = float(0.3).mul(thin), a = aa(e.sub(av), 0), core = aa(e.mul(0.52).sub(av), 0), line = aa(e.mul(0.84).sub(av), 0), flick = sin(t.mul(91).add(s.mul(40))).mul(0.18).add(0.9)
  const halo = pow(float(1).sub(av).max(0), 2.6).mul(0.36).mul(thin).mul(flick), c = lay(mix(mix(d.mul(1.5), m, line), h, core), a, 0.9); void u; return vec4(c.rgb.add(g.mul(halo).mul(a.oneMinus())), c.a)
}) as N
/** A shot's streak: hot needle, coloured flame, nothing else. */
export const streak = Fn(([u, v, k, s, t, h, m, d, g]: N) => {
  const n = noise(vec2(u.mul(0.3).sub(t.mul(3)), s)).toVar(), e = float(1).sub(abs(v)).sub(k.mul(1.05)).add(n.b.sub(0.5).mul(0.3)).toVar(), c = lay(bands(e, d, m, h, float(0.5), float(0.78)), aa(e, 0.42), 0.85), halo = pow(float(1).sub(abs(v)).max(0), 2).mul(k.oneMinus()).mul(0.34); return vec4(c.rgb.add(g.mul(halo)), c.a)
}) as N
/** Dust and smoke drawn in the day's light, or a dull glow. */
export const dust = Fn(([u, v, k, s, t, h, m, d]: N) => {
  const n1 = noise(vec2(u.mul(0.1).sub(t.mul(0.12)), v.mul(0.16).add(s))).toVar(), n2 = noise(vec2(u.mul(0.27).sub(t.mul(0.2)), v.mul(0.3).add(s.mul(2.9)))).toVar(), e = float(1).sub(v.mul(v)).mul(0.9).add(n1.b.sub(0.5).mul(0.9)).add(n2.g.sub(0.5).mul(0.45)).sub(k.mul(1.2)).sub(0.1).toVar(), up = v.mul(0.34).add(n2.b.mul(0.8)).add(0.12)
  return lay(mix(mix(d, m, aa(up, 0.34, 2)), h, aa(up, 0.66, 2)).mul(daylight(up)).mul(2), aa(e, 0.05, 2).mul(smoothstep(0, 0.35, e).mul(0.5).add(0.32)), 1)
}) as N
/** Steel and bare force: a clean bright sickle with brush hairs at the back. */
export const edge = Fn(([u, v, k, s, t, h, m, d]: N) => {
  const n = noise(vec2(u.mul(0.035), v.mul(0.8).add(s))).toVar(), b = v.mul(0.5).add(0.5), e = b.sub(k.mul(1.1)).add(n.a.sub(0.5).mul(b.oneMinus()).mul(1.5)).toVar(), a = aa(e, 0.12); void t
  return lay(mix(mix(d.mul(1.4), m, aa(b, 0.3, 2)), h, aa(b.sub(k.mul(0.3)), 0.74)), a.mul(aa(float(1).sub(abs(v)), 0.02)).mul(b.mul(0.6).add(0.38)), 0.8)
}) as N
/** Links of a cable, lit by day. */
export const chain = Fn(([u, v, k, s, t, h, m, d]: N) => {
  const q = u.mul(5).fract().sub(0.5).abs().mul(2), odd = u.mul(2.5).fract().greaterThan(0.5), lw = odd.select(float(0.52), float(0.9)), ring = float(1).sub(abs(pow(pow(q, 2.4).add(pow(abs(v).div(lw), 2.4)), 1 / 2.4).sub(0.72)).div(odd.select(0.2, 0.24))).toVar(); void s; void t; void k
  return lay(mix(d.mul(0.6), mix(m.mul(0.7), h.mul(0.6), aa(v, 0.2, 2)), aa(ring, 0.35)).mul(daylight(v.mul(0.5).add(0.5))).mul(1.6), aa(ring, 0.05), 1)
}) as N
/** Ice laid on the ground: frosted slab, white cracked rim, clear dark heart. */
export const frost = Fn(([u, v, k, s, t, h, m, d]: N) => {
  const n1 = noise(vec2(u.mul(0.1), v.mul(0.18).add(s))).toVar(), n2 = noise(vec2(u.mul(0.45), v.mul(0.62).add(s.mul(2)))).toVar(), jag = abs(u.mul(1.7).add(v.sign().mul(0.37)).fract().sub(0.5)).mul(0.36), e = float(1).sub(abs(v)).sub(jag.mul(0.9)).add(n1.b.sub(0.5).mul(0.2)).sub(smoothstep(0.62, 1, k).mul(1.1)).toVar(), crack = aa(abs(n1.a.sub(0.5)).mul(3.3).oneMinus(), 0.93, 1.5).max(aa(abs(n2.g.sub(0.5)).mul(3).oneMinus(), 0.95, 1.5).mul(0.6)), glint = aa(sin(u.mul(2.1).add(v.mul(3)).add(n1.g.mul(5))).mul(0.5).add(n2.a.mul(0.6)), 0.82, 2); void t
  const c = mix(mix(mix(m.mul(0.32), m.mul(0.75), aa(n1.g, 0.52, 3)), h.mul(0.55), max(crack.mul(0.8), glint.mul(0.55))), h.mul(0.72), aa(e, 0.27).oneMinus()); return lay(mix(c, d, aa(e, 0.09).oneMinus()), aa(e, 0.03).mul(0.9), 1)
}) as N
export const LOOK = { bolt: 0, water: 1, fire: 2, wind: 3, streak: 4, dust: 5, edge: 6, chain: 7, frost: 8 } as const
export type Look = keyof typeof LOOK
const ALL = { bolt, water, fire, wind, streak, dust, edge, chain, frost } as Record<Look, N>
/** One shader for every stuff: picks by number. `only` keeps a shape's shader to what it can be. */
export const stuff = (only: Look[], id: N, u: N, v: N, k: N, s: N, t: N, h: N, m: N, d: N, g: N): N => {
  const o = vec4(0).toVar(); let c: N = null; for (const l of only) { const hit = id.sub(LOOK[l]).abs().lessThan(0.5), f = () => { o.assign(l === 'bolt' || l === 'streak' ? ALL[l](u, v, k, s, t, h, m, d, g) : ALL[l](u, v, k, s, t, h, m, d)) }; c = c ? c.ElseIf(hit, f) : If(hit, f) } return o
}
void clamp; void min; void vec3
