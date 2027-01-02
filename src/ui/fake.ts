import * as THREE from 'three/webgpu'
import { NOBODY, WILD, type Fighter, type Goal, type Kind, type MapData, type Match, type V3 } from '../core/types'
// A make-believe match and headland, so the interface can be looked at alone.
const cds = () => ({ q: 0, e: 0, r: 0, shift: 0, alt: 0, relic: 0 })
const body = (id: number, kind: Kind, team: number, name: string, x: number, z: number, o: Partial<Fighter> = {}): Fighter => ({ id, kind, team, bot: id > 0, tier: 1, name, p: { x, y: 0, z }, v: { x: 0, y: 0, z: 0 }, yaw: 0, aim: { x: 0, y: 0, z: 1 }, at: { x: 0, y: 0, z: 9 }, stance: 'ground', stanceT: 0, grounded: true, n: { x: 0, y: 1, z: 0 }, hp: 100, hpMax: 100, broken: false, energy: 85, act: '', actT: 0, seq: 0, dir: { x: 0, y: 0, z: 1 }, cd: cds(), cdMax: { q: 6, e: 9, r: 1, shift: 5, alt: 7, relic: 45 }, ult: 0, stop: 0, stun: 0, mag: 0, combo: 0, level: 4, xp: 0, relics: [], shards: 0, hook: null, carrying: '', kos: 0, falls: 0, assists: 0, rescues: 0, dealt: 0, streak: 0, score: 0, backT: 0, safe: 0, x: {}, ...o })
const goal = (id: string, kind: Goal['kind'], x: number, z: number, team: number, hold: number, open = true): Goal => ({ id, kind, p: { x, y: 1, z }, r: 7, team, hold, open, t: 0, value: 1 })
export function fakeMatch(map: 'crest' | 'hollow' = 'crest'): Match {
  const f = [
    body(0, 'wren', 0, 'You', 0, -6, { hp: 100, ult: 0.72, shards: 14, relics: ['greaves', 'prism'], kos: 11, falls: 6, assists: 8, rescues: 3, dealt: 3120, score: 412, level: 7 }), body(1, 'sera', 0, 'Isolde', -9, 9, { hp: 64, ult: 1, kos: 6, falls: 7, assists: 14, rescues: 6, dealt: 2240, score: 365, relics: ['feather', 'cloak'], level: 7 }), body(2, 'bastion', 0, 'Ironwake', 12, 22, { hp: 22, kos: 8, falls: 9, assists: 5, rescues: 4, dealt: 3390, score: 338, relics: ['leadcore', 'mantle'], level: 6 }),
    body(3, 'vane', 1, 'Quill', -3.4, 8, { hp: 78, kos: 9, falls: 8, assists: 7, rescues: 1, dealt: 2810, score: 371, relics: ['sash', 'anklets'], level: 7 }), body(4, 'kael', 1, 'Brandt', 3.6, 7, { hp: 31, kos: 10, falls: 10, assists: 4, dealt: 3470, score: 352, relics: ['greaves', 'prism'], level: 6 }), body(5, 'sera', 1, 'Maren', 17, 30, { hp: 90, kos: 4, falls: 9, assists: 11, rescues: 5, dealt: 1890, score: 281, relics: ['feather'], level: 6 }),
    body(6, 'golem', WILD, 'Golem', -24, 30, { hp: 70 }),
  ]
  return { mode: 'war', map, size: map === 'hollow' ? 2 : 3, seed: 1, tick: 0, t: 12, clock: 1485, phase: 'play', act: 1, score: [184, 151], winner: NOBODY, f, pads: [], proj: [], zones: [], goals: [goal('a', 'well', -26, 18, 0, 0.8), goal('b', 'well', 4, 34, NOBODY, -0.35), goal('c', 'well', 30, 10, 1, -1), goal('k', 'crown', 10, 52, NOBODY, 0, false)], events: [], pace: 1, you: 0 }
}
export function fakeMap(): MapData {
  const N = 90, S = 130, pos: number[] = [], idx: number[] = [], surf: number[] = [], at = (i: number, j: number) => { const x = (i / N - 0.5) * S, z = (j / N - 0.5) * S + 18, a = Math.atan2(x, z - 18), r = Math.hypot(x, z - 18), edge = 46 + 7 * Math.sin(a * 3 + 1) + 4 * Math.sin(a * 7) + 2 * Math.sin(a * 13), y = 2.2 * Math.sin(x * 0.07) * Math.cos(z * 0.06) + 7 * Math.exp(-(((x + 22) ** 2 + (z - 44) ** 2) / 160)) + 5 * Math.exp(-(((x - 26) ** 2 + (z - 2) ** 2) / 90)); return { x, z, y, in: r < edge } }
  for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const q = at(i, j); pos.push(q.x, q.y, q.z) }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = at(i, j); if (!q.in) continue; const a = j * (N + 1) + i; idx.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2); const s = Math.abs(q.x - 8 - 9 * Math.sin(q.z * 0.09)) < 2.4 && q.z < 40 ? 4 : q.y > 4.2 ? 1 : 0; surf.push(s, s) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx)
  return { id: 'crest', name: 'Titan’s Crest', sky: 'day', ground: g, surf: new Uint8Array(surf), spawns: [], goals: [], camps: [], rails: [], geysers: [], blast: { c: { x: 0, y: 0, z: 18 }, r: 130, lo: -40, hi: 90 }, nav: [], breaks: [] }
}
export class FakeEye {
  cam = new THREE.PerspectiveCamera(60, 1, 0.1, 400); yaw = 0; fov = 60; spread = 0; private v = new THREE.Vector3()
  constructor() { this.cam.position.set(-1.4, 3.1, -13); this.cam.lookAt(0, 1.3, 8); this.size() }
  size() { this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix(); this.cam.updateMatrixWorld() }
  follow(p: V3, yaw: number) { this.yaw = yaw; const s = Math.sin(yaw), c = Math.cos(yaw); this.cam.position.set(p.x - s * 6 - c * 0.9, p.y + 3, p.z - c * 6 + s * 0.9); this.cam.lookAt(p.x + s * 10 - c * 0.9, p.y + 1.3, p.z + c * 10 + s * 0.9); this.cam.updateMatrixWorld() }
  project = (p: V3) => { this.v.set(p.x, p.y, p.z).project(this.cam); return { x: (this.v.x + 1) / 2 * innerWidth, y: (1 - this.v.y) / 2 * innerHeight, z: this.v.z } }
}
