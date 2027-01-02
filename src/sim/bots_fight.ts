// Whom, from where, and with what. Each hero has ways to open, to follow up and to finish; where the edge or a wall is near, they stand so that the blow goes that way.
import { B, BODY, TICK, type Goal, type V3 } from '../core/types'
import { type Body, type Sim, able, hero, living, rand, shaken } from './core'
import { ready } from './kit'
import { touch } from './ground'
import { moveOf } from './moves'
import { orbOf } from './kit_sera'
import { boulderNear } from './things'
import { SKILL, aimed } from './bots'
import { exit, lost, plain, spread, survey } from './bots_nav'
import { type Mind, loreOf, past } from './bots_squad'
import { clamp, dist2, fdist2, flen, level, mad, put, sat, set, sub, v3 } from './vec'
const P = v3(), V = v3(), D = v3(), A = v3(), C = v3(), OUT = v3(), T = touch()
const WANT: Record<string, number> = { wren: 6.5, vane: 12, bastion: 2.2, sera: 10, kael: 1.9 }
const bit = (b: number) => b === B.ATTACK ? 0 : b === B.Q ? 1 : b === B.E ? 2 : b === B.R ? 3 : b === B.SHIFT ? 4 : b === B.ALT ? 5 : b === B.JUMP ? 6 : b === B.CROUCH ? 7 : b === B.USE ? 8 : b === B.RELIC ? 9 : 10
/** Presses a button for `n` ticks. One that is down has to come up first. */
export const tap = (w: Mind, b: number, n: number) => { if (w.held & b) return false; w.hold[bit(b)] = Math.max(Math.floor(n), 1); return true }
const melee = (f: Body) => f.kind === 'bastion' || f.kind === 'kael'

/** Steps out of rings drawn on the floor: each is judged once, by the quick more often than by the slow. */
export function warned(m: Sim, f: Body, w: Mind, go: V3) {
  if (!m.zones.length) return; const s = SKILL[f.tier]
  for (const z of m.zones) {
    if (z.kind !== 'tell' || z.team === f.team || z.t * 60 < s.react) continue; const x = f.p.x - z.p.x, h = f.p.z - z.p.z, l = Math.sqrt(x * x + h * h), r = z.r + BODY[f.kind].r + 0.5; if (l > r || Math.abs(f.p.y - z.p.y) > 5) continue
    if (w.seen < z.id) { w.seen = z.id; w.homeT = 0; w.dread = rand(m) < 0.3 + s.dodge * 1.2 ? z.id : w.dread } if (w.dread !== z.id) continue
    const q = l > 0.3 ? 1 / l : 0; let dx = q ? x * q : Math.sin(f.idx), dz = q ? h * q : Math.cos(f.idx); if (!m.g.below(T, f.p.x + dx * 4, f.p.y, f.p.z + dz * 4, 2, 5)) { const t = dx; dx = -dz; dz = t; if (!m.g.below(T, f.p.x + dx * 4, f.p.y, f.p.z + dz * 4, 2, 5)) { dx = -dx; dz = -dz } }
    set(go, dx, 0, dz); const left = z.life - z.t; if (left < 0.34 && r - l > 1) { if (f.grounded ? f.dashCd <= 0 : f.dodges > 0) { put(w.free, go); w.freeT = 9; tap(w, B.DODGE, 3) } else tap(w, B.JUMP, 12) } return
  }
}

/** Eight times a second. */
export function tactics(m: Sim, f: Body, w: Mind) {
  const s = SKILL[f.tier], g = (w.job === 'hold' || w.job === 'mend') && w.goal >= 0 ? m.goals[w.goal] : null, pal = w.job === 'wing' && w.who >= 0 && living(m.f[w.who]) ? m.f[w.who] : null, prize = w.job === 'beast' && w.who >= 0 && living(m.f[w.who]) ? m.f[w.who] : null
  const at = g ? g.p : pal ? pal.p : prize ? prize.p : f.p, away = Math.sqrt(fdist2(at, f.p)), reach = g ? g.r + 11 : pal ? 20 : 24
  w.fire = false; w.see = false; w.over = false; w.far = 99
  if (m.act === 3 && f.grounded && lost(m, f.p)) { w.foe = -1; put(w.spot, m.data.blast.c); w.slack = 2; w.direct = false; put(w.look, w.spot); w.look.y += 2; return } // The ground under it is cracking.
  // ── whom ──
  let best = -1, top = -900, you: Body | null = null; const L = loreOf(m); for (const q of m.f) if (!q.bot && hero(q) && q.team === f.team && living(q)) you = q
  for (const o of m.f) {
    if (o.team === f.team || !living(o)) continue; const d = Math.sqrt(dist2(o.p, f.p)); if (o !== prize && !hero(o) && (o.kind === 'titan' ? d > 15 || o.team > 1 : d > 9)) continue
    if (o !== prize && d > 9 && (Math.sqrt(fdist2(o.p, at)) > reach || (g && away > g.r + 13 && d > 10))) continue
    let v = (1 - o.hp / o.hpMax) * 17 - d * (melee(f) ? 1.5 : 1.15) - Math.abs(o.p.y - f.p.y) * 1.3
    if (o.idx === w.foe) v += 8; if (o.idx === f.by && f.byT < 2.5) v += 8; if (o.idx === L.focus[f.team]) v += 7; if (you && you !== f && you.by === o.idx && you.byT < 3) v += 11; if (o.stun > 12 && d < 16) v += 9; if (o.safe > 20) v -= 22; if (o === prize) v += 4; else if (!hero(o)) v -= 9
    const n = L.press[o.idx] - (w.foe === o.idx && !w.easy ? 1 : 0); v -= Math.max(n - 1, 0) * 8; if (!o.bot && hero(o) && f.tier < 2) v -= n * (f.tier ? 7 : 22) // Nobody is fallen upon by three at once while still learning.
    if (v > top) { top = v; best = o.idx }
  }
  w.foe = best
  if (m.tick - w.me.t > 24) survey(m, f.p, w.me)
  if (best < 0) { put(w.spot, at); w.slack = 1.6; if (g) { w.slack = 1; post(m, w.spot, g, f.idx + Math.floor(m.tick / 260)) } else if (pal) spread(w.spot, f.idx + Math.floor(m.tick / 300), 4, pal.p); walk(m, f, w); gaze(m, f, w); w.easy = false; return }
  // ── where ──
  const flee = w.job === 'mend'
  const o = m.f[best], ground = past(m, best, s.react, P, V); sub(D, P, f.p); const d = flen(D), up = D.y; w.far = d; set(A, f.p.x, f.p.y + BODY[f.kind].h * 0.85, f.p.z); set(C, P.x, P.y + BODY[o.kind].h * 0.6, P.z); w.see = d < 46 && m.g.open(A, C)
  if (m.tick - w.them.t > 20 || w.on !== best) survey(m, P, w.them); w.on = best
  w.over = !ground && !m.g.below(T, P.x, P.y, P.z, 1, 14); const me = hero(o), pct = shaken(o), ripe = me ? sat((pct - 90) / 60) : 0, reel = o.stun > 8 && o.stanceT > s.react * 0.5, prey = me && (reel && d < 12 || w.over || pct > 145)
  if (prey && w.easy && (f.tier || o.bot) && w.beat > 15 && d < 14) w.beat = 15
  let want = WANT[f.kind]; const shy = f.hp < f.hpMax * (0.45 - 0.35 * w.nerve); if (melee(f)) want += BODY[o.kind].r; else want *= 0.85 + 0.2 * Math.sin(m.t * 0.4 + f.idx * 2); if (shy) want += 4.5; if (w.easy && me && !prey) want += melee(f) ? 4.5 : 3.5; if (o.safe > 30) want = Math.max(want, 6.5)
  if (o.kind === 'titan') want = melee(f) ? 4.4 : 15
  const good = exit(w.them, f.p, P, ripe, OUT), pull = s.herd * good * (d < 22 ? 1 : 0); level(D, D); set(D, D.x + OUT.x * pull, 0, D.z + OUT.z * pull); level(D, D); put(w.free2, OUT)
  set(w.spot, P.x - D.x * want, P.y, P.z - D.z * want); w.slack = melee(f) ? 0.5 : 1.8
  if (w.over) { mad(w.spot, o.home, OUT, 0); sub(A, m.data.blast.c, o.home); level(A, A); mad(w.spot, o.home, A, melee(f) ? 1.6 : 4) } // Waits for them at the lip they will reach for.
  if (g && away < g.r + 9 && !(prey && w.nerve > 0.5)) { sub(A, w.spot, g.p); const l = flen(A), r = g.r * 0.75; if (l > r) { level(A, A); set(w.spot, g.p.x + A.x * r, g.p.y, g.p.z + A.z * r) } } // Holds its ground while it fights.
  else if (g && away > g.r + (flee ? 1 : 9) && !(reel && !flee)) { put(w.spot, g.p); w.slack = 2 } else if (pal && away > 15) put(w.spot, pal.p)
  if (!w.over && !m.g.below(T, w.spot.x, Math.max(w.spot.y, f.p.y), w.spot.z, 2.5, 6)) { sub(A, P, f.p); level(A, A); mad(w.spot, P, A, -Math.min(want, d)) }
  walk(m, f, w); if (!w.direct && w.see && !melee(f) && d < 24 && !g) { put(w.spot, f.p); w.slack = 1; w.direct = true }
  if (!w.see && d > 10) gaze(m, f, w)
  const arm = BODY[o.kind].r + (f.kind === 'bastion' ? 3.2 : f.kind === 'kael' ? 2.9 : f.kind === 'vane' ? 30 : 22)
  w.fire = w.see && o.safe < 10 && d < arm && (!melee(f) || (up < 2.6 && up > -2.4)) && !((w.easy || flee) && me && !(d < 4.5 && f.tier > 0) && !(prey && f.tier > 0))
  // The one they play beside is at hand and this foe is ready to go: the last blow is theirs. For two breaths a friend only holds the foe in place.
  const gift = me && you && you !== f && (o.broken || pct > 135) && fdist2(you.p, o.p) < 200 && you.stun === 0 && !w.over; w.gift = gift ? w.gift + 7 : Math.max(w.gift - 14, 0); const leave = gift && w.gift < 170; if (leave) w.fire = false
  moves(m, f, w, o, s, { d, up, ground, pct, ripe, reel, good, prey, me, leave: !!leave })
}
/** A place to stand inside a goal: on the floor, and not inside the stone in the middle of it. */
function post(m: Sim, o: V3, g: Goal, k: number) { for (let i = 0; i < 5; i++) { spread(o, k + i, g.r * (g.kind === 'shrine' ? 0.7 : 0.45), g.p); if (m.g.below(T, o.x, o.y, o.z, 1.5, 2) && !m.g.feel(T, o.x, o.y + 1.1, o.z, 0.5)) return } put(o, g.p) }
/** Straight there if the way is clear, by the paths if not. */
function walk(m: Sim, f: Body, w: Mind) { w.direct = Math.abs(w.spot.y - f.p.y) < 3 && plain(m, f.p, w.spot, 30) }
const gaze = (m: Sim, f: Body, w: Mind) => { put(w.look, w.direct ? w.spot : w.step); w.look.y += 1.6; if (fdist2(w.look, f.p) < 9) { const a = w.yaw + Math.sin(m.t * 0.6 + f.idx) * 0.05; set(w.look, f.p.x + Math.sin(a) * 12, f.p.y + 1.6, f.p.z + Math.cos(a) * 12) } }

type Now = { d: number; up: number; ground: boolean; pct: number; ripe: number; reel: boolean; good: number; prey: boolean; me: boolean; leave: boolean }
/** Means to press something within half a second, once the aim is true. `speed` 0 aims at a fixed `mark`. */
function mean(w: Mind, b: number, tol: number, rest: number, speed = 300, mark?: V3) { w.cast = b; w.tol = tol; w.castT = 30; w.rest = rest; w.speed = speed; if (mark) { put(w.mark, mark); w.speed = 0 } return true }
function moves(m: Sim, f: Body, w: Mind, o: Body, s: (typeof SKILL)[0], n: Now) {
  const { d, up, ground, ripe, reel, good, me } = n, pause = s.pause * (0.7 + rand(m) * 0.9) * (me && !o.bot && f.tier === 0 ? 1.6 : 1), near = Math.abs(up) < 2.6, mine = w.me.near
  if (w.lapse <= 0 || !able(f)) return
  if (f.kind === 'bastion' && rescue(m, f, w) || f.kind === 'sera' && ready(f, 'alt') && lift(m, f, w)) return
  if (f.mods.vent && f.cd.relic <= 0 && f.hp < f.hpMax * 0.45 && (d < 5 || f.hp < 20)) tap(w, B.RELIC, 3)
  if (w.cast || rand(m) > s.combo) return
  const q = ready(f, 'q'), e = ready(f, 'e'), r = ready(f, 'r'), alt = ready(f, 'alt'), shift = ready(f, 'shift'), quick = Math.max(pause * 0.3, 7), end = me ? ripe > 0.55 || reel && ripe > 0.2 || good > 0.5 && ripe > 0.3 : o.kind === 'titan' || o.hp > 150
  // A crowd on a Crown is worth the great art as well.
  let crowd = 0; for (const u of m.f) if (u.team !== f.team && hero(u) && living(u) && u.safe <= 0 && fdist2(u.p, o.p) < 30) crowd++; const big = r && !n.leave && (end || crowd > 1 && ripe > 0.15)
  if (n.leave) { // Ice, a cable, water, a crack in the ground: whatever holds them for somebody else.
    if (w.rest > 0 || !w.see) return
    if (f.kind === 'wren' && alt && d < 12) return void mean(w, B.ALT, 0.12, quick); if (f.kind === 'vane' && q && d < 19) return void mean(w, B.Q, 0.07, quick, 42); if (f.kind === 'sera' && q && d < 23) return void mean(w, B.Q, 0.12, quick, 32); if (f.kind === 'bastion' && q && d > 4.5 && d < 19) return void mean(w, B.Q, 0.06, quick, 62); if (f.kind === 'kael' && q && ground && d < 13 && f.grounded) return void mean(w, B.Q, 0.1, quick, 46); return
  }
  if (w.easy && me && !reel && !w.over) { // Drawing off: only what makes room.
    if (d < 4.5 && w.rest <= 0 && f.tier > 0) { if (f.kind === 'sera' && alt) mean(w, B.ALT, 1, pause); else if (shift && mine > 6 && f.kind !== 'bastion') { sub(A, f.p, P); level(A, A); if (m.g.below(T, f.p.x + A.x * 11, f.p.y, f.p.z + A.z * 11, 3, 6)) { put(w.free, A); w.freeT = 12; tap(w, B.SHIFT, 3); w.rest = pause } } } return }
  if (w.rest > 0 && !reel && !w.over) return
  const dash = (len: number) => { sub(A, P, f.p); level(A, A); if (!w.over && !m.g.below(T, f.p.x + A.x * len, f.p.y, f.p.z + A.z * len, 3, 6) && (mine < len || f.tier > 0)) return false; put(w.free, A); w.freeT = 9; w.rest = quick; return true }
  switch (f.kind) {
    case 'wren': {
      const b = boulderNear(m, f, o.p, 7, 0.24), up2 = o.flying && !ground
      if (big && d < 23 && w.see) return void mean(w, B.R, 0.16, pause)
      if (b && b.who === f.id && b.power < 3 && f.energy > 12 && !q && d < 24 && rand(m) < 0.3 + 0.25 * f.tier) return void mean(w, B.Q, 0.12, quick) // The same stone again, out over the edge.
      if (up2 && reel && d < 4.5 && up > 0.8 && f.grounded) { tap(w, B.JUMP, 9); return } // Up after them, to hammer them down.
      if (alt && reel && d < 11 && w.see) return void mean(w, B.ALT, 0.12, quick)
      if (q && w.see && d > 3 && d < 24 && (reel || o.x.frozen > 0 || rand(m) < 0.55)) return void mean(w, B.Q, 0.07, pause, 34)
      if (e && ground && near && d < 15 && d > 2.5 && w.see) return void mean(w, B.E, 0.16, quick)
      if (shift && near && me && d > 4 && d < 13 && rand(m) < 0.2 + 0.4 * w.flair && dash(13)) { tap(w, B.SHIFT, 16 + d * 2); return }
      if (alt && w.see && d < 9) return void mean(w, B.ALT, 0.1, pause); return
    }
    case 'vane':
      if (big && d < 16 && d > 2.5 && Math.abs(up) < 5 && w.see && (w.over ? false : dash(16))) return void mean(w, B.R, 0.14, pause)
      if (alt && w.see && d < 50 && (reel || f.x.charge > 0.55 || o.hp < 20)) return void mean(w, B.ALT, 0.05, pause)
      if (q && w.see && d > 3 && d < 19 && !reel) return void mean(w, B.Q, 0.07, quick, 42)
      if (shift && d < 4.5 && !reel && mine > 9) { const side = w.side; sub(A, P, f.p); level(A, A); set(D, A.z * side - A.x * 0.4, 0, -A.x * side - A.z * 0.4); level(D, D); if (m.g.below(T, f.p.x + D.x * 11, f.p.y, f.p.z + D.z * 11, 3, 6)) { put(w.free, D); w.freeT = 7; tap(w, B.SHIFT, 3); w.rest = pause } return }
      if (w.flair > 0.4 && f.grounded && w.lowT <= 0 && f.x.charge < 0.5 && mine > 7 && rand(m) < 0.12) { w.lowT = 20 + rand(m) * 20; return }
      if (e && f.grounded && d < 9 && rand(m) < 0.1) mean(w, B.E, 1, pause, 0, f.p); return
    case 'bastion': {
      let low = 0; for (const u of m.f) if (u.team !== f.team && hero(u) && living(u) && !u.grounded && u.safe <= 0 && dist2(u.p, f.p) < 170) low++
      if (r && me && (low > 0 && (ripe > 0.3 || w.over || low > 1) && d < 13 || big && d < 9 || crowd > 1 && d < 9)) { tap(w, B.R, 3); w.rest = pause; return }
      if (alt && reel && d < 4.2 && near) return void mean(w, B.ALT, 0.5, quick)
      if (e && near && me && d < 3.3 && ripe > 0.5 && (reel || rand(m) < 0.3) && mine > 3) return void mean(w, B.E, 0.5, 4) // A wall right behind them, and then the maul.
      if (q && w.see && d > 4.5 && d < 19 && me) return void mean(w, B.Q, 0.06, quick, 62)
      if (shift && near && d > 3.6 && d < 11 && w.see && (d > 5 || good > 0.4) && dash(13.5)) { tap(w, B.SHIFT, 3); return }
      if (alt && !f.grounded && f.p.y > o.p.y + 1.5 && d < 5) { tap(w, B.ALT, 3); w.rest = quick; return }
      if (alt && d < 3.6 && near) return void mean(w, B.ALT, 0.5, pause)
      if (alt && f.grounded && d > 4 && d < 8 && near && rand(m) < 0.25 * w.flair + 0.1) { tap(w, B.JUMP, 14); w.rest = 10 } return
    }
    case 'sera': {
      const z = orbOf(m, f), hub = z ? z.p : f.p; let held = 0; for (const u of m.f) if (u.team !== f.team && hero(u) && living(u) && u.safe <= 0 && dist2(u.p, hub) < 70) held++
      if (r && (held > 1 && ripe > 0.1 || held && end)) { tap(w, B.R, 3); w.rest = pause; return }
      if (alt && me && o.flying && o.stun > 0 && o.mag > 12 && (d < 14 || z && dist2(o.p, z.p) < 200)) { set(A, P.x + OUT.x * 24, P.y + (w.over ? -24 : 3), P.z + OUT.z * 24); mean(w, B.ALT, 0.5, pause, 0, A); w.castT = 22; return } // Bends their flight out and over.
      if (q && w.see && d > 2 && d < 23) return void mean(w, B.Q, 0.12, quick, 32)
      if (alt && d < 4.5) return void mean(w, B.ALT, 0.6, pause)
      if (e && d < 3.4 && !reel && mine > 5) { tap(w, B.E, 3); sub(A, f.p, P); level(w.free, A); w.freeT = 26; w.rest = pause; return }
      if (e && !f.grounded && o.p.y > f.p.y + 7 && rand(m) < 0.2) tap(w, B.E, 3)
      if (shift && d < 5 && mine > 8 && rand(m) < 0.5) { sub(A, f.p, P); level(A, A); set(D, A.x + A.z * w.side, 0, A.z - A.x * w.side); level(D, D); if (m.g.below(T, f.p.x + D.x * 9, f.p.y, f.p.z + D.z * 9, 3, 6)) { put(w.free, D); w.freeT = 10; tap(w, B.SHIFT, 3); w.rest = pause } } return
    }
    case 'kael': {
      const high = !ground && up > 0.9
      if (big && me && d < 15 && up < 6 && !w.over && (reel || ripe > 0.8)) { tap(w, B.R, 3); w.rest = pause; return }
      if (high && reel && d < 4.6 && f.grounded) { tap(w, B.JUMP, 9); return } // After whoever the crack has popped.
      if (q && ground && near && d > 1.5 && d < 13 && f.grounded) return void mean(w, B.Q, 0.1, quick, 46)
      if (shift && d > 3.4 && d < 12 && Math.abs(up) < 4 && w.see && dash(10)) { tap(w, B.SHIFT, 3); return }
      if (e && d > 11 && d < 24 && w.see && !w.over && mine > 4 && f.grounded && rand(m) < 0.25 * w.flair + 0.1) { sub(A, P, f.p); level(A, A); mad(C, P, A, 2.5); C.y += 0.2; mean(w, B.E, 0.08, pause, 0, C) } return
    }
  }
}
/** A friend is being thrown about near her, or near her orb: her wind gives them their feet back. */
function lift(m: Sim, f: Body, w: Mind): boolean {
  const z = orbOf(m, f); for (const o of m.f) { if (o === f || o.team !== f.team || !hero(o) || !living(o) || !o.flying || o.stun < 10 || o.mag < 20 || o.airT < SKILL[f.tier].react || dist2(o.p, f.p) > 90 && !(z && dist2(o.p, z.p) < 90)) continue
    if (o.broken || !m.g.below(T, o.p.x + o.v.x * 0.5, o.p.y, o.p.z + o.v.z * 0.5, 1, 15)) { w.cast = 0; w.rest = 12; tap(w, B.ALT, 3); return true } } return false
}
/** A friend is going over the edge: throw them the cable. */
function rescue(m: Sim, f: Body, w: Mind): boolean {
  if (!ready(f, 'q')) return false
  for (const o of m.f) { if (o === f || o.team !== f.team || !hero(o) || !living(o) || o.grounded || o.hookWho >= 0 || o.stance === 'rail' || dist2(o.p, f.p) > 440 || !(o.flying || o.p.y < o.home.y - 1) || o.airT < SKILL[f.tier].react) continue
    if (m.g.below(T, o.p.x + o.v.x * 0.5, o.p.y, o.p.z + o.v.z * 0.5, 1, 15) || !m.g.open(set(A, f.p.x, f.p.y + 1.7, f.p.z), set(C, o.p.x, o.p.y + 1, o.p.z))) continue
    w.mate = o.idx; if (w.cast !== B.Q) { mean(w, B.Q, 0.13, 20, 62) } return true }
  w.mate = -1; return false
}

/** Every tick: eyes on the mark, the button when the aim is true, and an answer to what is coming. */
export function hands(m: Sim, f: Body, w: Mind) {
  const s = SKILL[f.tier]
  if (f.act === 'r' && f.kind === 'kael' && w.foe >= 0) { const o = m.f[w.foe]; past(m, o.idx, s.react >> 1, P, V); mad(w.look, P, V, 0.2); w.look.y += 0.4; sub(w.free, w.look, f.p); level(w.free, w.free); w.freeT = 2; return }
  // Riding the ice at somebody: legs first, then the fist, or off the end of it with all the speed.
  if (f.act === 'shift' && f.kind === 'wren' && w.foe >= 0 && w.see && w.far < 14 && !w.easy && w.homeT <= 0) { const o = m.f[w.foe]; past(m, o.idx, s.react >> 1, P, V); mad(D, P, V, 0.15); sub(D, D, f.p); if (flen(D) < 13) { level(w.free, D); w.freeT = 3; if (f.landed > 0) { w.hold[4] = 0; tap(w, B.ATTACK, 3) } else { if (flen(D) > 1) w.hold[4] = 3; w.hold[0] = 0; w.cast = 0; put(w.look, P); w.look.y += 1; return } } }
  const who = w.mate >= 0 && w.cast === B.Q ? w.mate : w.foe
  if (w.cast && w.speed === 0) put(w.look, w.mark)
  else if (who >= 0 && living(m.f[who]) && (w.see || who === w.mate)) {
    // Where they were a moment ago, carried on the way they were going.
    const o = m.f[who], r = who === w.mate ? 4 : s.react, ground = past(m, who, r, P, V), far = Math.sqrt(dist2(P, f.p)), pace = w.cast ? w.speed : f.kind === 'vane' ? 84 : f.kind === 'sera' ? 36 : 300, t = r * TICK + Math.min(far / pace, 0.8) + (w.cast && w.speed < 200 ? 0.13 : 0)
    w.look.x = P.x + V.x * t; w.look.z = P.z + V.z * t; w.look.y = P.y + BODY[o.kind].h * 0.55 + (ground ? 0 : clamp(V.y * t - 8 * t * t, -7, 7))
  }
  if (f.stance === 'rail' || f.act === 'dodge') return
  // The hand, or the boulder, or the eye goes where she looks once it has hold: out over the edge.
  if (f.kind === 'wren' && f.ult < 0.2) for (const z of m.zones) if (z.kind === 'hand' && z.who === f.id && z.step === 0) { mad(w.look, z.p, w.free2, 20); w.look.y = z.p.y + 9; if (z.t > 0.5 && aimed(f, w) < 0.3) tap(w, B.ATTACK, 2); return }
  if (answer(m, f, w, s)) return
  const off = aimed(f, w)
  if (w.cast) { if (off < w.tol + (w.castT < 10 ? 0.05 : 0) && able(f)) { if (tap(w, w.cast, w.cast === B.E && f.kind === 'kael' ? 26 : 3)) { if (w.cast === B.R) w.hold[0] = 0; w.cast = 0; w.mate = -1 } } }
  else if (w.fire && off < (melee(f) ? 0.55 : f.kind === 'wren' ? 0.16 : 0.13)) w.hold[0] = 2
}
/** Someone winds up: step across it, or as Kael, meet it. Each blow is judged once, when it is first seen. */
function answer(m: Sim, f: Body, w: Mind, s: (typeof SKILL)[0]): boolean {
  if (f.safe > 0 || f.act === 'r' || f.stop > 0) return false
  for (const o of m.f) {
    if (o.team === f.team || o.act === '' || o.actT !== s.react || o.act === 'dodge' || o.act === 'tech' || o.act === 'mantle' || o.act === 'beam' || !living(o)) continue
    const mv = moveOf(o.kind, o.act, o.seq); if (o.actT > mv.w + 2) continue; const x = f.p.x - o.p.x, z = f.p.z - o.p.z, l = Math.sqrt(x * x + z * z), reach = o.act === 'basic' ? 4.8 : hero(o) ? (o.act === 'alt' && o.kind === 'bastion' ? 5 : 15) : o.kind === 'titan' ? 13 : 6
    if (l > reach || (x * o.dir.x + z * o.dir.z) / (l || 1) < 0.6) continue
    if (f.kind === 'kael' && ready(f, 'alt') && l < 6 && rand(m) < s.dodge * 0.9) { w.cast = 0; return tap(w, B.ALT, 3) }
    if (rand(m) > s.dodge) continue
    let k = w.side; const ax = z / (l || 1), az = -x / (l || 1); if (!m.g.below(T, f.p.x + ax * k * 5.5, f.p.y, f.p.z + az * k * 5.5, 2, 5)) k = -k; if (!m.g.below(T, f.p.x + ax * k * 5.5, f.p.y, f.p.z + az * k * 5.5, 2, 5)) continue
    set(w.free, ax * k + x / (l || 1) * 0.3, 0, az * k + z / (l || 1) * 0.3); level(w.free, w.free); w.freeT = 9; w.cast = 0; return f.grounded && f.dashCd <= 0 || !f.grounded && f.dodges > 0 ? tap(w, B.DODGE, 3) : tap(w, B.JUMP, 10)
  }
  return false
}
