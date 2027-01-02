import * as THREE from 'three/webgpu'
import type { Fighter, Kind } from '../core/types'
import { clamp, ease } from './math'
// A face that lives. The figures carry a handful of expressions (tools/blender/face.py); what a body is doing decides how they are mixed, and the eyes look where it looks.
export const FACES = ['brow_up', 'brow_in', 'brow_down', 'smile', 'smirk', 'grit', 'open'] as const
export type Mood = Partial<Record<(typeof FACES)[number] | 'lids', number>>
/** Whole moods by name, for menus and the winners. */
export const MOOD = {
  calm: {}, focus: { brow_down: 0.5 }, effort: { brow_down: 0.8, grit: 0.75 }, shout: { brow_down: 0.75, open: 1, grit: 0.25 }, pain: { brow_in: 0.95, grit: 0.85, lids: 0.8 }, fear: { brow_up: 0.9, open: 0.7 },
  dazed: { brow_in: 0.8, open: 0.3, lids: 0.45 }, joy: { smile: 1, brow_up: 0.35, open: 0.3 }, glad: { smile: 0.75, brow_up: 0.2 }, sly: { smirk: 1, brow_down: 0.3 }, gone: { lids: 1, open: 0.25, brow_in: 0.3 }, struggle: { brow_down: 0.4, brow_in: 0.5, grit: 1, lids: 0.35 },
} satisfies Record<string, Mood>
/** How each wears their face at rest, and how much they show. */
const NATURE: Partial<Record<Kind, { rest: Mood; show: number }>> = { wren: { rest: { brow_down: 0.12, smile: 0.1 }, show: 0.95 }, vane: { rest: { smirk: 0.45, brow_up: 0.1 }, show: 1.05 }, sera: { rest: { smile: 0.22 }, show: 0.75 }, kael: { rest: { smirk: 0.25, brow_down: 0.15 }, show: 1.1 } }
/** What crosses a face while a pose plays: clip, then [from, to, mood] in seconds. */
const SCENES: Record<string, [number, number, keyof typeof MOOD][]> = {
  pose_wren: [[3.2, 4.25, 'focus'], [4.25, 5.7, 'glad']], pose_vane: [[2.9, 3.7, 'glad'], [4.2, 6, 'sly']], pose_sera: [[3.3, 5.4, 'glad']], pose_kael: [[2.9, 3.35, 'effort'], [3.5, 4.9, 'focus'], [5, 6.4, 'sly']],
  win_wren: [[0.3, 0.6, 'focus'], [0.6, 1.5, 'shout'], [1.5, 1e9, 'joy']], win_vane: [[0.9, 2, 'joy'], [2.4, 1e9, 'sly']], win_sera: [[0.7, 1e9, 'glad']], win_kael: [[0.3, 1.1, 'effort'], [1.3, 2.3, 'shout'], [2.3, 1e9, 'joy']],
  idle_kael: [[4.3, 5.9, 'focus']], idle_vane: [[2, 3.2, 'glad']],
}
const WILD = new Set(['r', 'riposte', 'knee', 'slam']), HEAVY = new Set(['basic', 'alt', 'q', 'e'])

export class Face {
  /** A mood held from outside ('' lets the body decide). */ mood: keyof typeof MOOD | '' = ''
  /** Where the eyes go instead of along the aim, in the world. */ at: THREE.Vector3 | null = null
  /** How shut the lids are because of the mood. */ lids = 0
  /** What the eye's material reads: turn to its left and up, radians. */ readonly gaze = new THREE.Vector2()
  private now = new Float32Array(FACES.length); private dart = new THREE.Vector2(); private dartT = 0; private ache = 0; private sets: number[][] = []; private orders: number[][] = []; private rest = new THREE.Quaternion(); private q = new THREE.Quaternion(); private v = new THREE.Vector3(); private seed = 1
  constructor(private kind: Kind, private head: THREE.Object3D, meshes: THREE.Mesh[]) {
    for (const m of meshes) if (m.morphTargetInfluences && m.morphTargetDictionary) { this.sets.push(m.morphTargetInfluences); this.orders.push(FACES.map((n, i) => m.morphTargetDictionary![n] ?? (i < m.morphTargetInfluences!.length ? i : -1))) }
    head.getWorldQuaternion(this.rest).invert()
  }
  /** The pose being played and how far it is, or ''. */ scene = ''; sceneT = 0
  get alive() { return this.sets.length > 0 }
  hurt(power: number) { this.ache = Math.max(this.ache, 0.25 + power * 0.35) }
  private chance() { this.seed = (this.seed * 16807) % 2147483647; return this.seed / 2147483647 }
  private feel(f: Fighter): Mood {
    if (this.mood) return MOOD[this.mood]; const s = f.stance
    if (this.scene) { for (const [a, b, m] of SCENES[this.scene] ?? []) if (this.sceneT >= a && this.sceneT < b) return MOOD[m]; return MOOD.calm }
    if (s === 'dead') return MOOD.gone; if (this.ache > 0) return MOOD.pain; if (s === 'stun') return MOOD.dazed; if (s === 'held') return MOOD.struggle; if (s === 'tumble') return f.stanceT < 24 ? MOOD.pain : MOOD.fear
    if (WILD.has(f.act)) return MOOD.shout; if (HEAVY.has(f.act)) return f.act === 'basic' && f.seq < 2 ? MOOD.focus : MOOD.effort; if (f.act) return MOOD.focus
    if (s === 'air' && f.v.y < -17) return MOOD.fear; if (f.broken) return MOOD.dazed; if (f.combo > 2) return this.kind === 'vane' || this.kind === 'kael' ? MOOD.sly : MOOD.focus; return MOOD.calm
  }
  /** `yaw` and `pitch`: what is left for the eyes to turn once chest and head have done their part. */
  update(f: Fighter, dt: number, yaw: number, pitch: number) {
    this.ache = Math.max(0, this.ache - dt); const m = this.feel(f) as Record<string, number>, n = NATURE[this.kind], calm = m === MOOD.calm || m === MOOD.focus, rest = (n?.rest ?? {}) as Record<string, number>, show = n?.show ?? 1
    for (let i = 0; i < FACES.length; i++) { const k = FACES[i], to = clamp((m[k] ?? 0) * show + (calm || this.mood ? rest[k] ?? 0 : 0), 0, 1.25), was = this.now[i], x = (this.now[i] = ease(was, to, to > was ? 26 : 8, dt)); for (let j = 0; j < this.sets.length; j++) if (this.orders[j][i] >= 0) this.sets[j][this.orders[j][i]] = x }
    this.lids = ease(this.lids, m.lids ?? 0, 24, dt)
    // small restless jumps, as living eyes make
    this.dartT -= dt; if (this.dartT < 0) { this.dartT = 0.5 + this.chance() * 1.9; const far = this.chance() < 0.25 ? 0.16 : 0.05; this.dart.set((this.chance() - 0.5) * 2 * far, (this.chance() - 0.5) * far) }
    if (this.at && this.scene) { const v = this.v.copy(this.at).sub(this.head.getWorldPosition(this.v2)); this.head.getWorldQuaternion(this.q).multiply(this.rest).invert(); v.applyQuaternion(this.q); yaw = Math.atan2(v.x, v.z); pitch = Math.atan2(v.y, Math.hypot(v.x, v.z)); if (Math.abs(yaw) > 1.2) yaw = pitch = 0 }
    const k = f.stance === 'dead' || f.stance === 'stun' ? 0 : 1; this.gaze.x = ease(this.gaze.x, clamp(yaw * k, -0.5, 0.5) * 0.9 + this.dart.x, 38, dt); this.gaze.y = ease(this.gaze.y, clamp(pitch * k, -0.28, 0.28) * 0.9 + this.dart.y, 38, dt)
  }
  private v2 = new THREE.Vector3()
}
