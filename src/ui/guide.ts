// The first match explains itself: one card at the side says what to do now and why it matters, points at the place, and goes when it is done. Whoever has learned a thing never sees it again.
import { BODY, WILD, alive, type Ev, type Fighter, type Goal, type Match, type V3 } from '../core/types'
import { $, clamp, el, fill, flag, text } from './dom'
import { icon } from './icons'
import { goalMark } from './marks'
import { COACH } from './words'
type Place = { p: V3; key: string }
type Step = { id: string; icon: string; keys?: string[]; /** Only while this holds. */ when?(m: Match, f: Fighter): boolean; at?(m: Match, f: Fighter): Goal | Fighter | null; /** 0..1 of it done. */ part?(g: Guide, m: Match, f: Fighter): number; /** Seconds it may ask for attention. */ hold?: number }
const flat = (a: V3, b: V3) => Math.hypot(a.x - b.x, a.z - b.z)
const near = <T extends { p: V3 }>(l: T[], p: V3) => { let b: T | null = null, d = 1e9; for (const q of l) { const e = flat(q.p, p); if (e < d) { d = e; b = q } } return b }
const open = (m: Match, k: Goal['kind']) => m.goals.find((g) => g.kind === k && g.open) ?? null
const well = (m: Match, f: Fighter) => near(m.goals.filter((g) => g.kind === 'well' && g.open && g.team !== f.team), f.p)
const golem = (m: Match, f: Fighter) => near(m.f.filter((o) => o.kind === 'golem' && o.team === WILD && alive(o)), f.p)
const inside = (g: Goal | null, f: Fighter) => !!g && flat(g.p, f.p) < g.r && Math.abs(g.p.y - f.p.y) < 5
/** Great moments first: each has its say the first time it comes round. */
const MOMENTS: Step[] = [
  { id: 'relic', icon: 'relic.crown', when: (_, f) => !!f.offer, hold: 20 },
  { id: 'titan', icon: 'titan', when: (m) => { const g = open(m, 'titan'); return !!g && g.team < 0 }, at: (m) => open(m, 'titan'), hold: 30 },
  { id: 'crown', icon: 'crown', when: (m) => !!open(m, 'crown'), at: (m) => open(m, 'crown'), hold: 30 },
  { id: 'shrine', icon: 'shrine', when: (m) => !!open(m, 'shrine'), at: (m) => open(m, 'shrine'), hold: 30 },
  { id: 'ult', icon: '.r', keys: ['r'], when: (_, f) => f.ult >= 0.999, hold: 14 },
]
const FIRST: Step[] = [
  { id: 'go', icon: 'well', keys: ['move', 'jump'], when: (m, f) => !!well(m, f), at: well, hold: 60 },
  { id: 'hold', icon: 'well', when: (m, f) => !!well(m, f), at: well, part: (_, m, f) => { const g = well(m, f); return g && inside(g, f) ? f.team === 0 ? g.hold : -g.hold : 0 }, hold: 60 },
  { id: 'strike', icon: '.basic', keys: ['basic'], part: (g) => g.hits / 4, hold: 30 },
  { id: 'arts', icon: '.q', keys: ['q', 'e', 'alt', 'shift'], part: (g) => g.used.size / 3, hold: 25 },
  { id: 'air', icon: 'jump', keys: ['jump'], hold: 14 },
  { id: 'ko', icon: 'ring', at: (m, f) => near(m.f.filter((o) => o.team === 1 - f.team && alive(o) && o.kind !== 'titan'), f.p), hold: 45 },
  { id: 'camp', icon: 'camp', when: (m, f) => !!golem(m, f), at: golem, hold: 45 },
]
export class Guide {
  root = el('<div class="coach pl"><div class="ch"><div class="ic"></div><div><small></small><h4></h4></div></div><p></p><div class="ks"></div><div class="br"><u></u></div></div>')
  /** Where the card points. */ at: Place | null = null; hits = 0; used = new Set<string>()
  private s: Step | null = null; private t = 0; private gap = 2.5; private ok = 0; private told = new Map<string, number>(); private where: Place = { p: { x: 0, y: 0, z: 0 }, key: '' }
  private ic = $(this.root, '.ic'); private no = $(this.root, 'small'); private h = $(this.root, 'h4'); private p = $(this.root, 'p'); private ks = $(this.root, '.ks'); private br = $(this.root, '.br'); private u = $(this.root, '.br u')
  constructor(private known: Set<string>, private learn: (id: string) => void, private caps: (keys: string[]) => string) {}
  begin() { this.s = null; this.gap = 2.5; this.ok = this.t = this.hits = 0; this.used.clear(); this.told.clear(); this.at = null; flag(this.root, 'on', false) }
  private has(id: string) { return this.known.has('c.' + id) }
  /** Nothing left to teach about the start of a match. */ get grown() { return FIRST.every((s) => this.has(s.id)) }
  private got(id: string) { if (this.has(id)) return; this.learn('c.' + id); if (this.s?.id === id && this.ok <= 0) { this.ok = 1; fill(this.u, 1); flag(this.root, 'ok', true) } }
  hear(m: Match, e: Ev) {
    const you = m.you, f = m.f[you]
    if (e.k === 'hit' && e.who === you && e.other !== you) { if (++this.hits >= 4) this.got('strike') }
    else if (e.k === 'fire' && e.who === you) { if (e.what === 'r') this.got('ult'); else if (e.what === 'q' || e.what === 'e' || e.what === 'alt' || e.what === 'shift') { this.used.add(e.what); if (this.used.size >= 3) this.got('arts') } }
    else if (e.k === 'airjump' && e.who === you) this.got('air')
    else if (e.k === 'ko' && e.who === you && e.other !== you && m.f[e.other]?.team === 1 - f.team) this.got('ko')
    else if (e.k === 'match' && e.team === f.team) { if (e.what === 'campDown') this.got('camp'); else if (e.what === 'titanFalls') this.got('titan'); else if (e.what === 'goalTaken') { const g = e.p ? near(m.goals, e.p) : null; if (g && flat(g.p, f.p) < g.r + 2) { if (g.kind === 'well') { this.got('go'); this.got('hold') } else this.got(g.kind) } } }
  }
  private pick(m: Match, f: Fighter) {
    for (const s of MOMENTS) if (!this.has(s.id) && s.when!(m, f) && (this.told.get(s.id) ?? 0) < 1) return s
    for (let n = 0; n < 2; n++) for (const s of FIRST) if (!this.has(s.id) && (this.told.get(s.id) ?? 0) <= n && (!s.when || s.when(m, f))) return s
    return null
  }
  frame(m: Match, f: Fighter, dt: number, on: boolean) {
    this.at = null; if (!on || m.mode !== 'war' || m.phase !== 'play') { flag(this.root, 'on', false); return }
    if (this.ok > 0) { this.ok -= dt; if (this.ok > 0) return; this.s = null; this.gap = 0.5; flag(this.root, 'on', false) }
    if (!alive(f)) { flag(this.root, 'on', false); return }
    if (!this.has('go') && inside(well(m, f), f)) this.got('go'); if (this.ok > 0) return
    if ((this.gap -= dt) > 0) return
    // A great moment may break in on a smaller lesson.
    const s = this.s, over = s && ((s.when && !s.when(m, f)) || (this.t += dt) > s.hold!)
    if (over) { const n = (this.told.get(s.id) ?? 0) + 1; this.told.set(s.id, n); if (MOMENTS.includes(s) || n > 1) this.learn('c.' + s.id) }
    if (!s || over || (!MOMENTS.includes(s) && this.t > 3 && MOMENTS.some((q) => !this.has(q.id) && !this.told.get(q.id) && q.when!(m, f)))) { const n = this.pick(m, f); if (!n) { this.s = null; this.gap = 1; flag(this.root, 'on', false); return } if (n !== s) this.show(n, f) }
    const q = this.s!; flag(this.root, 'on', true); const g = q.at?.(m, f); if (g) { const w = this.where; w.p.x = g.p.x; w.p.y = g.p.y + ('r' in g ? 0 : BODY[(g as Fighter).kind].h); w.p.z = g.p.z; w.key = 'r' in g ? goalMark(m, g as Goal) || (g as Goal).kind : 'foe'; this.at = w } const mark = g && 'r' in g ? goalMark(m, g as Goal) : ''; text(this.h, COACH[q.id][0].replace('{at}', mark ? 'Well ' + mark : 'the well')); if (q.part) fill(this.u, clamp(q.part(this, m, f)))
  }
  private show(s: Step, f: Fighter) {
    this.s = s; this.t = 0; const i = FIRST.indexOf(s); this.ic.innerHTML = icon(s.icon[0] === '.' ? f.kind + s.icon : s.icon); text(this.no, i < 0 ? 'New' : `First steps, ${FIRST.filter((q) => this.has(q.id)).length + 1} of ${FIRST.length}`); text(this.p, COACH[s.id][1]); this.keys(); this.br.style.display = s.part ? '' : 'none'; fill(this.u, 0); flag(this.root, 'ok', false); this.root.style.animation = 'none'; void this.root.offsetWidth; this.root.style.animation = ''
  }
  /** The caps of the device in hand. */
  keys() { const k = this.s?.keys ? this.caps(this.s.keys) : ''; this.ks.innerHTML = k; this.ks.style.display = k ? '' : 'none' }
}
