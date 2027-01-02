import * as THREE from 'three/webgpu'
import { Engine } from '../render/engine'
import { makeSky, type SkyName } from '../render/sky'
import type { Quality } from '../core/types'
import { PROPS, Props, SIZE, type Prop } from './props'
// ?scene=props  all of them in a row of rows; &name=anvil&turn=30 one alone; &sky=hollow; &lod=0..2; &drawn=1|0
export default async function (canvas: HTMLCanvasElement) {
  const a = new URLSearchParams(location.search), g = (k: string, d: string) => a.get(k) ?? d, e = await Engine.create(canvas, g('q', 'medium') as Quality); e.auto = false; e.resize(innerWidth, innerHeight)
  const s = new THREE.Scene(), c = new THREE.PerspectiveCamera(+g('fov', '30'), innerWidth / innerHeight, 0.05, 2500), sky = await makeSky(g('sky', 'crest') as SkyName, e.renderer, { quality: e.quality }); sky.apply(s); e.setSky(sky)
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardNodeMaterial({ color: 0x5b6b3a, roughness: 1 })); ground.receiveShadow = true; s.add(ground)
  const P = await Props.load(), one = a.get('name') as Prop | null, names = one ? one.split(',') as Prop[] : [...PROPS], turn = +g('turn', '28') * Math.PI / 180; let x = 0, z = 0, far = 0; const row = one ? 99 : 5
  const list = names.map((n, i) => { const o = P.make(n, a.has('drawn') ? { drawn: g('drawn', '1') === '1' } : {}), q = SIZE[n]; if (i % row === 0 && i) { x = 0; z += 3.6 } x += q.r + 0.2; o.position.set(x, /relic|boon/.test(n) ? 1 : n === 'crown' ? 0.6 : 0, z); x += q.r + 0.2; far = Math.max(far, x); o.rotation.y = turn; if (a.has('lod')) { o.autoUpdate = false; o.levels.forEach((l, k) => (l.object.visible = k === +g('lod', '0'))) } s.add(o); return o })
  const mid = one ? far / 2 : 5, h = one ? Math.max(...names.map((n) => SIZE[n].h)) : 2, d = one ? Math.max(h * 1.35, far / c.aspect) / 2 / Math.tan(c.fov * Math.PI / 360) * +g('dist', '1') + 1 : 17; c.position.set(mid, one ? h * +g('eye', '0.95') + 0.5 : 9, (one ? 0 : z / 2) + d); c.lookAt(mid, one ? (/relic|boon|crown/.test(names[0]) ? 0.9 : h * 0.45) : 0.4, one ? 0 : z / 2)
  const w = window as any; w.engine = e; w.props = P; w.list = list; w.step = async (dt: number) => e.render(s, c, dt); w.grab = (W: number, H: number) => e.grab(s, c, W, H); w.backend = e.backend; w.ready = true
}
