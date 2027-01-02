// The sim with its skin off: capsules, hit shapes, fields and shots, playable. ?scene=sim&hero=wren&mode=range|war&auto=1&tier=1&seed=3&skip=seconds
import * as THREE from 'three/webgpu'
import { BODY, type Hero, type ModeId, type Tier } from '../core/types'
import { Input } from '../core/input'
import { ActionCamera } from '../render/camera'
import { grab } from '../render/grab'
import { HAND, SOLID, Steady, aimPad, chooseRelic, createMatch, flatMap, risen, shaken, tickMatch, touch, trace, viewOf, type Sim } from './index'
const HUE: Record<string, number> = { wren: 0x55c28a, vane: 0xf0d040, bastion: 0x9aa4b4, sera: 0x4fc0e8, kael: 0xff7a3c, golem: 0x8a7a66, titan: 0x6a5a88 }, EL: Record<string, number> = { bolt: 0xfff070, steel: 0xc8d4e0, stone: 0xc09860, water: 0x58b8f0, wind: 0xa8f0dc, fire: 0xff7030, void: 0xa060ff, aether: 0x60ffa0, ice: 0xb0ecff }
export default async function (canvas: HTMLCanvasElement, ui: HTMLElement) {
  const q = new URLSearchParams(location.search), r = new THREE.WebGPURenderer({ canvas, antialias: true, forceWebGL: q.has('gl') }); await r.init(); r.shadowMap.enabled = true
  const map = flatMap(), m = createMatch({ mode: (q.get('mode') ?? 'range') as ModeId, map, size: 3, hero: (q.get('hero') ?? 'wren') as Hero, tier: +(q.get('tier') ?? 1) as Tier, seed: +(q.get('seed') ?? 3), auto: q.has('auto') }) as Sim
  const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(58, 1, 0.1, 400), arm = new ActionCamera(cam), sun = new THREE.DirectionalLight(0xfff0d8, 3); s.background = new THREE.Color(0x9cc8e4); s.fog = new THREE.Fog(0x9cc8e4, 70, 230)
  sun.position.set(30, 60, 20); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, far: 160 }); sun.shadow.normalBias = 0.05; s.add(sun, new THREE.HemisphereLight(0xd8ecff, 0x6a7a58, 1.6))
  // ── the floor, coloured by what it is ──
  const g = map.ground.toNonIndexed(), col = new Float32Array(g.getAttribute('position').count * 3), C = new THREE.Color(); g.computeVertexNormals()
  for (let t = 0; t < map.surf.length; t++) { C.set(map.surf[t] === 0 ? ((Math.floor(t / 2) + Math.floor(t / 22)) % 2 ? 0x86b366 : 0x7ca85e) : 0xa39c90); for (let k = 0; k < 3; k++) C.toArray(col, (t * 3 + k) * 3) } g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  const floor = new THREE.Mesh(g, new THREE.MeshToonNodeMaterial({ vertexColors: true, side: THREE.DoubleSide })); floor.receiveShadow = floor.castShadow = true; s.add(floor)
  for (const l of map.rails) { const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.pts.map((p) => new THREE.Vector3(p.x, p.y, p.z))), 90, 0.07, 6), new THREE.MeshBasicNodeMaterial({ color: 0xd8fff4 })); s.add(t) }
  const ring = (x: number, y: number, z: number, rad: number, c: number) => { const o = new THREE.Mesh(new THREE.RingGeometry(rad - 0.14, rad, 48), new THREE.MeshBasicNodeMaterial({ color: c, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })); o.rotation.x = -Math.PI / 2; o.position.set(x, y + 0.04, z); s.add(o); return o }
  for (const k of map.geysers) ring(k.p.x, k.p.y, k.p.z, k.r, 0xffffff); const wells = m.goals.map((w) => ring(w.p.x, w.p.y, w.p.z, w.r, 0xffffff))
  // ── bodies ──
  const TEAM = [0x4db2ff, 0xff4f42], men: { o: THREE.Group; body: THREE.Mesh; mat: THREE.MeshToonNodeMaterial; nose: THREE.Mesh; bar: THREE.Mesh; id: number }[] = []
  const man = (i: number) => { if (men[i]) return men[i]; const f = m.f[i], b = BODY[f.kind], o = new THREE.Group(), mat = new THREE.MeshToonNodeMaterial({ color: HUE[f.kind] }), body = new THREE.Mesh(new THREE.CapsuleGeometry(b.r, b.h - b.r * 2, 6, 20), mat), c = TEAM[f.team] ?? 0xffe08a; body.position.y = b.h / 2; body.castShadow = true
    const nose = new THREE.Mesh(new THREE.BoxGeometry(b.r * 0.5, b.r * 0.35, b.r * 1.1), new THREE.MeshBasicNodeMaterial({ color: c })); nose.position.set(0, b.h * 0.82, b.r * 0.9); const belt = new THREE.Mesh(new THREE.TorusGeometry(b.r * 1.03, 0.05, 6, 24), nose.material); belt.rotation.x = Math.PI / 2; belt.position.y = b.h * 0.5; const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.09, 0.02), new THREE.MeshBasicNodeMaterial({ color: c })); s.add(bar); o.add(body, nose, belt); s.add(o); return (men[i] = { o, body, mat, nose, bar, id: i }) }
  // ── shots, fields and blows, drawn from small pools ──
  type Pool = { all: THREE.Mesh[]; n: number }; const pools = new Map<string, Pool>()
  const SHAPE: Record<string, () => THREE.BufferGeometry> = { ball: () => new THREE.IcosahedronGeometry(1, 2), box: () => new THREE.BoxGeometry(2, 2, 2), tube: () => new THREE.CylinderGeometry(1, 1, 1, 28, 1, true), rod: () => new THREE.CylinderGeometry(1, 1, 1, 10), disc: () => new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), line: () => new THREE.BoxGeometry(0.06, 0.06, 1).translate(0, 0, 0.5) }
  const draw3 = (shape: string, c: number, a: number, wire = false) => { const k = shape + c + (a < 1) + wire; let p = pools.get(k); if (!p) pools.set(k, (p = { all: [], n: 0 })); let o = p.all[p.n]; if (!o) { o = new THREE.Mesh(SHAPE[shape](), a < 1 || wire ? new THREE.MeshBasicNodeMaterial({ color: c, transparent: true, opacity: a, wireframe: wire, depthWrite: false, side: THREE.DoubleSide }) : new THREE.MeshToonNodeMaterial({ color: c })); o.castShadow = a === 1 && !wire; p.all.push(o); s.add(o) } p.n++; o.visible = true; o.rotation.set(0, 0, 0); return o }
  const beams: { a: THREE.Vector3; b: THREE.Vector3; c: number; t: number }[] = [], swings: { x: number; y: number; z: number; r: number; t: number }[] = []; let feed: string[] = []
  trace.on = true
  const input = new Input(canvas), eye = touch(), steady = new Steady(), ray = (o: THREE.Vector3Like, d: THREE.Vector3Like, far: number) => (m.g.sight(eye, o, d, far) ? eye.t : far), V = new THREE.Vector3()
  input.yaw = m.f[0].yaw; input.pitch = -0.16; canvas.addEventListener('click', () => input.lock()); (['pick1', 'pick2', 'pick3'] as const).forEach((a, k) => input.on(a, (d) => d && m.f[0].offer && chooseRelic(m, 0, k)))
  for (let k = 0; k < +(q.get('skip') ?? 0) * 60; k++) tickMatch(m)
  const view = viewOf(m), text = document.createElement('pre'), cross = document.createElement('div'); text.style.cssText = 'position:fixed;left:14px;top:10px;margin:0;font:12px/1.45 ui-monospace,monospace;color:#10202c;text-shadow:0 0 4px #fff8;white-space:pre'; cross.style.cssText = 'position:fixed;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:3px;background:#fff;box-shadow:0 0 0 1.5px #0008'; ui.append(text, cross)
  const size = () => { r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix() }; size(); addEventListener('resize', size)
  const before = () => { const p = m.pads[0]; if (m.f[0].bot) return; input.fill(p); aimPad(m, 0, cam.position, arm.dir, p) }
  const after = () => {
    for (const h of trace.list) swings.push({ x: h.x, y: h.y, z: h.z, r: h.r, t: 0.16 }); trace.list.length = 0
    for (const e of m.events) {
      if (e.k === 'fire' && e.to) beams.push({ a: new THREE.Vector3(e.p.x, e.p.y, e.p.z), b: new THREE.Vector3(e.to.x, e.to.y, e.to.z), c: EL.aether, t: 0.1 })
      if (e.k === 'hit' && (e.who === 0 || e.other === 0)) arm.kick(e.d, Math.min(e.mag / 90, 0.5)); if (e.k === 'ko') feed.unshift(`${e.who >= 0 ? m.f[e.who].name : '-'} > ${m.f[e.other].name}  ${e.how}`); if (e.k === 'match' && e.what !== 'minute') feed.unshift(e.what + (e.team >= 0 ? ' ' + 'AB'[e.team] : '') + (e.x ? ' ' + Math.round(e.x) : '')); if (e.k === 'spawn' && e.who === 0) { arm.cut(); input.yaw = m.f[0].yaw } }
    feed = feed.slice(0, 7)
  }
  const frame = (dt: number) => {
    input.frame(dt); const me = m.f[0]; if (me.bot) input.yaw = Math.atan2(me.aim.x, me.aim.z); else { steady.look(m, 0, cam.position, arm.dir); input.drag = steady.near; if (input.device !== 'keys') { input.yaw += steady.yaw * 0.55; input.pitch += steady.pitch * 0.55 } }
    view.step(dt, before, after); V.copy(view.f[0].p); arm.update(dt, { p: V, v: me.v, h: BODY[me.kind].h }, input.yaw, input.pitch, ray); paint(dt)
  }
  const paint = (dt: number) => {
    for (const p of pools.values()) { for (const o of p.all) o.visible = false; p.n = 0 }
    for (let i = 0; i < m.f.length; i++) { const f = m.f[i], o = man(i), w = view.f[i], b = BODY[f.kind], on = f.stance !== 'dead'; o.o.visible = o.bar.visible = on; if (!on) continue; o.o.position.set(w.p.x, w.p.y, w.p.z); o.o.rotation.set(0, w.yaw, 0); const low = f.stance === 'slide' || f.stance === 'crouch'; o.o.scale.set(low ? 1.15 : 1, low ? 0.62 : 1, low ? 1.15 : 1); if (f.stance === 'tumble' || f.stance === 'stun') o.o.rotation.x = f.stance === 'tumble' ? -0.9 : -0.25; if (f.stop > 0) o.o.position.x += Math.sin(m.tick * 2.3) * 0.06
      o.mat.color.set(f.stop > 0 ? 0xffffff : f.x.frozen > 0 ? 0xb0ecff : f.broken ? 0xd02840 : f.safe > 0 && m.tick % 8 < 4 ? 0xffffff : HUE[f.kind]); o.bar.position.set(w.p.x, w.p.y + b.h + 0.4, w.p.z); o.bar.quaternion.copy(cam.quaternion); o.bar.scale.set(Math.max(f.hp / f.hpMax, 0.02) * 1.2, 1, 1)
      if (f.hook && (f.stance === 'grapple' || f.act === 'e')) line(w.p.x, w.p.y + 1.3, w.p.z, f.hook.x, f.hook.y, f.hook.z, 0xffa050) }
    for (const p of m.proj) { const c = draw3('ball', EL[p.el] ?? 0xffffff, 1); view.at(c.position as any, p); c.scale.setScalar(p.kind === 'boulder' ? 0.55 + p.power * 0.12 : p.kind === 'gem' ? 0.2 : Math.max(p.r * 0.6, 0.12)) }
    for (const z of m.zones) {
      const so = SOLID[z.kind]; if (so) { const h = risen(z), o = draw3(z.kind === 'wall' ? 'box' : 'rod', 0xb09a78, 1); o.position.set(z.p.x, z.p.y + h / 2, z.p.z); o.scale.set(so[0], z.kind === 'wall' ? h / 2 : h, so[1]); o.rotation.y = Math.atan2(z.dir.x, z.dir.z); continue }
      if (z.kind === 'dome' || z.kind === 'eye' || z.kind === 'orb') { const o = draw3('ball', z.kind === 'dome' ? 0xa060ff : 0x7fd8ff, 0.16); o.position.set(z.p.x, z.p.y, z.p.z); o.scale.setScalar(z.r); continue }
      if (z.kind === 'hand') { for (let k = 0; k < 4; k++) { const o = draw3('rod', 0x9a8468, 1), a = k * Math.PI / 2 + 0.5, h = 3.4 * Math.min(z.t * 5, 1); o.position.set(z.p.x + Math.sin(a) * 1.5, z.p.y + h / 2, z.p.z + Math.cos(a) * 1.5); o.scale.set(0.45, h, 0.45); o.rotation.set(-Math.cos(a) * 0.3, 0, Math.sin(a) * 0.3) } void HAND }
      if (z.kind === 'updraft') { const o = draw3('tube', 0xd8fff4, 0.2); o.position.set(z.p.x, z.p.y + 8, z.p.z); o.scale.set(z.r, 16, z.r) } const o = draw3('disc', z.kind === 'tell' ? 0xff3020 : EL.ice, 0.85); o.position.set(z.p.x, z.p.y + 0.06, z.p.z); o.scale.setScalar(z.r) }
    for (const h of swings) { h.t -= dt; const o = draw3('ball', 0xff2050, 0.35, true); o.position.set(h.x, h.y, h.z); o.scale.setScalar(h.r) } while (swings.length && swings[0].t <= 0) swings.shift()
    for (const b of beams) { b.t -= dt; line(b.a.x, b.a.y, b.a.z, b.b.x, b.b.y, b.b.z, b.c) } while (beams.length && beams[0].t <= 0) beams.shift()
    m.goals.forEach((g, k) => (wells[k].material as THREE.MeshBasicNodeMaterial).color.set(g.team < 0 ? 0xffffff : TEAM[g.team]))
    const f = m.f[0], cd = (k: 'q' | 'e' | 'r' | 'shift' | 'alt') => `${input.label(k)} ${k === 'r' ? Math.round(f.ult * 100) + '%' : f.cd[k] > 0 ? f.cd[k].toFixed(1) : 'ready'}`, mn = Math.floor(m.clock / 60), sc = Math.floor(m.clock % 60)
    text.textContent = `${f.kind}  hp ${f.hp.toFixed(0)}  shaken ${shaken(f).toFixed(0)}%  energy ${f.energy.toFixed(0)}  ${f.stance}${f.act ? ' / ' + f.act + ' ' + f.actT : ''}  ${Math.hypot(f.v.x, f.v.z).toFixed(1)} m/s\n${(['q', 'e', 'r', 'shift', 'alt'] as const).map(cd).join('   ')}\n${m.mode} ${m.phase} act ${m.act}  ${mn}:${String(sc).padStart(2, '0')}  ${m.score.map(Math.round).join(' : ')}  ${f.offer ? '\nRELIC: ' + f.offer.ids.map((x, k) => `[${k + 1}] ${x}`).join('  ') : ''}\n\n${feed.join('\n')}`
  }
  const line = (x: number, y: number, z: number, a: number, b: number, c: number, hue: number) => { const o = draw3('line', hue, 0.9), l = Math.hypot(a - x, b - y, c - z); o.position.set(x, y, z); o.lookAt(a, b, c); o.scale.set(1, 1, l) }
  const draw = () => r.render(s, cam), w = window as any; let last = performance.now(), hand = false
  w.step = async (dt: number) => { hand = true; frame(dt); draw() }; w.match = m; w.input = input; w.grab = (W: number, H: number) => grab(r, draw, W, H); w.backend = (r.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2'; frame(1 / 60); draw(); w.ready = true
  r.setAnimationLoop(() => { const t = performance.now(); if (!hand) { frame((t - last) / 1000); draw() } last = t })
}
