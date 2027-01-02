import * as THREE from 'three/webgpu'
import { T, type N } from '../render/tsl'
import { air } from '../render/air'
const { cameraPosition, dot, Fn, attribute, float, length, positionWorld, fwidth, max, min, mix, renderGroup, smoothstep, texture, uniform, uniformArray, vec3, vec4 } = T
/** The effects' own clock in seconds (slows with the match) and how crowded the air is, 0..1: glare steps back as it fills. */
export const clock = uniform(0).setGroup(renderGroup) as N, crowd = uniform(0).setGroup(renderGroup) as N
export const now = () => clock.value as number

// ---------- colour ----------
/** hot = the heart, mid = the body, deep = the drawn edge, glow = light thrown about it. Linear; above 1.05 it blooms. */
type Ink = [hot: number[], mid: number[], deep: number[], glow: number[]]
const P: Record<string, Ink> = {
  stone: [[0.62, 0.55, 0.43], [0.34, 0.29, 0.22], [0.1, 0.08, 0.06], [0.2, 0.17, 0.12]],
  ice: [[1.5, 2.1, 2.5], [0.3, 0.9, 1.5], [0.03, 0.14, 0.38], [0.14, 0.5, 0.95]],
  bolt: [[2, 3, 3.9], [0.1, 0.72, 2.3], [0.008, 0.05, 0.34], [0.05, 0.42, 1.5]],
  aether: [[1.9, 3.3, 2.1], [0.07, 1.35, 0.36], [0.003, 0.14, 0.05], [0.04, 0.9, 0.24]],
  wind: [[1.35, 2, 1.9], [0.16, 0.95, 0.86], [0.01, 0.2, 0.22], [0.08, 0.62, 0.56]],
  water: [[1.45, 1.85, 2.05], [0.13, 0.6, 1.05], [0.008, 0.09, 0.3], [0.08, 0.42, 0.8]],
  fire: [[3.6, 2.5, 0.95], [2.5, 0.62, 0.05], [0.34, 0.022, 0.008], [1.7, 0.42, 0.06]],
  steel: [[2.1, 1.95, 1.65], [0.95, 0.72, 0.42], [0.1, 0.07, 0.05], [0.7, 0.5, 0.25]],
  void: [[2.5, 1.7, 3.3], [0.85, 0.18, 1.9], [0.07, 0.008, 0.2], [0.5, 0.1, 1.25]],
  ours: [[1.5, 2.2, 2.8], [0.1, 0.55, 1.6], [0.005, 0.05, 0.24], [0.06, 0.32, 1.1]],
  theirs: [[2.5, 1.0, 0.85], [1.45, 0.055, 0.075], [0.2, 0.004, 0.012], [1, 0.05, 0.05]],
  heal: [[2.1, 2.9, 1.5], [0.35, 1.3, 0.2], [0.02, 0.17, 0.03], [0.2, 0.8, 0.13]],
  gold: [[3, 2.5, 1.35], [1.5, 0.85, 0.16], [0.22, 0.09, 0.01], [0.95, 0.55, 0.1]],
  dust: [[0.4, 0.35, 0.27], [0.25, 0.215, 0.165], [0.13, 0.11, 0.095], [0.3, 0.27, 0.2]],
  soil: [[0.2, 0.135, 0.075], [0.09, 0.056, 0.03], [0.03, 0.018, 0.01], [0.05, 0.03, 0.02]],
  smoke: [[0.2, 0.17, 0.16], [0.085, 0.072, 0.075], [0.025, 0.02, 0.026], [0.05, 0.04, 0.05]],
  ink: [[2.6, 2.5, 2.3], [0.012, 0.012, 0.02], [0.004, 0.004, 0.008], [0, 0, 0]],
  foam: [[1.3, 1.42, 1.45], [0.72, 0.9, 1], [0.1, 0.27, 0.45], [0.2, 0.35, 0.45]],
}
export type Hue = 'stone' | 'ice' | 'bolt' | 'aether' | 'wind' | 'water' | 'fire' | 'steel' | 'void' | 'ours' | 'theirs' | 'heal' | 'gold' | 'dust' | 'soil' | 'smoke' | 'ink' | 'foam'
const names = Object.keys(P) as Hue[], slots = names.flatMap((n) => P[n].map((c) => new THREE.Vector4(c[0], c[1], c[2], 0)))
export const HUE = Object.fromEntries(names.map((n, i) => [n, i])) as Record<Hue, number>
/** Light of each hue for lamps, brightest channel 1. */
export const LAMP = names.map((n) => { const g = P[n][1], k = 1 / Math.max(...g); return new THREE.Color(g[0] * k * 0.9 + 0.1, g[1] * k * 0.9 + 0.1, g[2] * k * 0.9 + 0.1) })
const ramp = uniformArray(slots).setGroup(renderGroup) as N
/** Repaints friend and foe, for colour-blind palettes. */
export function teamInk(ours: THREE.Color, theirs: THREE.Color) { for (const [n, c] of [['ours', ours], ['theirs', theirs]] as const) { const m = Math.max(c.r, c.g, c.b, 0.01), i = HUE[n] * 4, v = (k: number, r: number, g: number, b: number) => slots[i + k].set(r, g, b, 0); v(0, c.r / m * 1.6 + 1.1, c.g / m * 1.6 + 1.1, c.b / m * 1.6 + 1.1); v(1, c.r / m * 1.7, c.g / m * 1.7, c.b / m * 1.7); v(2, c.r / m * 0.24, c.g / m * 0.24, c.b / m * 0.24); v(3, c.r / m * 1.15, c.g / m * 1.15, c.b / m * 1.15); LAMP[HUE[n]].setRGB(c.r / m, c.g / m, c.b / m) } }
export const ink = (hue: N, k: number): N => ramp.element(hue.mul(4).add(k + 0.5).toInt()).xyz

/** Ranks of a drawn flame: `v` 0 at its edge .. 1 in its heart. Returns the colour with a clean dark line, body and heart. */
export const bands = Fn(([v, deep, mid, hot, edge, core]: N) => {
  const w = fwidth(v).mul(0.9).add(0.004), a = smoothstep(edge.sub(w), edge.add(w), v), b = smoothstep(core.sub(w), core.add(w), v), lift = smoothstep(edge, core, v)
  return mix(mix(deep, mid.mul(lift.mul(0.45).add(0.72)), a), hot, b)
}) as N
/** Puts a colour (rgb, cover) into the one blend everything uses: covering by `solid`, adding light for the rest. Glare eases in a crowd and at night, and a crowd of hearts turns from white to its own colours. */
export const lay = (ink: N, a: N, solid: N | number = 1): N => { const rgb = ink.sub(min(ink.r, min(ink.g, ink.b)).mul(crowd).mul(0.65)), m = max(rgb.r, max(rgb.g, rgb.b)).max(1e-4), lim = mix(float(4), float(1.1), crowd).mul(mix(0.45, 1, smoothstep(0.12, 0.6, dot(daylight(float(1)), vec3(0.333))))), c = rgb.mul(min(m, lim).div(m)); return vec4(c.mul(a), float(a).mul(solid)) }
/** Light where an effect hangs, for things that only reflect: bands of sun and sky. */
export const daylight = (up: N): N => air.skyColor.mul(0.27).add(air.groundColor.mul(0.08)).add(air.sunColor.mul(0.13).mul(smoothstep(0.42, 0.5, up)))
export const noise = (uv: N): N => texture(air.noise, uv).level(0)
export const aa = (v: N, at: N | number, soft: N | number = 1): N => { const w = fwidth(v).mul(soft).max(0.002); return smoothstep(float(at).sub(w), float(at).add(w), v) }
/** What hangs in the air between the lens and the hero it follows, or whom he fights, thins to a veil; and so does whatever comes near the lens itself. No storm ever hides the two of you. */
const veil = (least: number) => {
  const q = (positionWorld as N).sub(cameraPosition).toVar(), way = (h: N, wide: number): N => { const s = h.xyz.sub(cameraPosition), l2 = max(dot(s, s), 0.01), t = q.dot(s).div(l2).toVar(), off = length(q.sub(s.mul(t))), r = h.w.mul(wide); return mix(float(1), max(smoothstep(r.mul(0.35), r, off), smoothstep(0.86, 1.0, t)).mul(1 - least).add(least), smoothstep(0, 0.2, h.w)) }
  return way(air.hero as N, 2.2).mul(way(air.foe as N, 1.9)).mul(mix(1, smoothstep(0.5, 5, length(q)).mul(0.82).add(0.18), smoothstep(0, 0.2, (air.hero as N).w))) as N
}
/** The one see-through material: rgb already multiplied by cover. */
export function glass(name: string, pos: N, frag: N, side: THREE.Side = THREE.DoubleSide, /** 1 where it must stay whole even before a face. */ whole: N | number = 0) {
  const m = new THREE.MeshBasicNodeMaterial({ side, transparent: true, depthWrite: false, fog: false }); m.name = 'fx ' + name; m.forceSinglePass = true /* three would draw every one twice, back then front; laid over with their own cover it looks the same */; m.positionNode = pos; m.fragmentNode = name === 'floors' ? frag : frag.mul(mix(veil(name === 'shells' ? 0.14 : name === 'bits' ? 0.16 : 0.3), 1, whole))
  m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = m.blendSrcAlpha = THREE.OneFactor; m.blendDst = m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor; return m
}

// ---------- many copies, written once ----------
/** A ring of instances in one buffer, each written at birth and never again; the first `live` places are rewritten every frame for things that move by rule. Rows are vec4s; row 0 is (x, y, z, birth) and `lifeAt` tells which number is the life. */
export class Batch {
  mesh: THREE.Mesh; data: Float32Array; private buf: THREE.InstancedInterleavedBuffer; private stride: number; private head: number; private lo = 1e9; private hi = -1; private till: Float64Array; private liveN = 0; private liveWas = 0; private ends = 0; private top = 0; readonly geo: THREE.InstancedBufferGeometry; o = 0
  constructor(shape: THREE.BufferGeometry, readonly rows: number, readonly cap: number, readonly live: number, readonly lifeAt: number) {
    this.stride = rows * 4; this.data = new Float32Array(cap * this.stride); this.till = new Float64Array(cap).fill(-1); this.head = live; this.top = live; const g = (this.geo = new THREE.InstancedBufferGeometry()); for (const k in shape.attributes) g.setAttribute(k, shape.attributes[k]); g.setIndex(shape.index); g.instanceCount = 0
    this.buf = new THREE.InstancedInterleavedBuffer(this.data, this.stride); for (let i = 0; i < rows; i++) g.setAttribute('a' + i, new THREE.InterleavedBufferAttribute(this.buf, 4, i * 4)); this.mesh = new THREE.Mesh(g); this.mesh.frustumCulled = false
  }
  row(i: number): N { return attribute('a' + i, 'vec4') }
  /** Room for one that is born now and looks after itself: the lowest place whose tenant is gone, so that only the living are drawn. Returns where to write; `end` is when it is over. */
  take(end: number) {
    const T = this.till, t = now(); let i = this.head; while (i < this.cap && T[i] >= t) i++; if (i >= this.cap) { i = this.over >= this.cap ? (this.over = this.live) : this.over; this.over++; this.head = this.cap } else this.head = i + 1 // when all is taken the oldest place gives way
    T[i] = end; if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; if (end > this.ends) this.ends = end; if (i >= this.top) this.top = i + 1; return (this.o = i * this.stride)
  }
  private over = 1e9
  /** Room for one that is rewritten every frame, or -1 when full. */
  hold() { if (this.liveN >= this.live) return -1; return (this.o = this.liveN++ * this.stride) }
  flush(t: number) {
    const b = this.buf, n = this.liveN, s = this.stride, R = b.updateRanges; let any = false
    // Ranges are forgotten by the renderer once sent, never here: out of sight they wait, folded into one.
    if (R.length > 3) { let lo = 1e9, hi = 0; for (const r of R) { lo = Math.min(lo, r.start); hi = Math.max(hi, r.start + r.count) } b.clearUpdateRanges(); b.addUpdateRange(lo, hi - lo) }
    for (let i = n; i < this.liveWas; i++) this.data[i * s + this.lifeAt] = 0
    const l = Math.max(n, this.liveWas); if (l) { b.addUpdateRange(0, l * s); any = true } this.liveWas = n; this.liveN = 0
    if (this.hi >= 0) { b.addUpdateRange(this.lo * s, (this.hi - this.lo + 1) * s); any = true; this.lo = 1e9; this.hi = -1 }
    if (any) b.needsUpdate = true; const on = t < this.ends, T = this.till; this.head = this.live; if (!on) this.top = this.live; else while (this.top > this.live && T[this.top - 1] < t) this.top--
    this.mesh.visible = on || n > 0; this.geo.instanceCount = on ? this.top : n
  }
  clear() { this.data.fill(0); this.till.fill(-1); this.head = this.top = this.live; this.ends = 0; this.liveN = 0; this.liveWas = 0; this.lo = 0; this.hi = this.cap - 1 }
  dispose() { this.geo.dispose(); (this.mesh.material as THREE.Material).dispose() }
}
/** How finely sheets that bend are cut: 1 on strong machines, less on weaker ones. Set before anything is made. */
export const grain = { k: 1 }
/** A flat sheet of w by h cells over uv 0..1. */
export function sheet(w: number, h: number) { if (w * h > 20) { w = Math.round(w * grain.k); h = Math.max(3, Math.round(h * grain.k)) } const g = new THREE.BufferGeometry(), p: number[] = [], u: number[] = [], ix: number[] = []; for (let j = 0; j <= h; j++) for (let i = 0; i <= w; i++) { p.push(i / w, j / h, 0); u.push(i / w, j / h) } for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = j * (w + 1) + i; ix.push(a, a + 1, a + w + 2, a, a + w + 2, a + w + 1) } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); return g }
let seed = 91
export const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
export const between = (a: number, b: number) => a + (b - a) * rnd()
void vec3
