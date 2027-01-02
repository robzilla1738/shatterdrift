// Fewer questions for every draw. three asks each thing in each picture for all its numbers anew as soon as its material is written in nodes, and all of ours are.
// A stone that has not moved, and whose material nobody has touched, needs none of that: only the first of its kind in a picture is asked, for the camera and the light they share.
import * as THREE from 'three/webgpu'
import { T } from './tsl'
type Any = any
type Watch = { /** May its things be passed over? */ ok: boolean; /** Picture it was last asked in. */ id: number; /** Rises when a number or picture shared by all things of this kind changed. */ v: number; of: Any[]; was: Any[]; /** How often each picture among them was drawn anew by hand. */ vers: number[]; /** Things read from one fixed place, a lamp say. */ refs: Any[]; /** Plain properties read from each material. */ props: string[]; /** Numbers worked out for each thing by a rule of its own. */ each: Any[] }
type Mark = { v: number; epoch: number; attrs: Any; vers: number; m: Float64Array; p: Any[] }
const NONE = THREE.RenderObjectRefreshType.NONE, SHARED = THREE.RenderObjectRefreshType.SHARED, NEVER = {}
/** A value kept to compare with later: numbers and things as they are, vectors, colours and matrices copied. */
const copy = (v: Any) => (v && typeof v === 'object' && v.clone && !v.isTexture ? v.clone() : v), same = (a: Any, b: Any) => a === b || (a !== null && typeof a === 'object' && !a.isTexture && !!b && typeof b === 'object' && !b.isTexture && !!a.equals && a.equals(b))
function study(st: Any): Watch {
  const w: Watch = { ok: true, id: -1, v: 1, of: [], was: [], vers: [], refs: [], props: [], each: [] }, known = new Set<Any>([T.modelNormalMatrix, T.modelWorldMatrixInverse])
  for (const n of st.updateNodes) {
    if (n.updateType !== 'object' || n.isUniformGroup) continue
    if (n.scope === 'worldMatrix') known.add(n.uniformNode); else if (n.isMaterialReferenceNode && !n.material) { w.props.push(n.property); known.add(n.node) } else if (n.getValueFromReference && n.object && !n.count) { w.refs.push(n); w.of.push(n.node); w.was.push(copy(n.node.value)); known.add(n.node) } else if (known.has(n)) continue; else if (n.isUniformNode && !n.isBufferNode) { w.each.push(n); known.add(n) } else w.ok = false
  }
  for (const l of [st.updateBeforeNodes, st.updateAfterNodes]) for (const n of l) if (n.updateBeforeType === 'object' || n.updateAfterType === 'object') w.ok = false
  if (w.ok) for (const g of st.bindings) for (const b of g.bindings) {
    if (b.isNodeUniformsGroup) { if (!b.groupNode.shared) for (const u of b.uniforms) { const n = u.nodeUniform.node; if (!known.has(n)) { w.of.push(n); w.was.push(copy(n.value)) } } } else if (b.textureNode) { w.of.push(b.textureNode); w.was.push(b.textureNode.value) } else if (!b.isSampler && !b.groupNode?.shared) w.ok = false // buffers of one thing alone, bones say: ask as before
  }
  return w
}
/** Puts the short way into a renderer. Call once. Returns what it has passed over, for the counters. */
export function quicken(r: THREE.WebGPURenderer) {
  const R = r as Any, N = R._nodes, B = R.backend, ask = N.needsRefresh.bind(N), tally = { asked: 0, passed: 0, /** Asks everyone again, to compare pictures. */ off: false }; let epoch = 1
  for (const k of ['createTexture', 'createDefaultTexture', 'destroyTexture']) { const f = B[k].bind(B); B[k] = (...a: Any[]) => { epoch++; return f(...a) } } // a picture made anew must be bound anew everywhere
  // Every changed number was sent by itself, six letters and more for one draw. Now they go in one, from the first changed to the last: a few hundred bytes at most.
  const send = B.updateBinding.bind(B); B.updateBinding = (b: Any) => { const l = b.updateRanges; if (b.isUniformsGroup && l.length > 1) { let from = Infinity, to = 0; for (const r of l) { from = Math.min(from, r.start); to = Math.max(to, r.start + r.count) } const one = (b.span ??= { start: 0, count: 0 }); one.start = from; one.count = to - from; l.length = 1; l[0] = one } send(b) }
  N.needsRefresh = (o: Any) => {
    tally.asked++; const st = o.getNodeBuilderState(), w: Watch = (st.watch ??= study(st)); if (tally.off || !w.ok || !o.getMonitor().hasNode || o.bundle) return ask(o)
    let first = false, fresh = false; const id = N.nodeFrame.renderId; if (w.id !== id) { w.id = id; first = true; for (const n of w.refs) n.updateValue(); for (let i = 0; i < w.of.length; i++) { const v = w.of[i].value, k = w.was[i]; if (k !== v && !same(k, v)) { w.was[i] = copy(v); w.v++ } if (v?.isTexture && v.version !== w.vers[i]) { w.vers[i] = v.version; fresh = true } } }
    const e = o.object.matrixWorld.elements, mat = o.material, bufs = o.getVertexBuffers(), ix = o.geometry.index; let vers = ix ? ix.version : 0, k: Mark = o.mark, still = !fresh /* a picture drawn anew goes up with the first who shows it */; for (let i = 0; i < bufs.length; i++) vers += bufs[i].version
    if (!k) { k = o.mark = { v: 0, epoch: 0, attrs: null, vers: -1, m: new Float64Array(16), p: [] }; still = false }
    if (k.v !== w.v || k.epoch !== epoch || k.attrs !== o.attributes || k.vers !== vers) { still = false; k.v = w.v; k.epoch = epoch; k.attrs = o.attributes; k.vers = vers }
    const m = k.m; for (let i = 0; i < 16; i++) if (m[i] !== e[i]) { still = false; for (; i < 16; i++) m[i] = e[i] }
    for (let i = 0; i < w.props.length; i++) { const v = mat[w.props[i]]; if (!same(k.p[i], v)) { k.p[i] = copy(v); still = false } }
    if (w.each.length) if (!still) for (let i = w.props.length; i < k.p.length; i++) k.p[i] = NEVER; else { const f = N.getNodeFrameForRender(o), P = w.props.length; for (let i = 0; i < w.each.length; i++) { const n = w.each[i]; n.updateReference(f); n.update(f); if (!same(k.p[P + i], n.value)) { k.p[P + i] = copy(n.value); still = false } } }
    if (still) { tally.passed++; return first ? SHARED : NONE /* the first sends what all share, the camera and the light, and nothing of its own */ } return ask(o)
  }
  // Small pictures made one after another (light, glow, the lens) go to the card in one parcel, not each in its own. Only for passes of which none writes a number another has used.
  const queue = B.device?.queue, held: Any[] = []; let hold = false; const go = queue?.submit.bind(queue); if (go) queue.submit = (l: Any) => { if (hold) held.push(...l); else go(l) }
  return Object.assign(tally, { parcel: (on: boolean) => { hold = on; if (!on && held.length) { go(held); held.length = 0 } } })
}
