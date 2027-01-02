import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import { pal } from './nature/kit'
import { celMaterial, type CelMaterial } from '../render/cel'
// The one material of carved stone made by tools/blender/hewn.py. Alpha of the picture: 1 stone and leaf, 0.66 gold, 0.33 light; the second picture is fine relief.
const { attribute, float, mix, normalMap, smoothstep, texture, uniform, vec2, vec3 } = T
const WHITE = new THREE.Color(1, 1, 1)
/** Light in the stone: set `mesh.userData.lit` (a colour, straight multiplier; the painted light is pale) to tint and dim what glows. */
export const lit = (uniform(WHITE) as any).onObjectUpdate(({ object }: any) => object.userData.lit ?? WHITE) as N
const parts = (map: THREE.Texture) => { const t = texture(map) as N, a = t.a, gold = smoothstep(0.52, 0.6, a).mul(smoothstep(0.86, 0.78, a)) as N, fire = smoothstep(0.5, 0.42, a) as N; return { rgb: t.rgb as N, gold, fire } }
/** Blades are lit alike from both sides. */
const FLAT = T.transformNormalToView(T.normalLocal).normalize() as N
const once = new Map<string, THREE.Material>()
/** As the land wears it: physical light, rich and quiet. */
export function hewnWorld(name: string, map: THREE.Texture, nmap: THREE.Texture, /** Colour of the light in it, instead of the object's own `userData.lit`; such a material is made new each time. */ glow?: N) {
  const k = 'w' + name + map.uuid; let m = glow ? undefined : (once.get(k) as THREE.MeshStandardNodeMaterial); if (m) return m; const p = parts(map), leaf = name === 'leaf', gem = name === 'crystal'
  m = new THREE.MeshStandardNodeMaterial({ side: leaf ? THREE.DoubleSide : THREE.FrontSide }); m.shadowSide = THREE.DoubleSide; m.name = 'hewn ' + name; const lum = p.rgb.dot(vec3(0.3, 0.55, 0.15)) as N
  m.colorNode = gem ? p.rgb.mul(0.5) : mix(p.rgb.mul(leaf ? 0.9 : 1.05).mul(mix(pal.carved, vec3(1), p.gold)), vec3(0), p.fire); m.roughnessNode = gem ? float(0.18) : mix(float(leaf ? 0.8 : 0.86), float(0.34), p.gold); m.metalnessNode = gem ? float(0) : p.gold.mul(0.9)
  m.emissiveNode = (gem ? p.rgb.mul(p.rgb).mul(1.5) : p.rgb.mul(p.rgb).mul(p.fire).mul(4).add(p.rgb.mul(p.gold).mul(0.05))).mul(glow ?? lit); void lum; if (leaf) m.normalNode = FLAT
  if (!leaf && !gem) m.normalNode = normalMap(texture(nmap), vec2(1.1)); if (!glow) once.set(k, m); return m
}
/** As people wear it: banded light and ink. `glow` replaces the light's own hue (a node), `power` its strength. */
export function hewnDrawn(name: string, map: THREE.Texture, nmap: THREE.Texture, o: { glow?: N; power?: number; key?: string } = {}) {
  const k = 'd' + name + map.uuid + (o.key ?? ''); let m = once.get(k) as CelMaterial; if (m) return m; const p = parts(map), leaf = name === 'leaf', gem = name === 'crystal', hue = o.glow ?? vec3(1), pw = o.power ?? 1
  const inner = p.rgb.mul(p.rgb) as N, g = inner.dot(vec3(0.34, 0.33, 0.33)) as N, fire = (o.glow ? hue.mul(g.mul(1.5)).add(vec3(g.pow(3).mul(0.9))) : inner.mul(lit)) as N, base = (gem && o.glow ? mix(p.rgb, hue.mul(p.rgb.dot(vec3(0.3, 0.4, 0.3))), 0.7) : p.rgb) as N
  m = celMaterial({ colorNode: T.vec4(mix(base, vec3(0.01), p.fire.mul(leaf || gem ? 0 : 1)), 1), kind: leaf ? 'cloth' : gem ? 'crystal' : 'stone', side: leaf ? THREE.DoubleSide : THREE.FrontSide, roughness: gem ? 0.2 : 0.4, emissiveNode: gem ? fire.mul(0.5) : leaf ? vec3(0) : fire.mul(p.fire), emissivePower: 4 * pw }); m.name = 'hewn ' + name
  if (leaf) m.normalNode = FLAT; if (!leaf && !gem) { m.metalNode = p.gold; m.normalNode = normalMap(texture(nmap), vec2(1)) } once.set(k, m); return m
}
/** The outline's normals and widths, in the names cel.ts reads. */
export function inkData(g: THREE.BufferGeometry) {
  if (g.getAttribute('inkN')) return; const a = g.getAttribute('_ink'); if (!a) return; const n = a.count, v = new Float32Array(n * 3), w = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) { v[i * 3] = a.getX(i); v[i * 3 + 1] = a.getY(i); v[i * 3 + 2] = a.getZ(i); w[i * 4 + 3] = Math.max(0, Math.min(1, a.getW(i))) * 255 } g.deleteAttribute('_ink'); g.setAttribute('inkN', new THREE.BufferAttribute(v, 3)); g.setAttribute('color', new THREE.BufferAttribute(w, 4, true))
}
void attribute
