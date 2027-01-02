/** Builds one element from markup. All text that reaches this is ours or passed through `esc`. */
export const el = (html: string) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild as HTMLElement }
export const $ = <T extends Element = HTMLElement>(r: ParentNode, s: string) => r.querySelector(s) as T
export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`)
type Kept = { _t?: string; _c?: Record<string, string>; _m?: Record<string, number> }
/** Writes only what changed, so a quiet frame touches nothing. */
export const text = (n: HTMLElement, s: string) => { const k = n as Kept; if (k._t !== s) { k._t = s; n.textContent = s } }
export const css = (n: HTMLElement | SVGElement, p: string, v: string) => { const k = (n as Kept); const c = (k._c ??= {}); if (c[p] !== v) { c[p] = v; n.style.setProperty(p, v) } }
export const flag = (n: Element, c: string, on: boolean) => { const k = n as Kept, m = (k._m ??= {}), v = on ? 1 : 0; if (m[c] !== v) { m[c] = v; n.classList.toggle(c, on) } }
/** A bar's length 0..1. */
export const fill = (n: HTMLElement, v: number) => { const k = n as Kept, m = (k._m ??= {}), q = Math.round(Math.max(0, Math.min(1, v)) * 500) / 500; if (m.f !== q) { m.f = q; n.style.transform = `scaleX(${q})` } }
export const place = (n: HTMLElement, x: number, y: number, s = 1, r = 0) => { const k = n as Kept, m = (k._m ??= {}); x = Math.round(x * 2) / 2; y = Math.round(y * 2) / 2; s = Math.round(s * 100) / 100; r = Math.round(r * 50) / 50; if (m.x !== x || m.y !== y || m.s !== s || m.r !== r) { m.x = x; m.y = y; m.s = s; m.r = r; n.style.transform = `translate3d(${x}px,${y}px,0)${r ? ` rotate(${r}rad)` : ''}${s !== 1 ? ` scale(${s})` : ''}` } }
export const num = (n: HTMLElement, v: number, pre = '', post = '') => { const k = n as Kept, m = (k._m ??= {}); if (m.n !== v) { m.n = v; n.textContent = pre + v + post } }
export const see = (n: HTMLElement, a: number) => { const k = n as Kept, m = (k._m ??= {}), q = Math.round(Math.max(0, Math.min(1, a)) * 50) / 50; if (m.o !== q) { m.o = q; n.style.opacity = '' + q; n.style.visibility = q ? '' : 'hidden' } }
/** Starts a CSS animation class again from its first frame, `off` taking other such classes away. The first time at once; a repeat waits until the browser has drawn a picture without it, which costs nothing, where asking for the layout in between would lay out the whole screen anew. */
export const kick = (n: Element, c: string, off: readonly string[] = []) => {
  const was = n.classList.contains(c) || waiting.has(n); for (const o of off) n.classList.remove(o); if (!was) { n.classList.add(c); return } n.classList.remove(c)
  if (!waiting.size) requestAnimationFrame(() => setTimeout(() => { for (const [e, k] of waiting) e.classList.add(k); waiting.clear() })); waiting.set(n, c)
}
const waiting = new Map<Element, string>()
export const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x
export const mmss = (s: number) => { s = Math.max(0, Math.ceil(s)); const m = Math.floor(s / 60), q = s % 60; return `${m < 10 ? '0' : ''}${m}:${q < 10 ? '0' : ''}${q}` }
