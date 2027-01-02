// Fewer draws for a figure: one line round all of it instead of one a material, one light body for its shadow instead of all its clothes, one mesh for everything soft when far away.
import * as THREE from 'three/webgpu'
import { celMaterial, inkMaterial } from '../render/cel'
/** Small things: mirrors leave them out (see world/nature/kit). The engine turns this on for every camera it draws with. */
const SMALL = 7
/** Layers only the sun's maps look at: near and middle map, or the middle map alone. */
export const CASTS = 8, CASTS_MID = 9
type Part = { g: THREE.BufferGeometry; /** Line width against the widest, 0..1. */ w?: number }
const kept = new Map<string, THREE.BufferGeometry>()
/** Joins skinned shapes that share one skeleton; kept by name, so every copy of a figure shares it. */
function joined(key: string, parts: Part[], full: boolean, ink: boolean) {
  let g = kept.get(key); if (g) return g; g = new THREE.BufferGeometry(); let nv = 0, ni = 0; const maps = parts.map(({ g }) => { const ix = g.index!, m = new Int32Array(g.attributes.position.count).fill(-1); let n = 0; for (let i = 0; i < ix.count; i++) { const v = ix.getX(i); if (m[v] < 0) m[v] = n++ } nv += n; ni += ix.count; return m })
  const P = new Float32Array(nv * 3), J = new Uint8Array(nv * 4), W = new Uint8Array(nv * 4), N = full || ink ? new Float32Array(nv * 3) : null, U = full || ink ? new Float32Array(nv * 2) : null, C = ink ? new Uint8Array(nv * 4).fill(255) : null, I = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni); let a = 0, b = 0
  parts.forEach(({ g, w = 1 }, k) => {
    const A = g.attributes, m = maps[k], n0 = ink ? A.inkN ?? A._ink ?? A.normal : A.normal, line = A._ink, ix = g.index!; let n = 0
    for (let v = 0; v < m.length; v++) { const i = m[v]; if (i < 0) continue; n++; const o = a + i; P[o * 3] = A.position.getX(v); P[o * 3 + 1] = A.position.getY(v); P[o * 3 + 2] = A.position.getZ(v); for (let c = 0; c < 4; c++) { J[o * 4 + c] = A.skinIndex.getComponent(v, c); W[o * 4 + c] = Math.round(A.skinWeight.getComponent(v, c) * 255) } if (N) { N[o * 3] = n0.getX(v); N[o * 3 + 1] = n0.getY(v); N[o * 3 + 2] = n0.getZ(v) } if (U && A.uv) { U[o * 2] = A.uv.getX(v); U[o * 2 + 1] = A.uv.getY(v) } if (C) C[o * 4 + 3] = Math.round(Math.max(0, Math.min(1, line ? line.getW(v) : A.color?.itemSize === 4 ? A.color.getW(v) : 1)) * w * 255) }
    for (let i = 0; i < ix.count; i++) I[b + i] = a + m[ix.getX(i)]; a += n; b += ix.count
  })
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4, true)); if (N) g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); if (U) g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (C) g.setAttribute('color', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(I, 1)); kept.set(key, g); return g
}
const skin = (g: THREE.BufferGeometry, m: THREE.Material, like: THREE.SkinnedMesh, name: string, look: unknown) => { const s = new THREE.SkinnedMesh(g, m); s.bind(like.skeleton, like.bindMatrix); s.name = name; s.userData.look = look; s.userData.noInk = true; like.parent!.add(s); return s }
/** One line round all of these. Widths in `userData.ink.width`; those with `noInk` are left out. */
export function outline(key: string, ms: THREE.SkinnedMesh[], src: THREE.Material, look: unknown) {
  const l = ms.filter((m) => !m.userData.noInk); if (!l.length) return null; const most = Math.max(...l.map((m) => m.userData.ink?.width ?? 2.6)), s = skin(joined(key + ' ink', l.map((m) => ({ g: m.geometry, w: (m.userData.ink?.width ?? 2.6) / most })), false, true), inkMaterial(src, { width: most }, true), l[0], key + ' ink', look)
  s.userData.isInk = true; s.layers.set(SMALL); s.renderOrder = 1; return s
}
/** Everything in one cloth-like skin, for far away. The meshes it stands for are taken off. */
export function fold(key: string, ms: THREE.SkinnedMesh[], mat: THREE.Material, look: unknown) {
  if (ms.length < 2) return ms; const s = skin(joined(key, ms.map((m) => ({ g: m.geometry })), true, false), mat, ms[0], key, look); s.receiveShadow = true; s.renderOrder = 1; for (const m of ms) m.removeFromParent(); return [s]
}
let dark: THREE.Material | null = null
/** The body the sun sees: no colour, one draw. Only shadow maps look at its layer. */
export function shade(key: string, ms: THREE.SkinnedMesh[], look: unknown) {
  const s = skin(joined(key + ' shade', ms.map((m) => ({ g: m.geometry })), false, false), (dark ??= Object.assign(celMaterial({ kind: 'cloth' }), { name: 'shade' })), ms[0], key + ' shade', look); s.castShadow = true; s.layers.set(CASTS); return s
}
/** A round place that always holds the figure, so it is left out when behind the lens; measured from the soles. */
export const around = (m: THREE.SkinnedMesh, h: number, r: number) => { m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, h, 0), r); m.frustumCulled = true }

/** Bones carry nothing to draw, yet every picture would look through all of them for something: they are shut off from that. They still move. */
export const hushBones = (fig: THREE.Object3D) => { const full = (o: THREE.Object3D): boolean => (o as THREE.Mesh).isMesh || (o as THREE.Light).isLight || o.children.some(full), walk = (o: THREE.Object3D) => { if ((o as THREE.Bone).isBone && !full(o)) o.visible = false; else for (const c of o.children) walk(c) }; walk(fig) }
