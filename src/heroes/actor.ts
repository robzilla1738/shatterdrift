import * as THREE from 'three/webgpu'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { BODY, TICK, type Ev, type Fighter, type Kind } from '../core/types'
import { loadGLB } from '../render/load'
import { addInk, celMaterial, makeLook, type CelMaterial, type CelKind, type Look, veilOf } from '../render/cel'
import { T as N } from '../render/tsl'
import { BONES, NB, PARENT, PP, at, blend, loadClips, makePose, sample, type Clip } from './clips'
import { IDLE, SHOW, WIN, playOf, type Play } from './moves'
import { Springs, type Bar } from './springs'
import { lean, mirrored } from '../render/lean'
import { CASTS, CASTS_MID, around, fold, hushBones, outline, shade } from './thrift'
import { Face } from './face'
import { clamp, ease, mix, qaxis, qdiv, qmix, qmul, qrot, qswing, step, wrap } from './math'

const files: Partial<Record<Kind, string>> = { wren: 'heroes/wren.glb', vane: 'heroes/vane.glb', bastion: 'heroes/bastion.glb', sera: 'heroes/sera.glb', kael: 'heroes/kael.glb', golem: 'heroes/golem.glb', titan: 'heroes/titan.glb' }
/** Heroes with clips of their own beside the shared file (tools/blender/clips_<kind>.py). */
const ownClips: Partial<Record<Kind, string>> = {
  sera: 'heroes/clips_sera.glb',
  kael: 'heroes/clips_kael.glb', bastion: 'heroes/clips_bastion.glb',
  vane: 'heroes/clips_vane.glb',
}
/** Colleagues' figures join here: path under public/. */
export const setHeroFile = (k: Kind, url: string) => { files[k] = url }
const PEL = at('pelvis'), S1 = at('spine_01'), S2 = at('spine_02'), S3 = at('spine_03'), NECK = at('neck_01'), HEAD = at('Head')
const LEGS = [at('thigh_l'), at('calf_l'), at('foot_l'), at('thigh_r'), at('calf_r'), at('foot_r')]
/** What may be one cloth-like skin from afar. */
const SOFT = new Set(['skin', 'eye', 'cloth', 'leather', 'hair', 'lacquer'])
/** How much an act's pose rules each bone when the legs are busy running. */
const UPPER = new Float32Array(NB).fill(1); for (const n of ['root', 'pelvis', ...['l', 'r'].flatMap((s) => [`thigh_${s}`, `calf_${s}`, `foot_${s}`, `ball_${s}`])]) UPPER[at(n)] = 0; UPPER[NECK] = UPPER[HEAD] = 0.5
const GAITS: [number, string][] = [[-180, 'jog_180'], [-135, 'jog_n135'], [-90, 'jog_n90'], [-45, 'jog_n45'], [0, 'jog'], [45, 'jog_45'], [90, 'jog_90'], [135, 'jog_135'], [180, 'jog_180']]
/** Pistols turned about the trigger finger: clip, from and to second, whole turns left and right. */
const TWIRL: Record<string, [number, number, number, number][]> = { win_vane: [[0.3, 1.0, 3, -3], [1.95, 2.45, 0, 2]], idle_vane: [[2.05, 2.75, 2, 0]], pose_vane: [[2.9, 3.75, 2, 0], [5.45, 6.05, 0, 1]], mach_vane: [[44 / 30, 52 / 30, -1, -1]], pylon_vane: [[10 / 30, 17 / 30, 1, 0]] }
const tmpQ = new THREE.Quaternion(), AXIS = new THREE.Vector3(1, 0, 0)
const tmpV = new THREE.Vector3(), mats = new Map<string, THREE.Material>()

/** The colour a body takes for the blink of a blow, by what struck it. */
export const STRUCK: Record<string, number> = { stone: 0xffe2b0, ice: 0x9fdcff, bolt: 0x86b8ff, aether: 0x86f5a8, wind: 0xa4f5e4, water: 0x8cc8ff, fire: 0xff9a4a, steel: 0xffdca0, void: 0xc48cff }
/** Draws a hero and keeps it alive: pass it the fighter every frame. */
export class Actor {
  /** Stands at the fighter's soles. */ readonly root = new THREE.Group()
  /** Inside root: squash, spin and lean. */ readonly model = new THREE.Group()
  /** The whole body's look (flash, team, dissolve, fade ...). */ readonly look: Look = makeLook()
  /** Light in the left and right weapon, 1 = as painted; effects may push them, and acts do. */ readonly glow = { left: 1, right: 1, hair: 1 }
  /** Hold one clip instead of following the fighter (menus, winners); '' lets go. */ pose = ''
  /** Turns the eyes' and chest's aim off for pictures. */ aiming = true
  ready = false; level = 0
  /** Places the last frame, in the world. */ readonly hand = { left: new THREE.Vector3(), right: new THREE.Vector3() }; readonly chest = new THREE.Vector3(); readonly head = new THREE.Vector3(); /** Bastion's chimney mouths. */ readonly vents: THREE.Vector3[] = []
  /** Bones named orbit_0.. : things that circle the body, drawn in toward the working hand by an act. */ private orbs: THREE.Object3D[] = []; private orbT = 0; private orbIn = 0; private orbC = new THREE.Vector3()
  /** 0 open, 1 shut; it blinks by itself. */ readonly lids = { v: 0 }; private nextBlink = 2; /** Expression and glance. */ face: Face | null = null
  private lookL = makeLook(); private lookR = makeLook(); private lookH = makeLook(); private bones: THREE.Bone[] = []; private lod: THREE.Object3D[][] = [[], [], []]; private clips!: Map<string, Clip>; private springs: Springs | null = null
  /** Helper bones of armour: mid_<bone> takes a share of that bone's turn. `hang`: measured as a swing away from this drawn direction. */ private mids: { b: THREE.Object3D; of: number; q: THREE.Quaternion; rest: THREE.Quaternion; hang: THREE.Vector3 | null; w: number }[] = []
  private ventAt: THREE.Vector3[] = []; private grip: Float32Array | null = null; private guns: { b: THREE.Object3D; q: THREE.Quaternion }[] = []; private showing = ''; private showT = 0
  private T = new Float32Array(NB * 3); private scale = 1
  private out = makePose(); private base = makePose(); private A = makePose(); private B = makePose(); private actP = makePose(); private was = makePose(); private off = makePose(); private offT = 1; private offLen = 0.2
  private wq = new Float32Array(NB * 4); private wp = new Float32Array(NB * 3); private q = new Float32Array(32)
  private state = ''; private actKey = ''; private clock = 0; private phase = 0; private still = 1; private upper = 0; private legsIn = 0
  private yaw = 0; private lean = 0; private rush = 0; private pitch = 0; private lastV = new THREE.Vector3(); private seen = new THREE.Vector3(NaN, 0, 0); private from = new THREE.Vector3(); private wasGrounded = true; private fallV = 0
  private dip = 0; private dipV = 0; private spin = 0; private spinTo = 0; private spinAx = new THREE.Vector3(1, 0, 0); private kick = new THREE.Vector3(); private kickV = new THREE.Vector3(); private aimY = 0; private aimX = 0; private heat = { left: 0, right: 0, hair: 0 }; private warm = { l: 0, r: 0 }; private loopT = 0
  constructor(readonly kind: Kind, team?: THREE.ColorRepresentation) { this.kindAt = kind.charCodeAt(0); this.root.name = 'actor ' + kind; this.root.add(this.model); this.root.rotation.order = 'YXZ'; if (team !== undefined) { this.look.team.set(team); this.look.teamAmt = 0.5 } this.spinTo = this.spin = 0 }
  static async preload(kinds: Kind[]) { await Promise.all(kinds.flatMap((k) => [loadClips(ownClips[k], k), loadGLB(files[k]!)] as Promise<unknown>[])) }

  async load(o: { ink?: boolean } = {}) {
    const [clips, g] = await Promise.all([loadClips(ownClips[this.kind], this.kind), loadGLB(files[this.kind]!)]); this.clips = clips; const gr = clips.get('grip_' + this.kind); if (gr) sample(this.grip = makePose(), gr, 0, false); const fig = clone(g.scene); fig.name = this.kind; this.model.add(fig); fig.updateMatrixWorld(true)
    this.bones = BONES.map((n) => fig.getObjectByName(n) as THREE.Bone); this.bones.forEach((b, i) => b.position.toArray(this.T, i * 3)); this.scale = (this.T[LEGS[1] * 3 + 1] + this.T[LEGS[2] * 3 + 1]) / 0.8274
    let sk: THREE.Skeleton | null = null; const meshes: THREE.SkinnedMesh[] = [], eyes: THREE.SkinnedMesh[] = []; fig.traverse((x) => { if ((x as THREE.SkinnedMesh).isSkinnedMesh) meshes.push(x as THREE.SkinnedMesh) })
    for (const m of meshes) {
      const l = +(/_L(\d)$/.exec(m.name)?.[1] ?? 0), mat = /_([a-z]+)_L\d$/.exec(m.name)?.[1] ?? (m.material as THREE.Material).name; sk ??= m.skeleton; m.bind(sk, m.bindMatrix); m.castShadow = false; m.receiveShadow = mat !== 'eye' && !mat.startsWith('glow')
      if (mat === 'eye' || m.morphTargetInfluences) inkData(m.geometry); m.material = dress(this.kind, mat, (m.material as THREE.MeshStandardMaterial).map); m.userData.look = mat === 'crystal' || mat === 'glowl' ? this.lookL : mat === 'glow' ? this.lookR : mat === 'hair' && EMBER[this.kind] ? this.lookH : this.look; if (mat === 'eye') { m.userData.blink = this.lids; eyes.push(m) } if (mat === 'eye' || mat.startsWith('glow')) m.userData.noInk = true; m.userData.ink = { width: mat === 'skin' ? 2.1 : 2.7 }; this.lod[l].push(m)
    }
    for (const n of ['wp_gun_l', 'wp_gun_r']) { const b = fig.getObjectByName(n); if (b) this.guns.push({ b, q: b.quaternion.clone() }) }
    if (this.kind === 'bastion') for (const v of VENT) { this.ventAt.push(this.bones[S3].worldToLocal(fig.localToWorld(new THREE.Vector3(v[0], v[1], v[2])))); this.vents.push(new THREE.Vector3()) }
    fig.traverse((x) => { const n = /^mid_(.+)$/.exec(x.name)?.[1]; if (!n || !(x as THREE.Bone).isBone) return; const of = at(n), arm = n.startsWith('upperarm'), side = n.endsWith('_l') ? 1 : -1; this.mids.push({ b: x, of, q: x.quaternion.clone(), rest: this.bones[of].quaternion.clone(), w: arm ? 0.4 : 0.5, hang: arm ? new THREE.Vector3(side * 0.3, -0.95, 0.05).normalize().applyQuaternion(x.parent!.getWorldQuaternion(tmpQ).invert()) : null }) })
    for (const m of meshes) m.renderOrder = 1; const plain = this.lod[2].length ? this.lod[2] : this.lod[0]; if (plain.length) { this.veil = veilOf(plain as THREE.SkinnedMesh[], this.look); plain[0].parent!.add(this.veil) }
    if (eyes.length) { this.face = new Face(this.kind, this.bones[HEAD], meshes.filter((m) => /_L0$/.test(m.name))); eyes.forEach((m) => { m.userData.gaze = this.face!.gaze; balls(m.geometry); m.userData.ball = m.geometry.userData.ball }) }
    { const far = this.lod[2] as THREE.SkinnedMesh[], of = (m: THREE.Object3D) => /_([a-z]+)_L\d$/.exec(m.name)?.[1] ?? '', soften = (m: THREE.Object3D) => SOFT.has(of(m)) || (lean.detail < 0.7 && /^(metal|stone)$/.test(of(m))) /* weaker machines: armour shares the cloth's paint */, soft = far.filter((m) => soften(m) && !(of(m) === 'hair' && EMBER[this.kind])), map = ((meshes[0].material as any).plain ?? null) as THREE.Texture | null, k = this.kind
      if (o.ink !== false) for (const m of meshes) if (m.morphTargetInfluences && !m.userData.noInk) { m.userData.ink.width ??= 2.7; for (const h of addInk(m)) h.layers.set(7); m.userData.noInk = true } // a face that moves takes its line along
      if (o.ink !== false) for (let l = 0; l < 3; l++) { const s = outline(`${k} L${l}`, this.lod[l] as THREE.SkinnedMesh[], dress(k, 'cloth', map), this.look); if (s) { if (l === 2) this.line = s; this.lod[l].push(s) } }
      this.dark = shade(k, far, this.look); this.lod[2] = [...this.lod[2].filter((m) => !soft.includes(m as THREE.SkinnedMesh)), ...fold(`${k}_soft_L2`, soft, dress(k, 'cloth', map), this.look)]
      if (lean.detail < 0.5) { const mid = (this.lod[1] as THREE.SkinnedMesh[]).filter((m) => !m.userData.isInk && soften(m) && !(of(m) === 'hair' && EMBER[k])); this.lod[1] = [...this.lod[1].filter((m) => !mid.includes(m as THREE.SkinnedMesh)), ...fold(`${k}_soft_L1`, mid, dress(k, 'cloth', map), this.look)] }
      const H = BODY[k].h; for (const m of [...this.lod.flat(), this.dark] as THREE.SkinnedMesh[]) around(m, H * 0.55, H * 1.15 + 0.4) }
    const b = (n: string) => this.bones[at(n)], k = this.scale, bars: Bar[] = [{ a: b('thigh_l'), b: b('calf_l'), r: 0.088 * k }, { a: b('thigh_r'), b: b('calf_r'), r: 0.088 * k }, { a: b('calf_l'), b: b('foot_l'), r: 0.066 * k }, { a: b('calf_r'), b: b('foot_r'), r: 0.066 * k }, { a: b('pelvis'), b: b('spine_02'), r: 0.118 * k }, { a: b('spine_02'), b: b('neck_01'), r: 0.112 * k }]
    fig.traverse((x) => { if ((x as THREE.Bone).isBone && /^orbit_\d$/.test(x.name)) this.orbs.push(x) })
    this.springs = new Springs(fig, bars); this.setLevel(0); mirrored.add(this.glass); hushBones(fig); this.ready = true; return this
  }
  /** 0 near, 1 middle, 2 far. Or call watch(eye) each frame. */
  setLevel(l: number) { this.level = l; this.lod.forEach((ms, i) => ms.forEach((m) => (m.visible = i === l))) }
  /** Its lightest shape for the mirror, and back. */ protected glass = (on: boolean) => { if (this.level < 2 && this.root.visible) { const l = this.level; this.setLevel(on ? 2 : l); this.level = l } }
  watch(eye: THREE.Vector3, fov = 60) { const m = eye.distanceTo(this.root.position), d = m * fov / 60 / lean.detail, l = this.level, n = d > (l === 2 ? 22 : 25) ? 2 : d > (l >= 1 ? 7 : 8.5) ? 1 : 0; if (n !== l) this.setLevel(n); this.far(m, d) }
  protected dark: THREE.SkinnedMesh | null = null; protected line: THREE.SkinnedMesh | null = null
  /** Far figures lose first the line, then the near shadow map, then the shadow. */
  protected far(m: number, d: number, big = 1) { if (this.line && this.level === 2) this.line.visible = d < 48 * big; if (this.dark) { this.dark.visible = m < lean.shade * big; this.dark.layers.set(m < 19 * big ? CASTS : CASTS_MID) } }
  /** What shows of it through cover; made by load, switched by whoever knows who may be seen. */ protected veil: THREE.SkinnedMesh | null = null
  /** How much the eye is helped to find it, 0..1, and whether it may show through cover. */
  find(mark: number, through: boolean) { this.look.mark = mark; if (this.veil) this.veil.visible = through && mark > 0.2 && this.look.dissolve < 0.1 }
  bone(n: string) { return this.model.getObjectByName(n) }
  /** Tell it what happened (it only minds its own): hits rock it, flips turn it over. */
  on(e: Ev, me: number) {
    if (e.k === 'hit' && e.other === me) this.face?.hurt(clamp(e.mag / 18, 0, 1.6)), this.hit(e.d.x, e.d.y, e.d.z, clamp(e.mag / 18, 0.25, 1.6)), this.look.flashColor.set(STRUCK[e.el] ?? 0xfff0dc)
    else if (e.k === 'airjump' && e.who === me) this.flip()
    else if (e.k === 'tech' && e.who === me) this.flip()
    else if (e.k === 'fire' && e.who === me) { if (e.what === 'alt' || e.what === 'shift' || (e.what === 'basic' && e.seq === 0)) this.heat.left = 1.6; else this.heat.right = e.what === 'r' ? 3 : 1.6 }
  }
  hit(x: number, y: number, z: number, power = 1) { const jolt = 11 + power * 11; this.kickV.x += x * jolt; this.kickV.y += y * power * 8; this.kickV.z += z * jolt; if (power > 0.5) { this.wild = Math.max(this.wild, Math.min(0.75, power * 0.5)); this.wildT += 1.3 } this.look.flash = Math.max(this.look.flash, clamp(0.26 + power * 0.12, 0, 0.4)) }
  /** A somersault the way it is going. */
  flip() { const c = Math.cos(this.yaw), s = Math.sin(this.yaw), f = this.lastV.x * s + this.lastV.z * c, r = this.lastV.x * c - this.lastV.z * s; const l = Math.hypot(f, r); l > 1.5 ? this.spinAx.set(f / l, 0, -r / l) : this.spinAx.set(1, 0, 0); this.spin = Math.max(0, this.spin - 1); this.spinTo = this.spin = 1; }
  private clip(n: string) { return this.clips.get(n) ?? this.clips.get('idle')! }
  private smoothFrom(t: number) { this.was.set(this.out); this.offT = 0; this.offLen = t }

  /** Each frame: dt real seconds (already slowed by the match's pace), alpha 0..1 between the last two ticks. Give `at` when a view has smoothed the place and turn already. */
  update(f: Fighter, dt: number, alpha = 1, at?: { p: { x: number; y: number; z: number }; yaw: number }) {
    if (!this.ready) return; const R = this.root, held = f.stop > 0, d = held ? dt * 0.06 : dt
    let cut = false
    // where it stands
    const moved = this.seen.x !== f.p.x || this.seen.y !== f.p.y || this.seen.z !== f.p.z, far = Math.abs(f.p.x - this.seen.x) + Math.abs(f.p.y - this.seen.y) + Math.abs(f.p.z - this.seen.z)
    if (!(far < 4)) { this.from.copy(f.p as any); this.springs?.reset(); this.lastV.copy(f.v as any); this.yaw = f.yaw; cut = true } else if (moved) { if (held) this.from.copy(f.p as any); else this.from.set(f.p.x - f.v.x * TICK, f.p.y - f.v.y * TICK, f.p.z - f.v.z * TICK), this.from.distanceToSquared(this.seen) > 0.3 && this.from.copy(this.seen) }
    this.seen.copy(f.p as any); at ? R.position.copy(at.p as any) : R.position.copy(this.from).lerp(f.p as any, clamp(alpha, 0, 1)); if (held && f.stun > 0) { const s = 0.035 * Math.min(1, f.stop / 6); this.loopT += dt; R.position.x += Math.sin(this.loopT * 170) * s; R.position.z += Math.cos(this.loopT * 149) * s }
    const dy = wrap((at ? at.yaw : f.yaw) - this.yaw); this.yaw = at ? at.yaw : wrap(this.yaw + dy * (1 - Math.exp(-24 * dt))); this.clock += d; this.loopT += d
    const v = f.v, flat = Math.hypot(v.x, v.z), c = Math.cos(this.yaw), s = Math.sin(this.yaw), vf = v.x * s + v.z * c, vr = v.x * c - v.z * s, g = f.grounded
    // leaning into speed-up and turns
    const ax = clamp((v.x - this.lastV.x) / Math.max(dt, 1e-3), -60, 60), az = clamp((v.z - this.lastV.z) / Math.max(dt, 1e-3), -60, 60); this.lastV.set(v.x, v.y, v.z); const acF = ax * s + az * c, acR = ax * c - az * s, steady = f.stance === 'ground' || f.stance === 'air'
    this.lean = ease(this.lean, steady && g ? clamp(-acR * 0.0085, -0.3, 0.3) - clamp(dy * 1.6, -0.2, 0.2) * Math.min(1, flat / 6) : 0, 9, dt); this.pitch = ease(this.pitch, steady && g ? clamp(acF * 0.005, -0.16, 0.2) : 0, 8, dt)
    // landing: the knees take it
    if (g && !this.wasGrounded) { const k = clamp((this.fallV - 2) / 18, 0, 1); this.dipV -= 0.5 + k * 3.4; if (k > 0.45 && flat < 3 && !f.act && !this.pose) { this.enter('land', 0.06); this.clock = 0.06 } } this.wasGrounded = g; this.fallV = g ? 0 : Math.max(0, -v.y)
    this.dipV += (-this.dip * 260 - this.dipV * 21) * d; this.dip = clamp(this.dip + this.dipV * d, -0.34, 0.06)
    this.kickV.addScaledVector(this.kick, -240 * dt).multiplyScalar(Math.exp(-15 * dt)); this.kick.addScaledVector(this.kickV, dt); const kl = this.kick.length(); if (kl > 0.9) this.kick.multiplyScalar(0.9 / kl)
    this.showing = ''; const upright = this.choose(f, flat, vf, vr, d)
    this.act(f, d, alpha, flat, vf, vr)
    if (cut) this.offT = 1
    // the seam of any change fades away
    if (this.offT < 1) { this.offT = Math.min(1, this.offT + dt / this.offLen); const k = 1 - this.offT, w = k * k * k * (k * (k * 6 - 15) + 10); if (this.offT - dt / this.offLen <= 0.0001) { for (let i = 0; i < PP; i += 4) { qmul(this.q, 0, this.was, i, conj(this.out, i, this.q), 8); this.off[i] = this.q[0]; this.off[i + 1] = this.q[1]; this.off[i + 2] = this.q[2]; this.off[i + 3] = this.q[3] } for (let i = PP; i < PP + 3; i++) this.off[i] = this.was[i] - this.out[i] } for (let i = 0; i < PP; i += 4) { qmix(this.q, 0, ID, 0, this.off, i, w); qmul(this.q, 4, this.q, 0, this.out, i); this.out[i] = this.q[4]; this.out[i + 1] = this.q[5]; this.out[i + 2] = this.q[6]; this.out[i + 3] = this.q[7] } for (let i = PP; i < PP + 3; i++) this.out[i] += this.off[i] * w }
    const heavy = this.kind === 'bastion' ? 0.6 : 1, thrown = f.stance === 'tumble' || (f.stance === 'dead' && !f.grounded), drop = !f.grounded && f.stance === 'air' && !f.act && !this.pose ? clamp((-v.y - 2.5) / 17, 0, 1) : 0
    this.flail(d, this.pose ? 0 : thrown ? 1 : f.stance === 'held' ? 0.7 : drop * 0.85, (thrown ? 5 + clamp(Math.hypot(flat, v.y) * 0.22, 0, 7) : f.stance === 'held' ? 9 : 5 + drop * 5) * heavy)
    this.finish(f, dt, upright)
    // glove light and passing looks
    const act = f.act, L = this.heat, hot = (x: number, to: number) => ease(x, to, to > x ? 30 : 5, dt); L.left = hot(L.left, act === 'alt' || act === 'shift' ? 1.1 : act === 'r' ? 0.6 : 0); L.right = hot(L.right, act === 'beam' || act === 'r' ? 1.5 : act === 'q' || act === 'e' ? 1.2 : 0); L.hair = hot(L.hair, (f.x.stacks ?? 0) * 0.55 + (act === 'r' ? 1.6 : act === 'riposte' ? 1 : 0))
    if (this.guns.length) { // stored charge warms both pistols; each round flares the one that fired it
      const c = (f.x.charge ?? 0) * 0.9, t = f.actT; let l = c, r = c; if (act === 'basic' && t >= 2 && t < 11) { const n = t < 5 ? 0 : t < 8 ? 1 : 2, hotR = (n + f.seq) % 2 === 0; if (t - 2 - n * 3 < 2) hotR ? r += 2.4 : l += 2.4 } else if (act === 'alt') l = r = t < 12 ? c + t * 0.14 : t < 15 ? 3 : 0.3; else if (act === 'r') l = r = 1.9; else if (act === 'q') l = r = 1.3; else if (act === 'e') l = 1.6; else if (act === 'shift') l = r = 1.4
      L.left = ease(this.warm.l, l, l > this.warm.l ? 40 : 9, dt); L.right = ease(this.warm.r, r, r > this.warm.r ? 40 : 9, dt); this.warm.l = L.left; this.warm.r = L.right }
    if (this.kind === 'bastion') { // the coil drinks in the wind-up and spends it on the blow; the furnace answers the heavy arts, and gutters when he is shaken
      const w = act === 'basic' ? (f.seq === 2 ? 10 : 9) : act === 'alt' ? 11 : act === 'q' ? 10 : 0, t = f.actT, low = f.stance === 'dead' ? -0.9 : f.stance === 'stun' ? -0.45 - 0.25 * Math.sin(this.loopT * 31) * Math.sin(this.loopT * 7) : 0
      const l = w ? (t < w ? t / w * 0.9 : Math.max(0, 2.4 - (t - w) * 0.16)) : act === 'e' ? 0.5 : act === 'r' ? (t < 16 ? t * 0.1 : 2.6) : 0, r = act === 'shift' ? 1.8 : act === 'r' ? (t < 16 ? 0.4 + t * 0.08 : 2.2) : act === 'e' ? (t < 14 ? 0.5 : 1.4) : w ? 0.35 : 0
      L.left = ease(this.warm.l, l + low, l > this.warm.l ? 40 : 7, dt); L.right = ease(this.warm.r, r + low, r > this.warm.r ? 26 : 5, dt); this.warm.l = L.left; this.warm.r = L.right }
    this.look.flash = Math.max(0, this.look.flash - dt * 11); for (let k = 0; k < 3; k++) { const l = k === 2 ? this.lookH : k ? this.lookR : this.lookL, gl = k === 2 ? this.glow.hair : k ? this.glow.right : this.glow.left, h = k === 2 ? L.hair : k ? L.right : L.left, o = this.look; l.flash = o.flash; l.flashColor = o.flashColor; l.team = o.team; l.teamAmt = o.teamAmt * (k === 2 ? 1 : 0.3); l.mark = o.mark * (k === 2 ? 1 : 0.35); l.dissolve = o.dissolve; l.dissolveColor = o.dissolveColor; l.fade = o.fade; l.ink = o.ink; l.lift = o.lift; l.liftColor = o.liftColor; l.glow = o.glow * (gl + h + Math.sin(this.loopT * (k ? 2.6 : 1.9)) * 0.08) }
    this.nextBlink -= dt; if (this.nextBlink < -0.16) this.nextBlink = 1.4 + Math.abs(Math.sin(this.loopT * 7.3)) * 3.4; const off = wrap(Math.atan2(f.aim.x, f.aim.z) - this.yaw), turned = Math.max(this.upper, 0.55); if (this.face) { this.face.scene = this.pose; this.face.sceneT = this.showT } this.face?.update(f, dt, this.aiming && !this.pose && Math.abs(off) < 2 ? off - this.aimX * turned : 0, this.aiming && !this.pose ? Math.asin(clamp(f.aim.y, -1, 1)) - this.aimY * turned : 0)
    const shut = f.stance === 'dead' ? 1 : (this.face?.lids ?? 0) > 0.1 ? Math.max(this.face!.lids, this.nextBlink < 0 ? 1 : 0) : this.look.flash > 0.15 ? 0.8 : this.nextBlink < 0 ? Math.sin(clamp(-this.nextBlink / 0.16, 0, 1) * Math.PI) : REST[this.kind] ?? 0; this.lids.v = ease(this.lids.v, shut, 60, dt)
  }
  /** Has come to rest in death. */ private down = false
  private kindAt = 0
  private enter(s: string, t: number) { if (this.state !== s) { this.state = s; this.clock = 0; this.smoothFrom(t) } }
  /** The body's own pose, before any act. Returns how upright it is (for leg work). */
  private choose(f: Fighter, flat: number, vf: number, vr: number, d: number): number {
    const B_ = this.base, st = f.stance; this.rush = 0; if (st !== 'dead') this.down = false
    if (this.pose) { this.enter('pose ' + this.pose, 0.35); const c = this.clip(this.pose); this.showing = c.name; this.showT = this.pose.startsWith('win') ? this.clock : this.clock % c.dur; sample(B_, c, this.clock, !/^(win|death|getup)/.test(this.pose) || false); if (this.pose.startsWith('win')) { const t = this.clock; sample(B_, c, t < c.dur ? t : c.dur - 2 + ((t - c.dur) % 2), false) } return 0 }
    if (this.state === 'land' && f.grounded && flat < 3.5 && !f.act && this.clock < 0.62) { sample(B_, this.clip('land'), this.clock, false); return 0 }
    switch (st) {
      case 'dead': { const flung = this.state === 'tumble' || this.state === 'dead'; this.enter('dead', 0.15); if (f.grounded && !this.down) { this.down = true; if (flung && this.turnT > 0) { this.smoothFrom(0.18); this.clock = this.clip('death').dur * 0.42 } else this.clock = 0 } } if (f.grounded) { sample(B_, this.clip('death'), this.clock * 1.25, false); return 0 } sample(B_, this.clip('tumble'), this.clock, true); return 0
      case 'tumble': this.enter('tumble', 0.09); sample(B_, this.clip('tumble'), this.clock * clamp(0.5 + flat * 0.03, 0.6, 1.5), true); return 0
      case 'stun': this.enter('stun', 0.18); sample(B_, this.clip('stun'), this.clock, true); return 1
      case 'held': this.enter('held', 0.15); sample(B_, this.clip('held'), this.clock, true); return 0
      case 'slide': if (f.act !== 'shift') { this.enter('slide', 0.14); sample(B_, this.clip('slide'), this.clock, true); return 0 } break
      case 'rail': this.enter('rail', 0.16); sample(B_, this.clip('rail'), this.clock, true); return 0
      case 'glide': this.enter('glide', 0.22); sample(B_, this.clip('glide'), this.clock, true); return 0
      case 'grapple': this.enter('grapple', 0.15); sample(B_, this.clip(this.kind === 'kael' ? 'swing_kael' : 'rise'), this.clock, true); return 0
    }
    if (!f.grounded) {
      if (this.spin > 0.12) { this.enter('tuck', 0.07); sample(B_, this.clip('tuck'), this.clock, true); return 0 }
      const was = this.state; this.enter('air', was === 'tuck' ? 0.2 : 0.13); sample(B_, this.clip('rise'), this.clock, true); sample(this.A, this.clip('fall'), this.clock, true); blend(B_, this.A, step(3.5, -3.5, f.v.y)); return 0
    }
    if (st === 'crouch') { this.enter('crouch', 0.16); sample(B_, this.clip('crouch'), this.clock, true); if (flat > 0.4) { this.phase = (this.phase + d * flat / 1.5) % 1; const c = this.clip('crouch_f'); sample(this.A, c, this.phase * c.dur, true); blend(B_, this.A, step(0.3, 1.2, flat)) } return 1 }
    const moving = flat > 0.35; if (this.state !== 'run' || !moving) this.enter(moving ? 'run' : 'idle', moving ? 0.14 : 0.24)
    if (!moving) { const fight = f.act !== '' || f.combo > 0 || (f.x.calm ?? 9) < 4; sample(B_, this.clip(fight ? 'ready' : IDLE[this.kind] ?? 'idle'), this.clock, true); return 1 }
    // running: pick the two gaits either side of the way it goes, in step with each other, feet as fast as the ground
    const k = this.scale, deg = Math.atan2(vr, vf) * 180 / Math.PI; let i = 0; while (i < 7 && deg > GAITS[i + 1][0]) i++; const t = clamp((deg - GAITS[i][0]) / 45, 0, 1), ahead = step(40, 12, Math.abs(deg))
    const w = step(1.2, 4.2, flat), sp = step(6.4, 8.2, flat) * ahead, native = mix(mix(1.15, mix(6.6, 5.9, ahead), w), 9.1, sp) * k, turn = mix(mix(40 / 30, 28 / 30, w), 20 / 30, sp)
    this.phase = (this.phase + d * clamp(flat / native, 0.35, 1.6) / turn) % 1; const g0 = this.clip(GAITS[i][1]), g1 = this.clip(GAITS[i + 1][1]); sample(B_, g0, this.phase * g0.dur, true); if (t > 0.02) { sample(this.A, g1, this.phase * g1.dur, true); blend(B_, this.A, t) }
    if (w < 1) { const c = this.clip('walk'); sample(this.A, c, this.phase * c.dur, true); blend(B_, this.A, 1 - w) } if (sp > 0) { const c = this.clip('sprint'); sample(this.A, c, this.phase * c.dur, true); blend(B_, this.A, sp); this.rush = sp }
    if (flat < 1.1) { sample(this.A, this.clip('idle'), this.clock, true); blend(B_, this.A, step(1.1, 0.35, flat)) }
    return 1
  }
  /** Lays the act over it: whole body when standing, chest and arms when the legs are busy. */
  private act(f: Fighter, d: number, alpha: number, flat: number, vf: number, vr: number) {
    const O = this.out; O.set(this.base); const loose = f.stance === 'tumble' || f.stance === 'held' || f.stance === 'dead' || f.stance === 'stun', p = this.pose || loose ? null : playOf(this.kind, f.act, this.kind === 'bastion' && f.act === 'alt' ? (this.high = this.actKey.startsWith('alt') ? this.high : f.grounded ? 0 : 1) : f.seq)
    const key = p ? f.act + f.seq : ''; if (key !== this.actKey) { const again = key.startsWith('beam') && this.actKey.startsWith('beam'); this.actKey = key; if (!again) this.smoothFrom(p ? 0.07 : 0.2) } else if (p && f.actT < this.lastT - 1 && !p.loop) this.smoothFrom(0.06); this.lastT = f.actT
    this.upper = p ? p.aim : ease(this.upper, 0, 10, d); if (!p) { this.legsIn = 0; return }
    const x = f.actT + (f.stop > 0 ? 0 : alpha), t = p.loop ? this.loopT : x < p.w ? x / Math.max(p.w, 1e-3) * p.hit : p.hit + (x - p.w) / Math.max(1, p.n - p.w) * (p.end - p.hit), A = this.actP
    if (f.act === 'dodge' || (f.act === 'shift' && p.clip === 'dash_f')) { const a = Math.atan2(f.dir.x * Math.cos(this.yaw) - f.dir.z * Math.sin(this.yaw), f.dir.x * Math.sin(this.yaw) + f.dir.z * Math.cos(this.yaw)), fb = Math.cos(a), lr = Math.sin(a); sample(A, this.clip(fb >= 0 ? 'dash_f' : 'dash_b'), t, false); sample(this.B, this.clip(lr >= 0 ? 'dash_l' : 'dash_r'), t, false); blend(A, this.B, lr * lr); void vf; void vr } else sample(A, this.clip(p.clip), t, !!p.loop); this.showing = p.clip; this.showT = t
    const fade = p.loop ? 1 : 1 - step(p.n * 0.86, p.n * 1.02, x), legs = f.grounded || p.aim === 0 ? (p.legs ? (p.aim === 0 && f.act !== 'e' && (f.act !== 'r' || f.kind === 'kael') ? 1 : step(4.5, 1.2, flat)) : 0) : 0.25; this.legsIn = legs * fade
    // the chest keeps the direction the act gives it, whatever the hips are doing: blend the first spine joint in the body's own space
    const q = this.q; qmul(q, 0, A, PEL * 4, A, S1 * 4); qmul(q, 4, O, PEL * 4, O, S1 * 4); qmix(q, 8, q, 4, q, 0, fade); for (let i = 0; i < NB; i++) { const w = mix(UPPER[i], 1, legs) * fade; if (w > 0) qmix(O, i * 4, O, i * 4, A, i * 4, w) } for (let i = PP; i < PP + 3; i++) O[i] = mix(O[i], A[i], legs * fade)
    qdiv(q, 12, O, PEL * 4, q, 8); for (let i = 0; i < 4; i++) O[S1 * 4 + i] = q[12 + i]
  }
  /** How the whole figure was last turned over while thrown, and how much of that is left to come out of. */ private turnQ = new THREE.Quaternion(); private turnT = 0; /** Limbs thrown about: how much, and their own clock. */ private wild = 0; private wildT = 0; private reel = 0
  /** Arms and legs that nobody is steering: each swings round its joint on its own beat, so no two bodies and no two turns look alike. */
  private flail(d: number, want: number, rate: number) {
    this.wild = ease(this.wild, want, want > this.wild ? 9 : 7, d); this.wildT += d * rate; const w = this.wild; if (w < 0.01) return; const O = this.out, q = this.q, t = this.wildT + this.kindAt * 1.7
    for (let k = 0; k < 2; k++) { const g = k ? -1 : 1, u = ARMS[k], a = t + k * 2.3, i = u * 4, e = (u + 1) * 4, h = LEGS[k * 3] * 4, n = LEGS[k * 3 + 1] * 4, b = t * 0.83 + k * 2.9
      qaxis(q, 0, 1, 0, 0, Math.sin(a) * 0.5 * w); qmul(q, 4, O, i, q, 0); qaxis(q, 0, 0, 0, 1, Math.cos(a) * 0.42 * w * g); qmul(O as any, i, q, 4, q, 0); qaxis(q, 0, 1, 0, 0, (0.5 + 0.5 * Math.sin(a * 1.3 + 0.8)) * (this.kind === 'bastion' && k ? 0.15 : 0.5) * w); qmul(q, 4, O, e, q, 0); for (let j = 0; j < 4; j++) O[e + j] = q[4 + j]
      qaxis(q, 0, 1, 0, 0, Math.sin(b) * 0.42 * w); qmul(q, 4, q, 0, O, h); for (let j = 0; j < 4; j++) O[h + j] = q[4 + j]; qaxis(q, 0, 1, 0, 0, (0.5 + 0.5 * Math.sin(b * 1.2 + 1.9)) * 0.55 * w); qmul(q, 4, O, n, q, 0); for (let j = 0; j < 4; j++) O[n + j] = q[4 + j] }
    bendBy(O, S2, Math.sin(t * 0.7) * 0.2 * w, Math.sin(t * 0.9) * 0.16 * w, 0, q); bendBy(O, HEAD, Math.sin(t * 0.6 + 2) * 0.3 * w, Math.sin(t * 1.1 + 1) * 0.22 * w, 0, q)
  }
  private lastT = 0; /** Bastion's heave began in the air. */ private high = 0
  /** Aim, recoil, knees and feet; then the bones, the cloth and the sockets. */
  private finish(f: Fighter, dt: number, upright: number) {
    const O = this.out, q = this.q, wq = this.wq, wp = this.wp, T = this.T, k = this.scale
    // the chest and head turn to the crosshair
    const ay = this.aiming && !this.pose ? clamp(Math.asin(clamp(f.aim.y, -1, 1)), -1.1, 1.1) : 0, ax = this.aiming && !this.pose && f.stance !== 'tumble' && f.stance !== 'dead' ? wrap(Math.atan2(f.aim.x, f.aim.z) - this.yaw) : 0, near = Math.abs(ax) < 2.2, want = this.upper > 0 && f.act ? this.upper : 0
    this.aimX = ease(this.aimX, near ? clamp(ax, -1.25, 1.25) : 0, 14, dt); this.aimY = ease(this.aimY, ay, 18, dt)
    const yawC = this.aimX * want, pitC = -this.aimY * want * 0.85 - this.rush * 0.36, glance = (1 - want) * (f.stance === 'ground' || f.stance === 'air' ? 1 : 0), yh = this.aimX * 0.55 * glance, ph = -this.aimY * 0.55 * glance, c = Math.cos(this.yaw), s = Math.sin(this.yaw), kf = this.kick.x * s + this.kick.z * c, kr = this.kick.x * c - this.kick.z * s
    for (const [b, w, h] of SPINE) bendBy(O, b, yawC * w + yh * h, pitC * w + ph * h + kf * 0.5 * (w + h * 0.5), -kr * 0.5 * (w + h * 0.5), q)
    // pelvis place from shares of the library's body to this one's
    const px = O[PP] * k, pz = O[PP + 2], py = O[PP + 1] * k; const B = this.bones
    wq[0] = T0R[0]; wq[1] = T0R[1]; wq[2] = T0R[2]; wq[3] = T0R[3]; qmix(wq, 0, O, 0, O, 0, 0); wp[0] = wp[1] = wp[2] = 0; T[PEL * 3] = px; T[PEL * 3 + 1] = py; T[PEL * 3 + 2] = pz * k; this.fk(PEL, NB)
    // knees: the hips drop or the ground tilts, the feet stay
    const dip = this.dip * k; if (upright > 0 || dip < -0.004) {
      const n = f.n, tilt = upright > 0 && f.grounded && n.y > 0.5 && n.y < 0.9995, nf = tilt ? -(n.x * s + n.z * c) / n.y : 0, nr = tilt ? -(n.x * c - n.z * s) / n.y : 0, fl = LEGS[2] * 3, fr = LEGS[5] * 3, hl = nr * wp[fl] + nf * wp[fl + 2], hr = nr * wp[fr] + nf * wp[fr + 2], drop = Math.min(0, hl, hr) * 0.9 + dip
      if (Math.abs(drop) > 0.003 || tilt) { const tx = FEET; tx[0] = wp[fl]; tx[1] = wp[fl + 1] + hl; tx[2] = wp[fl + 2]; tx[3] = wp[fr]; tx[4] = wp[fr + 1] + hr; tx[5] = wp[fr + 2]; for (let i = PEL; i < NB; i++) wp[i * 3 + 1] += drop; this.leg(0, tx[0], tx[1], tx[2]); this.leg(3, tx[3], tx[4], tx[5]) }
      qrot(q, 0, wq, 0, 0, 0, 0); const ry = wp[PEL * 3 + 1]; conj(wq, 0, q); qrot(q, 12, q, 8, wp[PEL * 3], ry, wp[PEL * 3 + 2]); T[PEL * 3] = q[12]; T[PEL * 3 + 1] = q[13]; T[PEL * 3 + 2] = q[14]
    }
    if (this.grip) for (const h of this.kind === 'bastion' ? RIGHT : BOTH) for (let i = (h + 1) * 4; i < (h + 16) * 4; i++) O[i] = this.grip[i]
    if (this.guns.length) { const w = TWIRL[this.showing]; for (let g = 0; g < 2; g++) { const o = this.guns[g]; o.b.quaternion.copy(o.q); if (w) for (const [a, e, l, r] of w) if (this.showT > a && this.showT < e) o.b.quaternion.multiply(tmpQ.setFromAxisAngle(AXIS, step(a, e, this.showT) * (g ? r : l) * Math.PI * 2)) } }
    for (let i = 1; i < NB; i++) { B[i].quaternion.set(O[i * 4], O[i * 4 + 1], O[i * 4 + 2], O[i * 4 + 3]) } B[PEL].position.set(T[PEL * 3], T[PEL * 3 + 1], T[PEL * 3 + 2])
    for (const m of this.mids) { const b = this.bones[m.of].quaternion; if (m.hang) { tmpQ.setFromUnitVectors(m.hang, tmpV.set(0, 1, 0).applyQuaternion(b)); m.b.quaternion.identity().slerp(tmpQ, m.w).multiply(m.q) } else m.b.quaternion.copy(m.rest).slerp(b, m.w).multiply(tmpQ.copy(m.rest).invert().multiply(m.q)) }
    // the whole figure: lean from the soles, turn over about the middle
    const M = this.model, R = this.root, half = BODY[this.kind].h * 0.5; R.rotation.set(0, this.yaw, 0); M.rotation.set(0, 0, 0); M.position.set(0, 0, 0); M.scale.set(1, 1, 1)
    const thrown = f.stance === 'tumble' || (f.stance === 'dead' && !f.grounded)
    if (this.spin > 0) { this.spin = Math.max(0, this.spin - dt / 0.42); const t = 1 - this.spin; M.quaternion.setFromAxisAngle(tmpV.copy(this.spinAx), t * t * (3 - 2 * t) * Math.PI * 2); if (this.turnT > 0) { this.turnT = Math.max(0, this.turnT - dt / 0.3); M.quaternion.premultiply(tmpQ.identity().slerp(this.turnQ, smooth(this.turnT))) } pivot(M, half) }
    else if (thrown) { const l = Math.hypot(f.v.x, f.v.z) || 1, rate = clamp(Math.hypot(l, f.v.y) * 0.42, 2.5, 11) * (this.kind === 'bastion' ? 0.72 : 1), fx = (f.v.x * s + f.v.z * c) / l, rx = (f.v.x * c - f.v.z * s) / l
      // turned on by what it has, about an axis that wanders: never the same wheel twice
      if (this.turnT <= 0) this.turnQ.identity(); this.turnT = 1; if (f.stop <= 0) this.turnQ.premultiply(tmpQ.setFromAxisAngle(tmpV.set(-fx, 0.25 + 0.3 * Math.sin(this.wildT * 0.5), rx + 0.2 * Math.cos(this.wildT * 0.37)).normalize(), dt * rate)).normalize(); M.quaternion.copy(this.turnQ); pivot(M, half) }
    else {
      this.reel = ease(this.reel, f.stance === 'stun' ? 1 : 0, 7, dt); const w = this.loopT * 3.6, r = this.reel * (this.kind === 'bastion' ? 0.05 : 0.085); M.rotation.set(this.pitch + Math.sin(w) * r, Math.sin(w * 0.5) * r, this.lean + Math.cos(w) * r)
      if (this.turnT > 0) { this.turnT = Math.max(0, this.turnT - dt / (f.grounded ? 0.16 : 0.34)); M.quaternion.premultiply(tmpQ.identity().slerp(this.turnQ, smooth(this.turnT))); pivot(M, half * smooth(this.turnT)) }
      const sq = clamp(-this.dip * 0.16, -0.02, 0.06), air = !f.grounded && f.stance === 'air' ? clamp(Math.abs(f.v.y) * 0.0022, 0, 0.05) : 0; M.scale.set(1 + sq - air * 0.5, 1 - sq + air, 1 + sq - air * 0.5)
    }
    R.updateMatrixWorld(true); if (this.level < 2) this.springs?.update(Math.min(dt, 0.05)); else this.springs?.reset()
    if (this.orbs.length) this.orbit(f, dt)
    const grab = (o: THREE.Vector3, b: number, y: number) => o.set(0, y, 0).applyMatrix4(B[b].matrixWorld); grab(this.hand.left, at5, 0.09); grab(this.hand.right, at6, 0.09); grab(this.chest, S3, 0.06); grab(this.head, HEAD, 0.1); for (let i = 0; i < this.vents.length; i++) this.vents[i].copy(this.ventAt[i]).applyMatrix4(B[S3].matrixWorld)
  }
  /** Small worlds on a tilted ring: a wide slow turn at rest, tight and quick about the hands while an act runs, trailing when she darts off. */
  private orbit(f: Fighter, dt: number) {
    const n = this.orbs.length, w = this.wp, busy = f.act !== '' && f.act !== 'dodge', far = f.act === 'r' ? 0.95 : f.act === 'alt' ? 0.72 : busy ? 0.34 : 0.58; this.orbIn = ease(this.orbIn, busy ? 1 : 0, busy ? 16 : 4, dt); this.orbR = ease(this.orbR, far, 9, dt); this.orbT += dt * (0.9 + this.orbIn * 7)
    const c = this.orbC, k = this.scale, hx = (w[at5 * 3] + w[at6 * 3]) / 2, hy = (w[at5 * 3 + 1] + w[at6 * 3 + 1]) / 2, hz = (w[at5 * 3 + 2] + w[at6 * 3 + 2]) / 2, h = f.act === 'r' || f.act === 'alt' ? 0 : this.orbIn * 0.75
    tmpV.set(mix(w[S3 * 3], hx, h), mix(w[S3 * 3 + 1] - 0.1 * k, hy, h), mix(w[S3 * 3 + 2], hz, h)); if (c.distanceToSquared(tmpV) > 4 || this.orbT < 0.3) c.copy(tmpV); else c.lerp(tmpV, 1 - Math.exp(-11 * dt))
    for (let i = 0; i < n; i++) { const a = this.orbT + i * Math.PI * 2 / n, o = this.orbs[i], r = this.orbR * k, x = Math.sin(a) * r, z = Math.cos(a) * r; o.position.set(c.x + x, c.y + x * 0.30 - z * 0.22 + Math.sin(this.orbT * 1.7 + i * 2.1) * 0.05, c.z + z); o.rotation.set(Math.sin(a) * 0.5, -a * 1.6, Math.cos(a * 0.7) * 0.6); o.updateMatrixWorld(true) }
  }
  private orbR = 0.58
  private fk(a: number, b: number) { const O = this.out, wq = this.wq, wp = this.wp, T = this.T; for (let i = a; i < b; i++) { const p = PARENT[i]; qmul(wq, i * 4, wq, p * 4, O, i * 4); qrot(this.q, 28, wq, p * 4, T[i * 3], T[i * 3 + 1], T[i * 3 + 2]); wp[i * 3] = wp[p * 3] + this.q[28]; wp[i * 3 + 1] = wp[p * 3 + 1] + this.q[29]; wp[i * 3 + 2] = wp[p * 3 + 2] + this.q[30] } }
  /** Puts a foot at a place by turning thigh and shin; the knee keeps its plane. */
  private leg(o: number, x: number, y: number, z: number) {
    const q = this.q, wq = this.wq, wp = this.wp, O = this.out, a = LEGS[o], b = LEGS[o + 1], c = LEGS[o + 2], T = this.T, l1 = Math.hypot(T[b * 3], T[b * 3 + 1], T[b * 3 + 2]), l2 = Math.hypot(T[c * 3], T[c * 3 + 1], T[c * 3 + 2]), ax = wp[a * 3], ay = wp[a * 3 + 1], az = wp[a * 3 + 2], foot = SOLE; for (let i = 0; i < 4; i++) foot[i] = wq[c * 4 + i]
    let dx = x - ax, dy = y - ay, dz = z - az, r = Math.hypot(dx, dy, dz) || 1e-5; const R = clamp(r, Math.abs(l1 - l2) + 0.02, (l1 + l2) * 0.999); dx /= r; dy /= r; dz /= r; r = R; qrot(q, 0, wq, a * 4, 0, 0, -1); let px = q[0], py = q[1], pz = q[2]; const e = px * dx + py * dy + pz * dz; px -= dx * e; py -= dy * e; pz -= dz * e; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl
    const ca = clamp((l1 * l1 + r * r - l2 * l2) / (2 * l1 * r), -1, 1), sa = Math.sqrt(1 - ca * ca), ux = dx * ca + px * sa, uy = dy * ca + py * sa, uz = dz * ca + pz * sa; qrot(q, 0, wq, a * 4, 0, 1, 0); qswing(q, 4, q[0], q[1], q[2], ux, uy, uz); qmul(q, 8, q, 4, wq, a * 4); for (let i = 0; i < 4; i++) wq[a * 4 + i] = q[8 + i]; qdiv(O, a * 4, wq, PEL * 4, wq, a * 4); this.fk(b, b + 1)
    const ex = ax + dx * r - wp[b * 3], ey = ay + dy * r - wp[b * 3 + 1], ez = az + dz * r - wp[b * 3 + 2], el = Math.hypot(ex, ey, ez) || 1; qrot(q, 0, wq, b * 4, 0, 1, 0); qswing(q, 4, q[0], q[1], q[2], ex / el, ey / el, ez / el); qmul(q, 8, q, 4, wq, b * 4); for (let i = 0; i < 4; i++) wq[b * 4 + i] = q[8 + i]; qdiv(O, b * 4, wq, a * 4, wq, b * 4); qdiv(O, c * 4, wq, b * 4, foot, 0); this.fk(c, c + 2)
  }
  dispose() { mirrored.delete(this.glass); this.root.removeFromParent(); this.lod.flat().forEach((m) => (m as THREE.SkinnedMesh).skeleton?.dispose()) }
}
export { SHOW, WIN }
export type { Play }
/** How shut the eyes of the body being drawn are. */
const blink = (N.uniform(0) as any).onObjectUpdate(({ object }: any) => object.userData.blink?.v ?? 0)
const gazeX = (N.uniform(0) as any).onObjectUpdate(({ object }: any) => object.userData.gaze?.x ?? 0), gazeY = (N.uniform(0) as any).onObjectUpdate(({ object }: any) => object.userData.gaze?.y ?? 0), ball = (N.uniform(new THREE.Vector4(0.03, 1.6, 0.1, 0.02)) as any).onObjectUpdate(({ object }: any) => object.userData.ball ?? BALL)
const BALL = new THREE.Vector4(0.03, 1.6, 0.1, 0.02)
/** Where the eyeballs lie in the resting head: middle of the left one and its half height. */
function balls(g: THREE.BufferGeometry) { if (g.userData.ball) return; const p = g.getAttribute('position'), b = new THREE.Box3(), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) if (p.getX(i) > 0) b.expandByPoint(v.fromBufferAttribute(p as any, i)); const c = b.getCenter(new THREE.Vector3()); g.userData.ball = new THREE.Vector4(c.x, c.y, c.z, (b.max.y - b.min.y) / 2) }
/** The eyeball turned about its middle. */
const turnEye = (p: any) => { const c = N.vec3(ball.x.mul(p.x.sign()), ball.y, ball.z), d = p.sub(c), sx = gazeX.sin(), cx = gazeX.cos(), sy = gazeY.sin(), cy = gazeY.cos(), z = d.z.mul(cy).sub(d.y.mul(sy)), y = d.y.mul(cy).add(d.z.mul(sy)); return N.vec3(d.x.mul(cx).add(z.mul(sx)), y, z.mul(cx).sub(d.x.mul(sx))).add(c) }
const VENT = [1, -1].map((g) => { const a = new THREE.Vector3(g * 0.2, 1, -0.16).normalize().multiplyScalar(0.47); return [g * 0.262 + a.x, 1.8 + a.y, -0.315 + a.z] }), RIGHT = [at('hand_r')], BOTH = [at('hand_l'), at('hand_r')]
/** The first arm bone of either side; the elbow is the next. */
const ARMS = [at('upperarm_l'), at('upperarm_r')]
const FEET = new Float64Array(6), SOLE = new Float64Array(4), ID = [0, 0, 0, 1], T0R = [0, 0, 0, 1], at5 = at('hand_l'), at6 = at('hand_r'), SPINE: [number, number, number][] = [[S1, 0.3, 0.05], [S2, 0.35, 0.1], [S3, 0.35, 0.15], [NECK, 0, 0.3], [HEAD, 0, 0.4]]
const conj = (a: ArrayLike<number>, i: number, o: Float32Array) => { o[8] = -a[i]; o[9] = -a[i + 1]; o[10] = -a[i + 2]; o[11] = a[i + 3]; return o }
/** Turns an upright joint about the body's up, side and front. The spine's own axes are near enough those of the body. */
const bendBy = (O: Float32Array, b: number, yaw: number, pitch: number, roll: number, q: Float32Array) => { if (Math.abs(yaw) + Math.abs(pitch) + Math.abs(roll) < 1e-4) return; const i = b * 4; qaxis(q, 16, 0, 1, 0, yaw); qmul(q, 20, O, i, q, 16); qaxis(q, 16, 1, 0, 0, pitch); qmul(q, 24, q, 20, q, 16); qaxis(q, 16, 0, 0, 1, roll); qmul(O as any, i, q, 24, q, 16) }
const smooth = (t: number) => t * t * (3 - 2 * t)
const pivot = (M: THREE.Object3D, h: number) => { tmpV.set(0, h, 0).applyQuaternion(M.quaternion); M.position.set(-tmpV.x, h - tmpV.y, -tmpV.z) }
/** The outline's own normals and widths, in the names cel.ts reads. */
function inkData(g: THREE.BufferGeometry) {
  if (g.getAttribute('inkN')) return; const a = g.getAttribute('_ink'); if (!a) return; const n = a.count, v = new Float32Array(n * 3), w = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) { v[i * 3] = a.getX(i); v[i * 3 + 1] = a.getY(i); v[i * 3 + 2] = a.getZ(i); w[i * 4 + 3] = clamp(a.getW(i), 0, 1) * 255 } g.deleteAttribute('_ink'); g.setAttribute('inkN', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(w, 4, true))
}
/** Hair whose bright tips burn. */
const EMBER: Partial<Record<Kind, boolean>> = { kael: true }
/** How far the lids rest shut. */
const REST: Partial<Record<Kind, number>> = { sera: 0.27 }
/** The eyelids' colour, linear. */
const LID: Partial<Record<Kind, [number, number, number]>> = { sera: [0.5, 0.255, 0.18], wren: [0.4, 0.17, 0.095], kael: [0.17, 0.075, 0.042], vane: [0.5, 0.25, 0.19] }
/** One material per name and figure, shared by every copy. */
function dress(kind: Kind, name: string, map: THREE.Texture | null) {
  const k = kind + ' ' + name; let m = mats.get(k); if (m) return m; if (map) { map.anisotropy = 8 }
  let eyeColor: any = null; const tex = map ? (N.texture(map) as any).rgb : N.vec3(0.5), cel: CelKind = name.startsWith('glow') ? 'crystal' : name === 'lacquer' ? 'leather' : (name as CelKind), rough: Record<string, number> = { metal: 0.34, leather: 0.55, hair: 0.45, crystal: 0.2, lacquer: 0.24 }
  if (name === 'eye' && map) { // kept under the skin's brightness, and shaded by the lid, so that bright light never makes lamps of them
    const y = (N.varying(turnEye(N.positionGeometry).y.sub(ball.y).div(ball.w).mul(0.5).add(0.5)) as any), lid = blink.mul(1.16).sub(0.2).oneMinus(), fold = (N.smoothstep as any)(lid.sub(0.03), lid.add(0.03), y), edge = (N.smoothstep as any)(0.03, 0.13, y.sub(lid).abs()).oneMinus(), wet = tex.pow(1.3).mul(0.62).mul((N.mix as any)(0.5, 1, (N.smoothstep as any)(0.02, 0.5, lid.sub(y)))); eyeColor = N.mix(N.mix(wet, N.vec3(...(LID[kind] ?? [0.4, 0.17, 0.095])), fold), N.vec3(0.012, 0.008, 0.012), edge.mul((N.smoothstep as any)(0.02, 0.12, blink))) }
  m = celMaterial({ map, ...(name === 'eye' && eyeColor ? { colorNode: eyeColor } : {}), kind: cel, roughness: rough[name] ?? 0.6, ...(name.startsWith('glow') ? { emissiveNode: tex.mul(tex).mul(1.4), emissivePower: 3.6 } : name === 'crystal' ? { emissiveNode: tex.mul(tex).mul(0.3), emissivePower: 1 } : name === 'eye' ? { emissiveNode: (eyeColor ?? tex).mul(0.1), emissivePower: 1 } : name === 'skin' ? { emissiveNode: tex.mul(0.1), emissivePower: 1 } : name === 'hair' && EMBER[kind] ? { emissiveNode: tex.mul((N.smoothstep as any)(0.1, 0.5, tex.g)).mul(0.75), emissivePower: 1 } : {}) }); if (name === 'eye') (m as CelMaterial).bend = turnEye; m.name = name; (m as any).plain = map; mats.set(k, m); return m
}
/** A fighter standing still, for menus and pictures. */
export const standIn = (kind: Kind): Fighter => ({ id: 0, kind, team: 0, bot: false, tier: 1, name: kind, p: { x: 0, y: 0, z: 0 }, v: { x: 0, y: 0, z: 0 }, yaw: 0, aim: { x: 0, y: 0, z: 1 }, at: { x: 0, y: 1, z: 20 }, stance: 'ground', stanceT: 0, grounded: true, n: { x: 0, y: 1, z: 0 }, hp: 100, hpMax: 100, broken: false, energy: 100, act: '', actT: 0, seq: 0, dir: { x: 0, y: 0, z: 1 }, cd: { q: 0, e: 0, r: 0, shift: 0, alt: 0, relic: 0 }, cdMax: { q: 1, e: 1, r: 1, shift: 1, alt: 1, relic: 1 }, ult: 0, stop: 0, stun: 0, mag: 0, combo: 0, level: 1, xp: 0, relics: [], shards: 0, hook: null, carrying: '', kos: 0, falls: 0, assists: 0, rescues: 0, dealt: 0, streak: 0, score: 0, backT: 0, safe: 0, x: {} })
