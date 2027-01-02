import { expect, test } from 'vitest'
import * as THREE from 'three/webgpu'
import { ActionCamera, type Ray } from '../src/render/camera'
const make = () => { const c = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 100); return { c, a: new ActionCamera(c) } }, sub = (x = 0, v = 0) => ({ p: { x, y: 0, z: 0 }, v: { x: v, y: 0, z: 0 }, h: 1.8 }), open: Ray = (_o, _d, m) => m
const run = (a: ActionCamera, n: number, r: Ray = open) => { for (let i = 0; i < n; i++) a.update(1 / 60, sub(), 0, 0, r) }
test('sits behind and to the right, looking where the player looks', () => { const { c, a } = make(); run(a, 60); expect(c.position.z).toBeLessThan(-3.5); expect(c.position.x).toBeLessThan(-0.4); expect(c.getWorldDirection(new THREE.Vector3()).z).toBeGreaterThan(0.99) })
test('comes forward before a wall at once and never passes it', () => { const { c, a } = make(), wall: Ray = (o, d, m) => (d.z < -0.01 ? Math.min(m, Math.max(0, (o.z + 1.5) / -d.z)) : m); run(a, 60); run(a, 12, wall); expect(c.position.z).toBeGreaterThan(-1.5) })
test('kick, shake and punch die away', () => { const { c, a } = make(); run(a, 60); const at = c.position.clone(); let far = 0; a.kick({ x: 1, y: 0, z: 0 }, 1); a.shake(1); a.punch(4); for (let i = 0; i < 120; i++) { run(a, 1); far = Math.max(far, c.position.distanceTo(at)) } expect(far).toBeGreaterThan(0.05); expect(far).toBeLessThan(0.75); expect(c.position.distanceTo(at)).toBeLessThan(0.01); expect(c.fov).toBeCloseTo(58, 0) })
test('keeps up with a launch and widens the view', () => { const { c, a } = make(); let x = 0; for (let i = 0; i < 90; i++) { x += 30 / 60; a.update(1 / 60, sub(x, 30), 0, 0, open) } expect(Math.abs(c.position.x + 0.72 - x)).toBeLessThan(1.6); expect(c.fov).toBeGreaterThan(68) })
test('watches a fall, then comes home', () => { const { c, a } = make(), d = new THREE.Vector3(); run(a, 30); a.watch({ x: 30, y: 5, z: 0 }, 1.2); run(a, 40); expect(c.getWorldDirection(d).x).toBeGreaterThan(0.6); run(a, 120); expect(c.getWorldDirection(d).z).toBeGreaterThan(0.99); expect(a.watching).toBe(false) })
test('stands still while a great art is out, whatever is behind and however it thunders', () => {
  for (const back of [99, 5.2, 4.6, 3]) { const { c, a } = make(), wall: Ray = (o, d, m) => (d.z < -0.01 ? Math.min(m, Math.max(0, (o.z + back) / -d.z)) : m), last = new THREE.Vector3(); for (let i = 0; i < 60; i++) a.update(1 / 60, sub(0, 0), 0, 0, wall); last.copy(c.position); let most = 0
    for (let i = 0; i < 90; i++) { a.grand += (1 - a.grand) * (1 - Math.exp(-5 / 60)); if (i === 25 || i === 75) { a.kick({ x: 0, y: -1, z: 0 }, 0.35); a.shake(0.7) } a.update(1 / 60, sub(0, 0), 0, 0, wall); most = Math.max(most, last.distanceTo(c.position)); last.copy(c.position) } expect(most).toBeLessThan(0.13) }
})
