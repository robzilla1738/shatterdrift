import { test } from 'vitest'
import fs from 'node:fs'
import { hollowData } from '../src/world/hollow_land'
import { createMatch, tickMatch } from '../src/sim'
test('bots', () => {
  const d = hollowData(), out: string[] = [`tris ${d.surf.length} nav ${d.nav.length}`], MIN = +(process.env.MIN ?? 6)
  for (const seed of (process.env.SEEDS ?? '1,2,3').split(',').map(Number)) {
    const m = createMatch({ mode: 'war', map: d, size: 2, hero: (['wren', 'kael', 'sera', 'vane', 'bastion'] as const)[seed % 5], tier: 2, seed, auto: true }) as any, how: Record<string, number> = {}, ev: Record<string, number> = {}, still = m.f.map(() => ({ x: 0, z: 0, y: 0, t: 0 })), stuck: string[] = [], at: string[] = [], team = [0, 0]; let low = 0
    const t0 = performance.now()
    for (let k = 0; k < MIN * 3600 && m.phase !== 'over'; k++) {
      tickMatch(m); for (const e of m.events) { ev[e.k] = (ev[e.k] ?? 0) + 1; if (e.k === 'ko') { const o = m.f[e.other]; if (o.kind === 'golem') continue; how[(e.who < 0 ? 'self-' : '') + e.how] = (how[(e.who < 0 ? 'self-' : '') + e.how] ?? 0) + 1; team[1 - o.team]++; if (e.who < 0) at.push(`${o.kind}@${o.home.x.toFixed(0)},${o.home.z.toFixed(0)}`) } }
      m.f.forEach((f: any, i: number) => { const s = (still[i] ??= { x: 0, z: 0, y: 0, t: 0 }); if (f.kind === 'golem' || f.kind === 'titan' || f.stance === 'dead') { s.t = 0; return } if (Math.hypot(f.p.x - s.x, f.p.z - s.z) > 1.5) { s.x = f.p.x; s.z = f.p.z; s.t = 0 } else if (++s.t === 480) { const inWell = m.goals.some((g: any) => Math.hypot(g.p.x - f.p.x, g.p.z - f.p.z) < g.r + 1); if (!inWell) stuck.push(`${f.kind}@${f.p.x.toFixed(1)},${f.p.y.toFixed(1)},${f.p.z.toFixed(1)}`) } if (!Number.isFinite(f.p.x + f.p.y)) throw 1 })
    }
    out.push(`seed ${seed} ${(performance.now() - t0) | 0}ms score ${m.score.map(Math.round)} kos ${team} ${JSON.stringify(how)} geyser ${ev.geyser ?? 0} rail ${ev.rail ?? 0} mantle ${ev.mantle ?? 0} wall ${ev.wall ?? 0} shatter ${ev.shatter ?? 0}`, `  stuck ${stuck.join(' ')}`, `  self ${at.join(' ')}`)
  }
  fs.writeFileSync('/tmp/claude-0/s/709440207132/scratchpad/hw/bots.txt', out.join('\n'))
}, 600000)
