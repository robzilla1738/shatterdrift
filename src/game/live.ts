// The living pictures behind the menus: a hero looking out over the land for the title, the chosen one large for hero select, the winning squad for the results.
import { honoured } from '../ui/honours'
import * as THREE from 'three/webgpu'
import { BODY, type Fighter, type Hero, type Kind, type MapId, type Match, type V3 } from '../core/types'
import type { Engine } from '../render/engine'
import { SHOW, WIN, standIn, type Actor } from '../heroes/actor'
import type { Cast } from './cast'
import type { World } from './world'
export type Shot = 'title' | 'select' | 'results'
/** Where each picture is taken: the hero's place and the way it faces, then the camera from there: metres right, up and ahead of the hero as it looks out, the point it looks at the same way, and the lens. */
type Frame = { at: [number, number]; yaw: number; cam: [number, number, number]; to: [number, number, number]; fov: number; blur: number; /** Side by side, not staggered. */ row?: boolean }
const PLAIN: Record<Shot, Frame> = {
  title: { at: [-20, 20], yaw: 2.2, cam: [1.5, 2.1, -3.9], to: [-1.5, 1.5, 3], fov: 46, blur: 0 },
  select: { at: [-20, 20], yaw: -0.9, cam: [0.75, 1.15, 5.3], to: [0, 0.84, 0], fov: 27, blur: 0.85 },
  results: { at: [-20, 20], yaw: -0.9, cam: [0.3, 0.8, 6.4], to: [0, 1.2, 0], fov: 36, blur: 0.5 },
}
const CREST: Partial<Record<Shot, Frame>> = {
  title: { at: [1.5, 63.5], yaw: Math.PI + 0.08, cam: [-0.35, 1.85, -3.5], to: [-1.75, 1.72, 3], fov: 48, blur: 0 },
  // on top of a hewn wall in the meadow, the hill and the far ribs behind
  select: { at: [-9.4, 35.6], yaw: 0.35, cam: [0.75, 1.2, 5.3], to: [0, 0.84, 0], fov: 27, blur: 0.8 },
  results: { at: [-9.4, 35.6], yaw: 0.35, cam: [0.5, 0.55, 6.4], to: [0, 1.22, 0], fov: 36, blur: 0.4, row: true },
}
// the drowned hands and their star behind everyone
const HOLLOW: Partial<Record<Shot, Frame>> = {
  title: { at: [-2.6, 12.5], yaw: Math.PI - 0.01, cam: [-0.5, 1.75, -3.9], to: [-2.4, 2.35, 3], fov: 52, blur: 0 },
  select: { at: [-9, 13], yaw: -0.12, cam: [0.75, 1.1, 5.3], to: [0, 0.84, 0], fov: 27, blur: 0.7 },
  // level ground, wide enough for three, with the moon, the star and the hands behind
  results: { at: [7, 23.5], yaw: 0.11, cam: [0.5, 0.95, 6.4], to: [0, 1.25, 0], fov: 38, blur: 0.35, row: true },
}
export const SHOTS: Partial<Record<MapId, Partial<Record<Shot, Frame>>>> = { crest: CREST, range: CREST, hollow: HOLLOW }
const V = new THREE.Vector3(), L = new THREE.Vector3(), damp = (k: number, dt: number) => 1 - Math.exp(-k * dt)
/** How strong the lamp in front and the cool one behind may be before faces and pale cloth burn out. */
const KEY: Partial<Record<Kind, number>> = { vane: 3, wren: 2.8, sera: 2.2, kael: 3.6, bastion: 4.5 }
const RIM: Partial<Record<Kind, number>> = { vane: 6.5, wren: 9, sera: 10, kael: 13, bastion: 13 }
export class Live {
  /** Less motion: the eye stands still. */ calm = false
  shot: Shot | '' = ''; private men: { a: Actor; f: Fighter; kind: Kind; t: number }[] = []; private going: { a: Actor; kind: Kind; t: number }[] = []; private t = 0; private turn = 0; private spin = 0; private frame_: Frame = PLAIN.title; private floor = 0; private want: Hero | '' = ''; private run = 0
  private key = new THREE.PointLight(0xfff0dc, 0, 14, 1.6); private rim = new THREE.PointLight(0x9fd4ff, 0, 14, 1.6)
  constructor(private e: Engine, private cast: Cast, private cam: THREE.PerspectiveCamera) {}
  /** Takes up a picture in the world that is standing. */
  async open(w: World, shot: Shot, who: Hero, m?: Match) {
    const run = ++this.run; if (this.shot !== shot) this.t = 0; this.close(false); this.shot = shot; const F = (this.frame_ = SHOTS[w.id]?.[shot] ?? PLAIN[shot]); this.floor = w.floor(F.at[0], F.at[1]); this.turn = this.spin = 0; w.scene.add(this.key, this.rim); this.want = who
    const squad = shot === 'results' && m ? honoured(m) : [], list: { kind: Kind; side: number; back: number }[] = squad.length ? squad.map((f, i) => ({ kind: f.kind, side: (squad.length === 2 ? [-0.75, 0.8] : [0, 1.5, -1.5])[i], back: i && !F.row ? 0.75 : 0 })) : [{ kind: who, side: 0, back: 0 }]
    const back: Fighter[] = squad; for (const q of list) { const a = await this.cast.lend(q.kind); if (run !== this.run) { this.cast.give(q.kind, a); continue } this.stand(w.scene, a, q.kind, q.side, q.back, w) } return back
  }
  private stand(scene: THREE.Object3D, a: Actor, kind: Kind, side: number, back: number, w?: World) {
    const f = standIn(kind), F = this.frame_, s = Math.sin(F.yaw), c = Math.cos(F.yaw); f.p.x = F.at[0] - c * side - s * back; f.p.z = F.at[1] + s * side - c * back; f.p.y = w && (side || back) ? w.floor(f.p.x, f.p.z, this.floor) : this.floor; f.yaw = F.yaw; f.aim = { x: s, y: 0, z: c }
    a.pose = this.shot === 'results' ? WIN[kind] ?? SHOW[kind] ?? 'idle' : this.shot === 'select' ? SHOW[kind] ?? 'idle' : 'idle'; a.aiming = false; a.look.teamAmt = 0; a.look.dissolve = this.shot === 'select' ? 1 : 0; scene.add(a.root); this.men.push({ a, f, kind, t: 0 })
  }
  /** Beams and signs belong to a match; the title shows the land alone. Only once everything has been drawn, so that nothing is left to prepare when the fight starts. */
  private signs: THREE.Object3D[] = []; private bare(on: boolean) { if (!on) { for (const o of this.signs) o.visible = true; this.signs.length = 0 } else if (!this.signs.length) this.key.parent?.traverse((o) => { if ((o.name === 'beams' || o.name === 'signs') && o.visible) { o.visible = false; this.signs.push(o) } }) }
  /** Another hero steps in. */
  async choose(who: Hero) {
    if (who === this.want || this.shot !== 'select') { this.want = who; return } this.want = who; const run = ++this.run, scene = this.men[0]?.a.root.parent ?? this.key.parent; for (const m of this.men) this.going.push({ a: m.a, kind: m.kind, t: 0 }); this.men.length = 0
    const a = await this.cast.lend(who); if (run !== this.run || !scene) { this.cast.give(who, a); return } this.turn = 0; this.stand(scene, a, who, 0, 0)
  }
  /** The chosen hero is turned by hand, radians. */ twist(x: number) { this.spin += x }
  close(all = true) { this.bare(false); for (const m of [...this.men, ...this.going]) this.cast.give(m.kind, m.a); this.men.length = this.going.length = 0; this.key.removeFromParent(); this.rim.removeFromParent(); if (all) { this.run++; this.shot = ''; this.want = ''; this.e.lens.blur = 0 } }
  frame(dt: number) {
    if (!this.shot) return; if (this.shot === 'title' && this.t > 0.03 && !this.signs.length) this.bare(true); this.t += dt; const F = this.frame_, t = this.calm ? 30 : this.t, c = this.cam, s = Math.sin(F.yaw), k = Math.cos(F.yaw), P = F.at, l = this.e.lens, big = this.shot !== 'results' && this.men[0] ? BODY[this.men[0].kind].h / 1.78 : 1
    const put = (o: THREE.Vector3, v: [number, number, number], z = 1) => o.set(P[0] - k * v[0] * z + s * v[2] * z, this.floor + v[1] * z, P[1] + s * v[0] * z + k * v[2] * z), ease = 1 - Math.exp(-t * 1.3)
    put(V, F.cam, big); put(L, F.to, big)
    if (this.shot === 'title') { V.x += Math.sin(t * 0.11) * 0.55; V.y += Math.sin(t * 0.17) * 0.16 + (1 - ease) * 1.2; V.z += Math.cos(t * 0.09) * 0.4; V.x -= s * (1 - ease) * 2.5; V.z -= k * (1 - ease) * 2.5 }
    else if (this.shot === 'select') { V.x += Math.sin(t * 0.21) * 0.07; V.y += Math.sin(t * 0.29) * 0.035; V.x += s * (1 - ease) * 1.2; V.z += k * (1 - ease) * 1.2 }
    else { const a = Math.sin(t * 0.13) * 0.5; V.x += -k * a + s * (1 - ease) * 2.4; V.z += s * a + k * (1 - ease) * 2.4; V.y += Math.sin(t * 0.2) * 0.12 }
    c.position.copy(V); c.up.set(0, 1, 0); c.lookAt(L); if (Math.abs(c.fov - F.fov) > 0.01) { c.fov = F.fov; c.updateProjectionMatrix() } c.updateMatrixWorld()
    l.blur += (F.blur - l.blur) * damp(6, dt); l.focus = V.distanceTo(L) - 0.1 * big
    // one warm light before the figure and a cool one behind its shoulder
    const at = (o: THREE.PointLight, x: number, y: number, z: number, p: number) => { put(o.position, [x, y, z], big); o.intensity = p }; if (this.shot === 'title') { at(this.key, -2, 2.6, 2.5, 0); at(this.rim, 1.8, 2.4, -2, 0) } else { const face = this.shot === 'select'; at(this.key, face ? 2.9 : 1.9, face ? 2.7 : 2.5, face ? 1.9 : 2.8, this.shot === 'select' ? KEY[this.men[0]?.kind] ?? 3.5 : 3); at(this.rim, -1.5, 2.5, -1.7, this.shot === 'select' ? RIM[this.men[0]?.kind] ?? 11 : 11) }
    this.turn += this.spin; this.spin = 0; if (!this.held) this.turn *= Math.exp(-dt * 0.35)
    for (const m of this.men) { m.t += dt; if (this.shot === 'select') { m.f.yaw = F.yaw + this.turn; m.a.look.dissolve = Math.max(0, 1 - m.t / 0.55) } if (m.a.face) m.a.face.at = Math.sin(m.t * 0.9 + 1) > -0.72 ? c.position : null; m.a.watch(c.position, c.fov); m.a.update(m.f, dt) }
    for (let i = this.going.length - 1; i >= 0; i--) { const g = this.going[i]; g.t += dt; g.a.look.dissolve = Math.min(1, g.t / 0.22); if (g.t > 0.23) { this.cast.give(g.kind, g.a); this.going.splice(i, 1) } }
  }
  /** Just below the soles of the i-th figure, in CSS pixels. */
  under(i: number) { const m = this.men[i]; if (!m) return null; V.set(m.f.p.x, m.f.p.y - 0.06, m.f.p.z).project(this.cam); return { x: (V.x * 0.5 + 0.5) * innerWidth, y: Math.min((0.5 - V.y * 0.5) * innerHeight, innerHeight * 0.86) } }
  held = false
  /** Where the first figure stands. */ get spot(): V3 | null { return this.men[0]?.f.p ?? null }
}
