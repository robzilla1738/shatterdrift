import type * as THREE from 'three/webgpu'
import { air } from './air'
import { T, type N } from './tsl'
const { float } = T
/** Four thresholds to a square of two by two pixels, which change places every frame: too fine to see, and gone over two frames. */
const fine = () => { const p = (T.screenCoordinate as N).xy.floor(), x = p.x.add(air.beat).mod(2), y = p.y.mod(2); return x.sub(y).abs().mul(0.5).add(y.mul(0.25)).add(0.125) as N }
/** Lets a solid material melt: `keep` 0..1 is turned into so many of each pixel's four samples (the picture is always drawn with four), and a pattern finer than any grain fills the steps between. So it fades like glass, yet hides and is hidden as a solid, needs no sorting, and layers of it do not add up. `also` is any other condition for being there at all. Call it last: it owns `maskNode` and `opacityNode`. */
export const melting = (m: THREE.NodeMaterial, keep: N, also?: N) => { const k = float(keep).toVar(); m.alphaToCoverage = true; m.opacityNode = k.mul(1.25).sub(0.25).add(fine().mul(0.25)).clamp(0, 1); m.maskNode = also ? also.and(k.greaterThan(0.02)) : k.greaterThan(0.02) }
