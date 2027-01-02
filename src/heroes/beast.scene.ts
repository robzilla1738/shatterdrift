import * as THREE from 'three/webgpu'
import { BODY, type Act, type Fighter, type Kind, type Quality, type Stance } from '../core/types'
import { Engine } from '../render/engine'
import { makeSky, type SkyName } from '../render/sky'
import { Actor, standIn } from './actor'
import { Beast } from './beast'
// ?scene=beast&kind=golem|titan  &pose=idle&t=1 (a clip) or &act=slam&actT=34 or &stance=stun|dead&t= or &v=4.4  &n=6&span=1.1 (a strip over time)  &turn= &eye= &at= &dist= &fov=  &team=0|1  &build=small|plain|brute|elder  &men=1 (Wren for size)  &sky=hollow  &lod=  &far= (slam target ahead)
export default async function (canvas: HTMLCanvasElement) {
  const a = new URLSearchParams(location.search), g = (k: string, d: string) => a.get(k) ?? d, kind = g('kind', 'golem') as Kind, big = kind === 'titan', H = BODY[kind].h, e = await Engine.create(canvas, g('q', 'medium') as Quality); e.auto = false; e.resize(innerWidth, innerHeight)
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(+g('fov', '30'), innerWidth / innerHeight, 0.05, 2500), sky = await makeSky(g('sky', 'crest') as SkyName, e.renderer, { quality: e.quality }); sky.apply(s); e.setSky(sky)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(80, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x5b6b3a, roughness: 1 })); ground.receiveShadow = true; s.add(ground)
  const n = +g('n', '1'), t0 = +g('t', '1'), span = +g('span', '1'), gap = +g('gap', String(H * 1.15)), v = +g('v', '0'), all: { a: Beast; f: Fighter }[] = [], builds = g('build', '').split(',')
  for (let i = 0; i < n; i++) {
    const A = await new Beast(kind, a.has('team') ? +g('team', '0') ? 0xff5a48 : 0x4db2ff : undefined).load(), f = standIn(kind); f.team = a.has('team') ? +g('team', '0') : 15; f.id = i; f.yaw = +g('yaw', '0') * Math.PI / 180; f.aim = { x: Math.sin(f.yaw), y: 0, z: Math.cos(f.yaw) }; f.dir = { ...f.aim }; s.add(A.root); A.build = (builds[i % builds.length] || '') as any; const act = g('act', '') as Act, t = t0 + (n > 1 ? span * i / (n - 1) : 0), x = (i - (n - 1) / 2) * gap
    f.p.x = x; f.v = { x: Math.sin(f.yaw) * v, y: 0, z: Math.cos(f.yaw) * v }; f.stance = 'ground'; if (a.has('pose')) A.pose = g('pose', 'idle'); A.update(f, 1 / 60); if (!a.has('wake')) for (let k = 0; k < 220; k++) A.update(f, 1 / 60)
    const ticks = act ? Math.round(+g('actT', '0') + (n > 1 ? span * 60 * i / (n - 1) : 0)) : Math.round(t * 60); if (a.has('far')) (f as any).from = { x: x + Math.sin(f.yaw) * +g('far', '5'), y: 0, z: Math.cos(f.yaw) * +g('far', '5') }; f.stance = g('stance', 'ground') as Stance; if (a.has('pose')) { A.pose = ''; A.update(f, 1 / 60); A.pose = g('pose', 'idle') }
    for (let k = 0; k < ticks; k++) { f.act = act; f.actT = k; if (act === 'beam') f.hook = { x: x + Math.sin(f.yaw) * 14, y: 0, z: Math.cos(f.yaw) * 14 }; A.update(f, 1 / 60, 1) } if (a.has('lod')) A.setLevel(+g('lod', '0')); all.push({ a: A, f })
  }
  if (a.has('men')) { const w = await new Actor('wren', 0x4db2ff).load(), f = standIn('wren'); f.p = { x: +g('mx', String(H * 0.55)), y: 0, z: +g('mz', String(H * 0.35)) }; f.yaw = Math.PI; for (let k = 0; k < 40; k++) w.update(f, 1 / 60); s.add(w.root) }
  const turn = +g('turn', '25') * Math.PI / 180, wide = n > 1 ? gap * n : 0, r = Math.max(H * 1.3, wide / c.aspect) / 2 / Math.tan(c.fov * Math.PI / 360) * +g('dist', '1') + H * 0.3; c.position.set(Math.sin(turn) * r, +g('eye', String(H * 0.5)), Math.cos(turn) * r); c.lookAt(0, +g('at', String(H * 0.5)), +g('atz', '0'))
  const w = window as any; w.engine = e; w.all = all; w.step = async (dt: number) => { e.render(s, c, dt) }; w.grab = (W: number, h: number) => e.grab(s, c, W, h); w.backend = e.backend; w.ready = true; void big
}
