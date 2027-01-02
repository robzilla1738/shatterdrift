import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { CelMaterial, addInk } from '../render/cel'
import { loadGLB } from '../render/load'
import { loadKit, maps, pal, stones } from '../world/nature/kit'
import type { V3, Zone } from '../core/types'
const { Fn, attribute, cameraPosition, clamp, float, fract, max, mix, normalize, normalWorld, positionWorld, sin, smoothstep, texture, uniform, varying, vec2, vec3, abs } = T
// Solid things people make: stone torn from the ground, crystal, steel. All of it drawn with ink, lit like the people.
const heat = uniform(0).onObjectUpdate(({ object }: any) => object.userData.heat ?? 0) as N, hueOf = uniform(new THREE.Color()).onObjectUpdate(({ object }: any) => object.userData.hue ?? AETHER) as N, AETHER = new THREE.Color(0.1, 1.9, 0.5)
const V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), sat = (x: number) => Math.min(1, Math.max(0, x)), out = (t: number) => 1 - (1 - sat(t)) ** 3
/** Stone cut from this land: bands of light over its grain, turf where it faces the sky, and power in its cracks. */
function livingStone(moss: number, grain = 0.34, carved = false) {
  const r = varying(attribute('rest', 'vec3')) as N, n = normalize(varying(attribute('restN', 'vec3'))) as N, c = varying(attribute('color', 'vec3')) as N, w0 = abs(n).pow(4), w = w0.div(w0.x.add(w0.y).add(w0.z)), q = r.mul(grain), tri = (m: THREE.Texture, k: number): N => (texture(m, q.zy.mul(k)) as N).mul(w.x).add((texture(m, q.xz.mul(k)) as N).mul(w.y)).add((texture(m, q.xy.mul(k)) as N).mul(w.z))
  const s = tri(maps.rock, 1).toVar(), b = tri(air.noise, 0.5).toVar(), tone = s.z.sub(0.5).mul(0.95).add(0.5).add(c.y.mul(0.3)).sub(c.z.mul(0.42)).add(b.g.sub(0.5).mul(0.35)), step3 = smoothstep(0.24, 0.3, tone).mul(0.34).add(smoothstep(0.5, 0.57, tone).mul(0.36)).add(smoothstep(0.76, 0.82, tone).mul(0.3))
  const rock = mix(vec3(0.115, 0.1, 0.09), vec3(0.47, 0.42, 0.345), step3).mul(c.x.mul(0.45).add(carved ? 0.4 : 0.55)).mul(carved ? 0.74 : 0.7), up = normalWorld.y.mul(0.72).add(b.b.mul(0.5)).add(moss - 0.62), g = smoothstep(0.58, 0.64, up), turf = mix(pal.leaf.mul(1.1), pal.tip, smoothstep(0.5, 0.58, b.a)).mul(0.6), m = new CelMaterial({ kind: 'stone', colorNode: mix(rock, turf, g) })
  const vein = smoothstep(0.026, 0.009, abs(b.r.sub(0.5))).max(smoothstep(0.72, 0.92, c.z).mul(0.5)), near = smoothstep(0.1, 0.0, abs(b.r.sub(0.5))); m.broad = 2.6; m.name = 'fx made stone'
  // What was carved by hand shines from its own grooves alone, in two clean steps.
  ;(m as any).emissiveNode = carved ? hueOf.mul(smoothstep(0.46, 0.54, c.z).mul(0.2).add(smoothstep(0.68, 0.76, c.z).mul(0.62))).mul(heat) : hueOf.mul(vein.mul(1.5).add(near.mul(0.22))).mul(heat).mul(g.oneMinus().mul(0.8).add(0.2)); return m
}
type Part = { from: string; at: [number, number, number]; size: [number, number, number]; turn?: [number, number, number]; bone?: number }
/** Joins stones of the kit, each squeezed into its box, into one shape. */
function join(parts: Part[], lod: number, skin = false) {
  const P: number[] = [], NN: number[] = [], C: number[] = [], I: number[] = [], SI: number[] = [], SW: number[] = [], m = new THREE.Matrix4(), nm = new THREE.Matrix3(), box = new THREE.Box3(), e = new THREE.Euler()
  for (const p of parts) {
    const l = stones[p.from] ?? Object.values(stones)[0], g = l[Math.min(lod, l.length - 1)].geo, pos = g.attributes.position, nor = g.attributes.normal, col = g.attributes.color, at = P.length / 3; box.setFromBufferAttribute(pos as THREE.BufferAttribute); const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3())
    m.compose(V.set(...p.at), Q.setFromEuler(e.set(...(p.turn ?? [0, 0, 0]))), W.set(p.size[0] / s.x, p.size[1] / s.y, p.size[2] / s.z)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y, -c.z)); nm.getNormalMatrix(m)
    for (let i = 0; i < pos.count; i++) { V.fromBufferAttribute(pos, i).applyMatrix4(m); P.push(V.x, V.y, V.z); V.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); NN.push(V.x, V.y, V.z); C.push(col.getX(i), col.getY(i), col.getZ(i)); SI.push(p.bone ?? 0, 0, 0, 0); SW.push(1, 0, 0, 0) }
    for (let i = 0; i < g.index!.count; i++) I.push(at + g.index!.getX(i))
  }
  const o = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.Float32BufferAttribute(a, n); o.setAttribute('position', f(P, 3)); o.setAttribute('normal', f(NN, 3)); o.setAttribute('rest', f(P, 3)); o.setAttribute('restN', f(NN, 3)); o.setAttribute('color', f(C, 3)); if (skin) { o.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); o.setAttribute('skinWeight', f(SW, 4)) } o.setIndex(I); return o
}
/** A six-sided prism with a cut point, flat faced. `lean` tips it. */
function prism(out: number[], x: number, z: number, r: number, h: number, leanX: number, leanZ: number, yaw: number, deep = 0.5, sides = 6) {
  const at = (i: number, y: number, k: number): number[] => { const a = yaw + i / sides * 6.2832, t = y / h; return [x + Math.cos(a) * r * k + leanX * t, y, z + Math.sin(a) * r * k * 0.86 + leanZ * t] }, tip = [x + leanX * 1.02 + r * 0.2, h, z + leanZ * 1.02]
  for (let i = 0; i < sides; i++) { const a = at(i, -deep, 0.92), b = at(i + 1, -deep, 0.92), c = at(i + 1, h * 0.72 - (i + 1) % 2 * r * 0.5, 1), d = at(i, h * 0.72 - i % 2 * r * 0.5, 1); out.push(...a, ...c, ...b, ...a, ...d, ...c, ...d, ...tip, ...c) }
}
const facets = (p: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return g }
/** Clear stone: dark depths, bright cut edges, light inside it. */
function crystalStuff() {
  const n = normalWorld as N, v = normalize(cameraPosition.sub(positionWorld)), f = float(1).sub(n.dot(v).clamp(0, 1)), b = (texture(air.noise, positionWorld.xy.mul(0.16).add(positionWorld.z.mul(0.13)).sub(v.xy.mul(0.1))) as N).toVar(), face = varying(fract(sin(attribute('normal', 'vec3').dot(vec3(12.3, 45.1, 31.7)).mul(9)).mul(437.5))) as N, m = new CelMaterial({ kind: 'crystal', colorNode: hueOf.mul(mix(0.05, 0.4, face.mul(face))).add(vec3(0.015, 0.035, 0.05)) })
  ;(m as any).emissiveNode = hueOf.mul(smoothstep(0.55, 0.6, b.b).mul(0.13).add(smoothstep(0.016, 0, abs(b.r.sub(0.5))).mul(0.6)).add(f.pow(3).mul(0.5)).add(0.015)).add(vec3(1, 1, 1).mul(smoothstep(0.9, 0.96, f)).mul(0.35)).mul(heat.mul(1.6).add(0.55)); m.name = 'fx made crystal'; return m
}
/** Where its joints lie, as titan_hand.py prints them. */
const JOINTS = [[0, -2.9, 0], [0, 0, 0], [1.06, 4.05, -0.03], [1.36, 5.06, 0.08], [1.57, 5.94, 0.35], [0, 4.03, 0], [-0.14, 5.36, 0.05], [-0.19, 6.37, 0.3], [-0.81, 3.77, -0.08], [-1.25, 4.86, -0.05], [-1.54, 5.78, 0.18], [-1.59, 3.39, -0.03], [-2.08, 4.13, 0.15], [-2.39, 4.6, 0.34], [0.91, 1.39, 0.58], [1.65, 2.14, 0.94], [2.36, 3.32, 1.53]]
type Pool = { all: THREE.Object3D[]; n: number }
export class Made {
  root = new THREE.Group(); ready = false; private pools: Record<string, Pool> = {}; private make: Record<string, () => THREE.Object3D> = {}; private hands = new Map<THREE.Object3D, THREE.Bone[]>()
  constructor() { this.root.name = 'made' }
  async load(base?: string) {
    const [, hand] = await Promise.all([loadKit(base), loadGLB((base ?? './nature/') + 'titan_hand.glb')]); hand.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) this.fist = (o as THREE.Mesh).geometry }); const rock = livingStone(0.42), turfy = livingStone(0.66, 0.5), glass = crystalStuff(), steel = new CelMaterial({ kind: 'metal', color: 0xb8bcc4, roughness: 0.3 }), brass = new CelMaterial({ kind: 'metal', color: 0xb07a38, roughness: 0.4 }), lit = new THREE.MeshBasicNodeMaterial(); lit.colorNode = hueOf.mul(heat.add(0.6))
    const solid = (g: THREE.BufferGeometry, m: THREE.Material, ink = 2.4, tint = 0x17130f) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; if (ink) { o.userData.ink = { width: ink, color: tint }; addInk(o) } return o }
    const ball = join([{ from: 'boulder1', at: [0, 0, 0], size: [1.85, 1.65, 1.75] }], 1)
    const c = ['col0', 'col1', 'col2', 'col3', 'col4'], post = join([{ from: c[0], at: [0, 1.35, 0], size: [1.35, 3.75, 1.3], turn: [0.03, 0.4, -0.02] }, { from: c[1], at: [0.72, 0.65, 0.2], size: [0.8, 2.6, 0.9], turn: [0, 0.9, -0.1] }, { from: c[2], at: [-0.7, 0.4, 0.3], size: [0.85, 2.2, 0.8], turn: [0.06, 2, 0.12] }, { from: c[3], at: [0.15, 0.25, -0.75], size: [0.95, 1.9, 0.75], turn: [-0.12, 0.3, 0.02] }, { from: c[4], at: [-0.35, 0.05, 0.82], size: [0.7, 1.3, 0.6], turn: [0.16, 1.2, 0] }, { from: c[0], at: [-0.1, 3.05, 0.05], size: [0.9, 0.5, 0.95], turn: [0.08, 1.1, 0.05] }], 1)
    const wall: number[] = []; for (let i = 0; i < 9; i++) { const x = -3.15 + i * 0.79, h = 4.25 - Math.abs(i - 4) * 0.22 - (i % 2) * 0.55; prism(wall, x, (i % 2 ? 0.14 : -0.1), 0.56 - (i % 3) * 0.04, h, (i - 4) * 0.05, (i % 2 ? 0.1 : -0.08), i * 0.7) } for (let i = 0; i < 12; i++) { const x = -3.3 + i * 0.6, s = i % 2 ? 1 : -1; prism(wall, x, s * 0.55, 0.26, 1.1 + (i * 7 % 5) * 0.22, s * 0.05, s * 0.32, i) }
    const dart: number[] = []; prism(dart, 0, 0, 0.11, 0.95, 0, 0, 0, 0.5); const barb = facets(dart.slice()), barbs: number[] = []; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.2832, t: number[] = []; prism(t, 0, 0, 0.07, 0.62, 0.0, 0, 0, 0, 4); for (let k = 0; k < t.length; k += 3) { const y = t[k + 1], r = 0.3 - y * 0.42 + t[k], q = y * 0.9 + 0.05; barbs.push(Math.cos(a) * r - Math.sin(a) * t[k + 2], q, Math.sin(a) * r + Math.cos(a) * t[k + 2]) } } const pron = facets(barbs)
    this.make = {
      boulder: () => solid(ball, turfy), pillar: () => solid(post, rock), wall: () => { const o = solid(facets(wall), glass, 2.2, 0x07222b); o.userData.hue = new THREE.Color(0.08, 0.95, 1.05); return o },
      harpoon: () => { const g = new THREE.Group(); g.add(solid(barb, steel), solid(pron, steel)); const s = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.13, 0.34, 8), lit); s.position.y = -0.3; s.userData.hue = new THREE.Color(0.25, 1.1, 2.4); s.userData.heat = 1; g.add(s); return g },
      pylon: () => { const g = new THREE.Group(), leg = (a: number) => { const b = solid(new THREE.BoxGeometry(0.1, 0.55, 0.16), brass, 1.8); b.position.set(Math.cos(a) * 0.24, 0.16, Math.sin(a) * 0.24); b.rotation.set(0, -a, 0.5); g.add(b) }; for (let i = 0; i < 3; i++) leg(i * 2.094); const b = solid(new THREE.CylinderGeometry(0.14, 0.2, 0.5, 8), steel, 2); b.position.y = 0.42; const o = new THREE.Mesh(new THREE.OctahedronGeometry(0.17, 0), lit); o.scale.y = 1.5; o.position.y = 0.95; o.userData.hue = new THREE.Color(0.2, 1.3, 2.6); o.userData.heat = 1; g.add(b, o); g.userData.orb = o; return g },
      hand: () => this.hand(livingStone(0.34, 0.17, true)),
    }; this.ready = true; for (const k in this.make) { const o = this.get(k)!; o.position.y = -900 } // all in sight once, so that nothing is built in the middle of a fight
  }
  private fist: THREE.BufferGeometry | null = null
  /** The carved hand of titan_hand.py on its bones: arm, hand, three for each finger from the first to the last, three for the thumb. */
  private hand(m: THREE.Material) {
    const g = this.fist!.clone(), bones = JOINTS.map(() => new THREE.Bone()); JOINTS.forEach((p, i) => { const up = i === 0 ? -1 : i === 1 ? 0 : (i - 2) % 3 ? i - 1 : 1, q = JOINTS[up] ?? [0, 0, 0]; bones[i].position.set(p[0] - q[0], p[1] - q[1], p[2] - q[2]); if (up >= 0) bones[up].add(bones[i]) })
    g.setAttribute('rest', g.attributes.position); g.setAttribute('restN', g.attributes.normal); const k = new THREE.SkinnedMesh(g, m); k.add(bones[0]); k.updateMatrixWorld(true); k.bind(new THREE.Skeleton(bones)); k.castShadow = k.receiveShadow = true; k.frustumCulled = false; k.userData.ink = { width: 2.8, color: 0x17130f }; addInk(k); this.hands.set(k, bones); return k
  }
  /** Curl of the fingers 0 open .. 1 shut, and how far the whole hand bows forward. */
  pose(o: THREE.Object3D, curl: number, bow: number, spread: number) {
    const b = this.hands.get(o); if (!b) return; b[0].rotation.x = bow * 0.35; b[1].rotation.x = bow * 0.65
    for (let f = 0; f < 4; f++) for (let j = 0; j < 3; j++) { const q = b[2 + f * 3 + j], late = Math.min(1, Math.max(0, curl * 1.25 - f * 0.08)); q.rotation.set([0.95, 1.25, 0.85][j] * late - 0.2 * spread * (j ? 0.4 : 1) + Math.sin(f * 1.7) * 0.05, 0, j ? 0 : (1.5 - f) * (0.05 * curl - 0.09 * spread)) }
    for (let j = 0; j < 3; j++) b[14 + j].rotation.set([0.35, 0.3, 0.3][j] * curl, [-0.75, -0.1, 0][j] * curl, [0.15, 0.35, 0.5][j] * curl - (j ? 0 : 0.15 * spread))
  }
  /** One thing of a kind for this frame; give its place. Null until loaded or when too many stand. */
  get(kind: string, most = 6): THREE.Object3D | null { if (!this.ready) return null; const p = (this.pools[kind] ??= { all: [], n: 0 }); if (p.n >= most) return null; let o = p.all[p.n]; if (!o) { o = this.make[kind](); p.all.push(o); this.root.add(o) } p.n++; o.visible = true; return o }
  begin() { for (const k in this.pools) this.pools[k].n = 0 }
  end() { for (const k in this.pools) { const p = this.pools[k]; for (let i = p.n; i < p.all.length; i++) p.all[i].visible = false } }
  /** Points a thing's Y along a direction. */
  point(o: THREE.Object3D, d: V3, roll = 0) { o.quaternion.setFromUnitVectors(UP, V.set(d.x, d.y, d.z).normalize()); if (roll) o.quaternion.multiply(Q.setFromAxisAngle(UP, roll)) }
  /** Titan's Hand at its moment: bursts up, closes, lifts, turns what it holds to its maker, then bows and lets fly. Whoever it caught hangs at `at` above its place; the farther off it is called, the greater it stands. */
  titanHand(z: Zone, at: number, eye: V3) {
    const o = this.get('hand', 2); if (!o) return; const u = o.userData as { z?: Zone; size: number }; if (u.z !== z) { u.z = z; u.size = Math.min(1.45, Math.max(1.05, Math.hypot(z.p.x - eye.x, z.p.z - eye.z) / 10)) } const s = u.size
    const thrown = z.power === 1 && z.life - z.t < 0.72, k = thrown ? 0.7 - (z.life - z.t) : 0, rise = out(z.t / 0.24), sink = thrown ? sat((k - 0.34) / 0.36) ** 2 : 0, over = Math.sin(sat(z.t / 0.42) * 3.14159) * 0.5, grip = (z as { mask?: number }).mask ? 0.56 : 0.95, curl = thrown ? grip * (1 - out(k / 0.13)) : grip * out((z.t - 0.1) / 0.2), bow = thrown ? -0.35 + out(k / 0.16) * 1.2 - sat((k - 0.2) / 0.4) * 0.3 : -0.35 * sat((z.t - 0.35) / 0.4)
    const show = out(z.t / 0.3) * (thrown ? 1 - out(k / 0.14) : 1), yaw = Math.atan2(z.dir.x, z.dir.z) + 1.3 * show, back = 1.35 * s, foot = at - 3 * s, deep = foot + 7.6 * s
    o.position.set(z.p.x - Math.sin(yaw) * back, z.p.y + foot - deep * (1 - rise + sink) + over, z.p.z - Math.cos(yaw) * back); o.rotation.set(0, yaw, 0); o.scale.setScalar(s); o.userData.heat = thrown ? 1.5 - k * 2 : 0.85 + 0.35 * Math.sin(z.t * 9); this.pose(o, curl, bow, 1 - curl)
  }
  dispose() { this.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); if (m.isSkinnedMesh) m.skeleton.dispose() } }); this.root.removeFromParent() }
}
/** Standing copies of a figure at a moment, in light: what a phase dash leaves. All share one material; how far each has faded and its colour lie with the thing drawn, so nothing is built when one appears. */
export class Ghosts {
  private all: { root: THREE.Group; meshes: THREE.SkinnedMesh[]; t: number; life: number; now: { fade: number; hue: THREE.Color } }[] = []; private i = 0; private mat: THREE.MeshBasicNodeMaterial; private shown = new THREE.Group(); private known = new Set<THREE.BufferGeometry>(); private met = new WeakSet<THREE.Object3D>()
  constructor(private scene: THREE.Object3D, private most = 3) {
    const u = uniform(0).onObjectUpdate(({ object }: any) => object.userData.now.fade) as N, c = uniform(new THREE.Color()).onObjectUpdate(({ object }: any) => object.userData.now.hue) as N, m = (this.mat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false })), f = float(1).sub((normalWorld as N).dot(normalize(cameraPosition.sub(positionWorld))).abs()), n = (texture(air.noise, positionWorld.xy.mul(0.5).add(vec2(positionWorld.z, u))) as N).b, a = smoothstep(u.mul(1.1), u.mul(1.1).add(0.12), n.add(0.1)); m.name = 'fx ghost'; m.colorNode = c.mul(smoothstep(0.42, 0.5, f).mul(1.6).add(0.35)); m.opacityNode = a.mul(u.oneMinus()).mul(smoothstep(0.3, 0.5, f).mul(0.6).add(0.3)); m.blending = THREE.AdditiveBlending
    this.shown.visible = false; scene.add(this.shown)
  }
  private parts(figure: THREE.Object3D) { const src: THREE.SkinnedMesh[] = []; figure.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && !m.userData.isInk && /_L2$/.test(m.name)) src.push(m) }); if (!src.length) figure.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh && !m.userData.isInk && m.visible) src.push(m) }); return src.slice(0, 7) }
  private copy(s: THREE.SkinnedMesh, sk: THREE.Skeleton, now: unknown) { const m = new THREE.SkinnedMesh(s.geometry, this.mat); m.bind(sk, s.bindMatrix); m.matrixAutoUpdate = false; m.matrix.identity(); m.frustumCulled = false; m.renderOrder = 9; m.userData.now = now; return m }
  /** A figure that will leave copies: unseen ones stand by from the start, so the engine builds their shaders while the place loads. */
  ready(figure: THREE.Object3D) { if (this.met.has(figure)) return; this.met.add(figure); for (const s of this.parts(figure)) if (!this.known.has(s.geometry)) { this.known.add(s.geometry); this.shown.add(this.copy(s, s.skeleton, { fade: 1, hue: new THREE.Color() })) } }
  leave(figure: THREE.Object3D, hue: THREE.Color, life: number, t: number) {
    const src = this.parts(figure); if (!src.length) return
    let g = this.all[this.i]; if (!g) { g = { root: new THREE.Group(), meshes: [], t: 0, life: 1, now: { fade: 0, hue: new THREE.Color() } }; this.scene.add(g.root); this.all[this.i] = g }
    this.i = (this.i + 1) % this.most; g.meshes[0]?.skeleton.dispose(); for (const m of g.meshes) m.removeFromParent(); g.meshes.length = 0; g.t = t; g.life = life; g.now.fade = 0; g.now.hue.copy(hue); g.root.visible = true; let sk: THREE.Skeleton | null = null
    for (const s of src) { if (!sk) { const from = s.skeleton; sk = new THREE.Skeleton(from.bones.map((b) => { const o = new THREE.Bone(); o.matrixWorld.copy(b.matrixWorld); o.matrixAutoUpdate = o.matrixWorldAutoUpdate = false; return o }), from.boneInverses) } const m = this.copy(s, sk, g.now); g.root.add(m); g.meshes.push(m) }
  }
  tick(t: number) { for (const g of this.all) if (g?.root.visible) { const k = (t - g.t) / g.life; if (k >= 1) g.root.visible = false; else g.now.fade = k } }
  clear() { for (const g of this.all) if (g) g.root.visible = false }
  dispose() { for (const g of this.all) if (g) { g.meshes[0]?.skeleton.dispose(); g.root.removeFromParent() } this.shown.removeFromParent(); this.mat.dispose() }
}
void clamp; void Fn; void max
