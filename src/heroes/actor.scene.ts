import * as THREE from 'three/webgpu'
import { Engine } from '../render/engine'
import { makeSky, type SkyName } from '../render/sky'
import { setLook } from '../render/cel'
import { Actor, SHOW, standIn } from './actor'
import type { Act, Fighter, Kind, Quality, Stance } from '../core/types'
// ?scene=actor&kind=wren&clip=idle&view=front|back|side|three|face|play|sheet|strip&t=0&yaw=0&sky=crest — one figure to look at (&turn= degrees round it, &eye= height, &at= height looked at, &gap= between copies). With act=beam&actT=5&seq=0, stance=tumble, v=8,0,2 it is driven as the game drives it. live=1 turns it in real time.
export default async function (canvas: HTMLCanvasElement) {
  const a = new URLSearchParams(location.search), g = (k: string, d: string) => a.get(k) ?? d, kind = g('kind', 'wren') as Kind, view = g('view', 'front'), e = await Engine.create(canvas, g('q', 'medium') as Quality); e.auto = false; e.resize(innerWidth, innerHeight)
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(+g('fov', '28'), innerWidth / innerHeight, 0.05, 2500), sky = await makeSky(g('sky', 'crest') as SkyName, e.renderer, { quality: e.quality }); sky.apply(s); e.setSky(sky)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(30, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x5b6b3a, roughness: 1 })); ground.receiveShadow = true; s.add(ground)
  const views: Record<string, [number, number, number, number, number]> = { front: [0, 1.1, 4.3, 0.95, 28], back: [180, 1.7, 4.3, 0.95, 28], side: [90, 1.1, 4.3, 0.95, 28], three: [35, 1.2, 4.3, 0.95, 28], face: [18, 1.68, 1.5, 1.66, 20], bust: [25, 1.6, 2.2, 1.45, 24], play: [180, 2.5, 6, 1.35, 50], low: [-30, 0.5, 3.6, 1.0, 34], hands: [20, 1.3, 2.3, 1.15, 30], rear: [205, 1.9, 2.6, 1.3, 30] }
  const many = view === 'sheet' ? 5 : view === 'strip' ? +g('n', '8') : 1, acts: { a: Actor; f: Fighter }[] = [], V = (g('v', '0,0,0')).split(',').map(Number), gap = +g('gap', view === 'strip' ? '1.25' : '1.35')
  for (let i = 0; i < many; i++) {
    const A = await new Actor(kind, a.has('team') ? +g('team', '0') : undefined).load(), f = standIn(kind); s.add(A.root); f.v = { x: V[0], y: V[1], z: V[2] }; f.stance = g('stance', 'ground') as Stance; f.grounded = g('ground', f.stance === 'ground' || f.stance === 'slide' || f.stance === 'stun' ? '1' : '0') === '1'; f.act = g('act', '') as Act; f.seq = +g('seq', '0'); f.actT = +g('actT', '0'); const ay = +g('aimy', '0'), ax = +g('aimx', '0'); f.aim = { x: Math.sin(ax) * Math.cos(ay), y: Math.sin(ay), z: Math.cos(ax) * Math.cos(ay) }; if (g('act', '') === '' && V.every((x) => !x) && f.stance === 'ground') A.pose = g('clip', SHOW[kind] ?? 'idle'); if (a.has('yaw') || many === 1) f.yaw = +g('yaw', '0'); f.dir = { x: +g('dx', '0'), y: 0, z: +g('dz', '1') }
    f.p.x = (i - (many - 1) / 2) * gap; if (view === 'sheet') f.yaw = [0, 0.6, 1.57, Math.PI, 3.9][i]; else if (view === 'strip') { f.yaw = +g('yaw', '0.9') } acts.push({ a: A, f })
  }
  const p = views[view] ?? (many > 1 ? [0, 1.25, 0, 0.95, 30] : views.front), set = () => { let r = p[2]; c.fov = p[4]; if (many > 1) { const w = gap * many; r = w / 2 / Math.tan(c.fov * Math.PI / 360) / c.aspect } const t = +g('turn', String(p[0])) * Math.PI / 180; c.position.set(Math.sin(t) * r, +g('eye', String(p[1])), Math.cos(t) * r); c.lookAt(0, +g('at', String(p[3])), 0); if (a.has('dist')) c.position.multiplyScalar(+g('dist', '1')); c.updateProjectionMatrix() }; set()
  const w = window as any; w.engine = e; w.actors = acts; w.setLook = setLook; if (a.has('lod')) acts.forEach((x) => x.a.setLevel(+g('lod', '0'))); const t0 = +g('t', '0'), span = +g('span', '0.5'), warm = +g('warm', '40')
  // settle the cloth, each copy a little further on than the last
  acts.forEach(({ a: A, f }, i) => { const go = (many > 1 && view === 'strip' ? t0 + span * i / many : t0), n = warm + Math.round(go * 60); const act = f.act, at = f.actT; for (let k = 0; k < n; k++) { if (act) { f.act = k < warm ? '' : act; f.actT = k < warm ? 0 : Math.min(many > 1 ? k - warm : k - warm + at, 9999) } f.p.x += V[0] / 60; f.p.y += 0; f.p.z += V[2] / 60; A.update(f, 1 / 60, 1) } const back = n / 60; f.p.x -= V[0] * back; f.p.z -= V[2] * back; A.root.position.set(f.p.x, f.p.y, f.p.z); if (act) { f.act = act; f.actT = many > 1 ? Math.round(go * 60) : at; for (let k = 0; k < (many > 1 ? 1 : at); k++) { if (many === 1) f.actT = k + 1; A.update(f, 1 / 60, 1) } } })
  if (a.has('blink')) acts.forEach((x) => (x.a.lids.v = +g('blink', '0')))
  const draw = (dt: number) => e.render(s, c, dt); w.step = async (dt: number) => { if (a.has('run')) acts.forEach((x) => x.a.update(x.f, dt, 1)); draw(dt) }; w.grab = (W: number, H: number) => e.grab(s, c, W, H); w.backend = e.backend
  if (a.has('live')) { let l = performance.now(), yaw = 0; const loop = (n: number) => { const dt = Math.min(0.05, (n - l) / 1000); l = n; yaw += dt * 0.6; acts.forEach((x) => { if (!a.has('yaw')) x.f.yaw = yaw; x.a.update(x.f, dt, 1) }); draw(dt); requestAnimationFrame(loop) }; requestAnimationFrame(loop) }
  w.ready = true
}
