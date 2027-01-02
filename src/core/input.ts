// Hands to wishes: keyboard and mouse, gamepad and thumbs all end as one Pad a tick. Nothing pressed between two ticks is ever lost.
import { B, type Pad, type V3 } from './types'
/** Everything a key can be given to. The first eleven are bits of `B`; the rest are heard through `on`. */
export type Action = 'attack' | 'alt' | 'q' | 'e' | 'r' | 'shift' | 'dodge' | 'jump' | 'crouch' | 'use' | 'relic' | 'forward' | 'back' | 'left' | 'right' | 'scores' | 'pause' | 'pick1' | 'pick2' | 'pick3'
export type Binds = Record<Action, string[]>
const BIT: Partial<Record<Action, number>> = { attack: B.ATTACK, alt: B.ALT, q: B.Q, e: B.E, r: B.R, shift: B.SHIFT, dodge: B.DODGE, jump: B.JUMP, crouch: B.CROUCH, use: B.USE, relic: B.RELIC }
/** Codes: `KeyboardEvent.code`, `Mouse0..4`, `WheelUp`/`WheelDown`, `Pad0..16` in the standard layout. */
export const BINDS: Binds = {
  attack: ['Mouse0', 'Pad7'], alt: ['Mouse2', 'Pad6'], q: ['KeyQ', 'Pad5'], e: ['KeyE', 'Pad2'], r: ['KeyR', 'Pad3'], shift: ['ShiftLeft', 'ShiftRight', 'Pad4'], dodge: ['KeyV', 'Mouse1', 'Pad1'], jump: ['Space', 'Pad0'], crouch: ['ControlLeft', 'KeyC', 'Pad10'], use: ['KeyF', 'Pad12'], relic: ['KeyX', 'Pad13', 'Pad11'],
  forward: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], scores: ['Tab', 'Pad8'], pause: ['Escape', 'KeyP', 'Pad9'], pick1: ['Digit1', 'Pad14'], pick2: ['Digit2', 'Pad12'], pick3: ['Digit3', 'Pad15'],
}
const NAMES: Record<string, string> = { Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'M4', Mouse4: 'M5', WheelUp: 'Wheel up', WheelDown: 'Wheel down', ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', Escape: 'Esc', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Pad0: 'A', Pad1: 'B', Pad2: 'X', Pad3: 'Y', Pad4: 'LB', Pad5: 'RB', Pad6: 'LT', Pad7: 'RT', Pad8: 'View', Pad9: 'Menu', Pad10: 'LS', Pad11: 'RS', Pad12: 'D-up', Pad13: 'D-down', Pad14: 'D-left', Pad15: 'D-right' }
export const keyName = (code: string) => NAMES[code] ?? code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num ')
/** The thumbs of a touch screen, as `src/ui/touch.ts` gives them. */
export type Thumbs = { x: number; y: number; lookX: number; lookY: number; held: number; hit: number; take(): void }
export type Device = 'keys' | 'pad' | 'touch'
const KEEP = 'shatterdrift.binds', TILT = 1.45
const load = (): Binds => { const b = structuredClone(BINDS); try { const s = JSON.parse(localStorage.getItem(KEEP) ?? '{}'); for (const k in b) if (Array.isArray(s[k])) b[k as Action] = s[k].filter((x: unknown) => typeof x === 'string') } catch { /* private window */ } return b }

export class Input {
  binds = load(); /** Where the player looks: the same angles `ActionCamera.update` takes. */ yaw = 0; pitch = -0.08
  /** 1 is the ordinary speed. */ sens = 1; padSens = 1; invertY = false
  /** Off while a menu is open: nothing reaches the pad. */ on_ = true
  /** Last used, so the interface can show the right glyphs. */ device: Device = 'keys'
  /** Set to `Touch.thumbs` where there is a touch screen. */ thumbs: Thumbs | null = null
  /** 0..1 slows the hand over a foe; write it from `steady()`. */ drag = 0
  private down = new Set<string>(); private bits = new Map<string, number>(); private hit = 0; private held = 0; private px = 0; private py = 0; private was: boolean[] = []; private hears = new Map<Action, ((down: boolean) => void)[]>(); private next: ((code: string) => void) | null = null; private off: (() => void)[] = []; private spin = 0; private wants = false
  constructor(private el: HTMLElement) {
    this.index(); const L = <K extends keyof WindowEventMap>(t: EventTarget, k: K, f: (e: WindowEventMap[K]) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, f as EventListener, o); this.off.push(() => t.removeEventListener(k, f as EventListener, o)) }
    L(window, 'keydown', (e) => { if (e.repeat) { if (this.mine(e.code)) e.preventDefault(); return } if ((e.target as HTMLElement)?.matches?.('input,textarea,select')) return; if (this.press(e.code)) e.preventDefault() }); L(window, 'keyup', (e) => this.lift(e.code))
    L(window, 'mousedown', (e) => { if (!this.locked && !this.next) { if (!this.on_ || !this.wants || e.target !== el || this.device === 'touch') return; this.lock(); if (!this.free) return } this.press('Mouse' + e.button); e.preventDefault() }); L(window, 'mouseup', (e) => this.lift('Mouse' + e.button))
    // Browsers now and then report one wild jump of the pointer; no hand moves that far in an event.
    L(window, 'mousemove', (e) => { if (!this.turns || !this.on_ || Math.abs(e.movementX) > 500 || Math.abs(e.movementY) > 500) return; this.look(e.movementX * 0.0021 * this.sens, e.movementY * 0.0021 * this.sens); if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2) this.device = 'keys'; if (this.free) { const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1, z = (v: number) => Math.sign(v) * Math.min(Math.max(Math.abs(v) - 0.84, 0) / 0.14, 1); this.ex = z(x); this.ey = z(y) } }); L(document.documentElement, 'mouseleave' as 'mousemove', () => { this.ex = this.ey = 0 })
    L(window, 'wheel', (e) => { const c = e.deltaY < 0 ? 'WheelUp' : 'WheelDown'; if (this.next || this.turns) { this.press(c); this.lift(c) } }, { passive: true })
    L(window, 'contextmenu', (e) => { if (this.turns || e.target === el) e.preventDefault() }); L(window, 'blur', () => this.clear()); L(window, 'pointerdown', (e) => { if (e.pointerType === 'touch') this.device = 'touch' })
    const f = () => { this.el.style.cursor = ''; if (this.locked) { this.free = false; this.ex = this.ey = 0 } else { this.clear(); if (this.on_ && this.wants) this.say('pause', true) } }; document.addEventListener('pointerlockchange', f); this.off.push(() => document.removeEventListener('pointerlockchange', f))
  }
  /** The page may not take the mouse (a sandboxed frame, a pad player): the pointer turns the view as it moves, and keeps turning it near the edge. */
  free = false; private ex = 0; private ey = 0
  /** The mouse turns the view just now. */ get turns() { return this.locked || (this.free && this.wants && this.on_) }
  get locked() { return document.pointerLockElement === this.el }
  /** Takes the mouse. Must follow a click or key. From then on, losing it says `pause`. */
  lock() { this.wants = true; if (this.locked) return; const go = (o?: object) => { try { return Promise.resolve((this.el as any).requestPointerLock(o)) } catch (e) { return Promise.reject(e) } }; go({ unadjustedMovement: true }).catch(() => go()).catch(() => { if (!this.locked && this.wants) { this.free = true; this.el.style.cursor = 'none' } }) }
  unlock() { this.wants = false; this.ex = this.ey = 0; this.el.style.cursor = ''; if (this.locked) document.exitPointerLock() }
  /** Hears an action that is not for the fighter (or any other): `scores`, `pause`, `pick1`… Returns how to stop. */
  on(a: Action, f: (down: boolean) => void) { const l = this.hears.get(a) ?? []; l.push(f); this.hears.set(a, l); return () => { l.splice(l.indexOf(f), 1) } }
  /** The next key, button or wheel turn, for a rebinding screen. Escape answers null. */
  listen(): Promise<string | null> { return new Promise((r) => { this.next = (c) => r(c === 'Escape' ? null : c) }) }
  /** Gives `code` to `a` in place of its old key on the same device. Whatever fighting action had that key takes the old one, so nothing is left without a key. */
  bind(a: Action, code: string) { const pad = code.startsWith('Pad'), same = (c: string) => c.startsWith('Pad') === pad, old = this.binds[a].find(same); for (const k in this.binds) { const q = this.binds[k as Action]; if (k !== a && !k.startsWith('pick') && q.includes(code)) { q.splice(q.indexOf(code), 1); if (old && old !== code && !q.some(same)) q.push(old) } } this.binds[a] = [...this.binds[a].filter((c) => !same(c)), code]; this.index(); this.save() }
  reset() { this.binds = structuredClone(BINDS); this.index(); this.save() }
  /** The label of the key for an action on the device in hand. */ label(a: Action) { const pad = this.device === 'pad', c = this.binds[a].find((x) => x.startsWith('Pad') === pad); return c ? keyName(c) : '' }
  /** Lets go of everything: after a menu, a respawn, a lost window. */ clear() { this.down.clear(); this.held = this.hit = 0; this.thumbs?.take() }
  /** Turns the view; for cuts and respawns set `yaw` and `pitch` directly. */
  look(dx: number, dy: number) { const k = 1 - 0.45 * this.drag; this.yaw -= dx * k; if (this.yaw > Math.PI) this.yaw -= Math.PI * 2; if (this.yaw < -Math.PI) this.yaw += Math.PI * 2; this.pitch = Math.min(Math.max(this.pitch - dy * k * (this.invertY ? -1 : 1), -TILT), TILT) }
  /** Once a drawn frame, before the sim: reads sticks and thumbs, which have no events of their own. */
  frame(dt: number) {
    if (this.turns && (this.ex || this.ey)) this.look(this.ex * dt * 3.4 * this.sens, this.ey * dt * 1.9 * this.sens)
    const T = this.thumbs; if (T) { if (this.on_) { this.look(T.lookX * 0.0052 * this.padSens, T.lookY * 0.0044 * this.padSens); this.hit |= T.hit } T.take() }
    const g = pads(); this.px = this.py = 0; if (!g) { if (this.was.length) { this.was.length = 0; this.clear() } return }
    for (let i = 0; i < g.buttons.length && i < 17; i++) { const on = g.buttons[i].value > 0.35 || g.buttons[i].pressed; if (on !== !!this.was[i]) { this.was[i] = on; if (on) { this.device = 'pad'; this.press('Pad' + i) } else this.lift('Pad' + i) } }
    const l = stick(g.axes[0], g.axes[1]), lx = SX, ly = SY, r = stick(g.axes[2], g.axes[3]); this.px = lx; this.py = -ly; if (l > 0.3 || r > 0.3) this.device = 'pad'
    // Fine near the middle, fast at the rim, and faster still the longer it is held there.
    if (r > 0 && this.on_) { this.spin = r > 0.92 ? Math.min(this.spin + dt * 2.2, 1) : Math.max(this.spin - dt * 6, 0); const s = (r ** 1.9 / r) * dt * this.padSens; this.look(SX * s * (3.1 + 1.7 * this.spin), SY * s * 2.1) } else this.spin = 0
  }
  /** Writes one tick's wishes. Presses wait here until a tick takes them. Aim is added by `aimPad` of the sim. */
  fill(p: Pad) {
    const d = this.down, b = this.binds, T = this.thumbs, any = (a: Action) => { for (const c of b[a]) if (d.has(c)) return 1; return 0 }
    let x = any('right') - any('left') + this.px + (T?.x ?? 0), y = any('forward') - any('back') + this.py + (T?.y ?? 0); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l } if (!this.on_) x = y = 0
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw); p.go.x = s * y - c * x; p.go.y = 0; p.go.z = c * y + s * x
    p.hit |= this.on_ ? this.hit : 0; p.held = this.on_ ? this.held | this.hit | (T?.held ?? 0) : 0; this.hit = 0
  }
  /** Shakes the gamepad, 0..1. */ rumble(power: number, seconds: number) { const g = pads() as any; if (this.device === 'pad') g?.vibrationActuator?.playEffect?.('dual-rumble', { duration: seconds * 1000, strongMagnitude: Math.min(power, 1), weakMagnitude: Math.min(power * 0.7, 1) })?.catch?.(() => {}) }
  dispose() { for (const f of this.off) f(); this.off = []; this.unlock() }
  private mine(c: string) { return this.bits.has(c) || Object.values(this.binds).some((l) => l.includes(c)) }
  private index() { this.bits.clear(); for (const a in BIT) for (const c of this.binds[a as Action]) this.bits.set(c, (this.bits.get(c) ?? 0) | BIT[a as Action]!) ; this.recount() }
  private recount() { let h = 0; for (const c of this.down) h |= this.bits.get(c) ?? 0; this.held = h }
  private press(c: string) { if (this.next) { const f = this.next; this.next = null; f(c); return true } if (!c.startsWith('Pad')) this.device = 'keys'; this.down.add(c); this.hit |= this.on_ ? this.bits.get(c) ?? 0 : 0; this.recount(); this.tellAll(c, true); return this.on_ && this.mine(c) }
  private lift(c: string) { if (!this.down.delete(c)) return; this.recount(); this.tellAll(c, false) }
  private tellAll(c: string, down: boolean) { for (const [a, l] of this.hears) if (l.length && this.binds[a].includes(c)) this.say(a, down) }
  private say(a: Action, down: boolean) { for (const f of this.hears.get(a) ?? []) f(down) }
  private save() { try { localStorage.setItem(KEEP, JSON.stringify(this.binds)) } catch { /* private window */ } }
}
let SX = 0, SY = 0
/** A round dead middle, and the rest stretched over the whole way. Writes SX, SY; returns how far. */
function stick(x = 0, y = 0) { const l = Math.hypot(x, y), k = l < 0.14 ? 0 : Math.min((l - 0.14) / 0.82, 1); SX = k ? x / l * k : 0; SY = k ? y / l * k : 0; return k }
const pads = (): Gamepad | null => { const l = navigator.getGamepads?.(); if (l) for (const g of l) if (g?.connected && g.mapping === 'standard') return g; return null }
export const emptyPad = (): Pad => { const v = (): V3 => ({ x: 0, y: 0, z: 0 }); return { go: v(), aim: { x: 0, y: 0, z: 1 }, at: v(), held: 0, hit: 0 } }
