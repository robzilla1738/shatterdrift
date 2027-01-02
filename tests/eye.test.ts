// Long stretches played by the five heroes on both maps, with the eye that follows them: the hero stays in the middle six tenths of the picture and in sight.
import { expect, test } from 'vitest'
import * as THREE from 'three/webgpu'
import { BODY, HEROES } from '../src/core/types'
import { createMatch, touch, viewOf, type Sim } from '../src/sim'
import { crestData } from '../src/world/crest_plan'
import { hollowData } from '../src/world/hollow_land'
import { ActionCamera } from '../src/render/camera'
import { Eye } from '../src/game/eye'
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = THREE.MathUtils.clamp, V = new THREE.Vector3(), D = new THREE.Vector3()
for (const [name, map] of [['crest', crestData()], ['hollow', hollowData()]] as const) test(`${name}: the hero is never lost`, () => {
  for (const hero of HEROES) {
    const m = createMatch({ mode: 'war', map, size: name === 'crest' ? 3 : 2, hero, tier: 2, seed: 32, auto: true }) as Sim, view = viewOf(m), cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 1000), arm = new ActionCamera(cam), hand = { yaw: 0, pitch: -0.1 }, eye = new Eye(m, arm, cam, hand as never, { blink() {} } as never), you = m.f[m.you], h = BODY[hero].h, T = touch(); eye.rise(); let n = 0, out = 0, hid = 0, far = 0
    for (let i = 0; i < 75 * 60; i++) {
      hand.yaw += wrap(Math.atan2(you.aim.x, you.aim.z) - hand.yaw) * 0.08; hand.pitch += (clamp(Math.asin(clamp(you.aim.y, -1, 1)) * 0.6 - 0.1, -0.45, 0.5) - hand.pitch) * 0.065
      view.step(1 / 60, undefined, () => { for (const e of m.events) if (e.k === 'ko' && e.other === m.you) eye.fell(e.p); else if (e.k === 'spawn' && e.who === m.you) eye.rise() }); eye.frame(1 / 60, view, -1)
      if (you.stance === 'dead' || arm.watching || eye.who !== m.you) continue
      const p = view.f[m.you].p; n++; V.set(p.x, p.y + h * 0.6, p.z).project(cam); const o = Math.max(Math.abs(V.x), Math.abs(V.y)); if (o > 0.6 || V.z > 1) out++; if (V.z < 1) far = Math.max(far, o); else far = 9
      // from a lens that has room, head, heart and knees all behind stone
      let back = 0; for (const k of [0.9, 0.6, 0.3]) { D.set(p.x, p.y + h * k, p.z).sub(cam.position); const l = D.length(); D.divideScalar(l); if (m.g.sight(T, cam.position, D, l - 0.3) && T.surf !== 2) back++ } if (back === 3 && cam.position.distanceTo(V.set(p.x, p.y + h, p.z)) > 1.6) hid++
    }
    expect(out / n, `${hero} outside`).toBeLessThan(0.015); expect(far, `${hero} farthest`).toBeLessThan(0.9); expect(hid / n, `${hero} hidden`).toBeLessThan(0.004)
  }
}, 120000)
