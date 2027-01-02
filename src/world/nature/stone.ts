import * as THREE from 'three/webgpu'
import { T, type N } from '../../render/tsl'
import { air, cloudLight, copy, maps, meadow, pal, poolLight, place, placeDir, turf, worldNormal, type Surf } from './kit'
const { Fn, abs, attribute, float, mix, max, normalGeometry, normalLocal, normalWorldGeometry, positionGeometry, positionLocal, positionWorld, modelWorldMatrix, smoothstep, sign, texture, vec2, vec3, vec4, varying, normalize, pow } = T
export const fine = { triplanar: true }
/** Normal (xyz, world) and tone (w) of a surface map wrapped from three sides. `n` is the smooth world normal. */
export function wrap(map: Surf, p: N, n: N, scale: number, bump = 1, sharp = 5): N {
  const q = p.mul(scale).toVar(), m = maps[map]
  const side = (uv: N) => texture(m, uv) as N
  if (!fine.triplanar) { const a = abs(n), top = a.y.greaterThan(max(a.x, a.z)), x = a.x.greaterThan(a.z), uv = top.select(q.xz, x.select(vec2(q.z, q.y.negate()), vec2(q.x, q.y.negate()))), s = side(uv).toVar(); if (map !== 'hewn') return vec4(n, s.z); const d = s.xy.mul(2).sub(1).mul(bump), o = top.select(vec3(d.x, 0, d.y.negate()), x.select(vec3(0, d.y, d.x), vec3(d.x, d.y, 0))) as N; return vec4(normalize(n.add(o)), s.z) }
  const w0 = pow(abs(n), vec3(sharp)), w = w0.div(w0.x.add(w0.y).add(w0.z)).toVar()
  const X = side(vec2(q.z.add(0.31), q.y.negate())).toVar(), Y = side(q.xz).toVar(), Z = side(vec2(q.x.add(0.67), q.y.negate())).toVar(), d = (s: N) => s.xy.mul(2).sub(1).mul(bump)
  const dx = d(X), dy = d(Y), dz = d(Z), off = vec3(0, dx.y, dx.x).mul(w.x).add(vec3(dy.x, 0, dy.y.negate()).mul(w.y)).add(vec3(dz.x, dz.y, 0).mul(w.z))
  return vec4(normalize(n.add(off)), X.z.mul(w.x).add(Y.z.mul(w.y)).add(Z.z.mul(w.z)))
}
export type StoneOpts = { copies?: boolean; map?: Surf; /** 0 bare, 1 as in a damp wood. */ moss?: number; /** Always wet, as by a stream. */ wet?: number; /** Texture repeats per metre. */ scale?: number; /** Masks in the vertex colour (the stone kit has them). */ masks?: boolean; lift?: number; /** 0 raw rock, 1 worn smooth by hands and weather. */ calm?: number; /** Extra shaping of colour or normal: gets world place, normal, tone; returns (colour factor, depth). */ carve?: (p: N, n: N) => { dark: N; normal?: N; glow?: N } }
const sm = (p: N): N => (texture(air.noise, p.xz.mul(0.35)) as N).g
/** The one stone of this world: warm grey, dark cracks, pale worn edges, moss wherever it faces the sky. */
export function stoneMaterial(o: StoneOpts = {}) {
  const m = new THREE.MeshStandardNodeMaterial({ metalness: 0 }); m.name = 'stone'
  const moss = o.moss ?? 0.6, sc = o.scale ?? 0.42, raw = 1 - (o.calm ?? 0) * 0.72
  let n: N, p: N = positionWorld
  if (o.copies) { m.positionNode = place(positionGeometry); p = varying(place(positionGeometry)); n = varying(placeDir(normalGeometry)) } else n = normalWorldGeometry
  n = normalize(n).toVar(); const vc = (o.masks === false ? vec3(1, 0, 0) : varying(attribute('color', 'vec3'))) as N
  const hewn = o.map === 'hewn' // broken planes: cracks are dark and deep, edges worn bright
  const s = wrap(o.map ?? 'rock', p, n, sc, hewn ? 1.15 : 0.95 + (o.wet ?? 0) * 0.9).toVar(), big = (texture(air.noise, p.xz.mul(0.045).add(p.y.mul(0.031))) as N).toVar(), big2 = (texture(air.noise, vec2(p.x.add(p.z), p.y).mul(0.11)) as N).toVar(), cv = o.carve?.(p, n)
  const side = vec2(p.x.add(p.z).mul(0.78), p.y.negate()), duo = (k: Surf, f: number): N => mix(texture(maps[k], side.mul(f)), texture(maps[k], p.xz.mul(f)), smoothstep(0.45, 0.75, n.y)), det = duo('face', hewn ? 0.62 : 1.35).toVar()
  const broad = hewn ? (texture(maps.hewn, vec2(p.x.add(p.z).mul(0.8), p.y.negate()).mul(0.041).add(big.xy.mul(0.05))) as N).z : (texture(maps.rock, vec2(p.x.add(p.z).mul(0.8), p.y.negate()).mul(0.13)) as N).z
  // From afar a face is its great planes; the small ones would only chequer it.
  const fine1 = hewn ? smoothstep(85, 16, T.length(T.cameraPosition.sub(p))).mul(0.75).add(0.25).toVar() : float(1)
  let tone = s.w.sub(0.5).mul((hewn ? 1.0 : 0.72 + (o.wet ?? 0) * 0.35) * raw).add(det.z.sub(0.5).mul((hewn ? 0.52 : 0.34) * raw).mul(fine1)).add(broad.sub(0.5).mul(hewn ? 0.9 : 0.5)).add(0.42).add(big2.g.sub(0.5).mul(0.25)).add(vc.y.mul(0.22)).sub(vc.z.mul(0.3)).add((o.lift ?? 0) + 0.02)
  if (cv) tone = tone.sub(cv.dark.mul(0.4))
  tone = tone.clamp(0, 1).toVar()
  const wet = float(o.wet ?? 0).max(pal.wet).toVar()
  const streak = smoothstep(0.52, 0.8, (texture(air.noise, vec2(p.x.add(p.z).mul(0.13), p.y.mul(0.012))) as N).b).mul(smoothstep(0.75, 0.3, n.y))
  let rock = mix(pal.rockLo, pal.rockHi, smoothstep(0.02, 1.02, tone)) as N
  rock = mix(rock, pal.rockTint.mul(tone.mul(1.25).add(0.25)), smoothstep(0.42, 0.75, big.g).mul(0.55)).mul(streak.mul(-0.3).add(1))
  // Moss lies on what faces up, creeps down cracks, and is soft.
  const tt = duo('turf', 1.7).toVar(), ms = smoothstep(0.58, 0.72, n.y.mul(0.62).add(big.b.mul(0.42)).add(s.w.oneMinus().mul(0.16)).add(tt.z.sub(0.5).mul(0.14)).add(vc.z.mul(0.22)).sub(vc.y.mul(0.22)).add((moss - 0.6) * 0.75)).mul(moss > 0 ? 1 : 0).toVar()
  const mossCol = mix(pal.moss.mul(0.4), mix(pal.mossHi, turf(p.xz, 0.6, meadow(p.xz)), 0.4), smoothstep(0.15, 1.05, tt.z.mul(0.7).add(sm(p).mul(0.4))))
  const ao = vc.x.mul(0.75).add(0.25)
  let c = mix(rock.mul(mix(float(1), float(0.4), wet)), mossCol, ms).mul(ao.mul(0.55).add(0.45)) as N
  if (cv) c = c.mul(cv.dark.mul(-0.5).add(1))
  const crack = hewn ? smoothstep(0.34, 0.08, s.w).mul(ms.mul(-0.7).add(1)).toVar() : null; if (crack) c = c.mul(crack.mul(-0.6 * raw).add(1))
  m.colorNode = c; m.aoNode = ao.mul(smoothstep(0, 0.35, tone).mul(0.5).add(0.5))
  m.roughnessNode = mix(mix(float(0.92), hewn ? det.z.oneMinus().mul(0.26).add(big2.b.mul(0.22)).add(0.17).add(crack!.mul(0.5)) : tone.mul(-0.16).add(0.34), wet), float(0.96), ms.mul(0.85))
  let nn = normalize(mix(mix(n, s.xyz, hewn ? fine1.mul(0.6).add(0.4).mul(raw) : raw).add(vec3(det.x.sub(0.5), det.y.sub(0.5), det.x.sub(0.5)).mul(0.5 * raw).mul(fine1)), n.add(vec3(tt.x.sub(0.5), 0, tt.y.sub(0.5).negate()).mul(0.9)), ms.mul(0.75))) as N
  if (cv?.normal) nn = normalize(nn.add(cv.normal.mul(ms.mul(-0.6).add(1)))); m.normalNode = worldNormal(nn)
  let near = c.mul(poolLight(p)).mul(hewn ? 0.34 : 1) as N
  // Wet faces leaning between eye and moon shine pale, in flakes.
  if (hewn) { const half = normalize(normalize(T.cameraPosition.sub(p)).add(air.sunDir)), sh = nn.dot(half).max(0).pow(18).mul(smoothstep(0.38, 0.72, det.z.mul(0.6).add(s.w.mul(0.5)))).mul(crack!.oneMinus()).mul(ms.mul(-0.85).add(1)).mul(ao) as N; near = near.add(air.sunColor.mul(sh).mul(wet).mul(0.055)) }
   m.emissiveNode = cv?.glow ? near.add(cv.glow) : near
  return m
}
