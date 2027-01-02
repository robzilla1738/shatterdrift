import { describe, expect, test } from 'vitest'
import { POINTS, WAR, createMatch, tickMatch, type Sim } from '../src/sim'
import { PULL, RISE, TANDEM, fall, grit, strike } from '../src/sim/blows'
import { tactics } from '../src/sim/bots_fight'
import type { Mind } from '../src/sim/bots'
import { B, MAP, go, hurt, lab, look, lookAt, place, press, run, wear } from './lab'
const blow = { dmg: 12, base: 6, scale: 0.8, dir: { x: 0, y: 0.4, z: 1 }, what: 'basic' as const, el: 'stone' as const }

describe('a fight can be read', () => {
  test('harm that comes all at once bites less, and the memory of it fades', () => {
    expect(grit(0)).toBe(1); expect(grit(0.2)).toBe(1); expect(grit(1)).toBeCloseTo(0.25)
    // Three against one, each landing a fresh blow every third of a second: nobody is gone in five seconds, and nobody lasts for ever.
    const m = lab('kael', 'wren'), o = m.f[1]; o.hp = o.hpMax; let t = 0; while (o.hp > 0 && t < 1800) { if (t % 20 === 0) { o.comboT = 9; o.combo = 0; m.f[0].stale.fill(0); o.p.x = 0; o.p.z = 2; o.p.y = 0; o.safe = 0; strike(m, m.f[0], o, { ...blow, dmg: 7 }) } tickMatch(m); t++ }
    expect(t / 60).toBeGreaterThan(4.5); expect(t / 60).toBeLessThan(12); const r = o.x.rush; o.safe = 999; run(m, 60 * 8); expect(o.x.rush).toBeLessThan(r * 0.4)
  })
  test('grit never softens the throw', () => { const go2 = (rush: number) => { const m = lab(); hurt(m.f[1], 90); m.f[1].x.rush = rush; return strike(m, m.f[0], m.f[1], { ...blow, dmg: 0, base: 9, scale: 9 }) }; expect(go2(0.9)).toBeCloseTo(go2(0), 5) })
  test('a great blow throws out over the land, whichever way the fist went; a small one may still pop straight up', () => {
    const m = lab(); hurt(m.f[1], 150); const mag = strike(m, m.f[0], m.f[1], { ...blow, base: 20, scale: 9, dir: { x: 0, y: 1, z: 0 } }); expect(mag).toBeGreaterThan(30); const l = m.f[1].launch; expect(l.y).toBeCloseTo(RISE, 3); expect(l.z).toBeGreaterThan(0)
    const n = lab(); strike(n, n.f[0], n.f[1], { ...blow, base: 10, scale: 0, dir: { x: 0, y: 1, z: 0 } }); expect(n.f[1].launch.x).toBeCloseTo(0); expect(n.f[1].launch.z).toBeCloseTo(0)
  })
  test('a dodge clean through a blow is paid for in energy', () => { const m = lab(); m.f[0].energy = 40; press(m, 0, B.DODGE); run(m, 4); expect(m.f[0].act).toBe('dodge'); const e0 = m.f[0].energy; expect(strike(m, m.f[1], m.f[0], blow)).toBe(0); expect(m.events.some((e) => e.k === 'slip' && e.who === 0)).toBe(true); expect(m.f[0].energy).toBeCloseTo(e0 + 12); strike(m, m.f[1], m.f[0], blow); expect(m.f[0].energy).toBeCloseTo(e0 + 12) })
  test('whoever set it up is thanked with a share of the great art', () => { const m = lab('kael', 'kael', 2), [a, b] = [m.f[0], m.f[1]], o = m.f[2]; strike(m, b, o, { ...blow, dmg: 1 }); strike(m, a, o, { ...blow, dmg: 1 }); b.ult = 0.2; fall(m, o, 'ring'); expect(a.kos).toBe(1); expect(b.assists).toBe(1); expect(b.ult).toBeCloseTo(0.26) })
})
describe('together', () => {
  test('a foe set up by a friend flies further, and both are told; alone it does not', () => {
    const go2 = (friend: boolean) => { const m = lab('kael', 'kael', 2), o = m.f[2]; hurt(o, 100); strike(m, friend ? m.f[1] : m.f[0], o, { ...blow, dmg: 0, base: 1, scale: 0, what: 'q' }); o.stop = 0; const mag = strike(m, m.f[0], o, { ...blow, dmg: 0, base: 16, scale: 4 }); return [mag, m.events.filter((e) => e.k === 'tandem').length] as const }
    const a = go2(true), b = go2(false); expect(a[0] / b[0]).toBeCloseTo(TANDEM, 2); expect(a[1]).toBe(1); expect(b[1]).toBe(0)
  })
  test('gentle minds pull their punches against a person, fierce ones do not, and never against one another', () => { const took = (tier: 0 | 1 | 2, bot: boolean) => { const m = lab(); m.f[0].bot = true; m.f[0].tier = tier; m.f[1].bot = bot; strike(m, m.f[0], m.f[1], blow); return 100 - m.f[1].hp }; expect(took(0, false) / took(0, true)).toBeCloseTo(PULL[0]); expect(took(1, false)).toBeLessThan(took(2, false)); expect(took(2, false)).toBeCloseTo(took(2, true)) })
  test('the ice is not cut short by a strike that was held all along', () => { const m = lab('wren'); place(m, 1, 30, 0, 30); m.pads[0].held = B.ATTACK; run(m, 20, () => { m.pads[0].held = B.ATTACK }); m.pads[0].hit = B.SHIFT; run(m, 25, () => { m.pads[0].held = B.ATTACK | B.SHIFT }); expect(m.f[0].act).toBe('shift'); expect(m.f[0].actT).toBeGreaterThan(18) })
})
describe('the sky is no place to live', () => {
  for (const kind of ['sera', 'wren', 'vane', 'kael', 'bastion'] as const) test(`${kind}: lifting herself again and again brings her down in the end`, () => {
    const m = lab(kind), f = m.f[0]; place(m, 0, 0, 8, 0); let high = 0, t = 0
    for (; t < 60 * 30 && f.stance !== 'dead' && !f.grounded; t++) { f.energy = 100; for (const k of ['e', 'shift'] as const) f.cd[k] = Math.min(f.cd[k], 3); m.pads[0].aim = { x: 0, y: 0.9, z: 0.1 }; m.pads[0].hit = t % 90 === 0 ? B.E : t % 90 === 45 ? B.SHIFT : t % 90 === 70 ? B.JUMP : 0; m.pads[0].held = m.pads[0].hit || B.JUMP; tickMatch(m); high = Math.max(high, f.p.y) }
    expect(high).toBeLessThan(45); expect(t).toBeLessThan(60 * 30)
  })
})
describe('a match stays open', () => {
  test('a knock-out pays the side that is behind more, and never the side that leads', () => {
    const pays = (ours: number, theirs: number) => { const m = createMatch({ mode: 'war', map: MAP, size: 1, hero: 'kael', tier: 0, seed: 1 }) as Sim; while (m.phase === 'count') tickMatch(m); m.score[0] = ours; m.score[1] = theirs; const o = m.f[1]; o.by = 0; o.byT = 0; o.safe = 0; o.p.x = 300; tickMatch(m); expect(o.stance).toBe('dead'); return m.score[0] - ours }
    expect(pays(200, 200)).toBe(POINTS.ko); expect(pays(400, 200)).toBe(POINTS.ko); expect(pays(150, 300)).toBe(POINTS.ko + POINTS.bounty)
  })
})
describe('relics ask for a new habit', () => {
  test('greaves: a slide trips whoever it meets', () => { const m = lab(); wear(m, 0, 'greaves'); place(m, 0, 0, 0, -8); place(m, 1, 0, 0, 0, Math.PI); go(m, 0, 0, 1); m.f[0].v.z = 14; const e = run(m, 50, () => { m.pads[0].held = B.CROUCH; go(m, 0, 0, 1) }); expect(e.filter((x) => x.k === 'hit' && x.who === 0).length).toBe(1) })
  test('lead core: a crouching fall throws those near it, a plain landing does not', () => { const fallTo = (low: boolean) => { const m = lab(); wear(m, 0, 'leadcore'); place(m, 0, 0, 9, 0); place(m, 1, 2.5, 0, 0); return run(m, 90, () => { m.pads[0].held = low ? B.CROUCH : 0 }).filter((x) => x.k === 'hit').length }; expect(fallTo(true)).toBe(1); expect(fallTo(false)).toBe(0) })
  test('feather: a held jump falls slowly', () => { const m = lab(); wear(m, 0, 'feather'); place(m, 0, 0, 20, 0); m.f[0].jumpT = 99; run(m, 60, () => { m.pads[0].held = B.JUMP }); expect(m.f[0].v.y).toBeGreaterThan(-5) })
  test('sash: the first blow out of the wind throws harder, the second as ever', () => { const m = lab(); wear(m, 0, 'sash'); const a = strike(m, m.f[0], m.f[1], { ...blow, dmg: 0 }), n = lab(); wear(n, 0, 'sash'); n.f[0].x.gust = 2; const b = strike(n, n.f[0], n.f[1], { ...blow, dmg: 0 }); expect(b / a).toBeCloseTo(1.3, 1); expect(n.f[0].x.gust).toBe(0) })
  test('cloak: slipping a blow readies every art', () => { const m = lab(); wear(m, 0, 'cloak'); m.f[0].cd.q = 5; press(m, 0, B.DODGE); run(m, 4); const q = m.f[0].cd.q; strike(m, m.f[1], m.f[0], blow); expect(m.f[0].cd.q).toBeCloseTo(q - 2.5) })
  test('anklets: a blow landed in the air gives the leap back', () => { const m = lab(); wear(m, 0, 'anklets'); place(m, 0, 0, 2, 0); m.f[0].jumps = 0; m.f[0].dodges = 0; strike(m, m.f[0], m.f[1], blow); expect(m.f[0].jumps).toBe(1); expect(m.f[0].dodges).toBe(1) })
  test('meteor crown: the ground bursts where a driven foe lands', () => { const burst = (on: boolean) => { const m = lab('kael', 'kael', 2); if (on) wear(m, 0, 'crown'); const o = m.f[2]; place(m, 2, 0, 5, 0); place(m, 3, 2.5, 0, 0); o.grounded = false; strike(m, m.f[0], o, { ...blow, base: 30, scale: 0, dir: { x: 0, y: -1, z: 0 }, spike: true }); return run(m, 60).filter((x) => x.k === 'hit' && x.other === 3).length }; expect(burst(true)).toBe(1); expect(burst(false)).toBe(0) })
})
describe('friends and time', () => {
  test('a friend leaves a ripe foe to the person beside it, but not for ever', () => {
    const m = createMatch({ mode: 'war', map: MAP, size: 2, hero: 'wren', tier: 2, seed: 4, squad: [['kael'], ['bastion', 'sera']] }) as Sim; run(m, 310); const f = m.f[1], o = m.f[2], w = m.minds[1] as Mind, set = () => { place(m, 0, 0, 0, -4); place(m, 1, 1.5, 0, 0); place(m, 2, 0, 0, 1.5, Math.PI); place(m, 3, 60, 0, 60); f.safe = o.safe = 0; w.easy = false; hurt(o, 150) }; set(); run(m, 25, set); lookAt(m, 0, 2)
    w.gift = 0; tactics(m, f, w); expect(w.foe).toBe(2); expect(w.fire).toBe(false); w.gift = 200; tactics(m, f, w); expect(w.fire).toBe(true); m.f[0].p.x = 50; w.gift = 0; tactics(m, f, w); expect(w.fire).toBe(true)
  })
  test('the ice slide finds legs a little off its line', () => { const m = lab('wren'); place(m, 1, 1.8, 0, 3, Math.PI); look(m, 0, { x: 0, y: 1, z: 20 }); go(m, 0, 0, 1); press(m, 0, B.SHIFT, B.SHIFT); const e = run(m, 45, () => { m.pads[0].held = B.SHIFT; go(m, 0, 0, 1) }); expect(e.some((x) => x.k === 'hit' && x.what === 'shift')).toBe(true) })
  test('something new at least every seventy-five seconds of the thirty minutes, from the first', () => { const at = [0, 120, 600, 630, 1200, 1230, 1410, 1620, 1800, ...WAR.map((b) => b.at)].sort((a, b) => a - b); for (let k = 1; k < at.length; k++) if (at[k - 1] !== 1260) expect(at[k] - at[k - 1]).toBeLessThanOrEqual(75) }) // The Titan fills 1260 to 1410 by itself.
})
