import * as THREE from 'three/webgpu'
/** Draws into memory instead of the screen and returns RGBA bytes, top row first. Headless WebGPU has no screen to copy from. */
export async function grab(r: THREE.WebGPURenderer, draw: () => void, W: number, H: number) {
  const t = new THREE.RenderTarget(W, H, { type: THREE.UnsignedByteType }), was = r.getOutputRenderTarget()
  r.setOutputRenderTarget(t); draw(); r.setOutputRenderTarget(was)
  const a = (await r.readRenderTargetPixelsAsync(t, 0, 0, W, H)) as Uint8Array; t.dispose()
  if ((r.backend as any).isWebGPUBackend) return a
  // WebGL hands back the bottom row first.
  const b = new Uint8Array(a.length), n = W * 4; for (let y = 0; y < H; y++) b.set(a.subarray(y * n, y * n + n), (H - 1 - y) * n)
  return b
}
