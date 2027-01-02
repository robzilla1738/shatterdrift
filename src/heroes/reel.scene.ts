import * as THREE from 'three/webgpu'
import { B, BODY, TICK, type Hero, type Kind, type Quality } from '../core/types'
import { Engine } from '../render/engine'
import { makeSky, type SkyName } from '../render/sky'
import { celMaterial } from '../render/cel'
import { createMatch, flatMap, tickMatch, viewOf, type Sim } from '../sim'
import { Actor, SHOW, standIn } from './actor'
import { figure } from './beast'
// ?scene=reel&kind=wren&foe=kael — real rules in an empty room, filmed as a contact sheet: for judging motion. From a driver:
//   await reel((k, h) => { if (k === 0) h.go(0, 0, 1); if (k === 60) h.press(0, h.B.JUMP) }, { n: 24, every: 3, yaw: 60 })
// `h`: m (the match), press, go, aim, place, hurl, pose. Every tile follows `who`. `row({ kinds, clips, view })` stands figures side by side in the light of hero select.
type Opt = { n?: number; every?: number; from?: number; cols?: number; w?: number; h?: number; yaw?: number; eye?: number; at?: number; dist?: number; fov?: number; who?: number; /** The camera turns with the body. */ tied?: boolean; /** Looks at the head, wherever it goes. */ head?: boolean; /** The full picture with shade and lens work, far slower. */ fine?: boolean; /** The other one shows too. */ both?: boolean }
export default async function (canvas: HTMLCanvasElement) {
  const q = new URLSearchParams(location.search), e = await Engine.create(canvas, (q.get('q') ?? 'medium') as Quality), map = flatMap(), s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.05, 2500); e.auto = false; e.resize(innerWidth, innerHeight)
  const sky = await makeSky((q.get('sky') ?? 'crest') as SkyName, e.renderer, { quality: e.quality }); sky.apply(s); e.setSky(sky); const g = map.ground.toNonIndexed(); g.computeVertexNormals(); const floor = new THREE.Mesh(g, celMaterial({ kind: 'stone', color: 0x6d7f4a, side: THREE.DoubleSide })); floor.receiveShadow = true; s.add(floor)
  const sheet = document.createElement('canvas'), ctx = sheet.getContext('2d')!; sheet.style.cssText = 'position:fixed;left:0;top:0'; document.body.append(sheet)
  const lines = new THREE.GridHelper(80, 80, 0x2b3520, 0x46552f); lines.position.y = 0.006; s.add(lines); const suns: THREE.Light[] = []; s.traverse((o) => { if ((o as THREE.Light).isLight && o.castShadow) suns.push(o as THREE.Light) })
  const LUT = new Uint8ClampedArray(65536).map((_, i) => { const x = Math.max(0, THREE.DataUtils.fromHalfFloat(i)) * 0.8; return 255 * Math.pow((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 1 / 2.2) })
  const plain = async (W: number, H: number) => { const r = e.renderer, t = new THREE.RenderTarget(W, H, { type: THREE.HalfFloatType }); suns.forEach((l) => (l.castShadow = false)); r.setRenderTarget(t); r.render(s, cam); r.setRenderTarget(null); const a = (await r.readRenderTargetPixelsAsync(t, 0, 0, W, H)) as unknown as Uint16Array; t.dispose(); const o = new Uint8ClampedArray(W * H * 4), row = a.length / H; for (let y = 0; y < H; y++) for (let x = 0; x < W * 4; x++) o[y * W * 4 + x] = (x & 3) === 3 ? 255 : LUT[a[y * row + x]]; return o }
  const tile = async (i: number, cols: number, W: number, H: number, fine = false) => { cam.aspect = W / H; cam.updateProjectionMatrix(); lines.visible = !fine; const a = fine ? await e.grab(s, cam, W, H) : await plain(W, H); ctx.putImageData(new ImageData(new Uint8ClampedArray(a), W, H), (i % cols) * W, Math.floor(i / cols) * H) }
  const made = new Map<string, Actor[]>(), get = async (k: Kind, i = 0) => { const l = made.get(k) ?? []; made.set(k, l); return (l[i] ??= await figure(k, undefined as any).load()) }
  const shoot = (c: THREE.Vector3, o: Opt, yaw: number) => { const r = o.dist ?? 5, t = yaw + (o.yaw ?? 50) * Math.PI / 180; cam.fov = o.fov ?? 30; cam.position.set(c.x + Math.sin(t) * r, c.y + (o.eye ?? 1.2), c.z + Math.cos(t) * r); cam.lookAt(c.x, c.y + (o.at ?? 0.95), c.z) }
  const w = window as any; w.engine = e; w.backend = e.backend
  w.reel = async (play: (k: number, h: any) => void, o: Opt & { kind?: Hero; foe?: Hero } = {}) => {
    const kind = o.kind ?? (q.get('kind') ?? 'wren') as Hero, foe = o.foe ?? (q.get('foe') ?? 'kael') as Hero, m = createMatch({ mode: 'range', map, size: 1, hero: kind, tier: 1, seed: 3, squad: [[kind], [foe]] }) as Sim, who = o.who ?? 0, n = o.n ?? 24, every = o.every ?? 3, W = o.w ?? 200, H = o.h ?? 260, cols = o.cols ?? 12
    for (const f of m.f) if (f.kind === 'golem') { f.stance = 'dead'; f.p.y = -50 } (m.rules as any).camps = []
    const h = { m, B, go: (i: number, x: number, z: number) => { m.pads[i].go = { x, y: 0, z } }, press: (i: number, b: number) => { m.pads[i].hit |= b; m.pads[i].held |= b }, free: (i: number) => { m.pads[i].held = 0 },
      aim: (i: number, x: number, y: number, z: number) => { const f = m.f[i], l = Math.hypot(x, y, z), a = { x: x / l, y: y / l, z: z / l }, at = { x: f.p.x + a.x * 12, y: f.p.y + 1.3 + a.y * 12, z: f.p.z + a.z * 12 }; m.pads[i].aim = a; m.pads[i].at = at; f.aim = { ...a }; f.at = { ...at } },
      place: (i: number, x: number, y: number, z: number, yaw = 0) => { const f = m.f[i]; f.p = { x, y, z }; f.v = { x: 0, y: 0, z: 0 }; f.yaw = yaw; f.grounded = y === 0; f.stance = y === 0 ? 'ground' : 'air'; f.stun = f.stop = 0; f.flying = false; h.aim(i, Math.sin(yaw), 0, Math.cos(yaw)) },
      hurl: (i: number, x: number, y: number, z: number, stun = 40, stance = 'tumble') => { const f = m.f[i]; f.v = { x, y, z }; f.stun = stun; f.flying = true; f.grounded = false; f.stance = stance as any; f.stanceT = 0; f.act = '' }, pose: (i: number, st: string, t = 40) => { m.f[i].stance = st as any; m.f[i].stun = t; m.f[i].act = '' } }
    h.place(0, 0, 0, -4); h.place(1, 0, 0, 3, Math.PI); for (let k = 0; k < 3; k++) tickMatch(m); for (const f of m.f) if (f.kind !== 'golem') { f.safe = 0; f.bot = false; f.ult = 1 }
    const view = viewOf(m), a = [await get(kind), await get(foe, foe === kind ? 1 : 0)]; for (const l of made.values()) for (const x of l) x.root.removeFromParent(); a.forEach((x, i) => { x.root.visible = i === who || !!o.both; x.setLevel(o.fine ? 0 : 1); x.pose = ''; x.aiming = true; s.add(x.root) })
    sheet.width = cols * W; sheet.height = Math.ceil(n / cols) * H; let t = 0, done = 0; const C = new THREE.Vector3(), from = o.from ?? 0, log: string[] = []
    for (let k = -40; done < n; k++) {
      if (k >= 0) play(k, h); m.f.forEach((f, i) => { if (i < 2) { f.energy = 100; f.safe = 0 } })
      view.step(TICK, undefined, (x) => { for (const ev of x.events) for (let i = 0; i < 2; i++) a[i].on(ev, i) }); for (let i = 0; i < 2; i++) a[i].update(m.f[i], TICK * m.pace, view.k, view.f[i]); t++
      if (k >= from && (k - from) % every === 0) { const f = m.f[who]; C.copy(view.f[who].p as any); if (o.head) C.copy(a[who].head).setY(a[who].head.y); shoot(C, o, o.tied ? f.yaw : 0); s.updateMatrixWorld(); await tile(done++, cols, W, H, o.fine); log.push(`${k}:${f.stance}${f.act ? '/' + f.act + f.actT : ''}`) }
    }
    return log.join(' ')
  }
  const key = new THREE.PointLight(0xfff0dc, 5, 14, 1.6), rim = new THREE.PointLight(0x9fd4ff, 14, 14, 1.6)
  w.row = async (o: Opt & { kinds?: Kind[]; clips?: string[]; t?: number; each?: (a: Actor, i: number) => void; turn?: number; mood?: string[] } = {}) => {
    const kinds = o.kinds ?? ['wren', 'vane', 'sera', 'kael', 'bastion'], n = kinds.length, W = o.w ?? 300, H = o.h ?? 420, cols = o.cols ?? n; sheet.width = cols * W; sheet.height = Math.ceil(n / cols) * H; for (const l of made.values()) for (const x of l) x.root.removeFromParent(); s.add(key, rim)
    for (let i = 0; i < n; i++) {
      const k = kinds[i], a = await get(k), f = standIn(k), big = BODY[k].h / 1.78, yaw = o.turn ?? 0.35, S = Math.sin(0.35), K = Math.cos(0.35); a.root.visible = true; a.aiming = false; s.add(a.root); f.yaw = yaw; a.pose = o.clips?.[i % (o.clips.length || 1)] ?? SHOW[k as Hero] ?? 'idle'; if (a.face) a.face.mood = (o.mood?.[i] ?? '') as any; for (let j = 0; j < 30 + (o.t ?? 1) * 60; j++) { a.update(f, TICK); o.each?.(a, i) }
      const at = (p: THREE.PointLight, x: number, y: number, z: number) => p.position.set((-K * x + S * z) * big, y * big, (S * x + K * z) * big); at(key, 1.9, 2.5, 2.8); at(rim, -1.5, 2.5, -1.7)
      const C = o.head ? a.head.clone() : new THREE.Vector3(); shoot(C, { eye: 1.15 * (o.head ? 0 : big), at: 0.9 * (o.head ? 0 : big), dist: 5.3 * big, fov: 27, yaw: 20 + 0, ...o }, 0); s.updateMatrixWorld(); await tile(i, cols, W, H, true); if (a.face) a.face.mood = ''; a.root.removeFromParent()
    }
    key.removeFromParent(); rim.removeFromParent()
  }
  w.step = async () => {}; w.grab = async () => new Uint8Array(innerWidth * innerHeight * 4); w.ready = true
}
