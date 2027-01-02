import { describe, expect, test } from 'vitest'
import { HEROES, type Hero } from '../src/core/types'
import { offstage } from '../src/sim/body'
import { bend, launchOf, overdrive, shatterSpeed, stopOf, strike, stunOf } from '../src/sim/blows'
import { Ground, Shape, flatMap, touch } from '../src/sim'
import { B, MAP, go, hurt, lab, look, place, press, run, sound, wear } from './lab'
const len = (v: any) => Math.hypot(v.x, v.y, v.z), flat = (v: any) => Math.hypot(v.x, v.z)
const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296 }

describe('the solid world', () => {
  test('rays and balls agree with the floor and the walls', () => {
    const g = new Ground(MAP), t = touch()
    expect(g.below(t, 5, 3, 5, 0, 10)).toBe(true); expect(t.p.y).toBeCloseTo(0, 5); expect(t.n.y).toBeCloseTo(1, 5)
    expect(g.ray(t, 16, 2, 5, 0, 0, 1, 50)).toBe(true); expect(t.p.z).toBeCloseTo(17.2, 3); expect(t.n.z).toBeCloseTo(-1, 5)
    expect(g.feel(t, 5, 0.3, 5, 0.5)).toBe(true); expect(t.t).toBeCloseTo(0.2, 5); expect(g.below(t, 70, 3, 0, 0, 99)).toBe(false)
  })
  test('a ray finds the same wall as trying every triangle', () => {
    const r = rng(7), s = new Shape(); for (let k = 0; k < 60; k++) s.block(r() * 40 - 20, r() * 10, r() * 40 - 20, 1 + r() * 2, r() * 3, 1 + r(), r() * 6)
    const map = { ...MAP, ground: s.build(), surf: Uint8Array.from(s.surf) }, g = new Ground(map), t = touch(), p = s.pos, ix = s.idx
    for (let k = 0; k < 400; k++) {
      const o = [r() * 50 - 25, r() * 14, r() * 50 - 25], d = [r() - 0.5, r() - 0.5, r() - 0.5], l = Math.hypot(...d); for (let i = 0; i < 3; i++) d[i] /= l
      let best = 60; for (let q = 0; q < ix.length; q += 3) { const [a, b, c] = [0, 1, 2].map((i) => p.slice(ix[q + i] * 3, ix[q + i] * 3 + 3)), e = b.map((x, i) => x - a[i]), f = c.map((x, i) => x - a[i]), X = (u: number[], w: number[]) => [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], D = (u: number[], w: number[]) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2], h = X(d, f), det = D(e, h); if (Math.abs(det) < 1e-9) continue; const z = o.map((x, i) => x - a[i]), u = D(z, h) / det, qv = X(z, e), v = D(d, qv) / det, T = D(f, qv) / det; if (u >= 0 && v >= 0 && u + v <= 1 && T > 0 && T < best) best = T }
      g.ray(t, o[0], o[1], o[2], d[0], d[1], d[2], 60); expect(t.t).toBeCloseTo(best, 4)
    }
  })
  test('cliffs that fall away are gone', () => { const m = flatMap(), g = new Ground(m), t = touch(); g.drop(0, 242); expect(g.below(t, 5, 3, 5, 0, 5)).toBe(false); g.drop(0, 242, false); expect(g.below(t, 5, 3, 5, 0, 5)).toBe(true) })
})

describe('blows by the numbers', () => {
  test('a launch grows with harm and shrinks with mass', () => { for (let p = 0; p < 250; p += 10) { expect(launchOf(5, 4, p + 10, 1, 1)).toBeGreaterThan(launchOf(5, 4, p, 1, 1)); expect(launchOf(5, 4, p, 1.3, 1)).toBeLessThan(launchOf(5, 4, p, 1, 1)) } expect(launchOf(999, 9, 300, 1, 3)).toBe(100); expect(overdrive(99)).toBe(1); expect(overdrive(170)).toBeGreaterThan(1.5) })
  test('hit-stop and hitstun stay in bounds', () => { for (let g = 0; g < 400; g += 7) { expect(stopOf(g)).toBeGreaterThanOrEqual(2); expect(stopOf(g)).toBeLessThanOrEqual(15); for (let n = 1; n < 20; n++) { expect(stunOf(g, n + 1)).toBeLessThanOrEqual(stunOf(g, n)); expect(stunOf(g, n)).toBeGreaterThanOrEqual(4) } } })
  test('steering turns a launch at most eighteen degrees and keeps its speed', () => { const r = rng(3); for (let k = 0; k < 300; k++) { const v = { x: r() * 90 - 45, y: r() * 90 - 45, z: r() * 90 - 45 }, o = bend({ x: 0, y: 0, z: 0 }, v, { x: r() * 2 - 1, y: r() * 2 - 1, z: r() * 2 - 1 }); if (len(v) < 1) continue; expect(len(o)).toBeCloseTo(len(v), 5); expect((o.x * v.x + o.y * v.y + o.z * v.z) / len(v) ** 2).toBeGreaterThan(0.9505) } })
  test('stone breaks the badly hurt at a lesser speed', () => { expect(shatterSpeed(120, 120)).toBe(46); expect(shatterSpeed(260, 120)).toBe(28); expect(shatterSpeed(150, 95)).toBeLessThan(shatterSpeed(150, 120)) })
})

describe('moving', () => {
  test('running is crisp and stops short', () => { const m = lab('wren'); go(m, 0, 0, -1); run(m, 8); expect(flat(m.f[0].v)).toBeGreaterThan(8); go(m, 0, 0, 0); run(m, 14); expect(flat(m.f[0].v)).toBeLessThan(0.1) })
  test('a held jump goes higher than a tap, and both land', () => {
    const top = (hold: number) => { const m = lab('wren'); let y = 0; press(m, 0, B.JUMP); run(m, 80, (k) => { if (k === hold) m.pads[0].held = 0; y = Math.max(y, m.f[0].p.y) }); expect(m.f[0].grounded).toBe(true); return y }
    expect(top(60)).toBeGreaterThan(2.2); expect(top(3)).toBeLessThan(top(60) * 0.7)
  })
  test('coyote time and the jump buffer forgive', () => {
    const m = lab('vane'); place(m, 0, 0, 0, -43.6, Math.PI); go(m, 0, 0, -1); let left = 0; run(m, 40, () => { if (!m.f[0].grounded && !left) left = m.tick; if (left && m.tick === left + 4) press(m, 0, B.JUMP) }); expect(run.length && m.f[0].jumps).toBe(1)
    const n = lab('vane'); place(n, 0, 0, 2.2, 0); n.f[0].jumps = 0; n.f[0].wind = false; let hop = -1; run(n, 60, () => { if (n.f[0].p.y < 0.9 && n.f[0].v.y < 0 && hop < 0) { press(n, 0, B.JUMP, B.JUMP); hop = n.tick } }).forEach((e) => { if (e.k === 'jump') hop = -2 }); expect(hop).toBe(-2)
  })
  test('one air jump, a wall leap, and no more', () => {
    const m = lab('kael'); place(m, 0, 0, 12, 0); m.pads[0].held = B.JUMP; const e = run(m, 60, (k) => { if (k % 15 === 2) press(m, 0, B.JUMP, B.JUMP) }); expect(e.filter((x) => x.k === 'airjump').length).toBe(1)
    const n = lab('kael'); place(n, 0, 16, 1, 15.5); go(n, 0, 0, 1); n.f[0].v.z = 9; n.f[0].v.y = 9; const w = run(n, 12, (k) => { if (k === 9) { press(n, 0, B.JUMP, B.JUMP); go(n, 0, 0, 0) } }); expect(w.some((x) => x.k === 'walljump')).toBe(true); expect(n.f[0].v.z).toBeLessThan(-5)
  })
  test('sliding down a hill wins speed, over the flat it loses some', () => {
    const m = lab('vane'); place(m, 0, -24, 3.6, -8); run(m, 20); go(m, 0, 1, 0.3); m.pads[0].held = 0; run(m, 12); m.pads[0].held = B.CROUCH; let top = 0; run(m, 60, () => { top = Math.max(top, flat(m.f[0].v)) }); expect(top).toBeGreaterThan(12)
    const n = lab('wren'); go(n, 0, 1, 0); run(n, 20); n.pads[0].held = B.CROUCH; run(n, 3); expect(n.f[0].stance).toBe('slide'); const a = flat(n.f[0].v); run(n, 50); expect(flat(n.f[0].v)).toBeLessThan(a)
  })
  test('steps are walked up, ledges are climbed', () => {
    const m = lab('wren'); place(m, 0, 6, 0, -24, Math.PI / 2); go(m, 0, 1, 0); run(m, 55); expect(m.f[0].p.y).toBeGreaterThan(1.3)
    const n = lab('wren'); place(n, 0, -22, 0, 6.6); go(n, 0, 0, 1); press(n, 0, B.JUMP, B.JUMP); const e = run(n, 70); expect(e.some((x) => x.k === 'mantle')).toBe(true); expect(n.f[0].p.y).toBeGreaterThan(2)
  })
  test('geysers throw, rails carry', () => {
    const m = lab('sera'); place(m, 0, 32, 0, 14); let y = 0; run(m, 60, () => { y = Math.max(y, m.f[0].p.y) }); expect(y).toBeGreaterThan(8)
    const n = lab('vane'); place(n, 0, 0, 7.5, -34); n.f[0].v.x = 9; const e = run(n, 40); expect(e.some((x) => x.k === 'rail')).toBe(true); expect(len(n.f[0].v)).toBeGreaterThan(18)
  })
  test('Sera glides; the dodge is quick, safe, and once in the air', () => {
    const fall = (k: Hero) => { const m = lab(k); place(m, 0, 0, 20, 0); m.pads[0].held = B.JUMP; run(m, 70); return 20 - m.f[0].p.y }; expect(fall('sera')).toBeLessThan(fall('kael') * 0.45)
    const m = lab('kael'); place(m, 0, 0, 12, 0); go(m, 0, 1, 0); press(m, 0, B.DODGE); const e = run(m, 50, (k) => { if (k === 20) press(m, 0, B.DODGE) }); expect(e.filter((x) => x.k === 'dodge').length).toBe(1); expect(m.f[0].p.x).toBeGreaterThan(4)
  })
  test('Shift is never a dead key', () => { for (const h of HEROES) { const m = lab(h); m.f[0].cd.shift = 4; go(m, 0, 1, 0); press(m, 0, B.SHIFT); expect(run(m, 3).some((e) => e.k === 'dodge')).toBe(true) } })
  test('no body leaves the floor downward at any speed, nor the walls', () => {
    const m = lab('vane'), r = rng(5)
    for (let k = 0; k < 60; k++) { place(m, 0, r() * 30 - 15, 14, r() * 20 - 14); m.f[0].v = { x: r() * 60 - 30, y: -95, z: r() * 60 - 30 }; run(m, 30, () => { expect(m.f[0].p.y).toBeGreaterThan(-0.12) }) }
    for (let k = 0; k < 40; k++) { const f = m.f[0]; place(m, 0, 14 + r() * 4, r() * 5, 14); f.v = { x: r() * 20 - 10, y: r() * 10, z: 95 }; f.stance = 'tumble'; f.flying = true; f.stun = 60; run(m, 8, () => { if (f.p.y < 8.6 && Math.abs(f.p.x - 16) < 6) expect(f.p.z).toBeLessThan(17.6); expect(sound(f)).toBe(true) }); if ((f.stance as string) === 'dead') place(m, 0, 0, 0, 0) }
  })
  test('every hero comes home from a misstep with its own means', () => {
    for (const h of HEROES) for (const deep of [2, 5, 7]) {
      const m = lab(h); place(m, 0, 0, -deep, -49); m.f[0].home = { x: 0, y: 0, z: -42 }; m.f[0].v.y = -3; go(m, 0, 0, 1); let home = false
      run(m, 420, (k) => { const f = m.f[0]; if (home) return; look(m, 0, { x: 0, y: -1, z: -44 }); if (h !== 'kael') look(m, 0, { x: 0, y: f.p.y + 22, z: f.p.z + 18 }); m.pads[0].held = B.JUMP | (h === 'kael' ? B.E : 0); if (k === 6 || k === 60 || k === 110) press(m, 0, B.JUMP, B.JUMP); if (k === 30 || k === 34) press(m, 0, B.E, B.JUMP | B.E); if (k === 80) press(m, 0, B.SHIFT, B.JUMP | B.SHIFT); if (f.grounded && f.p.y > -0.2 || f.p.z > -40 && f.p.y > 0) home = true })
      expect([h, deep, home]).toEqual([h, deep, true])
    }
  })
  test('over nothing is known as such', () => { const m = lab(); place(m, 0, 0, -3, -50); expect(offstage(m, m.f[0])).toBe(true); place(m, 0, 0, 3, 0); expect(offstage(m, m.f[0])).toBe(false) })
})

describe('being struck', () => {
  const blow = { dmg: 10, base: 20, scale: 2, dir: { x: 0, y: 0.5, z: 1 }, what: 'q' as const, el: 'stone' as const }
  test('a wall answered in time is a leap away; unanswered it holds', () => {
    const fly = (tech: boolean) => { const m = lab(), f = m.f[1]; place(m, 1, 16, 1, 12); strike(m, m.f[0], f, { ...blow, base: 30, dir: { x: 0, y: 0.25, z: 1 } }); const e = run(m, 60, () => { if (tech && f.cling > 0) press(m, 1, B.JUMP, B.JUMP) }); return [e, f] as const }
    const [a, f] = fly(true); expect(a.some((e) => e.k === 'tech')).toBe(true); expect(f.stun).toBe(0); const [b, g] = fly(false); expect(b.some((e) => e.k === 'wall')).toBe(true); expect(b.some((e) => e.k === 'tech')).toBe(false); void g
  })
  test('a body badly hurt shatters on stone, a fresh one does not, and the prism brings it sooner', () => {
    const hit = (pct: number, relic = '') => { const m = lab(); if (relic) wear(m, 0, relic); place(m, 1, 16, 2, 10); strike(m, m.f[0], m.f[1], { ...blow, dmg: 0 }); const f = m.f[1]; hurt(f, pct); f.stop = 0; f.launch = { x: 0, y: 0, z: 0 }; f.stun = 60; f.v = { x: 0, y: 2, z: 48 }; return run(m, 30).some((e) => e.k === 'ko' && e.how === 'shatter') }
    expect(hit(140)).toBe(true); expect(hit(20)).toBe(false); expect(hit(112)).toBe(false); expect(hit(112, 'prism')).toBe(true)
  })
  test('ring, abyss and sky all end a life, and thanks are given', () => {
    for (const [at, v, how] of [[{ x: 70, y: 5, z: 0 }, { x: 80, y: 0, z: 0 }, 'ring'], [{ x: 60, y: -26, z: 0 }, { x: 0, y: -30, z: 0 }, 'abyss'], [{ x: 0, y: 30, z: 0 }, { x: 0, y: 95, z: 0 }, 'sky']] as const) { const m = lab(), f = m.f[1]; strike(m, m.f[0], f, blow); f.stop = 0; f.launch = { x: 0, y: 0, z: 0 }; f.grounded = false; f.p = { ...at }; f.v = { ...v }; f.stun = 60; const e = run(m, 40).find((x) => x.k === 'ko'); expect(e?.how).toBe(how); expect(e?.who).toBe(0); expect(m.f[0].kos).toBe(1) }
  })
  test('a broken body is ended by the next heavy blow and no light one', () => {
    const m = lab(), f = m.f[1]; hurt(f, 150); expect(f.broken).toBe(true); strike(m, m.f[0], f, { ...blow, base: 3, scale: 0.3 }); expect(f.doom).toBe(0); run(m, 30); hurt(f, 150); strike(m, m.f[0], f, { ...blow, base: 9, scale: 7 }); expect(f.doom).toBeGreaterThan(0); expect(run(m, 155).some((e) => e.k === 'ko')).toBe(true)
  })
  test('a long string lets go and throws clear', () => { const m = lab(); let n = 0, most = 0; for (let k = 0; k < 26; k++) { if (strike(m, m.f[0], m.f[1], { dmg: 2, base: 4, scale: 0.1, dir: { x: 0, y: 0.3, z: 1 }, what: 'basic', el: 'fire' }) > 0) n++; most = Math.max(most, m.f[1].combo); run(m, 1) } expect(n).toBe(9); expect(most).toBeLessThanOrEqual(9) })
  test('the same blow wears thin; another freshens it', () => { const m = lab(), took: number[] = []; for (let k = 0; k < 4; k++) { if (k === 3) for (let j = 0; j < 4; j++) { strike(m, m.f[0], m.f[1], { ...blow, dmg: 0, base: 1, what: 'e' }) } const f = m.f[1]; place(m, 1, 0, 0, 2); f.hp = 100; f.comboT = 9; f.combo = 0; f.x.rush = 0; strike(m, m.f[0], f, blow); took.push(100 - f.hp) } expect(took[1]).toBeLessThan(took[0]); expect(took[2]).toBeLessThan(took[1]); expect(took[3]).toBeGreaterThan(took[2]) })
  test('ice closes over a body once, then not again for a while', () => { const m = lab('wren'), h = { dmg: 1, base: 1, scale: 0, dir: { x: 0, y: 0, z: 1 }, what: 'alt' as const, el: 'ice' as const, quiet: true, chill: 1 }; for (let k = 0; k < 5; k++) strike(m, m.f[0], m.f[1], h); expect(m.f[1].stance).toBe('stun'); expect(m.f[1].x.frozen).toBeGreaterThan(0); run(m, 60); expect(m.f[1].stance).not.toBe('stun'); for (let k = 0; k < 6; k++) strike(m, m.f[0], m.f[1], h); expect(m.f[1].stance).not.toBe('stun') })
  test('left in peace a body mends, a broken one rises', () => { const m = lab(); hurt(m.f[1], 150); m.f[1].bot = false; run(m, 60 * 14); expect(m.f[1].broken).toBe(false); expect(m.f[1].hp).toBeGreaterThan(10) })
})
