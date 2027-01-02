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
  const n = name.toLowerCase(); if (/swiftshader|llvmpipe|software|basic render/.test(n)) return 'low'; if (touch) return /apple/.test(n) && cores >= 6 ? 'medium' : 'low'
  if (cores <= 2 || mem <= 3) return 'low'; if (/intel/.test(n) && !/arc|xe-2|battlemage|alchemist/.test(n)) return 'medium'; if (/mali|adreno|powervr/.test(n)) return 'low'; return 'high'
}
/** Steps down a level when even the smallest picture is too slow, and remembers. Resolution itself is the engine's affair. */
export class Watch {
  on = true; private slow = 0; private settle = 4
  constructor(private e: Engine, private tell: (q: Quality) => void) {}
  rest() { this.settle = 3; this.slow = 0 }
  frame(dt: number) {
    if (!this.on || dt > 0.25) return; if (this.settle > 0) { this.settle -= dt; return }
    this.slow = this.e.stats.ms > 23 && this.e.scale <= this.e.level.floor + 0.01 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow < 4) return
    const i = ORDER.indexOf(this.e.quality); this.slow = 0; this.settle = 6; if (i <= 0) return; const q = ORDER[i - 1]; try { localStorage.setItem(KEEP, q) } catch { /* private window */ } this.tell(q)
  }
  static forget() { try { localStorage.removeItem(KEEP) } catch { /* private window */ } }
}
