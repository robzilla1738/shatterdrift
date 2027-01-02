import * as THREE from 'three/webgpu'
import { grab } from './grab'
import { air, fogNode, tickAir, sway, cloudLight } from './air'
export default async function (canvas: HTMLCanvasElement) {
  const r = new THREE.WebGPURenderer({ canvas, antialias: true }); await r.init(); r.setSize(innerWidth, innerHeight, false)
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.1, 1000); s.background = new THREE.Color(0xa9c4dc); c.position.set(0, 3, 9); c.lookAt(0, 1, 0)
  const gm = new THREE.MeshStandardNodeMaterial({ color: 0x668844 }); gm.colorNode = (await import('three/tsl')).vec3(0.1, 0.25, 0.05).mul(cloudLight((await import('three/tsl')).positionWorld)) as any
  const g = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), gm); s.add(g, new THREE.HemisphereLight(0xffffff, 0x334455, 1), new THREE.DirectionalLight(0xffeecc, 3)); s.fogNode = fogNode; air.mist.value = 0.1; air.mistY.value = 0.4; air.mistH.value = 1
  for (let i = 0; i < 9; i++) { const mm = new THREE.MeshStandardNodeMaterial({ color: 0x888888 }), t = (await import('three/tsl')) as any; mm.positionNode = t.positionLocal.add(sway(t.positionWorld, t.positionLocal.y.add(3).mul(0.3))); const m = new THREE.Mesh(new THREE.BoxGeometry(1, 6, 1, 1, 9), mm); m.position.set(-8 + i * 5, 3, -i * i * 4); s.add(m) }
  const w = window as any, draw = () => r.render(s, c); w.step = async (dt: number) => { tickAir(dt); draw() }; await w.step(0.3)
  w.grab = (W: number, H: number) => grab(r, draw, W, H); w.backend = (r.backend as any).isWebGPUBackend ? 'webgpu' : 'webgl2'; w.ready = true
}
