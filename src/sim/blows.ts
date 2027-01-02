// How a blow lands: harm, launch, hit-stop, strings, thanks, and the end of someone.
import { BODY, TICK, type Act, type Element, type V3 } from '../core/types'
import { type Body, type Sim, endAct, hero, living, mid, pose, shaken, tell, weight } from './core'
import { touch } from './ground'
import { moveOf } from './moves'
import { riposte } from './kit_kael'
import { clamp, dot, flen, len, len2, level, mad, mul, norm, own, put, sat, set, smooth, v3 } from './vec'

export const GRAVITY = 24, MAG_MAX = 100
/** Wall speed that always ends someone ready to be ended; stone asks for more of those less hurt. */
export const SHATTER_V = 28
/** Harm of every blow on a hero is multiplied by this: how fast a fight ripens. */
export const BITE = 1.65
/** Blows in a row after which a body is thrown clear and out of reach. */
export const STRING_MAX = 9
/** A launch this strong ends a broken body, wherever it comes down. Anything less has to send it somewhere. */
export const LAST_BLOW = 50
/** What a body has lost of late, as a share of it, makes the next harm less: everything up to a fifth bites in full, past three fifths a quarter still does. Nobody goes from whole to broken before they can see it coming. Launches are not softened, so a good setup is worth as much as ever. */
export const grit = (rush: number) => 1 - 0.75 * smooth(0.2, 0.62, rush)
/** The share of that memory which fades each second. */
export const RECOVER = 0.15

export type Hit = {
  dmg: number; base: number; scale: number; dir: V3; what: Act; el: Element
  /** More ticks of hit-stop. */ freeze?: number; /** More seconds of hitstun. */ stun?: number; /** Drives down a body in the air. */ spike?: boolean
  /** The one who struck is not held by the blow. */ far?: boolean; /** Harm only, no launch. */ quiet?: boolean; /** Ice. */ chill?: number
}
/** Nothing under 100, over half again at 165, and on. */
export const overdrive = (pct: number) => 1 + 0.72 * smooth(100, 155, pct) + 0.55 * smooth(165, 240, pct)
export const launchOf = (base: number, scale: number, pct: number, mass: number, g: number) => clamp((base + scale * (1 + 0.014 * pct + 0.00008 * pct * pct)) / Math.max(mass, 0.5) * g, 0, MAG_MAX)
export const stopOf = (mag: number) => Math.floor(clamp(2 + mag * 0.22, 2, 15))
/** Ticks unable to act; each blow of a long string holds for less. */
export const stunOf = (mag: number, combo: number) => Math.floor(Math.max(clamp(mag * 1.45, 6, 72) * (combo > 2 ? Math.max(1 - 0.13 * (combo - 2), 0.3) : 1), 4))
export const shatterSpeed = (pct: number, at: number) => SHATTER_V + 18 * sat(1 - (pct - at) / 100)
/** What the air takes from a launched body each second. The last flight of a broken one carries. */
export const flightDrag = (s: number, last = false) => (0.12 + 0.005 * s) * (last ? 0.4 : 1)
/** What a friend's setup adds to the next blow, and how many seconds it lasts. */
export const TANDEM = 1.18, TANDEM_T = 2.5
/** What is left of gravity for a body sent flying by a blow. */
export const LIFT = 0.62
/** A great blow climbs no faster than this, metres a second; the rest of it goes outward. Enough to clear the trees, not to leave by the roof. */
export const RISE = 26
/** Turns a launch toward a wish by at most eighteen degrees, keeping its strength. */
export function bend(o: V3, v: V3, u: V3) {
  const s = len(v); if (s < 1e-3) return put(o, v)
  const dx = v.x / s, dy = v.y / s, dz = v.z / s, k = u.x * dx + u.y * dy + u.z * dz, x = u.x - dx * k, y = u.y - dy * k, z = u.z - dz * k, l = Math.sqrt(x * x + y * y + z * z)
  if (l < 0.05) return put(o, v)
  const a = 0.31415926 * Math.min(l, 1), c = Math.cos(a) * s, q = Math.sin(a) / l * s; return set(o, dx * c + x * q, dy * c + y * q, dz * c + z * q)
}
const WEAR: Partial<Record<Act, number>> = { basic: 1, alt: 2, q: 3, e: 4, r: 5, shift: 6, knee: 7, riposte: 8, beam: 9, slam: 10, sweep: 11, roar: 12 }
/** The same move again and again wears thin, and any other freshens it. */
function wear(f: Body, key: number, by: number) { for (let k = 0; k < 20; k++) f.stale[k] = k === key ? Math.min(f.stale[k] + by, 1) : f.stale[k] * (1 - by * 0.5) }
/** Names who is to be thanked if this body falls; whoever was named before is remembered as having helped. */
export function blame(f: Body, who: number, what: Act) { if (f.by !== who) { f.aid = f.by; f.aidT = f.byT } f.by = who; f.byT = 0; f.byWhat = what }
export const slowMo = (m: Sim, pace: number, s: number) => { m.pace = pace; m.slowT = s }

/** How much of a blow the minds let a person feel: the gentle pull their punches, the fair a little, the fierce not at all. */
export const PULL = [0.58, 0.7, 1]
const D = v3(), W = v3(), P = v3(), A = v3()
function flatten(m: Sim, o: Body, att: Body | null, up: number) {
  let x = W.x, z = W.z, l = Math.sqrt(x * x + z * z); if (l < 0.05) { const c = att ?? { p: m.data.blast.c }; x = o.p.x - c.p.x; z = o.p.z - c.p.z; l = Math.sqrt(x * x + z * z); if (l < 0.05) { x = att ? att.dir.x : 0; z = att ? att.dir.z : 1; l = Math.sqrt(x * x + z * z) || 1 } }
  const k = Math.sqrt(1 - up * up) / l; set(W, x * k, up, z * k)
}
/** A dodge that slips a real blow is worth the nerve it took. */
function slipped(m: Sim, o: Body, att: Body | null) {
  if (o.act !== 'dodge' || o.actT > 12 || o.struck || !att || att.team === o.team) return; o.struck = 1; o.energy = Math.min(o.energy + 12, 100)
  if (o.mods.slip) { const c = o.cd; c.q = Math.max(c.q - 2.5, 0); c.e = Math.max(c.e - 2.5, 0); c.alt = Math.max(c.alt - 2.5, 0); c.shift = Math.max(c.shift - 2.5, 0); o.x.haste = Math.max(o.x.haste, 1.5) }
  tell(m, { k: 'slip', who: o.id, p: own(mid(P, o)), mag: o.mods.slip ? 1 : 0.5, other: att.id })
}
/** Lands one blow on `o` from `att` (or nobody). Returns the launch strength, 0 if it did not land. */
export function strike(m: Sim, att: Body | null, o: Body, h: Hit): number {
  if (!living(o) || att === o || o.doom > 0) return 0
  if (o.safe > 0) { slipped(m, o, att); return 0 }
  norm(D, h.dir); const me = hero(o)
  if (o.act === 'alt' && o.kind === 'kael' && o.actT >= 1 && o.actT <= 25) { riposte(m, att, o, h); return 0 }
  const key = (WEAR[h.what] ?? 0) + (h.what === 'basic' && h.scale > 2 ? 12 : 0), worn = att && h.what ? att.stale[key] : 0
  const long = o.comboT < 1.2 && o.combo > 2 ? Math.max(1 - 0.12 * (o.combo - 2), 0.35) : 1, am = att ? att.mods : null
  const gust = me && att && !h.quiet && att.mods.gust && att.x.gust > 0 ? 1 : 0; if (gust) att!.x.gust = 0 // Out of the wind and into the blow.
  // Two of a side on one foe: whoever was set up by a friend a moment ago flies further for it.
  const pal = me && att && !h.quiet && o.by >= 0 && o.by !== att.id && o.byT < TANDEM_T && m.f[o.by].team === att.team ? o.by : -1
  if (me) o.x.lifts = 0
  let dmg = h.dmg * (am ? am.dmg : 1) * (1 + 0.2 * gust) * (me ? BITE * long * (1 - 0.5 * worn) * (o.x.hot > 0 ? 1.1 : 1) * grit(o.x.rush) * (att?.bot && !o.bot ? PULL[att.tier] : 1) : 1) // On the gentlest level the minds pull their punches against a person.
  if (att) {
    att.dealt += dmg
    if (me && h.what) wear(att, key, h.quiet ? 0.012 : key === 1 ? 0.15 : 0.28)
    if (hero(att)) { att.energy = Math.min(att.energy + dmg * 0.75, 100); att.ult = Math.min(att.ult + dmg * (me ? 0.0042 : 0.0016) * att.mods.ult, 1) }
    if (am!.leech > 0) att.hp = Math.min(att.hp + dmg * am!.leech, att.hpMax)
    // A graze on someone already sent flying is a helping hand, no more.
    if (h.quiet && o.by !== att.id && o.byT < 4 && o.flying) { o.aid = att.id; o.aidT = 0 } else { blame(o, att.id, h.what); o.shatterAt = am!.shatterAt }
    att.landed++; if (am!.skip && me && !h.quiet && !att.grounded) { att.jumps = Math.max(att.jumps, 1); att.dodges = Math.max(att.dodges, 1) }
  }
  o.hurtT = 0
  if (!me) return strikeWild(m, att, o, h, dmg)
  o.ult = Math.min(o.ult + dmg * 0.0018, 1); o.x.rush = Math.min(o.x.rush + dmg / o.hpMax, 1)
  const ready = o.broken
  if (o.hp > 0) { o.hp -= dmg; if (o.hp <= 0) { o.x.over = Math.min(-o.hp * 1.5, 40); o.hp = 0 } } else o.x.over = Math.min(o.x.over + dmg * 1.5, 150)
  if (!o.broken && o.hp <= 0) { o.broken = true; tell(m, { k: 'break', who: o.id, p: own(mid(P, o)), mag: 1, other: att?.id ?? -1 }) }
  const pct = shaken(o), ice = o.x.frozen > 0, spike = !!h.spike && !o.grounded
  const counter = o.act !== '' && o.act !== 'dodge' && o.act !== 'mantle' && o.actT < moveOf(o.kind, o.act, o.seq).w
  let g = counter ? 1.25 : o.grounded ? 1 : 1.12; if (o.grounded && o.stance === 'crouch') g /= 1.25; if (ice && !h.quiet) g *= 1.22
  g *= overdrive(pct); if (pal >= 0) g *= TANDEM
  const mag = launchOf(h.base, h.scale * (spike && am ? am.spike : 1), pct, weight(o), g * (am ? am.launch : 1) * (1 + 0.3 * gust) * o.mods.guard * (1 - 0.08 * worn))
  put(W, D); if (len2(h.dir) < 1e-4) set(W, 0, 1, 0)
  if (mag > 30 && !h.quiet && W.y * mag > RISE) flatten(m, o, att, RISE / mag) // A great blow sends them out over the land, where the edge and the stone are, not up out of sight.
  if (o.grounded && W.y < 0.12) { level(W, W); W.y = 0.16; norm(W, W) }
  const way = own(W), plant = o.kind === 'bastion' && o.grounded && o.stance === 'crouch', doomed = ready && !h.quiet && mag >= LAST_BLOW
  const armour = !doomed && (o.x.armor > 0 || (plant && mag < 16) || (o.x.heavy > 0 && mag < 26)), held = o.stance === 'held' && !doomed
  if (h.chill) { o.x.chill = Math.min(o.x.chill + h.chill, 5); if (o.x.chill >= 5 && o.x.frozen <= -5) freeze(m, o, att) }
  if (h.quiet || armour || held) {
    // A burst of shots into someone reeling is one more link of the string.
    if (h.quiet && o.comboT < 1.2 && o.comboT > 0.2 && o.stun > 0) { o.combo++; o.comboT = 0 }
    if (held) o.comboT = 0; else if (!armour) { if (o.stop === 0) { o.v.x += W.x * mag * 0.3; o.v.z += W.z * mag * 0.3 } } else o.stop = Math.max(o.stop, 2)
    tell(m, { k: 'hit', who: att?.id ?? -1, other: o.id, p: own(mid(P, o)), d: way, mag: armour ? mag * 0.3 : Math.min(mag, 8), dmg, what: h.what, el: h.el })
    return mag
  }
  let px = W.x * mag, py = W.y * mag, pz = W.z * mag
  if (o.kind === 'bastion' && o.grounded) { px *= 0.85; pz *= 0.85 }
  // A light blow does not stop someone in full flight: it joins what already carries them.
  const go = o.stop > 0 ? o.launch : o.v, gs = len(go)
  if (o.flying && o.stun > 0 && o.cling === 0 && gs > Math.max(mag, 20) && !spike) { px = go.x * 0.9 + px * 0.4; py = go.y * 0.9 + py * 0.4; pz = go.z * 0.9 + pz * 0.4 }
  o.combo = o.comboT < 1.2 ? o.combo + 1 : 1; o.comboT = 0
  set(o.launch, px, py, pz)
  const end = mag > 30 ? brink(m, o, doomed) ?? (doomed ? 'broken' as const : null) : null
  const stop = stopOf(mag) + (h.freeze ?? 0) + (h.el === 'fire' ? 1 : 0) + (end ? 7 : 0), push = Math.sqrt(px * px + py * py + pz * pz)
  o.stop = stop; o.cling = 0; o.x.frozen = Math.min(o.x.frozen, 0)
  o.stun = Math.max(o.flying && push > mag ? o.stun : 0, stunOf(mag, o.combo)) + Math.floor(clamp((mag - 48) * 0.5, 0, 20)) + Math.floor((h.stun ?? 0) * 60 * Math.max(1 - 0.2 * (o.combo - 1), 0))
  if (o.combo >= STRING_MAX) { level(W, W); W.y = 0.55; norm(W, W); mul(o.launch, W, Math.max(mag, 19)); o.safe = stop + o.stun + 20; o.comboT = 9 }
  o.mag = mag; o.flying = true; o.spiked = spike; o.drive = false; endAct(o); o.hook = null; o.hookWho = -1; o.latched = false; o.wantT = 99; o.tech = 99
  o.stance = mag > 16 ? 'tumble' : 'air'; o.stanceT = 0
  if (doomed) { o.doom = 150; o.stun = 170 } // It flies until something ends it: the edge, the wall, or the ground.
  if (att && !h.far) att.stop = stop
  const at = own(mid(P, o)), who = att?.id ?? -1
  tell(m, { k: 'hit', who, other: o.id, p: at, d: way, mag, dmg, what: h.what, el: h.el })
  if (pal >= 0 && mag > 26) tell(m, { k: 'tandem', who, other: pal, p: at, mag })
  if (spike) tell(m, { k: 'spike', who, other: o.id, p: at, mag })
  const mine = who === m.you || o.id === m.you
  if (end) { tell(m, { k: 'brink', who, other: o.id, p: at, d: way, how: end }); if (mine) slowMo(m, 0.25, 0.36) } else if (mine && (mag > 46 || (spike && am?.spikeSlow))) slowMo(m, 0.4, 0.22)
  if (o.mods.thorns > 0 && att && !h.far && hero(att) && att.x.armor <= 0) {
    // Thorns never answer thorns.
    const keep = att.mods.thorns; att.mods.thorns = 0; strike(m, o, att, { dmg: dmg * 0.4, base: mag * o.mods.thorns, scale: 0, dir: set(A, -way.x, 0.35, -way.z), what: '', el: 'wind', far: true }); att.mods.thorns = keep
  }
  return mag
}
function strikeWild(m: Sim, att: Body | null, o: Body, h: Hit, dmg: number) {
  const mag = launchOf(h.base, h.scale, 40, 1, att ? att.mods.launch : 1)
  if (o.kind === 'titan' && o.stun > 0) dmg *= 1.5
  o.hp -= dmg
  if (!h.quiet) {
    const n = o.kind === 'titan' ? 2 : stopOf(mag); o.stop = n; if (att && !h.far) att.stop = stopOf(mag) + (h.freeze ?? 0)
    // A heavy blow staggers a golem, but not again at once.
    if (o.kind === 'golem' && mag > 24 && o.x.armor <= 0) { o.stun = 26; endAct(o); pose(o, 'stun'); o.v.x = D.x * mag * 0.25; o.v.z = D.z * mag * 0.25; o.x.armor = 3; tell(m, { k: 'break', who: o.id, p: own(mid(P, o)), mag: 0.5, other: att?.id ?? -1 }) }
  }
  tell(m, { k: 'hit', who: att?.id ?? -1, other: o.id, p: own(mid(P, o)), d: own(D), mag, dmg, what: h.what, el: h.el })
  if (o.hp <= 0) fall(m, o, 'broken')
  return mag
}
/** Ice closes over a body: it stands still for most of a second, and cannot be frozen again for five. */
export function freeze(m: Sim, o: Body, by: Body | null) {
  o.x.chill = 0; o.x.frozen = 0.75; o.stun = Math.max(o.stun, 45); endAct(o); o.hook = null; o.latched = false; pose(o, 'stun'); mul(o.v, o.v, 0.3)
  tell(m, { k: 'freeze', who: by?.id ?? -1, other: o.id, p: own(mid(P, o)), mag: 0.75 })
}

const T = touch(), B1 = v3(), B2 = v3()
/** How a launch would end if the body only held on: the sim looks along its flight. */
function brink(m: Sim, o: Body, last = false): 'ring' | 'sky' | 'shatter' | null {
  put(B1, o.launch); mid(B2, o); const b = m.data.blast, dt = 5 * TICK, n = last ? 30 : Math.floor((stunOf(o.mag, 1) + 10) / 5), pct = shaken(o)
  for (let k = 0; k < n; k++) {
    mul(B1, B1, Math.exp(-flightDrag(len(B1), last) * dt)); B1.y -= GRAVITY * LIFT * o.mods.grav * dt
    const s = len(B1), l = s * dt
    if (s > 0.1 && m.g.ray(T, B2.x, B2.y, B2.z, B1.x / s, B1.y / s, B1.z / s, l)) return last || pct >= o.shatterAt && -dot(B1, T.n) > shatterSpeed(pct, o.shatterAt) ? 'shatter' : null
    mad(B2, B2, B1, dt)
    const x = B2.x - b.c.x, z = B2.z - b.c.z; if (x * x + z * z > b.r * b.r) return 'ring'; if (B2.y < b.lo) return 'ring'; if (B2.y > skyOver(m, o)) return 'sky'
  }
  return null
}
/** The height at which a body sent flying is gone: counted from where its flight began, and never above the map's own limit. */
export const skyOver = (m: Sim, f: Body) => Math.min(f.fromY + 42, m.data.blast.hi)

/** Takes a fighter out of play and says who earned it. The rules bring it back. */
export function fall(m: Sim, o: Body, how: 'ring' | 'abyss' | 'shatter' | 'sky' | 'broken') {
  if (!living(o)) return
  const by = o.byT < 9 && o.by >= 0 && o.by !== o.id ? m.f[o.by] : null, aid = o.aidT < 10 && o.aid >= 0 && o.aid !== o.by && o.aid !== o.id && m.f[o.aid].team !== o.team ? m.f[o.aid] : null
  const at = own(mid(P, o))
  if (by && hero(o)) {
    by.kos++; by.streak++
    if (hero(by)) { by.hp = Math.min(by.hp + 14, by.hpMax); if (by.hp > 0) { by.broken = false; by.x.over = 0 } by.energy = Math.min(by.energy + 35, 100); by.ult = Math.min(by.ult + 0.1 * by.mods.ult, 1); by.cd.q *= 0.5; by.cd.e *= 0.5; by.cd.alt *= 0.5; by.cd.shift = 0 }
  }
  o.falls++; pose(o, 'dead'); endAct(o); o.stun = 0; o.stop = 0; o.doom = 0; set(o.launch, 0, 0, 0); o.flying = false; o.hook = null; o.latched = false; o.carrying = ''
  tell(m, { k: 'ko', who: by?.id ?? -1, other: o.id, p: at, how })
  if (aid && hero(o)) { aid.assists++; if (hero(aid)) aid.ult = Math.min(aid.ult + 0.06 * aid.mods.ult, 1); tell(m, { k: 'assist', who: aid.id, other: o.id, p: at, mag: 1 }) }
}

/** The enemy of `f` best placed in front of it: within `reach`, inside a cone of cosine `cone` about `d`, and in the open. */
export function target(m: Sim, f: Body, d: V3, reach: number, cone: number, from?: V3): Body | null {
  let best: Body | null = null, top = -1e9; const p = from ?? mid(A, f), ax = p.x, ay = p.y, az = p.z
  for (const o of m.f) {
    if (o.team === f.team || !living(o) || o.safe > 0 || o.doom > 0) continue
    const x = o.p.x - ax, y = clamp(ay, o.p.y + 0.3, o.p.y + BODY[o.kind].h * 0.85) - ay, z = o.p.z - az, l = Math.sqrt(x * x + y * y + z * z) || 1e-6, gap = Math.max(l - BODY[o.kind].r, 0.1); if (gap > reach) continue
    const c = (x * d.x + y * d.y + z * d.z) / l; if (c < cone && gap > 0.6) continue
    const s = c * 2 - gap / reach; if (s > top && m.g.clear(ax, ay, az, o.p.x, o.p.y + BODY[o.kind].h * 0.6, o.p.z)) { top = s; best = o }
  }
  return best
}
/** For looking at only: while `on`, every melee blow leaves its reach here. The reader empties it. The match never reads it. */
export const trace = { on: false, list: [] as { x: number; y: number; z: number; r: number }[] }
/** Strikes once every enemy whose body lies within `reach` of `p` and inside the cone about `d`. `radial` throws outward from `p`. */
export function cleave(m: Sim, f: Body, p: V3, d: V3, reach: number, cone: number, h: Hit, radial = false): number {
  let n = 0; const dir = h.dir, ly = dir.y, lf = flen(dir); if (trace.on && trace.list.length < 64) trace.list.push({ x: p.x, y: p.y, z: p.z, r: reach })
  for (const o of m.f) {
    if (o.team === f.team || !living(o) || f.struck & (1 << o.idx)) continue
    const b = BODY[o.kind], x = o.p.x - p.x, y = clamp(p.y, o.p.y, o.p.y + b.h) - p.y, z = o.p.z - p.z, l = Math.sqrt(x * x + y * y + z * z), gap = l - b.r
    if (gap > reach || (gap > 0.5 && (x * d.x + y * d.y + z * d.z) / l < cone) || !m.g.clear(p.x, p.y, p.z, o.p.x, o.p.y + b.h * 0.6, o.p.z)) continue
    f.struck |= 1 << o.idx
    if (!radial && !h.far && clash(m, f, o)) { n++; continue }
    if (radial) { const k = flen(set(W2, x, 0, z)) || 1; h.dir = set(W2, x / k * lf, ly, z / k * lf) }
    strike(m, f, o, h); n++
  }
  h.dir = dir
  return n
}
const W2 = v3()
const FISTS: Act[] = ['basic', 'knee']
/** Two blows that meet face to face throw both back and harm neither. */
function clash(m: Sim, f: Body, o: Body) {
  if (!hero(o) || !hero(f) || !FISTS.includes(o.act) || !FISTS.includes(f.act) || o.kind === 'vane' || o.kind === 'sera' || o.stop > 0 || f.dir.x * o.dir.x + f.dir.z * o.dir.z > -0.5) return false
  if (Math.abs(o.actT - moveOf(o.kind, o.act, o.seq).w) > 2) return false
  f.stop = o.stop = 9; o.struck |= 1 << f.idx
  for (const q of [f, o]) { const s = q === f ? -1 : 1; set(q.v, f.dir.x * 9 * s, 3, f.dir.z * 9 * s); q.actT = moveOf(q.kind, q.act, q.seq).c; q.grounded = false; q.energy = Math.min(q.energy + 8, 100) }
  tell(m, { k: 'clash', who: f.id, other: o.id, p: { x: (f.p.x + o.p.x) / 2, y: f.p.y + 1.2, z: (f.p.z + o.p.z) / 2 }, mag: 1 })
  return true
}
/** A burst that throws everyone about `p` outward. */
export function wave(m: Sim, f: Body | null, team: number, p: V3, r: number, h: Hit, skip: Body | null = null, lift = 0.7) {
  for (const o of m.f) {
    if (o.team === team || !living(o) || o === skip) continue
    mid(P, o); const x = P.x - p.x, y = P.y - p.y, z = P.z - p.z; if (Math.sqrt(x * x + y * y + z * z) - BODY[o.kind].r > r) continue
    const k = Math.sqrt(x * x + z * z); h.dir = k < 0.2 ? set(W2, 0, 1, 0) : set(W2, x / k, lift, z / k); strike(m, f, o, h)
  }
}
