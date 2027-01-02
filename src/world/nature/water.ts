import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { mirrored, turn } from '../../render/lean'
import { air } from '../../render/air'
import { NEAR, pal, SMALL, STAND, type Area, type Level, type Mask } from './kit'
import type { Terrain } from './terrain'
export { brook } from './brook'
const { Fn, attribute, cameraPosition, exp, float, fract, length, max, mix, normalize, positionWorld, reflect, reflector, sin, smoothstep, texture, varying, vec2, vec3, vec4, Loop } = T
export type WaterOpts = { area: Area; level: Mask; land: Terrain; /** Water only where this is above 0. */ where?: Mask; /** Which way it runs, metres a second. */ flow?: (x: number, z: number, o: { x: number; z: number }) => void; step?: number; deep?: number; shallow?: number; /** Mean height, for the mirror. */ mirrorY?: number; /** 0 lively, 1 a still pool: reflections hold together. */ calm?: number }
/** Shallow running water: mirrored world, two-way ripples, glints of sun, moon and star, light nets on the bed, rings round wading bodies. */
export function makeWater(o: WaterOpts, q: Level) {
  const A = o.area, s = o.step ?? 0.4, nx = Math.round(A.w / s) + 1, nz = Math.round(A.d / s) + 1, pos = new Float32Array(nx * nz * 3), dat = new Float32Array(nx * nz * 3), f = { x: 0, z: 0 }, ix: number[] = [], wet = new Uint8Array(nx * nz); let sum = 0, cnt = 0
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i, x = A.x + i * s, z = A.z + j * s, y = o.level(x, z), d = y - o.land.height(x, z); f.x = f.z = 0; o.flow?.(x, z, f); pos.set([x, y, z], k * 3); dat.set([d, f.x, f.z], k * 3); if (d > -0.12 && (!o.where || o.where(x, z) > 0)) wet[k] = 1; if (d > 0 && wet[k]) { sum += y; cnt++ } }
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) { const k = j * nx + i; if (wet[k] || wet[k + 1] || wet[k + nx] || wet[k + nx + 1]) ix.push(k, k + nx, k + nx + 1, k, k + nx + 1, k + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('wd', new THREE.BufferAttribute(dat, 3)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere()
  const root = new THREE.Group(), my = o.mirrorY ?? (cnt ? sum / cnt : 0), m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false }); m.name = 'water'
  const wd = varying(attribute('wd', 'vec3')) as N, p = positionWorld as N, t = air.time as N
  // Ripples hide that the mirror now and then shows the frame before.
  let mirror: N = null; if (q.reflect) { mirror = reflector({ resolutionScale: q.reflect, bounces: false, generateMipmaps: false }); mirror.target.rotateX(-Math.PI / 2); mirror.target.position.y = my; root.add(mirror.target); const base = mirror.reflector, get = base.getVirtualCamera.bind(base); base.getVirtualCamera = (c: THREE.Camera) => { const v = get(c); v.layers.disable(SMALL); v.layers.disable(NEAR); v.layers.enable(STAND); return v }; const draw = base.updateBefore.bind(base); let last = -9; base.updateBefore = (f: any) => { if (f.frameId - last < (turn.busy ? 4 : 2)) return; last = f.frameId; for (const m of mirrored) m(true); try { return draw(f) } finally { for (const m of mirrored) m(false) } } }
  // Ripples ride the flow in two fading phases, so they never stretch.
  const hgt = Fn(([u]: N) => { const fl = wd.yz, a = fract(t.mul(0.35)), b = fract(t.mul(0.35).add(0.5)), w = a.sub(0.5).abs().mul(2), A1 = u.sub(fl.mul(a.mul(2.8))), B1 = u.sub(fl.mul(b.mul(2.8))).add(0.37), sm = (k: N) => { const n = texture(air.noise, k.mul(0.1)).level(2) as N, n2 = texture(air.noise, k.mul(0.3).add(t.mul(0.012))).level(1) as N; return n.b.mul(0.55).add(n2.b.mul(0.3)).add(n2.a.mul(0.06)) }; return mix(sm(A1), sm(B1), w) }) as N
  m.colorNode = Fn(() => {
    const e = 0.07, u = p.xz, h = hgt(u).toVar(), sl = vec2(hgt(u.add(vec2(e, 0))).sub(h), hgt(u.add(vec2(0, e))).sub(h)).div(e).toVar(), V = normalize(cameraPosition.sub(p)).toVar(), dist = length(cameraPosition.sub(p)).toVar()
    Loop({ start: 0, end: 6 }, ({ i }: N) => { const a = air.actors.element(i), d = length(u.sub(vec2(a.x, a.z))).toVar(), ring = sin(d.mul(11).sub(t.mul(9))).mul(exp(d.mul(-1.15))).mul(smoothstep(0.1, 0.45, d)).mul(a.w.greaterThan(0).select(1, 0)).mul(smoothstep(1.4, 0.3, a.y.sub(p.y).abs())); sl.addAssign(u.sub(vec2(a.x, a.z)).div(d.max(0.1)).mul(ring).mul(0.5)) })
    const calm = smoothstep(4, 40, dist).mul(-0.7).add(1).mul(1 - (o.calm ?? 0) * 0.62), n = normalize(vec3(sl.x.mul(-0.2).mul(calm), 1, sl.y.mul(-0.2).mul(calm))).toVar(), fr = float(1).sub(V.dot(n).max(0)).pow(4).mul(0.94).add(0.06).toVar(), R = reflect(V.negate(), n).toVar()
    const dim = pal.glow.mul(-0.58).add(1) as N, sky = mix(air.fogColor, air.skyColor.mul(0.55).mul(dim), smoothstep(0, 0.6, R.y)) as N; let rc = sky
    if (mirror) { mirror.uvNode = mirror.uvNode.add(n.xz.mul(vec2(0.17, 0.09))); rc = mirror.rgb }
    const spark = (L: N, c: N, k: number, a: number) => c.mul(R.dot(L).max(0).pow(k).mul(a)), star = normalize(air.starPos.sub(p)), sd = length(air.starPos.sub(p))
    const light = spark(air.sunDir, air.sunColor, 420, 2.5).add(spark(air.sunDir, air.sunColor, 60, 0.12)).add(spark(star, air.starColor, 90, 0.5).add(spark(star, air.starColor, 700, 2.4)).mul(smoothstep(160, 20, sd))).toVar()
    // A far light on moving water is no spot but a broken pillar: narrow across, long toward the eye, torn into scales by the ripples.
    const scales = smoothstep(0.02, 0.16, sl.y.mul(0.8).add(sl.x.mul(0.5)).add(hgt(u.mul(2.3).add(7)).sub(0.5).mul(0.55))).mul(0.95).add(0.05).toVar(), pillar = (L: N, wide: number, long: number) => { const E = V.negate(), l2 = length(L.xz).max(0.02), e2 = length(E.xz).max(0.02), across = E.x.mul(L.z).sub(E.z.mul(L.x)).div(l2.mul(e2)).add(sl.x.sub(sl.y).mul(0.05)), up = E.y.negate().sub(L.y); return exp(across.div(wide).pow(2).negate()).mul(E.xz.dot(L.xz).greaterThan(0).select(1, 0)).mul(exp(up.div(long).pow(2).negate())) }
    light.addAssign(air.starColor.mul(pillar(star, 0.06, 0.30)).mul(scales).mul(0.5).mul(smoothstep(160, 20, sd))); light.addAssign(air.sunColor.mul(pillar(normalize(vec3(air.sunDir.x, length(air.sunDir.xz).mul(0.374), air.sunDir.z)), 0.075, 0.30)).mul(scales).mul(pal.glow.mul(0.034))) // the moon hangs lower than its light
    Loop({ start: 0, end: 4 }, ({ i }: N) => { const a = air.lampAt.element(i), to = a.xyz.sub(p).toVar(), q = length(to).toVar(), k = R.dot(to.div(q)).max(0).toVar(); light.addAssign(air.lampHue.element(i).rgb.mul(a.w).mul(k.pow(420).mul(1.1).add(k.pow(46).mul(0.10))).div(q.mul(q).mul(0.035).add(1)).mul(a.w.greaterThan(0).select(1, 0))) })
    const d = wd.x.max(0).toVar(), net = float(1).sub(h.sub(0.5).abs().mul(9)).max(0).pow(3).add(float(1).sub(hgt(u.mul(1.7).add(3)).sub(0.5).abs().mul(10)).max(0).pow(3)).mul(smoothstep(0.02, 0.2, d)).mul(pal.sheen.mul(0.045).add(0.03)).mul(dim), deep = float(1).sub(exp(d.mul(-3.6)))
    const body = mix(vec3(0.05, 0.085, 0.075), vec3(0.012, 0.035, 0.042), deep).mul(air.skyColor.add(air.sunColor.mul(0.2))).mul(0.9).mul(dim), shore = smoothstep(-0.015, 0.05, wd.x.add(h.sub(0.5).mul(0.05))).toVar()
    const rim = smoothstep(0.075, 0.03, wd.x.add(h.sub(0.5).mul(0.07))).mul(shore).mul(0.16).mul(dim)
    const cover = mix(float(0.16), float(0.86), deep).toVar(), a = cover.add(fr.mul(cover.oneMinus())).clamp(0, 1).toVar(), col = body.mul(cover).mul(fr.oneMinus()).add(rc.mul(fr.mul(1.15))).add(air.sunColor.mul(net).mul(fr.oneMinus())).add(air.skyColor.mul(rim))
    return vec4(col.div(a.max(0.05)).add(light), a.mul(shore))
  })() as N
  const mesh = new THREE.Mesh(g, m); mesh.receiveShadow = false; mesh.renderOrder = 2; root.add(mesh); return { root, mesh, mirror, dispose: () => { g.dispose(); mirror?.dispose?.() } }
}
