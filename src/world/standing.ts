// The carved things that stand at each place worth holding: where, how large, and the plain boxes the rules meet there. No renderer: dressing.ts shows them, the maps' solids read the same list.
import type { Solid } from './land'
export type Stand = { name: 'wellhead' | 'wellstone_a' | 'wellstone_b' | 'wellstone_c' | 'shrine' | 'anvil' | 'campstone'; x: number; z: number; yaw: number; s: number; /** Which place it belongs to: goals in their order (without the Titan's bed), then camps. */ of: number }
type Goal = { kind: string; x: number; z: number; r: number; /** Turn of a well's standing stones. */ turn?: number }
/** Half width, height, half depth, then the middle of the foot: right, up, ahead. */
const BOX: Record<Stand['name'], [number, number, number, number, number, number][]> = {
  wellhead: [], wellstone_a: [[0.46, 2.15, 0.3, 0, -0.2, 0]], wellstone_b: [[0.44, 2.1, 0.3, 0, -0.2, 0]], wellstone_c: [[0.5, 1.1, 0.36, 0, -0.2, 0]],
  shrine: [[0.32, 2.7, 0.32, -1.22, 0, -0.1], [0.32, 2.7, 0.32, 1.22, 0, -0.1], [1.66, 0.5, 0.33, 0, 2.6, -0.1], [0.5, 0.95, 0.33, 0, -0.1, 0.18], [1.6, 0.36, 0.78, 0, -0.1, 0]],
  anvil: [[1.15, 0.36, 0.78, 0, -0.1, 0], [0.45, 0.8, 0.34, 0, 0.24, 0], [0.85, 0.42, 0.32, 0.05, 0.9, 0]], campstone: [[0.48, 2.0, 0.38, 0, -0.2, -0.05]],
}
export function standing(goals: readonly Goal[], camps: readonly { x: number; z: number; yaw: number }[]): Stand[] {
  const out: Stand[] = [], list = goals.filter((g) => g.kind !== 'titan'); list.forEach((g, of) => {
    const f = Math.atan2(-g.x, -g.z) || 0, put = (name: Stand['name'], a: number, q: number, s: number, yaw: number) => out.push({ name, x: g.x + Math.sin(a) * q, z: g.z + Math.cos(a) * q, yaw, s, of })
    // tall pair and low pair about a well, the same from either side
    if (g.kind === 'well') { put('wellhead', 0, 0, 1, f); for (let k = 0; k < 4; k++) { const a = (g.turn ?? 0.6) + k * Math.PI / 2; put(k % 2 ? 'wellstone_c' : g.r > 4.8 ? 'wellstone_b' : 'wellstone_a', a, g.r + 1.25, k % 2 ? 1.05 : 1.3, a + Math.PI) } }
    if (g.kind === 'shrine') put('shrine', f + Math.PI, 1.3, 1.2, f); if (g.kind === 'anvil') put('anvil', f + Math.PI, 1.55, 1.15, f) // the middle stays free to stand in
  }); camps.forEach((c, i) => out.push({ name: 'campstone', x: c.x - Math.sin(c.yaw) * 3.9, z: c.z - Math.cos(c.yaw) * 3.9, yaw: c.yaw, s: 1.45, of: list.length + i })); return out
}
/** The boxes of all of them, for the ground the rules run on. */
export function standSolids(s: Solid, l: readonly Stand[], land: (x: number, z: number) => number) { for (const o of l) { const c = Math.cos(o.yaw), q = Math.sin(o.yaw), y = land(o.x, o.z); for (const [w, h, d, x, up, z] of BOX[o.name]) s.block(o.x + (x * c + z * q) * o.s, y + up * o.s, o.z + (z * c - x * q) * o.s, w * o.s, h * o.s, d * o.s, o.yaw, 1) } }
