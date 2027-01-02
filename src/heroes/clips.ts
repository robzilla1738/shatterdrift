import * as THREE from 'three/webgpu'
import { loadGLB } from '../render/load'
import { qmix, type F } from './math'
// The shared clips, laid out as even frames so that any pose is two table reads and a blend.
export const BONES = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', ...['l', 'r'].flatMap((s) => [`clavicle_${s}`, `upperarm_${s}`, `lowerarm_${s}`, `hand_${s}`, ...['index', 'middle', 'pinky', 'ring', 'thumb'].flatMap((f) => [1, 2, 3].map((k) => `${f}_0${k}_${s}`))]), ...['l', 'r'].flatMap((s) => [`thigh_${s}`, `calf_${s}`, `foot_${s}`, `ball_${s}`])]
export const NB = BONES.length, at = (n: string) => BONES.indexOf(n)
export const PARENT = BONES.map((n) => { const m = /^(index|middle|pinky|ring|thumb)_0(\d)_(.)$/.exec(n), s = n.slice(-2); if (m) return m[2] === '1' ? at('hand' + s) : at(`${m[1]}_0${+m[2] - 1}${s}`); const p: Record<string, string> = { pelvis: 'root', spine_01: 'pelvis', spine_02: 'spine_01', spine_03: 'spine_02', neck_01: 'spine_03', Head: 'neck_01', clavicle: 'spine_03', upperarm: 'clavicle' + s, lowerarm: 'upperarm' + s, hand: 'lowerarm' + s, thigh: 'pelvis', calf: 'thigh' + s, foot: 'calf' + s, ball: 'foot' + s }; return n === 'root' ? -1 : at(p[n] ?? p[n.slice(0, -2)]) })
/** q: 53 turns a frame; p: pelvis place a frame, as shares of the library body. */
export type Clip = { name: string; n: number; dur: number; q: Float32Array; p: Float32Array }
export const FPS = 30
const files = new Map<string, Promise<Map<string, Clip>>>()
/** The shared clips, and with a second file a hero's own: a clip named `<name>_<kind>` there stands in for `<name>`. */
export async function loadClips(own?: string, kind = ''): Promise<Map<string, Clip>> {
  const all = await read('heroes/clips.glb'); if (!own) return all; const m = new Map(all), mine = await read(own); for (const [k, c] of mine) { m.set(k, c); if (k.endsWith('_' + kind)) m.set(k.slice(0, -kind.length - 1), c) } return m
}
const read = (url: string) => { let p = files.get(url); if (!p) files.set(url, p = loadGLB(url).then((g) => {
  const m = new Map<string, Clip>(), node = (n: string) => g.scene.getObjectByName(n)!
  for (const a of g.animations) {
    const n = Math.max(2, Math.round(a.duration * FPS) + 1), c: Clip = { name: a.name, n, dur: (n - 1) / FPS, q: new Float32Array(n * NB * 4), p: new Float32Array(n * 3) }
    for (let b = 0; b < NB; b++) {
      const t = a.tracks.find((t) => t.name === `${BONES[b]}.quaternion`), i = t && (t as any).createInterpolant ? (t as any).createInterpolant() as THREE.Interpolant : null, r = node(BONES[b]).quaternion
      for (let f = 0; f < n; f++) if (i) c.q.set(i.evaluate(f / FPS) as any, (f * NB + b) * 4); else r.toArray(c.q, (f * NB + b) * 4)
    }
    const t = a.tracks.find((t) => t.name === 'pelvis.position') as any, i = t?.createInterpolant(); for (let f = 0; f < n; f++) if (i) c.p.set(i.evaluate(f / FPS), f * 3); else node('pelvis').position.toArray(c.p, f * 3)
    m.set(a.name, c)
  }
  return m
})); return p }
/** A whole-body pose: 53 turns then the pelvis place. */
export const makePose = () => new Float32Array(NB * 4 + 3)
export const PP = NB * 4
/** Pose at second t; loops wrap, others hold their ends. */
export function sample(o: F, c: Clip, t: number, loop: boolean) {
  let x = t * FPS; const m = c.n - 1; x = loop ? ((x % m) + m) % m : x < 0 ? 0 : x > m ? m : x; const i = Math.min(x | 0, m - 1), f = x - i, a = i * NB * 4, b = a + NB * 4
  for (let k = 0; k < NB * 4; k += 4) qmix(o, k, c.q, a + k, c.q, b + k, f)
  for (let k = 0; k < 3; k++) o[PP + k] = c.p[i * 3 + k] * (1 - f) + c.p[i * 3 + 3 + k] * f
}
export function blend(o: F, b: F, t: number) { if (t <= 0) return; for (let k = 0; k < PP; k += 4) qmix(o, k, o, k, b, k, t); for (let k = PP; k < PP + 3; k++) o[k] += (b[k] - o[k]) * t }
