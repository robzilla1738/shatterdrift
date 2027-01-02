import * as THREE from 'three/webgpu'
import { addInk } from '../render/cel'
import { loadGLB, loadTex } from '../render/load'
import type { N } from '../render/tsl'
import { hewnDrawn, hewnWorld, inkData } from './hewn'
// Carved things for the maps, from public/props/props.glb. Every one stands on y = 0 about its own middle and faces +Z; relic, crown and the boons are centred on their hearts, to hang in the air.
//   const P = await Props.load()
//   const o = P.make('shrine'); o.position.set(...); scene.add(o); P.light(o, colour, strength)      one of a kind
//   scene.add(...P.many('wellstone_a', matrices))                                                  many, instanced
//   P.solid('anvil')                                                                                 a low mesh for the map's ground
// `make(name, { drawn: true })` gives the banded, inked look of people, for things to be picked up. Three levels of detail go by distance (`make` only).
export const PROPS = ['relic', 'crystal', 'anvil', 'wellstone_a', 'wellstone_b', 'wellstone_c', 'wellhead', 'crown', 'shrine', 'boon_stone', 'boon_wind', 'boon_storm', 'boon_tide', 'campstone'] as const
export type Prop = (typeof PROPS)[number]
/** Height of each in metres and the circle it stands in. */
export const SIZE: Record<Prop, { h: number; r: number }> = { relic: { h: 1.1, r: 0.55 }, crystal: { h: 0.55, r: 0.2 }, anvil: { h: 1.5, r: 1.3 }, wellstone_a: { h: 2.2, r: 0.7 }, wellstone_b: { h: 2, r: 0.7 }, wellstone_c: { h: 1, r: 0.7 }, wellhead: { h: 0.5, r: 1.35 }, crown: { h: 2, r: 1.5 }, shrine: { h: 3.3, r: 1.9 }, boon_stone: { h: 1, r: 0.5 }, boon_wind: { h: 1, r: 0.5 }, boon_storm: { h: 1.1, r: 0.4 }, boon_tide: { h: 0.8, r: 0.5 }, campstone: { h: 2, r: 0.9 } }
const DRAWN = new Set<Prop>(['relic', 'crystal', 'crown', 'boon_stone', 'boon_wind', 'boon_storm', 'boon_tide'])
type Bit = { mat: string; level: number; g: THREE.BufferGeometry }
export class Props {
  private static one: Promise<Props> | null = null
  static load() { return (this.one ??= Promise.all([loadGLB('props/props.glb'), loadTex('props/props_n.webp', { flipY: false })]).then(([g, n]) => new Props(g.scene, n))) }
  private bits = new Map<string, Bit[]>(); private map!: THREE.Texture
  private constructor(s: THREE.Object3D, private nmap: THREE.Texture) {
    s.updateMatrixWorld(true); nmap.wrapS = nmap.wrapT = THREE.ClampToEdgeWrapping
    s.traverse((x) => { const m = x as THREE.Mesh, k = /^(.+)_([a-z]+)_L(\d)$/.exec(m.name); if (!m.isMesh || !k) return; this.map ??= (m.material as THREE.MeshStandardMaterial).map!; inkData(m.geometry); const g = m.geometry; if (!m.matrixWorld.equals(EYE)) bake(g, m.matrixWorld); const l = this.bits.get(k[1]) ?? []; l.push({ mat: k[2], level: +k[3], g }); this.bits.set(k[1], l) }); this.map.anisotropy = 8
  }
  private mat(name: string, drawn: boolean) { return drawn ? hewnDrawn(name, this.map, this.nmap) : hewnWorld(name, this.map, this.nmap) }
  /** One of a kind, with its levels of detail. */
  make(name: Prop, o: { drawn?: boolean; shadow?: boolean } = {}): THREE.LOD {
    const root = new THREE.LOD(), drawn = o.drawn ?? DRAWN.has(name), r = SIZE[name].h * 6; root.name = name
    for (const l of [0, 1, 2]) { const g = new THREE.Group(); for (const b of this.bits.get(name) ?? []) if (b.level === l) { const m = new THREE.Mesh(b.g, this.mat(b.mat, drawn)); m.castShadow = o.shadow !== false && l < 2; m.receiveShadow = true; m.name = name + ' ' + b.mat; if (b.mat !== 'stone') m.userData.noInk = b.mat === 'leaf'; g.add(m) } if (drawn && l < 2) addInk(g, { width: 2.4 }); root.addLevel(g, l === 0 ? 0 : l === 1 ? r : r * 3.2, 0.08) }
    return root
  }
  /** The same thing in many places: one draw a material. */
  many(name: Prop, at: THREE.Matrix4[], o: { level?: 0 | 1 | 2; drawn?: boolean; shadow?: boolean } = {}): THREE.InstancedMesh[] {
    return (this.bits.get(name) ?? []).filter((b) => b.level === (o.level ?? 1)).map((b) => { const m = new THREE.InstancedMesh(b.g, this.mat(b.mat, !!o.drawn), at.length); at.forEach((x, i) => m.setMatrixAt(i, x)); m.castShadow = o.shadow !== false; m.receiveShadow = true; m.name = name + ' ' + b.mat; m.computeBoundingSphere(); return m })
  }
  /** Several things joined into one shape a material (stone, leaf, crystal): for all that stands at one place. Each keeps its number `of` in the attribute `spot`, so a shader can tell them apart. Draw them with `skin`. */
  cluster(l: { name: Prop; m: THREE.Matrix4; of: number }[], level: 0 | 1 | 2) {
    const by = new Map<string, { g: THREE.BufferGeometry; m: THREE.Matrix4; of: number }[]>(), v = new THREE.Vector3(), q = new THREE.Matrix3(), out: { mat: string; g: THREE.BufferGeometry }[] = []
    for (const o of l) for (const b of this.bits.get(o.name) ?? []) if (b.level === level) { const a = by.get(b.mat); if (a) a.push({ ...o, g: b.g }); else by.set(b.mat, [{ ...o, g: b.g }]) }
    for (const [mat, a] of by) {
      let n = 0, k = 0; for (const o of a) { n += o.g.getAttribute('position').count; k += o.g.index!.count } const P = new Float32Array(n * 3), R = new Float32Array(n * 3), U = new Float32Array(n * 2), O = new Float32Array(n), I = new Uint32Array(k); n = k = 0
      for (const o of a) { const p = o.g.getAttribute('position'), r = o.g.getAttribute('normal'), u = o.g.getAttribute('uv'), x = o.g.index!; q.getNormalMatrix(o.m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.m).toArray(P, (n + i) * 3); v.fromBufferAttribute(r, i).applyMatrix3(q).normalize().toArray(R, (n + i) * 3); U[(n + i) * 2] = u.getX(i); U[(n + i) * 2 + 1] = u.getY(i); O[n + i] = o.of } for (let i = 0; i < x.count; i++) I[k + i] = x.getX(i) + n; n += p.count; k += x.count }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(R, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('spot', new THREE.BufferAttribute(O, 1)); g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); out.push({ mat, g })
    } return out
  }
  /** A material of its own for clusters; `glow` is a node giving the light's colour. */
  skin(mat: string, glow: N) { return hewnWorld(mat, this.map, this.nmap, glow) }
  /** Colour and strength of whatever glows in it. */
  light(o: THREE.Object3D, c: THREE.Color, k = 1) { let l = o.userData.lit as THREE.Color | undefined; if (!l) { l = o.userData.lit = new THREE.Color(); o.traverse((x) => (x.userData.lit = l)) } l.copy(c).multiplyScalar(k) }
  /** Plain low stonework for collision, position only. */
  solid(name: Prop): THREE.BufferGeometry { const b = this.bits.get(name)!.find((x) => x.level === 2 && x.mat === 'stone')!, g = new THREE.BufferGeometry(), p = b.g.getAttribute('position'), a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { a[i * 3] = p.getX(i); a[i * 3 + 1] = p.getY(i); a[i * 3 + 2] = p.getZ(i) } g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setIndex(b.g.index); return g }
}
const EYE = new THREE.Matrix4()
/** Quantised numbers carry a small matrix; folding it in lets one mesh be instanced. */
function bake(g: THREE.BufferGeometry, m: THREE.Matrix4) { const p = g.getAttribute('position'), a = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p as any, i).applyMatrix4(m).toArray(a, i * 3); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.computeBoundingSphere(); g.computeBoundingBox() }
