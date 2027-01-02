import * as THREE from 'three/webgpu'
import { BODY, type Hero, type ModeId } from '../core/types'
import { Engine } from '../render/engine'
import { makeSky, type SkyName } from '../render/sky'
import { ActionCamera } from '../render/camera'
import { celMaterial } from '../render/cel'
import { createMatch, flatMap, tickMatch, viewOf } from '../sim'
import type { Actor } from './actor'
import { figure } from './beast'
// ?scene=fight&hero=wren&skip=4&seed=3&sky=crest — real rules, real bots, real bodies on the test ground: for judging movement as it is played. Everyone without a figure of their own borrows Wren's.
export default async function (canvas: HTMLCanvasElement) {
  const q = new URLSearchParams(location.search), e = await Engine.create(canvas, 'medium'), map = flatMap(), m = createMatch({ mode: (q.get('mode') ?? 'war') as ModeId, map, size: +(q.get('size') ?? 2) as 1 | 2 | 3, hero: (q.get('hero') ?? 'wren') as Hero, tier: 2, seed: +(q.get('seed') ?? 3), auto: true }), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 2500), arm = new ActionCamera(cam); e.auto = false; e.resize(innerWidth, innerHeight)
  const sky = await makeSky((q.get('sky') ?? 'crest') as SkyName, e.renderer, { quality: e.quality }); sky.apply(s); e.setSky(sky); const g = map.ground.toNonIndexed(); g.computeVertexNormals(); const floor = new THREE.Mesh(g, celMaterial({ kind: 'stone', color: 0x6d7f4a, side: THREE.DoubleSide })); floor.receiveShadow = true; s.add(floor)
  const own = (q.get('own') ?? 'wren').split(','), men: Actor[] = []; for (let k = 0; k < +(q.get('skip') ?? 4) * 60; k++) tickMatch(m)
  const view = viewOf(m), stat = { ms: 0, n: 0, bad: 0, top: 0, acts: {} as Record<string, number> }, V = new THREE.Vector3(), who = +(q.get('who') ?? 0), far = (_o: unknown, _d: unknown, d: number) => d
  const man = async (i: number) => { const f = m.f[i], a = figure(own.includes(f.kind) || f.kind === 'golem' || f.kind === 'titan' ? f.kind : 'wren', f.team ? 0xff5a48 : 0x4db2ff); men[i] = a; s.add(a.root); await a.load() }; for (let i = 0; i < m.f.length; i++) await man(i)
  const frame = (dt: number) => {
    view.step(dt, undefined, (m) => { for (const ev of m.events) for (let i = 0; i < men.length; i++) men[i]?.on(ev, i) }); const t = performance.now()
    for (let i = 0; i < m.f.length; i++) { const f = m.f[i], a = men[i]; if (!a) { void man(i); continue } a.watch(cam.position, cam.fov); a.update(f, dt * m.pace, view.k, view.f[i]); if (f.act) stat.acts[f.act] = (stat.acts[f.act] ?? 0) + 1; if (!Number.isFinite(a.head.x + a.hand.left.y + a.hand.right.z)) stat.bad++; stat.top = Math.max(stat.top, Math.hypot(a.head.x - f.p.x, a.head.y - f.p.y, a.head.z - f.p.z)) } stat.ms += performance.now() - t; stat.n++
    const f = m.f[who]; V.copy(view.f[who].p as any); arm.update(dt, { p: V, v: f.v, h: BODY[f.kind].h }, Math.atan2(f.aim.x, f.aim.z), +(q.get('pitch') ?? -0.12), far as any)
  }
  const w = window as any; w.engine = e; w.stat = stat; w.m = m; w.men = men; w.backend = e.backend; w.advance = (n: number) => { for (let k = 0; k < n; k++) frame(1 / 60); return JSON.stringify({ ...stat, each: stat.ms / stat.n / m.f.length }) }; w.step = async (dt: number) => { frame(dt); e.render(s, cam, dt) }; w.grab = (W: number, H: number) => e.grab(s, cam, W, H)
  if (q.has('live')) { let l = performance.now(); const loop = (n: number) => { const dt = Math.min(0.05, (n - l) / 1000); l = n; frame(dt); e.render(s, cam, dt); requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
  w.ready = true
}
