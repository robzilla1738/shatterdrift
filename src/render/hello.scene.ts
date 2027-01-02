import * as THREE from 'three/webgpu'
/** A first light: proves the renderer, loader and picture tool. Scenes set `window.ready` and offer `window.step(dt)` so pictures are repeatable. */
export default async function (canvas: HTMLCanvasElement) {
  const r = new THREE.WebGPURenderer({ canvas, antialias: true }); await r.init(); r.setSize(innerWidth, innerHeight, false)
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 100); s.background = new THREE.Color(0x88aacc); c.position.set(0, 1, 4)
  const m = new THREE.Mesh(new THREE.TorusKnotGeometry(0.7, 0.25, 200, 32), new THREE.MeshToonNodeMaterial({ color: 0x44cc77 })); s.add(m); s.add(new THREE.HemisphereLight(0xffffff, 0x334455, 1), new THREE.DirectionalLight(0xffeecc, 3))
  const w = window as any; w.step = async (dt: number) => { m.rotation.y += dt; await r.renderAsync(s, c) }; await w.step(0.3); w.backend = (r.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2'; w.ready = true
}
