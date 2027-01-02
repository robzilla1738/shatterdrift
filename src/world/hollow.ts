// Moonhollow as it is seen: a ravine under a broken moon, two stone hands holding a star over the gulf. hollow_land.ts has its shape and rules.
import * as THREE from 'three/webgpu'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { MapView, Match, Quality, V3 } from '../core/types'
import type { Engine } from '../render/engine'
import { air } from '../render/air'
import { makeSky } from '../render/sky'
import { paintPools, type Pool } from './nature/kit'
import { makeNature, fbm2, lerp, loadStones, noise2, pal, pathDist, rng, sstep, Spot } from './nature/index'
import { cliffSpots } from './nature/chance'
import { mistCards } from './nature/drift'
import { dressing } from './dressing'
import { gather, join } from './masonry'
import { lean } from '../render/lean'
import { Props } from './props'
import { crystalMaterial, makeFalls, type Fall, makeStar, mirrored, wallMaterial, wallSheet, type Carving, rootBundle, rootMaterial, wallRoots, still } from './hollow_parts'
import { stoneMaterial } from './nature/stone'
import { CRYSTAL, GOALS, CAMPS, HANDS, PIECES, ROOTS, ROOT_R, SLABS, SPAWNS, STACKS, STONES, firm, ground, hollowData, landY, lips, loose, room, spotOf, stream, turfY } from './hollow_land'

const hyp = Math.hypot, NEAR = { x: -58, z: -58, w: 116, d: 114 }
/** Carvings to steer by: the moon in the west, the tree in the east, hands over either shrine, two sleeping titans in the south. Heights over the turf. */
const CARVINGS: Carving[] = [{ x: -47, z: 5, y: 7.2, r: 6, k: 0 }, { x: 47, z: 5, y: 7.2, r: 6, k: 1 }, { x: -46, z: -15, y: 7.4, r: 5.2, k: 3 }, { x: 46, z: -15, y: 7.4, r: 5.2, k: 3 }, { x: -13, z: 45, y: 7, r: 5.8, k: 2 }, { x: 13, z: 45, y: 7, r: 5.8, k: 2 }]
// ---------- the ravine beyond the fight ----------
/** Walls of the whole ravine, past the arena too: wide in the middle, shut in the far north. */
const ravine = (x: number, z: number) => { const t = sstep(-36, -56, z); if (t <= 0) return room(x, z); const a = Math.abs(x), w = 46 + 15 * sstep(-48, -78, z) - 12 * sstep(-92, -120, z) + (noise2(x * 0.02 + 5, z * 0.05 + (x < 0 ? 40 : 3)) - 0.5) * 22, far = Math.min(w - a, z + 128 + (noise2(x * 0.035 + 2, 7) - 0.5) * 26) + (fbm2(x * 0.11, z * 0.11, 2) - 0.5) * 7; return lerp(room(x, z), far, t) }
/** How high the walls stand: great shelves, tallest in the west. */
const rim = (x: number, z: number) => { const b = fbm2(x * 0.021 + 8, z * 0.021, 2), w = sstep(10, 46, -x) * sstep(24, -8, z), s = 13 + b * 13 + w * 15 + sstep(8, 46, x) * sstep(20, -20, z) * 4 - sstep(-70, -120, z) * 9 * (1 - w * 0.6), st = 5.5, q = s / st, i = Math.floor(q); return (i + sstep(0.35, 0.65, q - i)) * st + (fbm2(x * 0.08, z * 0.08, 2) - 0.5) * 2.4 }
const seen = (x: number, z: number) => {
  let d = ground(x, z), j = -9; for (const p of PIECES) j = Math.max(j, loose(p, x, z)); if (j > -3) d = Math.max(firm(x, z), -9) + 0.65; const w = ravine(x, z)
  let h = z > -56 ? turfY(x, z) : 0; if (z < -42) d = Math.min(d, firm(x, z)); if (d < 0.1) h -= 30 * sstep(0.1, -2, d); if (w < -0.3) h = lerp(h, rim(x, z) + Math.min(-w, 40) * 0.16, sstep(-0.3, -2.2, w)); return h
}
/** How the ravine's stone is broken (see `hewn.webp`). */
const HEWN = { map: 'hewn', scale: 0.36 } as const
const night = () => {
  const k: [keyof typeof pal, number, number, number][] = [['root', 0.008, 0.019, 0.009], ['leaf', 0.036, 0.084, 0.028], ['tip', 0.135, 0.232, 0.092], ['dry', 0.150, 0.172, 0.090], ['lush', 0.026, 0.086, 0.034], ['moss', 0.034, 0.060, 0.018], ['mossHi', 0.092, 0.140, 0.042], ['rockLo', 0.018, 0.020, 0.024], ['rockHi', 0.300, 0.316, 0.340], ['rockTint', 0.125, 0.135, 0.145], ['dirtLo', 0.030, 0.028, 0.026], ['dirtHi', 0.100, 0.096, 0.084], ['fir', 0.62, 0.80, 0.62], ['frond', 0.32, 0.50, 0.36], ['carved', 0.62, 0.66, 0.66]], was = k.map(([n]) => pal[n].value.clone()), glow = pal.glow.value, sheen = pal.sheen.value, fill = pal.firFill.value
  for (const [n, r, g, b] of k) pal[n].value.setRGB(r, g, b); pal.glow.value = 1; pal.sheen.value = 0.14; pal.firFill.value = 0.5; return () => { k.forEach(([n], i) => pal[n].value.copy(was[i])); pal.glow.value = glow; pal.sheen.value = sheen; pal.firFill.value = fill }
}

export async function hollowView(e: Engine, scene: THREE.Scene, quality: Quality): Promise<MapView> {
  const [n, sky] = await Promise.all([makeNature(quality), makeSky('hollow', e.renderer, { quality })]), back = night(), data = hollowData(), root = new THREE.Group(), base = import.meta.env.BASE_URL; root.name = 'moonhollow'; root.add(n.root)
  sky.apply(scene); e.setSky(sky); await Promise.all([loadStones(base + 'world/hand.glb'), loadStones(base + 'world/crystal.glb')]); mirrored('hand', 'hand_r')
  n.q = { ...n.q, rockNear: n.q.rockNear * 0.7 }; const rich = quality === 'low' ? 0.5 : quality === 'medium' ? 0.75 : 1, path = [{ x: 0, z: -11 }, { x: -1.6, z: -17 }, { x: 0.8, z: -23 }, { x: -0.3, z: -30 }, { x: 0, z: -36 }]
  const land = n.terrain({ area: NEAR, height: seen, step: quality === 'low' ? 1 : 0.5, steep: 0.7, rock: 'hewn', hole: (x, z) => firm(x, z) < -2.6 && ravine(x, z) > 2.6, paint: (x, z, p) => {
    stream.paint(x, z, p); const d = firm(x, z), w = ravine(x, z); p.moss = Math.max(p.moss, sstep(0.5, 0.75, fbm2(x * 0.2 + 40, z * 0.2, 2)) * 0.8, sstep(9, 3, hyp(x, z + 38)) * 0.6); p.grass *= sstep(0.25, 1.4, d)
    p.dirt = Math.max(p.dirt, sstep(1.5, 0.5, pathDist(x, z, path).d + (noise2(x * 0.7, z * 0.7) - 0.5) * 1.1) * 0.95); for (const g of GOALS) if (g.kind !== 'titan') { const q = hyp(x - g.x, z - g.z); p.grass *= 1 - 0.4 * sstep(g.r + 0.9, g.r - 0.2, q); p.dirt = Math.max(p.dirt, sstep(g.r + 0.4, g.r - 1.6, q + (noise2(x * 0.6, z * 0.6) - 0.5) * 2.2) * 0.45) } if (w < 2) p.dirt = Math.max(p.dirt, sstep(2.5, 0, w) * 0.35)
  } }, false)
  const FAR = { x: -170, z: -210, w: 340, d: 290 }; n.terrain({ area: FAR, height: seen, step: 2.5, steep: 0.72, rock: 'hewn', far: true, hole: (x, z) => (x > NEAR.x + 1 && x < NEAR.x + NEAR.w - 3 && z > NEAR.z + 1 && z < NEAR.z + NEAR.d - 3) || (ravine(x, z) > 6 && z > -140) }, false)

  // Rock: lips of the gulf, walls of the ravine, and the great far faces.
  const wallsN = lips((x, z) => -ravine(x, z), 0.9, { x: -58, z: -46, w: 116, d: 102 }, 1), gulf = lips(firm, -0.15, { x: -50, z: -50, w: 100, d: 82 }, 1).map((l) => l.filter((p) => ravine(p.x, p.z) > -1.5)).filter((l) => l.length > 3)
  const back0 = lips((x, z) => -ravine(x, z), 1.5, { x: -110, z: -165, w: 220, d: 125 }, 2.5).map((l) => l.filter((p) => p.z < -42)).filter((l) => l.length > 3)
  const near = [...gulf.map((l) => cliffSpots(l, { depth: 10.5, size: 1.22, shelves: 0.62 }, (x, z) => turfY(x, z) + 0.03)), ...STACKS.map((s) => cliffSpots(Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * -6.2832; return { x: s.x + Math.cos(a) * s.r * 0.55, z: s.z + Math.sin(a) * s.r * 0.55 } }), { depth: 12, size: 0.95, loop: true, shelves: 0.3 }, () => s.y + 0.05))]
  n.face(near, { ...HEWN, wet: 0.6, moss: 0.62, dress: 0.6 * rich, kinds: 4 })
  const wallMat = await wallMaterial(), sheets: THREE.BufferGeometry[] = [], whole: THREE.BufferGeometry[] = [], ledges: V3[] = [], brows: (V3 & { yaw: number })[] = [], ways: V3[][] = []
  const sheet = (l: { x: number; z: number }[], step: number, foot: (x: number, z: number) => number, big: number, seed: number, cast: boolean) => { for (const g of wallSheet(l, (x, z) => rim(x, z) - 0.2, foot, { step, slab: 6.2 * big, storey: 8.5 * big, seed, ...(cast ? { ledges, brows, roots: ways, carve: CARVINGS.map((c) => ({ ...c, y: turfY(c.x, c.z) + c.y })), low: true } : {}) })) { sheets.push(g); (cast ? fore : aft).push(g) } }, fore: THREE.BufferGeometry[] = [], aft: THREE.BufferGeometry[] = []
  wallsN.forEach((l, i) => sheet(l, 0.65, (x, z) => (z > -27 ? turfY(x, z) - 1 : -20), 1, 3 + i, true)); back0.forEach((l, i) => sheet(l, 1.5, () => -24, 1.7, 40 + i, false))
  for (const [l, cast] of [[fore, true], [aft, false]] as const) for (const side of lean.join > 1 ? [l] : [-1, 1].map((s) => l.filter((g) => { g.computeBoundingSphere(); return (g.boundingSphere!.center.x >= 0 ? 1 : -1) === s }))) { if (!side.length) continue; const g = side.length > 1 ? join(side) : side[0]; const m = new THREE.Mesh(g, wallMat); m.castShadow = cast; m.receiveShadow = true; m.name = 'wall'; root.add(m); if (!sheets.includes(g)) whole.push(g) }
  { const R = rng(8), tuft = ledges.flatMap((s) => Array.from({ length: R() < 0.4 ? 3 : 0 }, () => new Spot(s.x + (R() - 0.5), s.y - 0.1, s.z + (R() - 0.5), 0.8 + R() * 0.9, R() * 6, 0, 0, R(), R()))); n.plant('tuft', tuft); n.plant('fern', ledges.filter(() => R() < 0.09).map((s) => new Spot(s.x, s.y - 0.1, s.z, 0.9 + R() * 0.5, R() * 6, 0, 0, R(), R()))); n.plant('ivy', brows.filter((s) => R() < (noise2(s.x * 0.16 + 5, s.z * 0.16 + s.y * 0.08) > 0.53 ? 0.6 : 0.02)).map((s) => new Spot(s.x, s.y, s.z, 1.2 + R() ** 2 * 1.9, s.yaw + (R() - 0.5) * 0.5, 0, 0, R(), R()))) }
  const crown = { x: -110, z: -165, w: 220, d: 235 }, up = n.spots((x, z) => sstep(-3.2, -6, ravine(x, z)) * sstep(-34, -14, ravine(x, z)) * (0.35 + 0.65 * sstep(0.4, 0.6, fbm2(x * 0.05, z * 0.05, 2))), 0.034, crown, { size: [0.9, 1.9], gap: 3.4, bare: true, seed: 77 }).filter((s) => s.x > -108); for (const s of up) s.y = seen(s.x, s.z) - 0.3; n.plant('fir', up)
  // Stones of the place, by kind and look.
  const sets = new Map<string, { moss: number; l: Spot[] }>(); for (const t of STONES) { const g = sets.get(t.n) ?? { moss: t.moss ?? 0.66, l: [] }; g.l.push(spotOf(t)); sets.set(t.n, g) } // one look a shape, so each is one draw
  for (const [k, g] of sets) n.rocks(k, g.l, { ...HEWN, moss: g.moss, wet: 0.6, solid: false })
  // Wet slabs and cobbles along the banks.
  { const R = rng(31), sl: Spot[][] = [0, 1, 2].map((i) => SLABS.filter((q) => q.n === `slab${i}`).map((q) => spotOf(q))), st: Spot[][] = [[], [], []]; for (let i = 0; i < 900; i++) { const x = -15 + R() * 30, z = -11 + R() * 55, d = stream.edge(x, z), k = R(), y = turfY(x, z); if (ground(x, z) < 0.5) continue; if (d > -0.5 && d < 0.5 && k < 0.34) sl[i % 3].push(new Spot(x, y - 0.13, z, 0.28 + R() * 0.55, R() * 6.28, 0, 0, R(), R())); else if (d > -1.6 && d < 0.8 && k < 0.8) st[i % 3].push(new Spot(x, y - 0.05, z, 0.1 + R() ** 3 * 0.34, R() * 6.28, 0, 0, R(), R())) }
    sl.forEach((l, i) => n.rocks(`slab${i}`, l, { ...HEWN, wet: 0.95, moss: 0.34, solid: false })); st.forEach((l, i) => n.rocks(`stone${i}`, l, { wet: 0.9, moss: 0.3, solid: false })) }

  // The hands and their star.
  const M = new THREE.Matrix4(), hs = stoneMaterial({ moss: 0.74, scale: 0.3, lift: 0.1, calm: 0.8 }), hy = turfY(HANDS.x, HANDS.z); hs.shadowSide = THREE.DoubleSide
  root.add(still('hand', hs, M.makeScale(HANDS.s, HANDS.s, HANDS.s).setPosition(-HANDS.x, hy, HANDS.z), [34, 80])); root.add(still('hand_r', hs, M.makeScale(HANDS.s, HANDS.s, HANDS.s).setPosition(HANDS.x, hy, HANDS.z), [34, 80])); for (const s of [-1, 1]) n.keepOut(s * HANDS.x, HANDS.z, 2.9)
  const star = makeStar(HANDS.star); root.add(star.root)
  const cm = crystalMaterial(), cy = turfY(CRYSTAL.x, CRYSTAL.z); root.add(still('crystal', cm, M.makeRotationY(CRYSTAL.yaw).setPosition(CRYSTAL.x, cy - 0.1, CRYSTAL.z), [30, 70])); n.keepOut(CRYSTAL.x, CRYSTAL.z, 3.9)
  const cl = new THREE.PointLight(0x46ff8a, 13, 14, 1.8); cl.position.set(CRYSTAL.x - 2.5, cy + 2.2, CRYSTAL.z + 5); root.add(cl)
  const rm = rootMaterial(), roots: THREE.BufferGeometry[] = ROOTS.map((l, i) => rootBundle(l, ROOT_R, 4 + i, undefined, undefined, rich < 1)); if (ways.length) roots.push(wallRoots(ways)); { const one = mergeGeometries(roots); if (one) { for (const g of roots) g.dispose(); roots.splice(0, roots.length, one) } } for (const g of roots) { const m = new THREE.Mesh(g, rm); m.name = 'roots'; m.castShadow = m.receiveShadow = true; root.add(m) }
  // Thin falls feeding the stream and leaving it.
  let seenP: Float32Array | null = null; const shore = (s: number, z: number) => { let x = 36; while (x < 60 && ravine(s * x, z) > 0.4) x += 0.25; return x }
  const FALLS: Fall[] = [{ top: { x: 0.3, y: rim(0.3, 46) + 0.4, z: 44.9 }, wide: 3.4, drop: rim(0.3, 46) - 1.1, yaw: Math.PI, out: 2.2 }, ...[-1, 1].map((s) => ({ top: { x: s * 11.5, y: -0.2, z: -9.6 }, wide: 4.2, drop: 22, yaw: s < 0 ? Math.PI + 0.75 : Math.PI - 0.75, out: 1.1 })), { top: { x: -58, y: rim(-64, -74) - 2, z: -76 }, wide: 4, drop: 50, yaw: 0.9, out: 2.2 },
    ...[-1, 1].map((s) => { const x = shore(s, -33) + 2.5; return { top: { x: s * x, y: rim(s * (x + 2), -33) + 0.3, z: -33 }, wide: 4.6, drop: rim(s * (x + 2), -33) + 17, yaw: -s * Math.PI / 2, out: (y: number) => { let m = 0; for (const g of sheets) { const p = g.attributes.position.array as Float32Array; if (g !== sheets[0] && p === seenP) continue; seenP = p; for (let i = 0; i < p.length; i += 3) if (Math.abs(p[i + 2] + 33) < 1.7 && Math.abs(p[i + 1] - y) < 1.2 && p[i] * s > x - 12) m = Math.max(m, x - p[i] * s) } return m + 0.3 } } })], falls = makeFalls(FALLS); root.add(falls)

  n.grass({ height: 0.6, density: 0.8 })
  n.water({ area: { x: -16, z: -12, w: 32, d: 58 }, level: stream.level, where: (x, z) => (stream.edge(x, z) < 1 && ground(x, z) > -0.4 ? 1 : 0), step: 0.35, flow: stream.flow, mirrorY: 0.02, calm: 0.85 })
  // Growing things.
  const A = { x: -46, z: -50, w: 92, d: 96 }, dry = (m: (x: number, z: number) => number) => (x: number, z: number) => (ravine(x, z) > 1 && ground(x, z) > 0.5 ? m(x, z) * sstep(0.5, 1.2, stream.edge(x, z)) : 0), patch = (f: number, o: number, a: number, b: number) => dry((x, z) => sstep(a, b, fbm2(x * f + o, z * f - o, 2))), open = (x: number, z: number) => GOALS.every((g) => hyp(x - g.x, z - g.z) > g.r + 0.6) && CAMPS.every((g) => hyp(x - g.x, z - g.z) > 5) && SPAWNS.every(([a, b]) => hyp(Math.abs(x) - a, z - b) > 3)
  const lit: Pool[] = [], shine = (kind: 'glowflower' | 'mushroom', mask: (x: number, z: number) => number, per: number, size: [number, number]) => { const sl = { x: 0, z: 0 }, cap = kind === 'mushroom', l = n.spots(mask, per * n.q.plants, A, { size, lean: cap ? 0 : 0.6, bare: cap }).filter((s) => !cap || hyp(n.land.slope(s.x, s.z, sl).x, sl.z) < 0.8); n.plant(kind, l); const c: [number, number, number] = kind === 'mushroom' ? [0.34, 1.35, 1.25] : [0.12, 0.46, 0.74]; for (const s of l) lit.push({ x: s.x, y: s.y + 0.35, z: s.z, r: kind === 'mushroom' ? 2.6 : 1.7, c }) }
  shine('glowflower', patch(0.25, 3, 0.52, 0.64), 0.5, [0.8, 1.25]); n.scatter('bell', patch(0.22, 13, 0.54, 0.68), 0.62, A); n.scatter('daisy', patch(0.22, 23, 0.58, 0.7), 0.45, A); n.scatter('herb', patch(0.3, 41, 0.45, 0.7), 0.9, A); n.scatter('seed', patch(0.2, 51, 0.55, 0.75), 0.16, A, { size: [0.5, 0.75] })
  const nook = dry((x, z) => Math.max(sstep(7, 2.5, ravine(x, z)), sstep(3.4, 1.2, stream.edge(x, z)) * 0.8, sstep(3, 1, ground(x, z)) * 0.5) * (open(x, z) ? 1 : 0)); n.scatter('fern', nook, 0.3, A, { size: [0.85, 1.55], gap: 0.85 })
  shine('mushroom', dry((x, z) => (open(x, z) ? Math.max(sstep(4.5, 1.8, ravine(x, z)), sstep(2.6, 1.3, ground(x, z)) * 0.5, sstep(2.2, 0.9, stream.edge(x, z)) * 0.5) * sstep(0.56, 0.68, noise2(x * 0.3 + 9, z * 0.3)) : 0)), 0.5, [0.9, 2.1])
  n.scatter('fir', (x, z) => (open(x, z) && ground(x, z) > 3 ? sstep(6.5, 3.2, ravine(x, z)) * (ravine(x, z) > 2.2 ? 1 : 0) * (z > -24 ? 1 : 0) * (SPAWNS.every(([a, b]) => pathDist(Math.abs(x), z, [{ x: a + 4, z: b + 3 }, { x: a * 0.62, z: b * 0.55 }]).d > 4.5) ? 1 : 0) * sstep(8, 14, Math.abs(x)) * (CARVINGS.some((c) => hyp(x - c.x * 0.93, z - c.z * 0.93) < c.r + 1.6) ? 0 : 1) : 0), 0.07, A, { size: [0.75, 1.45], gap: 3.1, seed: 12 })

  lit.push({ x: CRYSTAL.x, y: cy + 0.8, z: CRYSTAL.z, r: 10, c: [0.15, 1.5, 0.55] }); for (const k of [-1, 1]) lit.push({ x: k * 40, y: turfY(k * 40, 23) + 0.3, z: 23, r: 14, c: [1.55, 1.62, 1.28] }) // a pale ground where each squad arrives: dark figures stand out on it
  const dark = paintPools(lit, NEAR, turfY)

  // Loose pieces: each its own ground and rock, ready to go.
  const pieces = PIECES.map((p, i) => {
    const g = new THREE.Group(), keep = n.root.children.length, L = 2 * p.r + 5, t = n.terrain({ area: { x: p.x - L / 2, z: p.z - L / 2, w: L, d: L }, step: lean.join >= 4 ? 1 : lean.join > 1 ? 0.7 : 0.5, steep: 0.7, rock: 'hewn', height: (x, z) => turfY(x, z) + 0.02 - 30 * sstep(-0.55, -2.4, loose(p, x, z)), hole: (x, z) => loose(p, x, z) < -2.2, paint: (x, z, q) => { q.grass = sstep(0.1, 1, loose(p, x, z)); q.moss = sstep(0.5, 0.75, fbm2(x * 0.2 + 40, z * 0.2, 2)) * 0.8 } }, false); n.grass({ height: 0.6, density: 0.8, far: 45 }, t)
    for (const l of lips((x, z) => loose(p, x, z), -0.2, { x: p.x - 10, z: p.z - 10, w: 20, d: 20 }, 1)) n.face([cliffSpots(l.slice(0, -1), { depth: 9, size: 1.15, loop: true, shelves: 0.45, seed: i + 20 }, turfY)], { ...HEWN, wet: 0.6, dress: 0, kinds: 2, alone: true })
    for (const c of n.root.children.slice(keep)) g.add(c); g.position.set(p.x, 0, p.z); for (const c of g.children) c.position.set(-p.x, 0, -p.z); root.add(g); const side = p.x < 0 ? 1 : -1; return { g, v: 0, t: 0, s: 0, side, x: p.x, z: p.z, r: p.r, out: (p.id.startsWith('tongue') ? [0, -1] : p.id.startsWith('brow') ? [-side, 0] : null) as [number, number] | null, a: 0, w: 0 }
  })

  // Mist: banks welling out of the gulf, and thin ones asleep on the turf under the walls.
  { const B = { x: -56, z: -112, w: 112, d: 152 }, R = rng(3), deep = n.spots((x, z) => (ravine(x, z) > 2 ? sstep(1.5, -2.5, firm(x, z)) : 0), 0.016, B, { size: [9, 19], bare: true, seed: 61 }), low = n.spots((x, z) => (ravine(x, z) > 1 && ground(x, z) > 0 ? 0.25 + 0.75 * Math.max(sstep(9, 2, ravine(x, z)), sstep(5, 0.5, ground(x, z))) : 0), 0.012 * n.q.mist, B, { size: [6, 12], bare: true, seed: 62 })
    for (const s of deep) s.y = -9 + R() * 8.5; low.push(...n.spots((x, z) => sstep(2, 4, ravine(x, z)) * sstep(10, 6, ravine(x, z)) * (ground(x, z) > -1 ? 1 : 0), 0.0075 * n.q.mist, B, { size: [15, 25], bare: true, gap: 7, seed: 63 })); // great veils asleep at the foot of the walls: they set one distance off from the next
    for (const [i, f] of FALLS.entries()) for (let k = 0; k < 3; k++) { const q = new Spot(f.top.x + Math.sin(f.yaw) * (2 + k), Math.max(-9, f.top.y - f.drop) + k * 0.8 - 0.5, f.top.z + Math.cos(f.yaw) * (2 + k), i ? 9 : 5, 0); (i ? deep : low).push(q) } for (const [l, k] of [[deep, 0.78], [low, 0.44]] as const) { const o = n.own(mistCards(land, l, { strength: k, color: 0xc4d4ea, lit: 1 }), 'mist'); o.root.traverse((q) => q.layers.set(7)) } }
  n.motes('firefly', 130); n.motes('pollen', 45, { colors: [0x4f6f8c, 0x6a7f6a] })
  const dress = dressing(data, (x, z) => (ground(x, z) < 0.3 ? -99 : turfY(x, z)), { glow: 0.5, moss: 0.66, wind: 0.17, props: await Props.load() }); root.add(dress.root); star.set(1); n.begin(); gather(root, pieces.map((p) => p.g))
    return {
    root, update(t, dt, eye, m, view) {
      sky.follow(m, dt)
      star.set(1 + Math.sin(t * 0.9) * 0.05 + Math.sin(t * 2.3) * 0.03); dress.update(t, dt, m, eye); fallDown(pieces, m, t, dt)
      const c = view ?? e.camera; if (c) n.update(c, t, dt)
    },
    dispose() { back(); dark(); n.dispose(); dress.dispose(); sky.dispose?.(); for (const g of [...roots, ...sheets, ...whole]) g.dispose(); wallMat.dispose(); falls.geometry.dispose(); (falls.material as THREE.Material).dispose(); for (const m of [hs, cm, rm]) m.dispose() },
  }
}
type Piece = { g: THREE.Group; v: number; t: number; s: number; side: number; /** Where it stands, its size and the way it tips, if it has room to. */ x: number; z: number; r: number; out: [number, number] | null; a: number; w: number }
const AX = new THREE.Vector3()
/** They shudder while they crack; then the outer end goes first, the piece swings over its inner edge, tears off and turns as it drops into the mist. */
function fallDown(l: Piece[], m: Match | null, t: number, dt: number) {
  const gone = (m as any)?.rules?.acts?.gone as number[] | undefined; for (let k = 0; k < l.length; k++) {
    const p = l[k], s = gone?.[k] ?? 0; if (s < p.s) { p.v = p.t = p.a = p.w = 0; p.g.visible = true; p.g.position.set(p.x, 0, p.z); p.g.rotation.set(0, 0, 0) } else if (s > p.s) p.t = 0; p.s = s; if (!s || !p.g.visible) continue; p.t += dt
    if (s === 1) { const a = Math.min(1, p.t / 10) * 0.012; p.g.rotation.set(Math.sin(t * 31) * a * 0.5, 0, Math.sin(t * 37 + k) * a * 0.6); p.g.position.y = -Math.min(0.12, p.t * 0.01); continue }
    const o = p.out, free = o ? p.a > 0.42 : true; p.w = Math.min(0.75, p.w + (o ? 0.34 + p.a * 1.5 : 0.1) * dt); p.a += p.w * dt; if (free) p.v += 15 * dt; const drop = (p.v * p.v) / 30
    if (o) { const c = p.r * (1 - Math.cos(p.a)), slide = drop * 0.16; p.g.quaternion.setFromAxisAngle(AX.set(o[1], 0, -o[0]), p.a); p.g.position.set(p.x + o[0] * (slide - c), -p.r * Math.sin(p.a) - drop, p.z + o[1] * (slide - c)) } else { p.g.rotation.set(p.a * 0.35, 0, p.a * 0.5 * p.side); p.g.position.y = -0.12 - drop }
    if (drop > 70) p.g.visible = false
  }
}
