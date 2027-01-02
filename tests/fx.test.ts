// Effects must show a fight, not burn it away: what can be settled without a picture. The pictures themselves are measured by tools/glare.mjs.
import * as THREE from 'three/webgpu'
import { describe, expect, it } from 'vitest'
import { Lamps } from '../src/fx/lamps'
import { Ribbons, Trail } from '../src/fx/ribbons'
import { clock } from '../src/fx/pool'

const at = (x: number, y = 1, z = 0) => ({ x, y, z })
describe('light lent by effects', () => {
  const sum = (powers: number[]) => { const s = new THREE.Group(), l = new Lamps(s, 4, new THREE.Vector3()); for (const p of powers) l.hold(at(2), 'void', p, 14); l.tick(); return s.children.map((c) => (c as THREE.PointLight).intensity) }
  it('answers a small blow and a great one, the great one more', () => { const a = sum([2])[0], b = sum([10])[0]; expect(a).toBeGreaterThan(4); expect(b).toBeGreaterThan(a * 1.15) })
  it('has a ceiling, however much is stacked', () => { expect(Math.max(...sum([14]))).toBeLessThan(20); expect(sum([14, 14, 14, 14]).reduce((a, b) => a + b, 0)).toBeLessThan(40) })
})
describe('trails', () => {
  it('begin as a point and run out to one', () => {
    clock.value = 10; const r = new Ribbons(), t = new Trail(r), d = r.b.data, wide: [number, number][] = []; const was = r.piece.bind(r); r.piece = ((...a: Parameters<typeof was>) => { wide.push([a[3], a[4]]); was(...a) }) as typeof was; void d
    for (let i = 0; i < 20; i++) { t.to(at(i * 0.3), 0.8, 'water', 'water', 0.4); clock.value += 1 / 60 } t.stop()
    expect(wide[0][0]).toBe(0); expect(wide[0][1]).toBeLessThan(0.45); expect(wide[wide.length - 2][1]).toBeCloseTo(0.8); expect(wide[wide.length - 1][1]).toBe(0)
  })
  it('add nothing when they never began', () => { const r = new Ribbons(), t = new Trail(r); let n = 0; r.piece = (() => { n++ }) as never; t.stop(); t.to(at(0), 1, 'fire', 'fire', 0.3); t.stop(); expect(n).toBe(0) })
})
