// The contract every module shares. Metres, seconds, radians, +Y up; yaw 0 looks down +Z and turns toward +X. A body's place is the soles of its feet.
// The sim (src/sim) owns Match and is the only writer; it is deterministic at 60 Hz. Everything else reads it and listens to `events`.
import type { BufferGeometry, Camera, Object3D } from 'three/webgpu'
export type V3 = { x: number; y: number; z: number }
export const TICK = 1 / 60

export const KINDS = ['wren', 'vane', 'bastion', 'sera', 'kael', 'golem', 'titan'] as const
export type Kind = (typeof KINDS)[number]
export type Hero = 'wren' | 'vane' | 'bastion' | 'sera' | 'kael'
export const HEROES: Hero[] = ['wren', 'vane', 'bastion', 'sera', 'kael']
/** Radius, height and mass of each body. */
export const BODY: Record<Kind, { r: number; h: number; mass: number }> = {
  wren: { r: 0.42, h: 1.78, mass: 1.05 }, vane: { r: 0.42, h: 1.82, mass: 0.9 }, bastion: { r: 0.72, h: 2.45, mass: 1.35 }, sera: { r: 0.4, h: 1.76, mass: 0.95 },
  kael: { r: 0.46, h: 1.9, mass: 1.08 }, golem: { r: 1.05, h: 3.1, mass: 3 }, titan: { r: 2.6, h: 8.4, mass: 30 },
}
export type MapId = 'crest' | 'hollow' | 'range'
export type ModeId = 'war' | 'range'
export type Tier = 0 | 1 | 2
/** Team 0 is always yours. WILD creatures are nobody's friend. */
export const WILD = 15
export const NOBODY = -1

// Bits of Pad.held / Pad.hit.
export const B = { ATTACK: 1, Q: 2, E: 4, R: 8, SHIFT: 16, ALT: 32, JUMP: 64, CROUCH: 128, USE: 256, RELIC: 512, DODGE: 1024 } as const
/** One player's wishes for a tick: `go` over the ground in world space (length 0..1), `aim` a unit vector through the crosshair, `at` the point under it. */
export type Pad = { go: V3; aim: V3; at: V3; held: number; hit: number }

export type Act = '' | 'basic' | 'alt' | 'q' | 'e' | 'r' | 'shift' | 'dodge' | 'mantle' | 'riposte' | 'knee' | 'tech' | 'slam' | 'sweep' | 'roar' | 'beam'
export type Stance = 'ground' | 'air' | 'slide' | 'crouch' | 'tumble' | 'stun' | 'rail' | 'grapple' | 'glide' | 'held' | 'dead'
export type Fighter = {
  id: number; kind: Kind; team: number; bot: boolean; tier: Tier; name: string
  p: V3; v: V3; yaw: number; aim: V3; at: V3
  stance: Stance; stanceT: number; grounded: boolean; n: V3
  /** Vitality 0..100 shown as the green bar. Every blow throws harder the lower it is; at 0 the body is `broken`: the next heavy blow is the last. */
  hp: number; hpMax: number; broken: boolean
  /** 0..100, the blue bar: spent by abilities, regained by landing blows and with time. */
  energy: number
  /** `stanceT`, `actT`, `stop` (frozen by a blow), `stun` and `safe` count ticks; `backT` and `cd` are seconds. */
  act: Act; /** Ticks into the act. */ actT: number; /** Which blow of a chain. */ seq: number; dir: V3
  /** Seconds left and full length, per ability. */
  cd: { q: number; e: number; r: number; shift: number; alt: number; relic: number }; cdMax: { q: number; e: number; r: number; shift: number; alt: number; relic: number }
  /** R fills by fighting, 0..1. */
  ult: number
  stop: number; stun: number; mag: number; combo: number
  level: number; xp: number; relics: string[]; shards: number
  hook: V3 | null; carrying: string
  kos: number; falls: number; assists: number; rescues: number; dealt: number; streak: number; score: number
  backT: number; safe: number
  /** Relics laid out to choose from: answer with `chooseRelic`; after `t` seconds one is taken for you. */
  offer?: { tier: number; ids: string[]; t: number } | null
  /** Free numbers a kit keeps (charge, stacks ...). */
  x: Record<string, number>
}
export const alive = (f: Fighter) => f.stance !== 'dead'

/** A thing in the air or on the ground; `kind` names it, e.g. 'bolt', 'shard', 'boulder', 'wall', 'dome', 'orb', 'updraft', 'tell'. */
export type Proj = { id: number; kind: string; who: number; team: number; p: V3; v: V3; r: number; t: number; life: number; power: number; dead: boolean }
export type Zone = { id: number; kind: string; who: number; team: number; p: V3; r: number; dir: V3; t: number; life: number; power: number }

/** What just happened this tick. */
export type Ev =
  | { k: 'hit'; who: number; other: number; p: V3; d: V3; mag: number; dmg: number; what: Act; el: Element }
  | { k: 'ko'; who: number; other: number; p: V3; how: 'ring' | 'abyss' | 'shatter' | 'sky' | 'broken' }
  /** `cast` begins an act, `fire` is the tick it strikes or lets go; `to` is where a ray ended, `power` how charged it was (0..3). */
  | { k: 'cast' | 'fire'; who: number; what: Act; seq: number; p: V3; d: V3; to?: V3; power?: number }
  | { k: 'wall' | 'shatter' | 'tech' | 'bounce'; who: number; p: V3; d: V3; mag: number }
  | { k: 'jump' | 'airjump' | 'walljump' | 'land' | 'slide' | 'dodge' | 'mantle' | 'step' | 'glide' | 'spawn' | 'parry' | 'deflect' | 'rescue' | 'level' | 'relic' | 'heal' | 'slip' | 'geyser' | 'hook' | 'break'; who: number; p: V3; mag: number; other?: number }
  /** `slip` (above): a dodge went clean through a blow of `other`. `brink`: this blow will very likely be the end of `other`, by `how`. `spike`: driven down in the air. `assist`: who helped. `dry`: a button pressed with nothing behind it (`mag` 0 cooling, 1 no energy). `catch`: a hand, eye or hook took hold. `gem`: picked up a shard. */
  | { k: 'brink'; who: number; other: number; p: V3; d: V3; how: 'ring' | 'abyss' | 'shatter' | 'sky' | 'broken' }
  /** `clash`: two blows met and threw both back. */
  /** `tandem`: `who` sent a foe flying that a friend, `other`, had just set up. */
  | { k: 'spike' | 'tandem' | 'assist' | 'catch' | 'clash' | 'freeze'; who: number; other: number; p: V3; mag: number }
  | { k: 'dry' | 'gem' | 'rail' | 'railOff' | 'mend'; who: number; p: V3; mag: number; what?: Act }
  | { k: 'zone' | 'zoneEnd' | 'projEnd'; id: number; kind: string; who: number; p: V3 }
  | { k: 'match'; what: MatchEv; team: number; x: number; p?: V3 }
export type MatchEv = 'count' | 'go' | 'act' | 'goalOpen' | 'goalTaken' | 'goalContested' | 'campDown' | 'titanWakes' | 'titanFalls' | 'cliffBreaks' | 'surge' | 'lead' | 'minute' | 'overtime' | 'end' | 'multiKo' | 'shutdown' | 'firstKo'
  /** `goalClosed`: a Crown or shrine sleeps again. `kindle`: a well burns and pays thrice for `x` seconds. `elder`: a great golem rises at `p`. `boon`: a squad is blessed, `x` indexes BOONS. `weather`: the sky takes a hand, `x` indexes SKIES, or -1 when it lets go. `titanWakes`: `x` how often it has risen. `titanCracks`: a third of it is gone, `team` is paid, `x` the stage it enters (2 or 3). `titanLeaves`: its service is over. `cliffBreaks` comes twice: `x` 1 when it cracks, 0 when it falls. */
  | 'goalClosed' | 'kindle' | 'elder' | 'boon' | 'weather' | 'titanLeaves' | 'titanCracks'
/** What a shrine gives a squad for a while, and what the sky may do to everyone. */
export const BOONS = ['stone', 'wind', 'storm', 'tide'] as const
export const SKIES = ['gale', 'storm', 'moontide'] as const
export type Element = 'stone' | 'ice' | 'bolt' | 'aether' | 'wind' | 'water' | 'fire' | 'steel' | 'void'

/** A place worth fighting over, as the rules see it. */
export type Goal = { id: string; kind: 'well' | 'crown' | 'shrine' | 'camp' | 'anvil' | 'titan'; p: V3; r: number; team: number; /** -1..1 toward team 1..0 */ hold: number; open: boolean; t: number; value: number }
export type Match = {
  mode: ModeId; map: MapId; size: 1 | 2 | 3; seed: number; tick: number; t: number
  /** Seconds left of the thirty minutes; counts down after the opening count. */
  clock: number; phase: 'count' | 'play' | 'overtime' | 'over'; act: 1 | 2 | 3; score: [number, number]; winner: number
  f: Fighter[]; pads: Pad[]; proj: Proj[]; zones: Zone[]; goals: Goal[]; events: Ev[]
  /** Time runs this fast (slow motion below 1). */
  pace: number; you: number
  /** Each side's blessing now and its seconds left; the weather at work, its heading and seconds left. */
  boons?: [{ id: (typeof BOONS)[number]; t: number } | null, { id: (typeof BOONS)[number]; t: number } | null]
  weather?: { kind: (typeof SKIES)[number]; dir: V3; t: number } | null
  /** The next thing to happen and the seconds until it does, for the interface. */
  next?: { what: 'kindle' | 'elder' | 'crown' | 'shrine' | 'weather' | 'titan' | 'cliff' | 'surge' | 'act' | 'relic'; t: number; p?: V3 } | null
}

/** What a map hands over. `goals`: three wells; three to five places of kind 'crown', used in turn; two or more of kind 'shrine'; one 'titan', where it wakes (flat, wide, near the middle). What is missing the rules place on `nav` themselves. The sim needs `ground`, `spots` and limits; the renderer needs `build`. */
export type Rail = { pts: V3[] }
export type MapData = {
  id: MapId; name: string; sky: string
  /** Solid triangles, world space, indexed, low detail; `surf` per triangle: 0 grass 1 stone 2 wood 3 crystal 4 water-shallow. */
  ground: BufferGeometry; surf: Uint8Array
  spawns: { team: number; p: V3; yaw: number }[]; goals: Omit<Goal, 'team' | 'hold' | 'open' | 't'>[]; camps: { p: V3; yaw: number; n: number }[]
  rails: Rail[]; geysers: { p: V3; v: V3; r: number }[]
  /** Past these a body is gone. */
  blast: { c: V3; r: number; lo: number; hi: number }
  /** Waypoints for bots and the links between them. */
  nav: { p: V3; to: number[] }[]
  /** Pieces of cliff that fall away in act 3: triangles [from, to) of ground and the scene node that goes with them. `at` is the match clock, in seconds left, at which it falls (between 600 and 0; anything else lets the rules choose). It cracks twelve seconds before: see 'cliffBreaks'. */
  breaks: { id: string; tris: [number, number]; at: number; p: V3 }[]
}
/** A view of a map: added to the scene once, then updated each frame. */
export type MapView = { root: Object3D; /** `cam`: the camera about to draw, for leaving out what it cannot see (else the engine's last one is used). */ update(t: number, dt: number, eye: V3, m: Match | null, cam?: Camera): void; dispose(): void }
export type Quality = 'low' | 'medium' | 'high' | 'ultra'
