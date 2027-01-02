import { BOONS, BODY, NOBODY, WILD, alive, type Element, type Ev, type Fighter, type Goal, type Hero, type MapData, type Match, type V3 } from '../core/types'
import { Atlas, Compass } from './chart'
import { $, clamp, css, el, esc, fill, flag, kick, mmss, num, place, see, text } from './dom'
import { icon } from './icons'
import { isHero, portrait } from './portraits'
import { TEAMS, type Prefs } from './prefs'
import { ACT, EL_HUE, GOAL, HERO, HINTS, HOW, KEYS, KIND_NAME, MAP, MULTI, RELIC, ROMAN, TIPS, type Dev, type RelicText, type Slot } from './words'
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
type Dmg = { n: HTMLElement; p: V3; vx: number; vy: number; t: number; life: number; sum: number; other: number; s: number; big: boolean }
type Tag = { n: HTMLElement; nm: HTMLElement; st: HTMLElement; now: HTMLElement; lag: HTMLElement; id: number; who: string; seen: number }
type Way = { n: HTMLElement; ic: HTMLElement; m: HTMLElement; ar: HTMLElement; key: string }
type Call = { key: string; html: string; cls: string; life: number; hue: string; loud: number }
/** What the match left behind, for the closing screen. */
export type Tale = { lead: number[]; moments: { at: number; icon: string; say: string; team: number }[]; combo: number; hardest: number; longest: number; multi: number }

const NEXT: Record<NonNullable<Match['next']>['what'], string> = { kindle: 'Bright well', elder: 'Elder Golem', crown: 'Crown', shrine: 'Shrine', weather: 'Weather turns', titan: 'The Titan', cliff: 'Cliff falls', surge: 'Double points', act: 'Next act', relic: 'Relic' }, SKY = { gale: 'Gale', storm: 'Storm', moontide: 'Moontide' }
/** Wells go by letter, everything else by its sign. */
export const goalMark = (m: Match, g: Goal) => { if (g.kind !== 'well') return ''; let n = 0; for (const q of m.goals) { if (q === g) break; if (q.kind === 'well') n++ } return 'ABCDEF'[n] }

export class Hud {
  root = el(`<div class="hud">
    <div class="vig"></div><div class="tags"></div><div class="ways"></div><div class="nums"></div>${'<div class="ouch"></div>'.repeat(4)}
    <div class="top"><svg viewBox="0 0 1040 76" preserveAspectRatio="none"><defs><linearGradient id="ta"><stop stop-color="var(--us)" stop-opacity="0"/><stop offset=".55" stop-color="var(--us)" stop-opacity=".42"/><stop offset="1" stop-color="var(--us)" stop-opacity=".75"/></linearGradient><linearGradient id="tb"><stop stop-color="var(--them)" stop-opacity=".75"/><stop offset=".45" stop-color="var(--them)" stop-opacity=".42"/><stop offset="1" stop-color="var(--them)" stop-opacity="0"/></linearGradient><linearGradient id="tl"><stop stop-color="var(--us)"/><stop class="ld" offset=".47" stop-color="var(--us)"/><stop class="ld" offset=".53" stop-color="var(--them)"/><stop offset="1" stop-color="var(--them)"/></linearGradient><linearGradient id="td" x2="0" y2="1"><stop stop-color="#1b2630" stop-opacity=".96"/><stop offset="1" stop-color="#26343f" stop-opacity=".94"/></linearGradient></defs>
      <path d="M20 4H296L322 42H20Z" fill="url(#ta)"/><path d="M1020 4H744L718 42H1020Z" fill="url(#tb)"/><path d="M300 0H740L708 44H332Z" fill="url(#td)"/><path d="M286 0L324 51H716L754 0" fill="none" stroke="url(#tl)" stroke-width="3"/><path d="M300 0L332 44H708L740 0" fill="none" stroke="rgba(226,238,243,.38)"/>
      <path d="M253 12H271L285 33H267ZM279 12H297L311 33H293Z" fill="color-mix(in srgb, var(--us) 82%, #fff)" stroke="rgba(8,14,20,.45)" stroke-width="1.500"/><path d="M787 12H769L755 33H773ZM761 12H743L729 33H747Z" fill="color-mix(in srgb, var(--them) 86%, #fff)" stroke="rgba(8,14,20,.45)" stroke-width="1.500"/></svg>
      <div class="line"><b class="mn"></b><i></i><span class="sz"></span><i class="ci"></i><span class="clk"></span></div><div class="sc a sh">0</div><div class="sc b sh">0</div>
      <div class="act l sh"></div><div class="goals"></div><div class="act r sh"></div></div>
    <div class="squad">${'<div class="sq"></div>'.repeat(3)}</div>
    <div class="map"><canvas></canvas></div>
    <div class="feed">${'<div class="fd"></div>'.repeat(5)}</div>
    <div class="aim"></div>${MARK}
    <div class="combo"><b>0</b><span>HITS</span><div class="lf"><u></u></div><i class="tot" style="font-style:normal"></i></div>
    <div class="home"><div class="ro"><svg viewBox="0 0 64 64"><path d="M32 4L54 34L40 30V58H24V30L10 34Z"/></svg></div><p class="sh">GET BACK</p></div>
    <div class="me"><div class="vit"><div class="port"></div><div class="bed"><svg viewBox="0 0 314 70" preserveAspectRatio="none"><path d="M0 0H287L314 35L287 70H0Z" fill="rgba(15,22,29,.82)"/><path d="M20 .7H287L313 35L287 69.300H20" fill="none" stroke="rgba(216,232,240,.5)" stroke-width="1.200"/></svg>
      <div class="say"><b class="hpn"></b><i></i><span class="enn"></span></div><div class="bar hp"><div class="lag"></div><div class="now"></div><div class="tk"></div><svg class="crk" viewBox="0 0 270 18" preserveAspectRatio="none"><path d="M40 0L48 7L43 10L54 18L50 10L56 7ZM118 0L112 8L120 9L114 18L124 8L117 7ZM196 0L204 6L198 11L208 18L205 11L212 6Z"/></svg></div><div class="bar en"><div class="now"></div></div></div>
      <div class="lv">1</div><div class="rel"></div></div>
      <div class="tiles"></div></div>
    <div class="shout"></div><div class="big"><div class="k"></div><div class="h"></div><div class="r"></div><div class="l"></div></div><div class="cnt"></div>
    <div class="hint pl"><span class="ok">✓</span><span class="w"></span></div><div class="use1 sh"></div><div class="fps"></div>
    <div class="dead"><div class="ttl"></div><div class="cd pl"></div></div><div class="offer"><h4></h4><div class="row"></div><div class="tm"><u></u></div></div></div>`)
  atlas: Atlas | null = null; compass = new Compass($<HTMLCanvasElement>(this.root, '.map canvas')); dev: Dev = 'keys'; tale: Tale = { lead: [], moments: [], combo: 0, hardest: 0, longest: 0, multi: 0 }
  offers: string[] = []; known = new Set<string>()
  private q = <T extends HTMLElement = HTMLElement>(s: string) => $<T>(this.root, s)
  private clk = this.q('.clk'); private sa = this.q('.sc.a'); private sb = this.q('.sc.b'); private top = this.q('.top'); private goalsBox = this.q('.goals'); private actL = this.q('.act.l'); private actR = this.q('.act.r'); private ld = this.root.querySelectorAll('.ld')
  private vit = this.q('.vit'); private hp = this.q('.hp .now'); private lag = this.q('.hp .lag'); private en = this.q('.en .now'); private hpn = this.q('.hpn'); private enn = this.q('.enn'); private lv = this.q('.lv'); private rel = this.q('.rel')
  private tiles = this.q('.tiles'); private cross = this.q('.aim'); private mark = this.q('.mark'); private combo = this.q('.combo'); private comboB = this.q('.combo b'); private comboL = this.q('.combo .lf u'); private comboT = this.q('.combo .tot')
  private home = this.q('.home'); private homeR = this.q('.home .ro'); private shout = this.q('.shout'); private big = this.q('.big'); private cnt = this.q('.cnt'); private hint = this.q('.hint'); private hintW = this.q('.hint .w'); private vig = this.q('.vig'); private deadBox = this.q('.dead'); private offer = this.q('.offer'); private offerT = this.q('.offer .tm u'); private fpsBox = this.q('.fps'); private useBox = this.q('.use1')
  private ouch = [...this.root.querySelectorAll<HTMLElement>('.ouch')].map((n) => ({ n, t: 9, d: { x: 0, y: 0, z: 0 } as V3, w: 0 })); private feed = [...this.root.querySelectorAll<HTMLElement>('.fd')].map((n) => ({ n, t: 99 })); private squad = [...this.root.querySelectorAll<HTMLElement>('.sq')].map((n) => ({ n, key: '', now: n, en: n, bk: n }))
  private tags: Tag[] = []; private ways: Way[] = []; private nums: Dmg[] = []; private gl: { n: HTMLElement; key: string }[] = []; private tl = new Map<Slot, { n: HTMLElement; sw: HTMLElement; num: HTMLElement; was: number; use: number }>()
  private heard = -1; private hero = ''; private relKey = ''; private was = { hp: 100, a: 0, b: 0, ult: 0, clock: 0, when: '', sp: 0 }; private sp: SVGElement[] = []; private cmb = { n: 0, t: 9, sum: 0 }; private streak = { n: 0, t: 99 }; private calls: { n: HTMLElement; t: number; c: Call }[] = []; private wait: Call[] = []; private bigT = 0; private bigQ: [string, string, string, string][] = []
  private hintId = ''; private hintT = 0; private hintDone = -1; private hintGap = 0; private off = 0; private shore: V3 = { x: 0, y: 0, z: 0 }; private shoreT = 0; private mapT = 0; private W = 0; private H = 0; private killer: { who: number; how: string; id: number } = { who: NOBODY, how: 'ring', id: 0 }; private dead = false; private offerLife = 0; private offerAge = 0; private airT = 0; private airP: V3 = { x: 0, y: 0, z: 0 }; private near = new Float32Array(64); private teams: [string, string] = TEAMS['blue-red']; private key = ''; private tmp: V3 = { x: 0, y: 0, z: 0 }; private blowT = 0; private mourned = -1; private seenOffer: Fighter['offer'] = undefined
  constructor(private say: (c: Cue, x?: number) => void, private prefs: () => Prefs, private pick: (id: string, i: number) => void) {
    const tags = this.q('.tags'), ways = this.q('.ways'), nums = this.q('.nums')
    for (let i = 0; i < 14; i++) { const n = el('<div class="tag at sh" style="visibility:hidden"><div class="nm"></div><div class="bar"><div class="lag"></div><div class="now"></div><div class="tk"></div></div><div class="st"></div></div>'); tags.append(n); this.tags.push({ n, nm: $(n, '.nm'), st: $(n, '.st'), now: $(n, '.now'), lag: $(n, '.lag'), id: -1, who: '', seen: 0 }) }
    for (let i = 0; i < 14; i++) { const n = el('<div class="wp at" style="visibility:hidden"><div class="ar"></div><u></u><u></u><div class="ic"></div><div class="m sh"></div></div>'); ways.append(n); this.ways.push({ n, ic: $(n, '.ic'), m: $(n, '.m'), ar: $(n, '.ar'), key: '' }) }
    for (let i = 0; i < 26; i++) { const n = el('<div class="dn at" style="visibility:hidden"></div>'); nums.append(n); this.nums.push({ n, p: { x: 0, y: 0, z: 0 }, vx: 0, vy: 0, t: 9, life: 0, sum: 0, other: -1, s: 1, big: false }) }
    this.offer.addEventListener('click', (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>('.rc'); if (b) this.choose(+b.dataset.i!) })
  }
  /** A new map, for the chart and the way back. */
  map(d: MapData) { this.atlas = new Atlas(d) }
  begin() { this.tale = { lead: [], moments: [], combo: 0, hardest: 0, longest: 0, multi: 0 }; this.heard = -1; this.hero = ''; this.cmb = { n: 0, t: 9, sum: 0 }; this.streak = { n: 0, t: 99 }; for (const c of this.calls) c.n.remove(); this.calls = []; this.wait = []; this.bigQ = []; this.bigT = 0; this.big.classList.remove('on'); for (const f of this.feed) { f.t = 99; flag(f.n, 'on', false) } this.hintId = ''; flag(this.hint, 'on', false); for (const q of this.nums) { q.t = 9; q.life = 0; see(q.n, 0) } this.hushOffer() }
  size(w: number, h: number) { this.W = w; this.H = h; const r = $(this.root, '.map').getBoundingClientRect(); this.compass.size(r.width, Math.min(2, devicePixelRatio || 1)) }
  device(d: Dev) { this.dev = d; this.hero = ''; this.hintId = ''; if (this.offers.length) this.offerRelics(this.offers, this.offerLife) }
  keyOf(a: string) { return KEYS[this.dev][a] ?? '' }
  private cap(a: string) { const k = this.keyOf(a); return k ? `<span class="kc">${k}</span>` : '' }

  // ---- words on the screen
  call(c: Call) { if (this.calls.some((q) => q.c.key === c.key)) return; if (this.calls.length >= 2) { const low = this.calls.find((q) => q.c.loud < c.loud); if (low) { low.n.remove(); this.calls.splice(this.calls.indexOf(low), 1) } else { if (this.wait.length < 3) this.wait.push(c); return } } const n = el(`<div class="${c.cls}" style="--o:${c.hue}">${c.html}</div>`); this.shout.append(n); this.calls.push({ n, t: 0, c }) }
  note(ic: string, title: string, sub = '', hue = WHITE, life = 2.6, loud = 1) { this.call({ key: title + sub, cls: 'nt pl', hue, life, loud, html: `<div class="ic">${icon(ic)}</div><div><b>${title}</b>${sub ? `<span>${sub}</span>` : ''}</div>` }); this.say('note') }
  cry(title: string, sub = '', hue = '#ffd27a', life = 1.5, loud = 2) { this.call({ key: title + sub, cls: 'kd', hue, life, loud, html: `<b>${title}</b>${sub ? `<span>${sub}</span>` : ''}` }) }
  banner(k: string, h: string, l: string, hue = '#ffd27a') { if (this.bigT > 0) { this.bigQ.push([k, h, l, hue]); return } this.bigT = 4.2; css(this.big, '--o', hue); text($(this.big, '.k'), k); text($(this.big, '.h'), h); text($(this.big, '.l'), l); kick(this.big, 'on'); this.say('act') }
  /** Someone else is teaching. */ mute = false
  tip(id: string, hold = 7) { if (this.mute || !this.prefs().hints || this.known.has(id) || this.hintId || this.hintGap > 0 || this.dead) return; this.hintId = id; this.hintT = hold; this.hintDone = -1; this.hintW.innerHTML = HINTS[id].replace(/\{(\w+)\}/g, (_, a) => this.cap(a) || `<b>${{ q: 'the ring buttons', r: 'your ultimate', crouch: 'Slide', alt: '', e: '' }[a as string] ?? ''}</b>`); flag(this.hint, 'done', false); flag(this.hint, 'on', true) }
  done(id: string) { if (this.known.has(id)) return; this.known.add(id); if (this.hintId === id && this.hintDone < 0) { this.hintDone = 1; flag(this.hint, 'done', true); this.say('ready') } }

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
    this.heard = m.tick; for (const e of m.events) this.ev(m, e)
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
        const heavy = e.mag > 22; this.mark.classList.remove('hit', 'mbig', 'ko'); void this.mark.getBoundingClientRect(); this.mark.classList.add(heavy ? 'mbig' : 'hit'); this.say('hit', e.mag); this.dmg(m, e.other, e.p, e.dmg, e.mag, e.el); if (c.n >= 3) this.done('strike')
      }
      if (e.other === you) { const o = this.ouch.reduce((a, b) => b.t > a.t ? b : a), f = m.f[e.who], p = m.f[you].p; o.t = 0; o.w = clamp(0.4 + e.mag / 35); if (f) { o.d.x = f.p.x - p.x; o.d.z = f.p.z - p.z } else { o.d.x = -e.d.x; o.d.z = -e.d.z } if (e.who >= 0 && e.who < 64) this.near[e.who] = 0; if (e.mag > 4) kick(this.vit, 'hurt') }
    } else if (e.k === 'ko') {
      const f = m.f[e.other]; if (!f) return
      if (isHero(f.kind) || f.kind === 'titan') { const r = this.feed.reduce((a, b) => b.t > a.t ? b : a); r.t = 0; r.n.innerHTML = `${e.who === e.other || e.who === NOBODY ? '' : this.who(m, e.who)}${icon(e.how)}${this.who(m, e.other)}`; flag(r.n, 'yours', e.who === you || e.other === you); flag(r.n, 'on', true); r.n.parentElement!.prepend(r.n) }
      if (e.other === you) { this.killer = { who: e.who, how: e.how, id: this.killer.id + 1 }; this.cmb.t = 9; this.streak.n = 0 }
      if (e.who === you && e.other !== you) {
        this.mark.classList.remove('hit', 'mbig', 'ko'); void this.mark.getBoundingClientRect(); this.mark.classList.add('ko'); this.say('ko')
        if (!isHero(f.kind)) return
        const s = this.streak; s.n = s.t < 9 ? s.n + 1 : 1; s.t = 0; T.multi = Math.max(T.multi, s.n); const n = Math.min(s.n, 5)
        this.cry(s.n > 1 ? MULTI[n] + (n < 4 ? ' knock-out' : '') : HOW[e.how][0], this.nameOf(m, e.other), s.n > 2 ? '#ff9a4a' : '#ffe0a0', s.n > 1 ? 2 : 1.5, 2 + s.n * 0.1)
        if (s.n > 1) this.moment(m, e.how, `You landed a ${MULTI[n].toLowerCase()} knock-out`, 0)
      } else if (f.kind !== 'titan' && e.who >= 0 && m.f[e.who]?.x.multi >= 3) this.moment(m, e.how, `${this.nameOf(m, e.who)} ran wild`, m.f[e.who].team)
    } else if (e.k === 'match') this.news(m, e)
    else if (e.k === 'tandem') { if (e.who === you) this.cry('Together', `with ${this.nameOf(m, e.other)}`, '#a5f3c8', 1, 1.3); else if (e.other === you) this.cry('Good setup', this.nameOf(m, e.who), '#a5f3c8', 1, 1.2) }
    else if (e.k === 'spike') { if (e.who === you) this.cry('Spiked', this.nameOf(m, e.other), '#ffb48a', 1.2, 1.6) }
    else if (e.k === 'dry') { if (e.who === you) { const t = this.tl.get(e.what as Slot); if (t) { kick(t.n, 'no'); if (e.mag) kick(this.vit, 'dry'); this.say('denied') } } }
    else if ('who' in e && e.who === you) {
      if (e.k === 'airjump') this.done('jump'); else if (e.k === 'slide') this.done('slide'); else if (e.k === 'tech') this.done('tech')
      else if (e.k === 'cast' || e.k === 'fire') { const t = this.tl.get(e.what as Slot); if (t) { t.use = 0.22; flag(t.n, 'use', true) } if (e.what === 'r') this.done('ult'); else if (e.what === 'q' || e.what === 'e' || e.what === 'alt') this.done('abilities') }
      else if (e.k === 'slip') this.cry('Slipped', '', '#c8ffe9', 0.7, 0.8); else if (e.k === 'parry') this.cry('Parry', '', '#ffe49c', 0.9, 1.2); else if (e.k === 'rescue') this.cry('Saved', e.other !== undefined ? this.nameOf(m, e.other) : '', '#a5f3c8', 1.4, 1.5); else if (e.k === 'level') this.cry(`Level ${m.f[you].level}`, 'Stronger in every way', '#ffe0a0', 1.5, 1.1); else if (e.k === 'step') this.done('move')
    }
  }
  private news(m: Match, e: Extract<Ev, { k: 'match' }>) {
    const mine = e.team === m.f[m.you].team, hue = e.team === NOBODY || e.team === WILD ? WHITE : mine ? this.teams[0] : this.teams[1], g = this.goalAt(m, e)
    switch (e.what) {
      case 'count': if (e.x > 0) { text(this.cnt, String(e.x)); flag(this.cnt, 'go', false); kick(this.cnt, 'on'); this.say('count', e.x) } break
      case 'go': text(this.cnt, 'Fight'); flag(this.cnt, 'go', true); kick(this.cnt, 'on'); this.say('go'); break
      case 'act': { const a = (e.x || m.act) as 1 | 2 | 3; if (a === 1) this.bigT = Math.max(this.bigT, 1); this.banner(`ACT ${ROMAN[a]}`, ACT[a][0], ACT[a][1], a === 3 ? '#ff8f6a' : a === 2 ? '#a9d8ff' : '#ffd27a'); break }
      case 'goalOpen': if (g?.kind === 'crown') { this.note('crown', g.value > 1 ? 'The last Crown has opened' : 'The Crown has opened', g.value > 1 ? 'It pays double. This decides it' : 'Hold it for points', '#ffd27a', 3.2, 2); this.tip('crown') } else if (g?.kind === 'shrine') this.note('shrine', 'A shrine is awake', 'Its boon goes to one squad', '#b9f5de'); else if (g?.kind === 'titan' || g?.kind === 'anvil') this.note(g.kind, `${GOAL[g.kind]} open`, '', WHITE); break
      case 'goalTaken': if (g) this.note(g.kind, `${GOAL[g.kind]}${g.kind === 'well' ? ' ' + goalMark(m, g) : ''} ${mine ? 'is yours' : 'lost'}`, mine ? g.kind === 'well' ? 'It pays while you hold it' : '' : 'Take it back', hue, 2.4, mine ? 1 : 1.2); if (g && g.kind !== 'well') this.moment(m, g.kind, `${mine ? 'Your squad' : 'They'} took ${g.kind === 'crown' ? 'the Crown' : 'a shrine'}`, e.team); if (mine) this.done('well'); break
      case 'goalContested': if (g) this.note(g.kind, `${GOAL[g.kind]}${g.kind === 'well' ? ' ' + goalMark(m, g) : ''} under attack`, '', this.teams[1], 1.8, 0.8); break
      case 'campDown': this.note('camp', mine ? 'Camp broken' : 'They broke a camp', mine ? 'Shards and levels for the squad' : '', hue, 2.2, 0.9); break
      case 'titanWakes': this.banner('THE GROUND MOVES', 'The Titan wakes', 'Strike its heart. The victor commands it.', '#c79bff'); this.moment(m, 'titan', 'The Titan woke', NOBODY); break
      case 'titanFalls': this.banner(mine ? 'IT KNEELS TO YOU' : 'IT KNEELS TO THEM', mine ? 'The Titan is yours' : 'The Titan is theirs', mine ? 'Follow it in.' : 'Stay out of its reach.', hue); this.moment(m, 'titan', `${mine ? 'Your squad' : 'They'} won the Titan`, e.team); break
      case 'cliffBreaks': this.note('cliff', 'The cliff is falling', 'Get off it', '#ffb36a', 3, 2); this.moment(m, 'cliff', 'Part of the cliff fell away', NOBODY); break
      case 'kindle': this.note('well', `Well${g ? ' ' + goalMark(m, g) : ''} burns bright`, `It pays threefold for ${Math.round(e.x)} seconds`, '#ffd27a', 2.8, 1.4); break
      case 'elder': this.note('camp', 'An Elder Golem rises', 'Break it for shards and a great prize', '#c79bff', 2.8, 1.4); break
      case 'boon': { const b = ({ stone: ['Blessing of Stone', 'heavier, harder to throw'], wind: ['Blessing of Wind', 'swifter, and a third jump'], storm: ['Blessing of Storm', 'arts return sooner'], tide: ['Blessing of Tide', 'blows and time mend you'] } as const)[BOONS[e.x] ?? 'stone']; this.note('shrine', b[0], mine ? `Your squad: ${b[1]}` : `Theirs now: ${b[1]}`, hue, 3, 1.5); break }
      case 'weather': if (e.x >= 0) { const w = ([['The gale rises', 'It carries whoever leaves the ground'], ['The storm breaks', 'Step out of the rings. Energy runs quicker'], ['Moontide', 'Everything falls more slowly']] as const)[e.x] ?? ['', '']; this.note('clock', w[0], w[1], '#a9d8ff', 3.2, 1.6) } break
      case 'titanLeaves': this.note('titan', e.x ? 'The Titan is broken' : 'The Titan returns to stone', '', WHITE, 2.4, 1.2); break
      case 'surge': this.banner('LAST THREE MINUTES', 'Surge', 'Every point counts double.', '#ffe07a'); this.moment(m, 'surge', 'The surge began', NOBODY); break
      case 'lead': this.note('crown', mine ? 'You take the lead' : 'They take the lead', '', hue, 2, 0.9); this.moment(m, 'crown', mine ? 'Your squad took the lead' : 'They took the lead', e.team); break
      case 'minute': if (e.x === 15 || e.x === 5 || e.x === 2 || e.x === 1) this.note('clock', e.x === 1 ? 'One minute left' : `${e.x} minutes left`, '', e.x <= 1 ? '#ff9c8a' : WHITE, 2, 0.7); break
      case 'overtime': this.banner('ALL LEVEL', 'Overtime', 'The next point wins it.', '#ff8f6a'); this.moment(m, 'clock', 'Overtime', NOBODY); break
      case 'end': this.banner('TIME', mine ? 'Victory' : e.team === NOBODY ? 'A draw' : 'Defeat', `The ${m.map === 'hollow' ? 'Hollow' : 'Crest'} ${mine ? 'is yours' : 'will wait'}.`, hue); this.say(mine ? 'victory' : 'defeat'); break
      case 'firstKo': this.note('broken', mine ? 'First knock-out is yours' : 'First knock-out is theirs', '', hue, 2, 0.9); this.moment(m, 'broken', mine ? 'Your squad struck first' : 'They struck first', e.team); break
      case 'shutdown': this.cry('Shutdown', mine ? 'Their streak is over' : 'Your streak is over', hue, 1.6, 1.4); break
      case 'multiKo': if (!mine && e.x >= 2) this.note('broken', `${MULTI[Math.min(5, e.x)]} knock-out`, 'for them', hue, 2, 1); break
    }
  }
  private dmg(m: Match, other: number, p: V3, d: number, mag: number, e: Element) {
    if (!this.prefs().numbers || d <= 0) return
    // A beam's many small bites run together into one climbing number.
    let q = this.nums.find((n) => n.other === other && n.t < 0.16 && n.sum < 60 && !n.big && d < 4)
    const fresh = !q; q ??= this.nums.reduce((a, b) => b.t - b.life > a.t - a.life ? b : a)
    const side = m.tick * 7919 % 100 / 50 - 1
    if (fresh) { q.sum = 0; q.vx = (40 + 50 * Math.abs(side)) * (side < 0 ? -1 : 1); q.vy = -190 - 60 * Math.abs(side); q.p.x = p.x; q.p.y = p.y + 0.3; q.p.z = p.z; css(q.n, 'color', `color-mix(in srgb, ${EL_HUE[e]} 62%, #fff)`) }
    q.sum += d; q.t = 0; q.big = mag > 22; q.life = q.big ? 1.15 : 0.8; q.other = other; q.s = clamp(0.72 + mag / 42 + q.sum / 60, 0.75, 1.9); text(q.n, String(Math.max(1, Math.round(q.sum)))); css(q.n, 'z-index', q.big ? '2' : '1')
  }

  // ---- every frame
  frame(m: Match, v: View, dt: number) {
    const f = m.f[m.you], P = this.prefs(); if (!f) return
    this.hear(m); this.teams = TEAMS[P.teams]
    if (this.key !== m.map + m.size + m.mode) { this.key = m.map + m.size + m.mode; text(this.q('.mn'), MAP[m.map].name); text(this.q('.sz'), `${m.size}v${m.size}`); const r = m.mode === 'range'; for (const s of ['.sz', '.ci', '.clk', '.sc.a', '.sc.b', '.act.l', '.act.r', '.top .line i']) this.q(s).style.display = r ? 'none' : '' }
    if (this.hero !== f.kind + f.id) this.dress(f)
    this.board(m, dt); this.mine(m, f, v, dt); this.pals(m, f); this.labels(m, f, v, dt); this.points(m, f, v); this.fly(v, dt); this.talk(m, f, v, dt)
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
    if (m.mode === 'war') { text(this.actL, ''); if (this.actL.dataset.a !== String(m.act)) { this.actL.dataset.a = String(m.act); this.actL.innerHTML = `<b>Act ${ROMAN[m.act]}</b> ${ACT[m.act][0]}` } const n = m.next, w = m.weather, s = n ? Math.ceil(n.t) : 0, k = m.phase === 'overtime' ? 'Next point wins' : w && m.tick % 480 < 200 ? `${SKY[w.kind]} ${mmss(w.t)}` : n && s > 0 ? `${n.what === 'act' ? m.act === 1 ? 'Awakening' : 'Titanfall' : NEXT[n.what]} in ${mmss(s)}` : m.clock <= 180 ? 'Double points' : ''; if (this.was.when !== k) { this.was.when = k; text(this.actR, k) } }
    const gs = m.goals; let n = 0
    for (const g of gs) {
      if (g.kind === 'camp' || g.kind === 'anvil' || (!g.open && g.kind !== 'well' && g.kind !== 'titan') || (g.kind === 'titan' && m.act < 3)) continue
      let c = this.gl[n]; if (!c) { c = { n: el('<div class="gl"><u></u><u></u><u></u><div class="g"></div></div>'), key: '' }; this.goalsBox.append(c.n); this.gl.push(c) } const lt = goalMark(m, g), ky = lt || g.kind; if (c.key !== ky) { c.key = ky; $(c.n, '.g').innerHTML = lt ? `<b>${lt}</b>` : icon(g.kind) }
      const side = Math.abs(g.hold) < 0.02 ? g.team : g.hold > 0 ? 0 : 1; css(c.n, '--o', side === 0 ? 'var(--us)' : side === 1 ? 'var(--them)' : WHITE); css(c.n, '--a', Math.round(Math.abs(g.hold) * 72) * 5 + 'deg'); flag(c.n, 'held', g.team === 0 || g.team === 1); flag(c.n, 'shut', !g.open); let u = 0; for (const f of m.f) if (alive(f) && f.team < 2 && (f.p.x - g.p.x) ** 2 + (f.p.z - g.p.z) ** 2 < g.r * g.r) u |= 1 << f.team; flag(c.n, 'fight', g.open && u === 3); css(c.n, 'display', ''); n++
    }
    for (; n < this.gl.length; n++) css(this.gl[n].n, 'display', 'none')
    const T = this.tale, due = Math.floor((1800 - m.clock) / 15); if (m.mode === 'war' && m.phase !== 'count' && due >= 0 && T.lead.length <= due) T.lead.push(a - b)
    for (const r of this.feed) { r.t += dt; if (r.t > 7) flag(r.n, 'on', false) }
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
      if (s === 'r') { const u = clamp(f.ult), full = u >= 0.999 && !cool; flag(t.n, 'full', full); css(t.n.querySelector<HTMLElement>('.rg')!, '--a', Math.round(u * 120) * 3 + 'deg'); text(t.num, full ? '' : cool ? String(Math.ceil(c)) : Math.floor(u * 100) + '%'); if (full && !t.was) { kick(t.n, 'ready'); this.say('ult'); this.tip('ult') } t.was = full ? 1 : 0; continue }
      css(t.sw, '--a', cool ? Math.ceil(c / mx * 120) * 3 + 'deg' : '0deg'); css(t.sw, 'display', cool ? '' : 'none'); text(t.num, cool ? c < 1 ? c.toFixed(1) : String(Math.ceil(c)) : ''); flag(t.n, 'cool', cool); flag(t.n, 'poor', !cool && !!v.cost && v.cost(s) > f.energy)
      if (t.was > 0.02 && !cool) { kick(t.n, 'ready'); this.say('ready') } t.was = c
    }
    see(this.vig, (on && P.flash ? f.broken ? 0.75 + 0.25 * Math.sin(m.t * 9) : clamp((0.34 - hp) * 1.8) : 0) * (on ? 1 : 0))
    see(this.cross, on ? 1 : 0); const sc = Math.round((1 + 0.45 * clamp(v.spread ?? Math.hypot(f.v.x, f.v.z) / 24)) * 50) / 50; if (sc !== this.was.sp) { this.was.sp = sc; for (const q of this.sp) q.style.transform = `scale(${sc})` }
    const c = this.cmb; c.t += dt; this.streak.t += dt; flag(this.combo, 'on', c.n > 1 && c.t < 2.4 && on); if (c.n > 1 && c.t < 2.4) { fill(this.comboL, 1 - c.t / 2.4); num(this.comboT, Math.round(c.sum), '', ' damage') }
    for (const o of this.ouch) { o.t += dt; const a = clamp(1.1 - o.t) * o.w; see(o.n, a); if (a > 0) place(o.n, 0, 0, 1, v.yaw - Math.atan2(o.d.x, o.d.z)) }
    // Longest flight anyone took from your hand is not ours to know; your own is.
    if (on && !f.grounded) { if (!this.airT) { this.airP.x = f.p.x; this.airP.z = f.p.z } this.airT += dt; this.tale.longest = Math.max(this.tale.longest, Math.hypot(f.p.x - this.airP.x, f.p.z - this.airP.z)) } else this.airT = 0
    let out = false; if (on && this.atlas && !f.grounded && f.stance !== 'rail' && f.stance !== 'grapple') { const fl = this.atlas.floor(f.p.x, f.p.z); out = fl < -1e8 || fl > f.p.y + 1.2 }
    this.off = out ? this.off + dt : 0; const need = this.off > 0.18; flag(this.home, 'on', need)
    if (need) { this.shoreT -= dt; if (this.shoreT <= 0) { this.shoreT = 0.12; this.atlas!.shore(f.p, this.shore) } place(this.homeR, 0, 0, 1, v.yaw - Math.atan2(this.shore.x - f.p.x, this.shore.z - f.p.z)); this.tip('home', 3) }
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
  private labels(m: Match, you: Fighter, v: View, dt: number) {
    let n = 0; const P = this.prefs(), R = Math.min(this.W, this.H) / 1080
    for (let i = 0; i < m.f.length && n < this.tags.length; i++) {
      const f = m.f[i]; if (i < 64) this.near[i] += dt; if (i === m.you || !alive(f) || !P.tags) continue
      const d = Math.hypot(f.p.x - you.p.x, f.p.y - you.p.y, f.p.z - you.p.z), mine = f.team === you.team, big = f.kind === 'titan', hot = i < 64 && this.near[i] < 3; if (d > (mine ? 90 : big ? 120 : 48) && !hot) continue
      if (!mine && !hot && v.sees && !v.sees(i)) continue; if (f.kind === 'golem' && !hot && d > 22) continue
      this.tmp.x = f.p.x; this.tmp.y = f.p.y + BODY[f.kind].h + 0.32; this.tmp.z = f.p.z; const s = this.spot(v, this.tmp); if (!s.ok || s.x < -80 || s.x > this.W + 80 || s.y < -60 || s.y > this.H + 40) continue
      const t = this.tags[n++], key = f.kind + f.name + f.level; if (t.id !== i || t.who !== key) { t.id = i; t.who = key; text(t.nm, f.name || KIND_NAME[f.kind]); flag(t.n, 'us', mine); flag(t.n, 'wild', f.team === WILD); flag(t.n, 'big', big); t.lag.style.transition = 'none'; fill(t.lag, f.hp / f.hpMax); void t.lag.offsetWidth; t.lag.style.transition = '' }
      const k = clamp(1.12 - d / 90, 0.62, 1); fill(t.now, f.hp / f.hpMax); fill(t.lag, f.hp / f.hpMax); flag(t.n, 'broken', f.broken); text(t.st, f.stance === 'stun' && f.stun > 0.3 ? 'Stunned' : f.broken ? 'Cracked' : ''); place(t.n, s.x, s.y - 58 * R * k, k); see(t.n, clamp((mine ? 95 : hot ? 200 : big ? 130 : 52) / Math.max(1, d) * 1.6 - 1.2, 0.35, 1))
    }
    for (; n < this.tags.length; n++) { see(this.tags[n].n, 0); this.tags[n].id = -1 }
  }
  /** Goals, and friends in trouble, on the screen or at its rim. */
  private points(m: Match, you: Fighter, v: View) {
    let n = 0; const W = this.W, H = this.H, R = Math.min(W, H) / 1080
    const put = (key: string, html: string, p: V3, up: number, hue: string, label: string, sos: boolean, onlyOff: boolean) => {
      if (n >= this.ways.length) return
      this.tmp.x = p.x; this.tmp.y = p.y + up; this.tmp.z = p.z; const s = this.spot(v, this.tmp), cx = W / 2, cy = H / 2, lim = Math.min(W * 0.43, H * 0.74), rx = lim, ry = H * 0.37; let dx = s.x - cx, dy = s.y - cy, off = !s.ok
      if (off) { const a = v.yaw - Math.atan2(p.x - you.p.x, p.z - you.p.z); dx = Math.sin(a); dy = -Math.cos(a); if (dy < 0) dy = -dy * 0.3 }
      const e = Math.hypot(dx / rx, dy / ry); if (off || e > 1) { off = true; dx /= e || 1; dy /= e || 1 } else if (onlyOff) return
      const w = this.ways[n++]; if (w.key !== key) { w.key = key; w.ic.innerHTML = html; flag(w.n, 'ally', html.includes('face')) } css(w.n, '--o', hue); flag(w.n, 'off', off); flag(w.n, 'sos', sos); text(w.m, off ? '' : label); place(w.n, cx + dx, cy + dy, off ? 0.9 : 1); if (off) place(w.ar, 0, 0, 1, Math.atan2(dx, -dy)); const mid = Math.hypot(dx, dy) < 130 * R; see(w.n, off ? 0.85 : mid ? 0.35 : 0.95)
    }
    if (alive(you)) {
      for (const g of m.goals) { if (!g.open || g.kind === 'camp' || g.kind === 'anvil') continue; const d = Math.hypot(g.p.x - you.p.x, g.p.z - you.p.z); if (d < g.r) continue; const lt = goalMark(m, g); put(lt || g.kind, lt ? `<b>${lt}</b>` : icon(g.kind), g.p, g.kind === 'titan' ? 10 : 4.5, g.team === 0 ? 'var(--us)' : g.team === 1 ? 'var(--them)' : WHITE, `${Math.round(d)} m`, false, false) }
      for (const f of m.f) if (f.team === you.team && f.id !== you.id && alive(f) && isHero(f.kind) && (f.broken || f.hp < 25)) put(f.kind, icon('broken'), f.p, 1.2, '#ffb0a0', '', true, true)
    }
    for (; n < this.ways.length; n++) see(this.ways[n].n, 0)
  }
  private fly(v: View, dt: number) {
    const R = Math.min(this.W, this.H) / 1080
    for (const q of this.nums) {
      if (q.t >= q.life) { see(q.n, 0); continue }
      q.t += dt; const s = this.spot(v, q.p); if (!s.ok) { see(q.n, 0); continue }
      const u = q.t / q.life, pop = q.t < 0.09 ? 1.9 - 0.9 * q.t / 0.09 : q.t < 0.16 ? 1 - 0.1 * Math.sin((q.t - 0.09) / 0.07 * Math.PI) : 1
      place(q.n, s.x + q.vx * R * u * 1.1, s.y + (q.vy * u + 120 * u * u) * R, q.s * pop); see(q.n, clamp((1 - u) * 3))
    }
  }
  private talk(m: Match, f: Fighter, v: View, dt: number) {
    if (this.bigT > 0 && (this.bigT -= dt) <= 0) { flag(this.big, 'on', false); this.big.classList.remove('on'); const q = this.bigQ.shift(); if (q) this.banner(...q) }
    for (let i = this.calls.length - 1; i >= 0; i--) { const c = this.calls[i]; c.t += dt; if (c.t > c.c.life) c.n.classList.add('out'); if (c.t > c.c.life + 0.3) { c.n.remove(); this.calls.splice(i, 1) } } if (this.calls.length < 2 && this.wait.length) this.call(this.wait.shift()!)
    flag(this.root, 'hush', this.bigT > 0.4 && !!this.big.classList.contains('on')); css(this.shout, 'translate', this.bigT > 0 ? '0 26rem' : '0 0')
    if (this.hintId) { this.hintT -= dt; if (this.hintDone > 0) { this.hintDone -= dt; if (this.hintDone <= 0) this.hintT = 0 } if (this.hintT <= 0) { flag(this.hint, 'on', false); this.hintId = ''; this.hintGap = 5 } } else if (this.hintGap > 0) this.hintGap -= dt
    if (m.phase === 'play' && alive(f)) { if (f.broken) this.tip('frail', 4); this.blowT += dt; if (this.blowT > 1) { this.blowT = 0; if (Math.hypot(f.v.x, f.v.z) > 4) this.done('move'); for (const k of ['move', 'jump', 'strike', 'slide', 'abilities']) if (!this.known.has(k)) { this.tip(k); break } if (m.mode === 'war' && this.known.has('strike')) this.tip('well') } }
    const o = f.offer; if (o !== this.seenOffer) { this.seenOffer = o; if (o) this.offerRelics(o.ids, o.t); else if (o === null && this.offers.length) this.hushOffer() }
    if (this.offers.length) { this.offerAge += dt; fill(this.offerT, 1 - this.offerAge / this.offerLife) }
    const gone = f.stance === 'dead' && m.phase !== 'over'
    flag(this.root, 'gone', gone); flag(this.root, 'choosing', this.offer.classList.contains('on'))
    if (gone) { const b = this.deadBox; if (!this.dead || this.killer.id !== this.mourned) { this.dead = true; this.mourned = this.killer.id; this.mourn(m, f) } const left = Math.max(0, f.backT), n = $(b, '.sec'); if (n) { text(n, String(Math.max(1, Math.ceil(left)))); const full = +(b.dataset.full ?? 5); css($(b, '.arc') as unknown as SVGElement, 'stroke-dashoffset', (283 * (1 - clamp(left / full))).toFixed(0)) } } else if (this.dead) { this.dead = false; flag(this.deadBox, 'on', false) }
  }
  private mourn(m: Match, f: Fighter) {
    const k = m.f[this.killer.who], how = HOW[this.killer.how] ?? HOW.ring, self = !k || k.id === f.id, pool = [...(TIPS[this.killer.how] ?? []), ...TIPS.any], tip = pool[this.killer.id % pool.length]
    this.deadBox.dataset.full = String(Math.max(1, f.backT)); text($(this.deadBox, '.ttl'), how[0]); this.hintId = ''; flag(this.hint, 'on', false)
    $(this.deadBox, '.cd').innerHTML = `${dia(self ? f : k)}<div><small>${self ? 'You were' : `You were ${how[1]} by`}</small><h3>${self ? how[1] : esc(k.name || KIND_NAME[k.kind])}${!self && isHero(k.kind) ? ` <small>${HERO[k.kind as Hero].role}, level ${k.level}</small>` : ''}</h3><p class="tp">${tip}</p></div><div class="rg"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" stroke="rgba(216,232,240,.2)"/><circle class="arc" cx="50" cy="50" r="45" stroke="#eef4f7" stroke-dasharray="283"/></svg><span class="sec"></span></div>`
    flag(this.deadBox, 'on', true)
  }
}
