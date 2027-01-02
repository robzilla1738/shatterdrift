import * as THREE from 'three/webgpu'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
// Strict hosts refuse fetch() of blob: addresses, so pictures inside models load as plain images.
const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder as any).register((p) => { p.textureLoader = new THREE.TextureLoader(p.options.manager) as any; return { name: 'plain_pictures' } }), tl = new THREE.TextureLoader(), G = new Map<string, Promise<GLTF>>(), P = new Map<string, Promise<THREE.Texture>>()
/** A GLB from public/ (meshopt and webp are fine), fetched once; clone with SkeletonUtils before changing it. */
export const loadGLB = (url: string) => { let p = G.get(url); if (!p) G.set(url, (p = gl.loadAsync(url))); return p }
/** A picture from public/; `srgb` for colour, leave out for normals, masks and packed maps. */
export const loadTex = (url: string, o: { srgb?: boolean; repeat?: boolean; aniso?: number; flipY?: boolean } = {}) => {
  const k = url + JSON.stringify(o); let p = P.get(k)
  if (!p) P.set(k, (p = tl.loadAsync(url).then((t) => { t.colorSpace = o.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (o.repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = o.aniso ?? 8; t.flipY = o.flipY ?? true; return t }))); return p
}
