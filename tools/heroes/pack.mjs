// Finishes a raw figure or clip file: three detail levels, small numbers, meshopt. usage: node tools/heroes/pack.mjs raw.glb out.glb [level-0 share] [level 1] [level 2]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { quantize, resample, prune, dedup, reorder } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process'; import { fileURLToPath } from 'node:url'
const [src, out, ...sh] = process.argv.slice(2), share = [0.64, 0.3, 0.11].map((d, i) => +(sh[i] ?? d)); await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), doc = await io.read(src), root = doc.getRoot(), scene = root.listScenes()[0], buf = root.listBuffers()[0]
const sizes = [0, 0, 0]
// Foliage is many small islands: far levels drop whole blades, the smallest first, never the big ones.
function thin(ix, pos, k) {
  if (k >= 1) return ix; const n = pos.length / 3, up = new Int32Array(n).map((_, i) => i), top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }, at = new Map(); for (let i = 0; i < n; i++) { const q = `${pos[i * 3].toFixed(4)},${pos[i * 3 + 1].toFixed(4)},${pos[i * 3 + 2].toFixed(4)}`; if (at.has(q)) up[top(i)] = top(at.get(q)); else at.set(q, i) } for (let i = 0; i < ix.length; i += 3) { up[top(ix[i + 1])] = top(ix[i]); up[top(ix[i + 2])] = top(ix[i]) }
  const area = new Map(); for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3], u = [0, 1, 2].map((j) => pos[b + j] - pos[a + j]), v = [0, 1, 2].map((j) => pos[c + j] - pos[a + j]), r = top(ix[i]); area.set(r, (area.get(r) ?? 0) + Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2) }
  const s = [...area.values()].sort((a, b) => a - b), mid = s[s.length >> 1] || 1, keepIt = new Map(); let h = 1; for (const [r, a] of area) { h = (h * 16807) % 2147483647; keepIt.set(r, h / 2147483647 < k * Math.max(1, a / mid) ) } const o = []; for (let i = 0; i < ix.length; i += 3) if (keepIt.get(top(ix[i]))) o.push(ix[i], ix[i + 1], ix[i + 2]); return new Uint32Array(o.length ? o : ix.slice(0, 3))
}
// Faces and glowing things keep their shape longest; cloth and straps give way first.
const keep = { eye: 9, skin: 1.6, glow: 1, glowl: 1, crystal: 9, hair: 1, metal: 1, stone: 0.66, cloth: 1.12, leather: 0.95 }, slack = [+(process.env.SLACK || 0.0016), 0.006, 0.03] // SLACK: how far level 0 may stray, as a share of the figure
for (const node of [...root.listNodes()]) {
  const mesh = node.getMesh(); if (!mesh) continue; const name = node.getName(), mat = name.split('_').pop(), skin = node.getSkin(), p = mesh.listPrimitives()[0], pos = p.getAttribute('POSITION').getArray(), nor = p.getAttribute('NORMAL').getArray(), uv = p.getAttribute('TEXCOORD_0').getArray(), n = pos.length / 3, all = new Uint32Array(p.getIndices().getArray())
  // The last three numbers stand for the skin weights: an edge may go only where the bones' pull runs on evenly, so flat cloth keeps the rows it bends by.
  const J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0'), pull = (v, k) => { let x = 0; if (J && W) for (let c = 0; c < 4; c++) { const j = J.getArray()[v * 4 + c], h = Math.sin((j + 1) * (12.9898 + k * 37.719)) * 43758.5453; x += W.getArray()[v * 4 + c] * (h - Math.floor(h)) } return x / (W?.getNormalized() ? (W.getArray() instanceof Uint8Array ? 255 : 65535) : 1) }
  const at = new Float32Array(n * 8); for (let i = 0; i < n; i++) at.set([nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2], uv[i * 2] * 8, uv[i * 2 + 1] * 8, pull(i, 0), pull(i, 1), pull(i, 2)], i * 8)
  for (let l = 0; l < 3; l++) {
    const goal = Math.min(all.length, Math.round(all.length / 3 * share[l] * (keep[mat] ?? 1)) * 3); let idx = all
    if (mat === 'leaf') idx = thin(all, pos, l ? share[l] / share[0] : 1)
    else if (goal < all.length) { [idx] = MeshoptSimplifier.simplifyWithAttributes(all, pos, 3, at, 8, [0.35, 0.35, 0.35, 0.25, 0.25, 0.3, 0.3, 0.3], null, goal, slack[l], l === 2 ? ['Permissive'] : []); if (l === 2 && idx.length > goal * 1.6) [idx] = MeshoptSimplifier.simplifySloppy(all, pos, 3, null, goal, 0.05) }
    sizes[l] += idx.length / 3; const map = new Int32Array(n).fill(-1), use = []; const ni = new Uint32Array(idx.length); for (let i = 0; i < idx.length; i++) { const v = idx[i]; if (map[v] < 0) { map[v] = use.length; use.push(v) } ni[i] = map[v] }
    const take = (a) => { const s = a.getElementSize(), A = a.getArray(), b = new A.constructor(use.length * s); use.forEach((v, i) => { for (let k = 0; k < s; k++) b[i * s + k] = A[v * s + k] }); return doc.createAccessor().setType(a.getType()).setArray(b).setNormalized(a.getNormalized()).setBuffer(buf) }
    const q = doc.createPrimitive().setMaterial(p.getMaterial()).setIndices(doc.createAccessor().setType('SCALAR').setArray(use.length < 65536 ? new Uint16Array(ni) : ni).setBuffer(buf)); for (const s of p.listSemantics()) q.setAttribute(s, take(p.getAttribute(s)))
    if (l === 0) for (const t of p.listTargets()) q.addTarget(doc.createPrimitiveTarget().setAttribute('POSITION', take(t.getAttribute('POSITION'))))
    const m = doc.createMesh(`${name}_L${l}`).addPrimitive(q); if (l === 0) m.setExtras(mesh.getExtras()), q.listTargets().length && m.setWeights(q.listTargets().map(() => 0)); scene.addChild(doc.createNode(`${name}_L${l}`).setMesh(m).setSkin(skin))
  }
  node.dispose(); mesh.dispose()
}
await doc.transform(...(root.listAnimations().length ? [resample({ tolerance: 2e-4 })] : []), dedup({ propertyTypes: ['Accessor', 'Texture'] }), prune({ keepAttributes: true, keepLeaves: true }), quantize({ pattern: /^(NORMAL|TEXCOORD_0|_INK|WEIGHTS_0|JOINTS_0)$/, quantizeNormal: 10, quantizeTexcoord: 14, quantizeGeneric: 10, quantizeWeight: 8 }), reorder({ encoder: MeshoptEncoder }))
// Turns fit in 16-bit numbers.
for (const a of root.listAnimations()) for (const s of a.listSamplers()) { const o = s.getOutput(), A = o.getArray(); if (o.getType() === 'VEC4' && A instanceof Float32Array) o.setArray(Int16Array.from(A, (v) => Math.round(Math.max(-1, Math.min(1, v)) * 32767))).setNormalized(true) }
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
await io.write(out, doc); if (sizes[0]) execFileSync(process.execPath, [fileURLToPath(new URL('./slim.mjs', import.meta.url)), out, out], { stdio: 'inherit' }) // the middle and far shapes made light, on the near one's points
console.log(out, (fs.statSync(out).size / 1024 | 0) + ' KB', sizes[0] ? 'triangles ' + sizes.join(' / ') : root.listAnimations().length + ' clips')
