// Second pass over a packed figure or prop file: keeps the nearest shape to the triangle, makes the middle and far ones truly light (hard edges stopped pack.mjs there),
// and lets all three share one list of points, so file and graphics memory shrink by about half. usage: node tools/heroes/slim.mjs in.glb out.glb [share of level 1] [share of level 2]
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions'; import { prune } from '@gltf-transform/functions'; import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import fs from 'node:fs'
const [src, out, s1 = 0.4, s2 = 0.14] = process.argv.slice(2), share = [1, +s1, +s2]; await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready])
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder }), doc = await io.read(src), root = doc.getRoot(), nodes = new Map(root.listNodes().filter((n) => n.getMesh()).map((n) => [n.getName(), n])), sizes = [0, 0, 0], was = [0, 0, 0]
const keep = { eye: 2.4, skin: 1.25, glow: 1, glowl: 1, crystal: 1.4, tree: 1 }, slack = [0, 0.02, 0.08]
for (const [name, node] of nodes) {
  if (!name.endsWith('_L0')) continue; const base = name.slice(0, -3), mat = base.split('_').pop(), p = node.getMesh().listPrimitives()[0], idx = [new Uint32Array(p.getIndices().getArray())], sem = p.listSemantics(), at = Object.fromEntries(sem.map((s) => [s, p.getAttribute(s)])), n = at.POSITION.getCount(), P = at.POSITION, pos = new Float32Array(n * 3), t = []
  for (let i = 0; i < n; i++) pos.set(P.getElement(i, t), i * 3)
  const nor = at.NORMAL, uv = at.TEXCOORD_0, J = at.JOINTS_0, W = at.WEIGHTS_0, a = new Float32Array(n * 8), q = [], w = []
  for (let i = 0; i < n; i++) { nor.getElement(i, t); uv.getElement(i, q); a.set([t[0], t[1], t[2], q[0] * 8, q[1] * 8], i * 8); if (J) { J.getElement(i, t); W.getElement(i, w); for (let k = 0; k < 3; k++) { let x = 0; for (let c = 0; c < 4; c++) { const h = Math.sin((t[c] + 1) * (12.9898 + k * 37.719)) * 43758.5453; x += w[c] * (h - Math.floor(h)) } a[i * 8 + 5 + k] = x } } }
  for (let l = 1; l < 3; l++) {
    const old = nodes.get(`${base}_L${l}`).getMesh().listPrimitives()[0], goal = Math.round(idx[0].length / 3 * Math.min(1, share[l] * (keep[mat] ?? 1))) * 3
    if (mat === 'leaf' || mat === 'tree') { // leaves are chosen blade by blade already; only find the same points again
      const find = new Map(), key = (g, i) => [...g.getAttribute('POSITION').getElement(i, []), ...g.getAttribute('NORMAL').getElement(i, []), ...g.getAttribute('TEXCOORD_0').getElement(i, [])].map((x) => x.toFixed(4)).join(); for (let i = 0; i < n; i++) find.set(key(p, i), i); const o = old.getIndices().getArray(), r = new Uint32Array(o.length); let bad = 0; for (let i = 0; i < o.length; i++) { const v = find.get(key(old, o[i])); if (v === undefined) bad++; r[i] = v ?? 0 } if (bad) console.log('  lost points', base, l, bad); idx[l] = r; if (!bad) continue }
    idx[l] = MeshoptSimplifier.simplifyWithAttributes(idx[0], pos, 3, a, 8, l === 1 ? [0.22, 0.22, 0.22, 0.16, 0.16, 0.25, 0.25, 0.25] : [0.1, 0.1, 0.1, 0.06, 0.06, 0.12, 0.12, 0.12], null, Math.max(goal, 36), slack[l], l === 2 ? ['Permissive', 'Prune'] : ['Permissive'])[0]
  }
  // far points first, then middle, then near, each in the order its triangles ask for them
  const map = new Int32Array(n).fill(-1), use = []; for (let l = 2; l >= 0; l--) { idx[l] = reorder(idx[l]); for (const v of idx[l]) if (map[v] < 0) { map[v] = use.length; use.push(v) } }
  const acc = {}; for (const s of sem) { const o = at[s], k = o.getElementSize(), A = o.getArray(), b = new A.constructor(use.length * k); use.forEach((v, i) => { for (let c = 0; c < k; c++) b[i * k + c] = A[v * k + c] }); acc[s] = doc.createAccessor().setType(o.getType()).setArray(b).setNormalized(o.getNormalized()).setBuffer(root.listBuffers()[0]) }
  for (let l = 0; l < 3; l++) { const m = nodes.get(`${base}_L${l}`).getMesh(), r = m.listPrimitives()[0]; was[l] += r.getIndices().getCount() / 3; sizes[l] += idx[l].length / 3; const ix = idx[l].map((v) => map[v]), top = ix.reduce((x, y) => Math.max(x, y), 0); r.setIndices(doc.createAccessor().setType('SCALAR').setArray(top < 65535 ? new Uint16Array(ix) : ix).setBuffer(root.listBuffers()[0])); for (const s of sem) r.setAttribute(s, acc[s]) }
}
/** Triangles in an order the card's small memory likes; points keep their numbers. A greedy walk, good enough and simple. */
function reorder(ix) {
  const o = new Uint32Array(ix.length)
  const nt = ix.length / 3, of = new Map(); for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) { const v = ix[t * 3 + k]; const l = of.get(v); if (l) l.push(t); else of.set(v, [t]) }
  const done = new Uint8Array(nt), fifo = []; let w = 0, scan = 0
  const score = (t) => { let s = 0; for (let k = 0; k < 3; k++) { const v = ix[t * 3 + k], i = fifo.lastIndexOf(v); if (i >= 0) s += 1 + (i - fifo.length + 16) / 16; s += 0.5 / Math.sqrt(live.get(v)) } return s }, live = new Map([...of].map(([v, l]) => [v, l.length]))
  while (w < nt) { let b = -1, bs = -1; for (const v of fifo) for (const t of of.get(v)) if (!done[t]) { const s = score(t); if (s > bs) { bs = s; b = t } } if (b < 0) { while (done[scan]) scan++; b = scan } done[b] = 1; for (let k = 0; k < 3; k++) { const v = ix[b * 3 + k]; o[w * 3 + k] = v; live.set(v, live.get(v) - 1); const i = fifo.indexOf(v); if (i >= 0) fifo.splice(i, 1); fifo.push(v); if (fifo.length > 16) fifo.shift() } w++ } return o
}
await doc.transform(prune({ keepAttributes: true, keepLeaves: true })); if (!root.listExtensionsUsed().some((e) => e.extensionName === 'EXT_meshopt_compression')) doc.createExtension(EXTMeshoptCompression).setRequired(true); for (const e of root.listExtensionsUsed()) if (e.extensionName === 'EXT_meshopt_compression') e.setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
const size = fs.statSync(src).size; await io.write(out, doc); console.log(out, (size / 1024 | 0) + ' -> ' + (fs.statSync(out).size / 1024 | 0) + ' KB', 'triangles', was.join(' / '), '->', sizes.join(' / '))
