import * as THREE from 'three/webgpu'
/** A first light: proves the renderer and the picture tool. Scenes set `window.ready`, offer `window.step(dt)` so pictures are repeatable, and `window.grab(w,h)` which reads the drawn picture back. */
export default async function (canvas: HTMLCanvasElement) {
  const r = new THREE.WebGPURenderer({ canvas, antialias: true }); await r.init(); r.setSize(innerWidth, innerHeight, false)
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100); s.background = new THREE.Color(0x88aacc); c.position.set(0, 0, 4)
  const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.7, 0.25, 200, 32), new THREE.MeshToonNodeMaterial({ color: 0x44cc77 })); s.add(m); s.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1), new THREE.DirectionalLight(0xffeecc, 3))
  const w = window as any, draw = () => r.render(s, c); w.step = async (dt: number) => { m.rotation.y += dt; draw() }; await w.step(0.3)
  w.grab = (W: number, H: number) => grab(r, draw, W, H); w.backend = (r.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2'; w.ready = true
}
/** Draws into memory instead of the screen and returns RGBA bytes, top row first. Headless WebGPU has no screen to copy from. */
export async function grab(r: THREE.WebGPURenderer, draw: () => void, W: number, H: number) {
  const t = new THREE.RenderTarget(W, H, { type: THREE.UnsignedByteType, colorSpace: THREE.SRGBColorSpace }), was = r.getOutputRenderTarget()
  r.setOutputRenderTarget(t); draw(); r.setOutputRenderTarget(was)
  const a = (await r.readRenderTargetPixelsAsync(t, 0, 0, W, H)) as Uint8Array; t.dispose(); return a
}
