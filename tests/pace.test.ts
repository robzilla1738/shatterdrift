import { expect, it } from 'vitest'
import { Pace } from '../src/render/pace'
import { judge } from '../src/game/tier'
/** A make-believe machine: `fixed` ms whatever the size, `full` ms more at full size, shown on a screen of `hz`. */
const run = (p: Pace, s: number, fixed: number, full: number, hz = 60, rough = 0.06) => {
  let t = 0, moves = 0, seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); while (t < s) { const need = (fixed + full * p.scale ** 2) * (1 + (rnd() - 0.5) * rough), f = 1000 / hz, ms = Math.ceil(need / f) * f; t += ms / 1000; if (p.frame(ms / 1000)) moves++ } return moves
}
it('leaves a strong machine alone', () => { const p = new Pace(1, 0.6); expect(run(p, 600, 3, 6)).toBe(0); expect(p.scale).toBe(1) })
it('finds its size within three seconds on a weak card at 20 pictures a second', () => { const p = new Pace(1, 0.45); run(p, 3, 4, 42); expect(4 + 42 * p.scale ** 2).toBeLessThan(18) })
it('never swings to and fro', () => { const p = new Pace(1, 0.5); run(p, 5, 4, 22); const later = run(p, 1800, 4, 22); expect(later).toBeLessThan(20); expect(p.scale).toBeGreaterThan(0.6) })
it('gives the pixels back when smaller does not help, and says it is stuck', () => { const p = new Pace(1, 0.5); run(p, 6, 30, 0.5); expect(p.scale).toBe(1); expect(p.stuck).toBeGreaterThan(2) })
it('takes a slow screen for what it is once told', () => { const p = new Pace(1, 0.5); run(p, 6, 4, 5, 30); expect(p.stuck).toBeGreaterThan(2); p.accept(); expect(run(p, 120, 4, 5, 30)).toBe(0); expect(p.stuck).toBe(0) })
it('comes back when the strain is over', () => { const p = new Pace(1, 0.5); run(p, 10, 4, 30); const low = p.scale; run(p, 200, 3, 5); expect(low).toBeLessThan(0.8); expect(p.scale).toBe(1) })
it('guesses sanely from names', () => {
  const pc = (n: string) => judge(n, false, 8, 8), ph = (n: string, c = 8) => judge(n, true, c, 6)
  for (const n of ['nvidia ampere', 'NVIDIA GeForce RTX 3060', 'nvidia lovelace', 'AMD Radeon RX 6700 XT', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M2 Pro)', 'Intel(R) Arc(TM) A770 Graphics']) expect(pc(n), n).toBe('high')
  for (const n of ['intel gen-12lp', 'Intel(R) Iris(R) Xe Graphics', 'AMD Radeon(TM) Graphics', 'AMD Radeon Vega 8 Graphics', 'amd gcn-5', 'nvidia maxwell', 'NVIDIA GeForce MX150', 'AMD Radeon 780M Graphics', '', 'Intel(R) Arc(TM) Graphics']) expect(pc(n), n).toBe('medium')
  for (const n of ['Intel(R) HD Graphics 4000', 'Intel(R) UHD Graphics 620', 'intel gen-9', 'SwiftShader', 'NVIDIA GeForce GT 710']) expect(pc(n), n).toBe('low')
  expect(ph('qualcomm adreno-7xx')).toBe('low'); expect(ph('Apple GPU', 6)).toBe('medium'); expect(ph('Mali-G57')).toBe('low')
})
