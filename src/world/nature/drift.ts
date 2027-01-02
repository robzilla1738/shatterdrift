import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air } from '../../render/air'
import { pal, rng } from './kit'
import type { Terrain } from './terrain'
const { Fn, attribute, cameraPosition, cameraWorldMatrix, cos, exp, float, fract, length, mix, normalize, positionGeometry, positionWorld, sin, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } = T
const inst = (g: THREE.BufferGeometry, n: number, seed: number, f: (r: () => number, i: number) => number[], name = 'iA') => { const o = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); o.setIndex(g.index); o.instanceCount = n; const r = rng(seed), rows = Array.from({ length: n }, (_, i) => f(r, i)), w = rows[0]?.length ?? 4; for (let k = 0; k < w; k += 4) o.setAttribute(k ? 'iB' : name, new THREE.InstancedBufferAttribute(new Float32Array(rows.flatMap((q) => q.slice(k, k + 4))), 4)); return o }
const A = attribute('iA', 'vec4') as N, Bq = attribute('iB', 'vec4') as N

/** Soft banks of mist lying on low ground. They sink into the land and thin out before the lens. */
export function mistCards(land: Terrain, spots: { x: number; z: number; s: number; y?: number }[], o: { color?: number; strength?: number; height?: number; /** How much the heads of the banks catch the moon and the star: 0 flat, 1 silver. */ lit?: number } = {}) {
  const root = new THREE.Group(); if (!spots.length) return { root, dispose() {} }
  const g = inst(new THREE.PlaneGeometry(1, 1), spots.length, 5, (r, i) => { const s = spots[i]; return [s.x, s.y ?? land.height(s.x, s.z), s.z, s.s, r(), r(), r(), 0] }), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false }), tint = uniform(new THREE.Color(o.color ?? 0xffffff)) as N, k = float(o.strength ?? 0.5), hh = o.height ?? 0.34; m.name = 'mist'
  m.positionNode = Fn(() => { const t = air.time.mul(0.05).add(Bq.x.mul(20)), c = A.xyz.add(vec3(sin(t).mul(A.w.mul(0.22)), A.w.mul(hh * 0.28).add(sin(t.mul(1.7)).mul(0.15)), cos(t.mul(0.8)).mul(A.w.mul(0.22)))), to = cameraPosition.sub(c), s = normalize(vec3(to.z, 0, to.x.negate())), up = normalize(mix(vec3(0, 1, 0), normalize(to).cross(s), 0.35)); return c.add(s.mul(positionGeometry.x.mul(A.w))).add(up.mul(positionGeometry.y.mul(A.w).mul(hh))) })() as N
  const p = positionWorld as N, u = uv() as N, b = varying(Bq) as N, n = texture(air.noise, u.mul(vec2(0.42, 0.2)).add(b.xy).add(air.time.mul(vec2(0.006, 0.002)))) as N, n2 = texture(air.noise, u.mul(vec2(0.9, 0.45)).add(b.yz).sub(air.time.mul(vec2(0.009, 0)))) as N
  const e = smoothstep(0.5, 0.06, length(u.sub(0.5).mul(vec2(1, 1)))), body = smoothstep(0.32, 0.82, n.r.mul(0.6).add(n2.g.mul(0.4))), ground = (texture(land.field, land.toUv(p.xz)) as N).x, sink = smoothstep(0, 1.1, p.y.sub(ground)), eye = smoothstep(2, 9, length(cameraPosition.sub(p)))
  const head = smoothstep(0.1, 0.95, u.y.add(n.r.sub(0.5).mul(0.9)).add(n2.g.sub(0.5).mul(0.5))), sd = air.starPos.sub(p), silver = o.lit ? mix(float(1), head.mul(1.9).add(0.55), o.lit) : float(1), gold = o.lit ? air.starColor.mul(head.mul(0.7).add(0.3)).mul(o.lit * 0.30).div(sd.dot(sd).mul(0.006).add(1)) : vec3(0)
  m.colorNode = vec4(air.mistColor.mul(tint).mul(n2.b.mul(0.3).add(0.85)).mul(silver).add(gold), e.mul(body).mul(sink).mul(eye).mul(k)); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 4; root.add(mesh); return { root, dispose: () => g.dispose() }
}

export type MoteKind = 'petal' | 'leaf' | 'pollen' | 'firefly'
/** Small things in the air around the eye, for ever wrapping: petals and leaves tumble on the wind, pollen hangs, fireflies wander and blink. */
export function motes(kind: MoteKind, count: number, o: { box?: number; high?: number; colors?: number[] } = {}) {
  const box = o.box ?? 34, high = o.high ?? 7, solid = kind === 'petal' || kind === 'leaf', root = new THREE.Group(), cs = (o.colors ?? { petal: [0xf0b8cc, 0xe07fae, 0xb98ae0, 0xf2cf6a], leaf: [0x7fa23c, 0xa8b44a, 0x5f8a34], pollen: [0xffcf5a, 0xe8d070], firefly: [0x9dffb0, 0x8fe9ff] }[kind]).map((c) => new THREE.Color(c))
  let shape: THREE.BufferGeometry; if (solid) { shape = new THREE.BufferGeometry(); const w = kind === 'leaf' ? 0.34 : 0.6; shape.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, -1, w, 0.16, -0.1, 0, 0, 0.1, -w, 0.16, -0.1, 0, 0.12, 1]), 3)); shape.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 0.3, 1, 0, 0, 1, 0, -0.3, 1, 0, 0, 1, 0]), 3)); shape.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(10), 2)); shape.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4]) } else shape = new THREE.PlaneGeometry(1, 1)
  const g = inst(shape, count, 77 + kind.length, (r, i) => { const c = cs[i % cs.length]; return [r() * box, r() * high, r() * box, r(), c.r, c.g, c.b, r()] }), m = solid ? new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.7 }) : new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); m.name = kind
  const t = air.time as N, size = { petal: 0.035, leaf: 0.06, pollen: 0.022, firefly: 0.11 }[kind], run = { petal: 1.5, leaf: 2, pollen: 0.35, firefly: 0.12 }[kind], centre = vec3(box / 2, 0, box / 2), eye = vec3(cameraPosition.x, 0, cameraPosition.z), rnd = varying(Bq) as N, W = varying(float(0), 'mw' + kind) as N
  m.positionNode = Fn(() => {
    const ph = A.w.mul(50), drift = vec3(air.blown.x, 0, air.blown.y).mul(A.w.mul(0.6).add(0.7).mul(run * 0.8)), wob = vec3(sin(t.mul(0.9).add(ph)), sin(t.mul(0.7).add(ph.mul(2))), cos(t.mul(0.8).add(ph.mul(1.3)))).mul(kind === 'firefly' ? 0.9 : 0.35)
    const q = A.xyz.add(drift).add(wob).sub(eye.sub(centre)).toVar(), f = vec3(fract(q.x.div(box)).mul(box), fract(q.y.sub(t.mul(solid ? 0.35 : 0)).div(high)).mul(high), fract(q.z.div(box)).mul(box)), c = f.add(eye.sub(centre)).add(vec3(0, cameraPosition.y.sub(high * 0.42), 0)).toVar(), d = length(c.sub(cameraPosition)), fade = smoothstep(box * 0.5, box * 0.36, d).mul(smoothstep(0.6, 1.6, d)); W.assign(fade)
    if (!solid) { const r = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz, u = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz; return c.add(r.mul(positionGeometry.x).add(u.mul(positionGeometry.y)).mul(size * 2).mul(A.w.mul(0.7).add(0.6))) }
    const a = t.mul(A.w.mul(2).add(1.6)).add(ph), b = t.mul(A.w.add(0.9)).add(ph.mul(1.7)), p = positionGeometry.mul(size).mul(fade).mul(A.w.mul(0.8).add(0.6)), y = p.y.mul(cos(a)).sub(p.z.mul(sin(a))), z = p.y.mul(sin(a)).add(p.z.mul(cos(a))); return c.add(vec3(p.x.mul(cos(b)).add(z.mul(sin(b))), y, z.mul(cos(b)).sub(p.x.mul(sin(b)))))
  })() as N
  if (solid) { m.colorNode = rnd.xyz.mul(0.85); (m as any).emissiveNode = rnd.xyz.mul(air.sunColor).mul(0.05) }
  else { const r = length((uv() as N).sub(0.5)).mul(2), blink = kind === 'firefly' ? smoothstep(-0.1, 0.9, sin(t.mul(rnd.w.mul(1.1).add(0.7)).add(rnd.w.mul(60)))) : float(1), glow = exp(r.mul(r).mul(-7)).add(exp(r.mul(r).mul(-60)).mul(kind === 'firefly' ? 3 : 0.7)).sub(0.002).max(0),
      // Pollen is seen against the light only, and then as gold dust: white dots on dark grass would be snow.
      lit = kind === 'firefly' ? float(2.2) : normalize(positionWorld.sub(cameraPosition)).dot(air.sunDir).mul(0.5).add(0.5).pow(3).mul(0.5).add(0.05) as N; m.colorNode = vec4(rnd.xyz.mul(glow).mul(blink).mul(W).mul(lit), 1) }
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = solid ? 0 : 5; root.add(mesh); return { root, dispose: () => g.dispose() }
}
/** A few birds wheeling far off. */
export function birds(count: number, c: { x: number; y: number; z: number }, radius = 60) {
  const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0.32, 0, 0, -0.3, -0.5, 0, 0.02, 0.5, 0, 0.02, -1.15, 0, -0.14, 1.15, 0, -0.14, 0, 0, -0.5]), 3)); s.setIndex([0, 1, 2, 0, 3, 1, 2, 1, 4, 3, 5, 1]); const g = inst(s, count, 9, (r) => [r() * 6.28, 0.5 + r() * 0.7, r() * 14 - 7, r()]), m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide, color: 0x1c222c }), t = air.time as N; m.name = 'birds'
  m.positionNode = Fn(() => { const a = A.x.add(t.mul(A.w.mul(0.03).add(0.07))), R = A.y.mul(radius), glide = smoothstep(-0.2, 0.6, sin(t.mul(0.5).add(A.w.mul(30)))), fl = sin(t.mul(A.w.mul(2).add(7)).add(A.w.mul(40))).mul(glide).mul(0.55).add(0.16), p = positionGeometry.mul(0.9), ax = p.x.abs(), q = vec3(p.x, ax.mul(fl).sub(smoothstep(0.5, 1.15, ax).mul(fl).mul(0.25)), p.z), f = vec2(cos(a), sin(a)); return vec3(float(c.x).add(f.x.mul(R)).add(q.x.mul(f.x)).sub(q.z.mul(f.y)), float(c.y).add(A.z).add(sin(a.mul(3)).mul(3)).add(q.y).add(q.x.mul(0.3)), float(c.z).add(f.y.mul(R)).add(q.x.mul(f.y)).add(q.z.mul(f.x))) })() as N
  const root = new THREE.Group(), mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; root.add(mesh); return { root, dispose: () => g.dispose() }
}

// ---------- the crystal boulder ----------
let cells: THREE.DataTexture | null = null
/** Tiling cells: r = distance to the nearest wall, g = a chance per cell, b = distance to the heart. */
function cellMap() {
  if (cells) return cells; const S = 256, n = 7, r = rng(4), P = Array.from({ length: n * n }, () => [r(), r(), r()]), d = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x / S) * n, v = (y / S) * n, i = u | 0, j = v | 0; let a = 9, b = 9, id = 0; for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const c = P[((j + q + n) % n) * n + ((i + p + n) % n)], e = Math.hypot(i + p + c[0] - u, j + q + c[1] - v); if (e < a) { b = a; a = e; id = c[2] } else if (e < b) b = e } d.set([Math.min(255, (b - a) * 255), id * 255, Math.min(255, a * 200), 255], (y * S + x) * 4) }
  cells = new THREE.DataTexture(d, S, S, THREE.RGBAFormat); cells.wrapS = cells.wrapT = THREE.RepeatWrapping; cells.magFilter = THREE.LinearFilter; cells.minFilter = THREE.LinearMipmapLinearFilter; cells.generateMipmaps = true; cells.anisotropy = 4; cells.needsUpdate = true; return cells
}
/** Deep green aether crystal under a web of pale, frosted skin. Size in metres across. */
export function crystalBoulder(size = 7, seed = 3) {
  const g = new THREE.IcosahedronGeometry(1, 40), p = g.attributes.position, r = rng(seed), L = Array.from({ length: 8 }, (_, i) => { const a = i * 2.4 + r(), d = i ? 0.34 + r() * 0.2 : 0; return [Math.cos(a) * d, (r() - 0.25) * 0.5, Math.sin(a) * d, i ? 0.4 + r() * 0.2 : 0.62] }), v = new THREE.Vector3()
  const lump = (d: THREE.Vector3) => { let k = 0; for (const b of L) { const u = d.x * b[0] + d.y * b[1] + d.z * b[2], h = b[3] ** 2 - b[0] ** 2 - b[1] ** 2 - b[2] ** 2 + u * u; if (h > 0) { const t = u + Math.sqrt(h); k += Math.exp(t * 15) } } return (Math.log(k + 400) / 15) * 1.12 }
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); const k = lump(v); v.multiplyScalar(k); v.y = v.y > 0 ? v.y * 0.92 : v.y * 0.3; p.setXYZ(i, (v.x * size) / 2, (v.y * size) / 2, (v.z * size) / 2.5) } g.computeVertexNormals(); const pos = g.attributes.position; void pos
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, clearcoat: 1, clearcoatRoughness: 0.12 }); m.name = 'crystal boulder'; const c = cellMap(), P = T.positionLocal as N, n = T.normalLocal as N, V = normalize(cameraPosition.sub(positionWorld)) as N
  const tri = (k: number, off: N): N => { const q = P.mul(k).add(off), w0 = n.abs().pow(4), w = w0.div(w0.x.add(w0.y).add(w0.z)), s = (u: N) => texture(c, u) as N; return s(q.zy).mul(w.x).add(s(q.xz).mul(w.y)).add(s(q.xy).mul(w.z)) }
  const wob = (texture(air.noise, P.xz.mul(0.07).add(P.y.mul(0.06))) as N).toVar(), o = vec3(wob.g, wob.b, wob.a).sub(0.5).mul(0.16), A1 = tri(1 / (size * 0.42), o).toVar(), B1 = tri(1 / (size * 0.19), o.add(0.3)).toVar(), vL = V.sub(n.mul(V.dot(n))), D1 = tri(1 / (size * 0.3), o.sub(vL.mul(0.09))).toVar()
  const top = smoothstep(0.6, 1.35, P.y.div(size * 0.36).add(wob.r.sub(0.5).mul(0.9)).add(n.y.mul(0.22))), vein = smoothstep(top.mul(1.0).add(0.15), top.mul(0.8).add(0.06), A1.x).max(smoothstep(top.mul(0.5).add(0.16), 0.02, B1.x).mul(0.85)).toVar()
  const deep = mix(vec3(0.004, 0.05, 0.014), vec3(0.03, 0.3, 0.07), smoothstep(0.1, 0.8, D1.y.mul(0.5).add(smoothstep(0.35, 0, D1.x).mul(0.5)))), skin = mix(vec3(0.42, 0.56, 0.58), vec3(0.85, 0.92, 0.95), wob.a.mul(0.6).add(B1.x.mul(0.4)))
  m.colorNode = mix(deep, skin, vein.mul(0.93)); m.clearcoatNode = vein.oneMinus(); m.roughnessNode = mix(float(0.14), float(0.72), vein); const rim = float(1).sub(V.dot(T.normalWorld).max(0)); m.emissiveNode = mix(deep.mul(vec3(1.1, 1.5, 1)).mul(smoothstep(0.5, 0, D1.x).mul(0.8).add(0.5)).add(vec3(0.02, 0.2, 0.06).mul(rim.pow(3))), air.skyColor.mul(vec3(0.3, 0.42, 0.42)), vein).mul(pal.glow.mul(0.5).add(0.5)).mul(0.55)
  m.normalNode = T.transformNormalToView(normalize(n.add(vec3(B1.x.sub(0.5), A1.x.sub(0.5), B1.z.sub(0.4)).mul(vein.oneMinus().mul(0.32).add(0.05))))); const mesh = new THREE.Mesh(g, m); mesh.castShadow = mesh.receiveShadow = true
  const solid = new THREE.IcosahedronGeometry(1, 3), s = solid.attributes.position; for (let i = 0; i < s.count; i++) { v.fromBufferAttribute(s, i).normalize(); const k = lump(v); v.multiplyScalar(k); v.y = v.y > 0 ? v.y * 0.92 : v.y * 0.3; s.setXYZ(i, (v.x * size) / 2, (v.y * size) / 2, (v.z * size) / 2.5) } if (!solid.index) solid.setIndex(Array.from({ length: s.count }, (_, i) => i))
  return { mesh, solid }
}
