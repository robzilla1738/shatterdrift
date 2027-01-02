import { B, type Fighter } from '../core/types'
import { $, css, el, flag, text } from './dom'
import { icon } from './icons'
import { isHero } from './portraits'
import { clamp } from './dom'
/** What the thumbs are doing. `held` and `hit` are bits of `B`; read, then call `take()` once a frame to clear `hit` and the look drag. */
export type Thumbs = { x: number; y: number; lookX: number; lookY: number; held: number; hit: number; take(): void }
const BTN: [string, number, string, number, number, number][] = [['basic', B.ATTACK, 'basic', 5, 5, 15], ['jump', B.JUMP, 'jump', 22, 3.4, 10.4], ['shift', B.SHIFT, 'shift', 34, 3.4, 9], ['q', B.Q, 'q', 20.6, 15.6, 9.6], ['e', B.E, 'e', 13.6, 24.4, 9.6], ['alt', B.ALT, 'alt', 3, 22.4, 9.6], ['r', B.R, 'r', 25, 27, 10.4], ['crouch', B.CROUCH, 'slide', 32.4, 14, 7.6], ['dodge', B.DODGE, 'dodge', 45, 3.4, 7.6], ['use', B.USE, 'use', 37, 24.6, 7.6]]
/** Thumb stick on the left, look by dragging on the right, and round buttons under the right thumb. */
export class Touch {
  root = el(`<div class="touch"><div class="look0"></div><div class="pad0"></div><div class="stk"><u></u></div>${BTN.map(([a, , , r, b, s]) => `<div class="tb0${s < 9 ? ' sm' : ''}" data-a="${a}" style="--r:calc(var(--mx) + ${r}rem);--bt:${b}rem;--s:${s}rem"><div class="g" style="display:contents"></div><div class="sw"></div><div class="rg"></div><div class="n sh"></div></div>`).join('')}<div class="tb0 sm" data-a="pause" style="--r:var(--mx);--bt:calc(100% - 9rem);--s:5.6rem"><svg class="i" viewBox="0 0 64 64"><path d="M14 8H26V56H14ZM38 8H50V56H38Z"/></svg></div><div class="tb0 sm" data-a="board" style="--r:var(--mx);--bt:calc(100% - 16rem);--s:5.6rem"><svg class="i" viewBox="0 0 64 64"><path d="M8 12H56V20H8ZM8 28H56V36H8ZM8 44H56V52H8Z"/></svg></div></div>`)
  thumbs: Thumbs = { x: 0, y: 0, lookX: 0, lookY: 0, held: 0, hit: 0, take() { this.hit = 0; this.lookX = this.lookY = 0 } }
  private kind = ''; private b = new Map<string, { n: HTMLElement; sw: HTMLElement; num: HTMLElement; rg: HTMLElement }>()
  constructor(tap: (a: string) => void) {
    const T = this.thumbs, stk = $(this.root, '.stk'), nub = $(this.root, '.stk u'), pad = $(this.root, '.pad0'), look = $(this.root, '.look0')
    let pid = -1, lid = -1, lx = 0, ly = 0, cx = 0, cy = 0
    const move = (e: PointerEvent) => { const r = stk.offsetWidth / 2 * 0.72; let x = (e.clientX - cx) / r, y = (e.clientY - cy) / r; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d } T.x = Math.abs(x) < 0.12 ? 0 : x; T.y = Math.abs(y) < 0.12 ? 0 : -y; nub.style.transform = `translate(${x * r}px,${y * r}px)` }
    pad.addEventListener('pointerdown', (e) => { if (pid >= 0) return; pid = e.pointerId; pad.setPointerCapture(pid); const r = stk.getBoundingClientRect(); cx = r.left + r.width / 2; cy = r.top + r.height / 2; if (Math.hypot(e.clientX - cx, e.clientY - cy) > r.width * 0.6) { const ox = e.clientX - cx, oy = e.clientY - cy; stk.style.translate = `${ox}px ${oy}px`; cx = e.clientX; cy = e.clientY } move(e) })
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === pid) move(e) })
    const up = (e: PointerEvent) => { if (e.pointerId !== pid) return; pid = -1; T.x = T.y = 0; nub.style.transform = ''; stk.style.translate = '' }; pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up)
    look.addEventListener('pointerdown', (e) => { if (lid >= 0) return; lid = e.pointerId; look.setPointerCapture(lid); lx = e.clientX; ly = e.clientY })
    const drag = (e: PointerEvent) => { T.lookX += e.clientX - lx; T.lookY += e.clientY - ly; lx = e.clientX; ly = e.clientY }
    look.addEventListener('pointermove', (e) => { if (e.pointerId === lid) drag(e) }); const off = (e: PointerEvent) => { if (e.pointerId === lid) lid = -1 }; look.addEventListener('pointerup', off); look.addEventListener('pointercancel', off)
    for (const n of this.root.querySelectorAll<HTMLElement>('.tb0')) {
      const a = n.dataset.a!, bit = BTN.find((q) => q[0] === a)?.[1] ?? 0; this.b.set(a, { n, sw: $(n, '.sw'), num: $(n, '.n'), rg: $(n, '.rg') })
      // A finger that lands on a button may also turn the view, so aim and strike share a thumb.
      let x = 0, y = 0
      n.addEventListener('pointerdown', (e) => { e.preventDefault(); n.setPointerCapture(e.pointerId); n.classList.add('down'); x = e.clientX; y = e.clientY; if (bit) { T.held |= bit; T.hit |= bit } })
      // On the click, not the press: a press would open the menu beneath the same finger, whose click then closes it.
      if (!bit) n.addEventListener('click', () => tap(a))
      n.addEventListener('pointermove', (e) => { if (n.hasPointerCapture(e.pointerId) && bit) { T.lookX += e.clientX - x; T.lookY += e.clientY - y; x = e.clientX; y = e.clientY } })
      const end = () => { n.classList.remove('down'); T.held &= ~bit }; n.addEventListener('pointerup', end); n.addEventListener('pointercancel', end)
    }
  }
  clear() { const T = this.thumbs; T.x = T.y = T.held = T.hit = T.lookX = T.lookY = 0 }
  frame(f: Fighter) {
    if (this.kind !== f.kind) { this.kind = f.kind; const h = isHero(f.kind) ? f.kind : 'wren'; for (const [a, , ic] of BTN) $(this.b.get(a)!.n, '.g').innerHTML = icon(a === 'jump' || a === 'crouch' || a === 'use' || a === 'dodge' ? ic : `${h}.${a}`) }
    for (const a of ['q', 'e', 'alt', 'shift'] as const) { const t = this.b.get(a)!, c = f.cd[a], on = c > 0.02; css(t.sw, '--a', on ? Math.ceil(c / (f.cdMax[a] || 1) * 90) * 4 + 'deg' : '0deg'); flag(t.n, 'cool', on); text(t.num, on ? String(Math.ceil(c)) : '') }
    const r = this.b.get('r')!, u = clamp(f.ult); css(r.rg, '--a', Math.round(u * 90) * 4 + 'deg'); flag(r.n, 'full', u >= 0.999); flag(r.n, 'cool', u < 0.999)
  }
}
