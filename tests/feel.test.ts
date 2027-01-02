import { expect, test } from 'vitest'
import * as THREE from 'three/webgpu'
import { BODY } from '../src/core/types'
import { aimPad, createMatch, viewOf, type Sim } from '../src/sim'
import { crestData } from '../src/world/crest_plan'
import { hollowData } from '../src/world/hollow_land'
import { ActionCamera } from '../src/render/camera'
import { Eye, facing } from '../src/game/eye'
const maps = { crest: crestData(), hollow: hollowData() }
const play = (map: keyof typeof maps, seed = 5) => {
  const m = createMatch({ mode: 'war', map: maps[map], size: 2, hero: 'kael', tier: 0, seed }) as Sim, view = viewOf(m), cam = new THREE.PerspectiveCamera(57, 16 / 9, 0.1, 2600), arm = new ActionCamera(cam), hand = { yaw: 0, pitch: -0.1 }, eye = new Eye(m, arm, cam, hand as never, { blink() {} } as never); eye.rise()
  const on = (p: { x: number; y: number; z: number }) => { const v = new THREE.Vector3(p.x, p.y, p.z).project(cam); return { x: v.x * 0.5 + 0.5, y: 0.5 - v.y * 0.5, front: v.z < 1 } }, step = (n: number, each?: () => void) => { for (let k = 0; k < n; k++) { view.step(1 / 60); eye.frame(1 / 60, view, -1); each?.() } }
  return { m, arm, cam, hand, eye, on, step, launch: (x: number, y: number, z: number) => { const f = m.f[0]; for (const o of m.f) o.bot = false; f.safe = 0; f.stop = 4; f.stun = 50; f.flying = true; f.stance = 'tumble'; f.launch.x = x; f.launch.y = y; f.launch.z = z } }
}
test('every arrival faces the goals, for the one who plays and for everyone else', () => {
  for (const map of ['crest', 'hollow'] as const) { const p = play(map); p.step(5); const open = p.m.goals.filter((g) => g.open)
    for (const f of p.m.f.filter((o) => o.kind !== 'golem' && o.kind !== 'titan')) { const see = open.filter((g) => (g.p.x - f.p.x) * f.aim.x + (g.p.z - f.p.z) * f.aim.z > 0).length; expect(see).toBe(open.length) }
    const w = facing(p.m); expect(open.every((g) => (g.p.x - p.m.f[0].p.x) * Math.sin(w) + (g.p.z - p.m.f[0].p.z) * Math.cos(w) > 0)).toBe(true) }
})
test('the hero stands left of and below the crosshair, never behind it', () => { const p = play('crest'); p.step(300); const f = p.m.f[0], h = p.on({ x: f.p.x, y: f.p.y + BODY.kael.h, z: f.p.z }), s = p.on(f.p); expect(h.x).toBeLessThan(0.45); expect(h.x).toBeGreaterThan(0.34); expect(h.y).toBeGreaterThan(0.48); expect(s.y).toBeLessThan(0.97) })
test('thrown high: hero, sky-line and landing place stay in the picture, and the hand takes over without a jump', () => {
  const p = play('crest'); p.step(320); p.launch(6, 30, -8); p.step(45); let lost = 0, flat = 0, n = 0
  p.step(70, () => { const f = p.m.f[0], h = p.on({ x: f.p.x, y: f.p.y + 0.9, z: f.p.z }); n++; if (h.y > 0.85 || h.y < 0.1) lost++; const y = -Math.tan(Math.asin(p.arm.dir.y)) / Math.tan((p.cam.fov * Math.PI) / 360); if (y > 1.02) flat++; if (p.eye.spot.on && p.on(p.eye.spot.p).y > 0.97) lost++ }); expect(lost).toBe(0); expect(flat).toBe(0); expect(p.eye.spot.on).toBe(true)
  const was = p.arm.dir.clone(), held = p.hand.pitch; p.hand.pitch += 0.01; p.step(1); expect(p.arm.dir.angleTo(was)).toBeLessThan(0.12)
  p.step(240); expect(p.m.f[0].grounded).toBe(true); expect(Math.abs(p.hand.pitch - held)).toBeLessThan(0.04) // once down, the eye is given back the way it looked before
})
test('a near miss at arm\'s length is forgiven, a clear miss is not, and the eye never turns', () => {
  const p = play('crest'), m = p.m; p.step(320); const f = m.f[0], foe = m.f.find((o) => o.team === 1)!; foe.safe = 0; const s = Math.sin(p.hand.yaw), c = Math.cos(p.hand.yaw), put = (d: number, side: number) => { foe.p.x = f.p.x + s * d - c * side; foe.p.z = f.p.z + c * d + s * side; foe.p.y = f.p.y }, dir = { x: s, y: -0.02, z: c }, eye = p.cam.position, pad = m.pads[0], off = () => { aimPad(m, 0, eye, dir, pad); return Math.hypot(pad.at.x - foe.p.x, pad.at.z - foe.p.z) }
  put(2.5, 0); expect(off()).toBeLessThan(0.5); put(12, 3); expect(off()).toBeGreaterThan(2)
})
