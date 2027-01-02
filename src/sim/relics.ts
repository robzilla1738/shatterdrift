// Twelve relics, four to a tier. Each changes how a body moves or how a blow sends it, never a plain number on a sheet.
import type { Element } from '../core/types'
import { type Body, type Sim, pick, plain, rand, tell } from './core'
import { moveOf } from './moves'
export type Relic = { id: string; name: string; text: string; tier: 1 | 2 | 3; el: Element }
const R = (id: string, tier: 1 | 2 | 3, el: Element, name: string, text: string): Relic => ({ id, name, text, tier, el })
export const RELICS: Relic[] = [
  R('greaves', 1, 'bolt', 'Quicksilver Greaves', 'Slides run a fifth faster, and the second jump climbs higher.'),
  R('leadcore', 1, 'steel', 'Titan-Lead Core', 'Much heavier: you are thrown less far, and steer a little less in the air.'),
  R('sash', 1, 'wind', 'Windrunner Sash', 'Ride the wind-rails faster and carve harder through the air.'),
  R('feather', 1, 'wind', 'Feather Ballast', 'The ground pulls a fifth less.'),
  R('prism', 2, 'stone', 'Shatterprism Gauntlet', 'Your victims shatter on stone far sooner, and every hard slam bursts outward.'),
  R('cloak', 2, 'wind', 'Gale-Rebound Cloak', 'A second air dodge. Catching yourself on a wall mends a sixth of you.'),
  R('mantle', 2, 'steel', 'Recoil Mantle', 'Whoever strikes you up close is thrown back by part of their own blow.'),
  R('anklets', 2, 'aether', 'Twin-Star Anklets', 'A third jump.'),
  R('crown', 3, 'fire', "Hunter's Meteor Crown", 'Blows that drive a foe down hit a quarter harder, and time slows for the clean ones.'),
  R('zeropoint', 3, 'void', 'Zero-Point Discharge', 'Press relic: mend a third of yourself in a shockwave. 45 seconds.'),
  R('horizon', 3, 'void', 'Event Horizon Knuckle', 'Your blows throw a tenth harder and draw life out of whoever they hit.'),
  R('engine', 3, 'bolt', 'Perpetual Engine', 'The faster you move, the faster your arts return.'),
]
export const relicOf = (id: string) => RELICS.find((r) => r.id === id)!
export const MAX_LEVEL = 10
export const xpNeed = (level: number) => 110 + 58 * level

/** Works out what level, relics and boons make of a body. Call after changing any of them. */
export function refit(f: Body) {
  const l = Math.min(f.level - 1, MAX_LEVEL - 1), q = (f.mods = { ...plain(), dmg: 1 + 0.018 * l, launch: 1 + 0.007 * l, haste: 1 - 0.022 * l, mass: 0.006 * l })
  for (const id of f.relics) switch (id) {
    case 'greaves': q.slide *= 1.22; q.jump *= 1.3; break
    case 'leadcore': q.mass += 0.22; q.air *= 0.92; break
    case 'sash': q.rail *= 1.3; q.air *= 1.22; break
    case 'feather': q.grav *= 0.82; break
    case 'prism': q.shatterAt = 95; q.wave = true; break
    case 'cloak': q.dodges = 2; q.techHeal = 0.16; break
    case 'mantle': q.thorns = 0.35; break
    case 'anklets': q.extra += 1; break
    case 'crown': q.spike *= 1.25; q.spikeSlow = true; break
    case 'zeropoint': q.vent = true; break
    case 'horizon': q.launch *= 1.1; q.leech = 0.16; break
    case 'engine': q.surge = 0.6; break
  }
  if (f.boon) for (const k in f.boon) { const v = (f.boon as any)[k]; (q as any)[k] = typeof v === 'number' ? (k === 'mass' || k === 'extra' || k === 'leech' || k === 'thorns' || k === 'techHeal' ? (q as any)[k] + v : (q as any)[k] * v) : v }
  if (f.x.light) q.grav *= 0.7
  for (const k of ['q', 'e', 'r', 'shift', 'alt'] as const) f.cdMax[k] = moveOf(f.kind, k).cd * q.haste
  f.cdMax.relic = 45
}
/** Gives a relic and tells everyone. */
export function giveRelic(m: Sim, f: Body, id: string) { if (!id || f.relics.includes(id)) return; f.relics.push(id); refit(f); tell(m, { k: 'relic', who: f.id, p: { ...f.p }, mag: relicOf(id).tier }) }
/** Lays three relics of a tier before a fighter. A bot takes one at once. */
export function offerRelics(m: Sim, f: Body, tier: number, t = 25) {
  const all = RELICS.filter((r) => r.tier === tier && !f.relics.includes(r.id)).map((r) => r.id); while (all.length > 3) all.splice(pick(m, all.length), 1)
  if (!all.length) return; if (f.bot) return giveRelic(m, f, all[Math.floor(rand(m) * all.length)]); f.offer = { tier, ids: all, t }
}
export function chooseRelicOf(m: Sim, f: Body, k: number) { const o = f.offer; if (!o) return; f.offer = null; giveRelic(m, f, o.ids[Math.min(Math.max(k, 0), o.ids.length - 1)]) }
