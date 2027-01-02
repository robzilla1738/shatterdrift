// Titan's Crest made visible: the land of crest_plan.ts dressed with the nature kit. The same view serves the Proving Ground.
import * as THREE from 'three/webgpu'
import type { MapView, Match, Quality, V3 } from '../core/types'
import type { Engine } from '../render/engine'
import { makeSky } from '../render/sky'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
import { BREAKS, CAMPS, GOALS, SLIDES, STANDS, wellTurn, blocks, broken, cliffs, crestData, cuts, firs, geysers, height, inland, lying, rangeData, ribs, rillAt, rills, stones } from './crest_plan'
import { brink, deep } from './brink'
import { curve } from './land'
import { lean } from '../render/lean'
import { at, gather, join, joinNear, laid, ruin } from './masonry'
import { TEAL, dressing, type Flag } from './dressing'
import { Props } from './props'
import { Spot, Terrain, boneMaterial, fbm2, lerp, makeNature, noise2, pathDist, rng, sstep } from './nature'
const { Fn, attribute, cameraPosition, float, mix, normalize, positionWorld, smoothstep, texture, uniform, uv, varying, vec2, vec3, vec4 } = T
export const SUN_AZ = 0.95
/** How cliffs are broken: planes with deep cracks. */
const HEWN = { map: 'hewn', scale: 0.34 } as const
const PATHS: [number, number][][] = [[[0, 76], [1.5, 62], [-1, 50], [1.5, 40], [-0.5, 28], [0.5, 12], [-0.5, -12], [0.5, -28], [-1.5, -40], [1, -50], [-1.5, -62], [0, -76]], [[0, 41], [-14, 36], [-27, 24], [-38, 19], [-45, 6], [-45, -8], [-45, -22], [-37, -30]], [[0, -41], [14, -36], [27, -24], [38, -19], [45, -6], [45, 8], [45, 22], [37, 30]], [[1, 38], [14, 31], [25, 28], [36, 31]], [[-1, -38], [-14, -31], [-25, -28], [-36, -31]], [[20, -8], [29, -2], [45, 0], [57, -2]], [[-20, 8], [-29, 2], [-45, 0], [-57, 2]]]
const ways = PATHS.map((p) => p.map(([x, z]) => ({ x, z }))), way = (x: number, z: number) => { let d = 99; for (const p of ways) d = Math.min(d, pathDist(x, z, p).d); return d }
const runs = SLIDES.flatMap((p) => [1, -1].map((k) => p.map(([x, z]) => ({ x: x * k, z: z * k })))), run = (x: number, z: number) => { let d = 99; for (const p of runs) d = Math.min(d, pathDist(x, z, p).d); return d }
export async function crestView(e: Engine, scene: THREE.Scene, quality: Quality, practice = false): Promise<MapView> {
  const sky = await makeSky('crest', e.renderer, { quality, az: SUN_AZ }); sky.apply(scene); e.setSky(sky)
  const d = practice ? rangeData() : crestData(), n = await makeNature(quality), root = new THREE.Group(), high = quality === 'high' || quality === 'ultra'; root.name = 'crest'; root.add(n.root)
  // ── ground ──
  const scar = (x: number, z: number) => { let k = 9; for (const b of BREAKS) k = Math.min(k, Math.abs(Math.hypot(x - b.x, z - b.z) - b.r)); return k }
  const paint = (x: number, z: number, p: { grass: number; dirt: number; moss: number; pebble: number; wet: number }) => {
    const w = way(x, z) + (noise2(x * 0.5, z * 0.5) - 0.5) * 1.6, i = inland(x, z), r = rillAt(x, z), s = scar(x, z); let ring = 0
    for (const g of GOALS) if (g.kind !== 'titan') { const q = Math.hypot(x - g.x, z - g.z); if (q < g.r + 2) ring = Math.max(ring, sstep(1.1, 0.35, Math.abs(q - g.r)), g.kind === 'anvil' || g.kind === 'shrine' ? sstep(g.r + 0.6, g.r - 0.8, q) * 0.7 : sstep(1.7, 0.9, q)) } for (const c of CAMPS) ring = Math.max(ring, sstep(4.6, 2.6, Math.hypot(x - c.x, z - c.z)) * 0.75); for (const g of geysers) ring = Math.max(ring, sstep(2.5, 1.3, Math.hypot(x - g.p.x, z - g.p.z)) * 0.8)
    p.dirt = Math.min(1, sstep(1.9, 0.3, w) * sstep(0.44, 0.62, fbm2(x * 0.24, z * 0.24 + 7, 3)) * 0.92 + ring * 0.8 + sstep(0.5, 0.1, s) * (i > 0 ? 0.55 : 0)); p.pebble = sstep(1.0, 0.6, r) * 0.5; p.dirt = Math.max(p.dirt, sstep(1.5, 0.9, r) * 0.6); p.wet = sstep(2.3, 1.3, r)
    const u = sstep(1.75, 0.7, run(x, z) + (noise2(x * 0.9, z * 0.9) - 0.5) * 0.9); p.dirt = Math.max(p.dirt, u * 0.95); ring = Math.max(ring, u * 0.9)
    p.moss = Math.max(sstep(0.6, 0.85, fbm2(x * 0.2 + 40, z * 0.2, 2)) * 0.7, sstep(2.6, 1.2, r)); p.grass = lerp(1, 0.52, sstep(0.45, 0.75, fbm2(x * 0.11 + 20, z * 0.11, 2))) * lerp(1, 0.72, sstep(3, 0.8, w)) * sstep(-0.35, 1.1, i) * (1 - ring) * sstep(0.35, 1.0, s)
  }
  const area = { x: -74, z: -89, w: 148, d: 178 }, hole = (x: number, z: number) => inland(x, z) < -0.25
  n.terrain({ area, height, step: quality === 'low' ? 1 : 0.6, hole, paint, steep: 0.66, cell: (x, z) => broken(x, z) < 0 }, false); n.grass({ height: 0.5 })
  // ── stone ──
  for (const [k, l] of stones) n.rocks(k, l, { solid: false, moss: k.startsWith('scan') ? 0.5 : 0.6 })
  { const bare = new Set([...cliffs.coast, ...cliffs.pits].map((c) => c.spots)); n.face([...bare, ...cliffs.bridges.map((c) => c.spots), ...cliffs.steps.map((c) => c.spots)], { ...HEWN, dress: 0.8, seed: 5, lip: (c) => bare.has(c) }) }
  const skin = n.stone({ moss: 0.8, map: 'hewn', scale: 0.11 }), hang: Spot[] = [], stand: Spot[] = [], rock = (path: { x: number; z: number }[], seed: number) => { const b: (V3 & { yaw: number })[] = [], f: V3[] = [], g = new THREE.Group(); for (const q of brink(path, height, inland, { seed, step: high ? 1.1 : quality === 'low' ? 2.3 : 1.6, hang: b, ledge: f })) { const m = new THREE.Mesh(q, skin); m.receiveShadow = true; m.name = 'brink'; g.add(m) } const r = rng(seed + 5); for (const p of b) if (r() < 0.16) hang.push(new Spot(p.x, p.y, p.z, 1.2 + r() * 1.6, p.yaw, 0, 0, r(), r())); for (const p of f) if (r() < 0.5) stand.push(new Spot(p.x, p.y - 0.1, p.z, 1 + r() * 1.1, r() * 6.28, 0, 0, r(), r())); return g }
  const shore = new THREE.Group(); cliffs.coast.forEach((c, i) => shore.add(rock(c.path, 3 + i))); cliffs.pits.forEach((c, i) => shore.add(rock([...c.path, c.path[0]], 23 + i)))
  if (lean.join > 1) { // weaker machines draw the whole rock at once; the parts of one path share their points
    const one = new THREE.Mesh(join(shore.children.filter((g) => g.children.length).map((g) => { const q = (g.children as THREE.Mesh[]).map((m) => m.geometry), o = new THREE.BufferGeometry(); for (const k in q[0].attributes) o.setAttribute(k, q[0].attributes[k]); o.setIndex(q.flatMap((x) => Array.from(x.index!.array))); return o })), skin); one.receiveShadow = true; one.name = 'brink'; n.root.add(one)
  } else n.root.add(shore)
  n.plant('ivy', hang); n.plant('shrub', stand.filter((_, i) => i % 4 === 0)); n.plant('tuft', stand)
  n.root.add(belly(n.stone({ masks: false, moss: 0.1, map: 'hewn', scale: 0.11 })))
  const V = (l: readonly { x: number; y: number; z: number }[]) => l.map((p) => new THREE.Vector3(p.x, p.y, p.z))
  for (const r of ribs) n.bone(V(r.pts), { r0: r.r0, r1: r.r1, block: r.block, seed: r.seed, moss: 0.74, glyphs: r.signs.map((s) => ({ at: s, len: r.block * 0.66, face: r.face, wide: r.block * 0.5 })), segs: high ? 90 : quality === 'low' ? 32 : 60, sides: high ? 28 : quality === 'low' ? 11 : 20 })
  for (const r of lying) n.bone(V(r.pts), { r0: r.r0, r1: r.r1, block: 2.6, seed: r.seed, moss: 0.8, broken: true, glyphs: [{ at: 1, len: 2, face: { x: 0, y: 1, z: 0.5 }, wide: 1.2 }], sides: quality === 'low' ? 13 : 22 })
  { const g = blocks.map((b) => { n.keepOut(b.x, b.z, 0.9); return laid(ruin(b.w * 2, b.h, b.d * 2, b.seed + 3, high ? 0.42 : 0.55, b.sign), at(b.x, b.y, b.z, b.yaw)) }), mat = boneMaterial(0.66); for (const q of joinNear(g, 52)) { const m = new THREE.Mesh(q, mat); m.name = 'blocks'; m.castShadow = m.receiveShadow = true; n.root.add(m) } }
  for (const s of STANDS) n.keepOut(s.x, s.z, s.s * (s.name === 'shrine' ? 1.5 : 0.7)); for (const g of GOALS) if (g.kind !== 'titan') { n.keepOut(g.x, g.z, g.kind === 'anvil' || g.kind === 'shrine' ? g.r : 1.3); } for (const c of CAMPS) n.keepOut(c.x, c.z, 3.4); for (const g of geysers) n.keepOut(g.p.x, g.p.z, 1.8)
  // ── what grows ──
  const safe = (x: number, z: number) => sstep(0.5, 1.5, inland(x, z)) * sstep(0.5, 1.2, scar(x, z)) * (broken(x, z) < 0 ? 1 : 0) * sstep(1.2, 2.2, rillAt(x, z)), patch = (f: number, o: number, a: number, b: number) => (x: number, z: number) => sstep(a, b, fbm2(x * f + o, z * f - o, 2)) * safe(x, z)
  const near = firs.filter((f) => broken(f.x, f.z) < 0); n.plant('fir', near)
  n.scatter('daisy', patch(0.22, 3, 0.5, 0.64), 1.25, area); n.scatter('buttercup', patch(0.2, 11, 0.55, 0.68), 1.0, area); n.scatter('lupin', patch(0.15, 21, 0.63, 0.69), 0.8, area, { size: [0.85, 1.25] }); n.scatter('heather', patch(0.16, 33, 0.62, 0.7), 0.5, area, { size: [0.9, 1.5] }); n.scatter('bell', patch(0.3, 81, 0.62, 0.7), 0.5, area); n.scatter('herb', patch(0.3, 41, 0.45, 0.7), 1.0, area); n.scatter('seed', patch(0.25, 51, 0.55, 0.72), 0.5, area)
  const wood = (x: number, z: number) => { let k = 0; for (const f of near) { const q = Math.hypot(f.x - x, f.z - z); if (q < 5) k = Math.max(k, sstep(5, 1.5, q)) } return k }; n.scatter('fern', (x, z) => wood(x, z) * safe(x, z), 0.35, area, { size: [0.7, 1.25], gap: 1 }); n.scatter('shrub', (x, z) => safe(x, z) * Math.max(wood(x, z) * 0.35, sstep(4, 1.4, inland(x, z)) * 0.5, patch(0.13, 61, 0.64, 0.72)(x, z)) * sstep(1.5, 3, way(x, z)), 0.16, area, { size: [0.8, 1.7], gap: 1.8 })
  // Thick flower beds where the eye rests: beside the outcrops of both hills, at the gate, round the crest.
  const bed = (k: 'lupin' | 'heather' | 'daisy' | 'shrub' | 'buttercup' | 'fern', l: [number, number, number][], each: number, spread: number) => { const r = rng(k.length * 13 + l.length), out: Spot[] = []; for (const [X, Z, s] of l) for (const q of [1, -1]) for (let i = 0; i < each; i++) { const a = r() * 6.28, w = spread * Math.sqrt(r()), x = X * q + Math.cos(a) * w, z = Z * q + Math.sin(a) * w; if (inland(x, z) > 0.5) out.push(new Spot(x, height(x, z) - 0.01, z, s * (0.8 + r() * 0.4), r() * 6.28, 0, 0, r(), r())) } n.plant(k, out) }
  bed('lupin', [[6.6, 71.2, 1.15], [-4.0, 65.9, 1.1], [12.6, 63, 1.1], [-12.4, 68, 1.0], [12.4, 46.6, 1.1], [-12, 44.5, 1.1], [18.5, 2.2, 1], [-12.6, 33, 1], [-35, 15.4, 1.1], [34, 27, 1.1], [7.6, -3.4, 0.9], [51, 6, 1]], 5, 0.75); bed('heather', [[4.3, 70.3, 1.4], [-7.0, 72.6, 1.3], [-4.8, 52.8, 1.3], [14.8, 47.4, 1.4], [3.9, 37.4, 1.4], [-49, 19.8, 1.4], [43, 28.8, 1.3], [-31.8, 14.6, 1.3], [24.9, 6.2, 1.2]], 4, 0.6); bed('daisy', [[2.4, 69.5, 1.1], [-3.4, 67.2, 1.1], [4.2, 62.8, 1.1], [-2.8, 57.5, 1.1], [-7, 41.6, 1], [5, 33, 1], [-37, 21, 1], [36, 26.5, 1]], 12, 1.9); bed('buttercup', [[-4.6, 70.6, 1.1], [3.4, 65.2, 1.1], [-8.5, 60, 1.1], [7.5, 58.5, 1.1]], 7, 1.5); bed('shrub', [[-9.6, 71.4, 1.2], [9.8, 70.6, 1.3], [-3.5, 68.4, 0.8], [-12.2, 65.8, 1.3], [12.4, 66.6, 1.3], [-17.5, 58.5, 1.6], [17.4, 57.6, 1.5], [14, 43.4, 1.5], [-17.2, 44, 1.6]], 2, 0.9)
  // ── far crags standing in the cloud, with their own firs ──
  const crags = [[-52, 71, -19, 2.6], [47, 72, -24, 3.1], [-78, 50, -22, 3.3], [92, 46, -26, 4], [-96, -12, -24, 4.2], [104, -30, -25, 4.4], [60, -66, -21, 3.2], [-50, -76, -25, 3.4], [-8, 118, -26, 3.8], [12, -122, -26, 4]] as const
  n.rocks('crag0', crags.filter((_, i) => i % 2 === 0).map(([x, z, y, s], i) => new Spot(x, y - s * 2, z, s * 1.25, i * 2.1)), { solid: false, moss: 0.75 }); n.rocks('crag1', crags.filter((_, i) => i % 2).map(([x, z, y, s], i) => new Spot(x, y - s * 2, z, s * 1.35, i * 1.3)), { solid: false, moss: 0.75 })
  { const r = rng(9), l: Spot[] = []; for (const [x, z, y, s] of crags) for (let i = 0; i < 9; i++) { const a = r() * 6.28, q = s * 2.4 * Math.sqrt(r()); l.push(new Spot(x + Math.cos(a) * q, y + 1.2 - q * 0.45 + s * 0.6, z + Math.sin(a) * q, 0.5 + r() * 0.5, a, 0, 0, r(), r())) } n.plant('fir', l) }
  // ── ivy that hangs from the ribs, and the sleeper beyond the western cloud ──
  { const r = rng(61), l: Spot[] = [], a = new THREE.Vector3(), t = new THREE.Vector3(); for (const b of ribs) { const c = new THREE.CatmullRomCurve3(V(b.pts)), L = c.getLength(); for (let i = 0; i < 46; i++) { const k = (8 + r() * (L - 14)) / L; c.getPointAt(k, a); c.getTangentAt(k, t); const R = (b.r0 + (b.r1 - b.r0) * k ** 1.15) * 0.97, ux = Math.hypot(t.x, t.z) || 1, sx = t.x / ux, sz = t.z / ux, side = (r() - 0.5) * 1.5, under = Math.cos(side), dx = (sx * under - sz * Math.sin(side)) * R, dz = (sz * under + sx * Math.sin(side)) * R; l.push(new Spot(a.x + dx, a.y - (ux * under) * R * 0.55, a.z + dz, 0.9 + r() * 1.1, Math.atan2(dx, dz), 0, 0, r(), r())) } } n.plant('ivy', l) }
  const eyes = sleeper(); n.rocks('titan', [new Spot(TITAN.x, TITAN.y, TITAN.z, TITAN.s, TITAN.yaw)], { solid: false, moss: 0.6, full: true }); n.root.add(eyes.mesh)
  // ── water over the edge, air ──
  n.root.add(falls()); if (quality !== 'low') { n.motes('petal', 80, { box: 30, high: 6 }); n.motes('leaf', 36, { box: 30, high: 6 }) } n.motes('pollen', 120); n.birds(16, { x: -60, y: 30, z: -110 }, 60); if (quality !== 'low') n.birds(12, { x: 80, y: 26, z: 60 }, 46)
  n.mist((x, z) => sstep(6, -4, inland(x, z)) * sstep(-14, -3, inland(x, z)) * 0.7, 0.0035, { x: -84, z: -98, w: 168, d: 196 }, { size: [14, 26], strength: 0.22 })
  // Pennants to steer by: teal ones where a slide begins (by the gates only on the outer side, out of the title picture), violet ones behind each camp.
  const flags: Flag[] = [], violet = new THREE.Color(0.62, 0.16, 0.95); runs.forEach((p, i) => { const a = p[0], b = p[1], yaw = Math.atan2(b.x - a.x, b.z - a.z), c = Math.cos(yaw), q = Math.sin(yaw); for (const k of i < 2 ? [-1, 1] : [1]) flags.push({ x: a.x + c * 2.6 * k, z: a.z - q * 2.6 * k, yaw, h: 3.4, c: TEAL }) }); for (const c of CAMPS) for (const k of [-1, 1]) { const q = Math.sin(c.yaw), w = Math.cos(c.yaw); flags.push({ x: c.x - q * 4.4 + w * 2.3 * k, z: c.z - w * 4.4 - q * 2.3 * k, yaw: c.yaw, h: 4.2, c: violet }) }
  const marks = dressing(d, height, { moss: 0.5, props: practice ? undefined : await Props.load(), turn: wellTurn, flags: practice ? [] : flags }); root.add(marks.root)
  // ── three pieces that fall, on both sides at once ──
  const pieces = BREAKS.map((b, k) => {
    const g = new THREE.Group(), A = { x: Math.floor((b.x - b.r - 1 - area.x) / n.land.step) * n.land.step + area.x, z: Math.floor((b.z - b.r - 1 - area.z) / n.land.step) * n.land.step + area.z, w: Math.ceil((b.r * 2 + 2) / n.land.step) * n.land.step, d: Math.ceil((b.r * 2 + 2) / n.land.step) * n.land.step }
    const t = new Terrain({ area: A, height, step: n.land.step, hole, paint, steep: 0.66, cell: (x, z) => broken(x, z) === k }); g.add(t.root, n.face([cliffs.falling[k].spots], { ...HEWN, dress: 0.5, kinds: 2, seed: 20 + k, lip: true, alone: true }), rock(cliffs.falling[k].path, 40 + k)); const small: THREE.Object3D[] = [], own = (o: { root: THREE.Object3D }) => { small.push(o.root); g.add(o.root) }, r = rng(50 + k), l: Spot[] = [], f: Spot[] = []
    for (let i = 0; i < 46; i++) { const a = r() * 6.28, q = b.r * Math.sqrt(r()), x = b.x + Math.cos(a) * q, z = b.z + Math.sin(a) * q; if (inland(x, z) < 1 || q > b.r - 0.8) continue; const s = new Spot(x, height(x, z) - 0.02, z, 0.8 + r() * 0.5, r() * 6, 0, 0, r(), r()); if (i % 8 === 0 && inland(x, z) > 1.8) f.push(new Spot(x, s.y - 0.1, z, 0.55 + r() * 0.3, s.yaw, 0, 0, s.r, s.tint)); else l.push(s) }
    if (quality === 'low') own(n.sprig('daisy', l.filter((_, i) => i % 3 < 2))); else { own(n.sprig('lupin', l.filter((_, i) => i % 3 === 0))); own(n.sprig('daisy', l.filter((_, i) => i % 3 === 1))) } own(n.sprig('tuft', l)); if (f.length) g.add(n.sprig('fir', f).root); n.root.add(g)
    const s = n.face([cliffs.scars[k].spots], { ...HEWN, dress: 0, kinds: 2, seed: 30 + k, alone: true }); s.visible = false; const c = crack(cuts[k]); n.root.add(c.mesh)
    return { b, g, small, scar: s, crack: c, down: false, mid: new THREE.Vector3(b.x * 0.86, height(b.x * 0.8, b.z * 0.8) - 4, b.z * 0.86), axis: new THREE.Vector3(b.z, 0, -b.x).normalize(), terrain: t }
  })
  n.begin(); gather(root, pieces.flatMap((p) => [p.g, p.scar, p.crack.mesh]))
  const M = new THREE.Matrix4(), M2 = new THREE.Matrix4(), cam = new THREE.PerspectiveCamera()
  /** 0 whole, rising through the warning to 1 as it lets go; then seconds of falling. */
  const fell = (m: Match) => { const clock = m.phase === 'over' || m.phase === 'overtime' ? -1e3 : m.clock; for (const p of pieces) {
    const t = p.b.at - clock, warn = sstep(-26, -1, t), shake = t > -9 && t < 0.4 ? 0.02 + 0.05 * sstep(-9, 0, t) : 0; p.crack.u.value = t > 60 ? 0 : warn * sstep(6, 1, t); p.crack.mesh.visible = warn > 0.01 && t < 6; p.scar.visible = t > -1; p.g.visible = t < 7
    if (!p.g.visible) continue; if (t > 0 && !p.down) { p.down = true; bare(p.b); e.sky?.sun.redraw() } if (t <= 0 && p.down) p.down = false
    if (t < -9) { if (!p.g.matrixAutoUpdate && p.g.matrix.elements[13] !== 0) { p.g.matrix.identity(); p.g.matrixWorldNeedsUpdate = true } continue }
    const f = Math.max(0, t), drop = 0.5 * 15 * f * f * Math.min(1, 0.35 + f * 0.5), j = shake; p.g.matrixAutoUpdate = false; M.makeTranslation(-p.mid.x, -p.mid.y, -p.mid.z); M2.makeRotationAxis(p.axis, -0.16 * f * f * Math.min(1, f) - (t > -3 ? 0.006 * sstep(-3, 0, t) : 0)); M.premultiply(M2); M2.makeTranslation(p.mid.x + Math.sin(m.t * 61) * j + p.b.x * 0.008 * f * f, p.mid.y - drop + Math.sin(m.t * 73 + 1) * j, p.mid.z + Math.cos(m.t * 67) * j + p.b.z * 0.008 * f * f); p.g.matrix.copy(M.premultiply(M2)); p.g.matrixWorldNeedsUpdate = true
  } }
  /** The sward of a fallen piece goes with it. */
  const bare = (b: { x: number; z: number; r: number }) => { const L = n.land, F = L.field.image.data as unknown as Uint16Array; for (let j = 0; j < L.nz; j++) for (let i = 0; i < L.nx; i++) { const x = L.area.x + i * L.step, z = L.area.z + j * L.step; if (Math.hypot(x - b.x, z - b.z) < b.r + 0.4) F[(j * L.nx + i) * 4 + 3] = 0 } L.field.needsUpdate = true }
  return {
    root, update(t, dt, eye, m, view) { sky.follow(m, dt); if (m) fell(m); for (const p of pieces) { const on = Math.hypot(p.b.x - eye.x, p.b.z - eye.z) < p.b.r + 34; for (const o of p.small) o.visible = on } // their flowers are too small to miss from afar
      marks.update(t, dt, m, eye); eyes.u.value += ((m?.f.some((f) => f.kind === 'titan' && f.stance !== 'dead' && f.hp > 0 && m.goals.some((g) => g.kind === 'titan' && g.open)) ? 1 : 0) - eyes.u.value) * Math.min(1, dt * 0.8); const c = view ?? e.camera; if (c) n.update(c, t, dt); else { cam.position.set(eye.x, eye.y, eye.z); n.update(cam, t, dt) } },
    dispose() { n.dispose(); marks.dispose(); sky.dispose(); for (const p of pieces) { p.terrain.dispose(); p.crack.mesh.geometry.dispose() } root.removeFromParent() },
  }
}
/** The underside of the headland, for those who have been thrown off it and look back. */
function belly(mat: THREE.Material) {
  const w = 3.5, nx = 43, nz = 52, P: number[] = [], ix: number[] = [], ok: boolean[] = []; for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -75 + i * w, z = -91 + j * w, k = inland(x, z), cut = Math.min(...BREAKS.map((b) => Math.hypot(x - b.x, z - b.z) - b.r)); ok.push(k > 3.2 && cut > 3.2); P.push(x + (noise2(x, z) - 0.5) * 1.6, -3 - deep(x, z) * (0.9 - 0.5 * sstep(13, 26, k)) * sstep(3, 14, Math.min(k, cut)) - Math.abs(fbm2(x * 0.09, z * 0.09, 3) - 0.5) * 8 * sstep(9, 18, k), z + (noise2(z, x) - 0.5) * 1.6) }
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1; if (ok[a] && ok[b] && ok[c] && ok[e]) ix.push(a, b, e, a, e, c) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.name = 'belly'; return m
}
/** The great sleeper lies far out in the cloud; only its eyes ever stir, when its lesser kin wakes on the crest. */
const TITAN = { x: -92, y: -30, z: -176, s: 30, yaw: 0.48 }
function sleeper() {
  const g = new THREE.BufferGeometry(), P: number[] = [], U: number[] = [], ix: number[] = [], M = new THREE.Matrix4().compose(new THREE.Vector3(TITAN.x, TITAN.y, TITAN.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, TITAN.yaw, 0)), new THREE.Vector3().setScalar(TITAN.s)), v = new THREE.Vector3()
  for (const e of EYES) { const b = P.length / 3; for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(e[0] + i * 0.24, e[1] + j * 0.075 + i * e[3], e[2] + 0.07).applyMatrix4(M); P.push(v.x, v.y, v.z); U.push(i, j) } ix.push(b, b + 1, b + 2, b, b + 2, b + 3) }
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setIndex(ix); const u = uniform(0) as N, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), q = uv() as N; m.name = 'eyes'
  m.colorNode = vec4(vec3(1.5, 0.95, 0.3).mul(smoothstep(1, 0.1, q.x.abs()).mul(smoothstep(1, 0, q.y.abs()).pow(3)).mul(3)).mul(u), 1); const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; return { mesh, u }
}
/** In the sculpt's own space: middle of each lid, and the tilt of the head. */
const EYES = [[-0.261, 1.585, 0.88, -0.024], [0.276, 1.532, 0.88, -0.024]]
/** A jagged dark line opening along a path, with a cold light deep in it. */
function crack(l: { x: number; z: number }[]) {
  const p = curve(l.map((q) => ({ x: q.x, y: 0, z: q.z })), 0.5), P: number[] = [], U: number[] = [], ix: number[] = []; p.forEach((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, j = (noise2(i * 0.7, l[0].x) - 0.5) * 0.7; for (const e of [-1, 0, 1]) { const x = q.x + nx * (j + e * 0.85), z = q.z + nz * (j + e * 0.85); P.push(x, height(x, z) + 0.05, z); U.push(i * 0.5, e) } if (i) { const k = i * 3; ix.push(k - 3, k - 2, k, k, k - 2, k + 1, k - 2, k - 1, k + 1, k + 1, k - 1, k + 2) } })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(U), 2)); g.setIndex(ix); const u = uniform(0) as N, m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, polygonOffset: true, polygonOffsetFactor: -2 }); m.name = 'crack'
  const q = uv() as N, rough = (texture(air.noise, vec2(q.x.mul(0.31), q.y.mul(0.22).add(0.7))) as N).toVar(), w = (texture(air.noise, vec2(q.x.mul(0.06), 0.3)) as N).a.mul(0.5).add(0.12).add(rough.g.sub(0.5).mul(0.75)).max(0.04).mul(u), v = q.y.abs(); m.colorNode = Fn(() => { const a = smoothstep(w, w.mul(0.8), v), deep = smoothstep(w.mul(0.42), 0, v).mul(u).mul(smoothstep(0.35, 0.7, rough.a)); return vec4(mix(vec3(0.012, 0.01, 0.012), vec3(0.25, 1.1, 0.85), deep.mul(0.8)), a.mul(smoothstep(0, 0.08, u))) })() as N
  const mesh = new THREE.Mesh(g, m); mesh.visible = false; mesh.renderOrder = 1; return { mesh, u }
}
/** Springs that run a few steps through the grass and then go over the edge. */
function falls() {
  const root = new THREE.Group(), P: number[] = [], U: number[] = [], ix: number[] = []
  rills.forEach((r, ri) => {
    const lip = r.p[r.p.length - 1], b = r.p[r.p.length - 2], dl = Math.hypot(lip.x - b.x, lip.z - b.z), dx = (lip.x - b.x) / dl, dz = (lip.z - b.z) / dl, c = curve(r.p.map((p) => ({ x: p.x, y: height(p.x, p.z) + 0.1, z: p.z })), 0.5), y0 = height(b.x, b.z) + 0.06; for (const p of c) if (inland(p.x, p.z) < 0.6) p.y = y0
    const path = [...c.filter((p) => inland(p.x, p.z) > -0.55)], e = path[path.length - 1]; for (let k = 1; k < 30; k++) { const s = (k / 29) ** 1.3 * r.deep, h = Math.sqrt(s) * 0.52; path.push({ x: e.x + dx * (0.35 + h), y: e.y - s, z: e.z + dz * (0.35 + h) }) }
    for (const sheet of [0, 1]) { const at0 = P.length / 3; let run = ri * 3.7 + sheet * 9; path.forEach((p, i) => { if (i) run += Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y, p.z - path[i - 1].z); const a = path[Math.max(0, i - 1)], q = path[Math.min(path.length - 1, i + 1)], L = Math.hypot(q.x - a.x, q.z - a.z) || 1, over = Math.max(0, e.y - p.y), w = (r.w * (i < 3 ? 0.3 + i * 0.2 : 0.95) + Math.min(1.1, over * 0.075)) * (sheet ? 0.62 : 1), out = sheet * 0.14 * Math.min(1, over); for (let s = 0; s <= 6; s++) { const t = s / 3 - 1, x = p.x - ((q.z - a.z) / L) * t * w + dx * (out + (1 - t * t) * 0.3 * Math.min(1, over)), z = p.z + ((q.x - a.x) / L) * t * w + dz * (out + (1 - t * t) * 0.3 * Math.min(1, over)); P.push(x, p.y + sheet * 0.012, z); U.push(t, run, over, over / r.deep) } if (i) for (let s = 0; s < 6; s++) { const k = at0 + (i - 1) * 7 + s; ix.push(k, k + 1, k + 7, k + 1, k + 8, k + 7) } }) }
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('wa', new THREE.BufferAttribute(new Float32Array(U), 4)); g.setIndex(ix); g.computeVertexNormals(); const m = new THREE.MeshStandardNodeMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.12 }); m.name = 'falls'; const a = varying(attribute('wa', 'vec4')) as N
  const o = Fn(() => { const fall = smoothstep(0.05, 1.6, a.z), v = a.y.sub(air.time.mul(mix(float(0.9), float(5.2), fall))), n1 = (texture(air.noise, vec2(a.x.mul(0.34), v.mul(mix(float(0.16), float(0.055), fall)))) as N).g, n2 = (texture(air.noise, vec2(a.x.mul(0.95).add(0.4), v.mul(mix(float(0.3), float(0.085), fall)))) as N).a, edge = smoothstep(1, 0.55, a.x.abs().add(n1.sub(0.5).mul(0.9).mul(fall.mul(0.8).add(0.3)))), white = smoothstep(0.42, 0.72, n1.mul(0.55).add(n2.mul(0.5))).mul(fall.mul(0.9).add(0.14)).add(smoothstep(0.0, 0.25, a.z).mul(smoothstep(0.8, 0.2, a.z)).mul(0.35)); const look = normalize(cameraPosition.sub(positionWorld)), sheen = float(1).sub(look.y.abs()).pow(3), c = mix(mix(vec3(0.03, 0.115, 0.125), vec3(0.30, 0.47, 0.66), sheen.mul(0.75).add(n2.sub(0.5).mul(0.4)).clamp(0, 1)), vec3(0.86, 0.93, 0.96), white.clamp(0, 1)); return vec4(c, edge.mul(mix(float(0.84), white.mul(0.75).add(0.16), fall)).mul(smoothstep(1, 0.55, a.w))) })().toVar() as N
  m.colorNode = o; const mesh = new THREE.Mesh(g, m); mesh.renderOrder = 3; mesh.receiveShadow = true; mesh.name = 'falls'; root.add(mesh); return root
}
