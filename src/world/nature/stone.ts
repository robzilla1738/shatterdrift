import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air, cloudLight, copy, maps, meadow, pal, place, placeDir, turf, worldNormal, type Surf } from './kit'
const { Fn, abs, attribute, float, mix, max, normalGeometry, normalLocal, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, modelWorldMatrix, smoothstep, sign, texture, vec2, vec3, vec4, varying, normalize, pow } = T
export const fine = { triplanar: true }
/** Normal (xyz, world) and tone (w) of a surface map wrapped from three sides. `n` is the smooth world normal. */
export function wrap(map: Surf, p: N, n: N, scale: number, bump = 1, sharp = 5): N {
  const q = p.mul(scale).toVar(), m = maps[map]
  const side = (uv: N) => texture(m, uv) as N
  if (!fine.triplanar) { const a = abs(n), top = a.y.greaterThan(max(a.x, a.z)), x = a.x.greaterThan(a.z), uv = top.select(q.xz, x.select(vec2(q.z, q.y.negate()), vec2(q.x, q.y.negate()))), s = side(uv).toVar(); return vec4(n, s.z) }
  const w0 = pow(abs(n), vec3(sharp)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar()
  const X = side(vec2(q.z.add(0.31), q.y.negate())).toVar(), Y = side(q.xz).toVar(), Z = side(vec2(q.x.add(0.67), q.y.negate())).toVar(), d = (s: N) => s.xy.mul(2).sub(1).mul(bump)
  const dx = d(X), dy = d(Y), dz = d(Z), off = vec3(0, dx.y, dx.x).mul(w.x).add(vec3(dy.x, 0, dy.y.negate()).mul(w.y)).add(vec3(dz.x, dz.y, 0).mul(w.z))
  return vec4(normalize(n.add(off)), X.z.mul(w.x).add(Y.z.mul(w.y)).add(Z.z.mul(w.z)))
}
export type StoneOpts = { copies?: boolean; map?: Surf; /** 0 bare, 1 as in a damp wood. */ moss?: number; /** Always wet, as by a stream. */ wet?: number; /** Texture repeats per metre. */ scale?: number; /** Masks in the vertex colour (the stone kit has them). */ masks?: boolean; lift?: number; /** Extra shaping of colour or normal: gets world place, normal, tone; returns (colour factor, depth). */ carve?: (p: N, n: N) => { dark: N; normal?: N; glow?: N } }
/** The one stone of this world: warm grey, dark cracks, pale worn edges, moss wherever it faces the sky. */
export function stoneMaterial(o: StoneOpts = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }); m.name = 'stone'
  const moss = o.moss ?? 0.6, sc = o.scale ?? 0.42
  let n: N, p: N = positionWorld
  if (o.copies) { m.positionNode = place(positionGeometry); n = varying(placeDir(normalGeometry)) } else n = normalWorldGeometry
  n = normalize(n).toVar(); const vc = (o.masks === false ? vec3(1, 0, 0) : varying(attribute('color', 'vec3'))) as N
  const s = wrap(o.map ?? 'rock', p, n, sc, 0.95).toVar(), big = (texture(air.noise, p.xz.mul(0.045).add(p.y.mul(0.031))) as N).toVar(), big2 = (texture(air.noise, vec2(p.x.add(p.z), p.y).mul(0.11)) as N).toVar(), cv = o.carve?.(p, n)
  let tone = s.w.mul(0.7).add(big2.g.mul(0.3)).add(vc.y.mul(0.3)).sub(vc.z.mul(0.42)).add((o.lift ?? 0) - 0.02)
  if (cv) tone = tone.sub(cv.dark.mul(0.4))
  tone = tone.clamp(0, 1).toVar()
  const wet = float(o.wet ?? 0).max(pal.wet).toVar()
  const streak = smoothstep(0.52, 0.8, (texture(air.noise, vec2(p.x.add(p.z).mul(0.13), p.y.mul(0.012))) as N).b).mul(smoothstep(0.75, 0.3, n.y))
  let rock = mix(pal.rockLo, pal.rockHi, smoothstep(0.02, 1.02, tone)) as N
  rock = mix(rock, pal.rockTint.mul(tone.mul(1.25).add(0.25)), smoothstep(0.42, 0.75, big.g).mul(0.55)).mul(streak.mul(-0.3).add(1))
  // Moss lies on what faces up, creeps down cracks, and is soft.
  const ms = smoothstep(0.56, 0.74, n.y.mul(0.62).add(big.b.mul(0.42)).add(s.w.oneMinus().mul(0.2)).add(vc.z.mul(0.22)).sub(vc.y.mul(0.22)).add((moss - 0.6) * 0.75)).mul(moss > 0 ? 1 : 0).toVar(), tt = (texture(maps.turf, p.xz.mul(0.8).add(p.y.mul(0.5))) as N).toVar()
  const mossCol = mix(pal.moss.mul(0.45), mix(pal.mossHi, turf(p.xz, 0.55, meadow(p.xz)), 0.35), smoothstep(0.1, 0.95, tt.z.mul(0.75).add(big2.r.mul(0.3))))
  const ao = vc.x.mul(0.85).add(0.15)
  let c = mix(rock.mul(mix(float(1), float(0.4), wet)), mossCol, ms).mul(ao.mul(0.55).add(0.45)) as N
  if (cv) c = c.mul(cv.dark.mul(-0.5).add(1))
  m.colorNode = c; m.aoNode = ao.mul(smoothstep(0, 0.35, tone).mul(0.5).add(0.5))
  m.roughnessNode = mix(mix(float(0.92), tone.mul(-0.16).add(0.34), wet), float(0.96), ms.mul(0.85))
  let nn = normalize(mix(s.xyz, n.add(vec3(tt.x.sub(0.5), 0, tt.y.sub(0.5).negate()).mul(0.9)), ms.mul(0.75))) as N
  if (cv?.normal) nn = normalize(nn.add(cv.normal.mul(ms.mul(-0.6).add(1)))); m.normalNode = worldNormal(nn)
  if (cv?.glow) m.emissiveNode = cv.glow
  return m
}
