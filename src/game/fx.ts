// The door to the effects, and plain shapes to stand in for them where they have not come yet.
import * as THREE from 'three/webgpu'
import type { Match } from '../core/types'
import type { Engine } from '../render/engine'
import type { Actor } from '../heroes/actor'
import { SOLID, risen, type View } from '../sim'
export type FxLike = { load(): Promise<unknown>; hear(m: Match, actors: (Actor | undefined)[], dt: number): void; frame(m: Match, view: View, dt: number, camera: THREE.PerspectiveCamera, actors?: (Actor | undefined)[]): void; dispose(): void }
const made = import.meta.glob('../fx/index.ts')
export async function makeFx(e: Engine, s: THREE.Scene): Promise<FxLike> {
  const k = Object.keys(made)[0]; let f: FxLike = new Plain(s); if (k) try { f = new ((await made[k]()) as any).Fx(e, s); await f.load(); return f } catch (x) { console.error('effects', x); f = new Plain(s) } return f
}
const HUE: Record<string, number> = { bolt: 0xfff070, steel: 0xc8d4e0, stone: 0xc09860, water: 0x58b8f0, wind: 0xa8f0dc, fire: 0xff7030, void: 0xa060ff, aether: 0x60ffa0, ice: 0xb0ecff }
class Plain implements FxLike {
  private pools = new Map<string, { all: THREE.Mesh[]; n: number }>(); private beams: { a: THREE.Vector3; b: THREE.Vector3; t: number }[] = []; private pops: { p: THREE.Vector3; t: number; c: number; r: number }[] = []; private root = new THREE.Group()
  constructor(s: THREE.Scene) { s.add(this.root) }
  async load() {}
  hear(m: Match) { for (const e of m.events) { if (e.k === 'fire' && e.to) this.beams.push({ a: new THREE.Vector3().copy(e.p as any), b: new THREE.Vector3().copy(e.to as any), t: 0.1 }); if (e.k === 'hit' || e.k === 'ko') this.pops.push({ p: new THREE.Vector3().copy(e.p as any), t: 0, c: e.k === 'hit' ? HUE[e.el] : 0xffffff, r: e.k === 'hit' ? 0.4 + e.mag / 40 : 4 }) } }
  private draw(shape: 'ball' | 'box' | 'rod' | 'disc', c: number, a: number) {
    const k = shape + c + a; let p = this.pools.get(k); if (!p) this.pools.set(k, (p = { all: [], n: 0 })); let o = p.all[p.n]
    if (!o) { const g = shape === 'ball' ? new THREE.IcosahedronGeometry(1, 2) : shape === 'box' ? new THREE.BoxGeometry(2, 2, 2) : shape === 'rod' ? new THREE.CylinderGeometry(1, 1, 1, 10) : new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2); o = new THREE.Mesh(g, a < 1 ? new THREE.MeshBasicNodeMaterial({ color: c, transparent: true, opacity: a, depthWrite: false, side: THREE.DoubleSide }) : new THREE.MeshStandardNodeMaterial({ color: c, roughness: 0.8 })); o.castShadow = a === 1; p.all.push(o); this.root.add(o) }
    p.n++; o.visible = true; o.rotation.set(0, 0, 0); return o
  }
  frame(m: Match, view: View, dt: number) {
    for (const p of this.pools.values()) { for (const o of p.all) o.visible = false; p.n = 0 }
    for (const p of m.proj) { const o = this.draw('ball', HUE[(p as any).el] ?? 0xffffff, 1); view.at(o.position as any, p); o.scale.setScalar(p.kind === 'boulder' ? 0.6 : p.kind === 'gem' ? 0.2 : Math.max(p.r * 0.5, 0.12)) }
    for (const z of m.zones) { const so = SOLID[z.kind]; if (so) { const h = risen(z), o = this.draw(z.kind === 'wall' ? 'box' : 'rod', 0x9a917e, 1); o.position.set(z.p.x, z.p.y + h / 2, z.p.z); o.scale.set(so[0], z.kind === 'wall' ? h / 2 : h, so[1]); o.rotation.y = Math.atan2(z.dir.x, z.dir.z) } else { const o = this.draw('disc', z.kind === 'tell' ? 0xff3020 : 0xbfeaff, 0.8); o.position.set(z.p.x, z.p.y + 0.07, z.p.z); o.scale.setScalar(z.r) } }
    for (const b of this.beams) { b.t -= dt; const o = this.draw('rod', 0x60ffa0, 0.9), l = b.a.distanceTo(b.b); o.position.copy(b.a).lerp(b.b, 0.5); o.quaternion.setFromUnitVectors(UP, V.subVectors(b.b, b.a).normalize()); o.scale.set(0.03, l, 0.03) } while (this.beams.length && this.beams[0].t <= 0) this.beams.shift()
    for (const p of this.pops) { p.t += dt * 5; const o = this.draw('ball', p.c, 0.35); o.position.copy(p.p); o.scale.setScalar(p.r * Math.sqrt(Math.min(p.t, 1))) } while (this.pops.length && this.pops[0].t >= 1) this.pops.shift()
  }
  dispose() { this.root.removeFromParent(); for (const p of this.pools.values()) for (const o of p.all) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } }
}
const UP = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3()
