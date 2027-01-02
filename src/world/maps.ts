// Every place to fight in. A map keeps its rules (`data`, light, no renderer) apart from its looks (`view`), and both load only when chosen.
import type { Scene } from 'three/webgpu'
import type { MapData, MapId, MapView, Quality } from '../core/types'
import type { Engine } from '../render/engine'
export type MapMaker = {
  /** What the sim needs. Called once per match; keep what is dear to make. */ data(): Promise<MapData>
  /** What is seen. It makes its own sky too (`makeSky`, `sky.apply(scene)`, `engine.setSky(sky)`) and hands back `root`, which the game adds to the scene. `dispose` frees all of it, sky included. */
  view(engine: Engine, scene: Scene, quality: Quality): Promise<MapView>
}
const flat = { data: async () => (await import('../sim/testmap')).flatMap(), view: async (e: Engine, s: Scene, q: Quality) => (await import('./flat')).flatView(e, s, q) }
/** To add a place: a module of its own with `data` and `view`, imported lazily here. */
export const MAPS: Record<MapId, MapMaker> = {
  crest: { data: async () => (await import('./crest_plan')).crestData(), view: async (e, s, q) => (await import('./crest')).crestView(e, s, q) },
  hollow: { data: async () => (await import('./hollow_land')).hollowData(), view: async (e, s, q) => (await import('./hollow')).hollowView(e, s, q) },
  range: { data: async () => (await import('./crest_plan')).rangeData(), view: async (e, s, q) => (await import('./crest')).crestView(e, s, q, true) },
}
