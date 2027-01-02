import { shutIn } from '../src/sim/pinned'
import { expect, test } from 'vitest'
import { crestData, rangeData, inland, broken, BREAKS, CAMPS } from '../src/world/crest_plan'
import { createMatch, tickMatch, type Sim } from '../src/sim'
import { Ground, touch } from '../src/sim/ground'
const d = crestData()
test("Titan's Crest is fair, light and whole", () => {
  expect(d.surf.length).toBeLessThan(25000); expect(d.ground.index ? d.ground.index.count / 3 : d.ground.attributes.position.count / 3).toBe(d.surf.length)
  const count = (k: string) => d.goals.filter((g) => g.kind === k).length; expect([count('well'), count('crown'), count('shrine'), count('anvil'), count('titan'), CAMPS.length]).toEqual([3, 5, 2, 2, 1, 4])
  for (const g of d.goals) expect(d.goals.some((o) => o.kind === g.kind && Math.hypot(o.p.x + g.p.x, o.p.z + g.p.z) < 0.01 && Math.abs(o.p.y - g.p.y) < 0.6), g.id).toBeTruthy()
  const g = new Ground(d), t = touch(); for (const p of [...d.spawns, ...d.goals.filter((o) => o.kind !== 'anvil'), ...d.camps, ...d.nav]) { expect(g.below(t, p.p.x, p.p.y + 1, p.p.z, 0.5, 3)).toBeTruthy(); expect(Math.abs(t.p.y - p.p.y)).toBeLessThan(0.7) }
  for (let x = -70; x <= 70; x += 1.7) for (let z = -86; z <= 86; z += 1.7) if (inland(x, z) > 0.6) expect(g.below(t, x, 60, z, 0, 75), `${x} ${z}`).toBeTruthy()
  // Every waypoint can be reached from every other.
  const seen = new Set([0]), st = [0]; while (st.length) for (const q of d.nav[st.pop()!].to) if (!seen.has(q)) { seen.add(q); st.push(q) } expect(seen.size).toBe(d.nav.length)
  // A rider on a rail meets no stone.
  for (const [k, r] of d.rails.entries()) for (const p of r.pts) expect(g.feel(t, p.x, p.y + 1, p.z, 0.42), `rail ${k} at ${p.x.toFixed(1)} ${p.y.toFixed(1)} ${p.z.toFixed(1)}`).toBeFalsy()
  expect(rangeData().goals.length).toBe(0)
})
test('Each falling piece takes its ground with it and nothing else', () => {
  const g = new Ground(d), t = touch(); for (const [k, b] of d.breaks.entries()) {
    const c = BREAKS[k], on: [number, number][] = []; for (let x = c.x - c.r; x <= c.x + c.r; x += 1) for (let z = c.z - c.r; z <= c.z + c.r; z += 1) if (inland(x, z) > 0.8 && Math.hypot(x - c.x, z - c.z) < c.r - 2) on.push([x, z])
    expect(on.length).toBeGreaterThan(4); for (const [x, z] of on) expect(g.below(t, x, 60, z, 0, 75)).toBeTruthy(); g.drop(b.tris[0], b.tris[1]); const left = on.filter(([x, z]) => g.below(t, x, 60, z, 0, 75)); expect(left.length / on.length, `${b.id} ${left}`).toBeLessThan(0.12)
    for (const n of d.nav) if (broken(n.p.x, n.p.z) < 0) expect(g.below(t, n.p.x, n.p.y + 1, n.p.z, 0.5, 3)).toBeTruthy(); g.drop(b.tris[0], b.tris[1], false)
  }
})
test('Six bots fight there and nobody sticks or sinks', () => {
  const m = createMatch({ mode: 'war', map: d, size: 3, hero: 'wren', tier: 2, seed: 11, auto: true }) as Sim, was = m.f.map(() => ({ x: 0, z: 0, t: 0 })), t = touch(); let worst = 0, sunk = 0 // Sunk: under the floor within a second of having stood on it. Coming home from under the lip is no sin.
  for (let k = 0; k < 4 * 3600; k++) { tickMatch(m); for (let i = 0; i < 6; i++) { const f = m.f[i], s = was[i]; if (f.stance === 'dead' || m.goals.some((g) => Math.hypot(g.p.x - f.p.x, g.p.z - f.p.z) < g.r + 1) || Math.hypot(f.p.x - s.x, f.p.z - s.z) > 1.5) { s.x = f.p.x; s.z = f.p.z; s.t = 0 } else worst = Math.max(worst, ++s.t); if (k % 30 === 0 && f.airT < 60 && f.p.y < 0 && inland(f.p.x, f.p.z) > 2 && m.g.below(t, f.p.x, f.p.y + 3, f.p.z, 0, 2.4)) sunk++ } }
  expect(worst).toBeLessThan(900); expect(sunk).toBe(0)
}, 90000)
test('whoever is caught in a pocket of the rock is set free within a few seconds, and nobody in the open is moved', () => {
  for (const hero of ['wren', 'vane', 'bastion', 'sera', 'kael'] as const) for (const [x, y, z, shut] of [[27, -4.5, 11, true], [20, 1, 20, false]] as const) {
    const m = createMatch({ mode: 'war', map: d, size: 1, hero, tier: 2, seed: 2 }) as Sim; while (m.phase === 'count') tickMatch(m); const f = m.f[0]; m.f[1].p = { x: -60, y: 2, z: -60 }; f.p = { x, y, z }; f.v = { x: 0, y: 0, z: 0 }
    if (hero !== 'bastion') expect(shutIn(m, f)).toBe(shut); if (!shut) continue
    for (let k = 0; k < 400 && f.p.y < -2; k++) { m.pads[0].go = { x: 0.7, y: 0, z: 0.7 }; tickMatch(m) } expect(f.p.y).toBeGreaterThan(-2); expect(f.stance).not.toBe('dead')
  }
})
