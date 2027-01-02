import * as THREE from 'three/webgpu'
import { loadKit } from './kit'
import { firBake, FIR_TILE, FIRS } from './firs'
/** Draws the far-tree pictures; used by tools/nature/bake.sh. */
export default async function (canvas: HTMLCanvasElement) {
  const r = new THREE.WebGPURenderer({ canvas, antialias: false }); await r.init(); r.setPixelRatio(1); r.setSize(innerWidth, innerHeight, false); await loadKit(undefined, true); const s = new THREE.Scene(), c = new THREE.OrthographicCamera(0, FIR_TILE.w * FIRS, FIR_TILE.h, 0, -20, 20); s.add(firBake(+(new URLSearchParams(location.search).get('pass') ?? 0))); r.setClearColor(0, 1)
  Object.assign(window, { step() {}, backend: 'bake', ready: true, async grab(W: number, H: number) { const t = new THREE.RenderTarget(W, H, { type: THREE.UnsignedByteType }); r.setRenderTarget(t); r.render(s, c); r.setRenderTarget(null); return await r.readRenderTargetPixelsAsync(t, 0, 0, W, H) } })
}
