import * as THREE from 'three/webgpu'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { BODY, TICK, type Ev, type Fighter, type Kind } from '../core/types'
import { loadGLB, loadTex } from '../render/load'
import { makeLook } from '../render/cel'
import { T as N } from '../render/tsl'
import { moveOf } from '../sim/moves'
import { hewnDrawn } from '../world/hewn'
import { Actor, STRUCK } from './actor'
import { lean, mirrored } from '../render/lean'
import { around, hushBones, outline, shade } from './thrift'
import { clamp, ease, mix, qaxis, qmix, qmul, step, wrap } from './math'
// Golem and titan: slabs that hang together by a light. Same surface as Actor; every slab is a bone with its own place as well as its own turn, so they may drift, stretch and fall apart.
type B = 'golem' | 'titan'
type Clip = { n: number; fps: number; dur: number; q: Float32Array }
const FILE: Record<B, string> = { golem: 'heroes/golem', titan: 'heroes/titan' }
/** Metres of ground one turn of the walk covers: two of the rules' own steps. */
const CYCLE: Record<B, number> = { golem: BODY.golem.h * 0.9, titan: BODY.titan.h * 0.9 }
/** Where a blow lands in the clips: second it strikes, whole length, and the place on the floor ahead (metres). */
const HIT: Record<B, Record<string, { clip: string; hit: number; end: number; at?: number }>> = {
  golem: { slam: { clip: 'slam', hit: 34 / 60, end: 66 / 60, at: 2.6 }, sweep: { clip: 'sweep', hit: 26 / 60, end: 56 / 60 }, basic: { clip: 'sweep', hit: 26 / 60, end: 56 / 60 }, roar: { clip: 'roar', hit: 20 / 60, end: 1 }, beam: { clip: 'roar', hit: 20 / 60, end: 1 } },
  titan: { slam: { clip: 'slam', hit: 54 / 60, end: 96 / 60, at: 5.5 }, sweep: { clip: 'sweep', hit: 30 / 60, end: 64 / 60 }, basic: { clip: 'sweep', hit: 30 / 60, end: 64 / 60 }, roar: { clip: 'roar', hit: 30 / 60, end: 80 / 60 }, beam: { clip: 'beam', hit: 40 / 60, end: 126 / 60 } },
}
export const VIOLET = new THREE.Color(0.52, 0.16, 1.25)
const hue = (N.uniform(VIOLET) as any).onObjectUpdate(({ object }: any) => object.userData.hue ?? VIOLET)
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), q8 = new Float32Array(12), cache = new Map<THREE.AnimationClip, Clip>()
/** What kind of golem: how large, and which slabs are larger, smaller or left out. */
type Build = { k: number; pad: number; fore: number; head: number; horn: number }
const BUILD: Record<'small' | 'plain' | 'brute' | 'elder', Build> = { small: { k: 0.8, pad: 0.84, fore: 0.94, head: 1.18, horn: 0 }, plain: { k: 1, pad: 1, fore: 1, head: 1, horn: 0 }, brute: { k: 1.12, pad: 1.12, fore: 1.1, head: 0.94, horn: 1 }, elder: { k: 1.36, pad: 1.08, fore: 1.06, head: 1, horn: 1.25 } }
const LEDGE = ['pad_l', 'pad_r', 'pad_r', 'horn', 'fore_r', 'pad_l', 'chest']
export class Beast extends Actor {
  /** How much dust runs off it now, 0..1. */ shed = 0
  /** Seconds from death until its rubble goes up in motes. */ rubble = 2.3
  /** Colour of the light within now: violet when wild, the squad's when commanded. */ readonly hue = VIOLET.clone()
  /** Holds one build for pictures; '' lets id and name decide. */ build: keyof typeof BUILD | '' = ''
  private b: B; private nodes: THREE.Object3D[] = []; private rest!: Float32Array; private names: string[] = []; private par: number[] = []; private anim = new Map<string, Clip>(); private tiers: THREE.Object3D[][] = [[], [], []]; private now!: Float32Array; private tmp!: Float32Array; private old!: Float32Array; private glowL = makeLook()
  private mode = ''; private at = 0; private mixT = 1; private mixLen = 0.2; private ph = 0; private tt = Math.random() * 20; private shown = 0; private born = true; private first = true; private dead = false; private rock = new THREE.Vector3(); private rockV = new THREE.Vector3(); private bob = 0; private bobV = 0; private ly = 0; private lp = 0; private burn = 0; private cur: Build = BUILD.plain; private loose: number[] = []; private yawNow = 0; private speed = 0; private ix: Record<string, number> = {}; private reach = new THREE.Vector3()
  constructor(kind: Kind, team?: THREE.ColorRepresentation) { super(kind, team); this.b = kind as B }
  static override async preload(kinds: Kind[]) { await Promise.all(kinds.flatMap((k) => [loadGLB(FILE[k as B] + '.glb'), loadTex(FILE[k as B] + '_n.webp', { flipY: false })] as Promise<unknown>[])) }
  override async load(o: { ink?: boolean } = {}) {
    const [g, nm] = await Promise.all([loadGLB(FILE[this.b] + '.glb'), loadTex(FILE[this.b] + '_n.webp', { flipY: false })]), fig = clone(g.scene); fig.name = this.kind; this.model.add(fig); nm.wrapS = nm.wrapT = THREE.ClampToEdgeWrapping; fig.updateMatrixWorld(true)
    const sk0 = (() => { let s: THREE.Skeleton | null = null; fig.traverse((x) => { const m = x as THREE.SkinnedMesh; if (m.isSkinnedMesh) { s ??= m.skeleton; m.bind(s, m.bindMatrix) } }); return s! as THREE.Skeleton })()
    this.nodes = sk0.bones; this.names = this.nodes.map((b) => b.name); this.names.forEach((n, i) => (this.ix[n] = i)); this.par = this.nodes.map((b) => this.nodes.indexOf(b.parent as THREE.Bone)); const n = this.nodes.length; this.rest = new Float32Array(n * 7); this.nodes.forEach((b, i) => { b.position.toArray(this.rest, i * 7); b.quaternion.toArray(this.rest, i * 7 + 3); if (b.name.startsWith('orbit')) this.loose.push(i) }); this.now = this.rest.slice(); this.tmp = this.rest.slice(); this.old = this.rest.slice()
    this.rubble = (g.animations.find((a) => a.name === 'crumble')?.duration ?? 2) + 0.35; for (const a of g.animations) { let c = cache.get(a); if (!c) cache.set(a, (c = bake(a, this.names, this.rest))); this.anim.set(a.name, c) }
    const ms: THREE.SkinnedMesh[] = []; fig.traverse((x) => { if ((x as THREE.SkinnedMesh).isSkinnedMesh) ms.push(x as THREE.SkinnedMesh) })
    for (const m of ms) {
      const k = /_([a-z]+)_L(\d)$/.exec(m.name)!, mat = k[1], l = +k[2], map = (m.material as THREE.MeshStandardMaterial).map!; map.anisotropy = 8; m.material = hewnDrawn(mat === 'tree' ? 'leaf' : mat, map, nm, { glow: hue, key: 'beast' }); m.castShadow = false; m.receiveShadow = mat !== 'crystal'; m.userData.look = this.glowL; m.userData.hue = this.hue
      m.userData.ink = { width: this.b === 'titan' ? 3.4 : 2.8 }; if (mat === 'leaf' && this.b === 'golem') m.userData.noInk = true; this.tiers[l].push(m)
    }
    for (const m of ms) m.renderOrder = 1
    const stone = (this.tiers[0] as THREE.SkinnedMesh[]).find((m) => /_stone_/.test(m.name))!.material as THREE.Material, far = (this.tiers[2] as THREE.SkinnedMesh[]).filter((m) => !/_crystal_/.test(m.name)), H = BODY[this.kind].h
    if (o.ink !== false) this.tiers.forEach((t, l) => { const s = outline(`${this.b} L${l}`, t as THREE.SkinnedMesh[], stone, this.glowL); if (s) { if (l === 2) this.line = s; t.push(s) } })
    this.dark = shade(this.b, far, this.glowL); for (const m of [...this.tiers.flat(), this.dark] as THREE.SkinnedMesh[]) around(m, H * 0.55, H * 1.9 + 1); this.setLevel(0); mirrored.add(this.glass); hushBones(fig); this.ready = true; return this
  }
  override setLevel(l: number) { this.level = l; this.tiers.forEach((t, i) => t.forEach((m) => (m.visible = i === l))) }
  override watch(eye: THREE.Vector3, fov = 60) { const s = this.b === 'titan' ? 2.4 : 1.3, m = eye.distanceTo(this.root.position), d = m * fov / 60 / s / lean.detail, l = this.level, n = d > (l === 2 ? 20 : 23) ? 2 : d > (l >= 1 ? 6.5 : 8) ? 1 : 0; if (n !== l) this.setLevel(n); this.far(m, d, s) }
  override bone(n: string) { return this.nodes[this.ix[n]] }
  override on(e: Ev, me: number) {
    if (e.k === 'hit' && e.other === me) { this.hit(e.d.x, e.d.y, e.d.z, clamp(e.mag / 18, 0.25, 1.6)); this.look.flashColor.set(STRUCK[e.el] ?? 0xfff0dc) } else if (!('who' in e) || e.who !== me) return
    else if (e.k === 'spawn') this.born = true
    else if (e.k === 'fire') this.burn = e.what === 'beam' ? 1.2 : 2.2
    else if (e.k === 'step') { const half = Math.round(this.ph * 2) / 2; this.ph += wrap((half - this.ph) * 6.2832) / 6.2832 * 0.35; this.bobV -= this.b === 'titan' ? 0.9 : 0.5 }
    else if (e.k === 'land') this.bobV -= 1.6
  }
  override hit(x: number, y: number, z: number, power = 1) { const k = this.b === 'titan' ? 0.35 : 1; this.rockV.x += x * power * 9 * k; this.rockV.y += y * power * 4 * k; this.rockV.z += z * power * 9 * k; this.look.flash = Math.max(this.look.flash, clamp(0.2 + power * 0.12, 0, 0.36)); this.burn = Math.max(this.burn, power) }
  override flip() {}
  private go(m: string, t: number) { if (this.mode === m) return; this.mode = m; this.at = 0; this.old.set(this.now); this.mixT = 0; this.mixLen = t }
  private play(o: Float32Array, name: string, t: number, loop: boolean) { const c = this.anim.get(name) ?? this.anim.get('idle'); if (!c) { o.set(this.rest); return 0 } take(o, c, t, loop); return c.dur }
  override update(f: Fighter, dt: number, alpha = 1, place?: { p: { x: number; y: number; z: number }; yaw: number }) {
    if (!this.ready) return; const big = this.b === 'titan', held = f.stop > 0, d = held ? dt * 0.1 : dt, R = this.root, P = this.now; this.tt += d
    if (place) R.position.copy(place.p as any); else R.position.set(f.p.x - f.v.x * TICK * (1 - alpha), f.p.y - f.v.y * TICK * (1 - alpha), f.p.z - f.v.z * TICK * (1 - alpha))
    const yw = place ? place.yaw : f.yaw; this.yawNow += wrap(yw - this.yawNow) * (place ? 1 : 1 - Math.exp(-14 * dt)); const sy = Math.sin(this.yawNow), cy = Math.cos(this.yawNow), flat = Math.hypot(f.v.x, f.v.z), ahead = f.v.x * sy + f.v.z * cy; this.speed = ease(this.speed, flat, 10, dt)
    // what it is
    if (!big) { const n = this.build || (f.name.startsWith('E') ? 'elder' : (['plain', 'brute', 'small'] as const)[f.id % 3]); this.cur = BUILD[n] }
    // ── the body's state
    const dead = f.stance === 'dead'; let acting = false
    if (!dead && (this.dead || this.born)) { if (this.dead || !this.first || f.safe > 30 || ((f as any).age ?? 99) < 1) { const tame = big && f.team < 2; if (this.anim.has('wake')) { this.mode = ''; this.go(tame ? 'kneel' : 'wake', tame ? 0.45 : 0) } } this.born = this.first = false } this.dead = dead
    const A = this.pose ? null : f.act ? HIT[this.b][f.act] : null, mv = A ? moveOf(f.kind, f.act, f.seq) : null, asleep = this.mode === 'wake' || this.mode === 'kneel'
    if (this.pose) { this.go('pose ' + this.pose, 0.3); this.at += d; this.play(P, this.pose, this.at, /^(idle|walk|run|command)/.test(this.pose)) }
    else if (dead) { this.go('crumble', 0.12); this.at += d; this.play(P, 'crumble', this.at, false) }
    else if (asleep && !(A && f.act !== 'roar') && !(flat > 1.5 && this.at > 1.6 && !big) && this.at < (this.anim.get(this.mode)?.dur ?? 0)) { this.at += d; this.play(P, this.mode, this.at, false) }
    else if (f.stance === 'stun' || f.stance === 'tumble' || f.stance === 'held') { this.go('stagger', 0.1); this.at += d; this.play(P, 'stagger', this.at, false) }
    else if (A && mv) { this.go(f.act, 0.09); acting = true; const x = f.actT + (held ? 0 : alpha), t = x < mv.w ? x / mv.w * A.hit : A.hit + (x - mv.w) / Math.max(1, mv.n - mv.w) * (A.end - A.hit); this.at = t; this.play(P, A.clip, t, false); this.stretch(f, A, x, mv.w, mv.n, sy, cy) }
    else if (this.speed > 0.35) { this.go('move', 0.28); const back = ahead < -0.4 ? -1 : 1; this.ph = (this.ph + d * back * flat / (CYCLE[this.b] * this.cur.k) + 1) % 1; const w = this.anim.get('walk'), r = this.anim.get('run'); if (w) { take(P, w, this.ph * w.dur, true); if (r) { const k = step(big ? 3.1 : 2.8, big ? 4.2 : 4, this.speed); if (k > 0) { take(this.tmp, r, this.ph * r.dur, true); blend(P, this.tmp, k) } } const k = step(0.9, 0.35, this.speed); if (k > 0) { this.play(this.tmp, 'idle', this.tt, true); blend(P, this.tmp, k) } } }
    else { this.go('stand', 0.35); this.play(P, big && f.team < 2 ? 'command' : 'idle', this.tt, true) }
    if (this.mixT < 1) { this.mixT = this.mixLen > 0 ? Math.min(1, this.mixT + dt / this.mixLen) : 1; const k = 1 - this.mixT; if (k > 0) blend(P, this.old, k * k * (3 - 2 * k)) }
    // ── what the clips cannot know: looking, rocking under blows, breathing apart
    const calm = dead || asleep ? 0 : 1, ax = f.stance === 'dead' ? 0 : wrap(Math.atan2(f.aim.x, f.aim.z) - this.yawNow), hk = acting && f.act === 'beam' && f.hook; let yawTo = Math.abs(ax) < 2 ? clamp(ax, -0.9, 0.9) : 0, pitTo = -clamp(f.aim.y, -0.6, 0.4) * 0.8
    if (hk) { const hx = hk.x - R.position.x, hz = hk.z - R.position.z, hy = hk.y - R.position.y - BODY[f.kind].h * 0.78; yawTo = clamp(wrap(Math.atan2(hx, hz) - this.yawNow), -1, 1); pitTo = clamp(-Math.atan2(hy, Math.hypot(hx, hz)), -0.5, 0.8) } const lk = this.pose || !this.aiming ? 0 : calm * (acting && !hk ? 0.25 : 1)
    this.ly = ease(this.ly, yawTo * lk, hk ? 12 : 3.5, dt); this.lp = ease(this.lp, pitTo * lk, hk ? 12 : 3.5, dt)
    this.rockV.addScaledVector(this.rock, -150 * dt).multiplyScalar(Math.exp(-9 * dt)); this.rock.addScaledVector(this.rockV, dt); if (this.rock.length() > 0.5) this.rock.setLength(0.5); this.bobV += (-this.bob * 190 - this.bobV * 16) * d; this.bob = clamp(this.bob + this.bobV * d, -0.25, 0.1)
    const rf = this.rock.x * sy + this.rock.z * cy, rr = this.rock.x * cy - this.rock.z * sy, chest = this.ix.chest, head = this.ix.head; this.bend(chest, this.ly * 0.3, this.lp * 0.25 + rf * 0.7, -rr * 0.7); this.bend(head, this.ly * 0.7, this.lp * 0.75 + rf * 0.5, -rr * 0.3); P[this.ix.pelvis * 7 + 1] += this.bob * (big ? 0.9 : 0.5); P[this.ix.pelvis * 7 + 2] += rf * 0.25; P[this.ix.pelvis * 7] += rr * 0.25
    const jolt = this.rockV.length() * 0.012 * (big ? 1.6 : 1), s0 = big ? 1.8 : 0.7; for (let i = 2; i < this.nodes.length; i++) { const a = i * 2.4, o = i * 7, k = calm * (0.007 * s0) + jolt * 0.5; P[o] += Math.sin(this.tt * 1.3 + a) * k; P[o + 1] += Math.sin(this.tt * 1.7 + a * 1.7) * k; P[o + 2] += Math.cos(this.tt * 1.1 + a) * k }
    if (this.shown < 1 || !dead) this.circle(dead ? 0 : this.mode === 'wake' ? step(1.2, 2.2, this.at) : 1, big, f, d)
    for (let i = 0; i < this.nodes.length; i++) { const b = this.nodes[i], o = i * 7; b.position.fromArray(P, o); b.quaternion.fromArray(P, o + 3) }
    if (!big) { const c = this.cur, sc = (n: string, k: number) => this.nodes[this.ix[n]].scale.setScalar(Math.max(k, 1e-3)); sc('pad_l', c.pad); sc('pad_r', c.pad); sc('fore_l', c.fore); sc('fore_r', c.fore); sc('head', c.head); sc('horn', c.horn) }
    else this.nodes[head].scale.setScalar(1.13)
    R.rotation.set(0, this.yawNow, 0); this.model.scale.setScalar(big ? 1 : this.cur.k); R.updateMatrixWorld(true)
    const stir = dead ? step(0.1, 0.5, this.at) * step(this.rubble - 0.3, 1.2, this.at) : this.mode === 'wake' ? step(0.2, 0.7, this.at) * (big ? step(4.2, 2.2, this.at) : step(2, 1, this.at)) : acting && mv ? (f.act === 'roar' ? 0.6 : 0.35) * step(mv.w, mv.w + 3, f.actT) * step(mv.w + 26, mv.w + 8, f.actT) : clamp(this.bobV * -0.3 - 0.1, 0, 0.3); this.shed = Math.max(stir, ease(this.shed, 0, 1.6, d))
    // ── light
    const L = this.look, G = this.glowL, tame = f.team < 2 && L.teamAmt > 0; V.set(VIOLET.r, VIOLET.g, VIOLET.b); if (tame) { const t = L.team, m = Math.max(t.r, t.g, t.b, 0.01); V.set(t.r / m * 1.1 + 0.03, t.g / m * 1.1 + 0.03, t.b / m * 1.1 + 0.03) } const hk2 = 1 - Math.exp(-2.5 * dt); this.hue.r += (V.x - this.hue.r) * hk2; this.hue.g += (V.y - this.hue.g) * hk2; this.hue.b += (V.z - this.hue.b) * hk2
    const pre = acting && mv ? step(0, mv.w, f.actT) * step(mv.n, mv.w, f.actT) : 0, at = this.at, lit = big ? 1.95 : 0.55, gutter = Math.abs(Math.sin(at * 23) * Math.sin(at * 7.7)) * (big ? 1.5 : 1) * step(big ? 2.5 : 1.1, big ? 1.9 : 0.1, at),
      // waking: only the joints glimmer while it heaves itself out; then the eyes open, all at once. Dying: it gutters like a lamp in the wind
      want = (dead ? gutter : this.mode === 'wake' ? step(0, 0.6, at) * 0.3 + step(lit, lit + 0.14, at) * (0.9 + 1.5 * step(lit + 1.3, lit + 0.3, at)) : 1) + pre * 1.6 + (big ? (1 - clamp(f.hp / Math.max(f.hpMax, 1), 0, 1)) * 0.5 : 0); this.burn = ease(this.burn, 0, 4, dt); this.shown = ease(this.shown, want, 9, dt)
    G.flash = L.flash; G.flashColor = L.flashColor; G.team = L.team; G.teamAmt = L.teamAmt * 0.6; G.mark = L.mark * 0.7; G.dissolve = L.dissolve; G.dissolveColor = L.dissolveColor; G.fade = L.fade; G.ink = L.ink; G.lift = L.lift * 0.4; G.liftColor = L.liftColor; G.glow = L.glow * this.glow.right * (this.shown + this.burn) * (1 + 0.14 * Math.sin(this.tt * (big ? 1.6 : 2.6)) + 0.05 * Math.sin(this.tt * 11))
    L.flash = Math.max(0, L.flash - dt * 11)
    const grab = (o: THREE.Vector3, n: string) => { o.setFromMatrixPosition(this.nodes[this.ix[n]].matrixWorld) }; grab(this.hand.left, 'hand_l'); grab(this.hand.right, 'hand_r'); grab(this.chest, 'heart'); grab(this.head, 'head')
  }
  /** Turns one slab about the body's own up, side and front (every slab is square to the body at rest). */
  private bend(i: number, yaw: number, pitch: number, roll: number) { const P = this.now, o = i * 7 + 3; qaxis(q8, 0, 0, 1, 0, yaw); qaxis(q8, 4, 1, 0, 0, pitch); qmul(q8, 8, q8, 0, q8, 4); qaxis(q8, 4, 0, 0, 1, roll); qmul(q8, 0, q8, 8, q8, 4); qmul(q8, 4, P, o, q8, 0); P[o] = q8[4]; P[o + 1] = q8[5]; P[o + 2] = q8[6]; P[o + 3] = q8[7] }
  /** A slam goes where the rules settled it, however far: the arm's stones part along their light and the fist lands on the mark. */
  private stretch(f: Fighter, A: { at?: number }, x: number, w: number, n: number, sy: number, cy: number) {
    if (!A.at) return; const to = (f as any).from as { x: number; y: number; z: number } | undefined, k = step(w * 0.45, w * 0.97, x) * step(n * 0.82, w + 8, x), one = this.b === 'titan'; if (x > 1 && to) V.set(to.x, to.y, to.z); else V.set(f.p.x + f.dir.x * A.at, f.p.y, f.p.z + f.dir.z * A.at); V.sub(this.root.position); const s = one ? 1 : this.cur.k; this.reach.set((V.x * cy - V.z * sy) / s, V.y / s, (V.x * sy + V.z * cy) / s - A.at); if (k <= 0 || this.reach.length() > 20) return
    this.pull('r', k, one ? 1 : 1); if (!one) this.pull('l', k, 1)
  }
  private pull(s: string, k: number, a: number) {
    // shares along the arm; each in the turned space of the slab it hangs from
    for (const [n, w] of ARM) { const i = this.ix[n + '_' + s]; if (i === undefined) continue; Q.identity(); for (let p = this.par[i]; p >= 0; p = this.par[p]) { const o = p * 7 + 3; Q.premultiply(QP.set(this.now[o], this.now[o + 1], this.now[o + 2], this.now[o + 3])) } W.copy(this.reach).multiplyScalar(w * k * a).applyQuaternion(Q.invert()); this.now[i * 7] += W.x; this.now[i * 7 + 1] += W.y; this.now[i * 7 + 2] += W.z }
  }
  private ring = 1
  /** Loose stones that keep it company. */
  private circle(k: number, big: boolean, f: Fighter, d: number) {
    const n = this.loose.length, P = this.now, busy = f.act === 'roar' || f.act === 'beam' ? 1.35 : f.act ? 0.9 : 1; this.ring = ease(this.ring, busy, 4, d); const R0 = (big ? 4.3 : 1.55) * this.ring, Y = big ? 6.1 : 2.2
    for (let j = 0; j < n; j++) { const o = this.loose[j] * 7, a = this.tt * (big ? 0.16 : 0.42) * (j % 2 || big ? 1 : -0.7) + j * 6.2832 / n, r = R0 * (1 + 0.14 * Math.sin(j * 2.3)), y = Y + Math.sin(a + 1) * (big ? 0.9 : 0.3) + Math.sin(this.tt * 0.9 + j * 1.9) * (big ? 0.22 : 0.08) + (j % 3 - 1) * (big ? 0.5 : 0.22); P[o] = Math.sin(a) * r * k; P[o + 1] = mix(big ? 0.3 : 0.1, y, k); P[o + 2] = Math.cos(a) * r * k - (big ? 0.5 : 0); qaxis(q8, 0, 0.38, 0.84, 0.38, this.tt * 0.3 + j); P[o + 3] = q8[0]; P[o + 4] = q8[1]; P[o + 5] = q8[2]; P[o + 6] = q8[3] }
  }
  /** A place on one of its ledges, in the world. a, b: 0..1. */
  spill<T extends { x: number; y: number; z: number }>(o: T, a: number, b: number): T { const i = this.ix[LEDGE[(a * LEDGE.length) | 0]], w = this.b === 'titan' ? 1.35 : 0.42; V.set(Math.cos(Math.floor(b * 7) * 0.9 + i) * w, -0.1 * w, Math.sin(Math.floor(b * 7) * 0.9 + i) * w).applyMatrix4(this.nodes[i].matrixWorld); o.x = V.x; o.y = Math.max(V.y, this.root.position.y + 0.2); o.z = V.z; return o }
  override dispose() { mirrored.delete(this.glass); this.root.removeFromParent(); this.tiers.flat().forEach((m) => (m as THREE.SkinnedMesh).skeleton?.dispose()) }
}
const QP = new THREE.Quaternion(), ARM: [string, number][] = [['pad', 0.05], ['upper', 0.22], ['fore', 0.34], ['hand', 0.39]]
/** Even frames: a place and a turn a bone. */
function bake(a: THREE.AnimationClip, names: string[], rest: Float32Array): Clip {
  const fps = a.duration <= 2.3 ? 60 : 30, n = Math.max(2, Math.round(a.duration * fps) + 1), nb = names.length, q = new Float32Array(n * nb * 7), by = new Map(a.tracks.map((t) => [t.name, t] as const))
  for (let b = 0; b < nb; b++) { const p = (by.get(names[b] + '.position') as any)?.createInterpolant(), r = (by.get(names[b] + '.quaternion') as any)?.createInterpolant(); for (let f = 0; f < n; f++) { const o = (f * nb + b) * 7; for (let k = 0; k < 7; k++) q[o + k] = rest[b * 7 + k]; if (p) q.set(p.evaluate(f / fps), o); if (r) q.set(r.evaluate(f / fps), o + 3) } }
  return { n, fps, dur: (n - 1) / fps, q }
}
function take(o: Float32Array, c: Clip, t: number, loop: boolean) { let x = t * c.fps; const m = c.n - 1; x = loop ? ((x % m) + m) % m : clamp(x, 0, m); const i = Math.min(x | 0, m - 1), f = x - i, a = i * o.length, b = a + o.length; for (let k = 0; k < o.length; k += 7) { for (let j = 0; j < 3; j++) o[k + j] = c.q[a + k + j] + (c.q[b + k + j] - c.q[a + k + j]) * f; qmix(o, k + 3, c.q, a + k + 3, c.q, b + k + 3, f) } }
function blend(o: Float32Array, b: Float32Array, t: number) { for (let k = 0; k < o.length; k += 7) { for (let j = 0; j < 3; j++) o[k + j] += (b[k + j] - o[k + j]) * t; qmix(o, k + 3, o, k + 3, b, k + 3, t) } }
/** The right figure for a kind. */
export const figure = (kind: Kind, team?: THREE.ColorRepresentation): Actor => kind === 'golem' || kind === 'titan' ? new Beast(kind, team) : new Actor(kind, team)
export const preload = (kinds: Kind[]) => Promise.all([Actor.preload(kinds.filter((k) => k !== 'golem' && k !== 'titan')), Beast.preload(kinds.filter((k) => k === 'golem' || k === 'titan'))])
