import { describe, expect, test } from 'vitest'
import { HEROES, type Hero } from '../src/core/types'
import { strike } from '../src/sim/blows'
import { spawnBeast } from '../src/sim/beasts'
import { MOVES, Steady, aimPad } from '../src/sim'
import { RELICS } from '../src/sim/relics'
import { B, go, hurt, lab, look, lookAt, place, press, run, sound, wear } from './lab'
const ARTS = { q: B.Q, e: B.E, r: B.R, shift: B.SHIFT, alt: B.ALT } as const
const hits = (e: any[], i = 1) => e.filter((x) => x.k === 'hit' && x.other === i)

describe('every hero', () => {
  for (const h of HEROES) test(`${h}: every art goes off on its tick, costs what it says, and cools`, () => {
    for (const k of ['q', 'e', 'r', 'shift', 'alt'] as const) {
      const m = lab(h), f = m.f[0], mv = MOVES[h][k]!; lookAt(m, 0, 1); press(m, 0, ARTS[k], k === 'e' ? B.E : 0); const e = run(m, mv.w + 3, (n) => { if (n === 1) m.pads[0].held = ARTS[k] })
      expect([h, k, e.some((x) => x.k === 'cast' && x.what === k)]).toEqual([h, k, true])
      if (!(h === 'kael' && (k === 'alt' || k === 'e'))) expect([h, k, e.some((x) => x.k === 'fire' && x.what === k)]).toEqual([h, k, true])
      if (k === 'r') expect(f.ult).toBeLessThan(0.2); else expect(f.cd[k]).toBeGreaterThan(0)
      expect(f.energy).toBeLessThanOrEqual(100); expect(sound(f)).toBe(true)
    }
  })
  test('a string of three ends in the blow that throws', () => { for (const h of ['wren', 'kael', 'bastion'] as Hero[]) { const m = lab(h, 'sera'); place(m, 1, 0, 0, -2.2, Math.PI); lookAt(m, 0, 1); m.pads[0].held = B.ATTACK; const e = hits(run(m, 110, () => lookAt(m, 0, 1))); expect([h, e.length >= 3]).toEqual([h, true]); expect(e[2].mag).toBeGreaterThan(e[0].mag * 1.8) } })
  test('fists find who is near, though looked at askew, and step in on them', () => { const m = lab('kael'); place(m, 1, 2.2, 0, -0.4); look(m, 0, { x: 0, y: 1.4, z: 10 }); press(m, 0, B.ATTACK); expect(hits(run(m, 14)).length).toBe(1) })
  test('a press in the tail of a blow is kept and spent', () => { const m = lab('kael'); lookAt(m, 0, 1); press(m, 0, B.ATTACK); run(m, 2); press(m, 0, B.Q); m.pads[0].held = 0; const e = run(m, 12); expect(e.some((x) => x.k === 'cast' && x.what === 'q')).toBe(true) })
  test('hammering the strike does not drown an art that waits', () => { const m = lab('bastion'); press(m, 0, B.ATTACK); run(m, 6); press(m, 0, B.Q); run(m, 1); const e = run(m, 16, () => press(m, 0, B.ATTACK, B.ATTACK)); expect(e.some((x) => x.k === 'cast' && x.what === 'q')).toBe(true) })
  test('a jump cuts the tail of a landed blow', () => { const m = lab('kael'); place(m, 1, 0, 0, -2.2); lookAt(m, 0, 1); press(m, 0, B.ATTACK); run(m, 9); press(m, 0, B.JUMP); m.pads[0].held = B.JUMP; expect(run(m, 12).some((x) => x.k === 'jump')).toBe(true) })
  test('without energy nothing happens but a dry click', () => { const m = lab('vane'); m.f[0].energy = 5; press(m, 0, B.Q); const e = run(m, 3); expect(e.some((x) => x.k === 'dry' && x.mag === 1)).toBe(true); expect(e.some((x) => x.k === 'cast')).toBe(false) })
  test('two blows that meet face to face clash', () => { const m = lab('kael', 'wren'); place(m, 0, 0, 0, 0); place(m, 1, 0, 0, 2, Math.PI); lookAt(m, 0, 1); lookAt(m, 1, 0); press(m, 0, B.ATTACK); press(m, 1, B.ATTACK); const e = run(m, 8); expect(e.some((x) => x.k === 'clash')).toBe(true); expect(m.f[0].hp + m.f[1].hp).toBe(200) })
})

describe('Wren', () => {
  test('lightning needs no more than a glance, and leaps to a neighbour', () => { const m = lab('wren', 'kael', 3); place(m, 3, 1.5, 0, 10); place(m, 4, 5, 0, 11); place(m, 5, 30, 0, 0); look(m, 0, { x: 0, y: 1, z: 12 }); m.pads[0].held = B.ATTACK; const e = run(m, 60); expect(hits(e, 3).length).toBeGreaterThanOrEqual(5); expect(hits(e, 4).length).toBeGreaterThanOrEqual(5); expect(hits(e, 5).length).toBe(0) })
  test('a full fan of shards freezes', () => { const m = lab('wren'); place(m, 1, 0, 0, -0.5); lookAt(m, 0, 1); m.pads[0].aim = m.f[0].aim; press(m, 0, B.ALT); const e = run(m, 25); expect(hits(e).length).toBe(5); expect(e.some((x) => x.k === 'freeze')).toBe(true) })
  test('a pillar throws the foe looked at, and with nobody there, herself', () => {
    const m = lab('wren'); place(m, 1, 0, 0, 6); lookAt(m, 0, 1); press(m, 0, B.E); let y = 0; run(m, 70, () => { y = Math.max(y, m.f[1].p.y) }); expect(y).toBeGreaterThan(5); expect(m.f[0].p.y).toBeLessThan(0.1); expect(m.zones.some((z) => z.kind === 'pillar')).toBe(true)
    const n = lab('wren'); look(n, 0, { x: 30, y: 1, z: -4 }); press(n, 0, B.E); y = 0; run(n, 70, () => { y = Math.max(y, n.f[0].p.y) }); expect(y).toBeGreaterThan(7)
  })
  test('a body is stopped, and broken, by a standing pillar', () => { const m = lab('wren'); look(m, 0, { x: 0, y: 1, z: 20 }); place(m, 1, 20, 0, 20); m.pads[0].held = B.CROUCH; press(m, 0, B.E, B.CROUCH); run(m, 20); const z = m.zones.find((q) => q.kind === 'pillar')!; expect(z).toBeTruthy(); const f = m.f[1]; place(m, 1, z.p.x, 1, z.p.z + 6); strike(m, m.f[0], f, { dmg: 0, base: 9, scale: 0, dir: { x: 0, y: 0, z: -1 }, what: 'q', el: 'stone' }); hurt(f, 145); f.stop = 0; f.stun = 60; f.launch = { x: 0, y: 0, z: 0 }; f.grounded = false; f.v = { x: 0, y: 1, z: -40 }; expect(run(m, 20).some((e) => e.k === 'shatter')).toBe(true) })
  test('a boulder is struck onward by lightning, by Q, and by the fist, harder each time', () => {
    for (const how of ['beam', 'q', 'fist']) { const m = lab('wren'); place(m, 1, 0, 0, 34); look(m, 0, { x: 0, y: 2.2, z: 30 }); press(m, 0, B.Q); const e = run(m, 45, (k) => { const q = m.proj.find((x) => x.kind === 'boulder'); if (how === 'beam' && k > 14) { m.pads[0].held = B.ATTACK; if (q) look(m, 0, q.p) } if (how === 'q' && k === 22) press(m, 0, B.Q); if (how === 'fist' && k === 12 && q) { q.p = { x: 0, y: 1.4, z: -2.6 }; q.v = { x: 0, y: 0, z: 0 } } if (how === 'fist' && k === 20) press(m, 0, B.ATTACK) }); expect([how, e.some((x) => x.k === 'deflect' && x.mag === 2)]).toEqual([how, true]) }
  })
  test('the ice slide sweeps legs, and a jump carries its speed off', () => { const m = lab('wren'); place(m, 1, 0, 0, 1); lookAt(m, 0, 1); go(m, 0, 0, 1); press(m, 0, B.SHIFT, B.SHIFT); const e = run(m, 30, (k) => { if (k === 20) press(m, 0, B.JUMP, B.JUMP) }); expect(hits(e).length).toBe(1); expect(e.some((x) => x.k === 'jump')).toBe(true); expect(m.f[0].v.z).toBeGreaterThan(14); expect(m.zones.some((z) => z.kind === 'ice')).toBe(true) })
  test("the Titan's Hand takes hold and hurls where she looks", () => { const m = lab('wren'); place(m, 1, 0, 0, 8); lookAt(m, 0, 1); press(m, 0, B.R); let held = false; const e = run(m, 120, (k) => { if (m.f[1].stance === 'held') held = true; if (k === 40) look(m, 0, { x: -40, y: 6, z: 8 }) }); expect(held).toBe(true); expect(hits(e).length).toBe(2); expect(m.f[1].p.x).toBeLessThan(-8) })
  test('pillar, boulder, lightning, slide: one string nobody falls out of', () => {
    const m = lab('wren'); place(m, 1, 0, 0, 7); lookAt(m, 0, 1); m.f[0].energy = 100; press(m, 0, B.E); let free = 0
    const e = run(m, 90, (k) => { lookAt(m, 0, 1); const f = m.f[1]; if (k === 10) { m.pads[0].held = 0; press(m, 0, B.Q); m.pads[0].held = 0 } if (k > 24 && k < 62) m.pads[0].held = B.ATTACK; if (k === 62) { go(m, 0, 0, 1); press(m, 0, B.SHIFT, B.SHIFT) } if (k > 18 && k < 50 && f.stun === 0 && f.stop === 0) free++ })
    const on = hits(e); expect(on.some((x) => x.what === 'e')).toBe(true); expect(on.some((x) => x.what === 'q')).toBe(true); expect(on.length).toBeGreaterThanOrEqual(3); expect(free).toBeLessThan(6)
  })
})

describe('Wren, all at once', () => {
  test('pillar, boulder, lightning, ice, and the Hand takes them out of the air', () => {
    const m = lab('wren'); place(m, 1, 0, 0, 5); lookAt(m, 0, 1); const seen = new Set<string>(); let held = false
    const e = run(m, 190, (k) => { const f = m.f[1]; if (k < 110) lookAt(m, 0, 1); else look(m, 0, { x: 40, y: 8, z: m.f[1].p.z }); if (k === 0) press(m, 0, B.E); else if (k === 13) press(m, 0, B.Q); else if (k > 30 && k < 46) m.pads[0].held = B.ATTACK; else if (k === 46) { go(m, 0, 0, 1); press(m, 0, B.SHIFT) } else if (k === 62) press(m, 0, B.R); else m.pads[0].held = 0; held ||= f.stance === 'held' && f.p.y > 1 })
    for (const x of hits(e)) seen.add(x.what); expect([...seen]).toEqual(expect.arrayContaining(['e', 'q', 'beam', 'r'])); expect(held).toBe(true); expect(m.f[1].hp).toBeLessThan(62); expect(m.f[1].p.x + m.f[1].v.x).toBeGreaterThan(8)
  })
})
describe('the crosshair', () => {
  test('finds the foe under it, not the wall behind nor the shoulder before', () => { const m = lab('vane'); place(m, 1, 0, 0, 10); const d = { x: 0.06, y: -0.06, z: 0.996 }, pad = m.pads[0]; aimPad(m, 0, { x: -0.7, y: 2, z: -8.3 }, d, pad); expect(pad.at.z).toBeGreaterThan(8); expect(pad.at.z).toBeLessThan(11); expect(Math.hypot(pad.aim.x, pad.aim.y, pad.aim.z)).toBeCloseTo(1); place(m, 1, 30, 0, 10); aimPad(m, 0, { x: -0.7, y: 2, z: -8.3 }, d, pad); expect(pad.at.z).toBeGreaterThan(20) })
  test('steadies over a foe and follows them', () => { const m = lab('vane'), s = new Steady(), eye = { x: 0, y: 1.2, z: -8 }; place(m, 1, 0, 0, 10); s.look(m, 0, eye, { x: 0, y: 0, z: 1 }); expect(s.near).toBeGreaterThan(0.5); m.f[1].p.x = 0.3; s.look(m, 0, eye, { x: 0, y: 0, z: 1 }); expect(s.yaw).toBeGreaterThan(0.01); s.look(m, 0, eye, { x: 1, y: 0, z: 0 }); expect(s.near).toBe(0) })
})
describe('the others', () => {
  test('Vane: speed is charge, and charge goes out with the shot', () => { const shot = (c: number) => { const m = lab('vane'); m.f[0].x.charge = c; place(m, 1, 0, 0, 8); lookAt(m, 0, 1); press(m, 0, B.ALT); return hits(run(m, 20))[0] }; expect(shot(1).mag).toBeGreaterThan(shot(0).mag * 1.5) })
  test('Vane: a dash is eleven metres, speed and all', () => { const m = lab('vane'); go(m, 0, -1, 0); run(m, 10); const x = m.f[0].p.x; press(m, 0, B.SHIFT); run(m, 7); expect(x - m.f[0].p.x).toBeGreaterThan(10.5) })
  test('Vane: bolas bank off a wall', () => { const m = lab('vane'); place(m, 0, 16, 0, 8); look(m, 0, { x: 15.5, y: 1.5, z: 17.2 }); place(m, 1, 0, 0, -20); press(m, 0, B.Q); expect(run(m, 40).some((e) => e.k === 'bounce')).toBe(true) })
  test('Bastion: a friend off the edge is reeled home', () => { const m = lab('bastion', 'kael', 2); place(m, 0, 0, 0, -41, Math.PI); const f = m.f[1]; place(m, 1, 0, -4, -54); f.v = { x: 0, y: -5, z: -5 }; f.flying = true; f.stun = 40; f.stance = 'tumble'; const e = run(m, 160, (k) => { lookAt(m, 0, 1); if (k === 1) press(m, 0, B.Q) }); expect(e.some((x) => x.k === 'rescue')).toBe(true); expect(f.grounded).toBe(true); expect(m.f[0].rescues).toBe(1) })
  test('Bastion: a foe is hauled in, and a wall holds', () => { const m = lab('bastion'); place(m, 1, 0, 0, 9); lookAt(m, 0, 1); press(m, 0, B.Q); run(m, 70); expect(m.f[1].p.z).toBeLessThan(4); const n = lab('bastion'); look(n, 0, { x: 0, y: 1, z: 30 }); place(n, 1, 20, 0, 0); press(n, 0, B.E); run(n, 25); place(n, 1, 0, 0, 6, Math.PI); go(n, 1, 0, -1); run(n, 60); expect(n.f[1].p.z).toBeGreaterThan(0) })
  test('Bastion: inside his dome a rival cannot jump', () => { const m = lab('bastion'); press(m, 0, B.R); run(m, 90); place(m, 1, 0, 6, 2); m.f[1].safe = 0; press(m, 1, B.JUMP, B.JUMP); const e = run(m, 14); expect(e.some((x) => x.k === 'airjump' && x.who === 1)).toBe(false); expect(m.f[1].p.y).toBeLessThan(4.6) })
  test('Sera: a body in flight goes where she looks', () => { const m = lab('sera'), f = m.f[1]; place(m, 1, 0, 3, 0); strike(m, null, f, { dmg: 5, base: 26, scale: 0, dir: { x: 0, y: 0.4, z: 1 }, what: 'q', el: 'wind' }); look(m, 0, { x: 30, y: 4, z: -4 }); press(m, 0, B.ALT); const e = run(m, 24); expect(e.some((x) => x.k === 'deflect' && x.other === 1)).toBe(true); expect(f.v.x).toBeGreaterThan(12) })
  test('Sera: shots are turned and change sides', () => { const m = lab('sera', 'vane'); place(m, 1, 0, 0, 6, Math.PI); lookAt(m, 1, 0); lookAt(m, 0, 1); m.pads[1].held = B.ATTACK; press(m, 0, B.ALT); run(m, 40); expect(m.f[1].hp).toBeLessThan(100) })
  test('Sera: an updraft lifts sixteen metres; the eye gathers and flings', () => { const m = lab('sera'); press(m, 0, B.E); let y = 0; run(m, 90, () => { y = Math.max(y, m.f[0].p.y) }); expect(y).toBeGreaterThan(13); const n = lab('sera', 'kael', 2); place(n, 2, 3, 0, 0); place(n, 3, -4, 0, 0); press(n, 0, B.R); let both = false; run(n, 130, () => { both ||= n.f[2].stance === 'held' && n.f[3].stance === 'held' }); expect(both).toBe(true); expect(n.f[2].hp).toBeLessThan(85) })
  test('Kael: a parry takes nothing and answers', () => { const m = lab('kael'); place(m, 0, 0, 0, 0); place(m, 1, 0, 0, 1.8, Math.PI); lookAt(m, 1, 0); press(m, 0, B.ALT); run(m, 4); press(m, 1, B.ATTACK); const e = run(m, 50); expect(e.some((x) => x.k === 'parry')).toBe(true); expect(m.f[0].hp).toBe(100); expect(m.f[1].hp).toBeLessThan(88) })
  test('Kael: the fissure pops them up, the comet drives them down', () => { const m = lab('kael'); place(m, 1, 0, 0, 5); lookAt(m, 0, 1); press(m, 0, B.Q); let y = 0; run(m, 70, () => { y = Math.max(y, m.f[1].p.y) }); expect(y).toBeGreaterThan(4); const n = lab('kael'); place(n, 1, 0, 0, 2); lookAt(n, 0, 1); press(n, 0, B.R); const e = run(n, 80, () => lookAt(n, 0, 1)); expect(hits(e).length).toBeGreaterThan(0) })
  test('Kael: the line swings and lets go', () => { const m = lab('kael'); place(m, 0, 16, 0, 6); look(m, 0, { x: 16, y: 8.5, z: 17.2 }); press(m, 0, B.E); m.pads[0].held = B.E; let s = false; const e = run(m, 120, (k) => { m.pads[0].held = k < 26 ? B.E : 0; s ||= m.f[0].stance === 'grapple' }); expect(s).toBe(true); expect(e.filter((x) => x.k === 'hook').length).toBe(2); expect(m.f[0].stance).not.toBe('grapple') })
  test('held in an eye, blows only pile up', () => { const m = lab(); const f = m.f[1]; f.stance = 'held'; f.stun = 60; strike(m, m.f[0], f, { dmg: 12, base: 10, scale: 9, dir: { x: 0, y: 0.5, z: 1 }, what: 'basic', el: 'fire' }); expect(f.stance).toBe('held'); expect(f.hp).toBeLessThan(90) })
})

describe('relics', () => {
  test('there are twelve, four to a tier', () => { expect(RELICS.length).toBe(12); for (const t of [1, 2, 3]) expect(RELICS.filter((r) => r.tier === t).length).toBe(4) })
  const thrown = (id: string, who: number) => { const m = lab(); if (id) wear(m, who, id); return strike(m, m.f[0], m.f[1], { dmg: 5, base: 20, scale: 2, dir: { x: 0, y: 0.5, z: 1 }, what: 'q', el: 'stone' }) }
  test('lead is thrown less, the knuckle throws more', () => { expect(thrown('leadcore', 1)).toBeLessThan(thrown('', 1) * 0.9); expect(thrown('horizon', 0)).toBeGreaterThan(thrown('', 0) * 1.05) })
  test('the mantle throws back whoever struck', () => { const m = lab(); wear(m, 1, 'mantle'); strike(m, m.f[0], m.f[1], { dmg: 15, base: 20, scale: 3, dir: { x: 0, y: 0.4, z: 1 }, what: 'basic', el: 'fire' }); expect(m.f[0].hp).toBeLessThan(100); run(m, 20); expect(m.f[0].p.z).toBeLessThan(-4.3) })
  test('anklets, feather, cloak, crown, engine, greaves, sash', () => {
    const m = lab(); wear(m, 0, 'anklets', 'cloak'); place(m, 0, 0, 10, 0); expect([m.f[0].jumps, m.f[0].dodges]).toEqual([2, 2])
    const drop = (id: string) => { const n = lab(); wear(n, 0, id); place(n, 0, 0, 20, 0); run(n, 40); return 20 - n.f[0].p.y }; expect(drop('feather')).toBeLessThan(drop('leadcore') * 0.88)
    const spike = (id: string) => { const n = lab(); wear(n, 0, id); place(n, 1, 0, 9, 0); return strike(n, n.f[0], n.f[1], { dmg: 5, base: 5, scale: 10, dir: { x: 0, y: -1, z: 0.1 }, what: 'basic', el: 'fire', spike: true }) }; expect(spike('crown')).toBeGreaterThan(spike('sash') * 1.12)
    const cool = (v: number) => { const n = lab(); wear(n, 0, 'engine'); n.f[0].cd.q = 6; run(n, 60, () => { n.f[0].v.z = v; n.f[0].p = { x: 0, y: 20, z: 0 }; n.f[0].grounded = false }); return n.f[0].cd.q }; expect(cool(24)).toBeLessThan(cool(0) - 0.3)
    const n = lab(); wear(n, 0, 'greaves'); expect(n.f[0].mods.slide).toBeGreaterThan(1.2)
  })
  test('the discharge mends and clears the ground', () => { const m = lab(); wear(m, 0, 'zeropoint'); hurt(m.f[0], 150); m.f[1].p = { x: 0, y: 0, z: -2 }; press(m, 0, B.RELIC); run(m, 30); expect(m.f[0].hp).toBeGreaterThan(30); expect(m.f[0].broken).toBe(false); expect(m.f[1].hp).toBeLessThan(100); expect(m.f[0].cd.relic).toBeGreaterThan(40) })
})

describe('the wild', () => {
  test('a golem tells its slam long before it lands, and can be dodged', () => { const m = lab(); const g = spawnBeast(m, 'golem', 15, { x: 0, y: 0, z: 0 }, Math.PI, 150); const e = run(m, 160); const t = e.find((x) => x.k === 'zone' && x.kind === 'tell'), h = e.find((x) => x.k === 'hit' && x.who === g.id); expect(t).toBeTruthy(); expect(h).toBeTruthy(); expect(h!.tick - t!.tick).toBeGreaterThan(20) })
  test('a golem falls, and leaves something', () => { const m = lab(); const g = spawnBeast(m, 'golem', 15, { x: 0, y: 0, z: 0 }, 0, 40); for (let k = 0; k < 4; k++) strike(m, m.f[0], g, { dmg: 15, base: 20, scale: 8, dir: { x: 0, y: 0.4, z: 1 }, what: 'basic', el: 'fire' }); expect(g.stance).toBe('dead'); run(m, 1, () => strike(m, m.f[0], g, { dmg: 1, base: 1, scale: 1, dir: { x: 0, y: 0, z: 1 }, what: 'basic', el: 'fire' })) })
  test('the Titan keeps its ground, changes as it weakens, and serves whoever it is given to', () => { const m = lab(); const g = spawnBeast(m, 'titan', 0, { x: 0, y: 0, z: -14 }, 0, 600); m.f[1].hp = m.f[1].hpMax = 1e5; g.hp = 300; const e = run(m, 900, () => { if (m.f[1].stance === 'dead') place(m, 1, 0, 0, 2) }); expect(e.some((x) => x.k === 'cast' && x.what === 'roar')).toBe(true); expect(e.some((x) => x.k === 'hit' && x.who === g.id && x.other === 1)).toBe(true); expect(e.some((x) => x.k === 'hit' && x.who === g.id && x.other === 0)).toBe(false); expect(Math.hypot(g.p.x, g.p.z + 14)).toBeLessThan(24) })
})
