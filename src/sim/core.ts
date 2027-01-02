// What the sim keeps beyond the shared contract, and how a body comes to be.
import { BODY, WILD, type Act, type Element, type Ev, type Fighter, type Kind, type MapData, type Match, type Pad, type Proj, type Tier, type V3, type Zone } from '../core/types'
import type { Ground } from './ground'
import { put, set, v3 } from './vec'

/** What levels, relics and boons change about a body. */
export type Mods = { dmg: number; launch: number; guard: number; haste: number; mass: number; speed: number; air: number; slide: number; jump: number; grav: number; rail: number; dodges: number; extra: number; spike: number; shatterAt: number; wave: boolean; thorns: number; leech: number; techHeal: number; spikeSlow: boolean; vent: boolean; surge: number; ult: number; /** Slides that trip; a crouching fall that shakes the ground; a slow fall on a held jump; blows out of wind and wall; a dodge that readies arts; air blows that give the leap back. */ trip: boolean; quake: boolean; drift: boolean; gust: boolean; slip: boolean; skip: boolean }
export const plain = (): Mods => ({ dmg: 1, launch: 1, guard: 1, haste: 1, mass: 0, speed: 1, air: 1, slide: 1, jump: 1, grav: 1, rail: 1, dodges: 1, extra: 0, spike: 1, shatterAt: 112, wave: false, thorns: 0, leech: 0, techHeal: 0, spikeSlow: false, vent: false, surge: 0, ult: 1, trip: false, quake: false, drift: false, gust: false, slip: false, skip: false })

/** A fighter with the sim's private clocks. Ticks unless it says otherwise. */
export interface Body extends Fighter {
  mods: Mods; boon: Partial<Mods> | null
  want: number; wantT: number; press: number; coyote: number; jumpT: number; cut: boolean; jumps: number; dodges: number; hops: number
  /** What is left of her silks, 0..1. */ glide: number
  /** Sent by a blow and not yet its own. */ flying: boolean; spiked: boolean
  launch: V3; cling: number; wall: V3; wallV: V3; wallT: number; tech: number; landT: number; chainT: number; airT: number; foot: number; age: number
  /** The kit moves the body this tick. */ drive: boolean
  from: V3; power: number; done: number; struck: number; landed: number
  hookLen: number; hookWho: number; latched: boolean
  by: number; byT: number; byWhat: Act; aid: number; aidT: number; shatterAt: number; comboT: number; stale: number[]
  rail: number; railS: number; railDir: number
  /** Seconds. */ railCd: number; dashCd: number; ventCd: number; slideCd: number; hurtT: number
  /** Where it last stood, and whether a second wind is left to bring it back there. */ home: V3; wind: boolean; fromY: number
  /** Ticks until a broken body that took the last blow is gone. */ doom: number
  surf: number; idx: number
}
/** Who it was, how it bounces, and who it has already touched. */
export type Shot = Proj & { mask: number; bounce: number; to: V3; what: Act; hits: number; el: Element }
export type Field = Zone & { mask: number; step: number }
export interface Sim extends Match { f: Body[]; proj: Shot[]; zones: Field[]; g: Ground; data: MapData; rnd: number; nextId: number; slowT: number; rules: any; minds: any[] }

export const hero = (f: Fighter) => f.kind !== 'golem' && f.kind !== 'titan'
export const living = (f: Fighter) => f.stance !== 'dead'
/** Percent in the old sense: how badly a body is shaken, 0 fresh, 150 broken, and on up. */
export const shaken = (f: Fighter) => (1 - f.hp / f.hpMax) * 150 + f.x.over
export const midY = (f: Fighter) => f.p.y + BODY[f.kind].h * 0.5
export const mid = (o: V3, f: Fighter) => set(o, f.p.x, f.p.y + BODY[f.kind].h * 0.5, f.p.z)
export const weight = (f: Body) => Math.max(BODY[f.kind].mass + f.mods.mass, 0.5)
/** Able to act. */
export const able = (f: Body) => f.stun === 0 && f.stop === 0 && f.stance !== 'dead' && f.stance !== 'stun' && f.stance !== 'held'
export const tell = (m: Match, e: Ev) => { m.events.push(e) }
/** Mulberry32: the only chance in the game. */
export const rand = (m: Sim) => { let t = (m.rnd = (m.rnd + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const pick = (m: Sim, n: number) => Math.min(Math.floor(rand(m) * n), n - 1)
export const range = (m: Sim, a: number, b: number) => a + (b - a) * rand(m)
export const pose = (f: Body, s: Fighter['stance']) => { if (f.stance !== s) { f.stance = s; f.stanceT = 0 } }
/** What touching ground or a good recovery gives back. */
/** What is left of a lift an art gives, for every one since it last stood, hung on a rail or was struck: whole, half, next to nothing. Nobody climbs into the sky for good. */
export const hoist = (f: Body) => { const k = f.x.lifts > 1 ? 0.2 : f.x.lifts ? 0.7 : 1; if (!f.grounded) f.x.lifts++; return k }
export const refresh = (f: Body) => { f.jumps = 1 + f.mods.extra; f.dodges = f.mods.dodges; f.hops = 0; f.glide = 1; f.wind = true }
export const endAct = (f: Body) => { if (f.act === 'basic' || f.act === 'knee') f.chainT = 0; f.act = ''; f.actT = 0; f.landed = 0 }

/** How much each can take. The bar shows a share of it, and launches go by that share. */
export const VIGOUR: Partial<Record<Kind, number>> = { wren: 78, vane: 113, bastion: 220, sera: 98, kael: 164 }
const cds = () => ({ q: 0, e: 0, r: 0, shift: 0, alt: 0, relic: 0 })
export function makeBody(id: number, kind: Kind, team: number, name: string, bot: boolean, tier: Tier, hp = VIGOUR[kind] ?? 100): Body {
  return {
    id, kind, team, bot, tier, name, p: v3(), v: v3(), yaw: 0, aim: v3(0, 0, 1), at: v3(0, 0, 20), stance: 'ground', stanceT: 0, grounded: false, n: v3(0, 1, 0), hp, hpMax: hp, broken: false, energy: 100,
    act: '', actT: 0, seq: 0, dir: v3(0, 0, 1), cd: cds(), cdMax: cds(), ult: 0, stop: 0, stun: 0, mag: 0, combo: 0, level: 1, xp: 0, relics: [], shards: 0, hook: null, carrying: '',
    kos: 0, falls: 0, assists: 0, rescues: 0, dealt: 0, streak: 0, score: 0, backT: 0, safe: 0, offer: null,
    x: { charge: 0, stacks: 0, chill: 0, frozen: -5, slow: 0, haste: 0, armor: 0, heavy: 0, over: 0, arcs: 0, hot: 0, run: 0, light: 0, rush: 0, gust: 0, trip: 0, lifts: 0, pinX: 0, pinY: 0, pinZ: 0, pinT: 0 },
    mods: plain(), boon: null, want: 0, wantT: 99, press: 99, coyote: 0, jumpT: 99, cut: false, jumps: 1, dodges: 1, hops: 0, glide: 1, flying: false, spiked: false,
    launch: v3(), cling: 0, wall: v3(), wallV: v3(), wallT: 99, tech: 99, landT: 99, chainT: 99, airT: 0, foot: 0, age: 0, drive: false, from: v3(), power: 0, done: 0, struck: 0, landed: 0,
    hookLen: 0, hookWho: -1, latched: false, by: -1, byT: 99, byWhat: '', aid: -1, aidT: 99, shatterAt: 112, comboT: 9, stale: new Array(20).fill(0), rail: 0, railS: 0, railDir: 1,
    railCd: 0, dashCd: 0, ventCd: 0, slideCd: 0, hurtT: 99, home: v3(), wind: true, fromY: 0, doom: 0, surf: 1, idx: id,
  }
}
/** Puts a body into the world whole. Level, relics, record and R are kept. */
export function revive(m: Sim, f: Body, p: V3, yaw: number) {
  put(f.p, p); set(f.v, 0, 0, 0); set(f.launch, 0, 0, 0); f.yaw = yaw; set(f.aim, Math.sin(yaw), 0, Math.cos(yaw)); set(f.at, p.x + f.aim.x * 20, p.y + 1, p.z + f.aim.z * 20); put(f.dir, f.aim); put(f.home, p)
  f.stance = 'ground'; f.stanceT = 0; f.grounded = false; f.hp = f.hpMax; f.broken = false; f.energy = 100; endAct(f); f.seq = 0; f.stop = 0; f.stun = 0; f.mag = 0; f.combo = 0; f.hook = null; f.hookWho = -1; f.latched = false; f.carrying = ''; f.streak = 0; f.backT = 0
  f.safe = hero(f) ? 120 : 0; f.want = 0; f.wantT = 99; f.press = 99; f.coyote = 0; f.jumpT = 99; f.cut = false; f.flying = false; f.spiked = false; f.cling = 0; f.wallT = 99; f.tech = 99; f.landT = 99; f.chainT = 99; f.airT = 0; f.drive = false; f.by = -1; f.byT = 99; f.aid = -1; f.aidT = 99
  f.comboT = 9; f.stale.fill(0); f.railCd = f.dashCd = f.ventCd = f.slideCd = 0; f.hurtT = 99; f.doom = 0; f.age = 0; f.n.x = 0; f.n.y = 1; f.n.z = 0
  const x = f.x; x.charge = x.stacks = x.chill = x.slow = x.haste = x.armor = x.heavy = x.over = x.arcs = x.hot = x.rush = x.gust = x.trip = x.lifts = 0; x.frozen = -5
  const pad = m.pads[f.idx]; if (pad) { put(pad.aim, f.aim); put(pad.at, f.at) } // until someone thinks for it, it looks where the map says: at the fight
  refresh(f); tell(m, { k: 'spawn', who: f.id, p: { ...f.p }, mag: 0 })
}
export const idle = (): Pad => ({ go: v3(), aim: v3(0, 0, 1), at: v3(0, 0, 20), held: 0, hit: 0 })
