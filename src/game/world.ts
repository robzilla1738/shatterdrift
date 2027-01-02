// One place, loaded and standing: its rules, its looks and its own scene. The game keeps one at a time.
import * as THREE from 'three/webgpu'
import type { MapData, MapId, MapView, Quality, V3 } from '../core/types'
import type { Engine } from '../render/engine'
import { MAPS } from '../world/maps'
export class World {
  readonly scene = new THREE.Scene(); data!: MapData; view!: MapView; t = 0
  private constructor(readonly id: MapId, readonly quality: Quality) {}
  static async load(e: Engine, id: MapId, q: Quality, say: (x: number, word: string) => void = () => {}) {
    const w = new World(id, q), M = MAPS[id]; say(0.05, 'Carving the land'); w.data = await M.data(); say(0.3, 'Sowing the grass'); w.view = await M.view(e, w.scene, q); w.scene.add(w.view.root); say(1, 'Letting in the light'); return w
  }
  /** The floor at a place, searched from the top down; `or` where there is none. */
  floor(x: number, z: number, or = 0, under = 1e9) {
    const g = this.data.ground, p = g.getAttribute('position'), ix = g.index, n = ix ? ix.count : p.count; let y = -1e9
    for (let i = 0; i < n; i += 3) {
      const a = ix ? ix.getX(i) : i, b = ix ? ix.getX(i + 1) : i + 1, c = ix ? ix.getX(i + 2) : i + 2, ax = p.getX(a), az = p.getZ(a), bx = p.getX(b), bz = p.getZ(b), cx = p.getX(c), cz = p.getZ(c)
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-9) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d; if (u < -1e-4 || v < -1e-4 || u + v > 1.0001) continue
      const h = u * p.getY(a) + v * p.getY(b) + (1 - u - v) * p.getY(c); if (h > y && h < under) y = h
    }
    return y > -1e8 ? y : or
  }
  stand(x: number, z: number, or = 0): V3 { return { x, y: this.floor(x, z, or), z } }
  dispose() { const s = this.scene; shed(s, true); this.view?.dispose(); s.clear(); s.background = s.environment = null }
}
/** The renderer keeps whatever was drawn until its material or shape says goodbye. What is shared is simply made again when next seen. */
export function shed(o: THREE.Object3D, shapes = false) { o.traverse((x) => { const m = x as THREE.Mesh; if (!m.isMesh) return; if (shapes) m.geometry.dispose(); if (Array.isArray(m.material)) m.material.forEach((k) => k.dispose()); else m.material.dispose() }) }
