import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { Batch, HUE, aa, bands, between, clock, daylight, glass, ink, lay, noise, now, rnd, sheet, type Hue } from './pool'
import { MARK, atlas, type Mark } from './atlas'
import type { V3 } from '../core/types'
const { fwidth, Fn, attribute, cameraPosition, cameraProjectionMatrix, cameraWorldMatrix, cos, cross, exp, float, length, max, min, mix, normalize, select, sin, smoothstep, step, texture, uv, varying, vec2, vec3, vec4 } = T
/** How a mark is shaded: alight (bands of its hue), lit by the day (dust, smoke), or flat ink. */
export type BitOpts = {
  n?: number; mark?: Mark; hue?: Hue; /** Metres across, and how many times that at the end. */ size?: [number, number]; grow?: number; life?: [number, number]
  speed?: [number, number]; /** Half angle of the cone about `dir`, radians; 3.15 is every way. */ cone?: number; gravity?: number; drag?: number; /** Seconds of its own flight its length is drawn over. */ stretch?: number
  /** Scatter of the start, metres. */ jit?: number; /** Turns a second. */ spin?: number; /** 1 = covers, 0 = only adds light. */ solid?: number; /** Lit by sun and sky instead of its own light. */ lit?: boolean; delay?: [number, number]; wind?: number; /** Height where it stops and rests. */ floor?: number; rot?: number
  /** Share of its life spent at full size before tearing away. */ hold?: number; swirl?: number
}
/** Small drawn marks: sparks, drops, flames, puffs. Born once, moved by the graphics card. */
export class Bits {
  b = new Batch(sheet(1, 1), 5, 3600, 48, 7)
  constructor(private scale: () => number) {
    const b = this.b, A = b.row(0), B = b.row(1), C = b.row(2), D = b.row(3), E = b.row(4), age = clock.sub(A.w), k = age.div(max(B.w, 1e-3)), hue = E.y.mod(64), flag = E.y.div(64).floor()
    // A size grow gravity drag | D turn spin stretch seed | E mark hue+64*(lit+2*solid) wind+hold floor
    const vk = varying(vec4(0)) as N, vu = varying(vec2(0)) as N, vm = varying(vec4(0)) as N, h0 = varying(ink(hue, 0)) as N, h1 = varying(ink(hue, 1)) as N, h2 = varying(ink(hue, 2)) as N, h3 = varying(ink(hue, 3)) as N
    const pos = Fn(() => {
      const t = max(age, 0).toVar(), dr = max(C.w, 0.02).toVar(), slow = float(1).sub(exp(dr.mul(t).negate())).div(dr), wind = E.z.fract().mul(4), v = B.xyz.mul(exp(dr.mul(t).negate())).add(vec3(0, C.z.negate().mul(slow), 0)).toVar()
      const p = A.xyz.add(B.xyz.mul(slow)).sub(vec3(0, C.z.mul(t.sub(slow).div(dr)), 0)).toVar(); p.addAssign(vec3(air.windDir.x, 0.08, air.windDir.y).mul(wind.mul(t))); const rest = step(p.y, E.w).toVar(); p.y.assign(max(p.y, E.w))
      const on = step(0, age).mul(step(k, 1)).mul(step(1e-3, B.w)), sz = C.x.mul(mix(float(1), C.y, k.clamp(0, 1).pow(0.55))).mul(smoothstep(0, 0.07, k).mul(0.6).add(0.4)).mul(on).toVar()
      const R = cameraWorldMatrix.mul(vec4(1, 0, 0, 0)).xyz, U = cameraWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz, q = attribute('uv', 'vec2').sub(0.5).mul(2.12).toVar(), a = D.x.add(D.y.mul(t))
      const to = normalize(cameraPosition.sub(p)).toVar(), sp = length(v), ax = v.sub(to.mul(v.dot(to))).toVar(), al = max(length(ax), 1e-4), along = ax.div(al), st = D.z.mul(al).mul(rest.oneMinus()).toVar(), side = cross(to, along)
      const spun = R.mul(q.x.mul(cos(a)).sub(q.y.mul(sin(a)))).add(U.mul(q.x.mul(sin(a)).add(q.y.mul(cos(a))))).mul(sz.mul(0.5)), drawn = along.mul(q.x.mul(max(sz.mul(0.5), st.mul(0.5))).sub(st.mul(0.4))).add(side.mul(q.y.mul(sz).mul(0.5))), lying = select(rest.greaterThan(0.5), vec3(q.x, 0.04, q.y.negate()).mul(sz.mul(0.5)), spun); void sp
      // Never smaller than a pixel: dimmer instead.
      const d = length(cameraPosition.sub(p)), px = d.mul(0.0011).div(cameraProjectionMatrix.element(1).element(1)), thin = min(sz.div(max(px.mul(4), 1e-5)), 1)
      vk.assign(vec4(k.clamp(0, 1), D.w, E.z.floor().div(64), thin)); vu.assign(attribute('uv', 'vec2')); vm.assign(vec4(E.x, flag, smoothstep(0.5, 2, d), a))
      return select(D.z.greaterThan(1e-4), p.add(drawn), p.add(lying))
    })() as N
    const frag = Fn(() => {
      const c = vm.x.add(0.5).floor(), cell = vec2(c.mod(4), c.div(4).floor()), flick = noise(vec2(vu.y.mul(0.2).sub(clock.mul(0.9)), vk.y.mul(5.1))).b.sub(0.5).mul(vu.y).mul(vm.x.sub(3).abs().lessThan(0.5).select(0.75, 0)), f = texture(atlas(), vec2(vu.x.add(flick), vu.y).clamp(0, 1).mul(0.985).add(0.0075).add(cell).div(4)).toVar(), flag0 = vm.y.add(0.5).floor(), lit = flag0.mod(2), solid = flag0.div(2).floor().div(8), soft = lit.mul(vm.x.sub(2).abs().lessThan(0.5).select(1, 0))
      const thread = vm.x.sub(4.5).abs().lessThan(0.9).select(1, 0), small = max(smoothstep(0.035, 0.11, fwidth(vu.y)), thread), kk = vk.x, n = noise(vu.mul(0.16).add(vec2(vk.y, vk.y.mul(7.3)))).toVar(), gone = smoothstep(vk.z, 1, kk).toVar(), tear = gone.mul(1.06), v = f.r.sub(tear.mul(mix(n.a.mul(0.85).add(0.28), float(0.9), small))).sub(lit.max(vm.x.sub(3).abs().lessThan(0.5).select(0.7, 0)).mul(n.b.mul(0.85).sub(0.18).max(0))).toVar(), a = aa(v, 0.035).toVar()
      const glow = bands(v.div(mix(float(1), float(0.45), gone)), mix(h2, h1, small), h1, h0, float(0.16), float(0.52)), up = f.g.add(n.b.sub(0.5).mul(0.25)), day = mix(mix(h2, h1, aa(up, 0.36, 2)), h0, aa(up, 0.64, 2)).mul(daylight(up)).mul(2.1)
      const rgb = mix(glow, day, lit), halo = h3.mul(f.r.sub(0.02).max(0).pow(1.5)).mul(gone.oneMinus()).mul(0.28).mul(lit.oneMinus()).mul(solid.oneMinus()), body = lay(rgb, a.mul(vk.w).mul(vm.z).mul(mix(float(1), solid.mul(smoothstep(0, 0.45, v).mul(0.5).add(0.5)), lit)), mix(solid, float(1), lit)).toVar()
      // Smoke is a wash, not a shape: one tone runs into the next, the rim is lost, and it curls and thins from within.
      const curl = noise(vu.sub(0.5).mul(0.3).add(n.rg.sub(0.5).mul(0.07)).add(vec2(vk.y.mul(3.1), vk.y.add(kk.mul(0.05))))), haze = f.r.mul(1.16).sub(mix(curl.b, curl.g, 0.4).mul(mix(0.5, 1.12, kk))).sub(kk.mul(kk).mul(0.35)), veil = smoothstep(0.02, 0.72, haze).mul(solid).mul(smoothstep(1, 0.55, kk)), light = f.g.add(curl.a.sub(0.5).mul(0.55)), wash = mix(mix(h2, h1, smoothstep(0.18, 0.56, light)), h0, smoothstep(0.5, 0.95, light)).mul(daylight(light)).mul(2.1), smoke = lay(wash, veil.mul(vk.w).mul(vm.z), 1)
      body.assign(mix(body, smoke, soft)); return vec4(body.rgb.add(halo.mul(vk.w).mul(a.oneMinus())), body.a)
    })() as N
    b.mesh.material = glass('bits', pos, frag); b.mesh.renderOrder = 14
  }
  /** A handful thrown from `p` about `dir`, plus the speed `v` of whatever threw them. */
  spray(p: V3, dir: V3 | null, o: BitOpts, v?: V3) {
    const b = this.b, d = b.data, t = now(), n0 = (o.n ?? 1) * ((o.n ?? 1) > 1 ? this.scale() : 1), n = Math.floor(n0) + (rnd() < n0 % 1 ? 1 : 0), sz = o.size ?? [0.1, 0.2], lf = o.life ?? [0.3, 0.6], sp = o.speed ?? [0, 0], cone = o.cone ?? 0.5, jit = o.jit ?? 0, dl = o.delay, l = dir ? Math.hypot(dir.x, dir.y, dir.z) || 1 : 1
    const Z = dir ? dir.y / l : 1, X = dir ? dir.x / l : 0, Y = dir ? dir.z / l : 0, flat = Math.hypot(X, Y), ux = flat > 1e-3 ? -Y / flat : 1, uz = flat > 1e-3 ? X / flat : 0, wx = -Z * uz, wy = ux * -Y + uz * X, wz = Z * ux, hw = HUE[o.hue ?? 'dust'] + 64 * ((o.lit ? 1 : 0) + 2 * Math.round((o.solid ?? 0.85) * 8))
    for (let i = 0; i < n; i++) {
      const c = 1 - rnd() * (1 - Math.cos(Math.min(cone, 3.1416))), s = Math.sqrt(Math.max(1 - c * c, 0)), a = rnd() * 6.2832, e = s * Math.cos(a), g = s * Math.sin(a), q = between(sp[0], sp[1]), life = between(lf[0], lf[1]), born = t + (dl ? between(dl[0], dl[1]) : 0), k = b.take(born + life)
      d[k] = p.x + (rnd() - 0.5) * 2 * jit; d[k + 1] = p.y + (rnd() - 0.5) * 2 * jit; d[k + 2] = p.z + (rnd() - 0.5) * 2 * jit; d[k + 3] = born; d[k + 4] = (X * c + ux * e + wx * g) * q + (v?.x ?? 0); d[k + 5] = (Z * c + wy * g) * q + (v?.y ?? 0); d[k + 6] = (Y * c + uz * e + wz * g) * q + (v?.z ?? 0); d[k + 7] = life
      d[k + 8] = between(sz[0], sz[1]); d[k + 9] = o.grow ?? 1; d[k + 10] = o.gravity ?? 0; d[k + 11] = o.drag ?? 0; d[k + 12] = o.rot ?? rnd() * 6.2832; d[k + 13] = (o.spin ?? 0) * (rnd() < 0.5 ? -6.28 : 6.28) * between(0.5, 1); d[k + 14] = o.stretch ?? 0; d[k + 15] = rnd(); d[k + 16] = MARK[o.mark ?? 'spark']; d[k + 17] = hw; d[k + 18] = Math.round((o.hold ?? 0.35) * 64) + Math.min((o.wind ?? 0) / 4, 0.99); d[k + 19] = o.floor ?? -1e4
    }
  }
  /** One mark redrawn each frame, for as long as it is called: `k` is how far through its life it looks. */
  keep(p: V3, mark: Mark, hue: Hue, size: number, k = 0.3, rot = 0, solid = 0) { const b = this.b, i = b.hold(); if (i < 0) return; const d = b.data; d.fill(0, i, i + 20); d[i] = p.x; d[i + 1] = p.y; d[i + 2] = p.z; d[i + 3] = now() - k; d[i + 7] = 1; d[i + 8] = size; d[i + 9] = 1; d[i + 12] = rot; d[i + 15] = 0.5; d[i + 16] = MARK[mark]; d[i + 17] = HUE[hue] + 64 * 2 * Math.round(solid * 8); d[i + 18] = 32; d[i + 19] = -1e4 }
}
void uv
