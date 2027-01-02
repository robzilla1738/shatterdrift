import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { CelMaterial, type CelKind } from '../render/cel'
import { Batch, HUE, between, clock, ink, now, rnd, type Hue } from './pool'
import type { V3 } from '../core/types'
const { Fn, attribute, cameraPosition, cos, cross, exp, float, fract, max, min, mix, normalize, positionWorld, select, sin, smoothstep, step, uniformArray, varying, vec2, vec3, vec4 } = T
/** Flat faces from rings of points: `rings` go from foot to head, each (height, width, depth, turn), then both ends are closed to a cap or a point. `brim` tells how near a cut edge a place lies, so that the edges can be drawn. */
function cut(sides: number, rings: [number, number, number, number][], foot: [number, number, number], head: [number, number, number], rough = 0) {
  const P: number[] = [], B: number[] = [], die = (a: number) => { const x = Math.sin(a * 127.1) * 43758.5453; return (x - Math.floor(x)) * 2 - 1 }, at = (r: number, i: number): number[] => { const [y, w, d, t] = rings[r], k = i % sides, a = (k / sides + t) * 6.2832, e = 1 + die(r * 11 + k * 3 + 1) * rough; return [Math.cos(a) * w * e, y + die(r * 7 + k * 5 + 2) * rough * 0.3, Math.sin(a) * d * e] }
  const tri = (a: number[], b: number[], c: number[], x: number[]) => { P.push(...a, ...b, ...c); for (let v = 0; v < 3; v++) for (let e = 0; e < 3; e++) B.push(v === e ? 1 : x[e] ? 1 : 0) } // x: an edge that is only the fold of one flat face stays hidden
  for (let i = 0; i < sides; i++) { tri(foot, at(0, i), at(0, i + 1), [0, 0, 0]); for (let r = 0; r < rings.length - 1; r++) { const a = at(r, i), b = at(r, i + 1), c = at(r + 1, i + 1), d = at(r + 1, i); tri(a, c, b, [0, 0, 1]); tri(a, d, c, [0, 1, 0]) } const n = rings.length - 1; tri(head, at(n, i + 1), at(n, i), [0, 0, 0]) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('brim', new THREE.Float32BufferAttribute(B, 3)); g.computeVertexNormals(); return g
}
/** A hewn stone: broad flat faces about an uneven waist, none alike. */
const stone = () => cut(5, [[-0.26, 0.34, 0.27, 0.05], [0.06, 0.5, 0.42, 0.11], [0.34, 0.3, 0.26, 0.02]], [0.03, -0.37, 0.02], [-0.04, 0.4, 0.03], 0.16)
/** A splinter of ice: a six-sided crystal, cut to a slanting point, tapering to its root. */
const splinter = () => cut(6, [[-0.2, 0.1, 0.085, 0], [0.14, 0.135, 0.115, 0]], [0, -0.5, 0], [0.035, 0.5, 0.01], 0.1)
const spin3 = (v: N, a: N, c: N, s: N): N => v.mul(c).add(cross(a, v).mul(s)).add(a.mul(a.dot(v)).mul(float(1).sub(c)))
export type ChipOpts = { n?: number; hue?: Hue; size?: [number, number]; /** Stretch of its shape: x, y, z. */ shape?: [number, number, number]; speed?: [number, number]; cone?: number; life?: [number, number]; gravity?: number; floor?: number; glow?: number; jit?: number; spin?: number; delay?: [number, number] }
/** Solid pieces that fly, strike the ground once, hop and lie still. */
export class Chips {
  b: Batch
  constructor(ice: boolean, private scale: () => number) {
    const b = (this.b = new Batch(ice ? splinter() : stone(), 5, ice ? 420 : 700, 32, 7)), A = b.row(0), B = b.row(1), C = b.row(2), D = b.row(3), E = b.row(4), vn = varying(vec3(0, 1, 0)) as N, col = varying(ink(E.x, 1)) as N, hot = varying(ink(E.x, 0)) as N, vg = varying(vec2(0)) as N, kind: CelKind = ice ? 'crystal' : 'stone'
    const br = varying(attribute('brim', 'vec3')) as N, near = min(br.x, min(br.y, br.z)), wide = T.fwidth(near).clamp(1e-4, 0.5), edge = (smoothstep(wide.mul(2.2).add(0.02), wide.mul(0.6), near) as N).mul(smoothstep(0.3, 0.07, wide))
    const face = (varying(fract(sin(attribute('normal', 'vec3').dot(vec3(12.3, 45.1, 31.7)).mul(9)).mul(437.5))) as N).mul(0.24).add(0.86), m = new CelMaterial({ kind, colorNode: (ice ? mix(varying(ink(E.x, 2)) as N, col, face.sub(0.84).mul(2.4).clamp(0.05, 0.6)).min(1) : col.mul(face)).add(edge.mul(ice ? 0 : 0.07)) }), view = normalize(cameraPosition.sub(positionWorld)), rim = float(1).sub(vn.dot(view).abs())
    ;(m as any).emissiveNode = ice ? col.mul(0.05).add(hot.mul(edge.mul(0.3).add(smoothstep(0.6, 0.95, rim).mul(0.1)))).mul(vg.x) : mix(col, hot, 0.4).mul(vg.x)
    m.maskNode = vg.y.greaterThan(0.5); m.normalNode = T.cameraViewMatrix.transformDirection(normalize(vn)); m.name = ice ? 'fx ice' : 'fx stone'
    // A place born | B speed life | C axis, turns | D size xyz, pull | E hue, floor, when it lands, glow
    m.positionNode = Fn(() => {
      const t = max(clock.sub(A.w), 0).toVar(), k = clock.sub(A.w).div(max(B.w, 1e-3)).toVar(), g = D.w, t1 = E.z, a = min(t, t1).toVar(), b1 = t.sub(t1).max(0).toVar(), vy = g.mul(t1).sub(B.y).mul(0.3), t2 = vy.mul(2).div(max(g, 0.01)), h = min(b1, t2), y = A.y.add(B.y.mul(a)).sub(g.mul(a).mul(a).mul(0.5)).add(vy.mul(h)).sub(g.mul(h).mul(h).mul(0.5))
      const roll = float(1).sub(exp(b1.mul(-4))).div(4), p = vec3(A.x.add(B.x.mul(a.add(roll))), y, A.z.add(B.z.mul(a.add(roll)))), ang = C.w.mul(a.add(roll.mul(0.8))), c = cos(ang), s = sin(ang), on = step(A.w, clock).mul(step(k, 1)).mul(step(1e-4, B.w)), sz = D.xyz.mul(smoothstep(1, 0.82, k)).mul(smoothstep(0, 0.03, k).mul(0.5).add(0.5)).mul(on)
      vn.assign(spin3(normalize(attribute('normal', 'vec3').div(D.xyz.max(1e-3))), C.xyz, c, s)); vg.assign(vec2(E.w.mul(select(t1.greaterThan(900), float(1), exp(t.mul(-1.3)))), on)); return p.add(spin3(attribute('position', 'vec3').mul(sz), C.xyz, c, s))
    })() as N
    b.mesh.material = m; b.mesh.receiveShadow = true
  }
  spray(p: V3, dir: V3 | null, o: ChipOpts, v?: V3) {
    const t = now(), n = Math.ceil((o.n ?? 1) * ((o.n ?? 1) > 1 ? this.scale() : 1)), l = dir ? Math.hypot(dir.x, dir.y, dir.z) || 1 : 1, X = dir ? dir.x / l : 0, Z = dir ? dir.y / l : 1, Y = dir ? dir.z / l : 0, flat = Math.hypot(X, Y), ux = flat > 1e-3 ? -Y / flat : 1, uz = flat > 1e-3 ? X / flat : 0, wx = -Z * uz, wy = ux * -Y + uz * X, wz = Z * ux, j = o.jit ?? 0, sh = o.shape ?? [1, 1, 1], sz = o.size ?? [0.08, 0.2], sp = o.speed ?? [3, 8], lf = o.life ?? [0.8, 1.6], g = o.gravity ?? 20
    for (let i = 0; i < n; i++) {
      const c = 1 - rnd() * (1 - Math.cos(o.cone ?? 0.8)), s = Math.sqrt(Math.max(1 - c * c, 0)), a = rnd() * 6.2832, e = s * Math.cos(a), h = s * Math.sin(a), q = between(sp[0], sp[1]), life = between(lf[0], lf[1]), born = t + (o.delay ? between(o.delay[0], o.delay[1]) : 0), size = between(sz[0], sz[1]) * (rnd() < 0.3 ? 1.35 : 0.85), k = this.b.take(born + life), d = this.b.data
      const vy = (Z * c + wy * h) * q + (v?.y ?? 0), y = p.y + (rnd() - 0.5) * 2 * j, fl = (o.floor ?? -1e4) + size * 0.2, high = Math.max(y - fl, 0)
      d[k] = p.x + (rnd() - 0.5) * 2 * j; d[k + 1] = y; d[k + 2] = p.z + (rnd() - 0.5) * 2 * j; d[k + 3] = born; d[k + 4] = (X * c + ux * e + wx * h) * q + (v?.x ?? 0); d[k + 5] = vy; d[k + 6] = (Y * c + uz * e + wz * h) * q + (v?.z ?? 0); d[k + 7] = life
      axis(d, k + 8); d[k + 11] = (o.spin ?? 14) * between(0.5, 1); d[k + 12] = size * sh[0] * between(0.7, 1.2); d[k + 13] = size * sh[1] * between(0.8, 1.2); d[k + 14] = size * sh[2] * between(0.7, 1.2); d[k + 15] = g; d[k + 16] = HUE[o.hue ?? 'stone']; d[k + 17] = fl; d[k + 18] = high > 900 || g < 0.01 ? 1e3 : (vy + Math.sqrt(vy * vy + 2 * g * high)) / g; d[k + 19] = o.glow ?? 0
    }
  }
  /** A piece moved by hand each frame, pointing along `dir`. */
  keep(p: V3, dir: V3, size: number, hue: Hue, glow: number, roll = 0, shape: [number, number, number] = [1, 1, 1]) {
    const k = this.b.hold(); if (k < 0) return; const d = this.b.data, l = Math.hypot(dir.x, dir.y, dir.z) || 1, y = dir.y / l; let ax = dir.z / l, az = -dir.x / l; const h = Math.hypot(ax, az); if (h < 1e-3) { ax = 1; az = 0 } else { ax /= h; az /= h }
    d[k] = p.x; d[k + 1] = p.y; d[k + 2] = p.z; d[k + 3] = now() - 0.3; d[k + 4] = d[k + 5] = d[k + 6] = 0; d[k + 7] = 1; d[k + 8] = ax; d[k + 9] = 0; d[k + 10] = az; d[k + 11] = (Math.acos(Math.max(-1, Math.min(1, y))) + roll) / 0.3; d[k + 12] = size * shape[0]; d[k + 13] = size * shape[1]; d[k + 14] = size * shape[2]; d[k + 15] = 0; d[k + 16] = HUE[hue]; d[k + 17] = -1e4; d[k + 18] = 1e3; d[k + 19] = glow
  }
}
const axis = (d: Float32Array, k: number) => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, r = Math.sqrt(1 - z * z); d[k] = Math.cos(a) * r; d[k + 1] = z; d[k + 2] = Math.sin(a) * r }

const TINT = { petal: [[0.92, 0.88, 0.86], [0.85, 0.3, 0.5], [0.52, 0.34, 0.82], [0.5, 0.8, 0.86]], leaf: [[0.16, 0.3, 0.05], [0.3, 0.36, 0.08], [0.09, 0.2, 0.05], [0.42, 0.34, 0.1]], grass: [[0.13, 0.22, 0.035], [0.22, 0.3, 0.06], [0.08, 0.16, 0.025], [0.3, 0.3, 0.09]], silk: [[0.1, 0.5, 0.42], [0.75, 0.52, 0.18], [0.14, 0.62, 0.55], [0.2, 0.4, 0.36]] }
const kinds = Object.keys(TINT) as (keyof typeof TINT)[], tints = uniformArray(kinds.flatMap((k) => TINT[k].map((c) => new THREE.Vector3(...(c as [number, number, number]))))) as N
export type FlatOpts = { n?: number; kind?: keyof typeof TINT; size?: [number, number]; speed?: [number, number]; cone?: number; life?: [number, number]; gravity?: number; drag?: number; floor?: number; jit?: number; /** Carried round this place, radians a second at first. */ about?: V3; swirl?: number; delay?: [number, number]; lift?: number }
/** Petals, leaves and cut grass: thin folded things that flutter down. */
export class Flats {
  b: Batch
  constructor(private scale: () => number) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -1, 0.5, 0.2, -0.15, 0, 0, 0.05, -0.5, 0.2, -0.15, 0, 0.14, 1], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, -0.5, 1, 0, 0, 1, 0, 0.5, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 2, 1, 0, 3, 2, 1, 2, 4, 2, 3, 4])
    const b = (this.b = new Batch(g, 5, 900, 0, 7)), A = b.row(0), B = b.row(1), C = b.row(2), D = b.row(3), E = b.row(4), vc = varying(vec3(0)) as N, m = new THREE.MeshBasicNodeMaterial({ side: THREE.DoubleSide }); m.name = 'fx leaves'
    // A place born | B speed life | C centre x z, swirl, pull | D size, narrowness, tint, floor | E seed drag lift -
    m.positionNode = Fn(() => {
      const t = max(clock.sub(A.w), 0).toVar(), k = clock.sub(A.w).div(max(B.w, 1e-3)), s = E.x.mul(40), dr = E.y, slow = float(1).sub(exp(dr.mul(t).negate())).div(dr).toVar(), on = step(A.w, clock).mul(step(k, 1)).mul(step(1e-4, B.w))
      const fall = C.w.mul(t.sub(slow).div(dr)), p = A.xyz.add(B.xyz.mul(slow)).toVar(); p.y.addAssign(E.z.mul(slow).sub(fall)); const settle = smoothstep(D.w.add(0.5), D.w, p.y).toVar(); const f = float(1).sub(settle)
      const a = C.z.mul(float(1).sub(exp(t.mul(-1.1))).div(1.1)), q = p.xz.sub(C.xy), c = cos(a), n = sin(a); p.assign(vec3(C.x.add(q.x.mul(c)).sub(q.y.mul(n)), p.y, C.y.add(q.x.mul(n)).add(q.y.mul(c))))
      p.addAssign(vec3(sin(t.mul(3.1).add(s)), sin(t.mul(4.3).add(s)).mul(0.3), cos(t.mul(2.7).add(s))).mul(0.16).mul(f).mul(smoothstep(0, 0.5, t))); p.addAssign(vec3(air.windDir.x, 0, air.windDir.y).mul(air.wind).mul(t).mul(0.35).mul(f)); p.y.assign(max(p.y, D.w))
      const u = t.mul(6).add(s).mul(f).add(settle.mul(0.2)), w = t.mul(4.1).add(s.mul(1.7)).mul(f).add(s), v = attribute('position', 'vec3').mul(vec3(D.y, 1, 1)).mul(D.x).mul(smoothstep(1, 0.85, k)).mul(smoothstep(0.8, 3.2, p.distance(cameraPosition))).mul(on), y1 = v.y.mul(cos(u)).sub(v.z.mul(sin(u))), z1 = v.y.mul(sin(u)).add(v.z.mul(cos(u))), nn = attribute('normal', 'vec3'), ny = nn.y.mul(cos(u)).sub(nn.x.mul(sin(w)).mul(0.5)).abs()
      const base = tints.element(D.z.add(0.5).toInt()), lit = smoothstep(0.35, 0.42, ny); vc.assign(base.mul(air.skyColor.mul(0.4).add(air.sunColor.mul(mix(0.05, 0.24, lit))))); return p.add(vec3(v.x.mul(cos(w)).add(z1.mul(sin(w))), y1, z1.mul(cos(w)).sub(v.x.mul(sin(w)))))
    })() as N
    m.colorNode = vec4(vc, 1); b.mesh.material = m
  }
  spray(p: V3, dir: V3 | null, o: FlatOpts, v?: V3) {
    const t = now(), n = Math.ceil((o.n ?? 1) * this.scale()), l = dir ? Math.hypot(dir.x, dir.y, dir.z) || 1 : 1, X = dir ? dir.x / l : 0, Z = dir ? dir.y / l : 1, Y = dir ? dir.z / l : 0, flat = Math.hypot(X, Y), ux = flat > 1e-3 ? -Y / flat : 1, uz = flat > 1e-3 ? X / flat : 0, wx = -Z * uz, wy = ux * -Y + uz * X, wz = Z * ux, kind = o.kind ?? 'petal', sp = o.speed ?? [2, 6], lf = o.life ?? [1.4, 3], sz = o.size ?? (kind === 'petal' ? [0.045, 0.08] : kind === 'leaf' ? [0.07, 0.12] : [0.08, 0.16]), j = o.jit ?? 0, thin = kind === 'grass' ? 0.2 : kind === 'leaf' ? 0.72 : 1.15, at = kinds.indexOf(kind) * 4
    for (let i = 0; i < n; i++) {
      const c = 1 - rnd() * (1 - Math.cos(o.cone ?? 0.9)), s = Math.sqrt(Math.max(1 - c * c, 0)), a = rnd() * 6.2832, e = s * Math.cos(a), h = s * Math.sin(a), q = between(sp[0], sp[1]), life = between(lf[0], lf[1]), born = t + (o.delay ? between(o.delay[0], o.delay[1]) : 0), k = this.b.take(born + life), d = this.b.data, ja = rnd() * 6.2832, jr = j * Math.sqrt(rnd())
      d[k] = p.x + Math.cos(ja) * jr; d[k + 1] = p.y + rnd() * Math.min(j, 0.6) * 0.5; d[k + 2] = p.z + Math.sin(ja) * jr; d[k + 3] = born; d[k + 4] = (X * c + ux * e + wx * h) * q + (v?.x ?? 0); d[k + 5] = (Z * c + wy * h) * q + (v?.y ?? 0); d[k + 6] = (Y * c + uz * e + wz * h) * q + (v?.z ?? 0); d[k + 7] = life
      d[k + 8] = o.about?.x ?? p.x; d[k + 9] = o.about?.z ?? p.z; d[k + 10] = (o.swirl ?? 0) * between(0.7, 1.2); d[k + 11] = o.gravity ?? 5; d[k + 12] = between(sz[0], sz[1]); d[k + 13] = thin * between(0.8, 1.2); d[k + 14] = at + Math.floor(rnd() * 4); d[k + 15] = (o.floor ?? -1e4) + 0.03; d[k + 16] = rnd(); d[k + 17] = o.drag ?? 1.8; d[k + 18] = o.lift ?? 0; d[k + 19] = 0
    }
  }
}
