import { expect, test } from 'vitest'
import type { Match } from '../src/core/types'
import { AT, Mood, SPELL, lateness, type Feel } from '../src/render/mood'
const plain: Feel = { sun: 0xffe2b0, power: 4.7, sky: 0xbfc9dc, ground: 0x8a8450, shade: 0xa9abc6, fog: 0xa3bcd6, fogSun: 0xffe6bc, haze: 0.0022, hazeMax: 0.8, mistC: 0xffffff, mist: 0.02, cloudShade: 0.4, env: 0.7, wind: 1.1, exposure: 1.4, contrast: 1.1, saturation: 1.1, shadows: [1, 1, 1], lights: [1, 1, 1], vignette: 0.2, shafts: 0.5, over: 0, late: 0, veil: 0, wet: 0 }
const at = (clock: number, t: number, kind?: string) => ({ mode: 'war', phase: 'play', act: 1, clock, t, tick: t * 60, zones: [], weather: kind ? { kind, dir: { x: 1, y: 0, z: 0 }, t: 30 } : null }) as unknown as Match
test('the day wears on with the clock of a war, and only there', () => {
  let was = -1; for (let c = 1800; c >= 0; c -= 20) { const k = lateness(at(c, 0)); expect(k).toBeGreaterThanOrEqual(was); was = k } expect(lateness(at(1500, 0))).toBe(0); expect(was).toBeCloseTo(1); expect(lateness({ ...at(10, 0), mode: 'duel' } as unknown as Match)).toBe(0)
})
test('a storm comes up slowly, flashes sparingly, and leaves the sky as it was', () => {
  const m = new Mood('crest', plain); m.step(at(1500, 0), 0.02); const calm = m.now[AT.power]; let t = 0, flashes = 0, last = 0
  m.step(at(1500, 0.05, 'storm'), 0.05); expect(m.now[AT.power]).toBeGreaterThan(calm * 0.95)
  for (; t < 40; t += 0.05) { m.step(at(1500, t, 'storm'), 0.05); if (m.flash > last + 0.2) flashes++; last = m.flash } expect(m.now[AT.power]).toBeCloseTo(SPELL.crest.storm.power!, 3); expect(m.now[AT.wind]).toBeGreaterThan(1.5); expect(flashes).toBeGreaterThan(3); expect(flashes).toBeLessThan(40 / 1.5)
  for (; t < 60; t += 0.05) m.step(at(1500, t), 0.05); expect(m.now[AT.power]).toBeCloseTo(calm, 4); expect(m.flash).toBe(0); expect(m.step(at(1500, t), 0.05)).toBe(false)
})
