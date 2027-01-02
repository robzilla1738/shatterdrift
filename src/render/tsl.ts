import * as TSL from 'three/tsl'
/** TSL without its types: node arithmetic chains defeat the shipped declarations. `import { T } from './tsl'; const { vec3, mix } = T`. */
export const T = TSL as any
export type N = any
