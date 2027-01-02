// Everyone on stage. Figures are dear to make, so they are kept and lent out again: one per fighter, and beasts as they come and go.
import * as THREE from 'three/webgpu'
import { BODY, type Ev, type Fighter, type Kind, type Match, type V3 } from '../core/types'
import { setActor } from '../render/air'
import type { View } from '../sim'
import { Actor } from '../heroes/actor'
import { shed } from './world'
import { Beast, figure } from '../heroes/beast'
const SLOTS = 12, lost = new Set<Kind>(), clamp = THREE.MathUtils.clamp
type Slot = { mark: number; a: Actor | null; kind: Kind; t: number; gone: boolean; wait: boolean; show: number; team: number; /** How far a body without life has gone on, and how fast. */ off: THREE.Vector3; way: THREE.Vector3 }
export class Cast {
  /** By place in `m.f`; holes while one loads or is away. */ readonly men: (Actor | undefined)[] = []
  team: [string, string] = ['#4db2ff', '#ff4f42']; /** Settings: bright flashes on bodies. */ flash = true
  private free = new Map<Kind, Actor[]>(); private slots: Slot[] = []; private scene: THREE.Scene | null = null
  /** Brings a figure out of the store or makes one. Whoever has no figure of their own yet borrows Wren's. */
  async lend(kind: Kind): Promise<Actor> {
    const a = this.free.get(kind)?.pop(); if (a) { fresh(a); return a }
    if (!lost.has(kind)) try { return fresh(await figure(kind).load()) } catch (e) { if (kind === 'wren') throw e; lost.add(kind); console.info(`No figure for ${kind} yet; Wren stands in.`) }
    const b = await new Actor('wren').load(), k = BODY[kind].h / BODY.wren.h; b.root.scale.set(k, k, k); return fresh(b)
  }
  give(kind: Kind, a: Actor) { a.root.removeFromParent(); a.pose = ''; a.aiming = true; const l = this.free.get(kind) ?? []; l.push(a); this.free.set(kind, l) }
  private stocking = false
  /** Fetches whoever is not in the store yet, one after another, so that hero select answers at once. */
  async stock(kinds: readonly Kind[]) { if (this.stocking) return; this.stocking = true; try { for (const k of kinds) if (!this.free.get(k)?.length && !this.men.some((_, i) => this.slots[i]?.kind === k)) this.give(k, await this.lend(k)) } finally { this.stocking = false } }
  /** Everyone for a match is made ready before it is shown; `spare` beasts wait in the store. */
  async enter(m: Match, scene: THREE.Scene, spare: Kind[], say: (x: number) => void) {
    this.leave(); this.scene = scene; let n = 0; const all = m.f.length + spare.length; await Promise.all(m.f.map(async (_, i) => { await this.take(m.f[i], i); say(++n / all) })); const made = await Promise.all(spare.map((k) => this.lend(k))); made.forEach((a, i) => this.give(spare[i], a)); say(1)
  }
  private async take(f: Fighter, i: number) {
    const s: Slot = (this.slots[i] = { mark: 0, a: null, kind: f.kind, t: 0, gone: false, wait: true, show: 1, team: f.team, off: new THREE.Vector3(), way: new THREE.Vector3() }), scene = this.scene, a = await this.lend(f.kind); s.wait = false; if (this.scene !== scene || this.slots[i] !== s) { this.give(f.kind, a); return }
    s.a = a; s.team = f.team; this.paint(a, f.team); this.men[i] = a; scene!.add(a.root)
  }
  private paint(a: Actor, team: number) { a.look.team.set(this.team[team] ?? '#c8a878'); a.look.teamAmt = team < 2 ? 0.55 : 0 }
  retint(m: Match | null) { this.slots.forEach((s, i) => { if (s?.a && m?.f[i]) this.paint(s.a, m.f[i].team) }) }
  hear(e: Ev) { for (let i = 0; i < this.men.length; i++) this.men[i]?.on(e, i) }
  frame(m: Match, view: View, dt: number, cam: THREE.PerspectiveCamera, seen?: ArrayLike<number>) {
    const d = dt * m.pace
    for (let i = 0; i < m.f.length; i++) {
      const f = m.f[i]; let s = this.slots[i]; const dead = f.stance === 'dead'
      if (!s || (!s.a && !s.wait && !dead)) { void this.take(f, i); continue } const a = s.a; if (!a) continue; if (s.team !== f.team) { s.team = f.team; this.paint(a, f.team) }
      if (dead) {
        // Whoever lies on the ground lies there a breath; whoever was in the air is seen to go on falling.
        if (s.t === 0) { s.off.set(0, 0, 0); s.way.set(f.v.x, f.v.y, f.v.z).clampLength(0, 26) } s.t += dt; const beast = a instanceof Beast, hold = beast ? a.rubble : f.grounded ? 0.75 : 1,
          k0 = Math.min(d, 0.05); if (!beast && !f.grounded) { s.way.y -= 20 * k0; s.way.multiplyScalar(Math.exp(-0.5 * k0)); const o = s.off, y = o.y; o.addScaledVector(s.way, k0); const g = (m as unknown as { g?: { below(t: unknown, x: number, y: number, z: number, up: number, down: number): boolean } }).g, t = HIT; if (g?.below(t, f.p.x + o.x, f.p.y + y, f.p.z + o.z, 0.6, Math.max(0.05, y - o.y)) && o.y < y) { o.y = t.p.y - f.p.y; s.way.set(s.way.x * 0.5, 0, s.way.z * 0.5) } } const k = clamp((s.t - hold) / 0.5, 0, 1); a.look.dissolve = k; if (k >= 1) { a.root.visible = false; if (f.kind === 'golem' || f.kind === 'titan') { if (s.t > hold + 1) { this.give(s.kind, a); s.a = null; this.men[i] = undefined } } continue }
      } else if (s.t > 0) { s.t = 0; s.show = 0; a.root.visible = true }
      else if (s.show < 1) { s.show = Math.min(1, s.show + dt / 0.45); a.look.dissolve = 1 - s.show } else if (a.look.dissolve > 0) a.look.dissolve = 0
      a.watch(cam.position, cam.fov); a.update(f, d, view.k, view.f[i]); if (dead && !f.grounded && s.t > 0) a.root.position.add(s.off); a.look.flash = Math.min(a.look.flash, !this.flash ? 0.16 : i === m.you ? 0.3 : 0.4)
      // broken bodies smoulder; the newly risen shine until they may be hurt
      const L = a.look; L.lift = f.broken ? 0.16 + 0.12 * Math.sin(m.t * 11) : f.safe > 0 && m.phase === 'play' ? 0.22 + 0.12 * Math.sin(m.t * 14) : 0; if (L.lift) L.liftColor.set(f.broken ? 0xff5a3c : 0xbfeaff)
      // Near you a figure needs no help; the farther off, the firmer its squad's edge. Friends show through cover, foes only where the eye could reach them: through leaves and flowers, never through a hill.
      const mine = f.team === m.f[m.you].team, far = a.root.position.distanceTo(cam.position) * cam.fov / 58, can = mine || !seen || seen[i] === 1, want = i === m.you || f.team > 1 ? 0 : clamp((far - 7) / 22, 0.12, 1) * (mine ? 0.6 : 1); s.mark += (want * (can ? 1 : 0.5) - s.mark) * Math.min(1, dt * 6); a.find(s.mark, can && i !== m.you && f.team < 2)
      // whoever steps between the lens and you thins out, and so lets you be seen
      if (i !== m.you) L.fade += ((m.f[m.you].stance !== 'dead' && this.covers(f.p, BODY[f.kind], view.f[m.you].p, cam.position) ? 0.3 : 1) - L.fade) * Math.min(1, dt * 9)
    }
    // the nearest bodies press the grass
    for (let k = 0; k < SLOTS; k++) { const f = m.f[k], p = view.f[k]?.p; if (!f || !p || f.stance === 'dead') setActor(k, 0, -1e4, 0, 0); else setActor(k, p.x, p.y, p.z, f.grounded ? BODY[f.kind].r * 1.5 : 0) }
  }
  private covers(p: V3, b: { r: number; h: number }, you: V3, eye: V3) { const x = you.x - eye.x, z = you.z - eye.z, u = p.x - eye.x, w = p.z - eye.z, t = (u * x + w * z) / (x * x + z * z || 1), y = eye.y + (you.y + 1 - eye.y) * t; return t > 0 && t < 0.88 && Math.hypot(u - x * t, w - z * t) < b.r + 0.25 && y > p.y - 0.3 && y < p.y + b.h + 0.2 }
  leave() { this.slots.forEach((s) => s?.a && this.give(s.kind, s.a)); this.slots.length = this.men.length = 0; this.scene = null; for (let k = 0; k < SLOTS; k++) setActor(k, 0, -1e4, 0, 0) }
  /** Before a place goes: nobody in the store may hold on to it. */
  forget() { for (const l of this.free.values()) for (const a of l) shed(a.root) }
  /** Figures waiting in the store. */
  get waiting() { const l: THREE.Object3D[] = []; for (const a of this.free.values()) if (a[0] && !a[0].root.parent) l.push(a[0].root); return l }
  get kept() { let n = 0; for (const l of this.free.values()) n += l.length; return n + this.men.filter(Boolean).length }
}
const HIT = { hit: false, t: 0, n: { x: 0, y: 1, z: 0 }, p: { x: 0, y: 0, z: 0 }, surf: 0, raised: 0 }
const fresh = (a: Actor) => { const L = a.look; L.flash = L.dissolve = L.lift = L.mark = 0; a.find(0, false); L.fade = L.ink = L.glow = 1; a.root.visible = true; a.pose = ''; a.aiming = true; return a }
