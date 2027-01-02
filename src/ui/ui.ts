import './ui.css'
import './menu.css'
import type { Hero, MapData, MapId, Match } from '../core/types'
import { $, clamp, css, el, flag } from './dom'
import { Hud, type Cue, type View } from './hud'
import * as M from './menus'
import { setPortrait } from './portraits'
import { DEFAULTS, TEAMS, loadPrefs, savePrefs, type Prefs } from './prefs'
import { Touch, type Thumbs } from './touch'
import { KEYS, type Dev } from './words'
export type { Cue, View } from './hud'
export type { Pick } from './menus'
export type { Prefs } from './prefs'
export type { Thumbs } from './touch'
export type Screen = 'none' | 'title' | 'play' | 'select' | 'loading' | 'hud' | 'pause' | 'settings' | 'controls' | 'results'
export type Events = {
  /** Begin a match with these choices. */ start: M.Pick
  /** A choice changed while browsing; good for swapping the live scene. */ pick: M.Pick
  screen: Screen; resume: undefined; pause: undefined; restart: undefined; quit: undefined
  /** Relic taken: its id and its place in the offer. */ relic: { id: string; i: number }
  /** One setting changed; `all` is the whole set. */ setting: { key: keyof Prefs; value: unknown; all: Prefs }
  /** A sound the interface would like. */ cue: { cue: Cue; x: number }
  device: Dev
  /** A key or button for an action, by its code; nothing means put them all back. */ bind: { a: string; code: string } | undefined
}
/** What stays where it is, and the words for it. */
const KEPT: Record<string, string> = { Tab: 'Tab always shows the scores. Choose another key.', Pad8: 'View always shows the scores. Choose another button.', Pad9: 'Menu always pauses. Choose another button.' }
const MENUS: Screen[] = ['title', 'play', 'select', 'loading', 'pause', 'settings', 'controls', 'results']
/** The whole interface. It reads the match and asks for things through events; it never changes the game. */
export class UI {
  prefs: Prefs = loadPrefs(); device: Dev = 'keys'; screen: Screen = 'none'; pick: M.Pick = { mode: 'war', map: 'crest', size: 3, tier: 0, hero: 'wren' }
  private root: HTMLElement; private scr = new Map<Screen, HTMLElement>(); private h: Hud; private t: Touch; private brd = el('<div class="brd pl"></div>'); private back: Screen[] = []; private ons = new Map<string, Set<(d: any) => void>>(); private m: Match | null = null; private tab = 0; private brdOn = false; private brdT = 0; private padWas: boolean[] = []; private padAx = 0; private raf = 0; private again: Hero | '' = ''; private ear: { a: string; pad: boolean; till: number } | null = null; private stuck = true
  constructor(host: HTMLElement) {
    this.root = el('<div class="ui"></div>'); host.append(this.root)
    try { this.pick = { ...this.pick, ...JSON.parse(localStorage.getItem('shatterdrift.pick') ?? '{}') } } catch { /* first visit */ }
    this.h = new Hud((c, x) => this.cue(c, x), () => this.prefs, (id, i) => this.emit('relic', { id, i })); this.t = new Touch((a) => a === 'pause' ? this.ask() : this.board(!this.brdOn))
    try { for (const k of JSON.parse(localStorage.getItem('shatterdrift.known') ?? '[]')) this.h.known.add(k) } catch { /* fine */ }
    this.h.onLearn = () => this.store(); this.h.root.style.display = 'none'; this.root.append(this.h.root, this.t.root, this.brd)
    for (const s of MENUS) { const n = el(`<section class="scr ${s}${s === 'play' || s === 'settings' || s === 'controls' ? ' dim' : ''}"></section>`); this.scr.set(s, n); this.root.append(n) }
    this.brd.addEventListener('click', () => { if (this.device === 'touch') this.board(false) })
    this.root.append(el('<div class="turn"><div>Turn your phone sideways</div></div>'))
    this.root.addEventListener('click', (e) => this.click(e)); this.root.addEventListener('pointerover', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-nav]'); if (b && e.pointerType === 'mouse' && document.activeElement !== b && !b.contains(document.activeElement)) { b.focus({ preventScroll: true }); this.cue('hover') } })
    this.root.addEventListener('pointerdown', (e) => this.drag(e)); this.root.addEventListener('focusin', (e) => this.focus(e.target as HTMLElement))
    // A key being chosen: the next one pressed is it, before anything else hears of it.
    const take = (e: Event, code: string) => { if (!this.ear) return; e.preventDefault(); e.stopImmediatePropagation(); if (code === 'Escape' || this.ear.pad) this.heard(''); else this.heard(code) }
    addEventListener('keydown', (e) => take(e, e.code), true); addEventListener('mousedown', (e) => take(e, 'Mouse' + e.button), true); addEventListener('wheel', (e) => take(e, e.deltaY < 0 ? 'WheelUp' : 'WheelDown'), { capture: true, passive: false }); addEventListener('contextmenu', (e) => { if (this.screen === 'controls') e.preventDefault() })
    addEventListener('keydown', (e) => this.key(e)); addEventListener('keyup', (e) => { if (e.code === 'Tab') this.board(false) }); addEventListener('blur', () => { this.board(false); this.t.clear() })
    addEventListener('pointerdown', (e) => this.use(e.pointerType === 'touch' ? 'touch' : 'keys'), true); addEventListener('mousemove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 2 && this.device === 'pad') this.use('keys') }); addEventListener('resize', () => this.fit())
    // Escape frees a locked pointer without reaching the page as a key, so losing the lock means the same thing.
    let held = false; document.addEventListener('pointerlockchange', () => { const on = !!document.pointerLockElement; if (held && !on && this.screen === 'hud') this.ask(); held = on }); document.addEventListener('visibilitychange', () => { if (document.hidden) this.ask() })
    if (matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches) this.use('touch')
    this.apply(); this.fit(); document.fonts?.ready.then(() => this.fit())
    const loop = () => { this.raf = requestAnimationFrame(loop); this.gamepad() }; loop()
  }
  // ---- asking and telling
  on<K extends keyof Events>(k: K, f: (d: Events[K]) => void) { let s = this.ons.get(k); if (!s) this.ons.set(k, s = new Set()); s.add(f); return () => { s.delete(f) } }
  private emit<K extends keyof Events>(k: K, d: Events[K]) { const s = this.ons.get(k); if (s) for (const f of s) f(d) }
  private cue(cue: Cue, x = 0) { this.emit('cue', { cue, x }) }
  /** What the thumbs are doing on a touch screen. */
  get thumbs(): Thumbs { return this.t.thumbs }
  /** Where more may be laid over the field, under menus and above numbers. */ get field() { return this.h.root }
  /** Silences the hints at the foot of the screen. */ set taught(on: boolean) { this.h.mute = on }
  /** True while a menu covers the game and wants the pointer. */
  get menu() { return this.screen !== 'hud' && this.screen !== 'none' }
  /** The land, for the round map. Call once per map. */
  map(d: MapData) { this.h.map(d) }
  /** Uses a picture of the real model in place of the drawn face. */
  face(h: Hero, url: string) { setPortrait(h, url) }
  /** Names printed on key caps, if the player's keys differ: `keyNames('keys', { use: 'G' })`. */
  keyNames(d: Dev, names: Record<string, string>) { Object.assign(KEYS[d], names); this.h.device(this.device) }
  /** Whether the player has given this key to something in the fight. */ owned: (code: string) => boolean = () => false
  /** Forget last match's story; call when a match starts. */
  begin() { this.h.begin() }
  /** Reads one tick's events. Call after every sim tick when several run in one frame; `hud` does it for the last one anyway. */
  hear(m: Match) { this.h.hear(m) }
  /** Puts up two or three relics to choose from; the answer comes as `relic`. An empty list takes them away. */
  offer(ids: string[], seconds = 20) { if (ids.length) this.h.offerRelics(ids, seconds); else this.h.hushOffer() }
  choose(i: number) { return this.h.choose(i) }
  /** A line of news with a sign. */
  note(icon: string, title: string, sub = '', hue?: string) { this.h.note(icon, title, sub, hue) }
  banner(over: string, title: string, sub: string, hue?: string) { this.h.banner(over, title, sub, hue) }
  progress(x: number, say?: string) { const n = this.scr.get('loading')!, b = n.querySelector<HTMLElement>('.pb u'); if (b) b.style.transform = `scaleX(${clamp(x)})`; const s = n.querySelector('.st'); if (s && say) s.textContent = say }
  board(on: boolean) { if (this.screen !== 'hud' || !this.m) on = false; if (on === this.brdOn) return; this.brdOn = on; if (on) { this.brdT = 0; this.brd.innerHTML = M.scores(this.m!); this.cue('tab') } flag(this.brd, 'on', on); flag(this.root, 'boarding', on) }

  // ---- screens
  show(s: Screen, d?: { map?: MapId; match?: Match; tab?: number }) {
    if (d?.match) this.m = d.match; if (d?.tab !== undefined) this.tab = d.tab
    if (s === 'title' || s === 'hud' || s === 'results') this.back.length = 0; else if (this.screen !== s && this.screen !== 'none' && this.screen !== 'loading') { const i = this.back.indexOf(s); if (i >= 0) this.back.length = i; else this.back.push(this.screen) }
    const was = this.screen; this.screen = s; this.again = ''; if (s === 'results') this.hush = performance.now() + 850; this.board(false)
    this.h.root.style.display = s === 'hud' ? '' : 'none'; flag(this.t.root, 'on', s === 'hud'); this.fit(); if (s === 'hud') this.h.device(this.device); else this.t.clear()
    for (const [k, n] of this.scr) { const on = k === s; if (on) this.fill(d?.map); else if (n.firstChild) n.textContent = ''; flag(n, 'on', on) }
    if (this.menu) this.first(); else (document.activeElement as HTMLElement | null)?.blur?.()
    if (was !== s) this.emit('screen', s)
  }
  private ctx() { return { dev: this.device, pick: this.pick, prefs: this.prefs, has: { full: !!document.documentElement.requestFullscreen } } }
  private fill(map?: MapId) {
    const n = this.scr.get(this.screen); if (!n) return; const c = this.ctx()
    n.innerHTML = this.screen === 'title' ? M.title(c) : this.screen === 'play' ? M.play(c) : this.screen === 'select' ? M.select(c) : this.screen === 'loading' ? M.loading(c, map ?? (this.pick.mode === 'range' ? 'range' : this.pick.map)) : this.screen === 'pause' ? M.pause(c, this.m) : this.screen === 'settings' ? M.settings(c, this.tab) : this.screen === 'controls' ? M.controls(c, this.ear, this.kept) : this.m ? M.results(c, this.m, this.h.tale, this.best(this.m)) : ''
  }
  private navs() { const n = this.scr.get(this.screen); return n ? [...n.querySelectorAll<HTMLElement>('[data-nav]')].filter((b) => b.offsetParent) : [] }
  private first() { const n = this.scr.get(this.screen); const b = n?.querySelector<HTMLElement>('[data-first]') ?? this.navs()[0]; b?.focus({ preventScroll: true }) }
  /** Redraws the open screen and puts the focus back where it was. */
  private redo() { const a = document.activeElement as HTMLElement | null, d = a?.dataset ?? {}, n = this.scr.get(this.screen)!, top = n.querySelector('.rows,.sheet')?.scrollTop ?? 0; const q = d.set ? `[data-set="${d.set}"][data-v="${d.v}"]` : d.bind ? `[data-bind="${d.bind}"][data-pad="${d.pad}"]` : d.act ? `[data-act="${d.act}"][data-nav]` : d.tab ? `[data-tab="${d.tab}"]` : d.slide ? `[data-slide="${d.slide}"]` : d.cyc ? `[data-cyc="${d.cyc}"]` : ''; this.fill(); const r = n.querySelector('.rows,.sheet'); if (r) r.scrollTop = top; n.style.animation = 'none'; const b = q ? n.querySelector<HTMLElement>(q) : null; if (b) b.focus({ preventScroll: true }); else this.first() }
  goBack() {
    this.ear = null; const s = this.screen; if (s === 'hud') return this.ask(); if (s === 'title' || s === 'loading' || s === 'none') return
    this.cue('back'); if (s === 'pause') { this.show('hud'); this.emit('resume', undefined); return } if (s === 'results') { this.act('quit'); return } const p = this.back.pop() ?? 'title'; this.screen = 'none'; this.show(p)
  }
  /** Opens the pause, but never over the last look at a finished match: letting the mouse go there is ours, not the player's. */
  ask() { if (this.screen !== 'hud' || this.m?.phase === 'over') return; this.emit('pause', undefined); this.show('pause') }
  private act(a: string) {
    this.cue(a === 'start' || a === 'again' ? 'start' : a === 'back' ? 'back' : 'press')
    switch (a) {
      case 'play': this.pick.mode = 'war'; if (this.pick.map === 'range') this.pick.map = 'crest'; this.emit('pick', this.pick); this.show('play'); break
      case 'range': this.pick.mode = 'range'; this.emit('pick', this.pick); this.show('select'); break
      case 'select': case 'settings': case 'controls': this.show(a); break
      case 'start': case 'again': this.keep(); this.emit('start', { ...this.pick }); break
      case 'tier0': case 'tier1': case 'tier2': this.pick.tier = +a.slice(4) as 0; this.keep(); this.emit('start', { ...this.pick }); break
      case 'resume': this.show('hud'); this.emit('resume', undefined); break
      case 'restart': this.emit('restart', undefined); break
      case 'quit': this.emit('quit', undefined); this.show('title'); break
      case 'back': this.goBack(); break
      case 'full': if (document.fullscreenElement) void document.exitFullscreen(); else void document.documentElement.requestFullscreen?.(); setTimeout(() => this.screen === 'settings' && this.redo(), 300); break
      case 'keysback': this.emit('bind', undefined); this.redo(); break
      case 'defaults': this.prefs = { ...DEFAULTS }; this.apply(); savePrefs(this.prefs); for (const k of Object.keys(DEFAULTS) as (keyof Prefs)[]) this.emit('setting', { key: k, value: this.prefs[k], all: this.prefs }); this.redo(); break
    }
  }
  private judged = new WeakMap<Match, Record<string, boolean>>()
  /** Which of your own records fell in this match; asked once, then remembered. */
  private best(m: Match) {
    let r = this.judged.get(m); if (r) return r; r = {}; this.judged.set(m, r); if (m.mode !== 'war' || m.f[m.you].bot) return r; const T = this.h.tale as unknown as Record<string, number>
    try { const was = JSON.parse(localStorage.getItem('shatterdrift.best') ?? '{}'); for (const k of ['combo', 'hardest', 'longest']) if (T[k] > (was[k] ?? 0)) { r[k] = was[k] !== undefined; was[k] = T[k] } localStorage.setItem('shatterdrift.best', JSON.stringify(was)) } catch { /* private window */ } return r
  }
  private keep() { try { localStorage.setItem('shatterdrift.pick', JSON.stringify(this.pick)) } catch { /* private window */ } this.store() }
  /** What the player has learned is kept at once: nobody is taught twice. */
  private store() { try { localStorage.setItem('shatterdrift.known', JSON.stringify([...this.h.known])) } catch { /* private window */ } }
  /** Why the last key could not be had. */ private kept = ''
  private listen(a: string, pad: boolean) { this.kept = ''; this.ear = { a, pad, till: performance.now() + 6000 }; this.cue('tab'); this.redo() }
  private heard(code: string) { const q = this.ear; this.ear = null; this.kept = q && KEPT[code] || ''; if (this.kept) code = ''; if (q && code) this.emit('bind', { a: q.a, code }); this.cue(code ? 'press' : 'back'); this.deaf = performance.now() + 250; if (this.screen === 'controls') this.redo() }
  private deaf = 0; /** Whoever is still hammering the keys of the fight, or presses twice at the podium, does not choose anything by it. */ private hush = 0
  private click(e: Event) {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-bind]'); if (b && this.screen === 'controls') { if (performance.now() > this.deaf) this.listen(b.dataset.bind!, b.dataset.pad === '1'); return }
    const t = (e.target as HTMLElement).closest<HTMLElement>('[data-act],[data-set],[data-tab],[data-pref],[data-cyc],[data-ab]'); if (!t || !this.menu || performance.now() < this.hush) return; const d = t.dataset
    if (d.act) this.act(d.act); else if (d.set) this.choice(d.set, d.v!); else if (d.tab) { this.tab = +d.tab; this.cue('tab'); this.redo() } else if (d.pref) { this.setPref(d.pref as keyof Prefs, d.v!); this.redo() } else if (d.cyc && (e as PointerEvent).detail === 0) { this.nudge(t, 1) }
  }
  private choice(k: string, v: string) {
    const p = this.pick as Record<string, unknown>, n = k === 'size' || k === 'tier' ? +v : v, same = p[k] === n
    if (k === 'hero' && same && this.again === v && this.device !== 'touch') { this.act('start'); return } this.again = k === 'hero' ? v as Hero : ''
    if (k === 'map' && same && this.device !== 'touch') { this.act('select'); return } p[k] = n; if (k === 'map') this.pick.size = v === 'hollow' && !same ? 2 : this.pick.size; this.cue('press'); this.emit('pick', { ...this.pick }); this.redo()
  }
  setPref(k: keyof Prefs, v: unknown) { const was = this.prefs[k], n = typeof was === 'number' ? +(v as number) : typeof was === 'boolean' ? v === true || v === 'true' : v; (this.prefs as Record<string, unknown>)[k] = n; savePrefs(this.prefs); if (k === 'hints' && n === true && was !== true) { this.h.known.clear(); this.store() } this.apply(); this.cue('slide', typeof n === 'number' ? n : 0); this.emit('setting', { key: k, value: n, all: this.prefs }) }
  private apply() { const p = this.prefs, [a, b] = TEAMS[p.teams]; css(this.root, '--us', a); css(this.root, '--them', b); flag(this.h.root, 'centre', p.hudPlace === 'centre'); flag(this.root, 'calm', p.calm); this.h.calm = p.calm; this.fit(); this.h.device(this.device) }
  /** Moves a setting one step. */
  private nudge(n: HTMLElement, dir: number) {
    const k = (n.dataset.slide ?? n.dataset.cyc) as keyof Prefs, r = M.rowOf(k); if (!r) return
    if (r.t === 'slide') { const v = Math.round(clamp((this.prefs[k] as number) + dir * r.d, r.a, r.b) / r.d) * r.d; this.setPref(k, +v.toFixed(3)); this.paint(n, r) } else { const i = r.o.findIndex(([o]) => o === this.prefs[k]); this.setPref(k, r.o[(i + dir + r.o.length) % r.o.length][0]); this.redo() }
  }
  private paint(n: HTMLElement, r: NonNullable<ReturnType<typeof M.rowOf>>) { if (r.t !== 'slide') return; const v = this.prefs[r.k] as number; $(n, '.tr u').style.transform = `scaleX(${(v - r.a) / (r.b - r.a)})`; $(n, 'output').textContent = r.f(v); n.setAttribute('aria-valuenow', String(v)) }
  private drag(e: PointerEvent) {
    const bar = (e.target as HTMLElement).closest<HTMLElement>('.sl1'); if (!bar) return; const n = bar.closest<HTMLElement>('.rw')!, r = M.rowOf(n.dataset.slide!); if (!r || r.t !== 'slide') return; const box = $(bar, '.tr').getBoundingClientRect(); e.preventDefault(); n.focus({ preventScroll: true })
    const go = (q: PointerEvent) => { const v = Math.round((r.a + clamp((q.clientX - box.left) / box.width) * (r.b - r.a)) / r.d) * r.d; if (+v.toFixed(3) !== this.prefs[r.k]) { this.setPref(r.k, +v.toFixed(3)); this.paint(n, r) } }; go(e)
    const end = () => { removeEventListener('pointermove', go); removeEventListener('pointerup', end); removeEventListener('pointercancel', end) }; addEventListener('pointermove', go); addEventListener('pointerup', end); addEventListener('pointercancel', end)
  }
  /** The icon of the ability in focus comes alive. */
  private focus(t: HTMLElement) { if (t.dataset?.ab === undefined) return; for (const n of this.root.querySelectorAll('.ic.live')) n.classList.remove('live'); $(t, '.ic').classList.add('live') }

  // ---- hands
  use(d: Dev) { if (d === this.device) return; this.device = d; this.fit(); this.h.device(d); this.emit('device', d); if (this.menu && this.screen !== 'loading' && this.screen !== 'results' && this.scr.get(this.screen)?.firstChild && d !== 'touch') queueMicrotask(() => this.menu && this.redo()) }
  private move(dx: number, dy: number) {
    const a = document.activeElement as HTMLElement | null, all = this.navs(); if (!a || !all.includes(a)) { this.first(); return }
    if (dx && (a.dataset.slide || a.dataset.cyc)) { this.nudge(a, dx); return }
    const r = a.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best: HTMLElement | null = null, bd = 1e9
    for (const b of all) { if (b === a) continue; const q = b.getBoundingClientRect(), ox = q.left + q.width / 2 - x, oy = q.top + q.height / 2 - y, edge = dx > 0 ? q.left - r.right : dx < 0 ? r.left - q.right : dy > 0 ? q.top - r.bottom : r.top - q.bottom; if (edge < -12 || ox * dx + oy * dy < 4) continue; const gap = dx ? Math.max(0, Math.max(q.top - r.bottom, r.top - q.bottom)) : Math.max(0, Math.max(q.left - r.right, r.left - q.right)), side = Math.abs(dx ? oy : ox), d = Math.max(0, edge) + gap * 3 + side * 0.3; if (d < bd) { bd = d; best = b } }
    if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); this.cue('hover'); this.again = ''; if (best.dataset.set === 'hero' && best.dataset.v !== this.pick.hero) this.choice('hero', best.dataset.v!) /* coming back to a hero only looks; it must never start the fight */ }
  }
  private key(e: KeyboardEvent) {
    this.use('keys')
    if (this.screen === 'hud') {
      if (e.code === 'Tab') { e.preventDefault(); this.board(true) } else if (e.code === 'Escape' || (e.code === 'KeyP' && !this.owned(e.code))) { e.preventDefault(); if (!e.repeat) this.ask() } else if (/^(Digit|Numpad)[123]$/.test(e.code) && !e.repeat) this.h.choose(+e.code.slice(-1) - 1); return
    }
    if (!this.menu) return
    const at = document.activeElement as HTMLElement | null
    switch (e.code) {
      case 'ArrowUp': case 'KeyW': this.move(0, -1); break; case 'ArrowDown': case 'KeyS': this.move(0, 1); break; case 'ArrowLeft': case 'KeyA': this.move(-1, 0); break; case 'ArrowRight': case 'KeyD': this.move(1, 0); break
      case 'Tab': { const all = this.navs(), i = all.indexOf(at!); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus(); break }
      case 'KeyQ': case 'PageUp': this.flip(-1); break; case 'KeyE': case 'PageDown': this.flip(1); break
      case 'Escape': if (!e.repeat && performance.now() > this.hush) this.goBack(); break; case 'Enter': case 'Space': if (!e.repeat) this.ok(); break
      default: return
    }
    e.preventDefault()
  }
  private flip(d: number) { if (this.screen !== 'settings') return; this.tab = (this.tab + d + M.TABS.length) % M.TABS.length; this.cue('tab'); this.fill(); this.first() }
  private ok() { const a = document.activeElement as HTMLElement | null; if (!a || !this.root.contains(a)) { this.first(); return } if (a.dataset.cyc) { this.nudge(a, 1); return } if (a.dataset.ab) { this.act('start'); return } if (a.dataset.slide) return; if (a.dataset.set === 'hero') this.again = a.dataset.v as Hero; a.click() }
  private gamepad() {
    const g = navigator.getGamepads?.().find((q) => q?.connected && q.mapping === 'standard'); if (this.ear && performance.now() > this.ear.till) this.heard(''); if (!g) return; const b = g.buttons, w = this.padWas, hit = (i: number) => !!b[i]?.pressed && !w[i]
    const x = g.axes[0] ?? 0, y = g.axes[1] ?? 0, now = performance.now(); let dx = 0, dy = 0
    if (Math.hypot(x, y, g.axes[2] ?? 0, g.axes[3] ?? 0) > 0.5 || b.some((q) => q.pressed)) this.use('pad')
    if (this.ear) { const i = b.findIndex((_, k) => k < 16 && hit(k)); if (i >= 0) this.heard(this.ear.pad ? 'Pad' + i : ''); for (let k = 0; k < b.length; k++) w[k] = b[k].pressed; return }
    if (this.screen === 'hud') {
      if (hit(9)) this.ask(); if (!!b[8]?.pressed !== !!w[8]) this.board(!!b[8]?.pressed); if (this.h.offers.length) { if (hit(14)) this.h.choose(0); else if (hit(12)) this.h.choose(1); else if (hit(15)) this.h.choose(2) }
    } else if (this.menu) {
      if (hit(12)) dy = -1; else if (hit(13)) dy = 1; else if (hit(14)) dx = -1; else if (hit(15)) dx = 1
      if (Math.hypot(x, y) > 0.6) { if (now > this.padAx) { this.padAx = now + (this.stuck ? 380 : 130); this.stuck = false; if (Math.abs(x) > Math.abs(y)) dx = Math.sign(x); else dy = Math.sign(y) } } else { this.padAx = 0; this.stuck = true }
      if (dx || dy) this.move(dx, dy); if (hit(0)) this.ok(); else if (hit(1) && now > this.hush) this.goBack(); else if (hit(4)) this.flip(-1); else if (hit(5)) this.flip(1); else if (hit(9) && this.screen === 'pause') this.goBack()
    }
    for (let i = 0; i < b.length; i++) w[i] = b[i].pressed
  }

  /** One unit is a tenth of a rem; the page is laid out as if 1080 high, and phones get larger parts. */
  private fit() {
    const W = innerWidth, H = innerHeight, small = H < 520 && (this.device === 'touch' || H < 440), u = (small ? Math.min(H / 560, W / 1180) : Math.min(H / 1080, W / 1700)) * (small ? 1 : 1)
    flag(this.root, 'small', small); flag(this.root, 'dev-touch', this.device === 'touch'); flag(this.root, 'dev-pad', this.device === 'pad'); document.documentElement.style.fontSize = `${(u * 10 * (this.screen === 'hud' ? this.prefs.hudSize : 1)).toFixed(3)}px`; this.h.size(W, H)
  }
  /** Draws the fight. Call once a frame after the camera has moved. */
  hud(m: Match, view: View, dt: number) {
    this.m = m; if (this.screen !== 'hud' && this.screen !== 'loading') { // While it loads the display is already filled, so the first picture never shows the last match.
 this.h.hear(m); return }
    this.h.frame(m, view, dt); if (this.device === 'touch') this.t.frame(m.f[m.you]); if (this.brdOn && (this.brdT += dt) > 0.5) { this.brdT = 0; this.brd.innerHTML = M.scores(m) }
  }
  dispose() { cancelAnimationFrame(this.raf); this.root.remove() }
}
