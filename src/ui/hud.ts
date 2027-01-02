import { BOONS, BODY, NOBODY, WILD, alive, type Element, type Ev, type Fighter, type Goal, type Hero, type MapData, type Match, type V3 } from '../core/types'
import { Atlas, Compass } from './chart'
import { $, clamp, css, el, esc, fill, flag, kick, mmss, num, place, see, text } from './dom'
import { Guide } from './guide'
import { Herald, type Rank, type Word } from './herald'
import { icon } from './icons'
import { goalMark } from './marks'
import { isHero, portrait } from './portraits'
import { TEAMS, type Prefs } from './prefs'
import { spread, type Box, type Rim, type Spot } from './spread'
import { ACT, EL_HUE, GOAL, HERO, HINTS, HOW, KEYS, KIND_NAME, MAP, MULTI, RELIC, ROMAN, TIPS, WHY, type Dev, type RelicText, type Slot } from './words'
/** How the camera sees. `project` gives CSS pixels; `front` false or `z` past 1 means behind the eye. The object it returns may be reused. */
export type View = { project(p: V3): { x: number; y: number; z?: number; front?: boolean }; yaw: number; /** Degrees. */ fov: number; /** Whether a body is in plain sight. */ sees?(id: number): boolean; /** Energy an ability costs. */ cost?(slot: Slot): number; /** Crosshair spread 0..1. */ spread?: number; fps?: number }
export type Cue = 'hover' | 'press' | 'back' | 'tab' | 'slide' | 'start' | 'ready' | 'ult' | 'note' | 'act' | 'count' | 'go' | 'tick' | 'relic' | 'denied' | 'hit' | 'ko' | 'victory' | 'defeat'
const TILES: Slot[] = ['q', 'e', 'alt', 'shift'], WHITE = '#eef4f7'
const face = (f: { kind: string }) => isHero(f.kind) ? portrait(f.kind as Hero) : icon(f.kind === 'titan' ? 'titan' : 'camp')
export const dia = (f: { kind: string }, c = '') => `<div class="dia ${c}"><div class="rim"></div><div class="in"></div><div class="pic">${face(f)}</div></div>`
const CROSS: Record<Hero, string> = {
  wren: '<g class="sp"><path d="M14 22A20 20 0 0 1 22 14M42 14A20 20 0 0 1 50 22M50 42A20 20 0 0 1 42 50M22 50A20 20 0 0 1 14 42"/></g><path d="M4 32H13M51 32H60" stroke-width="1.2" opacity=".8"/><path class="d" d="M32 27L33.200 30.800L37 32L33.200 33.200L32 37L30.800 33.200L27 32L30.800 30.800Z"/>',
  vane: '<g class="sp"><path d="M20 20H14V44H20M44 20H50V44H44"/></g><circle class="d" cx="32" cy="32" r="1.800"/>',
  bastion: '<g class="sp"><path d="M16 24L32 12L48 24M16 40L32 52L48 40" stroke-width="2.400"/></g><path class="d" d="M32 29L35 32L32 35L29 32Z"/>',
  sera: '<g class="sp"><path d="M18 46A20 20 0 0 1 18 18M46 18A20 20 0 0 1 46 46"/></g><circle cx="32" cy="32" r="4" stroke-width="1.400"/><circle class="d" cx="32" cy="32" r="1.300"/>',
  kael: '<g class="sp"><path d="M15 15L23 23M49 15L41 23M15 49L23 41M49 49L41 41" stroke-width="2.600"/></g><circle class="d" cx="32" cy="32" r="2"/>',
}
const PLAIN = { dot: '<circle class="d" cx="32" cy="32" r="2.400"/>', cross: '<g class="sp"><path d="M32 12V22M32 42V52M12 32H22M42 32H52"/></g><circle class="d" cx="32" cy="32" r="1.400"/>' }
const MARK = '<svg class="mark" viewBox="0 0 64 64"><path d="M6 6Q20 14 26 26Q14 20 6 6ZM58 6Q44 14 38 26Q50 20 58 6ZM6 58Q20 50 26 38Q14 44 6 58ZM58 58Q44 50 38 38Q50 44 58 58Z"/></svg>'
/** One number for one foe: blows that follow each other run together in it. */
type Dmg = { n: HTMLElement; p: V3; h: number; t: number; sum: number; other: number; s: number; side: number; pop: number }
type Tag = { n: HTMLElement; nm: HTMLElement; st: HTMLElement; now: HTMLElement; lag: HTMLElement; id: number; who: string; x: number; y: number; w: number; h: number; k: number }
type Way = { n: HTMLElement; ic: HTMLElement; m: HTMLElement; ar: HTMLElement; key: string; ox: number; oy: number }
type Want = Spot & { key: string; html: string; hue: string; label: string; sos: boolean; goal: boolean; mid: boolean; x0: number; y0: number }
const HOLD = 0.85, GONE = 0.55
/** What the match left behind, for the closing screen. */
export type Tale = { lead: number[]; moments: { at: number; icon: string; say: string; team: number }[]; combo: number; hardest: number; longest: number; multi: number }

const NEXT: Record<NonNullable<Match['next']>['what'], string> = { kindle: 'Bright well', elder: 'Elder Golem', crown: 'Crown', shrine: 'Shrine', weather: 'Weather turns', titan: 'The Titan', cliff: 'Cliff falls', surge: 'Double points', act: 'Next act', relic: 'Relic' }, SKY = { gale: 'Gale', storm: 'Storm', moontide: 'Moontide' }

const MARKS = ['hit', 'mbig', 'ko']
export class Hud {
  root = el(`<div class="hud">
    <div class="tags"></div><div class="ways"></div><div class="nums"></div>${'<div class="ouch"></div>'.repeat(4)}
    <div class="top"><svg viewBox="0 0 1040 76" preserveAspectRatio="none"><defs><linearGradient id="ta"><stop stop-color="var(--us)" stop-opacity="0"/><stop offset=".55" stop-color="var(--us)" stop-opacity=".42"/><stop offset="1" stop-color="var(--us)" stop-opacity=".75"/></linearGradient><linearGradient id="tb"><stop stop-color="var(--them)" stop-opacity=".75"/><stop offset=".45" stop-color="var(--them)" stop-opacity=".42"/><stop offset="1" stop-color="var(--them)" stop-opacity="0"/></linearGradient><linearGradient id="tl"><stop stop-color="var(--us)"/><stop class="ld" offset=".47" stop-color="var(--us)"/><stop class="ld" offset=".53" stop-color="var(--them)"/><stop offset="1" stop-color="var(--them)"/></linearGradient><linearGradient id="td" x2="0" y2="1"><stop stop-color="#1b2630" stop-opacity=".96"/><stop offset="1" stop-color="#26343f" stop-opacity=".94"/></linearGradient></defs>
      <path d="M20 4H296L322 42H20Z" fill="url(#ta)"/><path d="M1020 4H744L718 42H1020Z" fill="url(#tb)"/><path d="M300 0H740L708 44H332Z" fill="url(#td)"/><path d="M286 0L324 51H716L754 0" fill="none" stroke="url(#tl)" stroke-width="3"/><path d="M300 0L332 44H708L740 0" fill="none" stroke="rgba(226,238,243,.38)"/>
      <path d="M253 12H271L285 33H267ZM279 12H297L311 33H293Z" fill="color-mix(in srgb, var(--us) 82%, #fff)" stroke="rgba(8,14,20,.45)" stroke-width="1.500"/><path d="M787 12H769L755 33H773ZM761 12H743L729 33H747Z" fill="color-mix(in srgb, var(--them) 86%, #fff)" stroke="rgba(8,14,20,.45)" stroke-width="1.500"/></svg>
      <div class="line"><b class="mn"></b><i></i><span class="sz"></span><i class="ci"></i><span class="clk"></span></div><div class="sc a sh">0</div><div class="sc b sh">0</div>
      <div class="gn a sh"></div><div class="gn b sh"></div><div class="strip"><div class="act l"></div><div class="goals"></div><div class="act r"></div></div></div>
    <div class="squad">${'<div class="sq"></div>'.repeat(3)}</div>
    <div class="map"><canvas></canvas></div>
    <div class="feed">${'<div class="fd"></div>'.repeat(4)}</div>
    <div class="aim"></div>${MARK}
    <div class="combo"><b>0</b><span>HITS</span><div class="lf"><u></u></div><i class="tot"></i></div><div class="deed"></div>
    <div class="home"><div class="ro"><svg viewBox="0 0 64 64"><path d="M32 4L54 34L40 30V58H24V30L10 34Z"/></svg></div><p class="sh">GET BACK</p></div>
    <div class="me"><div class="vit"><div class="port"></div><div class="bed"><svg viewBox="0 0 314 70" preserveAspectRatio="none"><path d="M0 0H287L314 35L287 70H0Z" fill="rgba(15,22,29,.82)"/><path d="M20 .7H287L313 35L287 69.300H20" fill="none" stroke="rgba(216,232,240,.5)" stroke-width="1.200"/></svg>
      <div class="say"><b class="hpn"></b><i></i><span class="enn"></span></div><div class="bar hp"><div class="lag"></div><div class="now"></div><div class="tk"></div><svg class="crk" viewBox="0 0 270 18" preserveAspectRatio="none"><path d="M40 0L48 7L43 10L54 18L50 10L56 7ZM118 0L112 8L120 9L114 18L124 8L117 7ZM196 0L204 6L198 11L208 18L205 11L212 6Z"/></svg></div><div class="bar en"><div class="now"></div></div></div>
      <div class="lv">1</div><div class="rel"></div></div>
      <div class="tiles"></div></div>
    <div class="shout"></div><div class="cnt"></div>
    <div class="hint pl"><span class="ok">✓</span><span class="w"></span></div><div class="use1 sh"></div><div class="fps"></div>
    <div class="dead"><div class="cd pl"></div></div><div class="offer"><h4></h4><div class="row"></div><div class="tm"><u></u></div></div></div>`)
  atlas: Atlas | null = null; compass = new Compass($<HTMLCanvasElement>(this.root, '.map canvas')); dev: Dev = 'keys'; tale: Tale = { lead: [], moments: [], combo: 0, hardest: 0, longest: 0, multi: 0 }
  offers: string[] = []; known = new Set<string>(); readonly guide: Guide; /** Called when something has been learned, so that it can be kept. */ onLearn = () => {}
  private q = <T extends HTMLElement = HTMLElement>(s: string) => $<T>(this.root, s)
  private clk = this.q('.clk'); private sa = this.q('.sc.a'); private sb = this.q('.sc.b'); private top = this.q('.top'); private goalsBox = this.q('.goals'); private actL = this.q('.act.l'); private actR = this.q('.act.r'); private ld = this.root.querySelectorAll('.ld')
  private vit = this.q('.vit'); private hp = this.q('.hp .now'); private lag = this.q('.hp .lag'); private en = this.q('.en .now'); private hpn = this.q('.hpn'); private enn = this.q('.enn'); private lv = this.q('.lv'); private rel = this.q('.rel')
  private tiles = this.q('.tiles'); private cross = this.q('.aim'); private mark = this.q('.mark'); private combo = this.q('.combo'); private comboB = this.q('.combo b'); private comboL = this.q('.combo .lf u'); private comboT = this.q('.combo .tot')
  private home = this.q('.home'); private homeR = this.q('.home .ro'); private shout = this.q('.shout'); private deed = this.q('.deed'); private strip = this.q('.strip'); private gn = [this.q('.gn.a'), this.q('.gn.b')].map((n) => ({ n, t: 9, why: '', sum: 0 })); private cnt = this.q('.cnt'); private hint = this.q('.hint'); private hintW = this.q('.hint .w'); private deadBox = this.q('.dead'); private offer = this.q('.offer'); private offerT = this.q('.offer .tm u'); private fpsBox = this.q('.fps'); private useBox = this.q('.use1')
  private ouch = [...this.root.querySelectorAll<HTMLElement>('.ouch')].map((n) => ({ n, t: 9, d: { x: 0, y: 0, z: 0 } as V3, w: 0 })); private feed = [...this.root.querySelectorAll<HTMLElement>('.fd')].map((n) => ({ n, t: 99 })); private squad = [...this.root.querySelectorAll<HTMLElement>('.sq')].map((n) => ({ n, key: '', now: n, en: n, bk: n }))
  private tags: Tag[] = []; private ways: Way[] = []; private nums: Dmg[] = []; private gl: { n: HTMLElement; key: string }[] = []; private tl = new Map<Slot, { n: HTMLElement; sw: HTMLElement; num: HTMLElement; was: number; use: number }>()
  private heard = -1; private hero = ''; private relKey = ''; private was = { hp: 100, a: 0, b: 0, ult: 0, clock: 0, when: '', sp: 0 }; private sp: SVGElement[] = []; private cmb = { n: 0, t: 9, sum: 0 }; private streak = { n: 0, t: 99 }; private herald = new Herald(); private word: Word | null = null; private deedT = 9; private src: Record<string, [number, number]> = {}; private rem = 10; private boxT = 0; private boxes: Box[] = []; /** What is being said just now: names, signs and numbers keep off it. */ private lid: Box = { x0: 0, y0: -999, x1: 0, y1: -999 }; /** The same for the great count. */ private tally: Box = { x0: 0, y0: -999, x1: 0, y1: -999 }; private tallyT = 0; /** All that signs keep off in this picture: the fixed parts and the names. */ private keep: Box[] = []; private names: Box[] = Array.from({ length: 24 }, () => ({ x0: 0, y0: 0, x1: 0, y1: 0 })); private rim: Rim = { cx: 0, cy: 0, rx: 1, ry: 1, down: 1 }; private wants: Want[] = []; private bot = false; private told = new Map<string, number>()
  private hintId = ''; private hintT = 0; private hintDone = -1; private hintGap = 0; private off = 0; private shore: V3 = { x: 0, y: 0, z: 0 }; private shoreT = 0; private mapT = 0; private W = 0; private H = 0; private killer: { who: number; how: string; id: number } = { who: NOBODY, how: 'ring', id: 0 }; private dead = false; private offerLife = 0; private offerAge = 0; private airT = 0; private airP: V3 = { x: 0, y: 0, z: 0 }; private near = new Float32Array(64); private teams: [string, string] = TEAMS['blue-red']; private key = ''; private tmp: V3 = { x: 0, y: 0, z: 0 }; private mourned = -1; private seenOffer: Fighter['offer'] = undefined
  constructor(private say: (c: Cue, x?: number) => void, private prefs: () => Prefs, private pick: (id: string, i: number) => void) {
    this.guide = new Guide(this.known, (id) => { this.known.add(id); this.say('ready'); this.onLearn() }, (k) => k.flatMap((a) => this.keyOf(a).split(a === 'move' && this.dev === 'keys' ? ' ' : '\n')).filter(Boolean).map((w) => `<span class="kc">${w}</span>`).join('')); this.squad[0].n.parentElement!.after(this.guide.root)
    const tags = this.q('.tags'), ways = this.q('.ways'), nums = this.q('.nums')
    for (let i = 0; i < 14; i++) { const n = el('<div class="tag at sh" style="visibility:hidden"><div class="nm"></div><div class="bar"><div class="lag"></div><div class="now"></div><div class="tk"></div></div><div class="st"></div></div>'); tags.append(n); this.tags.push({ n, nm: $(n, '.nm'), st: $(n, '.st'), now: $(n, '.now'), lag: $(n, '.lag'), id: -1, who: '', x: 0, y: 0, w: 0, h: 0, k: 1 }) }
    for (let i = 0; i < 14; i++) { const n = el('<div class="wp at" style="visibility:hidden"><div class="ar"></div><u></u><u></u><div class="ic"></div><div class="m sh"></div></div>'); ways.append(n); this.ways.push({ n, ic: $(n, '.ic'), m: $(n, '.m'), ar: $(n, '.ar'), key: '', ox: 0, oy: 0 }); this.wants.push({ x: 0, y: 0, off: false, r: 0, w: 1, key: '', html: '', hue: '', label: '', sos: false, goal: false, mid: false, x0: 0, y0: 0 }) }
    for (let i = 0; i < 8; i++) { const n = el('<div class="dn at" style="visibility:hidden"></div>'); nums.append(n); this.nums.push({ n, p: { x: 0, y: 0, z: 0 }, h: 1, t: 9, sum: 0, other: -1, s: 1, side: 1, pop: 9 }) }
    this.offer.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.rc'); if (b) this.choose(+b.dataset.i!) })
  }
  /** A new map, for the chart and the way back. */
  map(d: MapData) { this.atlas = new Atlas(d) }
  begin() { this.tale = { lead: [], moments: [], combo: 0, hardest: 0, longest: 0, multi: 0 }; this.heard = -1; this.hero = ''; this.cmb = { n: 0, t: 9, sum: 0 }; this.streak = { n: 0, t: 99 }; this.herald.clear(); this.show(null); this.guide.begin(); this.src = {}; for (const g of this.gn) { g.t = 9; g.sum = 0; flag(g.n, 'on', false) } this.deedT = 9; flag(this.deed, 'on', false); for (const f of this.feed) { f.t = 99; flag(f.n, 'on', false) } this.hintId = ''; flag(this.hint, 'on', false); for (const q of this.nums) { q.t = 9; q.other = -1; see(q.n, 0) } this.hushOffer() }
  size(w: number, h: number) { this.W = w; this.H = h; this.rem = parseFloat(document.documentElement.style.fontSize) || 10; this.boxT = 0; const r = $(this.root, '.map').getBoundingClientRect(); this.compass.size(r.width, Math.min(2, devicePixelRatio || 1)) }
  device(d: Dev) { this.dev = d; this.hero = ''; this.hintId = ''; this.boxT = 0; this.guide.keys(); if (this.offers.length) this.offerRelics(this.offers, this.offerLife) }
  keyOf(a: string) { return KEYS[this.dev][a] ?? '' }
  private cap(a: string) { const k = this.keyOf(a); return k ? `<span class="kc">${k}</span>` : '' }

  // ---- words on the screen
  /** Puts a word in the one place for words, or in line for it. */
  private put(key: string, rank: Rank, life: number, cls: string, hue: string, html: string) { this.herald.put({ key, rank, life, cls, hue, html }) }
  private show(w: Word | null) { if (w === this.word) return; const old = this.shout.lastElementChild as HTMLElement | null; if (old) { old.classList.add('out'); setTimeout(() => old.remove(), 220); while (this.shout.children.length > 1) this.shout.firstElementChild!.remove() } this.word = w; if (!w) return; this.shout.append(el(`<div class="wd ${w.cls}" style="--o:${w.hue}">${w.html}</div>`)); this.say(w.rank === 4 ? 'act' : 'note') }
  /** News of goals: a plate with a sign. */
  note(ic: string, title: string, sub = '', hue = WHITE, life = 2.2, key = title) { this.put(key, 2, life, 'nt pl', hue, `<div class="ic">${icon(ic)}</div><div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>`) }
  /** Your own great deeds. */
  cry(title: string, sub = '', hue = '#ffd27a', life = 1.4) { this.put('deed', 3, life, 'kd', hue, `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}`) }
  /** A turn of the whole match. */
  banner(k: string, h: string, l: string, hue = '#ffd27a') { this.put(h, 4, 3.4, 'big', hue, `<small>${k}</small><b>${h}</b><i></i><span>${l}</span>`) }
  /** A small word by the chain count, for a clever moment. */
  private nice(w: string, sub = '', hue = '#ffe49c') { this.deed.innerHTML = `<b>${w}</b>${sub ? ` ${sub}` : ''}`; css(this.deed, '--o', hue); this.deedT = 0; kick(this.deed, 'on') }
  /** What others did, and what matters only a little: a line at the side. */
  private line(html: string, yours = false) { const r = this.feed.reduce((a, b) => b.t > a.t ? b : a); r.t = 0; r.n.innerHTML = html; flag(r.n, 'yours', yours); flag(r.n, 'on', true); r.n.parentElement!.prepend(r.n) } // put in anew, its animation starts anew
  private aside(ic: string, say: string, hue = WHITE) { this.line(`${icon(ic)}<span style="color:color-mix(in srgb, ${hue} 62%, #fff)">${say}</span>`) }
  /** Someone else is teaching. */ mute = false
  /** A warning or a trick at the moment it helps; nobody is told the same thing more than three times. */
  tip(id: string, hold = 5) { if (this.mute || this.bot || !this.prefs().hints || this.known.has(id) || this.hintId || this.hintGap > 0 || this.dead) return; const n = (this.told.get(id) ?? 0) + 1; this.told.set(id, n); if (n >= 3) { this.known.add(id); this.onLearn() } this.hintId = id; this.hintT = hold; this.hintDone = -1; this.hintW.innerHTML = HINTS[id].replace(/\{(\w+)\}/g, (_, a) => this.cap(a) || `<b>${{ r: 'the gold button', jump: 'Jump' }[a as string] ?? ''}</b>`); flag(this.hint, 'done', false); flag(this.hint, 'on', true) }
  get taught() { return [...this.known] }
  done(id: string) { if (this.bot || this.known.has(id)) return; this.known.add(id); this.onLearn(); if (this.hintId === id && this.hintDone < 0) { this.hintDone = 1; flag(this.hint, 'done', true); this.say('ready') } }

  // ---- relics
  offerRelics(list: string[], life = 20) {
    this.offers = list; this.offerLife = life; this.offerAge = 0; text($(this.offer, 'h4'), 'Choose a relic')
    $(this.offer, '.row').innerHTML = list.map((id, i) => { const r: RelicText = RELIC[id] ?? { name: id, line: '', tier: 1 }; return `<button class="rc pl" data-i="${i}"><div class="ic">${icon('relic.' + id)}</div><b>${esc(r.name)}</b><small>Tier ${ROMAN[r.tier]}${r.active ? ', press to wake' : ''}</small><p>${esc(r.line)}</p>${this.dev === 'touch' ? '' : `<span class="kc">${this.dev === 'pad' ? ['Left', 'Up', 'Right'][i] : i + 1}</span>`}</button>` }).join('')
    flag(this.offer, 'on', true); this.say('relic')
  }
  hushOffer() { this.offers = []; flag(this.offer, 'on', false) }
  choose(i: number) { const id = this.offers[i]; if (!id) return false; const b = this.offer.querySelectorAll('.rc')[i]; b?.classList.add('got'); this.offers = []; this.say('start'); this.pick(id, i); setTimeout(() => { if (!this.offers.length) flag(this.offer, 'on', false) }, 450); return true }

  // ---- what happened this tick
  hear(m: Match) {
    if (m.tick === this.heard) return
    this.heard = m.tick; this.bot = !!m.f[m.you]?.bot; for (const e of m.events) { this.ev(m, e); if (!this.bot) this.guide.hear(m, e) }
  }
  private who(m: Match, i: number) { const f = m.f[i]; return f ? `<span class="t${f.team === WILD ? 2 : f.team}">${esc(f.name || KIND_NAME[f.kind])}</span>` : '<span class="t2">The Crest</span>' }
  private nameOf(m: Match, i: number) { const f = m.f[i]; return f ? f.name || KIND_NAME[f.kind] : 'The Crest' }
  private goalAt(m: Match, e: { x: number; p?: V3 }): Goal | undefined { let b: Goal | undefined, d = 1e9; if (e.p) for (const g of m.goals) { const q = (g.p.x - e.p.x) ** 2 + (g.p.z - e.p.z) ** 2; if (q < d) { d = q; b = g } } return b ?? m.goals[e.x] }
  private moment(m: Match, ic: string, say: string, team: number) { if (this.tale.moments.length < 40) this.tale.moments.push({ at: m.clock, icon: ic, say, team }) }
  private ev(m: Match, e: Ev) {
    const you = m.you, T = this.tale
    if (e.k === 'hit') {
      if (e.other < 64 && e.other >= 0 && e.who === you) this.near[e.other] = 0
      if (e.who === you && e.other !== you) {
        const c = this.cmb, soft = e.what === 'beam' && e.dmg < 3; c.n = c.t < 2.4 ? c.n + (soft ? 0 : 1) : 1; c.sum = c.t < 2.4 ? c.sum + e.dmg : e.dmg; c.t = 0; T.combo = Math.max(T.combo, c.n); T.hardest = Math.max(T.hardest, e.mag); if (c.n > 1 && !soft) { num(this.comboB, c.n); kick(this.comboB, 'pop'); flag(this.combo, 'hot', c.n >= 8); flag(this.combo, 'wild', c.n >= 15) }
        const heavy = e.mag > 22; kick(this.mark, heavy ? 'mbig' : 'hit', MARKS); this.say('hit', e.mag); this.dmg(m, e.other, e.p, e.dmg, e.mag, e.el); 
      }
      if (e.other === you) { const o = this.ouch.reduce((a, b) => b.t > a.t ? b : a), f = m.f[e.who], p = m.f[you].p; o.t = 0; o.w = clamp(0.4 + e.mag / 35); if (f) { o.d.x = f.p.x - p.x; o.d.z = f.p.z - p.z } else { o.d.x = -e.d.x; o.d.z = -e.d.z } if (e.who >= 0 && e.who < 64) this.near[e.who] = 0; if (e.mag > 4) kick(this.vit, 'hurt') }
    } else if (e.k === 'ko') {
      const f = m.f[e.other]; if (!f) return
      if (isHero(f.kind) || f.kind === 'titan') { this.line(`${e.who === e.other || e.who === NOBODY ? '' : this.who(m, e.who)}${icon(e.how)}${this.who(m, e.other)}`, e.who === you || e.other === you) }
      if (e.other === you) { this.killer = { who: e.who, how: e.how, id: this.killer.id + 1 }; this.cmb.t = 9; this.streak.n = 0 }
      if (e.who === you && e.other !== you) {
        kick(this.mark, 'ko', MARKS); this.say('ko')
        if (!isHero(f.kind)) return
        const s = this.streak; s.n = s.t < 9 ? s.n + 1 : 1; s.t = 0; T.multi = Math.max(T.multi, s.n); const n = Math.min(s.n, 5)
        this.cry(s.n > 1 ? MULTI[n] + (n < 4 ? ' knock-out' : '') : HOW[e.how][0], this.nameOf(m, e.other), s.n > 2 ? '#ff9a4a' : '#ffe0a0', s.n > 1 ? 1.8 : 1.4)
        if (s.n > 1) this.moment(m, e.how, `You landed a ${MULTI[n].toLowerCase()} knock-out`, 0)
      } else if (f.kind !== 'titan' && e.who >= 0 && m.f[e.who]?.x.multi >= 3) this.moment(m, e.how, `${this.nameOf(m, e.who)} ran wild`, m.f[e.who].team)
    } else if (e.k === 'match') this.news(m, e)
    else if (e.k === 'tandem') { if (e.who === you) this.nice('Together', `with ${this.nameOf(m, e.other)}`, '#a5f3c8'); else if (e.other === you) this.nice('Good setup', this.nameOf(m, e.who), '#a5f3c8') }
    else if (e.k === 'spike') { if (e.who === you) this.nice('Spiked', this.nameOf(m, e.other), '#ffb48a') }
    else if (e.k === 'dry') { if (e.who === you) { const t = this.tl.get(e.what as Slot); if (t) { kick(t.n, 'no'); if (e.mag) kick(this.vit, 'dry'); this.say('denied') } } }
    else if ('who' in e && e.who === you) {
      if (e.k === 'tech') this.done('tech')
      else if (e.k === 'cast' || e.k === 'fire') { const t = this.tl.get(e.what as Slot); if (t) { t.use = 0.22; flag(t.n, 'use', true) } if (e.what === 'r') this.done('ult') }
      else if (e.k === 'slip') this.nice('Slipped', '', '#c8ffe9'); else if (e.k === 'parry') this.nice('Parried'); else if (e.k === 'rescue') this.nice('Saved', e.other !== undefined ? this.nameOf(m, e.other) : '', '#a5f3c8'); else if (e.k === 'level') { kick(this.lv, 'up'); this.nice(`Level ${m.f[you].level}`, '', '#ffe0a0') } 
    }
  }
  private news(m: Match, e: Extract<Ev, { k: 'match' }>) {
    const mine = e.team === m.f[m.you].team, hue = e.team === NOBODY || e.team === WILD ? WHITE : mine ? this.teams[0] : this.teams[1], g = this.goalAt(m, e)
    switch (e.what) {
      case 'count': if (e.x > 0) { text(this.cnt, String(e.x)); flag(this.cnt, 'go', false); this.tallyT = 1; kick(this.cnt, 'on'); this.say('count', e.x) } break
      case 'go': text(this.cnt, 'Fight'); flag(this.cnt, 'go', true); this.tallyT = 1; kick(this.cnt, 'on'); this.say('go'); break
      case 'act': { const a = (e.x || m.act) as 1 | 2 | 3; this.banner(`ACT ${ROMAN[a]}`, ACT[a][0], ACT[a][1], a === 3 ? '#ff8f6a' : a === 2 ? '#a9d8ff' : '#ffd27a'); break }
      case 'goalOpen': if (g?.kind === 'crown') this.note('crown', g.value > 1 ? 'The last Crown has opened' : 'The Crown has opened', g.value > 1 ? 'It pays double. This decides it' : 'Stand in it alone: a point every second', '#ffd27a', 2.8); else if (g?.kind === 'shrine') this.note('shrine', 'A shrine is awake', 'Six points and a blessing for one squad', '#b9f5de'); break
      case 'goalTaken': {
        if (!g) break; const nm = `${GOAL[g.kind]}${g.kind === 'well' ? ' ' + goalMark(m, g) : ''}`, here = (g.p.x - m.f[m.you].p.x) ** 2 + (g.p.z - m.f[m.you].p.z) ** 2 < (g.r + 14) ** 2
        // A well that changed hands far away is a line at the side; where you stand, it is said aloud.
        if (g.kind === 'well' && !here) this.aside('well', mine ? `${nm} is yours` : `${nm} lost`, hue); else if (g.kind === 'well') this.note('well', mine ? `${nm} is yours` : `${nm} lost`, mine ? 'It pays your squad while you hold it' : 'Take it back', hue, 2, 'well'); else if (g.kind === 'crown') this.note('crown', mine ? 'The Crown is yours' : 'They hold the Crown', mine ? 'Stay in it. A point every second' : 'Step in and the points stop', hue, 2.2, 'crown')
        if (g.kind !== 'well') this.moment(m, g.kind, `${mine ? 'Your squad' : 'They'} took ${g.kind === 'crown' ? 'the Crown' : 'a shrine'}`, e.team); break }
      case 'goalContested': if (g && g.team === m.f[m.you].team) this.aside(g.kind, `${GOAL[g.kind]}${g.kind === 'well' ? ' ' + goalMark(m, g) : ''} under attack`, this.teams[1]); break
      case 'campDown': this.aside('camp', mine ? 'Camp broken, +5' : 'They broke a camp', hue); break
      case 'titanWakes': this.banner('THE GROUND MOVES', e.x > 1 ? 'The Titan rises again' : 'The Titan wakes', e.x > 1 ? 'Double points. Hurt it most and it ends the war for you.' : 'The squad that hurts it most commands it.', '#c79bff'); this.moment(m, 'titan', e.x > 1 ? 'The Titan rose again' : 'The Titan woke', NOBODY); break
      case 'titanCracks': this.note('titan', e.x > 2 ? 'The Titan is breaking' : 'The Titan cracks', mine ? 'Your squad struck hardest: twenty points' : 'They struck hardest: twenty points to them', hue, 2.2); break
      case 'titanFalls': this.banner(mine ? 'IT KNEELS TO YOU' : 'IT KNEELS TO THEM', mine ? 'The Titan is yours' : 'The Titan is theirs', mine ? 'Follow it in.' : 'Stay out of its reach.', hue); this.moment(m, 'titan', `${mine ? 'Your squad' : 'They'} won the Titan`, e.team); break
      case 'cliffBreaks': this.note('cliff', 'The cliff is falling', 'Get off it', '#ffb36a', 2.6); this.moment(m, 'cliff', 'Part of the cliff fell away', NOBODY); break
      case 'kindle': this.note('well', `Well${g ? ' ' + goalMark(m, g) : ''} burns bright`, `It pays threefold for ${Math.round(e.x)} seconds`, '#ffd27a', 2.4); break
      case 'elder': this.note('camp', 'An Elder Golem rises', 'Break it for shards and a great prize', '#c79bff', 2.4); break
      case 'boon': { const b = ({ stone: ['Blessing of Stone', 'heavier, harder to throw'], wind: ['Blessing of Wind', 'swifter, and a third jump'], storm: ['Blessing of Storm', 'arts return sooner'], tide: ['Blessing of Tide', 'blows and time mend you'] } as const)[BOONS[e.x] ?? 'stone']; this.note('shrine', b[0], mine ? `Your squad: ${b[1]}` : `Theirs now: ${b[1]}`, hue, 2.6, 'boon'); break }
      case 'weather': if (e.x >= 0) { const w = ([['The gale rises', 'It carries whoever leaves the ground'], ['The storm breaks', 'Step out of the rings. Energy runs quicker'], ['Moontide', 'Everything falls more slowly']] as const)[e.x] ?? ['', '']; this.note('clock', w[0], w[1], '#a9d8ff', 2.6) } break
      case 'titanLeaves': this.aside('titan', e.x ? 'The Titan is broken' : 'The Titan returns to stone'); break
      case 'surge': this.banner('LAST THREE MINUTES', 'Surge', 'Every point counts double.', '#ffe07a'); this.moment(m, 'surge', 'The surge began', NOBODY); break
      case 'lead': this.aside('surge', mine ? 'You take the lead' : 'They take the lead', hue); this.moment(m, 'crown', mine ? 'Your squad took the lead' : 'They took the lead', e.team); break
      case 'minute': if (e.x === 15 || e.x === 5 || e.x === 2 || e.x === 1) this.aside('clock', e.x === 1 ? 'One minute left' : `${e.x} minutes left`, e.x <= 1 ? '#ff9c8a' : WHITE); break
      case 'overtime': this.banner('ALL LEVEL', 'Overtime', 'The next point wins it.', '#ff8f6a'); this.moment(m, 'clock', 'Overtime', NOBODY); break
      case 'end': this.banner('TIME', mine ? 'Victory' : e.team === NOBODY ? 'A draw' : 'Defeat', `The ${m.map === 'hollow' ? 'Hollow' : 'Crest'} ${mine ? 'is yours' : 'will wait'}.`, hue); this.say(mine ? 'victory' : 'defeat'); break
      case 'firstKo': this.aside('broken', mine ? 'First knock-out is yours' : 'First knock-out is theirs', hue); this.moment(m, 'broken', mine ? 'Your squad struck first' : 'They struck first', e.team); break
      case 'shutdown': this.aside('broken', mine ? 'Their streak is over, +6' : 'They ended a streak', hue); break
      case 'multiKo': if (!mine && e.x >= 2) this.aside('broken', `${MULTI[Math.min(5, e.x)]} for them`, hue); break
    }
  }
  private dmg(m: Match, other: number, p: V3, d: number, mag: number, e: Element) {
    if (!this.prefs().numbers || d <= 0) return
    let q = this.nums.find((n) => n.other === other && n.t < HOLD); const fresh = !q; q ??= this.nums.reduce((a, b) => b.t > a.t ? b : a)
    if (fresh) { q.sum = 0; q.s = 0.8; q.side = 0; q.other = other; q.p.x = p.x; q.p.y = p.y; q.p.z = p.z; const o = m.f[other]; q.h = o ? BODY[o.kind].h : 1.8 }
    q.sum += d; q.t = 0; if (d >= 3 || fresh) q.pop = 0; q.s = Math.max(q.s, clamp(0.78 + mag / 70 + q.sum / 260, 0.8, 1.35)); css(q.n, 'color', mag > 22 ? '#ffe0a0' : `color-mix(in srgb, ${EL_HUE[e]} 45%, #fff)`); text(q.n, String(Math.max(1, Math.round(q.sum))))
  }

  // ---- every frame
  frame(m: Match, v: View, dt: number) {
    const f = m.f[m.you], P = this.prefs(); if (!f) return
    this.hear(m); this.teams = TEAMS[P.teams]
    if (this.key !== m.map + m.size + m.mode) { this.key = m.map + m.size + m.mode; text(this.q('.mn'), MAP[m.map].name); text(this.q('.sz'), `${m.size}v${m.size}`); const r = m.mode === 'range'; for (const s of ['.sz', '.ci', '.clk', '.sc.a', '.sc.b', '.act.l', '.act.r', '.top .line i', '.strip']) this.q(s).style.display = r ? 'none' : '' }
    if (this.hero !== f.kind + f.id) this.dress(f)
    this.board(m, dt); this.mine(m, f, v, dt); this.pals(m, f); this.labels(m, f, v, dt); this.points(m, f, v, dt); this.fly(m, v, dt); this.talk(m, f, v, dt)
    this.mapT += dt; if (this.mapT > 0.032) { this.mapT = 0; this.compass.draw(m, this.atlas, v.yaw, v.fov, P.mapTurns, this.teams, v.sees) }
    flag(this.fpsBox, 'on', P.fps); if (P.fps && v.fps) text(this.fpsBox, `${Math.round(v.fps)} frames a second`); else text(this.fpsBox, '')
  }
  private dress(f: Fighter) {
    this.hero = f.kind + f.id; const h = isHero(f.kind) ? f.kind as Hero : 'wren', H = HERO[h], keys = this.dev !== 'touch', c = this.prefs().cross
    css(this.root, '--el', H.hue); $(this.root, '.port').innerHTML = dia(f); $(this.root, '.aim').innerHTML = `<svg class="cross" viewBox="0 0 64 64">${[' class="bk"', ''].map((q) => `<g${q}>${c === 'hero' ? CROSS[h] : PLAIN[c]}</g>`).join('')}</svg>`; this.sp = [...this.root.querySelectorAll<SVGElement>('.cross .sp')]; this.tl.clear(); this.tiles.textContent = ''
    for (const s of [...TILES, 'r' as Slot]) { const n = el(`<div class="tl${s === 'r' ? ' ult' : ''}" data-slot="${s}"><div class="bx">${s === 'r' ? '<div class="rg"></div><div class="bk"></div>' : ''}${icon(`${h}.${s}`)}<div class="sw"></div><div class="n sh"></div><div class="fl"></div></div>${keys ? this.cap(s) : ''}</div>`); this.tiles.append(n); this.tl.set(s, { n, sw: $(n, '.sw'), num: $(n, '.n'), was: 0, use: 0 }) }
  }
  private board(m: Match, dt: number) {
    text(this.clk, m.phase === 'overtime' ? 'OVERTIME' : mmss(m.clock)); flag(this.top, 'late', m.clock <= 180 && m.mode === 'war'); flag(this.top, 'last', m.phase === 'overtime' || (m.clock <= 30 && m.phase === 'play'))
    const [a, b] = m.score; if (a !== this.was.a) { this.was.a = a; kick(this.sa, 'pop') } if (b !== this.was.b) { this.was.b = b; kick(this.sb, 'pop') } num(this.sa, Math.floor(a)); num(this.sb, Math.floor(b))
    const w = clamp(0.5 + (a - b) / (a + b + 40) * 0.9, 0.08, 0.92); const q = Math.round(w * 200) / 200; css(this.ld[0] as SVGElement, 'stop-color', 'var(--us)'); if (this.was.ult !== q) { this.was.ult = q; this.ld[0].setAttribute('offset', String(q - 0.025)); this.ld[1].setAttribute('offset', String(q + 0.025)) }
    if (m.mode === 'war') { if (this.actL.dataset.a !== String(m.act)) { this.actL.dataset.a = String(m.act); this.actL.innerHTML = `<b>Act ${ROMAN[m.act]}</b><span>${ACT[m.act][0]}</span>` } const n = m.next, w = m.weather, s = n ? Math.ceil(n.t) : 0, k = m.phase === 'overtime' ? 'Next point wins' : w && m.tick % 480 < 200 ? `${SKY[w.kind]} ${mmss(w.t)}` : n && s > 0 ? `${n.what === 'act' ? m.act === 1 ? 'Awakening' : 'Titanfall' : NEXT[n.what]} in ${mmss(s)}` : m.clock <= 180 ? 'Double points' : ''; if (this.was.when !== k) { this.was.when = k; const i = k.lastIndexOf(' '), c = /\d:\d/.test(k); this.actR.innerHTML = c ? `<span>${k.slice(0, i).replace(/ in$/, '')}</span><b>${k.slice(i + 1)}</b>` : `<b>${k}</b>` } this.why(m, dt) }
    const gs = m.goals; let n = 0
    for (const g of gs) {
      if (g.kind === 'camp' || g.kind === 'anvil' || (!g.open && g.kind !== 'well' && g.kind !== 'titan') || (g.kind === 'titan' && m.act < 3)) continue
      let c = this.gl[n]; if (!c) { c = { n: el('<div class="gl"><u></u><u></u><u></u><div class="g"></div></div>'), key: '' }; this.goalsBox.append(c.n); this.gl.push(c) } const lt = goalMark(m, g), ky = lt || g.kind; if (c.key !== ky) { c.key = ky; $(c.n, '.g').innerHTML = lt ? `<b>${lt}</b>` : icon(g.kind) }
      const side = Math.abs(g.hold) < 0.02 ? g.team : g.hold > 0 ? 0 : 1; css(c.n, '--o', side === 0 ? 'var(--us)' : side === 1 ? 'var(--them)' : WHITE); css(c.n, '--a', Math.round(Math.abs(g.hold) * 72) * 5 + 'deg'); flag(c.n, 'held', g.team === 0 || g.team === 1); flag(c.n, 'shut', !g.open); let u = 0; for (const f of m.f) if (alive(f) && f.team < 2 && (f.p.x - g.p.x) ** 2 + (f.p.z - g.p.z) ** 2 < g.r * g.r) u |= 1 << f.team; flag(c.n, 'fight', g.open && u === 3); css(c.n, 'display', ''); n++
    }
    for (; n < this.gl.length; n++) css(this.gl[n].n, 'display', 'none')
    const T = this.tale, due = Math.floor((1800 - m.clock) / 15); if (m.mode === 'war' && m.phase !== 'count' && due >= 0 && T.lead.length <= due) T.lead.push(a - b)
    for (const r of this.feed) { r.t += dt; if (r.t > 6) flag(r.n, 'on', false) }
  }
  /** Under each score, why it just moved: the sim keeps account of every point. */
  private why(m: Match, dt: number) {
    const src = (m as unknown as { rules?: { src?: Record<string, [number, number]> } }).rules?.src; if (src) for (const k in src) { const was = (this.src[k] ??= [0, 0]); for (let t = 0; t < 2; t++) { const d = src[k][t] - was[t]; if (d <= 0) continue; was[t] = src[k][t]; const g = this.gn[t]; g.sum = g.why === k && g.t < 1.6 ? g.sum + d : d; g.why = k; g.t = 0; text(g.n, `+${Math.round(g.sum)} ${WHY[k] ?? ''}`); flag(g.n, 'on', true) } }
    for (const g of this.gn) { g.t += dt; if (g.t > 1.9) flag(g.n, 'on', false) }
  }
  private mine(m: Match, f: Fighter, v: View, dt: number) {
    const on = alive(f), hp = clamp(f.hp / f.hpMax), P = this.prefs()
    flag(this.vit, 'low', hp < 0.34 && !f.broken); flag(this.vit, 'broken', f.broken && on); fill(this.hp, hp); fill(this.lag, hp); fill(this.en, f.energy / 100)
    num(this.hpn, f.broken ? -1 : Math.ceil(hp * 100), '', f.broken ? '' : '% HP'); if (f.broken && this.hpn.textContent === '-1') this.hpn.textContent = 'CRACKED'
    num(this.enn, Math.floor(f.energy), '', '% ENERGY'); num(this.lv, f.level)
    const rk = f.relics.join() + '|' + f.shards + (f.cd.relic > 0 ? 'c' : ''); if (rk !== this.relKey) { this.relKey = rk; this.rel.innerHTML = f.relics.map((r) => `<div class="sl${RELIC[r]?.active && f.cd.relic > 0 ? ' off' : ''}">${icon('relic.' + r)}</div>`).join('') + (f.shards ? `<em>${icon('shards')}${f.shards}</em>` : '') }
    for (const [s, t] of this.tl) {
      if (t.use > 0) { t.use -= dt; if (t.use <= 0) flag(t.n, 'use', false) }
      const c = f.cd[s as 'q'] ?? 0, mx = f.cdMax[s as 'q'] || 1, cool = c > 0.02
      if (s === 'r') { const u = clamp(f.ult), full = u >= 0.999 && !cool; flag(t.n, 'full', full); css(t.n.querySelector<HTMLElement>('.rg')!, '--a', Math.round(u * 120) * 3 + 'deg'); text(t.num, full ? '' : cool ? String(Math.ceil(c)) : Math.floor(u * 100) + '%'); if (full && !t.was) { kick(t.n, 'ready'); this.say('ult'); if (this.known.has('c.ult')) this.tip('ult', 3) } t.was = full ? 1 : 0; continue }
      css(t.sw, '--a', cool ? Math.ceil(c / mx * 120) * 3 + 'deg' : '0deg'); css(t.sw, 'display', cool ? '' : 'none'); text(t.num, cool ? c < 0.95 ? (Math.ceil(c * 10) / 10).toFixed(1) : String(Math.ceil(c)) : ''); flag(t.n, 'cool', cool); flag(t.n, 'poor', !cool && !!v.cost && v.cost(s) > f.energy)
      if (t.was > 0.02 && !cool) { kick(t.n, 'ready'); this.say('ready') } t.was = c
    }
    see(this.cross, on ? 1 : 0); const sc = Math.round((1 + 0.45 * clamp(v.spread ?? Math.hypot(f.v.x, f.v.z) / 24)) * 50) / 50; if (sc !== this.was.sp) { this.was.sp = sc; for (const q of this.sp) q.style.transform = `scale(${sc})` }
    const c = this.cmb; c.t += dt; this.streak.t += dt; flag(this.combo, 'on', c.n > 2 && c.t < 2 && on); this.deedT += dt; if (this.deedT > 1.5) flag(this.deed, 'on', false); if (c.n > 1 && c.t < 2.4) { fill(this.comboL, 1 - c.t / 2.4); num(this.comboT, Math.round(c.sum), '', ' damage') }
    for (const o of this.ouch) { o.t += dt; const a = clamp(1.1 - o.t) * o.w; see(o.n, a); if (a > 0) place(o.n, 0, 0, 1, v.yaw - Math.atan2(o.d.x, o.d.z)) }
    // Longest flight anyone took from your hand is not ours to know; your own is.
    if (on && !f.grounded) { if (!this.airT) { this.airP.x = f.p.x; this.airP.z = f.p.z } this.airT += dt; this.tale.longest = Math.max(this.tale.longest, Math.hypot(f.p.x - this.airP.x, f.p.z - this.airP.z)) } else this.airT = 0
    let out = false; if (on && this.atlas && !f.grounded && f.stance !== 'rail' && f.stance !== 'grapple') { const fl = this.atlas.floor(f.p.x, f.p.z); out = fl < -1e8 || fl > f.p.y + 1.2 }
    this.off = out ? this.off + dt : 0; const need = this.off > 0.18; flag(this.home, 'on', need)
    if (need) { this.shoreT -= dt; if (this.shoreT <= 0) { this.shoreT = 0.12; this.atlas!.shore(f.p, this.shore) } place(this.homeR, 0, 0, 1, v.yaw - Math.atan2(this.shore.x - f.p.x, this.shore.z - f.p.z)); this.tip('home', 2.5) }
  }
  private pals(m: Match, you: Fighter) {
    let n = 0
    for (const f of m.f) {
      if (f.team !== you.team || f.id === you.id || !isHero(f.kind) || n >= 3) continue
      const s = this.squad[n++]; if (s.key !== f.kind + f.name) { s.key = f.kind + f.name; s.n.innerHTML = `${dia(f)}<div class="up1"></div><div class="bk sh"></div><div><div class="nm sh">${esc(f.name || KIND_NAME[f.kind])}</div><div class="bar hp"><div class="now"></div></div><div class="bar en"><div class="now"></div></div></div>`; s.now = $(s.n, '.hp .now'); s.en = $(s.n, '.en .now'); s.bk = $(s.n, '.bk') }
      const on = alive(f); flag(s.n, 'on', true); flag(s.n, 'gone', !on); flag(s.n, 'ult', f.ult >= 0.999); flag(s.n, 'broken', f.broken); fill(s.now, on ? f.hp / f.hpMax : 0); fill(s.en, on ? f.energy / 100 : 0); text(s.bk, on ? '' : String(Math.max(1, Math.ceil(f.backT))))
    }
    for (; n < 3; n++) flag(this.squad[n].n, 'on', false)
  }
  private spot(v: View, p: V3) { const q = v.project(p); return { x: q.x, y: q.y, ok: q.front ?? (q.z === undefined || (q.z < 1 && q.z > -1.01)) } }
  private under(t: Tag, q: Box) { return t.y - t.h < q.y1 && t.y > q.y0 && t.x + t.w / 2 > q.x0 && t.x - t.w / 2 < q.x1 }
  private labels(m: Match, you: Fighter, v: View, dt: number) {
    let n = 0; const P = this.prefs(), u = this.rem, top = 11.6 * u, word = this.word, W2 = this.W / 2, wide = !word ? 0 : word.cls === 'big' ? 40 * u : word.cls === 'fell' ? 26 * u : 30 * u
    this.lid.x0 = W2 - wide; this.lid.x1 = W2 + wide; this.lid.y0 = word ? 0 : -999; this.lid.y1 = word ? top + (word.cls === 'big' ? 16 : 9) * u : -999
    const C = this.tally, count = (this.tallyT -= dt) > 0, half = this.cnt.classList.contains('go') ? 26 : 9; C.x0 = W2 - half * u; C.x1 = W2 + half * u; C.y0 = count ? this.H * 0.3 : -999; C.y1 = count ? this.H * 0.3 + 22 * u : -999
    for (let i = 0; i < m.f.length && n < this.tags.length; i++) {
      const f = m.f[i]; if (i < 64) this.near[i] += dt; if (i === m.you || !alive(f) || !P.tags) continue
      const d = Math.hypot(f.p.x - you.p.x, f.p.y - you.p.y, f.p.z - you.p.z), mine = f.team === you.team, big = f.kind === 'titan', hot = i < 64 && this.near[i] < 3; if (d > (mine ? 90 : big ? 120 : 60) && !hot) continue
      if (!mine && !hot && v.sees && !v.sees(i)) continue; if (f.kind === 'golem' && !hot && d > 20) continue
      this.tmp.x = f.p.x; this.tmp.y = f.p.y + BODY[f.kind].h + 0.3; this.tmp.z = f.p.z; const s = this.spot(v, this.tmp); if (!s.ok || s.x < -8 * u || s.x > this.W + 8 * u || s.y < -6 * u || s.y > this.H + 4 * u) continue
      const t = this.tags[n++], key = f.kind + f.name; if (t.id !== i || t.who !== key) { t.id = i; t.who = key; text(t.nm, f.name || KIND_NAME[f.kind]); flag(t.n, 'us', mine); flag(t.n, 'wild', f.team === WILD); flag(t.n, 'big', big); t.lag.style.transition = 'none'; fill(t.lag, f.hp / f.hpMax); setTimeout(() => (t.lag.style.transition = ''), 30) }
      const hp = f.hp / f.hpMax, k = clamp(1.1 - d / 110, 0.72, 1); fill(t.now, hp); fill(t.lag, hp); flag(t.n, 'broken', f.broken); flag(t.n, 'far', d > (mine ? 45 : 30) && !hot); const st = f.stance === 'stun' && f.stun > 18 ? 'Stunned' : f.broken ? 'Cracked' : ''; text(t.st, st)
      // On a tall body near the lens the bar stays under the plate at the top, not behind it.
      // Nobody's name is written across what is being said.
      t.k = k; t.w = (big ? 24 : 12.5) * u * k; t.h = (big ? 4.4 : 3.6) * u * k; t.x = s.x; t.y = Math.max(s.y, Math.abs(s.x - this.W / 2) < 34 * u ? top + t.h : t.h + u); see(t.n, this.under(t, this.lid) || this.under(t, C) ? 0 : clamp((mine ? 95 : hot ? 200 : big ? 130 : 64) / Math.max(1, d) * 1.6 - 1.2, 0.5, 1)); css(t.n, 'z-index', String(Math.round(200 - d)))
    }
    // Two heads in a line: the farther one's bar is lifted clear of the nearer one's.
    for (let a = 0; a < n; a++) for (let b = a + 1; b < n; b++) { const p = this.tags[a], q = this.tags[b]; if (Math.abs(p.x - q.x) < (p.w + q.w) / 2 && Math.abs(p.y - q.y) < Math.min(p.h, q.h)) { const up = p.k < q.k ? p : q, lo = up === p ? q : p; up.y = lo.y - lo.h } }
    this.keep.length = 0; for (const q of this.boxes) this.keep.push(q)
    for (let a = 0; a < n; a++) { const t = this.tags[a], q = this.names[a]; place(t.n, t.x, t.y, t.k); if (q) { q.x0 = t.x - t.w / 2; q.x1 = t.x + t.w / 2; q.y0 = t.y - t.h - 2.4 * u /* room for the metres under a sign */; q.y1 = t.y; this.keep.push(q) } }
    for (; n < this.tags.length; n++) { see(this.tags[n].n, 0); this.tags[n].id = -1 }
  }
  /** Where the fixed parts stand, once a second: signs over the field keep off them. */
  private plan(dt: number) {
    if ((this.boxT -= dt) > 0) return; this.boxT = 1; if (this.boxes.length > 2) setTimeout(() => this.measure()); else this.measure() // between two pictures the places of things are known; in the middle of one the whole screen would be laid out anew
  }
  private measure() {
    const W = this.W, H = this.H, small = H < 520 && this.dev === 'touch'; this.rim = { cx: W / 2, cy: H / 2, rx: Math.min(W * (small ? 0.3 : 0.42), H * 0.78), ry: H * 0.3, down: H * (small ? 0.24 : 0.3) }; this.boxes.length = 0; this.boxes.push(this.lid, this.tally)
    for (const s of ['.strip', '.map', '.me', '.squad', '.coach', '.hint', '.feed']) { const b = this.q(s).getBoundingClientRect(); if (b.width > 4 && b.height > 4 && (s !== '.coach' || this.guide.at)) this.boxes.push({ x0: b.left - 4, y0: s === '.strip' ? 0 : b.top - 4, x1: b.right + 4, y1: b.bottom + 4 }) }
    // The thumb's buttons count as one part, or a sign would be handed from one to the next.
    if (this.dev === 'touch') { const b = this.root.parentElement?.querySelector('.touch [data-a=use]')?.getBoundingClientRect(), r = this.root.parentElement?.querySelector('.touch [data-a=r]')?.getBoundingClientRect(); if (b?.width && r) this.boxes.push({ x0: b.left - 4, y0: r.top - 4, x1: W + 99, y1: H + 99 }) }
  }
  /** Goals, and friends in trouble, on the screen or at its rim. */
  private points(m: Match, you: Fighter, v: View, dt: number) {
    this.plan(dt); let n = 0; const u = this.rem, { cx, cy, rx, ry, down } = this.rim, at = this.guide.at
    const put = (key: string, html: string, p: V3, up: number, hue: string, d: number, sos: boolean, onlyOff: boolean, w: number) => {
      if (n >= this.ways.length) return
      this.tmp.x = p.x; this.tmp.y = p.y + up; this.tmp.z = p.z; const s = this.spot(v, this.tmp); let dx = s.x - cx, dy = s.y - cy, off = !s.ok
      if (off) { const a = v.yaw - Math.atan2(p.x - you.p.x, p.z - you.p.z); dx = Math.sin(a) * rx; dy = Math.max(0.25, -Math.cos(a)) * down }
      if (off || Math.abs(dx) > rx || (dy > 0 ? dy / down : -dy / ry) > 1) off = true; else if (onlyOff) return
      const q = this.wants[n++], goal = at?.key === key; q.key = key; q.html = html; q.hue = hue; q.sos = sos; q.off = off; q.goal = goal; q.x = q.x0 = cx + dx; q.y = q.y0 = cy + dy; q.w = goal ? 40 : w; q.r = (off ? 1.9 : 2.3) * u * (goal ? 1.25 : 1); q.mid = Math.hypot(dx, dy) < 13 * u && !goal; q.label = off || (!goal && Math.abs(dx) > 30 * u) ? '' : `${Math.round(d)} m`
    }
    if (alive(you)) {
      for (const g of m.goals) { if (!g.open || g.kind === 'camp' || g.kind === 'anvil') continue; const d = Math.hypot(g.p.x - you.p.x, g.p.z - you.p.z); if (d < g.r) continue; const lt = goalMark(m, g); put(lt || g.kind, lt ? `<b>${lt}</b>` : icon(g.kind), g.p, g.kind === 'titan' ? 10 : 4.5, g.team === 0 ? 'var(--us)' : g.team === 1 ? 'var(--them)' : WHITE, d, false, false, g.kind === 'well' ? 2 : 8) }
      if (at && !this.wants.some((q, i) => i < n && q.key === at.key) && (at.key === 'foe' || at.key === 'camp')) put(at.key, icon(at.key === 'foe' ? 'broken' : 'camp'), at.p, 1.1, at.key === 'foe' ? 'var(--them)' : '#d8b7ff', Math.hypot(at.p.x - you.p.x, at.p.z - you.p.z), false, false, 8)
      for (const f of m.f) if (f.team === you.team && f.id !== you.id && alive(f) && isHero(f.kind) && (f.broken || f.hp < 25)) put(f.kind, icon('broken'), f.p, 1.2, '#ffb0a0', 0, true, true, 4)
    }
    spread(this.wants, n, this.rim, this.keep); const ease = 1 - Math.exp(-dt * 14)
    for (let i = 0; i < n; i++) {
      const q = this.wants[i], w = this.ways[i], jump = w.key !== q.key; if (jump) { w.key = q.key; w.ic.innerHTML = q.html }
      // The way out of another's path is taken gently; the place itself never lags.
      const ox = q.x - q.x0, oy = q.y - q.y0; if (jump) { w.ox = ox; w.oy = oy } else { w.ox += (ox - w.ox) * ease; w.oy += (oy - w.oy) * ease }
      css(w.n, '--o', q.hue); flag(w.n, 'off', q.off); flag(w.n, 'sos', q.sos); flag(w.n, 'aim1', q.goal); text(w.m, q.label); place(w.n, q.x0 + w.ox, q.y0 + w.oy, q.off ? 0.85 : 1); if (q.off) place(w.ar, 0, 0, 1, Math.atan2(q.x0 - cx, cy - q.y0)); see(w.n, q.goal ? 1 : q.off ? 0.8 : q.mid ? 0.35 : 0.9)
    }
    for (; n < this.ways.length; n++) { see(this.ways[n].n, 0); this.ways[n].key = '' }
  }
  /** Numbers stand beside the foe they belong to, on the side away from the crosshair, and drift off outward. */
  private fly(m: Match, v: View, dt: number) {
    const u = this.rem, cx = this.W / 2, cy = this.H / 2
    for (const q of this.nums) {
      if (q.t >= HOLD + GONE) { if (q.other >= 0) { q.other = -1; see(q.n, 0) } continue }
      q.t += dt; q.pop += dt; const o = m.f[q.other]; if (o && alive(o)) { q.p.x = o.p.x; q.p.y = o.p.y; q.p.z = o.p.z }
      this.tmp.x = q.p.x; this.tmp.y = q.p.y + q.h; this.tmp.z = q.p.z; const a = this.spot(v, this.tmp), ax = a.x, ay = a.y; if (!a.ok) { see(q.n, 0); continue } this.tmp.y = q.p.y; const b = this.spot(v, this.tmp), tall = Math.min(Math.abs(b.y - ay), this.H * 0.5)
      if (!q.side) q.side = ax < cx - u ? -1 : 1
      let x = ax + q.side * (tall * 0.3 + 3.4 * u), y = ay + tall * 0.22; const e = Math.hypot(x - cx, y - cy), free = 9 * u; if (e < free) x = cx + q.side * Math.sqrt(Math.max(0, free * free - (y - cy) ** 2)); if (x > this.lid.x0 && x < this.lid.x1) y = Math.max(y, this.lid.y1 + 2.4 * u)
      const k = Math.max(0, (q.t - HOLD) / GONE), pop = this.calm ? 1 : q.pop < 0.14 ? 1.3 - 0.3 * q.pop / 0.14 : 1; if (!this.calm) { x += q.side * 7 * u * k * k; y -= 3.5 * u * k }
      place(q.n, x, y, q.s * pop); see(q.n, 1 - k)
    }
  }
  /** Less motion, by the player's wish or the system's. */ calm = false
  private talk(m: Match, f: Fighter, v: View, dt: number) {
    this.herald.step(dt); this.show(this.herald.now); flag(this.root, 'hush', this.word?.rank === 4)
    if (this.hintId) { this.hintT -= dt; if (this.hintDone > 0) { this.hintDone -= dt; if (this.hintDone <= 0) this.hintT = 0 } if (this.hintT <= 0) { flag(this.hint, 'on', false); this.hintId = ''; this.hintGap = 6 } } else if (this.hintGap > 0) this.hintGap -= dt
    if (m.phase === 'play' && alive(f) && f.broken) this.tip('frail', 3.5)
    this.guide.frame(m, f, dt, !this.bot && !this.mute && this.prefs().hints)
    const o = f.offer; if (o !== this.seenOffer) { this.seenOffer = o; if (o) this.offerRelics(o.ids, o.t); else if (o === null && this.offers.length) this.hushOffer() }
    if (this.offers.length) { this.offerAge += dt; fill(this.offerT, 1 - this.offerAge / this.offerLife) }
    const gone = f.stance === 'dead' && m.phase !== 'over'
    flag(this.root, 'gone', gone); flag(this.root, 'choosing', this.offer.classList.contains('on'))
    if (gone) { const b = this.deadBox; if (!this.dead || this.killer.id !== this.mourned) { this.dead = true; this.mourned = this.killer.id; this.mourn(m, f) } const left = Math.max(0, f.backT), n = $(b, '.sec'); if (n) { text(n, String(Math.max(1, Math.ceil(left)))); const full = +(b.dataset.full ?? 5); css($(b, '.arc') as unknown as SVGElement, 'stroke-dashoffset', (283 * (1 - clamp(left / full))).toFixed(0)) } } else if (this.dead) { this.dead = false; flag(this.deadBox, 'on', false) }
  }
  private mourn(m: Match, f: Fighter) {
    const k = m.f[this.killer.who], how = HOW[this.killer.how] ?? HOW.ring, self = !k || k.id === f.id, pool = [...(TIPS[this.killer.how] ?? []), ...TIPS.any], tip = pool[this.killer.id % pool.length]
    this.deadBox.dataset.full = String(Math.max(1, f.backT)); this.put('dead', 3, 2, 'fell', WHITE, `<b>${how[0]}</b>`); this.hintId = ''; flag(this.hint, 'on', false)
    $(this.deadBox, '.cd').innerHTML = `${dia(self ? f : k)}<div><small>${self ? 'You were' : `You were ${how[1]} by`}</small><h3>${self ? how[1] : esc(k.name || KIND_NAME[k.kind])}${!self && isHero(k.kind) ? ` <small>${HERO[k.kind as Hero].role}, level ${k.level}</small>` : ''}</h3><p class="tp">${tip}</p></div><div class="rg"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" stroke="rgba(216,232,240,.2)"/><circle class="arc" cx="50" cy="50" r="45" stroke="#eef4f7" stroke-dasharray="283"/></svg><span class="sec"></span></div>`
    flag(this.deadBox, 'on', true)
  }
}
