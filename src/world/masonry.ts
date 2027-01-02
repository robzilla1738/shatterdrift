// Hewn titan stone: chipped blocks, kerbs and slabs with room for carved signs. All of it wears `boneMaterial`, so many blocks become one mesh.
import * as THREE from 'three/webgpu'
import { noise2, rng } from './nature/chance'
import { lean } from '../render/lean'
export type Hew = { /** Whole width, height, depth. */ size: [number, number, number]; seed?: number; /** Metres between points. */ grid?: number; /** How round the edges are. */ bevel?: number; /** Corners broken away, 0..1. */ worn?: number; /** Carved panel on the faces toward +z and -z: width and height as shares of the face. */ sign?: [number, number]; /** Wider at the foot. */ taper?: number }
const key = (x: number, y: number, z: number) => `${Math.round(x * 500)},${Math.round(y * 500)},${Math.round(z * 500)}`
/** A block standing on y = 0 about the middle of its foot. */
export function hewn(o: Hew) {
  const [W, H, D] = o.size, g = (o.grid ?? 0.3) * (lean.join >= 4 ? 1.9 : lean.join > 1 ? 1.3 : 1), r = rng(o.seed ?? 1), bv = Math.min(o.bevel ?? 0.06, W * 0.4, H * 0.4, D * 0.4), worn = o.worn ?? 0.5, h = [W / 2, H / 2, D / 2], P: number[] = [], C: number[] = [], G: number[] = [], ix: number[] = [], off = (o.seed ?? 1) * 7.3, taper = o.taper ?? 0, tone = 0.74 + rng((o.seed ?? 1) * 7 + 3)() * 0.3 // no two blocks came from the same bed of rock
  const cuts = Array.from({ length: 1 + Math.round(worn * 3) }, (_, i) => { const n = new THREE.Vector3(r() < 0.5 ? -1 : 1, i ? r() * 1.6 - 0.5 : 0.5 + r() * 0.6, (r() - 0.5) * 1.6).normalize(), c = new THREE.Vector3(Math.sign(n.x) * h[0], Math.sign(n.y) * h[1], Math.sign(n.z || 1) * h[2]); return { n, d: n.dot(c) - (0.1 + r() * 0.34) * worn * Math.min(W, H) } }), p = new THREE.Vector3(), q = new THREE.Vector3()
  for (let f = 0; f < 6; f++) {
    const a = f >> 1, s = f % 2 ? 1 : -1, u = (a + 1) % 3, v = (a + 2) % 3, nu = Math.max(2, Math.round((h[u] * 2) / g)), nv = Math.max(2, Math.round((h[v] * 2) / g)), at = P.length / 3
    const line = (n: number, k: number, half: number) => { const t = k / n; return k === 0 ? -half : k === n ? half : Math.max(-half + bv * 0.8, Math.min(half - bv * 0.8, -half + t * 2 * half)) } // edge rows gather in the bevel
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const c = [0, 0, 0]; c[a] = s * h[a]; c[u] = line(nu, i, h[u]); c[v] = line(nv, j, h[v]); p.set(c[0], c[1], c[2]); q.set(Math.max(-h[0] + bv, Math.min(h[0] - bv, p.x)), Math.max(-h[1] + bv, Math.min(h[1] - bv, p.y)), Math.max(-h[2] + bv, Math.min(h[2] - bv, p.z))); p.sub(q); const edge = [0, 1, 2].filter((k) => Math.abs(p.getComponent(k)) > bv * 0.5).length > 1 ? 1 : 0; p.normalize().multiplyScalar(bv).add(q)
      let gone = 0; for (const k of cuts) { const e = p.dot(k.n) - k.d + (noise2(p.y * 2.3 + off, (p.x + p.z) * 2.3) - 0.5) * 0.12; if (e > 0) { p.addScaledVector(k.n, -e); gone = Math.max(gone, e) } }
      const n1 = noise2(p.x * 1.1 + off, p.y * 1.1 + p.z * 1.3) - 0.5, n2 = noise2(p.x * 4.1 + p.z * 3.7 + off, p.y * 4.3) - 0.5, chip = edge ? Math.max(0, noise2((p.x - p.z) * 3.1 + off, p.y * 3.1 + 5) - 0.55) * 0.3 : 0; q.copy(p).divide(new THREE.Vector3(h[0], h[1], h[2])); q.normalize()
      p.addScaledVector(q, (n1 * 0.05 + Math.round(n2 * 3) * 0.014) * Math.min(1, D * 1.5) - chip); const k = 1 + taper * (0.5 - (p.y / H + 0.5)); P.push(p.x * k, p.y + h[1], p.z * k); C.push((0.55 + 0.45 * Math.min(1, (p.y + h[1]) / 0.7)) * tone, Math.min(1, edge * 0.55 + (gone > 0 ? 0.3 : 0)), 0)
      if (o.sign && a === 2) { const sw = o.sign[0] * W, sh = o.sign[1] * H, U = (p.x * s) / sw + 0.5, V = 0.5 - p.y / sh, m = Math.min(U + 0.12, 1.12 - U, V + 0.12, 1.12 - V); G.push(U, V, gone > 0 ? 0 : Math.max(0, Math.min(1, m * 9))) } else G.push(0, 0, 0)
    }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = at + j * (nu + 1) + i, e = nu + 1; if (s > 0) ix.push(k, k + 1, k + e + 1, k, k + e + 1, k + e); else ix.push(k, k + e + 1, k + 1, k, k + e, k + e + 1) }
  }
  const b = new THREE.BufferGeometry(), F = (l: number[]) => new THREE.BufferAttribute(new Float32Array(l), 3); b.setAttribute('position', F(P)); b.setAttribute('color', F(C)); b.setAttribute('gl', F(G)); b.setIndex(ix); b.computeVertexNormals()
  // Faces stay flat and edges stay crisp: a corner leans only a little toward its neighbours.
  const N = b.attributes.normal, sum = new Map<string, THREE.Vector3>(); for (let i = 0; i < N.count; i++) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), l = sum.get(k); q.fromBufferAttribute(N, i); if (l) l.add(q); else sum.set(k, q.clone()) } for (let i = 0; i < N.count; i++) { q.copy(sum.get(key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]))!).normalize().multiplyScalar(0.55); p.fromBufferAttribute(N, i).add(q).normalize(); N.setXYZ(i, p.x, p.y, p.z) }
  const T = new Float32Array(P.length); for (let i = 0; i < N.count; i++) if (G[i * 3 + 2] > 0) T[i * 3] = N.getZ(i) > 0 ? 1 : -1; b.setAttribute('gt', new THREE.BufferAttribute(T, 3)); return b
}
/** Turns and moves a made block, carving and all. */
export function laid(g: THREE.BufferGeometry, m: THREE.Matrix4) { const t = g.attributes.gt as THREE.BufferAttribute, v = new THREE.Vector3(); g.applyMatrix4(m); for (let i = 0; i < t.count; i++) { v.fromBufferAttribute(t, i); if (v.lengthSq() > 0) { v.transformDirection(m); t.setXYZ(i, v.x, v.y, v.z) } } return g }
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S1 = new THREE.Vector3(1, 1, 1)
export const at = (x: number, y: number, z: number, yaw = 0, pitch = 0, roll = 0, s = 1) => M.compose(V.set(x, y, z), Q.setFromEuler(E.set(pitch, yaw, roll, 'YXZ')), S1.setScalar(s)).clone()
/** Joins geometries that carry the same attributes. */
export function join(l: THREE.BufferGeometry[]) {
  const out = new THREE.BufferGeometry(), names = Object.keys(l[0].attributes); let nv = 0, ni = 0; for (const g of l) { nv += g.attributes.position.count; ni += g.index!.count } const ix = new Uint32Array(ni), arr = names.map((n) => new Float32Array(nv * l[0].attributes[n].itemSize)); let a = 0, b = 0
  for (const g of l) { names.forEach((n, k) => arr[k].set(g.attributes[n].array as Float32Array, a * l[0].attributes[n].itemSize)); const I = g.index!; for (let i = 0; i < I.count; i++) ix[b + i] = I.getX(i) + a; a += g.attributes.position.count; b += I.count }
  names.forEach((n, k) => out.setAttribute(n, new THREE.BufferAttribute(arr[k], l[0].attributes[n].itemSize))); out.setIndex(new THREE.BufferAttribute(ix, 1)); out.computeBoundingSphere(); return out
}

/** A piece of old wall standing on y = 0: courses of hewn blocks, some slipped, the top ones broken. Fits a box of whole width, height and depth. */
export function ruin(W: number, H: number, D: number, seed: number, grid = 0.3, sign = false) {
  const r = rng(seed * 17 + 5), out: THREE.BufferGeometry[] = []
  if (W < 3.1) { out.push(hewn({ size: [W, H * 0.8, D], seed, grid, worn: 0.35, taper: 0.05, ...(sign ? { sign: [0.56, 0.6] as [number, number] } : {}) })); out.push(laid(hewn({ size: [W * 1.08, H * 0.22, D * 1.14], seed: seed + 9, grid, worn: 1 }), at(0.03, H * 0.79, 0, 0.02, 0, (r() - 0.5) * 0.03))); return join(out) }
  const rows = Math.max(2, Math.round(H / 0.72)), k0 = Array.from({ length: rows }, () => 0.72 + r() * 0.62), all = k0.reduce((a, b) => a + b); let y0 = 0
  for (let j = 0; j < rows; j++) { const h = (H * k0[j]) / all, back = 1 - (j / rows) * 0.12; let x = -W / 2, last = -1; while (x < W / 2 - 0.05) { let w = r() < 0.25 ? 0.7 + r() * 0.3 : 1.0 + r() * 1.15; if (x + w > W / 2 - 0.5) w = W / 2 - x; const end = x < -W / 2 + 0.1 || x + w > W / 2 - 0.1, drop = j === rows - 1 && end && r() < 0.5 && last !== j; if (!drop) out.push(laid(hewn({ size: [w * 0.985, h * 0.985, D * back * (0.86 + r() * 0.26)], seed: seed * 31 + out.length, grid, worn: j === rows - 1 ? 0.75 + r() * 0.35 : 0.3 + r() * 0.45, ...(sign && j === rows - 2 && !end ? { sign: [0.6, 0.72] as [number, number] } : {}) }), at(x + w / 2, y0, (r() - 0.5) * 0.14, (r() - 0.5) * 0.09, 0, j ? (r() - 0.5) * 0.045 : 0))); else last = j; x += w } y0 += h }
  return join(out)
}

/** Joins by area, `size` metres a side, so what is out of sight (or out of a shadow map) costs nothing. */
export function joinNear(l: THREE.BufferGeometry[], size = 40) {
  size *= lean.join
  const by = new Map<string, THREE.BufferGeometry[]>(); for (const g of l) { g.computeBoundingSphere(); const c = g.boundingSphere!.center, k = lean.join >= 4 ? '' : `${Math.floor(c.x / size)},${Math.floor(c.z / size)}`, a = by.get(k); if (a) a.push(g); else by.set(k, [g]) } return [...by.values()].map(join)
}

/** For weaker machines: hewn stone that never moves becomes one shape for the whole land, ribs and kerbs and walls alike, with one amount of moss. `but`: what moves or hides by itself. */
export function gather(root: THREE.Object3D, but: THREE.Object3D[] = []) {
  if (lean.join <= 1) return; const l: THREE.Mesh[] = [], NEED = ['position', 'normal', 'color', 'gl', 'gt']
  const walk = (o: THREE.Object3D) => { if (but.includes(o)) return; const m = o as THREE.Mesh; if (m.isMesh && m.visible && !Array.isArray(m.material) && m.material.userData.hewn && !m.children.length && NEED.every((k) => m.geometry.attributes[k])) l.push(m); for (const c of o.children) walk(c) }
  root.updateMatrixWorld(true); walk(root); if (l.length < 2) return; for (const m of l) for (const k in m.geometry.attributes) if (!NEED.includes(k)) m.geometry.deleteAttribute(k)
  const one = new THREE.Mesh(join(l.map((m) => laid(m.geometry, m.matrixWorld))), l[l.length >> 1].material); one.name = 'hewn'; one.castShadow = one.receiveShadow = true; for (const m of l) { m.removeFromParent(); m.geometry.dispose() } root.add(one)
}
