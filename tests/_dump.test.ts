import { test } from 'vitest'
import fs from 'node:fs'
import { hollowData, turfY, ground, room, stream } from '../src/world/hollow_land'
import { Ground, touch } from '../src/sim/ground'
test('dump', () => {
  const t0 = performance.now(), d = hollowData(), t1 = performance.now(), g = new Ground(d), o = touch(), W = 480, H = 480, px: number[] = []
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = -60 + i / 4, z = -66 + j / 4; g.ray(o, x, 30, z, 0, -1, 0, 60); px.push(o.hit ? o.p.y : -99, o.hit ? o.surf : -1, o.n.y) }
  fs.writeFileSync('/tmp/claude-0/s/709440207132/scratchpad/hw/top.json', JSON.stringify({ W, H, px: px.map((v) => +v.toFixed(2)), nav: d.nav, goals: d.goals, spawns: d.spawns, camps: d.camps, geysers: d.geysers, rails: d.rails }))
  console.log('tris', d.surf.length, 'nav', d.nav.length, 'ms', (t1 - t0) | 0, d.breaks.map((b) => b.tris.join('-')).join(' '), 'links', d.nav.reduce((a, n) => a + n.to.length, 0))
}, 60000)
import { Solid } from '../src/world/land'
