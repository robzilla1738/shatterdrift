// Things in the air and things that stay: bolts, blades and boulders; walls, winds, eyes and hands.
import { BODY, TICK, WILD, type Act, type Element, type V3 } from '../core/types'
import { type Body, type Field, type Shot, type Sim, endAct, hero, living, mid, pose, hoist, refresh, rand, tell } from './core'
import { GRAVITY, type Hit, blame, strike, wave } from './blows'
import { shift } from './body'
import { SOLID, touch } from './ground'
import { clamp, dist2, dot, fdist2, flen, heading, len, len2, level, lifted, mad, mul, norm, own, put, sat, set, sub, v3 } from './vec'

const T = touch(), A = v3(), C = v3(), D = v3(), E = v3(), N = v3()
export const ids = (fs: { idx: number }) => 1 << fs.idx
export function toss(m: Sim, f: Body | null, kind: string, p: V3, v: V3, r: number, life: number, o: Partial<Shot> = {}): Shot {
  const q: Shot = { id: m.nextId++, kind, who: f?.id ?? -1, team: f?.team ?? WILD, p: own(p), v: own(v), r, t: 0, life, power: 0, dead: false, mask: 0, bounce: 0, to: own(p), what: f?.act ?? '', hits: 0, el: 'stone', ...o }
  if (m.proj.length < 160) m.proj.push(q); return q
}
export function lay(m: Sim, f: Body | null, kind: string, p: V3, r: number, dir: V3, life: number, power = 0): Field {
  const z: Field = { id: m.nextId++, kind, who: f?.id ?? -1, team: f?.team ?? WILD, p: own(p), r, dir: own(dir), t: 0, life, power, mask: 0, step: 0 }
  if (m.zones.length < 110) { m.zones.push(z); if (SOLID[kind]) m.g.solids.push(z); tell(m, { k: 'zone', id: z.id, kind, who: z.who, p: own(p) }) } return z
}
/** How near a segment passes to a body's skin, allowing for its height. */
export function miss(o: Body, a: V3, b: V3) {
  const r = BODY[o.kind].r, h = BODY[o.kind].h, x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l2 = x * x + y * y + z * z, k = l2 > 1e-8 ? sat(((o.p.x - a.x) * x + (o.p.y + h * 0.5 - a.y) * y + (o.p.z - a.z) * z) / l2) : 0
  const px = a.x + x * k, py = a.y + y * k, pz = a.z + z * k; return Math.hypot(px - o.p.x, py - clamp(py, o.p.y + r, o.p.y + h - r), pz - o.p.z) - r
}
/** The enemy of `team` best lined up with `d` from `p`. */
export function seek(m: Sim, team: number, p: V3, d: V3, far: number, cone: number, wild = true): Body | null {
  let best: Body | null = null, top = cone
  for (const o of m.f) { if (o.team === team || !living(o) || o.safe > 0 || o.doom > 0 || (!wild && !hero(o))) continue; mid(E, o); const x = E.x - p.x, y = E.y - p.y, z = E.z - p.z, l = Math.sqrt(x * x + y * y + z * z); if (l > far || l < 0.01) continue; const c = (x * d.x + y * d.y + z * d.z) / l; if (c > top && m.g.open(p, E)) { top = c; best = o } }
  return best
}
/** A person's shot that passes near someone is bent most of the way onto them, and ahead of them if they run. */
export function lean(m: Sim, f: Body, p: V3, d: V3, speed: number, far: number, cone = 0.972): V3 {
  if (f.bot) return d
  const o = seek(m, f.team, p, d, far, cone); if (!o) return d
  mid(A, o); const t = o.stop > 0 ? 0 : Math.sqrt(dist2(A, p)) / speed; norm(A, set(A, A.x + o.v.x * t - p.x, A.y + o.v.y * t * 0.6 - p.y, A.z + o.v.z * t - p.z)); return norm(d, set(d, d.x * 0.2 + A.x * 0.8, d.y * 0.2 + A.y * 0.8, d.z * 0.2 + A.z * 0.8))
}

/** Strikes a boulder in flight: on it goes, harder, to where `f` looks. */
export function drive(m: Sim, q: Shot, f: Body, el: Element, most = 3, way?: V3) {
  q.power = Math.min(q.power + 1, Math.max(most, q.power)); q.who = f.id; q.team = f.team; q.el = el; q.mask = 0; q.t = 0; q.hits = 0; q.life = 3.2; q.bounce = 2; q.what = 'q'
  if (way) norm(D, way); else { sub(D, f.at, q.p); if (len2(D) < 9 || dot(norm(A, D), f.aim) < 0) put(D, f.aim); norm(D, D) }
  lean(m, f, q.p, D, 44, 40, 0.94); const s = 34 + 6 * q.power, far = Math.min(Math.sqrt(dist2(f.at, q.p)), 40); mul(q.v, D, s); q.v.y += way ? 0 : 7 * far / s
  tell(m, { k: 'deflect', who: f.id, p: own(q.p), mag: q.power, other: -1 })
}
/** The boulder of `f` nearest to `p` within `r` that may be struck again. */
export const boulderNear = (m: Sim, f: Body, p: V3, r: number, rest = 0.22) => { let best: Shot | null = null, top = r * r; for (const q of m.proj) if (q.kind === 'boulder' && !q.dead && q.t > rest) { const d = dist2(q.p, p); if (d < top) { top = d; best = q } } return best }

const end = (m: Sim, q: Shot) => { q.dead = true; if (q.kind !== 'gem') tell(m, { k: 'projEnd', id: q.id, kind: q.kind, who: q.who, p: own(q.p) }) }
export const BLOW = (dmg: number, base: number, scale: number, dir: V3, what: Act, el: Element, o: Partial<Hit> = {}): Hit => ({ dmg, base, scale, dir: own(dir), what, el, far: true, ...o })
function burst(m: Sim, q: Shot) { const f = m.f[q.who] ?? null, k = q.power; wave(m, f, q.team, q.p, 2.4 + 0.5 * k, BLOW(5 + k, 8, 2 + k, N, 'q', q.el), null); end(m, q); lay(m, f, 'shock', q.p, 2.4 + 0.5 * k, N, 0.3, k) }

export function shots(m: Sim) {
  for (let k = 0; k < m.proj.length; k++) { // Things thrown by the blows of this loop wait for the next tick: they are added at the end and have t 0.
    const q = m.proj[k]; if (q.dead) continue
    const f = q.who >= 0 ? m.f[q.who] : null; q.t += TICK
    if (q.kind === 'gem') { gem(m, q); continue }
    if (q.t > q.life) { if (q.kind === 'orb') { put(q.p, q.to); lay(m, f, 'orb', q.to, 5, N, 9) } if (q.kind === 'boulder' && q.power > 1) burst(m, q); else end(m, q); continue }
    if (q.kind === 'pylon' || q.kind === 'rock') q.v.y -= GRAVITY * TICK
    if (q.kind === 'boulder') {
      q.v.y -= 14 * TICK; const s = len(q.v)
      if (q.power > 0 && s > 14) { norm(D, q.v); const o = seek(m, q.team, q.p, D, 16, 0.86); if (o && !(q.mask & ids(o))) { norm(A, sub(A, mid(A, o), q.p)); const t = (o.grounded ? 1.6 : 3.4) * TICK; norm(D, set(D, D.x + (A.x - D.x) * t * 2, D.y + (A.y - D.y) * t * 2, D.z + (A.z - D.z) * t * 2)); mul(q.v, D, s) } }
    }
    if (q.kind === 'blade') { const x = q.to.x - q.p.x, y = q.to.y - q.p.y, z = q.to.z - q.p.z, l = Math.sqrt(x * x + y * y + z * z); if (l > 2 && q.v.x * x + q.v.y * y + q.v.z * z > 0) { const s = len(q.v), t = 3.6 * TICK; norm(D, q.v); norm(D, set(D, D.x + (x / l - D.x) * t * 1.6, D.y + (y / l - D.y) * t * 1.6, D.z + (z / l - D.z) * t * 1.6)); mul(q.v, D, s) } } // Curves back onto the crosshair.
    const s = len(q.v), l = s * TICK, hit = q.kind !== 'orb' && s > 0.01 && m.g.ray(T, q.p.x, q.p.y, q.p.z, q.v.x / s, q.v.y / s, q.v.z / s, l + (q.kind === 'boulder' ? 0.5 : 0.05))
    if (hit) mad(C, T.p, T.n, q.kind === 'boulder' ? 0.55 : 0.06); else mad(C, q.p, q.v, TICK)
    const raised = T.raised; put(N, T.n); put(A, q.p); put(q.p, C)
    if (meets(m, q, f, A, C)) { if (q.kind === 'boulder' && q.power >= 3) burst(m, q); else end(m, q); continue }
    if (!hit) continue
    const into = dot(q.v, N)
    if (q.kind === 'bolas' && q.bounce > 0) {
      q.bounce--; mad(q.v, q.v, N, -2 * into); q.life += 0.12; norm(D, q.v); const o = seek(m, q.team, q.p, D, 18, 0.8); if (o) { norm(D, sub(D, mid(D, o), q.p)); mul(q.v, D, s) } // A banked shot bends toward whoever it can see.
      tell(m, { k: 'bounce', who: q.who, p: own(q.p), d: own(N), mag: s })
    } else if (q.kind === 'pylon') {
      if (N.y > 0.6) { lay(m, f, 'pylon', T.p, 1.7, level(D, q.v), 9); end(m, q) } else { mad(q.v, q.v, N, -1.5 * into); mul(q.v, q.v, 0.6) }
    } else if (q.kind === 'boulder') {
      if (q.power >= 2 && (-into > 20 || raised)) { burst(m, q); continue }
      if (-into > 3) tell(m, { k: 'bounce', who: q.who, p: own(q.p), d: own(N), mag: -into })
      mad(q.v, q.v, N, -1.42 * into); mul(q.v, q.v, 0.86)
    } else { tell(m, { k: 'bounce', who: q.who, p: own(q.p), d: own(N), mag: s }); if (q.kind === 'rock') { put(A, q.p); A.y += 0.5; wave(m, f, q.team, A, 2.8, BLOW(10, 9, 3, N, 'slam', 'stone')) } end(m, q) }
  }
  let n = 0; for (const q of m.proj) if (!q.dead) m.proj[n++] = q; m.proj.length = n
}
/** Loot: falls, rests, and comes to whoever walks near. */
function gem(m: Sim, q: Shot) {
  if (q.bounce === 0) { q.v.y -= GRAVITY * TICK; const s = len(q.v); if (s > 0.01 && m.g.ray(T, q.p.x, q.p.y, q.p.z, q.v.x / s, q.v.y / s, q.v.z / s, s * TICK + 0.3) && q.v.y < 0) { put(q.p, T.p); q.p.y += 0.3; q.v.x *= 0.5; q.v.z *= 0.5; q.v.y *= -0.35; if (len2(q.v) < 2) q.bounce = 1 } else mad(q.p, q.p, q.v, TICK) }
  if (q.t > q.life || q.p.y < m.data.blast.lo) { q.dead = true; return }
  if (q.t < 0.5) return
  for (const f of m.f) { if (!hero(f) || !living(f)) continue; mid(A, f); const d = dist2(A, q.p); if (d > 24) continue; if (d < 1.6) { q.dead = true; f.shards++; f.energy = Math.min(f.energy + 4, 100); tell(m, { k: 'gem', who: f.id, p: own(q.p), mag: f.shards }) } else { q.bounce = 1; norm(D, sub(D, A, q.p)); mad(q.p, q.p, D, (16 - d * 0.4) * TICK) } break }
}
/** Lands a thing on anyone between `a` and `b`. True if it is spent. */
function meets(m: Sim, q: Shot, f: Body | null, a: V3, b: V3): boolean {
  if (q.kind === 'pylon') return false
  if (q.kind === 'shard' && f) for (const o of m.proj) if (o.kind === 'boulder' && !o.dead && o.t > 0.25 && o.team === q.team && o.power < 2 && dist2(o.p, b) < 2.2) { drive(m, o, f, 'ice', 2); return true }
  for (const o of m.f) {
    if (!living(o) || o.id === q.who || q.mask & ids(o)) continue
    const gap = miss(o, a, b)
    if (o.team === q.team) {
      // A friend thrown off the edge is caught and reeled home.
      if (q.kind === 'harpoon' && f && gap < q.r + 2.4 && !o.grounded && (o.flying || !m.g.below(T, o.p.x, o.p.y, o.p.z, 1, 30))) {
        endAct(o); pose(o, 'grapple'); o.hookWho = f.idx; o.hook = own(mid(A, f)); o.stun = 0; o.stop = 0; o.doom = 0; set(o.launch, 0, 0, 0); o.flying = false; o.safe = 50; f.rescues++; f.ult = Math.min(f.ult + 0.12, 1); tell(m, { k: 'rescue', who: f.id, p: own(mid(A, o)), mag: 1, other: o.id }); return true
      }
      continue
    }
    if (gap > q.r || o.safe > 0) continue
    if (q.kind === 'boulder' && len(q.v) < 9) continue
    q.mask |= ids(o); norm(D, q.v); put(A, D)
    switch (q.kind) {
      case 'bolt': { const c = q.power; strike(m, f, o, c > 0 ? BLOW(1.35 + 11 * c, 5 + 6 * c, 1 + 10 * c, lifted(A, D, 22), 'basic', 'bolt') : BLOW(1.5, 1.6, 0.3, level(A, D), 'basic', 'bolt', { quiet: true })); return true }
      case 'bolas': strike(m, f, o, BLOW(15, 5, 0.9, lifted(A, D, 50), 'q', 'bolt', { stun: 0.4 })); return true
      case 'harpoon': { if (!f) return true // Hauled in by the same nine metres whatever they weigh.
        sub(A, mid(A, f), mid(E, o)); const d = Math.min(flen(A) - 2, 9), y = A.y; lifted(A, A, 24); A.y += clamp(y * 0.08, -0.2, 0.6); strike(m, f, o, BLOW(14, clamp(d * 1.72, 4, 15.5) * BODY[o.kind].mass, 0, A, 'q', 'steel', { stun: 0.25 })); tell(m, { k: 'catch', who: f.id, other: o.id, p: own(E), mag: 1 }); return true }
      case 'blade': strike(m, f, o, q.power > 1.5 ? BLOW(6.5, 8.5, 8.2, lifted(A, D, 32), 'basic', 'water') : BLOW(5, 3.6, 0.8, lifted(A, D, 24), 'basic', 'water')); break
      case 'shard': strike(m, f, o, BLOW(2.1, 3, 0.5, level(A, D), 'alt', 'ice', { quiet: true, chill: 1 })); return true
      case 'orb': strike(m, f, o, BLOW(11, 7, 1.6, lifted(A, D, 45), 'q', 'water')); break
      case 'rock': strike(m, f, o, BLOW(10, 9, 3, lifted(A, D, 35), 'slam', 'stone')); return true
      case 'boulder': {
        const k = clamp(q.power, 1, 3); strike(m, f, o, BLOW(3.6 + 1.5 * k, 6 + 2.6 * k, [0, 1.4, 3.1, 5.3][k], lifted(A, D, k > 1 ? clamp(Math.asin(clamp(D.y, -1, 1)) * 57.3 + 24, 10, 60) : 48), 'q', q.el, { freeze: k - 1, stun: k === 1 ? 0.3 : 0 }))
        if (k >= 3) return true
        // It hops off them, hanging there to be struck again.
        set(q.v, q.v.x * 0.12, 9.5, q.v.z * 0.12); q.t = Math.max(q.t, 0.25); if (++q.hits >= 3) return true; break
      }
    }
  }
  return false
}

export function fields(m: Sim) {
  for (let k = 0; k < m.zones.length; k++) {
    const z = m.zones[k], f = z.who >= 0 ? m.f[z.who] : null; z.t += TICK
    switch (z.kind) {
      case 'pylon': pad(m, z); break
      case 'orb': draw(m, z); break
      case 'updraft': column(m, z); break
      case 'eye': eye(m, z, f); break
      case 'fissure': crack(m, z, f); break
      case 'pillar': if (f) pillar(m, z, f); break
      case 'hand': hand(m, z, f); break
      case 'ice': for (const o of m.f) if (living(o) && o.grounded && Math.abs(o.p.y - z.p.y) < 1.2 && fdist2(o.p, z.p) < z.r * z.r) { if (o.team === z.team) o.x.haste = Math.max(o.x.haste, 0.25); else if (hero(o)) o.x.slow = Math.max(o.x.slow, 0.3) } break
    }
  }
  for (const o of m.f) if (o.stance === 'grapple' && o.hookWho >= 0) reel(m, o)
  let n = 0
  for (const z of m.zones) if (z.t < z.life) m.zones[n++] = z; else { tell(m, { k: 'zoneEnd', id: z.id, kind: z.kind, who: z.who, p: own(z.p) }); if (SOLID[z.kind]) m.g.solids.splice(m.g.solids.indexOf(z), 1) }
  m.zones.length = n
}
/** Booster pylon: throws anyone who crosses it the way they were going. */
function pad(m: Sim, z: Field) {
  for (const o of m.f) {
    if (!living(o) || !hero(o) || o.ventCd > 0 || o.stance === 'rail' || o.stance === 'held' || o.stop > 0) continue
    const y = o.p.y - z.p.y; if (y < -0.6 || y > 1.5 || fdist2(o.p, z.p) > z.r * z.r) continue
    const go = m.pads[o.idx].go; if (flen(go) > 0.2) level(D, go); else if (flen(o.v) > 1) level(D, o.v); else put(D, z.dir)
    const s = Math.max(24, flen(o.v)), lost = o.flying; set(o.v, D.x * s * 0.72, 16.6, D.z * s * 0.72); o.ventCd = 0.5; refresh(o); if (o.act === 'dodge' || o.act === 'mantle') o.act = ''; o.grounded = false; o.coyote = 0; o.press = 99; o.jumpT = 0; o.cut = true
    if (o.team !== z.team) { o.stun = 20; o.flying = true; blame(o, z.who, 'e'); pose(o, 'tumble') } else { o.flying = false; pose(o, 'air'); if (lost && z.who !== o.id) { m.f[z.who].rescues++; tell(m, { k: 'rescue', who: z.who, p: own(o.p), mag: 1, other: o.id }) } }
    tell(m, { k: 'geyser', who: o.id, p: own(z.p), mag: 24, other: z.who })
  }
}
/** The orb at rest draws enemies gently in. */
function draw(m: Sim, z: Field) {
  for (const o of m.f) { if (!living(o) || o.team === z.team || o.stance === 'held' || o.kind === 'titan' || o.stop > 0) continue; mid(A, o); sub(D, z.p, A); const l = len(D); if (l > z.r || l < 0.7) continue; const pull = (o.grounded ? 4.2 : 13) * (1 - l / z.r * 0.5)
    if (o.grounded) { level(D, D); put(E, o.v); shift(m, o, D.x * pull * TICK * 0.6, 0, D.z * pull * TICK * 0.6); put(o.v, E) } else mad(o.v, o.v, D, pull * TICK / l) }
}
function column(m: Sim, z: Field) {
  for (const o of m.f) {
    if (!living(o) || !hero(o) || o.stop > 0 || z.mask & ids(o)) continue; const y = o.p.y - z.p.y; if (y < -1 || y > 7 || fdist2(o.p, z.p) > z.r * z.r) continue
    z.mask |= ids(o); const k = o.team === z.team && !o.flying ? hoist(o) : 1, was = o.act, lost = o.flying || (!o.grounded && !m.g.below(T, o.p.x, o.p.y, o.p.z, 1, 30)); set(o.v, o.v.x * 0.8, Math.sqrt(2 * GRAVITY * o.mods.grav * 16) * k, o.v.z * 0.8); o.grounded = false; o.coyote = 0; o.press = 99; o.jumpT = 0; o.cut = true; o.act = was === 'mantle' ? '' : was; if (k > 0.5) o.jumps = 1 + o.mods.extra; pose(o, 'air')
    if (o.team !== z.team) { o.stun = 16; o.flying = true; blame(o, z.who, 'e') } else { o.flying = false; o.stun = 0; if (lost && o.id !== z.who) { m.f[z.who].rescues++; tell(m, { k: 'rescue', who: z.who, p: own(o.p), mag: 1, other: o.id }) } }
    tell(m, { k: 'geyser', who: o.id, p: own(z.p), mag: o.v.y, other: z.who })
  }
}
/** Takes a body into the grip of an eye or a hand. */
function hold(m: Sim, o: Body, by: number, at: V3, ticks: number) { set(o.launch, 0, 0, 0); o.stop = 0; o.hook = own(at); o.stun = ticks; o.grounded = false; endAct(o); pose(o, 'held'); tell(m, { k: 'catch', who: by, other: o.id, p: own(at), mag: 1 }) }
/** Tempest: everyone near is drawn into the eye, held, then flung out. */
function eye(m: Sim, z: Field, f: Body | null) {
  const last = z.t + TICK >= z.life
  for (const o of m.f) {
    if (!living(o) || o.team === z.team || o.kind === 'titan') continue
    mid(A, o); const inside = dist2(A, z.p) < z.r * z.r
    if (!(z.mask & ids(o))) { if (z.t > 0.45 || !inside || o.safe > 0) continue; z.mask |= ids(o); sub(D, z.p, A); const got = strike(m, f, o, BLOW(19, 4, 0.2, D, 'r', 'wind')); if (got > 0 && living(o) && hero(o) && o.doom === 0 && o.x.armor <= 0) { heading(D, o.idx * 2.1); hold(m, o, z.who, set(E, z.p.x + D.x * 0.9, z.p.y, z.p.z + D.z * 0.9), 90) } }
    else if (o.stance === 'held') {
      if (!last) { heading(D, o.idx * 2.1 + z.t * 9); set(o.hook!, z.p.x + D.x * 1.1, z.p.y + Math.sin(z.t * 5 + o.idx), z.p.z + D.z * 1.1); continue }
      pose(o, 'air'); o.stun = 0; o.hook = null; sub(D, A, z.p); D.y = 0; if (flen(D) < 0.1) heading(D, o.idx * 2.1); level(D, D); D.y = 0.55; strike(m, f, o, BLOW(3, 13.5, 4.8, D, 'r', 'wind', { freeze: 3 }))
    } else if (last && !hero(o) && inside) strike(m, f, o, BLOW(20, 15, 9, sub(D, A, z.p), 'r', 'wind'))
  }
  if (last) lay(m, f, 'shock', z.p, z.r, N, 0.4, 2)
}
/** The fissure runs along the ground and pops whoever it passes straight up. */
function crack(m: Sim, z: Field, f: Body | null) {
  const far = Math.min(z.t * 46, 17)
  while (z.step <= far) {
    const s = z.step; mad(A, z.p, z.dir, s); if (!m.g.below(T, A.x, A.y, A.z, 2.6, 4)) { z.step = 99; z.r = s; return } z.step++; put(C, T.p)
    for (const o of m.f) { if (!living(o) || o.team === z.team || z.mask & ids(o)) continue; const y = o.p.y - C.y; if (Math.sqrt(fdist2(o.p, C)) > 1.35 + BODY[o.kind].r || y > 2.4 || y < -2) continue; z.mask |= ids(o); const hot = z.power > 0.5; strike(m, f, o, BLOW(10, hot ? 17 : 14.5, hot ? 3 : 1, set(D, z.dir.x * 0.12, 1, z.dir.z * 0.12), 'q', 'fire', { stun: 0.2 })) }
  }
}
/** Lifts whoever stands on it as it comes up, then throws them. */
function pillar(m: Sim, z: Field, f: Body) {
  if (z.step) return
  const top = z.p.y + SOLID.pillar![2] * sat(z.t / 0.1)
  for (const o of m.f) { if (!living(o)) continue; if (!(z.mask & ids(o))) { if (z.t > 0.06 || fdist2(o.p, z.p) > (z.r + BODY[o.kind].r) ** 2 || o.p.y < z.p.y - 1.2 || o.p.y > z.p.y + 3 || o.stance === 'held' || (o.team === z.team && o !== f) || o.kind === 'titan') continue; z.mask |= ids(o) } if (o.p.y < top && m.g.clear(o.p.x, o.p.y + 1, o.p.z, o.p.x, top + BODY[o.kind].h, o.p.z)) { o.p.y = top; if (o.v.y < 0) o.v.y = 0 } }
  for (const q of m.proj) if (q.kind === 'boulder' && !q.dead && q.t > 0.1 && fdist2(q.p, z.p) < 6 && Math.abs(q.p.y - z.p.y - 1) < 3) { q.p.y = Math.max(q.p.y, top + 0.6); drive(m, q, f, 'stone') }
  if (z.t < 0.1) return
  z.step = 1
  for (const o of m.f) { if (!(z.mask & ids(o)) || !living(o)) continue
    if (o === f) { const go = m.pads[o.idx].go; set(o.v, o.v.x * 0.9 + go.x * 5, 16.5, o.v.z * 0.9 + go.z * 5); o.grounded = false; o.coyote = 0; o.press = 99; o.jumpT = 0; o.cut = true; o.flying = false; refresh(o); pose(o, 'air'); tell(m, { k: 'geyser', who: o.id, p: own(z.p), mag: 16.5, other: o.id }) }
    else { level(D, sub(D, o.p, f.p)); strike(m, f, o, BLOW(9, 10.5, 0.8, set(D, D.x * 0.14, 1, D.z * 0.14), 'e', 'stone', { stun: 0.3, freeze: 2 })) }
  }
}
/** Titan's Hand: bursts up, closes on everyone there, lifts them, and hurls them where its maker looks. */
export const HAND = { reach: 3.6, lift: 4.2, hold: 1.05 }
function hand(m: Sim, z: Field, f: Body | null) {
  const go = f && living(f), rise = sat(z.t / 0.22), y = z.p.y + 1.2 + HAND.lift * rise * (2 - rise)
  if (go) { sub(D, f.at, set(A, z.p.x, y, z.p.z)); if (len2(D) < 30) put(D, f.aim); norm(D, D); D.y = clamp(D.y, -0.25, 0.75); norm(z.dir, D) }
  if (z.step === 0) {
    if (z.t < 0.12) for (const o of m.f) { if (!living(o) || o.team === z.team || z.mask & ids(o) || o.safe > 0) continue; const h = o.p.y - z.p.y; if (Math.sqrt(fdist2(o.p, z.p)) > z.r + BODY[o.kind].r || h < -2 || h > 14) continue; z.mask |= ids(o); const got = strike(m, f, o, BLOW(14, 6, 0.3, set(D, 0, 1, 0), 'r', 'stone', { freeze: 1 })); if (got > 0 && living(o) && o.kind !== 'titan' && o.doom === 0 && o.x.armor <= 0) hold(m, o, z.who, set(E, z.p.x, y, z.p.z), 110) }
    for (const o of m.f) if (z.mask & ids(o) && o.stance === 'held') { heading(D, o.idx * 2.1); set(o.hook!, z.p.x + D.x * 0.5, y + 0.6, z.p.z + D.z * 0.5) }
    const now = go && z.t > 0.35 && (m.pads[f.idx].hit & (1 | 8)) !== 0
    if (z.t >= HAND.hold || now || (!go && z.t > 0.3)) {
      z.step = 1; z.life = z.t + 0.7; z.power = 1; if (f && go) { f.wantT = 99; put(f.dir, level(D, z.dir)) }
      for (const o of m.f) if (z.mask & ids(o) && o.stance === 'held') { pose(o, 'air'); o.stun = 0; o.hook = null; put(D, z.dir); D.y += 0.3; strike(m, f, o, BLOW(6, 13.5, 4.1, D, 'r', 'stone', { freeze: 4 })) }
      tell(m, { k: 'fire', who: z.who, what: 'r', seq: 1, p: set(v3(), z.p.x, y, z.p.z), d: own(z.dir), power: 3 })
    }
  }
}
/** Bastion's cable brings a friend home: up first if the cliff is in the way. */
function reel(m: Sim, o: Body) {
  const f = m.f[o.hookWho]; if (!living(f) || o.stanceT > 110) { o.hookWho = -1; o.hook = null; pose(o, 'air'); return }
  put(o.hook!, mid(A, f)); level(D, f.aim); set(D, f.p.x + D.x * 1.4 - o.p.x, f.p.y + 1.2 - o.p.y, f.p.z + D.z * 1.4 - o.p.z); const l = len(D); norm(D, D)
  if (o.p.y < f.p.y + 0.5 && !m.g.open(mid(E, o), A)) norm(D, set(D, D.x * 0.35, 1, D.z * 0.35)); if (o.wallT < 4) { D.y += 0.9; norm(D, D) }
  mul(o.v, D, 34); o.safe = 6; refresh(o)
  if (l < 2.2) { mul(o.v, D, 6); o.v.y += 5; o.hookWho = -1; o.hook = null; pose(o, 'air'); o.jumpT = 20; o.cut = true }
}
export function loot(m: Sim, p: V3, n: number) { for (let k = 0; k < n; k++) { const a = rand(m) * 6.2832; toss(m, null, 'gem', set(A, p.x, p.y + 0.6, p.z), set(C, Math.sin(a) * 3.4, 6 + rand(m) * 2, Math.cos(a) * 3.4), 0.3, 45, { who: -1, team: -1 }) } }
