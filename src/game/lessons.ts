// The Proving Ground teaches by doing: one thing at a time, ticked off the moment it is done. Afterwards the ground is yours to play on.
import { HEROES, type Act, type Ev, type Fighter, type Hero, type Match } from '../core/types'
import { HERO, KEYS, type Dev, type Slot } from '../ui/words'
type Step = { say: string; sub: string; keys: string[]; /** How much of it is done, 0..1, after this tick. */ done(c: Ctx): number; begin?(f: Fighter): void; help?: (f: Fighter) => void }
type Ctx = { f: Fighter; m: Match; n: number; tick(hit: boolean): void; saw(k: Ev['k'], q?: (e: any) => boolean): boolean; far: number }
const CSS = `.les{position:absolute;left:var(--mx,3.2rem);top:50%;transform:translateY(-62%);width:42rem;padding:2rem 2.4rem 2.2rem;animation:lsi .45s both cubic-bezier(.2,1,.3,1)}@keyframes lsi{0%{opacity:0;translate:-3rem 0}}.les .c{display:flex;justify-content:space-between;font-size:1.7rem;color:#a9e9c6;font-weight:600}.les h3{font-size:3.1rem;line-height:1.12;font-weight:700;margin:.5rem 0 .6rem}.les p{font-size:2rem;line-height:1.28;color:#d5e0e5}.les .ks{display:flex;gap:.7rem;margin-top:1.3rem}.les .ks .kc{font-size:2rem;height:3rem;min-width:3rem}
.les .br{height:.5rem;margin-top:1.6rem;background:rgba(216,232,240,.18);transform:skewX(-24deg);overflow:hidden}.les .br u{display:block;height:100%;background:linear-gradient(90deg,#57d7a8,#d8fff0);transform-origin:0 0;transform:scaleX(0);transition:transform .15s}.les.ok{animation:lso .62s both}@keyframes lso{20%{translate:0 0;filter:brightness(1.9)}60%{opacity:1;translate:0 0}to{opacity:0;translate:-3rem 0}}.small .les,.ui.small .les{top:42%;width:34rem;zoom:.86}`
const once = (k: Ev['k'], q?: (c: Ctx) => (e: any) => boolean) => (c: Ctx) => (c.saw(k, (e) => e.who === c.f.id && (!q || q(c)(e))) ? 1 : 0)
const art = (h: Hero, s: Slot, act: Act): Step => ({ say: HERO[h][s][0], sub: HERO[h][s][1], keys: [s], done: once('fire', () => (e) => e.what === act), help: (f) => { f.cd[s as 'q'] = 0; f.energy = 100 } })
const plan = (h: Hero): Step[] => [
  { say: 'Run about', sub: 'Feel how the ground carries you. Hills give speed, and take it back.', keys: ['move'], done: (c) => c.far / 26 },
  { say: 'Jump, then again in the air', sub: 'The second jump is how you come home after a hard blow.', keys: ['jump'], done: once('airjump') },
  { say: 'Slide', sub: 'Run, then drop into it. Downhill it goes on and on.', keys: ['crouch'], done: (c) => { c.tick(c.f.stance === 'slide'); return c.n / 24 } },
  { say: 'Dodge', sub: 'For a moment nothing can touch you. It works in the air, once.', keys: ['dodge'], done: once('dodge') },
  { say: HERO[h].basic[0], sub: HERO[h].basic[1], keys: ['basic'], done: (c) => { c.tick(c.saw('hit', (e) => e.who === c.f.id)); return c.n / 4 } },
  art(h, 'alt', 'alt'), art(h, 'q', 'q'), art(h, 'e', 'e'), art(h, 'shift', 'shift'),
  { say: HERO[h].r[0], sub: HERO[h].r[1] + ' It fills as you fight; here it is full.', keys: ['r'], begin: (f) => { f.ult = 1 }, help: (f) => { f.ult = 1 }, done: once('fire', () => (e) => e.what === 'r') },
  { say: 'Now send one over the edge', sub: 'The bar over a head is how steady a body stands. The emptier it is, the farther they fly. Wear one down, then hit hard.', keys: ['basic', 'q'], help: (f) => { f.energy = Math.max(f.energy, 60) }, done: once('ko') },
]
export class Lessons {
  private card: HTMLElement; private i = -1; private list: Step[]; private n = 0; private far = 0; private wait = 1.2; private t = 0; private evs: Ev[] = []
  constructor(host: HTMLElement, hero: Hero, private dev: () => Dev, private cue: (c: string) => void) {
    if (!document.getElementById('les-css')) { const s = document.createElement('style'); s.id = 'les-css'; s.textContent = CSS; document.head.append(s) }
    this.list = plan(HEROES.includes(hero) ? hero : 'wren'); this.card = document.createElement('div'); this.card.className = 'les pl'; this.card.style.display = 'none'; host.append(this.card)
  }
  /** After each tick. */
  hear(m: Match) {
    const s = this.list[this.i], f = m.f[m.you]; if (!s || this.wait > 0) return; this.far += Math.hypot(f.v.x, f.v.z) / 60; s.help?.(f); this.evs = m.events
    const c: Ctx = { f, m, n: this.n, far: this.far, tick: (hit) => { if (hit) this.n++, c.n++ }, saw: (k, q) => this.evs.some((e) => e.k === k && (!q || q(e))) }, x = Math.min(1, s.done(c)); this.card.querySelector<HTMLElement>('.br u')!.style.transform = `scaleX(${x})`
    if (x >= 1) { this.card.classList.add('ok'); this.wait = 0.75; this.cue('ready') }
  }
  frame(dt: number, m: Match) { this.t += dt; this.keys(); if (this.i >= this.list.length || (this.wait -= dt) > 0) return; if (this.i < 0 || this.card.classList.contains('ok')) this.next(m) }
  /** Done with lessons for good, or passes one over. */
  next(m: Match) {
    this.i++; this.n = this.far = 0; const s = this.list[this.i], c = this.card; c.classList.remove('ok'); c.style.display = ''; c.style.animation = 'none'; void c.offsetWidth; c.style.animation = ''; if (this.i > this.list.length) { c.style.display = 'none'; return }
    if (!s) { c.innerHTML = `<div class="c"><span>Proving Ground</span></div><h3>That is all of it</h3><p>The rest is nerve. Stay and play as long as you like, or go and take the Crest.</p>`; this.cue('relic'); this.wait = 9; setTimeout(() => { c.classList.add('ok'); setTimeout(() => (c.style.display = 'none'), 620) }, 8000); return }
    s.begin?.(m.f[m.you]); c.innerHTML = `<div class="c"><span>Proving Ground</span><span>${this.i + 1} of ${this.list.length}</span></div><h3></h3><p></p><div class="ks"></div><div class="br"><u></u></div>`; c.querySelector('h3')!.textContent = s.say; c.querySelector('p')!.textContent = s.sub; this.held = ''; this.keys()
  }
  private held = ''
  /** The keys of the device in hand. */
  private keys() { const d = this.dev(), s = this.list[this.i], n = this.card.querySelector('.ks'); if (!s || !n || d === this.held) return; this.held = d; const K = KEYS[d]; n.replaceChildren(...s.keys.flatMap((k) => k === 'move' && d === 'keys' ? K[k].split(' ') : [K[k] ?? '']).filter(Boolean).map((w) => { const e = document.createElement('span'); e.className = 'kc'; e.textContent = w; return e })) }
  show(on: boolean) { this.card.style.visibility = on ? '' : 'hidden' }
  dispose() { this.card.remove() }
}
