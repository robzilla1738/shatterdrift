// What marks the places worth fighting for, in any land: kerbs, rings of light that fill with the holder's colour, beams to steer by, floating signs, wind spirals, rails. It reads the match and never writes it.
import * as THREE from 'three/webgpu'
import type { MapData, Match, V3 } from '../core/types'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { rng } from './nature/chance'
import { boneMaterial } from './nature/cliff'
import { at, hewn, join, joinNear, laid } from './masonry'
import { Props } from './props'
import { standing } from './standing'
import { BOONS } from '../core/types'
const { Fn, abs, atan, attribute, cameraPosition, cos, float, fract, length, max, mix, normalize, positionGeometry, positionWorld, sin, smoothstep, step, texture, uniformArray, uv, varying, vec2, vec3, vec4 } = T
const BLUE = new THREE.Color(0.16, 0.5, 1.5), RED = new THREE.Color(1.6, 0.2, 0.11), WHITE = new THREE.Color(0.62, 0.85, 0.8), GOLD = new THREE.Color(1.5, 0.86, 0.2), ROSE = new THREE.Color(0.95, 0.42, 1.35), EMBER = new THREE.Color(1.5, 0.48, 0.1), VIOLET = new THREE.Color(0.62, 0.22, 1.5)
export const SIDE = [BLUE, RED]
type G = MapData['goals'][0]
const MAX = 24
/** A tall pennant to steer by. */ export type Flag = { x: number; z: number; yaw: number; h: number; c: THREE.Color }
export const TEAL = new THREE.Color(0.12, 1.1, 0.85)
export type Dressing = { root: THREE.Group; update(t: number, dt: number, m: Match | null, eye?: V3): void; dispose(): void }
export function dressing(d: MapData, land: (x: number, z: number) => number, o: { /** Strength of all light, lower at night. */ glow?: number; moss?: number; /** The same for wind spirals alone. */ wind?: number; /** The carved things; without them plain blocks mark the places. */ props?: Props; /** Turn of a well's standing stones. */ turn?: (id: string) => number; flags?: Flag[] } = {}): Dressing {
  const root = new THREE.Group(), stone: THREE.BufferGeometry[] = [], glow = o.glow ?? 1, goals = d.goals.filter((g) => g.kind !== 'titan'), places: (G | { id: string; kind: 'camp'; p: V3; r: number })[] = [...goals, ...d.camps.map((c, i) => ({ id: 'camp' + i, kind: 'camp' as const, p: c.p, r: 3.4 }))]; root.name = 'dressing'
  // state of each place: colour and openness; hold, pulse, kind
  const S1 = Array.from({ length: MAX }, () => new THREE.Vector4(0, 0, 0, 0)), S2 = Array.from({ length: MAX }, () => new THREE.Vector4()), u1 = uniformArray(S1) as N, u2 = uniformArray(S2) as N
  const put = (g: THREE.BufferGeometry, m: THREE.Matrix4) => stone.push(laid(g, m))
  // ── stonework ──
  places.forEach((p, i) => {
    const r = rng(i * 7 + 3), { x, z } = p.p, Y = (a: number, q: number) => land(x + Math.sin(a) * q, z + Math.cos(a) * q)
    if (p.kind === 'well' || p.kind === 'shrine') { const n = Math.round(p.r * 5.2), L = (6.283 * p.r) / n; for (let k = 0; k < n; k++) { if (p.kind === 'well' && r() < 0.12) continue; const a = (k / n) * 6.2832; put(hewn({ size: [L * 0.93, 0.34, 0.5 + r() * 0.14], seed: i * 50 + k, grid: 0.22, bevel: 0.06, worn: 0.35 }), at(x + Math.sin(a) * (p.r + 0.3), Y(a, p.r + 0.3) - 0.2 + r() * 0.05, z + Math.cos(a) * (p.r + 0.3), a, (r() - 0.5) * 0.08, (r() - 0.5) * 0.08)) } }
    if (p.kind === 'well' && !o.props) { // a low bowl of stone with the light standing in it
      for (let k = 0; k < 7; k++) { const a = (k / 7) * 6.2832; put(hewn({ size: [0.62, 0.42, 0.34], seed: i * 50 + 90 + k, grid: 0.16, bevel: 0.06, worn: 0.3 }), at(x + Math.sin(a) * 0.72, Y(a, 0.7) - 0.16, z + Math.cos(a) * 0.72, a, -0.12)) }
    }
    if (p.kind === 'crown') for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.2832 + 0.3; if (p.r > 5.2) continue; put(hewn({ size: [0.75, 0.9 + r() * 0.35, 0.5], seed: i * 50 + k, grid: 0.2, bevel: 0.07, worn: 0.6, taper: 0.3 }), at(x + Math.sin(a) * (p.r + 0.35), Y(a, p.r + 0.3) - 0.3, z + Math.cos(a) * (p.r + 0.35), a, 0.16 + r() * 0.1, (r() - 0.5) * 0.14)) }
    if (p.kind === 'shrine' && !o.props) { const f = Math.atan2(-x, -z) || 0; for (const s of [-1, 1]) put(hewn({ size: [0.62, 3.1, 0.62], seed: i * 50 + 60 + s, grid: 0.26, worn: 0.3, sign: [0.62, 0.55], taper: 0.28 }), at(x - Math.sin(f) * 1.9 + Math.cos(f) * s * 1.25, Y(f + Math.PI, 2) - 0.25, z - Math.cos(f) * 1.9 - Math.sin(f) * s * 1.25, f, 0, s * 0.06)); put(hewn({ size: [3.5, 0.62, 0.78], seed: i * 50 + 64, grid: 0.34, worn: 0.5 }), at(x - Math.sin(f) * 1.9, Y(f + Math.PI, 2) + 2.72, z - Math.cos(f) * 1.9, f, 0, 0.02)); put(hewn({ size: [1.25, 0.72, 0.95], seed: i * 50 + 65, grid: 0.22, worn: 0.2, taper: 0.25, sign: [0.7, 0.7] }), at(x, Y(0, 0) - 0.1, z, f)) }
    if (p.kind === 'anvil' && !o.props) { const f = Math.atan2(-x, -z); put(hewn({ size: [2.5, 0.42, 1.9], seed: i * 50, grid: 0.34, worn: 0.5 }), at(x, Y(0, 0) - 0.14, z, f)); put(hewn({ size: [0.9, 0.8, 0.66], seed: i * 50 + 1, grid: 0.2, worn: 0.2, taper: 0.5, sign: [0.6, 0.6] }), at(x, Y(0, 0) + 0.22, z, f)); put(hewn({ size: [1.75, 0.42, 0.74], seed: i * 50 + 2, grid: 0.2, worn: 0.25, bevel: 0.07 }), at(x, Y(0, 0) + 0.94, z, f)) }
    if (p.kind === 'camp') for (let k = 0; k < (o.props ? 5 : 8); k++) { const a = (k / (o.props ? 5 : 8)) * 6.2832 + r() * 0.5, q = 3.5 + r() * 1.1; put(hewn({ size: [0.6 + r() * 0.5, 0.4 + r() * 0.5, 0.5 + r() * 0.3], seed: i * 50 + k, grid: 0.2, worn: 0.9 }), at(x + Math.sin(a) * q, Y(a, q) - 0.2, z + Math.cos(a) * q, r() * 6, r() * 0.5 - 0.25, r() * 0.5 - 0.25)) }
  })
  if (d.rails.length) root.add(railing(d.rails.map((r) => r.pts), land, o.moss ?? 0.5, stone))
  if (stone.length) { const mat = boneMaterial(o.moss ?? 0.5); for (const q of joinNear(stone, 60)) { const m = new THREE.Mesh(q, mat); m.castShadow = m.receiveShadow = true; m.name = 'kerbs'; root.add(m) } }
  // ── carved things: all of one place is one shape, near and far ──
  const stands: { c: V3; i: number; near: THREE.Group }[] = [], P = o.props, S3 = Array.from({ length: MAX }, () => new THREE.Vector4(1, 0, 0, 0)), u3 = uniformArray(S3) as N
  if (P) {
    const glowOf = (k: number) => Fn(() => { const s = u1.element((varying(attribute('spot', 'float')) as N).add(0.5).toInt()).toVar(); return s.rgb.mul(s.a.mul(0.9).add(0.12)).mul(k) })() as N, skins = new Map(['stone', 'leaf', 'crystal'].map((m) => [m, P.skin(m, glowOf(glow < 1 ? 0.9 : 1.5))])), all = standing(goals.map((g) => ({ kind: g.kind, x: g.p.x, z: g.p.z, r: g.r, turn: o.turn?.(g.id) })), d.camps.map((c) => ({ x: c.p.x, z: c.p.z, yaw: c.yaw })))
    const tall = places.map((p) => p.kind === 'shrine' || p.kind === 'camp')
    // near, each place by itself; far, all of them in one, where a place shrinks to nothing while its near shape stands
    const put = (q: (typeof all)[number]) => ({ name: q.name, m: at(q.x, land(q.x, q.z), q.z, q.yaw, 0, 0, q.s), of: q.of }), show = (to: THREE.Object3D, g: THREE.BufferGeometry, m: THREE.Material, cast: boolean) => { const o2 = new THREE.Mesh(g, m); o2.castShadow = cast; o2.receiveShadow = true; o2.name = 'stands'; to.add(o2) }
    places.forEach((p, i) => { const mine = all.filter((q) => q.of === i); if (!mine.length) return; const near = new THREE.Group(); for (const b of P.cluster(mine.map(put), 1)) show(near, b.g, skins.get(b.mat)!, b.mat === 'stone'); near.visible = false; root.add(near); stands.push({ c: p.p, i, near }) })
    const away = new Map(['stone', 'crystal'].map((m) => { const k = P.skin(m, glowOf(glow < 1 ? 0.9 : 1.5)); k.positionNode = (T.positionLocal as N).mul(u3.element((attribute('spot', 'float') as N).add(0.5).toInt()).x); return [m, k] }))
    for (const high of [true, false]) for (const b of P.cluster(all.filter((q) => tall[q.of] === high).map(put), 2)) if (b.mat !== 'leaf') show(root, b.g, away.get(b.mat)!, high && b.mat === 'stone')
  }
  // One Crown hangs over whichever hill is open, one emblem in whichever shrine is.
  const hung = (o2: THREE.LOD) => { o2.autoUpdate = false; o2.visible = false; root.add(o2); return o2 }, crown = P ? hung(P.make('crown', { shadow: false })) : null, plates = P ? BOONS.map((b) => hung(P.make(`boon_${b}`, { shadow: false }))) : []; let crownK = 0
  const levelOf = (o2: THREE.LOD, e: V3) => { const q = Math.hypot(o2.position.x - e.x, o2.position.y - e.y, o2.position.z - e.z), k = q < 26 ? 1 : 2; o2.levels.forEach((l, i) => (l.object.visible = i === k)) }
  // ── rings of light lying on the land ──
  const light = (name: string) => { const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }); m.name = name; return m }
  const haze = () => { const e = length(cameraPosition.sub(positionWorld)) as N; return smoothstep(170, 60, e) as N }
  {
    const P: number[] = [], A: number[] = [], ix: number[] = []; places.forEach((p, i) => { if (p.kind === 'camp') return; const n = 96, inn = p.r - (p.kind === 'crown' ? 0.75 : 0.55), out = p.r + 0.02, K = 3; for (let k = 0; k <= n; k++) for (let j = 0; j <= K; j++) { const a = (k / n) * 6.2832, q = inn + ((out - inn) * j) / K, x = p.p.x + Math.sin(a) * q, z = p.p.z + Math.cos(a) * q; P.push(x, land(x, z) + 0.17, z); A.push(k / n, j / K, i); if (k < n && j < K) { const b = P.length / 3 - 1; ix.push(b, b + 1, b + K + 1, b + 1, b + K + 2, b + K + 1) } } })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('ra', new THREE.BufferAttribute(new Float32Array(A), 3)); g.setIndex(ix); g.computeBoundingSphere(); const m = light('rings'), a = varying(attribute('ra', 'vec3')) as N
    m.colorNode = Fn(() => {
      const i = a.z.add(0.5).toInt(), s = u1.element(i).toVar(), q = u2.element(i).toVar(), ang = a.x, v = a.y, line = smoothstep(0.16, 0.0, abs(v.sub(0.86))).add(smoothstep(0.07, 0.0, abs(v.sub(0.12))).mul(0.6)), tick = step(0.5, fract(ang.mul(24))).mul(smoothstep(0.24, 0.3, v)).mul(smoothstep(0.72, 0.66, v))
      const filled = smoothstep(0.008, 0, ang.sub(abs(q.x))).toVar(), run = fract(ang.mul(3).sub(air.time.mul(0.12))).pow(6), c = mix(mix(vec3(WHITE), s.rgb, 0.55), s.rgb, filled), k = line.mul(mix(float(0.95), float(1.9), filled)).add(tick.mul(mix(float(0.1), float(1.0), filled))).add(run.mul(line).mul(0.8)).add(q.y.mul(line).mul(sin(air.time.mul(14)).mul(0.5).add(0.5)).mul(2))
      const on = k.mul(s.a).mul(haze()).toVar(); return vec4(c.mul(on.mul(0.55).add(0.75)).mul(glow < 1 ? glow : glow * 2.8), on.mul(0.9).clamp(0, 1)) // laid over the grass, not added to it, or the noon sun would drown it
    })() as N; m.blending = THREE.NormalBlending; const o3 = new THREE.Mesh(g, m); o3.renderOrder = 3; o3.name = 'rings'; root.add(o3)
  }
  // ── beams to steer by, and the motes that climb in them ──
  {
    const P: number[] = [], A: number[] = [], ix: number[] = []; places.forEach((p, i) => { if (p.kind === 'camp') return; const n = 20, H = p.kind === 'crown' ? 34 : p.kind === 'anvil' ? 7 : 20, R = p.kind === 'crown' ? 0.62 : p.kind === 'well' ? 0.3 : 0.24; for (let k = 0; k <= n; k++) for (const t of [0, 1]) { const a = (k / n) * 6.2832, q = R * (t ? 1.25 : 0.8); P.push(p.p.x + Math.sin(a) * q, land(p.p.x, p.p.z) + 0.1 + t * H, p.p.z + Math.cos(a) * q); A.push(k / n, t, i); if (k < n && !t) { const b = P.length / 3 - 1; ix.push(b, b + 2, b + 1, b + 1, b + 2, b + 3) } } })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('ra', new THREE.BufferAttribute(new Float32Array(A), 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); const m = light('beams'), a = varying(attribute('ra', 'vec3')) as N
    m.colorNode = Fn(() => { const s = u1.element(a.z.add(0.5).toInt()).toVar(), V = normalize(cameraPosition.sub(positionWorld)), q = abs((T.normalWorld as N).xz.normalize().dot(V.xz.normalize())).toVar(), f = q.pow(2.4).mul(0.55).add(q.pow(14).mul(0.9)), far = length(cameraPosition.xz.sub(positionWorld.xz)), n = (texture(air.noise, vec2(a.x.mul(0.5), a.y.mul(0.32).sub(air.time.mul(0.05)))) as N).g, n2 = (texture(air.noise, vec2(a.x, a.y.mul(0.9).sub(air.time.mul(0.11)))) as N).a; return vec4(s.rgb.mul(f).mul(a.y.oneMinus().pow(1.8)).mul(n.mul(0.75).add(smoothstep(0.6, 0.8, n2).mul(0.5)).add(0.06)).mul(0.42).mul(s.a).mul(glow).mul(haze()).mul(smoothstep(4, 20, far).mul(0.96).add(0.04)).mul(smoothstep(1.2, 3, far)), 1) })() as N
    const o3 = new THREE.Mesh(g, m); o3.renderOrder = 4; o3.name = 'beams'; root.add(o3)
  }
  // ── signs afloat: a cut gem for a well, a broken crown, a shrine's star, sparks over the anvil, shards at a camp ──
  {
    const P: number[] = [], NN: number[] = [], A: number[] = [], C: number[] = [], add = (g: THREE.BufferGeometry, m: THREE.Matrix4, i: number, cx: number, cy: number, cz: number, spin: number) => { const q = (g.index ? g.toNonIndexed() : g).applyMatrix4(m); q.computeVertexNormals(); const p = q.attributes.position, n = q.attributes.normal; for (let k = 0; k < p.count; k++) { P.push(p.getX(k), p.getY(k), p.getZ(k)); NN.push(n.getX(k), n.getY(k), n.getZ(k)); A.push(cx, cy, cz, i); C.push(spin, (i * 0.37) % 1) } }
    const gem = (w: number, h: number) => new THREE.CylinderGeometry(0, w, h * 0.55, 6).translate(0, h * 0.275, 0), pair = (w: number, h: number, m: THREE.Matrix4, i: number, c: V3, spin: number) => { add(gem(w, h), m, i, c.x, c.y, c.z, spin); add(gem(w, h * 0.8).rotateX(Math.PI), m, i, c.x, c.y, c.z, spin) }
    places.forEach((p, i) => { const b = land(p.p.x, p.p.z), c = { x: p.p.x, y: b + (p.kind === 'crown' ? 4.6 : p.kind === 'shrine' ? 1.75 : p.kind === 'anvil' ? 2.3 : 1.9), z: p.p.z }, r = rng(i + 20)
      if (p.kind === 'well') { pair(0.3, 1.15, at(0, 0, 0), i, c, 0.8); for (let k = 0; k < 3; k++) { const a = k * 2.094; pair(0.09, 0.42, at(Math.sin(a) * 0.62, -0.1, Math.cos(a) * 0.62, a, 0, 0.25), i, c, -1.3) } }
      if (p.kind === 'crown' && !P) for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.2832, h = k % 3 === 0 ? 1.5 : 0.95; add(new THREE.BoxGeometry(0.62, 0.34, 0.2), at(Math.sin(a) * 1.15, 0, Math.cos(a) * 1.15, a), i, c.x, c.y, c.z, 0.5); add(new THREE.CylinderGeometry(0, 0.27, h, 4).scale(1, 1, 0.5), at(Math.sin(a) * 1.18, 0.2 + h / 2, Math.cos(a) * 1.18, a, 0.1), i, c.x, c.y, c.z, 0.5) }
      if (p.kind === 'shrine' && !P) { pair(0.24, 0.9, at(0, 0, 0), i, c, 0.9); for (let k = 0; k < 6; k++) { const a = k * 1.0472; pair(0.06, 0.34, at(Math.sin(a) * 0.55, Math.sin(k * 2) * 0.12, Math.cos(a) * 0.55, 0, 0, 0), i, c, k % 2 ? 1.6 : -1.1) } }
      if (p.kind === 'anvil') for (let k = 0; k < 3; k++) { const a = k * 2.094; pair(0.12, 0.5, at(Math.sin(a) * 0.5, 0, Math.cos(a) * 0.5), i, c, 0.7) }
      if (p.kind === 'camp') for (let k = 0; k < 9; k++) { const a = (k / 9) * 6.2832 + r() * 0.6, q = 3.2 + r() * 1.6, x = p.p.x + Math.sin(a) * q, z = p.p.z + Math.cos(a) * q, h = 0.5 + r() * 1.0; add(gem(0.12 + h * 0.12, h * 1.8), at(0, 0, 0, r() * 6, (r() - 0.3) * 0.7, (r() - 0.5) * 0.8), i, x, land(x, z) - 0.08, z, 0) }
    })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(NN), 3)); g.setAttribute('sa', new THREE.BufferAttribute(new Float32Array(A), 4)); g.setAttribute('sc', new THREE.BufferAttribute(new Float32Array(C), 2))
    const m = new THREE.MeshStandardNodeMaterial({ roughness: 0.18, metalness: 0, flatShading: false }); m.name = 'signs'; const sa = attribute('sa', 'vec4') as N, sc = attribute('sc', 'vec2') as N, an = air.time.mul(sc.x), rot = (v: N) => vec3(v.x.mul(cos(an)).add(v.z.mul(sin(an))), v.y, v.z.mul(cos(an)).sub(v.x.mul(sin(an)))), s = u1.element(sa.w.add(0.5).toInt()) as N, size = mix(float(0.0), float(1), smoothstep(0.02, 0.5, s.a)) as N, hov = sc.x.notEqual(0).select(sin(air.time.mul(1.4).add(sc.y.mul(40))).mul(0.12), 0)
    m.positionNode = rot(positionGeometry).mul(size).add(sa.xyz).add(vec3(0, hov, 0)); const wn = varying(rot(T.normalGeometry)) as N; m.normalNode = (T.cameraViewMatrix as N).transformDirection(normalize(wn)); const col = varying(s) as N, V = normalize(cameraPosition.sub(positionWorld)) as N, rim = float(1).sub(abs(V.dot(normalize(wn)))).pow(2)
    m.colorNode = col.rgb.mul(0.22).add(0.02); m.emissiveNode = col.rgb.mul(rim.mul(1.3).add(0.34)).add(col.rgb.add(0.25).mul(smoothstep(0.75, 1, abs(normalize(wn).dot(normalize(vec3(0.5, 0.6, 0.4)))))).mul(0.9)).mul(glow).mul(col.a.mul(0.9).add(0.1))
    const o3 = new THREE.Mesh(g, m); o3.frustumCulled = false; o3.castShadow = false; o3.name = 'signs'; root.add(o3)
  }
  root.add(banners(d, land, o.flags ?? []))
  const winds = spirals(d.geysers, o.wind ?? glow); root.add(winds)
  const c = new THREE.Color(), base: Record<string, THREE.Color> = { well: WHITE, crown: GOLD, shrine: ROSE, anvil: EMBER, camp: VIOLET }
  let last = -9
  return {
    root, update(_t, dt, m, eye) {
      if (eye) for (const s of stands) { const q = Math.hypot(s.c.x - eye.x, s.c.z - eye.z); s.near.visible = q < 14; S3[s.i].x = q < 14 ? 0 : 1 }
      const k = m && Math.abs(m.t - last) > 1 ? 1 : 1 - Math.exp(-dt * 6), soft = k === 1 ? 1 : k * 0.6; if (m) last = m.t // time leapt: no fading
      places.forEach((p, i) => {
        const g = m?.goals.find((q) => q.id === p.id), s = S1[i], q = S2[i]; let open = g ? (g.open ? 1 : p.kind === 'well' ? 0.35 : p.kind === 'anvil' ? 0.7 : 0) : m ? 0 : 1, hold = g?.hold ?? 0
        if (p.kind === 'camp') { open = 0.12; if (!m) open = 1; else for (const f of m.f) if (f.kind === 'golem' && f.stance !== 'dead' && (f.p.x - p.p.x) ** 2 + (f.p.z - p.p.z) ** 2 < 196) open = 1 }
        const side = g && g.team >= 0 && g.team < 2 ? g.team : Math.abs(hold) > 0.03 ? (hold > 0 ? 0 : 1) : -1; c.copy(side >= 0 ? SIDE[side] : base[p.kind]); if (p.kind === 'crown' && side < 0) hold = 1
        s.x += (c.r - s.x) * k; s.y += (c.g - s.y) * k; s.z += (c.b - s.z) * k; s.w += (open - s.w) * soft; q.x += (hold - q.x) * Math.min(1, k * 1.5); q.y += ((g?.open && g.t === 1 && p.kind !== 'shrine' ? 1 : 0) - q.y) * k
      })
      if (P && crown) {
        const g = m?.goals.find((q) => q.kind === 'crown' && q.open); crownK += ((g ? 1 : 0) - crownK) * (k === 1 ? 1 : 1 - Math.exp(-dt * (g ? 3 : 5))); if (g) { crown.userData.at = g.p; const i = places.findIndex((q) => q.id === g.id); if (i >= 0) { c.setRGB(S1[i].x, S1[i].y, S1[i].z); P.light(crown, c, glow < 1 ? 1.1 : 1.6) } } const q = crown.userData.at as V3 | undefined; crown.visible = crownK > 0.02 && !!q
        if (q && crown.visible) { crown.position.set(q.x, q.y + 4.7 + Math.sin(_t * 1.1) * 0.18 - (1 - crownK) * 2, q.z); crown.rotation.y = _t * 0.35; crown.scale.setScalar(1.45 * crownK); if (eye) levelOf(crown, eye) }
        const s = m?.goals.find((x) => x.kind === 'shrine' && x.open); plates.forEach((o2, i) => { o2.visible = !!s && s.value === i; if (!s || !o2.visible) return; const f = Math.atan2(-s.p.x, -s.p.z); o2.position.set(s.p.x - Math.sin(f) * 1.42, s.p.y + 2.3 + Math.sin(_t * 1.3) * 0.06, s.p.z - Math.cos(f) * 1.42); o2.rotation.y = f + Math.sin(_t * 0.6) * 0.35; o2.scale.setScalar(1.25); P.light(o2, ROSE, 2); if (eye) levelOf(o2, eye) })
      }
    },
    dispose() { for (const x of [crown, ...plates]) x?.removeFromParent(); root.traverse((x) => { const e = x as THREE.Mesh; if (e.isMesh) { e.geometry.dispose(); (e.material as THREE.Material).dispose() } }) },
  }
}

/** Two tall banners in the team's colour stand behind each spawn. */
function banners(d: MapData, land: (x: number, z: number) => number, flags: Flag[]) {
  const P: number[] = [], U: number[] = [], C: number[] = [], ix: number[] = [], poles: THREE.BufferGeometry[] = [], root = new THREE.Group()
  for (const team of [0, 1]) { const l = d.spawns.filter((s) => s.team === team); if (!l.length) continue; const x = l.reduce((a, s) => a + s.p.x, 0) / l.length, z = l.reduce((a, s) => a + s.p.z, 0) / l.length, yaw = l[0].yaw, fx = Math.sin(yaw), fz = Math.cos(yaw)
    for (const s of [-1, 1]) for (const k of [0, 1]) { const px = x + fz * s * (8.4 + k * 2.6) + fx * (k * 4.5 - 1.5), pz = z - fx * s * (8.4 + k * 2.6) + fz * (k * 4.5 - 1.5), y = land(px, pz), H = k ? 4.6 : 5.8; if (!(y > -20)) continue; poles.push(new THREE.CylinderGeometry(0.055, 0.085, H, 7).translate(px, y + H / 2 - 0.1, pz), new THREE.CylinderGeometry(0.035, 0.035, 1.5, 5).rotateZ(Math.PI / 2).rotateY(yaw).translate(px, y + H - 0.45, pz), new THREE.ConeGeometry(0.11, 0.42, 6).translate(px, y + H + 0.08, pz))
      const b = P.length / 3, nu = 6, nv = 14, W = 1.24, L = H * 0.58, c = SIDE[team]; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu - 0.5, v = j / nv, tail = v > 0.999 ? Math.abs(u) * 0.5 - 0.25 : 0; P.push(px + fz * u * W + fx * 0.07, y + H - 0.48 - v * L - tail * 1.2, pz - fx * u * W + fz * 0.07); U.push(i / nu, v, fx, fz); C.push(c.r, c.g, c.b); if (i < nu && j < nv) { const q = b + j * (nu + 1) + i; ix.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2) } } } }
  for (const f of flags) { // a narrow swallowtail on a thin pole
    const y = land(f.x, f.z), fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), b = P.length / 3, nu = 2, nv = 7, L = f.h * 0.5; if (!(y > -20)) continue; poles.push(new THREE.CylinderGeometry(0.03, 0.055, f.h, 5).translate(f.x, y + f.h / 2 - 0.1, f.z), new THREE.ConeGeometry(0.07, 0.3, 5).translate(f.x, y + f.h + 0.05, f.z))
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, w = 0.5 * (1 - v * 0.72), tail = v > 0.99 ? Math.abs(u - 0.5) * 0.5 : 0; P.push(f.x + fz * (u * w + 0.04), y + f.h - 0.12 - v * L - tail * 0.6, f.z - fx * (u * w + 0.04)); U.push(u, v, fx * 1.6, fz * 1.6); C.push(f.c.r, f.c.g, f.c.b); if (i < nu && j < nv) { const q = b + j * (nu + 1) + i; ix.push(q, q + nu + 1, q + 1, q + 1, q + nu + 1, q + nu + 2) } }
  }
  if (!poles.length) return root; const wood = new THREE.Mesh(join(poles), new THREE.MeshStandardNodeMaterial({ color: 0x6b5233, roughness: 0.6, metalness: 0.25 })); wood.name = 'poles'
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('bu', new THREE.BufferAttribute(new Float32Array(U), 4)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere()
  const m = new THREE.MeshStandardNodeMaterial({ side: THREE.DoubleSide, roughness: 0.85 }), b = attribute('bu', 'vec4') as N, w = sin(b.y.mul(5).sub(air.time.mul(2.6)).add(b.x.mul(1.3)).add(positionGeometry.x)).mul(b.y).mul(0.16).add(b.y.pow(2).mul(0.22)) as N, v = varying(b) as N, c = varying(attribute('color', 'vec3')) as N; m.name = 'banner'; m.positionNode = positionGeometry.add(vec3(b.z, 0, b.w).mul(w))
  const p = vec2(v.x.sub(0.5), v.y.sub(0.42).mul(2.4)), d1 = p.x.abs().add(p.y.abs()) as N, mark = smoothstep(0.012, 0, abs(d1.sub(0.3)).sub(0.022)).add(smoothstep(0.012, 0, d1.sub(0.13))), hem = smoothstep(0.43, 0.445, p.x.abs()).mul(smoothstep(0.485, 0.475, p.x.abs())), fold = sin(v.y.mul(5).sub(air.time.mul(2.6)).add(v.x.mul(1.3))).mul(v.y).mul(0.16).add(0.9)
  m.colorNode = mix(c.mul(0.42).add(0.015), vec3(0.85, 0.62, 0.28), mark.add(hem).clamp(0, 1)).mul(fold); m.emissiveNode = c.mul(0.05); const cloth = new THREE.Mesh(g, m); cloth.castShadow = cloth.receiveShadow = true; cloth.name = 'banners'; root.add(wood, cloth); return root
}

/** Wind spirals: ribbons of pale green air winding upward, with a skirt of dust at the foot. One draw. */
export function spirals(l: MapData['geysers'], glow = 1) {
  const P: number[] = [], A: number[] = [], U: number[] = [], ix: number[] = [], n = 46
  l.forEach((g, gi) => { const H = 5.6, r = rng(gi + 3)
    for (let s = 0; s < 8; s++) { const a0 = (s / 8) * 6.283 + r(), turns = 1.35 + r() * 0.9, wide = 0.16 + r() * 0.34, R0 = g.r * (0.34 + r() * 0.2), y0 = r() * 1.0, h = H * (0.55 + r() * 0.45), b = P.length / 3; for (let k = 0; k <= n; k++) { const t = k / n, a = a0 + t * turns * 6.283, R = R0 * (1 - 0.45 * Math.sin(Math.min(1, t * 1.5) * Math.PI) ) + g.r * 0.62 * t ** 2.2; for (const e of [0, 1]) { const y = g.p.y + y0 + t * h + (e - 0.5) * wide * (1 + t); P.push(g.p.x + Math.sin(a) * (R + e * 0.12), y, g.p.z + Math.cos(a) * (R + e * 0.12)); A.push(g.p.x, g.p.y, g.p.z, s * 0.19 + gi * 0.07); U.push(t, e, 0) } if (k < n) { const q = b + k * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) } } }
    for (let s = 0; s < 3; s++) { const b = P.length / 3, R1 = g.r * (1.0 + s * 0.35); for (let k = 0; k <= n; k++) { const a = (k / n) * 6.2832; for (const e of [0, 1]) { const R = R1 * (e ? 1 : 0.55); P.push(g.p.x + Math.sin(a) * R, g.p.y + 0.14 + e * 0.3 * (s + 0.4), g.p.z + Math.cos(a) * R); A.push(g.p.x, g.p.y, g.p.z, s * 0.31); U.push(k / n, e, 1) } if (k < n) { const q = b + k * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) } } } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('ga', new THREE.BufferAttribute(new Float32Array(A), 4)); g.setAttribute('gu', new THREE.BufferAttribute(new Float32Array(U), 3)); g.setIndex(ix); g.computeBoundingSphere(); if (g.boundingSphere) g.boundingSphere.radius += 4
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }); m.name = 'spirals'; const ga = attribute('ga', 'vec4') as N, gu = varying(attribute('gu', 'vec3')) as N, s = varying(ga.w) as N, an = air.time.mul(mix(float(2.6), float(1.1), attribute('gu', 'vec3').z)).add(ga.w.mul(9)).mul(-1), q = positionGeometry.sub(ga.xyz)
  m.positionNode = vec3(q.x.mul(cos(an)).add(q.z.mul(sin(an))), q.y.add(sin(air.time.mul(1.7).add(ga.w.mul(50))).mul(0.12)), q.z.mul(cos(an)).sub(q.x.mul(sin(an)))).add(ga.xyz)
  m.colorNode = Fn(() => {
    const t = gu.x, e = gu.y.sub(0.5).abs().mul(2), n1 = (texture(air.noise, vec2(t.mul(0.55).sub(air.time.mul(0.35)).add(s.mul(7)), gu.y.mul(0.16).add(s.mul(3)))) as N).g, n2 = (texture(air.noise, vec2(t.mul(1.5).sub(air.time.mul(0.7)).add(s.mul(11)), gu.y.mul(0.5))) as N).a
    const strand = smoothstep(0, 0.14, t).mul(smoothstep(1, 0.45, t)).mul(smoothstep(1, 0.25, e)).mul(smoothstep(0.42, 0.72, n1).mul(0.55).add(smoothstep(0.55, 0.75, n2).mul(0.35)).add(smoothstep(0.22, 0, e).mul(0.5))), dust = smoothstep(0, 0.4, gu.y).mul(smoothstep(1, 0.5, gu.y)).mul(smoothstep(0.42, 0.72, n1)).mul(0.45)
    const k = mix(strand, dust, gu.z), d = length(cameraPosition.sub(positionWorld)); return vec4(mix(vec3(0.1, 0.72, 0.62), vec3(0.62, 1.2, 1.05), strand.mul(1.1).clamp(0, 1)).mul(k).mul(0.95).mul(glow).mul(smoothstep(0.8, 3, d)).mul(smoothstep(190, 90, d)), 1)
  })() as N; const o = new THREE.Mesh(g, m); o.renderOrder = 4; o.name = 'spirals'; return o
}

/** Rails: a bright sinew of old bronze with light running along it, held up by stone hands where there is land below. */
export function railing(l: V3[][], land: (x: number, z: number) => number, moss = 0.5, /** Stones to be joined elsewhere, instead of a mesh of their own here. */ into?: THREE.BufferGeometry[]) {
  const root = new THREE.Group(), tubes = l.map((p) => { const c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q.x, q.y - 0.07, q.z))), g = new THREE.TubeGeometry(c, p.length * 3, 0.075, 7); g.deleteAttribute('tangent'); return g }), wraps = l.map((p) => { const P: number[] = [], U: number[] = [], ix: number[] = [], c = new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(q.x, q.y - 0.07, q.z))), L = c.getLength(), n = Math.round(L * 5), v = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i <= n; i++) { c.getPointAt(i / n, v); c.getTangentAt(i / n, t); s.set(-t.z, 0, t.x).normalize(); b.crossVectors(s, t); const a = (i / n) * L * 2.4; for (const e of [0, 1]) { const w = a + e * 0.55; P.push(v.x + (s.x * Math.cos(w) + b.x * Math.sin(w)) * 0.12, v.y + (s.y * Math.cos(w) + b.y * Math.sin(w)) * 0.12, v.z + (s.z * Math.cos(w) + b.z * Math.sin(w)) * 0.12); U.push((i / n) * L, e) } if (i < n) { const q = i * 2; ix.push(q, q + 1, q + 2, q + 1, q + 3, q + 2) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setIndex(ix); return g })
  const m = new THREE.MeshStandardNodeMaterial({ color: 0xb8863c, metalness: 0.85, roughness: 0.34 }), core = new THREE.Mesh(join(tubes), m); core.name = 'rails'; root.add(core)
  const w = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); w.name = 'rail light'; w.colorNode = vec3(0.12, 0.95, 0.72).mul(fract((uv() as N).x.mul(0.06).sub(air.time.mul(0.5))).pow(5).mul(2.2).add(0.35)); root.add(new THREE.Mesh(join(wraps), w))
  const posts: THREE.BufferGeometry[] = []; l.forEach((p, k) => { let last = -9; p.forEach((q, i) => { const y = land(q.x, q.z), h = q.y - y; if (y < -40 || h > 9 || i - last < 4 || (i > 1 && i < p.length - 2 && h > 4.5)) return; last = i; const n = p[Math.min(p.length - 1, i + 1)], b = p[Math.max(0, i - 1)], yaw = Math.atan2(n.x - b.x, n.z - b.z); posts.push(laid(hewn({ size: [0.5, h + 0.25, 0.5], seed: k * 20 + i, grid: 0.3, worn: 0.25, taper: 0.5, bevel: 0.06 }), at(q.x, y - 0.4, q.z, yaw))); posts.push(laid(hewn({ size: [0.62, 0.26, 0.62], seed: k * 20 + i + 7, grid: 0.2, worn: 0.3, bevel: 0.05 }), at(q.x, q.y - 0.38, q.z, yaw))) }) })
  if (into) into.push(...posts); else if (posts.length) { const o = new THREE.Mesh(join(posts), boneMaterial(moss)); o.castShadow = o.receiveShadow = true; o.name = 'posts'; root.add(o) } return root
}
void atan; void max
