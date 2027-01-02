// What this machine can carry: a first guess from what it says of itself, then the truth from how long frames take.
import type { Quality } from '../core/types'
import type { Engine } from '../render/engine'
const KEEP = 'shatterdrift.tier', ORDER: Quality[] = ['low', 'medium', 'high', 'ultra']
export async function guess(): Promise<Quality> {
  try { const s = localStorage.getItem(KEEP); if (ORDER.includes(s as Quality)) return s as Quality } catch { /* private window */ }
  const touch = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches, cores = navigator.hardwareConcurrency || 4, mem = (navigator as any).deviceMemory ?? 8; let name = ''
  try { const a = await (navigator as any).gpu?.requestAdapter?.({ powerPreference: 'high-performance' }); if (a) { const i = a.info ?? {}; name = `${i.vendor ?? ''} ${i.architecture ?? ''} ${i.device ?? ''} ${i.description ?? ''} ${a.isFallbackAdapter || i.isFallbackAdapter ? 'software' : ''}` } } catch { /* none */ }
  if (!name.trim()) try { const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'); if (g) name = String(g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER)); g?.getExtension('WEBGL_lose_context')?.loseContext() } catch { /* none */ }
  return judge(name, touch, cores, mem)
}
export function judge(name: string, touch: boolean, cores: number, mem: number): Quality {
  const n = name.toLowerCase(), few = cores <= 4 || mem <= 4; if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low'; if (touch) return /apple/.test(n) && cores >= 6 ? 'medium' : 'low'
  if (cores <= 2 || mem <= 3 || /mali|adreno|powervr|qualcomm|kepler|fermi|\bgt ?\d{3}\b|hd graphics|gen-?[5-9]\b/.test(n)) return 'low'
  // shares the machine's memory, or is old: half the work of a real card
  if (/intel/.test(n)) return /arc\D{0,8}[ab]\d{3}|alchemist|battlemage|xe-hpg/.test(n) ? 'high' : 'medium'
  if (/maxwell|\bmx ?\d{3}|geforce (9\d\d|7\d\d)|vega|gcn|radeon(\(tm\))?( \d{3}m)? graphics|radeon r\d/.test(n)) return 'medium'
  if (/nvidia|geforce|rtx|radeon rx|rdna|apple/.test(n)) return /apple/.test(n) && few ? 'medium' : 'high'
  return 'medium' // unknown: a modest start is soon forgiven, a stutter is not
}
const keep = (q: Quality) => { try { localStorage.setItem(KEEP, q) } catch { /* private window */ } }
/** Steps down a level when no size of picture is quick enough, and remembers. If a level less does not help either, the screen or the browser sets the pace, and the level is given back and left in peace. Resolution itself is the engine's affair. */
export class Watch {
  on = true; private was = 0; private settle = 3
  constructor(private e: Engine, private tell: (q: Quality) => void) {}
  rest() { this.settle = 2; this.e.pace.forget() }
  frame(dt: number) {
    if (!this.on || dt > 0.3) return; if (this.settle > 0) { this.settle -= dt; if (this.settle <= 0) this.e.pace.forget(); return }
    const p = this.e.pace; if (p.stuck < 1.6) return; const i = ORDER.indexOf(this.e.quality), ms = p.ms; if (i <= 0 || (this.was && ms > this.was * 0.94)) { if (this.was && i < ORDER.length - 1) { keep(ORDER[i + 1]); this.tell(ORDER[i + 1]) } p.accept(); this.was = 0; this.settle = 1.5; return }
    this.was = ms; const q = ORDER[i - 1]; keep(q); this.tell(q); this.settle = 1.5
  }
  static forget() { try { localStorage.removeItem(KEEP) } catch { /* private window */ } }
}
