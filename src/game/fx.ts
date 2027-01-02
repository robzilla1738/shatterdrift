// The effects, fetched when the first match is made.
import type { Scene } from 'three/webgpu'
import type { Engine } from '../render/engine'
import type { Fx } from '../fx'
export type { Fx }
export async function makeFx(e: Engine, s: Scene, team: readonly [string, string]): Promise<Fx> { const f = new (await import('../fx')).Fx(e, s); f.teams(...team); return f.load() }
