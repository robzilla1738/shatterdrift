// Cut crystals: the signs over wells and anvils and the shards at camps. One draw for all of them. The light in them is worked out, not painted: a ray bends at each facet, runs past a burning thread in the middle and leaves by a far facet.
import * as THREE from 'three/webgpu'
import type { V3 } from '../core/types'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { melting } from '../render/melt'
import { wayTo } from './nature/plants'
const { abs, attribute, cameraPosition, cos, exp, float, floor, mix, normalize, normalGeometry, positionGeometry, positionWorld, reflect, refract, sin, smoothstep, texture, varying, vec2, vec3 } = T
/** Collects crystals into one shape. `cut` is the number of sides; `spin` turns a crystal about its place `c` (radians a second), 0 is rooted in the ground. */
export function cutGem() {
  const P: number[] = [], M: number[] = [], A: number[] = [], C: number[] = [], L: number[] = [], B: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3()
  return {
    add(w: number, h: number, m: THREE.Matrix4, i: number, at: V3, spin: number, own: number, cut = 6) {
      // Point, crown facets leaning in, a narrow girdle, and a longer pavilion below: `t` along the height, `r` of the width, turned by half a side from row to row.
      const rows = [[0.5, 0, 0], [0.24, 0.74, 0], [0.05, 1, 0.5], [-0.05, 1, 0.5], [-0.27, 0.62, 0], [-0.5, 0, 0]], V = (k: number, j: number) => { const [t, r, o] = rows[k], q = ((j + o) / cut) * 6.28318; return new THREE.Vector3(Math.sin(q) * r * w, t * h, Math.cos(q) * r * w) }
      // `e` tells which edges of a triangle are true edges of the cut (1) and which only split a flat face (0)
      const tri = (u: THREE.Vector3, v: THREE.Vector3, x: THREE.Vector3, e: [number, number, number]) => { const l = [u, v, x]; n.copy(b.subVectors(v, u)).cross(c.subVectors(x, u)).normalize(); a.copy(u).add(v).add(x); if (n.dot(a) < 0) { l.reverse(); n.negate(); e = [e[2], e[1], e[0]] } const nn = n.clone().transformDirection(m); l.forEach((o, k) => { const q = o.clone().applyMatrix4(m); P.push(q.x, q.y, q.z); M.push(nn.x, nn.y, nn.z); A.push(at.x, at.y, at.z, i); C.push(spin, own); L.push(o.x, o.y, o.z, w); B.push(k === 0 || !e[0] ? 1 : 0, k === 1 || !e[1] ? 1 : 0, k === 2 || !e[2] ? 1 : 0, h) }) }
      for (let j = 0; j < cut; j++) {
        tri(V(0, 0), V(1, j), V(1, j + 1), [1, 1, 1]); tri(V(1, j), V(2, j), V(1, j + 1), [1, 1, 1]); tri(V(2, j), V(2, j + 1), V(1, j + 1), [1, 1, 1])
        tri(V(2, j), V(3, j), V(3, j + 1), [1, 0, 1]); tri(V(2, j), V(3, j + 1), V(2, j + 1), [1, 1, 0]); tri(V(3, j), V(4, j + 1), V(3, j + 1), [1, 1, 1]); tri(V(3, j), V(4, j), V(4, j + 1), [1, 1, 1]); tri(V(4, j), V(5, 0), V(4, j + 1), [1, 1, 1])
      }
    },
    geo() { const g = new THREE.BufferGeometry(), f = (k: string, l: number[], n: number) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(l), n)); f('position', P, 3); f('normal', M, 3); f('sa', A, 4); f('sc', C, 2); f('gl', L, 4); f('gb', B, 4); return g },
  }
}
/** `of(i)` gives the colour (rgb) and openness (a) of place `i`. */
export function gemMaterial(of: (i: N) => N, glow: number) {
  const m = new THREE.MeshBasicNodeMaterial(); m.name = 'signs'
  const sa = attribute('sa', 'vec4') as N, sc = attribute('sc', 'vec2') as N, an = air.time.mul(sc.x), turn = (v: N, a: N) => vec3(v.x.mul(cos(a)).add(v.z.mul(sin(a))), v.y, v.z.mul(cos(a)).sub(v.x.mul(sin(a)))), s = of(sa.w.add(0.5).toInt()) as N, afloat = sc.x.notEqual(0)
  // From nine metres on it dwindles to a third and climbs over the heads, and in the way from the lens to the hero there is none of it at all.
  const eye = cameraPosition.sub(sa.xyz) as N, near = smoothstep(9, 3.5, eye.length()) as N, h = air.hero as N, to = h.xyz.sub(cameraPosition) as N, high = sa.xyz.add(vec3(0, near.mul(1.55), 0)) as N, q = high.sub(cameraPosition) as N, k = q.dot(to).div(to.dot(to).max(0.01)).clamp(0, 1) as N, off = q.sub(to.mul(k)).length() as N, free = h.w.greaterThan(0).select(smoothstep(0.7, 1.5, off), 1) as N
  const size = smoothstep(0.02, 0.5, s.a).mul(afloat.select(near.mul(-0.66).add(1).mul(free), 1)) as N, hov = afloat.select(sin(air.time.mul(1.4).add(sc.y.mul(40))).mul(0.12), 0)
  m.positionNode = turn(positionGeometry, an).mul(size).add(afloat.select(high, sa.xyz)).add(vec3(0, hov, 0))
  const tint = varying(s) as N, gl = varying(attribute('gl', 'vec4')) as N, gb = varying(attribute('gb', 'vec4')) as N, back = varying(an.negate()) as N, n = normalize(varying(normalGeometry)) as N
  // All in the crystal's own space from here on.
  const look = turn(normalize(positionWorld.sub(cameraPosition)), back).toVar(), sun = turn(air.sunDir, back).toVar(), w = gl.w as N, p = gl.xyz as N, tall = gb.w as N
  const inside = (ior: number) => { const r = refract(look, n, float(1 / ior)).toVar(), t = p.xz.dot(r.xz).negate().div(r.xz.dot(r.xz).max(0.02)), c = p.add(r.mul(t)), d = c.xz.length().div(w); return { r, core: exp(d.mul(d).mul(-38)).mul(smoothstep(0.46, 0.1, abs(c.y).div(tall))) as N, veil: exp(d.mul(d).mul(-3.2)) as N } }
  const a = inside(1.38), b = inside(1.46), c = inside(1.56), r = b.r as N
  // Where the bent ray leaves: a far facet, one of twelve by its bearing and its height, throws it on once more.
  const out = p.add(r.mul(w.mul(1.5))).toVar(), side = floor((T.atan(out.x, out.z) as N).div(6.28318).mul(8)).add(0.5).div(8).mul(6.28318), up = out.y.greaterThan(0).select(0.42, -0.34), nb = normalize(vec3(sin(side), up, cos(side))), on = reflect(r, nb.negate()).toVar(), sky = (d: N) => mix(air.groundColor, air.skyColor, smoothstep(-0.5, 0.7, d.y)) as N
  const facet = on.dot(nb.zxy).mul(0.5).add(0.5), mist = (texture(air.noise, vec2(out.x.add(out.z), out.y).mul(0.9).add(sc.y)) as N).g, fres = float(1).sub(abs(look.dot(n))).pow(3), shine = reflect(look, n)
  const px = T.fwidth(gb.xyz) as N, e3 = smoothstep(vec3(0), px.mul(1.3).add(0.018), gb.xyz) as N, edge = float(1).sub(e3.x.min(e3.y).min(e3.z)) as N
  const body = tint.rgb.mul(facet.pow(2.6).mul(0.8).add(0.05)).add(sky(on).mul(tint.rgb.add(0.12)).mul(facet.mul(0.3).add(0.05))).mul(mist.mul(0.7).add(0.6)), heart = vec3(a.core, b.core, c.core).mul(0.8).add(tint.rgb.mul(b.veil).mul(0.4)).add(tint.rgb.mul(b.core).mul(1.4))
  const spark = smoothstep(0.93, 0.995, on.dot(sun)).mul(1.6).add(smoothstep(0.96, 0.998, shine.dot(sun)).mul(2.2)), live = tint.a.mul(0.85).add(0.15), pulse = sin(air.time.mul(1.9).add(sc.y.mul(30))).mul(0.14).add(0.9)
  m.colorNode = body.mul(0.85).add(heart.mul(pulse).mul(live)).add(sky(shine).mul(fres.mul(0.75).add(0.05))).add(air.sunColor.mul(spark).mul(0.3)).add(tint.rgb.mul(0.7).add(0.35).mul(edge).mul(0.55)).mul(glow < 1 ? glow * 0.9 + 0.1 : 1)
  melting(m, wayTo()); return m
}
