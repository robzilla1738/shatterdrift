import * as THREE from 'three/webgpu'
// Stand-in until src/render/cel.ts is here: see stage.ts.
export const MATS = ['skin', 'cloth', 'leather', 'metal', 'hair', 'crystal', 'stone', 'eye', 'glow'] as const
export type Mat = (typeof MATS)[number]
export type Dress = (name: Mat, map: THREE.Texture) => { body: THREE.Material; ink?: THREE.Material }
