import { expect, test } from 'vitest'
import { hollowData, ground, PIECES } from '../src/world/hollow_land'
import { createMatch, tickMatch, type Sim } from '../src/sim'
import { Ground, touch } from '../src/sim/ground'
const d = hollowData()
test('Moonhollow is fair, light and whole', () => {
  expect(d.surf.length).toBeLessThan(23000); expect(d.nav.length).toBeLessThan(150); expect(d.goals.filter((g) => g.kind === 'well').length).toBe(3); expect(d.ground.index!.count / 3).toBe(d.surf.length)
  const g = new Ground(d), t = touch(); for (const p of [...d.spawns, ...d.goals, ...d.camps, ...d.nav]) { expect(g.below(t, p.p.x, p.p.y + 1, p.p.z, 0.5, 3)).toBeTruthy(); expect(Math.abs(t.p.y - p.p.y)).toBeLessThan(0.6) }
  for (let i = 0; i < 3; i++) { expect(d.spawns[i].p.x).toBeCloseTo(-d.spawns[i + 3].p.x); expect(d.spawns[i].p.y).toBeCloseTo(d.spawns[i + 3].p.y, 0) }
  // Nowhere on firm land does a body fall through.
  for (let x = -42; x <= 42; x += 1.7) for (let z = -44; z <= 40; z += 1.7) if (ground(x, z) > 1) expect(g.below(t, x, 30, z, 0, 60), `${x} ${z}`).toBeTruthy()
  for (const [k, b] of d.breaks.entries()) { g.drop(b.tris[0], b.tris[1]); expect(g.below(t, PIECES[k].x, 30, PIECES[k].z, 0, 42)).toBeFalsy(); g.drop(b.tris[0], b.tris[1], false) }
})
test('Bots fight a whole stretch there and nobody sticks', () => {
  const m = createMatch({ mode: 'war', map: d, size: 2, hero: 'wren', tier: 2, seed: 11, auto: true }) as Sim, was = m.f.map(() => ({ x: 0, z: 0, t: 0 })); let worst = 0
  for (let k = 0; k < 3 * 3600; k++) { tickMatch(m); for (let i = 0; i < 4; i++) { const f = m.f[i], s = was[i]; if (f.stance === 'dead' || m.goals.some((g) => Math.hypot(g.p.x - f.p.x, g.p.z - f.p.z) < g.r + 1) || Math.hypot(f.p.x - s.x, f.p.z - s.z) > 1.5) { s.x = f.p.x; s.z = f.p.z; s.t = 0 } else worst = Math.max(worst, ++s.t) } }
  expect(worst).toBeLessThan(900)
}, 60000)
