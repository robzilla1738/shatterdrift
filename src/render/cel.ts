import * as THREE from 'three/webgpu'
import { melting } from './melt'
import { T, type N } from './tsl'
import { air } from './air'
// How people are drawn: clean bands of light with a coloured shadow, a warm edge where they meet, drawn highlights, a rim, and an ink line round the shape.
const { Fn, attribute, cameraPosition, cameraProjectionMatrix, diffuseColor, float, fwidth, lightViewPosition, max, min, mix, modelViewMatrix, normalLocal, normalMap, normalView, normalWorld, output, positionLocal, positionView, positionViewDirection, positionWorld, reflect, screenCoordinate, screenSize, smoothstep, texture, transformNormalToView, uniform, uv, vec2, vec3, vec4 } = T

export type CelKind = 'skin' | 'cloth' | 'leather' | 'metal' | 'hair' | 'crystal' | 'stone' | 'eye'
/** What changes on one body while it lives. Put one on all its meshes with setLook; write to it freely, no rebuilds. */
export type Look = {
  /** White-hot blink on a hit, 0..1, and its colour. */ flash: number; flashColor: THREE.Color
  /** Team colour on the rim and, faintly, over the whole. */ team: THREE.Color; teamAmt: number
  /** How hard the eye must be helped to find it, 0..1: a team-coloured edge, and a little light off the ground tone. */ mark: number
  /** 0 whole .. 1 gone, with a burning edge. */ dissolve: number; dissolveColor: THREE.Color
  /** 0 unseen .. 1 solid (dithered). Nearness to the lens fades by itself. */ fade: number
  /** Multiplies emissive parts. */ glow: number; /** Multiplies the ink width. */ ink: number
  /** Extra light all over, for select screens and charge-ups. */ lift: number; liftColor: THREE.Color
}
export const makeLook = (o: Partial<Look> = {}): Look => ({ flash: 0, flashColor: new THREE.Color(1, 0.97, 0.9), team: new THREE.Color(0x4aa8ff), teamAmt: 0, mark: 0, dissolve: 0, dissolveColor: new THREE.Color(0x7fe0ff), fade: 1, glow: 1, ink: 1, lift: 0, liftColor: new THREE.Color(1, 1, 1), ...o })
export const setLook = (root: THREE.Object3D, look: Look) => root.traverse((o) => { o.userData.look = look })
const PLAIN = makeLook()
const own = (k: keyof Look): N => uniform(PLAIN[k]).onObjectUpdate(({ object }: any) => (object.userData.look ?? PLAIN)[k])
const look = { flash: own('flash'), flashColor: own('flashColor'), team: own('team'), teamAmt: own('teamAmt'), mark: own('mark'), dissolve: own('dissolve'), dissolveColor: own('dissolveColor'), fade: own('fade'), glow: own('glow'), ink: own('ink'), lift: own('lift'), liftColor: own('liftColor') }

// threshold of light, softness of the edge, warmth of the edge, second light band, gloss, rim width, rim strength
type K = { at: number; soft: number; warm: [number, number, number]; hi: number; spec: number; rim: number; rimUp: number; sat: number }
const KIND: Record<CelKind, K> = {
  skin: { at: 0.05, soft: 0.17, warm: [0.6, 0.24, 0.17], hi: 0.03, spec: 0.04, rim: 0.3, rimUp: 0.6, sat: 1.12 },
  cloth: { at: 0.1, soft: 0.022, warm: [0.5, 0.22, 0.1], hi: 0.12, spec: 0, rim: 0.26, rimUp: 0.55, sat: 1.1 },
  leather: { at: 0.12, soft: 0.03, warm: [0.5, 0.2, 0.08], hi: 0.12, spec: 0.35, rim: 0.24, rimUp: 0.5, sat: 1.1 },
  metal: { at: 0.14, soft: 0.02, warm: [0.25, 0.16, 0.1], hi: 0.16, spec: 1, rim: 0.3, rimUp: 0.9, sat: 1 },
  hair: { at: 0.14, soft: 0.02, warm: [0.35, 0.15, 0.12], hi: 0.08, spec: 0.9, rim: 0.3, rimUp: 0.8, sat: 1.1 },
  crystal: { at: 0.05, soft: 0.05, warm: [0, 0, 0], hi: 0.25, spec: 1.2, rim: 0.42, rimUp: 1.1, sat: 1.1 },
  stone: { at: 0.1, soft: 0.05, warm: [0.3, 0.17, 0.08], hi: 0.1, spec: 0.05, rim: 0.2, rimUp: 0.35, sat: 1.05 },
  eye: { at: -0.35, soft: 0.1, warm: [0, 0, 0], hi: 0, spec: 0, rim: 0, rimUp: 0, sat: 1 },
}

const sat = (c: N, s: N | number) => { const l = c.dot(vec3(0.2126, 0.7152, 0.0722)); return max(mix(vec3(l), c, s), 0) }
/** True where a dissolving body still shows, and how much is kept of one that fades before the lens or in the hero's way. */
const shows = () => (texture(air.noise, positionWorld.xy.mul(0.31).add(positionWorld.z.mul(0.27))).level(0) as N).a.greaterThan(look.dissolve.mul(1.02).sub(0.01)) as N
const kept = () => smoothstep(0.35, 0.95, positionView.z.negate()).mul(look.fade) as N
const burn = () => { const n = (texture(air.noise, positionWorld.xy.mul(0.31).add(positionWorld.z.mul(0.27))).level(0) as N).a; return smoothstep(0.07, 0, n.sub(look.dissolve)).mul(smoothstep(0, 0.02, look.dissolve)) }

class CelLighting extends (THREE.LightingModel as any) {
  constructor(private m: CelMaterial) { super() }
  private sunSeen = false
  start(b: any) { this.sunSeen = false; super.start(b) }
  private ambient(a: N) { const up = normalWorld.y.mul(0.5).add(0.5); return a.mul(mix(air.groundColor.mul(0.8), air.skyColor, smoothstep(0.1, 0.9, up))) }
  direct({ lightDirection: l, lightColor, lightNode, reflectedLight }: any) {
    const k = KIND[this.m.kind], a = diffuseColor.rgb, n = normalView, v = positionViewDirection, ndl = n.dot(l).toVar(), ndv = n.dot(v).clamp(0, 1).toVar(), light = lightNode.light
    const ao = (this.m.ao ?? float(1)).toVar(), rough = this.m.rough ?? float(0.55), metal = (this.m.metalNode ?? float(this.m.kind === 'metal' ? 1 : 0)).toVar()
    const fw = fwidth(ndl).clamp(0.002, 0.2).toVar()
    if (light.userData.spell) { // magic in the hand or nearby: it lies on what it almost touches, and for the rest only draws the edges turned to it; a body is never dyed
      const top = max(lightColor.r, max(lightColor.g, lightColor.b)).max(1e-4), hue = lightColor.div(top), reach = lightNode.cutoffDistanceNode, far = lightViewPosition(light).sub(positionView).length().toVar(), big = this.m.broad
      const near = smoothstep(reach.mul(0.1 * big), reach.mul(0.035 * big), far).mul(top.div(top.add(0.9))), round = smoothstep(reach.mul(0.62), reach.mul(0.1), far).mul(top.div(top.add(0.5)))
      const s = smoothstep(float(0.12).sub(fw), float(0.18).add(fw), ndl).mul(0.75).add(smoothstep(-0.3, 0.8, ndl).mul(0.25)), e = smoothstep(0.66, 0.74, float(1).sub(ndv)).mul(smoothstep(0.02, 0.3, ndl))
      reflectedLight.directDiffuse.addAssign(hue.mul(a.mul(s).mul(near).mul(1.1).add(a.mul(0.7).add(0.16).mul(e).mul(round)))); return
    }
    if (!light.isDirectionalLight) { const top = max(lightColor.r, max(lightColor.g, lightColor.b)).mul(1.1); lightColor = lightColor.div(top.mul(top).add(1).sqrt()) } // however near a great lamp hangs, it lights a body and never bleaches it
    if (!light.isDirectionalLight && this.m.kind === 'skin') { // a lamp on a face: light on one side, a warm turn, shade on the other, so that brow, nose and cheek stand out
      const s = smoothstep(0.24, 0.5, ndl).mul(0.72).add(smoothstep(-0.5, 0.7, ndl).mul(0.16)), turn = smoothstep(-0.05, 0.28, ndl).mul(smoothstep(0.62, 0.34, ndl)), e = smoothstep(0.66, 0.76, float(1).sub(ndv)).mul(smoothstep(0, 0.3, ndl))
      reflectedLight.directDiffuse.addAssign(lightColor.mul(0.45).mul(a.mul(s).add(sat(a, 1.35).mul(vec3(0.34, 0.1, 0.05)).mul(turn)).add(a.add(0.08).mul(e).mul(0.5)))); return
    }
    if (!light.isDirectionalLight) { // a lamp: one band and a bright edge
      const s = smoothstep(float(-0.02).sub(fw), float(0.1).add(fw), ndl).mul(0.8).add(smoothstep(-0.7, 0.5, ndl).mul(0.25)), e = smoothstep(0.62, 0.72, float(1).sub(ndv)).mul(smoothstep(-0.3, 0.2, ndl))
      reflectedLight.directDiffuse.addAssign(lightColor.mul(0.45).mul(a.mul(s).add(a.add(0.15).mul(e).mul(0.9)))); return
    }
    this.sunSeen = true
    const base = lightNode.baseColorNode ?? lightColor, sh = smoothstep(0.28, 0.58, lightColor.g.div(max(base.g, 1e-4))).toVar()
    const t = ndl.add(ao.sub(1).mul(0.9)).toVar(), w = max(fw.mul(0.8), k.soft).toVar()
    const edge = smoothstep(float(k.at).sub(w), float(k.at).add(w), t).toVar(), lit = edge.mul(sh).toVar(), hi = smoothstep(float(0.66).sub(w), float(0.66).add(w), t).mul(sh), deep = smoothstep(float(-0.5).sub(w), float(-0.5).add(w), t)
    const sun = base.div(Math.PI).toVar(), amb = this.ambient(vec3(1)).toVar()
    const calm = sat(amb, 0.42), dark = sat(a, k.sat * 1.08).mul(mix(vec3(1), air.shade.mul(1.6), 0.42)).mul(calm).mul(mix(0.74, 1.06, deep)).mul(mix(0.7, 1, ao))
    const bright = a.mul(sun.mul(float(0.92).add(hi.mul(k.hi))).add(calm.mul(0.42)))
    const col = mix(dark, bright, lit).mul(air.lift).toVar()
    if (this.m.kind === 'skin') col.mulAssign(mix(vec3(0.74, 0.5, 0.44), vec3(1), smoothstep(0.12, 0.66, ndv))) // flesh deepens as it turns away from the eye: jaw, temples, the sides of the nose
    // the warm line where light turns to shade; wider on skin, where light soaks through
    const tw = this.m.kind === 'skin' ? 0.26 : 0.1, term = smoothstep(float(k.at).sub(tw).sub(w), k.at, t).mul(float(1).sub(edge)).mul(sh.mul(0.8).add(0.2))
    col.addAssign(sat(a, 1.25).mul(vec3(...k.warm)).mul(sun).mul(term).mul(0.55))
    const h = l.add(v).normalize(), ndh = n.dot(h).clamp(0, 1)
    if (this.m.kind === 'hair') { // a crown of light with a ragged lower edge, sliding as the head turns
      const up = T.transformDirection(vec3(0, 1, 0), T.cameraViewMatrix), tan = up.sub(n.mul(up.dot(n))).normalize(), hh = v.add(l.mul(0.35)).add(up.mul(0.35)).normalize()
      const strand = (texture(air.noise, uv().mul(vec2(3.1, 0.12))).level(0) as N).a.sub(0.5), th = tan.dot(hh).add(strand.mul(0.3)).sub(0.02), s = float(1).sub(th.mul(th)).max(0).sqrt()
      const ring = smoothstep(0.978, 0.988, s).mul(smoothstep(0.15, 0.4, ndv)), ring2 = smoothstep(0.93, 0.95, s).mul(smoothstep(0.15, 0.4, ndv))
      col.addAssign(a.mul(1.2).add(0.05).mul(sun.mul(lit.mul(0.8).add(0.1)).add(amb.mul(0.35))).mul(ring.mul(0.9).add(ring2.mul(0.35))).mul(k.spec))
    } else if (k.spec > 0) { const g = mix(0.985, 0.8, rough), s = smoothstep(g, g.add(0.012).add(fw.mul(0.5)), ndh).mul(lit).mul(float(1).sub(rough).mul(1.3).clamp(0.1, 1)); col.addAssign(mix(vec3(1), a.mul(1.6), 0.5).mul(sun).mul(s).mul(k.spec * (this.m.kind === 'metal' ? 0 : 0.5))) }
    if (this.m.kind === 'metal' || this.m.metalNode) { // steel as an inker sees it: sky above, a dark horizon, ground below, a hard glint
      const r = reflect(positionWorld.sub(cameraPosition).normalize(), normalWorld).toVar(), y = r.y.add((texture(air.noise, positionWorld.xz.mul(0.4)).level(0) as N).g.sub(0.5).mul(0.12)).toVar(), e = mix(0.02, 0.16, rough)
      const band = (c: number, s = 1) => smoothstep(float(c).sub(e.mul(s)), float(c).add(e.mul(s)), y)
      const env = mix(air.groundColor.mul(0.75), air.shade.mul(0.1), band(-0.28)).toVar(); env.assign(mix(env, air.skyColor.mul(0.75), band(0.02))); env.addAssign(air.skyColor.mul(0.75).add(sun.mul(0.3)).mul(band(0.42).mul(float(1).sub(band(0.62))))); env.addAssign(air.skyColor.mul(0.3).mul(band(0.8)))
      const gl = smoothstep(mix(0.985, 0.86, rough), mix(0.99, 0.95, rough), r.dot(air.sunDir)).mul(sh)
      const steel = a.mul(env.mul(1.5).add(sun.mul(lit).mul(0.5))).mul(mix(0.5, 1, ao)).add(mix(vec3(1), a, 0.5).mul(sun).mul(gl).mul(1.5))
      col.assign(mix(col, steel, metal))
    }
    if (this.m.kind === 'crystal') {
      const dv = positionWorld.sub(cameraPosition).normalize(), q = positionWorld.add(dv.mul(0.12)), vein = (texture(air.noise, q.xy.mul(1.1).add(q.z)).level(0) as N).b, core = smoothstep(0.45, 0.75, vein)
      col.assign(col.mul(0.6).add(a.mul(ndv.mul(0.55).add(0.25)).mul(core.mul(0.9).add(0.35)).mul(look.glow))); col.addAssign(sat(a, 0.7).add(0.1).mul(smoothstep(0.55, 0.62, float(1).sub(ndv))).mul(0.7).mul(look.glow))
    }
    const f = float(1).sub(ndv), rw = fwidth(f).clamp(0.004, 0.1), rim = smoothstep(float(1 - k.rim).sub(rw), float(1 - k.rim).add(rw.mul(1.5)), f).mul(mix(0.25, 1, smoothstep(-0.3, 0.6, n.dot(mix(l, vec3(0, 1, 0), 0.4))))).mul(mix(0.45, 1, ao))
    const rc = mix(air.skyColor.mul(0.75), sun.mul(0.9), lit).mul(a.mul(0.8).add(0.18)), tm = look.team.mul(0.9)
    col.addAssign(rim.mul(k.rimUp).mul(mix(rc, tm, max(look.teamAmt.mul(0.75), look.mark.mul(0.9)))))
    // far off or in the thick of the grass, the whole edge takes the squad's colour, lit or not
    const mw = mix(0.94, 0.72, look.mark), edgeM = smoothstep(mw, mw.add(0.1).add(rw), f).mul(look.mark).toVar(); if (this.m.kind !== 'eye') col.assign(mix(col, look.team.mul(1.15).add(0.05).mul(air.skyColor.g.mul(0.5).add(0.5).min(1)), edgeM.mul(0.66)))
    // the star or any second great light
    const sv = air.starPos.sub(positionWorld).toVar(), sd = max(sv.length(), 1), sn = normalWorld.dot(sv.div(sd)), sl = smoothstep(float(0.05).sub(w), float(0.05).add(w), sn).mul(0.7).add(smoothstep(0.55, 0.66, f).mul(smoothstep(-0.2, 0.2, sn)))
    col.addAssign(a.add(0.03).mul(air.starColor).mul(sl).div(sd.mul(sd).mul(0.004).add(1)))
    reflectedLight.directDiffuse.addAssign(col)
  }
  indirect({ context }: any) { if (!this.sunSeen) context.reflectedLight.indirectDiffuse.addAssign(this.ambient(diffuseColor.rgb)) }
}

export type CelOptions = {
  map?: THREE.Texture | null; normalMap?: THREE.Texture | null; normalScale?: number
  /** glTF packing: r shade, g roughness, b metal (which turns on the steel drawing wherever it is bright). */ ormMap?: THREE.Texture | null
  emissiveMap?: THREE.Texture | null; emissive?: THREE.ColorRepresentation; emissivePower?: number
  color?: THREE.ColorRepresentation; kind?: CelKind; roughness?: number; vertexColors?: boolean
  side?: THREE.Side; /** Holes cut by the picture's alpha. */ cut?: number
  /** Replace the colour with any node (vec3/vec4). */ colorNode?: N; emissiveNode?: N
}
export class CelMaterial extends THREE.NodeMaterial {
  static get type() { return 'CelMaterial' }
  /** Moves points of the resting body before its bones do. */ bend: ((p: N) => N) | null = null
  kind: CelKind; /** How far magic spreads over it: 1 for people, more for great stones. */ broad = 1; ao: N = null; rough: N = null; metalNode: N = null; inkColor: N = null
  constructor(o: CelOptions = {}) {
    super(); this.shadowSide = THREE.DoubleSide; this.kind = o.kind ?? 'cloth'; this.lights = true; this.side = o.side ?? THREE.FrontSide; this.vertexColors = !!o.vertexColors
    const tint = uniform(new THREE.Color(o.color ?? 0xffffff)), c: N = o.colorNode ?? (o.map ? (texture(o.map) as N).mul(vec4(tint, 1)) : tint)
    this.colorNode = c; if (o.cut) { this.alphaTest = o.cut }
    if (o.normalMap) this.normalNode = normalMap(texture(o.normalMap), vec2(o.normalScale ?? 1))
    if (o.ormMap) { const t = texture(o.ormMap) as N; this.ao = t.r; this.rough = t.g; this.metalNode = t.b } else this.rough = uniform(o.roughness ?? 0.5)
    const e: N = o.emissiveNode ?? (o.emissiveMap ? (texture(o.emissiveMap) as N).rgb.mul(uniform(new THREE.Color(o.emissive ?? 0xffffff))) : o.emissive !== undefined ? uniform(new THREE.Color(o.emissive)) : null)
    const fire = look.dissolveColor.mul(burn()).mul(6); ;(this as any).emissiveNode = e ? e.mul(o.emissivePower ?? 2.5).mul(look.glow).add(fire) : fire
    melting(this, kept(), shows()); this.inkColor = (c as N).rgb ?? c
  }
  setupPosition(b: any) { if (this.bend) positionLocal.assign(this.bend(positionLocal)); return super.setupPosition(b) }
  setupLightingModel() { return new CelLighting(this) as any }
  customProgramCacheKey() { return super.customProgramCacheKey() + this.kind + (this.ao ? 1 : 0) + (this.metalNode ? 1 : 0) + (this.bend ? 'b' : '') + this.broad }
  setupOutput(b: any, out: N) {
    const turned = smoothstep(0.42, 0.78, float(1).sub(normalView.dot(positionViewDirection).clamp(0, 1))).toVar(), f = look.flash.mul(mix(0.45, 1, turned)) /* light from outside gathers on the edges, so a body keeps its drawing */, c = out.rgb.mul(look.mark.mul(0.22).add(1)).add(look.mark.mul(0.012)), team = mix(c, c.mul(look.team).mul(1.5).add(look.team.mul(0.03)), look.teamAmt.mul(0.12)).add(look.liftColor.mul(look.lift).mul(turned.mul(1.5).add(0.07)))
    return super.setupOutput(b, vec4(mix(team, look.flashColor.mul(1.6).mul(c.dot(vec3(0.3, 0.6, 0.1)).mul(0.35).add(0.75)), f), out.a) as any)
  }
}
export const celMaterial = (o: CelOptions = {}) => new CelMaterial(o)

// --- ink ----------------------------------------------------------------------
export type InkOptions = { /** Line width in pixels on a 1080-line picture. */ width?: number; /** 0 = line keeps the local colour, 1 = near black. */ dark?: number; color?: THREE.ColorRepresentation }
class InkMaterial extends THREE.NodeMaterial {
  static get type() { return 'InkMaterial' }
  w: N; tapered = false
  constructor(src: THREE.Material | null, o: InkOptions) {
    super(); this.lights = false; this.side = THREE.BackSide; this.w = uniform(o.width ?? 2.6)
    const c: N = o.color !== undefined ? uniform(new THREE.Color(o.color)) : (src as CelMaterial)?.inkColor ?? uniform((src as any)?.color ?? new THREE.Color(0x333333)), k = o.dark ?? 0.8
    const deep = sat((c as N).rgb ?? c, 1.25).mul(mix(0.3, 0.06, k)).add(vec3(0.006, 0.007, 0.013)).mul(mix(vec3(1), air.shade.mul(1.3), 0.4)).mul(air.skyColor.g.mul(0.9).add(0.25).min(1))
    this.colorNode = deep.add(look.dissolveColor.mul(burn()).mul(4)).add(look.team.mul(look.teamAmt).mul(0.05)).add(look.team.mul(look.mark).mul(0.42)); melting(this, kept(), shows())
  }
  customProgramCacheKey() { return super.customProgramCacheKey() + (this.tapered ? 't' : '') }
  setupPositionView() {
    const p = modelViewMatrix.mul(positionLocal).xyz.toVar(), nv = transformNormalToView(normalLocal).normalize().toVar(), z = max(p.z.negate(), 0.05)
    // pixels to metres at this depth; thinner far away, never under 0.8 of a real pixel
    const perPx = z.mul(2).div(cameraProjectionMatrix.element(1).element(1)), far = smoothstep(5, 45, z), px = max(this.w.mul(mix(1, 0.42, far)).div(1080), float(0.8).div(screenSize.y))
    const taper = this.tapered ? attribute('color', 'vec4').a : float(1), off = vec3(nv.xy, min(nv.z, 0).sub(0.35)).normalize()
    return p.add(off.mul(px.mul(perPx).mul(look.ink).mul(look.mark.mul(0.55).add(1)).mul(taper))).sub(vec3(0, 0, px.mul(perPx).mul(0.5))) as any
  }
  setupOutput(b: any, out: N) { return super.setupOutput(b, vec4(mix(out.rgb, look.flashColor, look.flash.mul(0.6)), out.a) as any) }
}

/** Normals shared by every vertex at the same place, weighted by the corner angle: an unbroken hull. Kept in the geometry as 'inkN'. */
export function smoothNormals(g: THREE.BufferGeometry) {
  const had = (g.getAttribute('inkN') ?? g.getAttribute('_ink')) as THREE.BufferAttribute | undefined; if (had) return had
  const p = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : p.count, at = new Map<string, number>(), id = new Int32Array(p.count), sum: number[] = []
  g.computeBoundingSphere(); const q = 2e4 / Math.max(g.boundingSphere!.radius, 1e-6)
  for (let i = 0; i < p.count; i++) { const k = `${Math.round(p.getX(i) * q)},${Math.round(p.getY(i) * q)},${Math.round(p.getZ(i) * q)}`; let j = at.get(k); if (j === undefined) { at.set(k, (j = at.size)); sum.push(0, 0, 0) } id[i] = j }
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  for (let t = 0; t < n; t += 3) {
    const t3 = [0, 1, 2].map((e) => (ix ? ix.getX(t + e) : t + e)); for (let e = 0; e < 3; e++) v[e].fromBufferAttribute(p as any, t3[e])
    c.crossVectors(a.subVectors(v[1], v[0]), b.subVectors(v[2], v[0])).normalize()
    for (let e = 0; e < 3; e++) { a.subVectors(v[(e + 1) % 3], v[e]); b.subVectors(v[(e + 2) % 3], v[e]); const w = a.angleTo(b) || 0, o = id[t3[e]] * 3; sum[o] += c.x * w; sum[o + 1] += c.y * w; sum[o + 2] += c.z * w }
  }
  const out = new Float32Array(p.count * 3), nn = g.getAttribute('normal')
  for (let i = 0; i < p.count; i++) { const o = id[i] * 3, l = Math.hypot(sum[o], sum[o + 1], sum[o + 2]); if (l > 1e-5) { out[i * 3] = sum[o] / l; out[i * 3 + 1] = sum[o + 1] / l; out[i * 3 + 2] = sum[o + 2] / l } else if (nn) { out[i * 3] = nn.getX(i); out[i * 3 + 1] = nn.getY(i); out[i * 3 + 2] = nn.getZ(i) } }
  const r = new THREE.BufferAttribute(out, 3); g.setAttribute('inkN', r); return r
}
const hulls = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>(), inks = new WeakMap<THREE.Material, Map<string, InkMaterial>>()
const hullOf = (g: THREE.BufferGeometry) => {
  let h = hulls.get(g); if (h) return h
  h = new THREE.BufferGeometry(); for (const k of ['position', 'uv', 'color', 'skinIndex', 'skinWeight']) { const a = g.getAttribute(k); if (a) h.setAttribute(k, a) }
  h.morphAttributes = g.morphAttributes; h.morphTargetsRelative = g.morphTargetsRelative; h.setAttribute('normal', smoothNormals(g)); g.deleteAttribute('inkN'); h.setIndex(g.index); for (const gr of g.groups) h.addGroup(gr.start, gr.count, gr.materialIndex); h.boundingSphere = g.boundingSphere; h.boundingBox = g.boundingBox; hulls.set(g, h); return h
}
const inkOf = (m: THREE.Material, o: InkOptions, tapered: boolean) => { let s = inks.get(m); if (!s) inks.set(m, (s = new Map())); const k = JSON.stringify(o) + tapered; let i = s.get(k); if (!i) { i = new InkMaterial(m, o); i.tapered = tapered; s.set(k, i) } return i }
/** The line's material for a shape that brings its own line normals as `normal`; `tapered`: the vertex colour's alpha thins it. */
export const inkMaterial = (src: THREE.Material, o: InkOptions, tapered = false): THREE.Material => inkOf(src, o, tapered)
/** Puts an ink line round every mesh under `root` (skinned too; they share the skeleton). A vertex colour's alpha thins the line; `mesh.userData.noInk` leaves one out, `mesh.userData.ink` overrides options. Returns the hulls. */
export function addInk(root: THREE.Object3D, o: InkOptions = {}) {
  const ms: THREE.Mesh[] = [], out: THREE.Mesh[] = []; root.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh && !m.userData.noInk && !m.userData.isInk) ms.push(m) })
  for (const m of ms) {
    const g = hullOf(m.geometry), tap = (g.getAttribute('color')?.itemSize ?? 0) === 4, op = { ...o, ...(m.userData.ink as InkOptions) }, mat = Array.isArray(m.material) ? m.material.map((x) => inkOf(x, op, tap)) : inkOf(m.material, op, tap)
    let h: THREE.Mesh; const sk = m as THREE.SkinnedMesh
    if (sk.isSkinnedMesh) { const s = new THREE.SkinnedMesh(g, mat as any); s.bind(sk.skeleton, sk.bindMatrix); s.bindMode = sk.bindMode; h = s } else h = new THREE.Mesh(g, mat as any)
    if (m.morphTargetInfluences) { h.morphTargetInfluences = m.morphTargetInfluences; h.morphTargetDictionary = m.morphTargetDictionary }
    h.userData.isInk = true; h.userData.look = m.userData.look; h.frustumCulled = m.frustumCulled; h.name = m.name + ' ink'; h.renderOrder = m.renderOrder; m.add(h); out.push(h)
  }
  return out
}
/** A figure behind something, drawn as an inker would: a hatch in the squad's colour and a firm edge. Solid lines and no blending, so that parts lying over each other never add up. */
class VeilMaterial extends THREE.NodeMaterial {
  static get type() { return 'VeilMaterial' }
  constructor() {
    super(); this.lights = false; this.fog = false; this.depthWrite = false; this.depthFunc = THREE.GreaterDepth; const s = screenCoordinate.xy.mul(float(1080).div(screenSize.y)).toVar(), f = float(1).sub(normalView.dot(positionViewDirection).abs()), on = look.mark.mul(look.fade).toVar()
    const hatch = s.x.add(s.y).div(7).fract(), edge = f.greaterThan(mix(1.05, 0.74, on))
    this.maskNode = look.dissolve.lessThan(0.1).and(edge.or(hatch.lessThan(smoothstep(0.15, 0.8, on).mul(0.48)))); this.colorNode = look.team.mul(0.8).add(0.03).mul(air.skyColor.g.mul(0.6).add(0.4).min(1))
  }
}
const veils = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>(); let veilMat: VeilMaterial | null = null
/** One plain skin over all `parts` (they share a skeleton), for the time the figure is hidden. Hidden itself until told otherwise. */
export function veilOf(parts: THREE.SkinnedMesh[], look: Look) {
  const first = parts[0]; let g = veils.get(first.geometry)
  if (!g) {
    let n = 0, t = 0; for (const p of parts) { n += p.geometry.getAttribute('position').count; t += p.geometry.index!.count } const P = new Float32Array(n * 3), N3 = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), X = new Uint32Array(t); let v = 0, x = 0
    for (const p of parts) { const q = p.geometry, a = q.getAttribute('position'), b = q.getAttribute('normal'), c = q.getAttribute('skinIndex'), d = q.getAttribute('skinWeight'), ix = q.index!; for (let i = 0; i < a.count; i++) for (let j = 0; j < 4; j++) { if (j < 3) { P[(v + i) * 3 + j] = a.getComponent(i, j); N3[(v + i) * 3 + j] = b.getComponent(i, j) } I[(v + i) * 4 + j] = c.getComponent(i, j); W[(v + i) * 4 + j] = d.getComponent(i, j) } for (let i = 0; i < ix.count; i++) X[x++] = ix.getX(i) + v; v += a.count }
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N3, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.setIndex(new THREE.BufferAttribute(X, 1)); veils.set(first.geometry, g)
  }
  const m = new THREE.SkinnedMesh(g, (veilMat ??= new VeilMaterial())); m.bind(first.skeleton, first.bindMatrix); m.name = 'veil'; m.userData.look = look; m.userData.isInk = true; m.frustumCulled = false; m.castShadow = m.receiveShadow = false; m.renderOrder = 0.5; m.visible = false; return m
}
/** Redraws a loaded model in cel: every standard material becomes a CelMaterial with its pictures, kind taken from `kindOf(name)` or the material's name. */
export function celify(root: THREE.Object3D, kindOf?: (name: string) => CelKind | undefined) {
  const done = new Map<THREE.Material, CelMaterial>(), guess = (s: string): CelKind => (/skin|face|body_skin/i.test(s) ? 'skin' : /hair|brow/i.test(s) ? 'hair' : /eye/i.test(s) ? 'eye' : /crystal|ice|gem|glow/i.test(s) ? 'crystal' : /metal|steel|gold|brass|iron/i.test(s) ? 'metal' : /leather|belt|boot|strap/i.test(s) ? 'leather' : /stone|rock/i.test(s) ? 'stone' : 'cloth')
  root.traverse((x) => {
    const m = x as THREE.Mesh; if (!m.isMesh || m.userData.isInk) return; m.castShadow = m.receiveShadow = true
    const one = (s: any) => { let c = done.get(s); if (!c) { const lit = s.emissive && (s.emissive.r + s.emissive.g + s.emissive.b > 0.001); c = new CelMaterial({ map: s.map, normalMap: s.normalMap, normalScale: s.normalScale?.x, ormMap: s.metalnessMap ?? s.roughnessMap, emissiveMap: lit ? s.emissiveMap : null, emissive: lit ? s.emissive : undefined, color: s.color, roughness: s.roughness, kind: kindOf?.(s.name) ?? guess(s.name), side: s.side, cut: s.alphaTest || undefined, vertexColors: s.vertexColors }); c.name = s.name; done.set(s, c) } return c }
    m.material = Array.isArray(m.material) ? m.material.map(one) : one(m.material)
  }); return root
}
void output
