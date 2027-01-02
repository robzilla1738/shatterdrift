import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { Batch, HUE, aa, bands, clock, daylight, glass, ink, lay, noise, now, rnd, sheet, type Hue } from './pool'
import { LOOK, stuff, water, fire, wind, dust, type Look } from './looks'
import type { V3 } from '../core/types'
const { dFdx, dFdy, Fn, If, abs, attribute, atan, cameraPosition, cos, float, floor, fract, length, max, min, mix, normalize, pow, select, sin, smoothstep, step, varying, vec2, vec3, vec4 } = T
const turn = (v: N, q: N): N => { const t = q.xyz.cross(v).mul(2); return v.add(t.mul(q.w)).add(q.xyz.cross(t)) }
const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion()
/** A frame whose Z looks along `d` and whose Y is as near `up` as it can be, rolled by `roll`. */
export const frame = (d: V3, roll = 0, up?: V3) => { Z.set(d.x, d.y, d.z).normalize(); Y.set(up?.x ?? 0, up?.y ?? 1, up?.z ?? 0); if (Math.abs(Z.dot(Y)) > 0.98) Y.set(0, 0, 1); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); if (roll) { const c = Math.cos(roll), s = Math.sin(roll), x = X.x, y = X.y, z = X.z; X.set(x * c + Y.x * s, y * c + Y.y * s, z * c + Y.z * s); Y.crossVectors(Z, X) } return Q.setFromRotationMatrix(M.makeBasis(X, Y, Z)) }

const hues = (hue: N) => [0, 1, 2, 3].map((k) => varying(ink(hue, k)) as N)
/** Sickles of stuff swept about a point: cuts, kicks, maul arcs, crescents that fly. */
export class Blades {
  b = new Batch(sheet(36, 2), 5, 180, 40, 11)
  constructor() {
    const b = this.b, A = b.row(0), B = b.row(1), C = b.row(2), D = b.row(3), E = b.row(4), hue = D.x.mod(64), look = D.x.div(64).floor(), [h0, h1, h2, h3] = hues(hue), vq = varying(vec4(0)) as N, vs = varying(vec3(0)) as N
    // A centre born | B turn | C radius sweep thickness life | D hue+look seed cup grow | E drift xyz, wipe
    const pos = Fn(() => {
      const q = attribute('uv', 'vec2'), age = clock.sub(A.w), k = age.div(max(C.w, 1e-3)).toVar(), on = step(0, age).mul(step(k, 1)).mul(step(1e-4, C.w)), c = k.clamp(0, 1), R = C.x.mul(mix(float(1), D.w, c.pow(0.5))).toVar(), a = q.x.sub(0.5).mul(C.y), body = sin(q.x.mul(3.14159)).max(0).pow(0.62)
      const wide = C.z.mul(body), r = R.sub(wide.mul(q.y.oneMinus())), cup = D.z.mul(q.y.sub(1).mul(q.y.sub(1))).mul(body).mul(C.z), v = vec3(sin(a).mul(r), cup, cos(a).mul(r)).mul(on)
      vq.assign(vec4(q.x.mul(C.y).mul(R), q.y.mul(2).sub(1), c, D.y)); vs.assign(vec3(look, q.x, E.w)); return A.xyz.add(turn(v, B)).add(E.xyz.mul(age))
    })() as N
    const frag = Fn(() => {
      // The stroke is drawn from one end to the other, then lets go from where it began.
      const w = vs.z, k = vq.z, lead = select(w.greaterThan(0), vs.y, vs.y.oneMinus()), head = k.mul(3.4), wipe = select(abs(w).lessThan(0.01), float(0), smoothstep(head, head.add(0.02), lead)), tail = select(abs(w).lessThan(0.01), k, k.mul(1.35).sub(lead.mul(0.35)).clamp(0, 1).max(wipe))
      return stuff(['water', 'fire', 'wind', 'edge', 'dust'], vs.x, vq.x, vq.y.mul(0.94), tail, vq.w, clock, h0, h1, h2, h3).mul(wipe.oneMinus())
    })() as N
    b.mesh.material = glass('blades', pos, frag); b.mesh.renderOrder = 12
  }
  /** `q`: see `frame`; the sickle bulges along its Z in the XZ plane. `wipe` +1 or -1 = drawn from one end, 0 = all at once. */
  cut(p: V3, q: THREE.Quaternion, r: number, sweep: number, thick: number, life: number, hue: Hue, look: Look, o: { wipe?: number; cup?: number; grow?: number; v?: V3; seed?: number; live?: number; delay?: number } = {}) {
    const t = now() + (o.delay ?? 0), b = this.b, live = o.live !== undefined, i = live ? b.hold() : b.take(t + life); if (i < 0) return; const d = b.data
    d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = live ? t - o.live! * life : t; d[i + 4] = q.x; d[i + 5] = q.y; d[i + 6] = q.z; d[i + 7] = q.w; d[i + 8] = r; d[i + 9] = sweep; d[i + 10] = thick; d[i + 11] = life; d[i + 12] = HUE[hue] + 64 * LOOK[look]; d[i + 13] = o.seed ?? rnd(); d[i + 14] = o.cup ?? 0.25; d[i + 15] = o.grow ?? 1; d[i + 16] = live ? 0 : o.v?.x ?? 0; d[i + 17] = live ? 0 : o.v?.y ?? 0; d[i + 18] = live ? 0 : o.v?.z ?? 0; d[i + 19] = o.wipe ?? 1
  }
}

export const SHELL = { spiral: 0, crown: 1, flame: 2, skirt: 3, dome: 4, orb: 5, comet: 6, pillar: 7, ring: 8 } as const
export type ShellKind = keyof typeof SHELL
/** Turned surfaces: whirlwinds, splashes, flames, domes, orbs, rising columns. */
export class Shells {
  b = new Batch(sheet(40, 7), 6, 130, 44, 7)
  constructor() {
    const b = this.b, A = b.row(0), B = b.row(1), C = b.row(2), D = b.row(3), E = b.row(4), hue = D.x.mod(64), kind = D.x.div(64).floor(), [h0, h1, h2, h3] = hues(hue), vq = varying(vec4(0)) as N, vs = varying(vec4(0)) as N, vf = varying(float(0)) as N, vp = varying(vec3(0)) as N, is = (k: ShellKind, o: N = kind): N => o.sub(SHELL[k]).abs().lessThan(0.5)
    // A base born | B axis life | C low radius, high radius, height, turns a second | D hue+kind seed grow power | E drift xyz, rush (height gained as it runs)
    const pos = Fn(() => {
      const q = attribute('uv', 'vec2'), age = clock.sub(A.w), k = age.div(max(B.w, 1e-3)).toVar(), on = step(0, age).mul(step(k, 1)).mul(step(1e-4, B.w)), c = k.clamp(0, 1), out = c.oneMinus().pow(2.2).oneMinus().toVar(), y = q.y, a = q.x.mul(6.28318).add(clock.mul(C.w).mul(6.28318)).add(D.y.mul(6.28))
      const r = select(is('spiral'), mix(C.x, C.y, y.pow(1.5)).mul(float(1).add(pow(y.oneMinus(), 6).mul(0.55))), select(is('crown'), mix(C.x, C.y, y.pow(0.8)).mul(out.mul(0.75).add(0.25)), select(is('dome'), C.x.mul(cos(y.mul(1.5708))).mul(out), select(is('orb'), C.x.mul(sin(y.mul(3.14159))), select(is('comet'), mix(C.x, C.y, y).mul(y.mul(3.2).clamp(0, 1).sqrt()).mul(float(1).sub(y.mul(0.35))), select(is('ring').or(is('skirt')), mix(C.x, C.y, out).add(y.mul(C.z).mul(0.5)), mix(C.x, C.y, y)))))))
      const h = select(is('dome'), C.x.mul(sin(y.mul(1.5708))).mul(out), select(is('orb'), C.x.mul(cos(y.mul(3.14159))).negate(), select(is('crown'), C.z.mul(y).mul(mix(out.mul(1.6).min(1), float(0.55), smoothstep(0.45, 1, k))), C.z.mul(y).mul(select(is('ring').or(is('skirt')), sin(c.mul(3.14159).pow(0.6)).max(0.05), 1)))))
      const Yv = normalize(B.xyz).toVar(), Xv = normalize(select(abs(Yv.y).greaterThan(0.95), vec3(1, 0, 0), vec3(0, 1, 0).cross(Yv))), Zv = Xv.cross(Yv), swirl = vec3(0).toVar(), n = Xv.mul(cos(a)).add(Zv.mul(sin(a)))
      const p = A.xyz.add(n.mul(r).add(Yv.mul(h)).mul(mix(1, D.z, c)).mul(on)).add(E.xyz.mul(age)).add(swirl).toVar(), nn = select(is('orb'), normalize(n.mul(sin(y.mul(3.14159))).sub(Yv.mul(cos(y.mul(3.14159))))), select(is('dome'), normalize(n.mul(cos(y.mul(1.5708))).add(Yv.mul(sin(y.mul(1.5708))))), n))
      vq.assign(vec4(q.x, y, c, D.y)); vs.assign(vec4(kind, mix(C.x, C.y, 0.5), C.z, D.w)); vf.assign(nn.dot(normalize(cameraPosition.sub(p)))); vp.assign(p); return p
    })() as N
    const frag = Fn(() => {
      const x = vq.x, y = vq.y, k = vq.z, s = vq.w, id = vs.x, R = vs.y, H = vs.z, pw = vs.w, t = clock, around = x.mul(floor(R.mul(6.28).mul(0.1).max(1).add(0.5))).toVar(), f = vf.abs().toVar(), o = vec4(0).toVar(), ends = smoothstep(0, 0.1, k).mul(smoothstep(1, 0.72, k))
      // seams: every noise read below goes round a whole number of times
      If(is('spiral', id), () => {
        const climb = y.mul(H).mul(0.115), lane = (n: number, lean: number, sp: number, sd: N): N => noise(vec2(x.mul(n).add(y.mul(lean)).sub(t.mul(sp)).div(4), climb.mul(0.45).sub(t.mul(0.12)).add(sd))), a = lane(4, 2.1, 1.1, s), b = lane(4, 2.9, 1.6, s.add(0.37)), w = fract(x.mul(3).add(y.mul(2.3)).sub(t.mul(1.25)).add(a.g.sub(0.5).mul(0.35))).sub(0.5).abs().mul(2)
        const wide = smoothstep(0, 0.16, y).mul(smoothstep(1, 0.45, y)).mul(0.55).add(0.06), e = float(1).sub(w.div(wide)).add(b.b.sub(0.5).mul(0.8)), fine = aa(float(1).sub(abs(fract(x.mul(7).add(y.mul(5.1)).sub(t.mul(1.9)).add(b.g.mul(0.5))).sub(0.5)).mul(2)).add(a.b.mul(0.3)), 1.04, 2)
        const edge = smoothstep(0.02, 0.5, f), m1 = smoothstep(0.02, 0.5, e).mul(smoothstep(0.24, 0.62, a.a.add(e.mul(0.35)))), core = smoothstep(0.5, 1.15, e), top = smoothstep(1, 0.5, y).mul(smoothstep(0, 0.14, y)), veil = top.mul(a.a.mul(0.08).add(0.02)), front = mix(1, 0.6, smoothstep(-0.1, 0.25, vf)) // brush strokes that swell and run dry; the turned edge melts away, and the near side is thinner than the far one
        o.assign(lay(mix(mix(mix(h2, h1, 0.55), h1, e.clamp(0, 1)), h0.mul(0.8), max(core.mul(0.75), fine.mul(0.4))), max(m1.mul(0.72), fine.mul(0.34)).mul(top).add(veil).clamp(0, 1).mul(edge).mul(front).mul(ends).mul(pw), 0.8))
      }).ElseIf(is('crown', id), () => { // a sheet of water flung up: torn, foaming lip
        const n = noise(vec2(around.mul(1), y.mul(0.14).sub(t.mul(0.35)).add(s))), lip = n.b.mul(0.55).add(noise(vec2(around.mul(3), s.add(y.mul(0.05)))).g.mul(0.5)).toVar(), e = lip.add(0.28).sub(k.mul(0.9)).sub(y.mul(0.78)).toVar(); o.assign(water(y.mul(H).mul(1.4), float(1).sub(e.mul(2.6)).clamp(0, 1.2), k.mul(0.5), s.add(around.mul(0.9)), t, h0, h1, h2)); o.mulAssign(smoothstep(0, 0.1, y))
      }).ElseIf(is('flame', id), () => { const tall = float(1).sub(y), n = noise(vec2(around, y.mul(0.2).sub(t.mul(0.9)).add(s))), n2 = noise(vec2(around.mul(2), y.mul(0.4).sub(t.mul(1.6)).add(s.mul(3)))), e = tall.mul(1.15).sub(0.3).add(n.b.sub(0.5).mul(1.1)).add(n2.a.sub(0.5).mul(0.5)).sub(k.mul(1.25)).toVar(); o.assign(lay(bands(e, h2, h1, h0, float(0.17), float(0.72)), aa(e, 0.05).mul(smoothstep(0, 0.05, y)), 0.85).mul(pw))
      }).ElseIf(is('skirt', id), () => { o.assign(dust(around.mul(9), y.mul(2).sub(1).mul(0.95).add(0.05), k.mul(0.8).add(0.1), s, t, h0, h1, h2).mul(pw))
      }).ElseIf(is('dome', id), () => { // weight made visible: rings sliding down, a hard rim at the foot
        const n = noise(vec2(x.mul(3), y.mul(0.4).add(t.mul(0.05)))), ring = fract(y.mul(5).add(t.mul(0.55)).add(n.g.mul(0.25))), line = aa(ring, 0.9, 1.5).mul(aa(n.b, 0.45, 3)), rib = aa(abs(fract(x.mul(24).add(n.g.mul(0.2))).sub(0.5)).mul(2), 0.94, 1.5).mul(aa(n.a, 0.55, 3)), foot = smoothstep(0.1, 0, y), rim = pow(f.oneMinus(), 2.6), a = rim.mul(0.3).add(line.mul(0.22)).add(rib.mul(0.12)).add(foot.mul(0.42)).add(0.03).clamp(0, 1).mul(mix(0.34, 1, smoothstep(-0.05, 0.05, vf)))
        o.assign(lay(mix(h1.mul(0.55), h0.mul(0.8), max(foot.pow(3).mul(0.7), line.mul(0.5))), a.mul(smoothstep(0, 0.06, k)).mul(smoothstep(1, 0.93, k)).mul(pw), 0.85))
      }).ElseIf(is('orb', id), () => { // a drop holding a current
        const n = noise(vec2(x.add(t.mul(0.22)), y.mul(0.5).add(x.mul(1)).sub(t.mul(0.3)))), n2 = noise(vec2(x.mul(2).sub(t.mul(0.4)), y.mul(0.8).add(t.mul(0.2)))), sw = aa(n.b.mul(0.65).add(n2.g.mul(0.35)), 0.55, 1.5), rim = f.oneMinus(), c = mix(mix(h1.mul(0.42), h1, sw), h0, max(aa(rim, 0.62).mul(0.75), aa(n2.a, 0.7).mul(0.8))).toVar(); c.assign(mix(c, h2, aa(rim, 0.86).mul(0.85)))
        o.assign(lay(c, mix(float(0.55), float(0.96), max(aa(rim, 0.6), sw.mul(0.7))).mul(pw), 0.9))
      }).ElseIf(is('comet', id), () => { const n = noise(vec2(around.mul(1), y.mul(0.3).sub(t.mul(1.6)).add(s))), n2 = noise(vec2(around.mul(2), y.mul(0.6).sub(t.mul(2.7)).add(s))), e = float(1).sub(y).mul(0.95).add(n.b.sub(0.5).mul(0.9)).add(n2.g.sub(0.5).mul(0.5)).sub(k.mul(0.2)).toVar(); o.assign(lay(bands(e, h2, h1, h0, float(0.2), float(0.8)), aa(e, 0.1).mul(mix(1, 0.75, f)), 0.8).mul(pw))
      }).ElseIf(is('pillar', id), () => { // light standing up, eaten from below
        const n = noise(vec2(x.mul(2), y.mul(H).mul(0.02).sub(t.mul(0.55)).add(s))), n2 = noise(vec2(x.mul(5), y.mul(H).mul(0.05).sub(t.mul(1.3)).add(s))), e = f.mul(1.15).add(n.b.sub(0.5).mul(0.8)).add(n2.g.sub(0.5).mul(0.4)).sub(k.mul(k).mul(1.5)).sub(y.mul(0.5)).toVar(); o.assign(lay(mix(mix(h1.mul(0.6), h1, smoothstep(0.2, 0.6, e)), h0.mul(0.8), smoothstep(0.78, 1.3, e).mul(0.7)), smoothstep(0.05, 0.75, e).mul(0.62).mul(smoothstep(0, 0.5, f)).mul(smoothstep(1, 0.55, y)).mul(smoothstep(0, 0.07, y)), 0.5).mul(pw).mul(smoothstep(2.5, 13, length(cameraPosition.xz.sub(vp.xz))).mul(0.9).add(0.1))) // never a wall of light before the lens
      }).Else(() => { // ring: a low wall of moving air
        const e = float(1).sub(y.mul(2).sub(1).abs()); void e; o.assign(wind(x.mul(R.mul(6.28)), y.mul(2).sub(1), k, s, t, h0, h1, h2).mul(smoothstep(0, 0.02, x).mul(smoothstep(1, 0.98, x)).max(0.7)).mul(pw).mul(smoothstep(0.02, 0.4, f)).mul(smoothstep(1, 0.55, y)).mul(smoothstep(0, 0.12, y)))
      })
      return o
    })() as N
    b.mesh.material = glass('shells', pos, frag); b.mesh.renderOrder = 10; void vp; void min; void fire
  }
  put(kind: ShellKind, p: V3, r0: number, r1: number, h: number, life: number, hue: Hue, o: { axis?: V3; spin?: number; grow?: number; power?: number; v?: V3; seed?: number; live?: number; delay?: number } = {}) {
    const b = this.b, t = now() + (o.delay ?? 0), live = o.live !== undefined, i = live ? b.hold() : b.take(t + life); if (i < 0) return; const d = b.data, a = o.axis
    d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = live ? t - o.live! * life : t; d[i + 4] = a?.x ?? 0; d[i + 5] = a?.y ?? 1; d[i + 6] = a?.z ?? 0; d[i + 7] = life; d[i + 8] = r0; d[i + 9] = r1; d[i + 10] = h; d[i + 11] = o.spin ?? 0; d[i + 12] = HUE[hue] + 64 * SHELL[kind]; d[i + 13] = o.seed ?? rnd(); d[i + 14] = o.grow ?? 1; d[i + 15] = o.power ?? 1; d[i + 16] = live ? 0 : o.v?.x ?? 0; d[i + 17] = live ? 0 : o.v?.y ?? 0; d[i + 18] = live ? 0 : o.v?.z ?? 0; d[i + 19] = 0
  }
}

/** The lie of the land about a point: rise along x and z, and how it curves. */
export type Lie = { y: number; x: number; z: number; xx: number; zz: number }
export const MARKS = { shock: 0, cracks: 1, scorch: 2, tell: 3, rune: 4, pool: 5, frost: 6, lane: 7, soil: 8, splash: 9 } as const
export type FloorKind = keyof typeof MARKS
/** Marks on the ground that follow its slopes: cracks, scorches, warnings, rings. */
export class Floors {
  b = new Batch(sheet(12, 12), 5, 220, 60, 11)
  constructor() {
    const b = this.b, A = b.row(0), B = b.row(1), C = b.row(2), D = b.row(3), E = b.row(4), hue = D.x.mod(64), kind = D.x.div(64).floor(), [h0, h1, h2, h3] = hues(hue), vq = varying(vec4(0)) as N, vs = varying(vec4(0)) as N, is = (k: FloorKind): N => vs.x.sub(MARKS[k]).abs().lessThan(0.5)
    // A place born | B rise x z, curve xx zz | C radius, sin yaw, cos yaw, life | D hue+kind seed power lift | E stretch along, way it faces (0 = up)
    const pos = Fn(() => {
      const q = attribute('uv', 'vec2').mul(2).sub(1).toVar(), age = clock.sub(A.w), k = age.div(max(C.w, 1e-3)), on = step(0, age).mul(step(k, 1)).mul(step(1e-4, C.w)), l = q.mul(vec2(1, E.x)).mul(C.x).mul(on), x = l.x.mul(C.z).add(l.y.mul(C.y)).toVar(), z = l.y.mul(C.z).sub(l.x.mul(C.y)).toVar()
      const y = B.x.mul(x).add(B.y.mul(z)).add(B.z.mul(x.mul(x))).add(B.w.mul(z.mul(z))).add(D.w), side = E.yzw.dot(E.yzw).greaterThan(0.5), nY = normalize(select(side, E.yzw, vec3(0, 1, 0))), nX = normalize(select(abs(nY.y).greaterThan(0.9), vec3(1, 0, 0), vec3(0, 1, 0).cross(nY))), nZ = nX.cross(nY), p = A.xyz.add(select(side, nX.mul(x).add(nY.mul(y)).add(nZ.mul(z)), vec3(x, y, z))).toVar(), to = cameraPosition.sub(p), d = length(to).max(0.1); vq.assign(vec4(q, k.clamp(0, 1), D.y)); vs.assign(vec4(kind, C.x, D.z, E.x))
      return p.add(to.div(d).mul(min(D.w.mul(3.2).add(0.05), d.mul(0.4)))) // Slid toward the eye, so that grass does not hide it; on the picture it does not move.
    })() as N
    const frag = Fn(() => {
      const q = vq.xy, k = vq.z, s = vq.w, R = vs.y, pw = vs.z, t = clock, r = length(q).toVar(), a = atan(q.y, q.x).div(6.28318).add(0.5).toVar(), o = vec4(0).toVar(), n = noise(q.mul(R).mul(0.045).add(vec2(s, s.mul(3.1)))).toVar(), out = k.oneMinus().pow(2.6).oneMinus().toVar(), m = R.mul(r.oneMinus()).toVar() // metres in from the rim
      const sharp = smoothstep(1, 0.96, r)
      If(is('shock'), () => { const e = float(1).sub(abs(r.sub(out.mul(0.8).add(0.13))).div(k.oneMinus().mul(min(float(0.11), float(0.7).div(R))).add(0.012))).add(n.b.sub(0.5).mul(0.7)).toVar(); o.assign(lay(mix(mix(h1.mul(0.8), h1, aa(e, 0.3)), h0.mul(0.85), aa(e, 0.78)), aa(e, 0.06).mul(k.oneMinus().pow(0.7)).mul(smoothstep(0, 0.1, k)), 0.7)) // a ring from the first moment, never a burning disc
      }).ElseIf(is('cracks'), () => { // a broken star: main rifts fork as they run
        const px = length(vec2(length(dFdx(q)), length(dFdy(q)))).mul(R).mul(0.6).add(0.003).toVar(), ae = (x: N, at: N | number): N => smoothstep(float(at).sub(px), float(at).add(px), x), ang = a.mul(9).add(n.g.sub(0.5).mul(1.5)).toVar(), i = floor(ang), h = fract(sin(i.mul(12.99).add(s.mul(78.2))).mul(43758.5)), w = abs(fract(ang).sub(0.5).sub(h.sub(0.5).mul(0.5))).mul(r).mul(R).mul(0.7), run = h.mul(0.5).add(0.5), open = smoothstep(0, 0.12, k), wide = run.mul(open).sub(r).max(0).mul(R).mul(0.085), b2 = abs(n.a.sub(0.5)).mul(R).mul(0.45), fork = run.mul(0.62).sub(r).max(0).mul(0.06).mul(R), e = max(wide.sub(w), fork.sub(b2).mul(0.7)).toVar(), on = ae(e, 0), glow = smoothstep(0.55, 0.05, k).mul(pw), hot = ae(e, wide.mul(0.45).add(0.012)), fade = smoothstep(1, 0.75, k)
        o.assign(lay(mix(vec3(0.018, 0.014, 0.012).add(h2.mul(glow)), mix(h1, h0, ae(e, wide.mul(0.7).add(0.03))), hot.mul(glow).clamp(0, 1)), on.mul(fade).mul(0.92), 1)); o.rgb.addAssign(h3.mul(smoothstep(-0.35, 0, e)).mul(on.oneMinus()).mul(glow).mul(0.3).mul(r.oneMinus().max(0).pow(2)))
      }).ElseIf(is('scorch'), () => { const e = float(1).sub(r).mul(1.3).add(n.b.sub(0.5).mul(0.95)).add(n.a.sub(0.5).mul(0.4)).sub(0.14).sub(smoothstep(0.5, 1, k).mul(0.9)).toVar(), em = aa(n.a.add(n.g.mul(0.4)), 0.86, 2).mul(smoothstep(0.5, 0, k)).mul(pw); o.assign(lay(mix(mix(h2.mul(0.3).add(0.008), vec3(0.013, 0.011, 0.012), aa(e, 0.25, 3)), h1, em), aa(e, 0.05, 3).mul(0.62), 1))
      }).ElseIf(is('tell'), () => { // a warning: rim, a tide that fills toward the blow, spokes that close in
        const rim = aa(m, 0.0).mul(aa(m, 0.17).oneMinus()), line = aa(m, 0.3).mul(aa(m, 0.36).oneMinus()), fill = k, tide = aa(fill.sub(r), 0), lip = aa(float(1).sub(abs(r.sub(fill)).mul(R).div(0.13)), 0), spoke = aa(abs(fract(a.mul(12)).sub(0.5)).mul(2), 0.84).mul(step(r, 0.9)).mul(step(0.9 - 0.2, r.add(k.mul(0.12)))), pulse = sin(t.mul(mix(6, 26, k.mul(k)))).mul(0.12).add(0.88)
        o.assign(lay(mix(h1, h0, max(lip, rim.mul(0.55)).mul(0.8)), max(max(rim, lip.mul(0.9)), max(max(spoke, line.mul(0.5)).mul(0.75), tide.mul(0.17).add(0.05).mul(sharp))).mul(pulse).mul(smoothstep(0, 0.06, k)).mul(pw), 0.7))
      }).ElseIf(is('rune'), () => { // carved ring turning slowly
        const a2 = a.add(t.mul(0.035)), rim = aa(float(1).sub(abs(m.sub(0.1)).div(0.055)), 0), in2 = aa(float(1).sub(abs(m.sub(0.52)).div(0.035)), 0), c = a2.mul(18), ci = floor(c), h = fract(sin(ci.mul(91.7).add(3.1)).mul(4375.85)), x = fract(c).sub(0.5).mul(2), y = m.sub(0.31).div(0.15), g1 = aa(float(1).sub(max(abs(abs(x).sub(0.42)).div(0.12), abs(y))), 0), g2 = aa(float(1).sub(max(abs(y.sub(h.mul(1.4).sub(0.7))).div(0.24), abs(x).div(0.55))), 0), gl = max(g1.mul(step(0.3, h)), g2), v = max(max(rim, in2), gl)
        o.assign(lay(mix(h1, h0, aa(n.g, 0.55, 4).mul(0.6)), max(v.mul(0.95), smoothstep(0.35, 1, r).mul(sharp).mul(0.075)).mul(smoothstep(0, 0.12, k)).mul(smoothstep(1, 0.88, k)).mul(pw), 0.6)); void h
      }).ElseIf(is('pool'), () => { const g = pow(float(1).sub(r).max(0), 1.8); o.assign(vec4(h3.mul(g).mul(k.oneMinus()).mul(pw), 0))
      }).ElseIf(is('frost'), () => { const c = a.mul(13).add(n.g.mul(1.2)), i = floor(c), h = fract(sin(i.mul(45.1).add(s.mul(33))).mul(4373.3)), sp = float(1).sub(abs(fract(c).sub(0.5)).mul(2)), e = h.mul(0.4).add(0.6).mul(smoothstep(0, 0.14, k)).mul(mix(0.55, 1, sp)).sub(r).sub(smoothstep(0.6, 1, k).mul(0.9)).toVar(), crack = aa(abs(n.a.sub(0.5)).mul(4).oneMinus(), 0.9, 1.5); o.assign(lay(mix(mix(h1.mul(0.4), h0.mul(0.55), max(crack, aa(n.b, 0.6, 3).mul(0.5))), h0.mul(0.75), aa(e, 0.06).oneMinus()), aa(e, 0).mul(0.78), 1))
      }).ElseIf(is('lane'), () => { // where something will run: a strip with arrows
        const y = q.y.mul(vs.w), ed = aa(abs(q.x), 0.86).mul(sharp.oneMinus().mul(0).add(1)), ar = aa(float(1).sub(abs(fract(y.mul(0.7).add(abs(q.x).mul(0.4)).sub(t.mul(1.1))).sub(0.5)).mul(5)), 0), tip = smoothstep(1, 0.94, abs(q.y)); o.assign(lay(mix(h1, h0, ed.mul(0.5)), max(ed, max(ar.mul(0.45), 0.1)).mul(tip).mul(smoothstep(0, 0.08, k)).mul(smoothstep(1, 0.9, k)).mul(pw).mul(0.85), 0.6))
      }).ElseIf(is('soil'), () => { const e = float(1).sub(r).mul(1.25).add(n.b.sub(0.5).mul(1.1)).add(n.a.sub(0.5).mul(0.5)).sub(0.1).sub(smoothstep(0.7, 1, k).mul(1.1)).toVar(), c = mix(mix(h2, h1, aa(n.a, 0.45, 3)), h0, aa(n.g.mul(0.5).add(n.a.mul(0.5)), 0.62, 3)); o.assign(lay(c.mul(daylight(float(0.8))).mul(1.9).mul(aa(e, 0.2, 3).mul(0.3).add(0.7)), aa(e, 0.05, 3).mul(0.92), 1))
      }).Else(() => { const c = a.mul(17).add(n.g.mul(2)), h = fract(sin(floor(c).mul(23.3).add(s.mul(9))).mul(4373.3)), sp = float(1).sub(abs(fract(c).sub(0.5)).mul(2)), e = mix(float(0.35), h.mul(0.5).add(0.5), sp).mul(out).sub(r).add(n.a.sub(0.5).mul(0.12)).sub(k.mul(k).mul(0.8)).toVar(), lip = aa(e, 0.05).oneMinus(); o.assign(lay(mix(mix(h1.mul(0.55), h1, aa(n.b, 0.5, 3)), h0, lip), aa(e, 0).mul(mix(0.5, 0.95, lip)), 0.9)) })
      return o.mul(r.lessThan(1).or(is('lane')).select(1, 0))
    })() as N
    b.mesh.material = glass('floors', pos, frag); b.mesh.renderOrder = 8; void air; void normalize; void THREE
  }
  put(kind: FloorKind, p: V3, lie: Lie | null, r: number, life: number, hue: Hue, o: { yaw?: number; long?: number; power?: number; lift?: number; seed?: number; live?: number; delay?: number; /** Out of a wall instead of up. */ face?: V3 } = {}) {
    const b = this.b, t = now() + (o.delay ?? 0), live = o.live !== undefined, i = live ? b.hold() : b.take(t + life); if (i < 0) return; const d = b.data, y = o.yaw ?? 0
    d[i] = p.x; d[i + 1] = lie ? lie.y : p.y; d[i + 2] = p.z; d[i + 3] = live ? t - o.live! * life : t; d[i + 4] = lie?.x ?? 0; d[i + 5] = lie?.z ?? 0; d[i + 6] = lie?.xx ?? 0; d[i + 7] = lie?.zz ?? 0; d[i + 8] = r; d[i + 9] = Math.sin(y); d[i + 10] = Math.cos(y); d[i + 11] = life; d[i + 12] = HUE[hue] + 64 * MARKS[kind]; d[i + 13] = o.seed ?? rnd(); d[i + 14] = o.power ?? 1; d[i + 15] = o.lift ?? 0.14; d[i + 16] = o.long ?? 1; d[i + 17] = o.face?.x ?? 0; d[i + 18] = o.face?.y ?? 0; d[i + 19] = o.face?.z ?? 0
  }
}
