// Things only Moonhollow has: the star and its rays, the green crystal under its crust, the living roots, the far falls.
import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { curve } from './land'
import { loadTex } from '../render/load'
import { noise2, maps, pal, poolLight, rng, sstep, stones, worldNormal } from './nature/kit'
import { stoneMaterial, wrap } from './nature/stone'
import type { V3 } from '../core/types'
const { Fn, attribute, cameraPosition, cameraWorldMatrix, abs, atan, exp, float, fract, length, max, mix, normalWorldGeometry, normalize, positionGeometry, positionWorld, sin, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } = T
/** A shape with its levels of detail, standing still. */
export function still(name: string, mat: THREE.Material, at: THREE.Matrix4, near = [26, 60]) {
  const l = new THREE.LOD(); stones[name].forEach((s, i) => { const m = new THREE.Mesh(s.geo, mat); m.castShadow = m.receiveShadow = true; l.addLevel(m, i ? near[i - 1] : 0, 0.06) }); l.applyMatrix4(at); l.updateMatrixWorld(true); return l
}
/** A mirrored copy: same shape, sides swapped, faces still looking outward. */
export function mirrored(name: string, as: string) {
  stones[as] = stones[name].map((s) => { const g = s.geo.clone(), I = (g.index!.array as Uint16Array | Uint32Array).slice(); for (let i = 0; i < I.length; i += 3) { const k = I[i]; I[i] = I[i + 1]; I[i + 1] = k } for (const a of ['position', 'normal']) { const q = g.attributes[a].clone() as THREE.BufferAttribute; for (let i = 0; i < q.count; i++) q.setX(i, -q.getX(i)); g.setAttribute(a, q) } g.setIndex(new THREE.BufferAttribute(I, 1)); g.computeBoundingSphere(); return { geo: g, tris: s.tris } })
}
// ---------- walls ----------
const hash = (a: number, b: number, c = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 2147001325); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
/** Which slab a place along a wall belongs to, and how near its border: widths vary, `w` metres in the mean. */
const slab = (u: number, w: number, k: number) => { const q = u / w, i = Math.floor(q); let a = -1e9, b = 1e9, id = 0; for (let n = i - 1; n <= i + 2; n++) { const e = (n + (hash(n, k) - 0.5) * 0.78) * w; if (e <= u && e > a) { a = e; id = n } if (e > u && e < b) b = e } return { id, a, b, d: Math.min(u - a, b - u), t: (u - a) / (b - a) } }
/** A carved panel on a wall: where (the nearest place of the wall is taken), how high its middle, half its width, and which picture of reliefs.webp (0 moon, 1 tree, 2 titan, 3 hands). */
export type Carving = { x: number; z: number; y: number; r: number; k: 0 | 1 | 2 | 3; /** Found while building: the plane it lies in. */ on?: { x: number; z: number; nx: number; nz: number; u: number; d: number } }
/** A sheer wall in one skin along a lip (the drop on the right hand): great buttresses, then by turns columns, lying beds and whole slabs, in storeys that stand a little further out and are undercut. `ledges` gets places where things may grow, `brows` the edges things may hang from. `low` keeps the foot from standing out where people walk. */
export function wallSheet(line: readonly { x: number; z: number }[], top: (x: number, z: number) => number, foot: (x: number, z: number) => number, o: { step: number; rise?: number; slab?: number; storey?: number; seed?: number; ledges?: V3[]; brows?: (V3 & { yaw: number })[]; carve?: Carving[]; low?: boolean; /** Metres of wall to one mesh. */ part?: number; /** Gets the ways of roots that feel down the face. */ roots?: V3[][] }) {
  const S = o.step, V = S * (o.rise ?? 1.15), W = o.slab ?? 6, ST = o.storey ?? 9, sd = o.seed ?? 0, pts: { x: number; z: number; u: number }[] = []; let carry = 0, u0 = 0
  for (let i = 0; i + 1 < line.length; i++) { const a = line[i], b = line[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z); for (let d = carry; d < L; d += S) pts.push({ x: a.x + ((b.x - a.x) * d) / L, z: a.z + ((b.z - a.z) * d) / L, u: u0 + d }); carry = (carry - L) % S; if (carry < 0) carry += S; u0 += L }
  const n = pts.length, R = Math.max(2, Math.round(3 / S)), nor = pts.map((_, i) => { const a = pts[Math.max(0, i - R)], b = pts[Math.min(n - 1, i + R)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: -(b.z - a.z) / l, z: (b.x - a.x) / l } })
  const hi = Math.max(...pts.map((p) => top(p.x, p.z))), lo = Math.min(...pts.map((p) => foot(p.x, p.z))), rows = Math.ceil((hi - lo) / V) + 3, P = new Float32Array(n * rows * 3), C = new Float32Array(n * rows * 3), D = new Float32Array(n * rows), part = Math.round((o.part ?? 44) / S), ix: number[][] = Array.from({ length: Math.ceil((n - 1) / part) }, () => [])
  const fbm = (a: number, b: number) => noise2(a + sd, b) * 0.6 + noise2(a * 2.1, b * 2.1 + sd) * 0.4, at = { s: 0 }, big = S > 1 ? 1.7 : 1, wide = (g: number) => Math.max(g, S * 0.62) // a groove finer than the net would come out as a chequer
  // Two nets of lumps laid askew, or their corners line up and the wall looks laid by masons.
  const lumps = (u: number, y: number) => noise2((u * 0.8 + y * 0.6) * 0.26 / big + sd, (y * 0.8 - u * 0.6) * 0.26 / big) * 0.65 + noise2((u * 0.42 - y * 0.91) * 0.47 / big, (y * 0.42 + u * 0.91) * 0.47 / big + sd) * 0.35 - 0.5
  const out = (u: number, y: number, yt: number, at: { s: number }) => { // metres outward at a place on the wall
    const zone = fbm(u * 0.022 + 20, y * 0.045 + 3), bed = sstep(0.52, 0.64, zone), whole = sstep(0.46, 0.36, zone), A = slab(u + (fbm(u * 0.05, y * 0.05) - 0.5) * 2.4, W, sd), k = (yt - y) / ST + hash(A.id, sd + 5) * 0.55 - 0.1, st = Math.max(0, Math.floor(k)), f = k - st, B = slab(u + y * (0.05 + whole * 0.5) * (hash(A.id, st, 3) - 0.5), W * (0.42 + whole * 0.5), sd + 11 + st * 7), E = slab(y + hash(B.id, st, 9) * 9 * (1 - bed) + (u - B.a) * 0.12, 3.6, sd + 31 + (B.id % 7)), F = slab(y + u * 0.045 + (fbm(u * 0.09, 5) - 0.5) * 1.6, 1.9 * big, sd + 71), b = 1 - 0.72 * bed - 0.45 * whole
    at.s = st; return (fbm(u * 0.042 + 40, y * 0.012) - 0.5) * 5.2 * big + st * 1.15 + (hash(A.id, st, sd) - 0.42) * 2.1 + (A.t - 0.5) * (hash(A.id, st, 8) - 0.5) * 1.5 + ((hash(B.id, st, sd + 2) - 0.5) * 0.95 + (B.t - 0.5) * (hash(B.id, st, 4) - 0.5) * 0.7 - 0.34 * Math.exp(-((B.d / wide(0.3)) ** 2))) * b + (hash(E.id, B.id, sd + 3) - 0.5) * (S > 1 ? 0.2 : 0.36) * b + bed * ((hash(F.id, 3, sd) - 0.5) * 1.35 - 0.42 * Math.exp(-((F.d / wide(0.28)) ** 2)) + F.t * 0.3) - 0.75 * Math.exp(-((A.d / wide(0.45)) ** 2)) * (1 - bed * 0.6) - 0.16 * Math.exp(-((E.d / wide(0.25)) ** 2)) * b + f * 0.28 - 0.75 * sstep(0.80, 0.97, f) + lumps(u, y) * 0.62
  }
  // Carvings first: each takes the flat that lies just clear of the rock behind it.
  const cv = (o.carve ?? []).filter((c) => { let m = -1, q = 9; pts.forEach((p, i) => { const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < q) { q = d; m = i } }); if (m < 0) return false; const P0 = pts[m]; let nx = 0, nz = 0; pts.forEach((p, i) => { if (Math.abs(p.u - P0.u) < c.r) { nx += nor[i].x; nz += nor[i].z } }); const l = Math.hypot(nx, nz); nx /= l; nz /= l; const d = pts.filter((p) => Math.abs((p.x - P0.x) * nz - (p.z - P0.z) * nx) < c.r && Math.abs(p.u - P0.u) < c.r * 2).map((p) => (p.x - P0.x) * nx + (p.z - P0.z) * nz).sort((a, b) => a - b); c.on = { x: P0.x, z: P0.z, nx, nz, u: P0.u, d: d[Math.floor(d.length * 0.6)] + 0.75 }; return true }), Q = cv.length ? new Float32Array(n * rows * 3) : null
  for (let i = 0; i < n; i++) { const p = pts[i], q = nor[i], yt = top(p.x, p.z), cap = 0.35 + 0.9 * hash(slab(p.u, W, sd).id, 77, sd); const yf = foot(p.x, p.z); let was = -1, lift = 0
    for (let j = 0; j < rows; j++) { const k = i * rows + j; let y = yt - Math.max(0, j - 2) * V + (j < 3 ? cap : cap * Math.max(0, 1 - ((j - 2) * V) / 4)), d = out(p.u, y, yt, at); if (j < 2) d = out(p.u, yt, yt, at) - (2 - j) * 2.2
      if (o.low) { const m = 1.0 + 0.5 * fbm(p.u * 0.3, 4), h = sstep(6.5, 2.5, y - yf); d = d + (Math.min(d, m) - d) * h } let w = 0, c: Carving | undefined; for (const e of cv) { const a = ((p.x - e.on!.x) * e.on!.nz - (p.z - e.on!.z) * e.on!.nx) / e.r, b = (y - e.y) / e.r, m = Math.max(Math.abs(a), Math.abs(b)); if (m < 1.3 && Math.abs(p.u - e.on!.u) < e.r * 2.2) { c = e; w = sstep(1.16, 1.0, m); Q!.set([(e.k % 2) * 0.5 + 0.25 + a * 0.249, (e.k >> 1) * 0.5 + 0.25 - b * 0.249, w], k * 3); break } }
      if (!w && j > 2 && was >= 0 && at.s > was) { lift = 1; if (o.ledges && hash(i, j, sd) < S * 0.55) o.ledges.push({ x: p.x + q.x * (d - 0.45), y: y + V * 0.75, z: p.z + q.z * (d - 0.45) }); if (o.brows && y > yf + 5) o.brows.push({ x: p.x + q.x * (d + 0.05), y: y + V * 0.5, z: p.z + q.z * (d + 0.05), yaw: Math.atan2(q.x, q.z) }) } if (lift > 0) { y += V * 0.72 * lift; lift = 0 } was = at.s
      let X = p.x + q.x * d, Z = p.z + q.z * d; if (c && w) { const e = c.on!, a = (p.x - e.x) * e.nz - (p.z - e.z) * e.nx; X += (e.x + e.nz * a + e.nx * e.d - X) * w; Z += (e.z - e.nx * a + e.nz * e.d - Z) * w; d = d + (e.d - d) * w }
      D[k] = d; P[k * 3] = X; P[k * 3 + 1] = j === 0 ? yt - 1.2 : y; P[k * 3 + 2] = Z
      if (i && j && y > yf - V * 2) ix[Math.floor((i - 1) / part)].push(k - rows - 1, k - rows, k, k - rows - 1, k, k - 1) } }
  for (let i = 0; i < n; i++) for (let j = 0; j < rows; j++) { const k = i * rows + j, g = (a: number, b: number) => D[Math.min(n - 1, Math.max(0, a)) * rows + Math.min(rows - 1, Math.max(0, b))]; let m = 0; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-2, 0], [2, 0]]) m += g(i + a, j + b); const c = D[k] - m / 6; C[k * 3] = Math.min(1, Math.max(0.12, 0.86 + c * 0.9)); C[k * 3 + 1] = Math.min(1, Math.max(0, c * 1.5)); C[k * 3 + 2] = Math.min(1, Math.max(0, -c * 1.9)) }
  if (o.roots) { const R = rng(sd + 90); for (let i = 3; i < n - 3; i++) { const p = pts[i]; if (noise2(p.x * 0.11 + 3, p.z * 0.11) < 0.6 || R() > 0.3) continue; const way: V3[] = [], end = foot(p.x, p.z) + (R() < 0.45 ? 0 : 3 + R() * 9), ph = R() * 9; let hit = false; for (let j = 2; j < rows; j += 2) { const a = Math.min(n - 2, Math.max(0, i + (noise2(j * 0.09 + ph, i) - 0.5) * 9 + Math.sin(j * 0.21 + ph) * 1.3)), b = a | 0, f = a - b, k = (b * rows + j) * 3, e = k + rows * 3, w = { x: P[k] + (P[e] - P[k]) * f + nor[b].x * 0.12, y: P[k + 1] + (P[e + 1] - P[k + 1]) * f, z: P[k + 2] + (P[e + 2] - P[k + 2]) * f + nor[b].z * 0.12 }; if (Q && (Q[k + 2] > 0.01 || Q[e + 2] > 0.01)) { hit = true; break } way.push(w); if (w.y < end) break } if (way.length > 5) { if (hit && way.length < 9) continue; o.roots.push(way) } } }
  const g = new THREE.BufferGeometry(), pa = new THREE.BufferAttribute(P, 3), v = new THREE.Vector3(); g.setAttribute('position', pa); g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('relief', new THREE.BufferAttribute(Q ?? new Float32Array(n * rows * 3), 3)); g.setIndex(ix.flat()); g.computeVertexNormals()
  return ix.filter((l) => l.length).map((l) => { const q = new THREE.BufferGeometry(); for (const k of ['position', 'color', 'normal', 'relief']) q.setAttribute(k, g.attributes[k]); q.setIndex(l); const b = new THREE.Box3(); for (const k of l) b.expandByPoint(v.fromBufferAttribute(pa, k)); q.boundingBox = b; q.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); return q })
}
/** Rock of the walls, with the carvings let into it. Light sleeps in the deepest grooves: cool in the west, warm in the east. */
export async function wallMaterial() {
  const t = await loadTex('world/reliefs.webp', { flipY: false }), r = varying(attribute('relief', 'vec3')) as N, s = (texture(t, r.xy) as N).toVar(), w = r.z.clamp(0, 1)
  const m = stoneMaterial({ map: 'hewn', moss: 0.7, scale: 0.083, wet: 0.4, lift: -0.06, carve: (p, n) => {
    const side = vec3(n.z, 0, n.x.negate()), deep = smoothstep(0.34, 0.12, s.z).mul(w).toVar(), slow = (texture(air.noise, p.xy.add(p.zy).mul(0.02).add(air.time.mul(0.012))) as N).g
    return { dark: deep.mul(1.5).sub(smoothstep(0.32, 0.56, s.z).mul(w).mul(0.72)), normal: side.mul(s.x.sub(0.5)).add(vec3(0, 1, 0).mul(s.y.sub(0.5))).mul(4.6).mul(w), glow: mix(vec3(0.05, 0.42, 0.62), vec3(0.72, 0.34, 0.10), smoothstep(-12, 12, p.x)).mul(smoothstep(0.17, 0.03, s.z)).mul(w).mul(smoothstep(0.35, 0.7, slow).mul(1.5).add(0.45)) }
  } }); m.name = 'wall'; m.shadowSide = THREE.DoubleSide; return m
}
// ---------- the star ----------
export function makeStar(at: V3) {
  const root = new THREE.Group(), pulse = uniform(1) as N, t = air.time as N; root.name = 'star'
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.34, 3), new THREE.MeshBasicNodeMaterial({ fog: false })); (core.material as any).colorNode = vec3(34, 27, 17).mul(pulse); root.add(core)
  // One card turned to the eye: a soft halo, long fine rays, and a shimmer that wanders between them.
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); m.name = 'star rays'; const S = 25
  m.positionNode = Fn(() => { const r = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz, u = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz, to = normalize(cameraPosition.sub(vec3(at.x, at.y, at.z))); return r.mul(positionGeometry.x).add(u.mul(positionGeometry.y)).mul(S).add(to.mul(0.5)) })() as N
  m.colorNode = Fn(() => {
    const q = uv().sub(0.5).mul(2).toVar(), r = length(q).toVar(), a = atan(q.y, q.x).toVar(), fade = smoothstep(1, 0.15, r)
    const ray = (ang: number, wide: number, long: number) => { const d = vec2(Math.cos(ang), Math.sin(ang)), al = abs(q.dot(d)), ac = abs(q.x.mul(d.y).sub(q.y.mul(d.x))); return exp(ac.div(float(wide).mul(smoothstep(long, 0, al).add(0.05))).pow(1.4).negate()).mul(smoothstep(long, 0, al).pow(1.8)) }
    const tw = (k: number) => sin(t.mul(0.7 + k * 0.23).add(k * 2.1)).mul(0.18).add(0.9)
    const rays = ray(1.571, 0.010, 1).mul(1.25).mul(tw(1)).add(ray(0, 0.008, 0.78).mul(tw(2))).add(ray(0.62, 0.006, 0.66).mul(0.75).mul(tw(3))).add(ray(2.5, 0.006, 0.7).mul(0.75).mul(tw(4))).add(ray(1.13, 0.0045, 0.58).mul(0.6).mul(tw(5))).add(ray(2.03, 0.0045, 0.56).mul(0.6).mul(tw(6))).add(ray(0.3, 0.004, 0.4).mul(0.5)).add(ray(2.84, 0.004, 0.42).mul(0.5))
    const fan = (texture(air.noise, vec2(a.mul(0.95493), t.mul(0.008))) as N).b.sub(0.42).max(0).mul((texture(air.noise, vec2(a.mul(2.2281), t.mul(-0.011).add(0.5))) as N).g).mul(smoothstep(0.02, 0.12, r)).mul(smoothstep(0.62, 0.05, r)).mul(0.55)
    const halo = exp(r.mul(-26)).mul(5).add(exp(r.mul(-9)).mul(0.42)).add(exp(r.mul(-3.6)).mul(0.075))
    return vec4(vec3(1, 0.80, 0.50).mul(rays.mul(0.95).add(fan)).add(mix(vec3(1, 0.68, 0.34), vec3(1, 0.9, 0.7), exp(r.mul(-14))).mul(halo)).mul(fade).mul(pulse), 1)
  })() as N
  const card = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); card.frustumCulled = false; card.renderOrder = 6; root.add(card)
  const lamp = new THREE.PointLight(0xffc98c, 1, 120, 1.5); root.add(lamp); root.position.set(at.x, at.y, at.z)
  return { root, lamp, set(k: number) { pulse.value = k; lamp.intensity = 190 * k; air.starPos.value.set(at.x, at.y, at.z); air.starColor.value.setRGB(3.2 * k, 2.3 * k, 1.2 * k) } }
}
// ---------- the crystal ----------
/** Green glass in broken faces under a pale crust. Vertex colour: open to the sky, crust, chance of a face. */
export function crystalMaterial() {
  const m = new THREE.MeshPhysicalNodeMaterial({ metalness: 0, clearcoat: 1, clearcoatRoughness: 0.1 }); m.name = 'crystal'; const c = varying(attribute('color', 'vec3')) as N, p = positionWorld as N, n = normalize(normalWorldGeometry).toVar() as N, V = normalize(cameraPosition.sub(p)) as N
  const st = wrap('rock', p, n, 0.5, 0.9).toVar(), fi = wrap('face', p, n, 1.3, 0.8).toVar(), crust = smoothstep(0.3, 0.62, c.y.add(st.w.sub(0.5).mul(0.28))).toVar(), edge = smoothstep(0.62, 0.34, c.y).mul(crust)
  // Looking in: the same noise read again a little deeper, slid along the line of sight.
  const look = V.sub(n.mul(V.dot(n))), deep = (k: number, f: number) => { const q = p.sub(look.mul(k)).sub(n.mul(k * 0.6)); return (texture(air.noise, vec2(q.x.add(q.z.mul(0.7)), q.y.add(q.z.mul(0.5))).mul(f)) as N) }, d1 = deep(0.35, 0.16).toVar(), d2 = deep(0.9, 0.09).toVar()
  const veil = smoothstep(0.62, 0.84, d1.b.mul(0.6).add(d1.a.mul(0.4))), heart = smoothstep(0.32, 0.75, d2.g.mul(0.6).add(d2.b.mul(0.4))).toVar(), face = V.dot(n).max(0)
  const green = mix(vec3(0.004, 0.045, 0.012), vec3(0.03, 0.34, 0.075), heart.mul(0.65).add(c.z.mul(0.45))).toVar(), ao = c.x.mul(0.8).add(0.2)
  const white = mix(vec3(0.30, 0.42, 0.47), vec3(0.80, 0.89, 0.94), smoothstep(0.2, 0.85, st.w.mul(0.55).add(fi.w.mul(0.45)))).mul(mix(vec3(0.62, 0.95, 0.72), vec3(1), smoothstep(0.35, 0.9, c.y))).mul(ao.mul(0.6).add(0.4))
  m.colorNode = mix(green.add(vec3(0.1, 0.45, 0.2).mul(veil).mul(0.35)), white, crust); m.clearcoatNode = crust.oneMinus(); m.roughnessNode = mix(float(0.16), float(0.62), crust); m.aoNode = ao
  const rim = face.oneMinus().pow(3); m.emissiveNode = mix(green.mul(heart.mul(0.8).add(0.16)).add(vec3(0.015, 0.16, 0.05).mul(rim)).add(vec3(0.05, 0.32, 0.12).mul(veil).mul(0.3)), vec3(0.02, 0.16, 0.07).mul(edge.mul(0.8)), crust).mul(pal.glow).mul(ao)
  m.normalNode = worldNormal(normalize(mix(n.add(st.xyz.sub(n).mul(0.16)), st.xyz.add(fi.xyz.sub(n).mul(0.5)), crust))); m.shadowSide = THREE.DoubleSide; return m
}
// ---------- roots ----------
/** Roots as thick as trees, twisted about one another, moss along their backs. `r` is half the width one may walk. */
export function rootBundle(line: readonly V3[], r: number, seed: number, strands = 6, flat = 0.55, /** Cut less finely for weak machines. */ plain = false) {
  const P: number[] = [], Nn: number[] = [], C: number[] = [], U: number[] = [], ix: number[] = [], path = new THREE.CatmullRomCurve3(curve(line, 1.5).map((p) => new THREE.Vector3(p.x, p.y, p.z))), L = path.getLength(), R = rng(seed), seg = Math.round(L / (plain ? 0.62 : 0.4)), sides = plain ? 7 : 12, c = new THREE.Vector3(), d = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), q = new THREE.Vector3(), nn = new THREE.Vector3()
  const strand = (ph: number, tw: number, off: number, rad: number, from: number, to: number, drift: number) => {
    const base = P.length / 3; for (let i = 0; i <= seg; i++) {
      const t = i / seg, at = (t * L) / 0.3, w = Math.min(1, Math.max(0, (t - from) / (to - from))), a = ph + t * tw, thin = Math.sin(Math.PI * Math.min(1, Math.max(0.02, w))) ** 0.35, rr = rad * thin * (1 + 0.15 * Math.sin(at * 0.27 + ph * 3) + 0.07 * Math.sin(at * 0.61 + ph)) * (from > 0 || to < 1 ? 1 : 1.0 + 0.7 * Math.abs(t * 2 - 1) ** 6)
      path.getPointAt(from + (to - from) * t, c); path.getTangentAt(from + (to - from) * t, d); s.set(-d.z, 0, d.x).normalize(); u.crossVectors(s, d).normalize(); if (u.y < 0) u.negate(); c.addScaledVector(s, Math.cos(a) * off).addScaledVector(u, Math.sin(a) * off * flat - off * flat - rad * 0.72 - drift * Math.sin(Math.PI * t) * 1.4)
      for (let k = 0; k <= sides; k++) { const b = (k / sides) * 6.2832; nn.copy(s).multiplyScalar(Math.cos(b)).addScaledVector(u, Math.sin(b)); const ridge = 1 + 0.07 * Math.cos(b * 2 + at * 0.07 + ph) + 0.05 * Math.cos(b * 3 - at * 0.11); q.copy(c).addScaledVector(nn, rr * ridge); P.push(q.x, q.y, q.z); Nn.push(nn.x, nn.y, nn.z); C.push(0.45 + 0.55 * Math.max(0, nn.y * 0.5 + 0.5), Math.max(0, ridge - 1) * 6, 0); U.push(k / sides, (t * L) / 3) }
      if (i) for (let k = 0; k < sides; k++) { const A = base + (i - 1) * (sides + 1) + k, B = A + sides + 1; ix.push(A, A + 1, B + 1, A, B + 1, B) }
    }
  }
  for (let k = 0; k < strands; k++) strand((k / strands) * 6.2832 + R() * 0.5, 2.2 + R() * 1.6, r * (0.45 + R() * 0.15), r * (0.40 + R() * 0.16), 0, 1, 0); strand(0, 0, 0, r * 0.62, 0, 1, 0)
  for (let k = 0; k < 5; k++) { const a = R() * 0.5; strand(R() * 6.28, 3 + R() * 4, r * 0.95, r * (0.09 + R() * 0.1), a, Math.min(1, a + 0.35 + R() * 0.3), 0.15 + R() * 0.5) }
  const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(Nn, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('uv', f(U, 2)); g.setIndex(ix); g.computeVertexNormals(); return g
}
/** Roots lying on a face, each along its own way, thinning to the tip: one mesh. */
export function wallRoots(ways: V3[][], seed = 5) {
  const P: number[] = [], C: number[] = [], U: number[] = [], ix: number[] = [], R = rng(seed), K = 5, t = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(); for (const w of ways) { const r0 = 0.13 + R() ** 2 * 0.3, b = P.length / 3; w.forEach((p, i) => { const a = w[Math.max(0, i - 1)], e = w[Math.min(w.length - 1, i + 1)], q = i / (w.length - 1), r = r0 * (1 - q) ** 0.7 * (1 + 0.25 * Math.sin(i * 1.7 + r0 * 50)) + 0.015; t.set(e.x - a.x, e.y - a.y, e.z - a.z).normalize(); s.set(t.y, -t.x, 0); if (s.lengthSq() < 0.1) s.set(0, t.z, -t.y); s.normalize(); u.crossVectors(t, s); for (let k = 0; k <= K; k++) { const c = Math.cos((k / K) * 6.2832) * r, d = Math.sin((k / K) * 6.2832) * r; P.push(p.x + s.x * c + u.x * d, p.y + s.y * c + u.y * d, p.z + s.z * c + u.z * d); C.push(0.85, 0.2, 0); U.push(k / K, i * 0.45); if (i && k) { const h = b + i * (K + 1) + k, l = h - K - 1; ix.push(h, l, l - 1, h, l - 1, h - 1) } } }) }
  const g = new THREE.BufferGeometry(), f = (a: number[], n: number) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(P, 3)); g.setAttribute('color', f(C, 3)); g.setAttribute('uv', f(U, 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); return g
}
export function rootMaterial(glow = 0) {
  const m = stoneMaterial({ moss: 0.52, scale: 0.3, map: 'rock' }), b = (texture(maps.bark, (uv() as N).mul(vec2(2, 1.3))) as N).toVar(), n = normalize(normalWorldGeometry).toVar() as N, c = varying(attribute('color', 'vec3')) as N; m.name = 'root'
  const moss = smoothstep(0.3, 1.0, n.y.mul(0.9).add(b.z.sub(0.5).mul(0.35)).add((texture(air.noise, (positionWorld as N).xz.mul(0.16)) as N).g.sub(0.5).mul(0.9))), wood = mix(vec3(0.026, 0.022, 0.022), vec3(0.170, 0.142, 0.118), smoothstep(0.05, 0.95, b.z)).mul(c.x.mul(0.8).add(0.2))
  m.colorNode = mix(wood, mix(pal.moss.mul(0.7), pal.mossHi, b.z), moss); m.roughnessNode = float(0.85); m.aoNode = c.x; m.normalNode = worldNormal(normalize(n.add(vec3(b.x.sub(0.5), b.y.sub(0.5).mul(0.4), b.x.sub(0.5).negate()).mul(0.7))))
  if (glow) { const run = fract((uv() as N).y.mul(0.5).sub(air.time.mul(0.22))), pul = exp(run.sub(0.5).abs().mul(-16)).add(0.16); m.emissiveNode = vec3(0.10, 0.75, 0.55).mul(pul).mul(smoothstep(0.35, 0.12, b.z)).mul(glow) } else m.emissiveNode = (m.colorNode as N).mul(poolLight(positionWorld))
  m.shadowSide = THREE.DoubleSide; return m
}
// ---------- falling water ----------
export type Fall = { top: V3; wide: number; drop: number; yaw: number; /** How far it leaps from the rock. */ out?: number | ((y: number) => number) }
/** Thin falls against the rock, all in one draw: white threads that part, wander and meet again, torn to spray as they go. */
export function makeFalls(l: Fall[]) {
  const P: number[] = [], U: number[] = [], ix: number[] = [], nx = 8, ny = 26; l.forEach((f, k) => { const c = Math.cos(f.yaw), s = Math.sin(f.yaw), b = P.length / 3, o = f.out ?? 1, out = typeof o === 'number' ? o : 0; let far = 0; for (let j = 0; j <= ny; j++) { if (typeof o === 'function') far = Math.max(far + 0.02, o(f.top.y - (j / ny) * f.drop)); for (let i = 0; i <= nx; i++) { const u = i / nx, t = j / ny, x = (u - 0.5) * f.wide * (0.7 + 0.5 * t) + Math.sin(t * 7 + k * 2.3) * f.wide * 0.07, z = far + out * Math.min(1, t * 2.2) ** 0.5 + (0.25 - (u - 0.5) ** 2) * 0.9 + t * 0.6; P.push(f.top.x + x * c + z * s, f.top.y - t * f.drop, f.top.z + z * c - x * s); U.push(u, t, f.drop, k * 0.37); if (i && j) { const q = b + j * (nx + 1) + i; ix.push(q, q - 1, q - nx - 2, q, q - nx - 2, q - nx - 1) } } } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('fu', new THREE.BufferAttribute(new Float32Array(U), 4)); g.setIndex(ix); g.computeBoundingSphere()
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }); m.name = 'fall'; const q = varying(attribute('fu', 'vec4')) as N, t = air.time as N, y = q.y.pow(0.72).mul(q.z).toVar() as N
  const th = (sx: number, sy: number, v: number, o: number) => texture(air.noise, vec2(q.x.mul(sx).add(q.w).add(o), y.mul(sy).sub(t.mul(v)))) as N, a = th(0.55, 0.006, 0.10, 0).g.mul(0.42).add(th(1.3, 0.014, 0.17, 0.3).b.mul(0.36)).add(th(0.8, 0.045, 0.34, 0.6).a.mul(0.22)).toVar(), e = q.x.sub(0.5).abs().mul(2), side = smoothstep(1.0, 0.3, e.add(a.sub(0.5).mul(1.3)))
  const core = smoothstep(0.44, 0.66, a.add(q.y.mul(-0.05))).toVar(), veil = smoothstep(0.2, 0.6, a).mul(mix(float(0.10), float(0.30), q.y)), sd = air.starPos.sub(positionWorld)
  m.colorNode = vec4(mix(vec3(0.07, 0.13, 0.21), vec3(0.42, 0.60, 0.84), core).add(air.starColor.mul(core.mul(0.25).add(0.03)).div(sd.dot(sd).mul(0.003).add(1))), core.mul(0.72).add(veil).mul(side).mul(smoothstep(0, 0.03, q.y)).mul(smoothstep(1, 0.86, q.y)).clamp(0, 1))
  const o = new THREE.Mesh(g, m); o.name = 'falls'; o.renderOrder = 3; return o
}
void max
