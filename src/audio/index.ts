// All sound. `new Sound()`, `unlock()` on the first touch or key, `load()` while the title shows, `prepare(map, kinds)` when a match is chosen, then once a frame `hear(match, eye, dt)`.
import { BODY, NOBODY, type Act, type Element, type Ev, type Fighter, type Kind, type MapId, type Match, type V3 } from '../core/types'
import { Bank } from './bank'
import { Director, type Mood } from './music'
import { Mixer, db, type Eye, type Volumes } from './mix'
export type { Eye, Volumes } from './mix'
type Hit = Extract<Ev, { k: 'hit' }>
const SHORT: Record<string, string> = { bastion: 'bast' }, NATURAL: Record<Kind, Element> = { wren: 'stone', vane: 'bolt', bastion: 'steel', sera: 'water', kael: 'fire', golem: 'stone', titan: 'stone' }
/** What leaves the hand, by hero and act; `+n` marks the last blow of a string. */
const FIRE: Record<string, string> = {
  wren_beam: 'wren_arc', wren_basic: 'wren_punch', wren_alt: 'wren_ice', wren_q: 'wren_throw', wren_shift: 'wren_slide', wren_r: 'wren_hand', vane_basic: 'vane_shot', vane_alt: 'vane_rail', vane_q: 'vane_bolas', vane_shift: 'vane_dash', vane_r: 'vane_cleave',
  bast_basic: 'bast_swing', bast_alt: 'bast_heave', bast_q: 'bast_harpoon', bast_shift: 'bast_barge', bast_r: 'bast_dome', sera_basic: 'sera_blade', 'sera_basic+2': 'sera_wave', sera_alt: 'sera_deflect', sera_q: 'sera_orb', sera_shift: 'sera_slip', sera_r: 'sera_tempest',
  kael_basic: 'kael_punch', 'kael_basic+2': 'kael_kick', kael_knee: 'kael_kick', kael_riposte: 'kael_kick', kael_q: 'kael_fissure', kael_shift: 'kael_step', 'kael_r+1': 'kael_impact', golem_basic: 'golem_sweep', golem_slam: 'golem_slam', golem_sweep: 'golem_sweep', golem_roar: 'golem_wake', titan_basic: 'titan_sweep', titan_slam: 'titan_slam', titan_sweep: 'titan_sweep', titan_roar: 'titan_roar',
}
/** What begins with the act itself: the weight being drawn back. */
const CAST: Record<string, string> = { wren_q: 'wren_rip', vane_r: 'vane_charge', bast_basic: 'bast_servo', bast_e: 'bast_servo', kael_alt: 'kael_guard', kael_e: 'kael_grapple', kael_r: 'kael_leap', titan_beam: 'titan_charge', golem_beam: 'vane_charge' }
const ZONE: Record<string, string> = { wall: 'bast_wall', pillar: 'wren_pillar', updraft: 'sera_updraft', pylon: 'vane_pylon', tell: 'tell' }, ZONE_END: Record<string, string> = { wall: 'bast_wallbreak', pillar: 'wren_crumble', dome: 'bast_domeend', eye: 'sera_stormend', orb: 'sera_burst', hand: 'wren_crumble' }
const ZONE_LOOP: Record<string, string> = { dome: 'bast_domeloop', eye: 'sera_stormloop', orb: 'sera_orbloop', updraft: 'sera_windloop', pylon: 'vane_hum', fissure: 'kael_burn' }, SHOT_LOOP: Record<string, string> = { boulder: 'wren_boulder', orb: 'sera_orbloop' }, SHOT_END: Record<string, string> = { boulder: 'stone_l', orb: '', shard: 'ice_s', blade: 'water_s', bolas: 'bolt_s', rock: 'stone_s' }
/** The interface's own words for things. */
const UI: Record<string, string> = { press: 'click', tab: 'click', slide: 'hover', start: 'lock', ult: 'ultready', note: 'bell', act: 'bell', go: 'begin', tick: 'hover', relic: 'offer', denied: 'error', hit: 'hitmark', ko: 'gain', victory: 'taken', defeat: 'lost' }
/** Interface words that a running match already answers by itself. */
const OWN = new Set(['act', 'count', 'go', 'victory', 'defeat', 'begin'])
const INTRO: Record<MapId, [string, string]> = { crest: ['welcomeCrest', 'crest'], hollow: ['welcomeHollow', 'hollow'], range: ['', 'crest'] }

export class Sound {
  readonly ctx: BaseAudioContext; readonly mix: Mixer; readonly bank: Bank; readonly score: Director
  private ready = false; private map: MapId | '' = ''; private seed = -1; private tick = -1; private heat = 0; private mood: Mood = 'calm'; private cool = 0; private peakT = 0; private habit = 0.3; private playT = 0; private heard = -9; private said = new Map<string, number>(); private lines: { n: string; prio: number; t: number }[] = []; private speakT = 0; private barkT = 0; private weather = 0; private far = 8; private bolt = 20; private over = false; private beat = 0; private rush = 0; private held = new Map<string, number>(); private slow = 0
  constructor(o: { base?: string; ctx?: BaseAudioContext; format?: 'ogg' | 'mp3' } = {}) { this.ctx = o.ctx ?? new AudioContext({ latencyHint: 'interactive', sampleRate: 48000 }); const base = o.base ?? 'audio/'; this.bank = new Bank(this.ctx, base, o.format); this.mix = new Mixer(this.ctx, this.bank); this.score = new Director(this.ctx, this.bank, this.mix); this.mix.place('crest') }
  /** Browsers stay silent until the player touches something: call this from that event (again is harmless). */
  unlock() { const c = this.ctx as AudioContext; if (c.state !== 'running' && c.resume && !(c instanceof OfflineAudioContext)) void c.resume() }
  /** First sounds: movement, blows and interface (about 1.5 MB). */
  async load(to?: AudioNode) { if (this.ready) return; await this.mix.finish(this.bank.base, to); await this.bank.load('core'); this.ready = true; void this.bank.load('say_herald') }
  /** Everything a match on `map` with these fighters needs. Sounds not yet here are simply not heard. */
  async prepare(map: MapId, kinds: readonly Kind[] = []) {
    this.mix.place(map === 'hollow' ? 'hollow' : map); await this.bank.open(); const all = new Set<string>(['cues', 'say_herald', 'amb', 'wild']); for (const k of kinds) if (k !== 'golem' && k !== 'titan') { all.add(k); all.add('say_' + k) }
    for (const p of [...kinds.filter((k) => k !== 'golem' && k !== 'titan'), ...all]) await this.bank.load(p).catch(() => {})
  }
  setVolumes(v: Partial<Volumes>) { this.mix.setVolumes(v) }
  /** Music outside a match. `select` also fits lobbies; '' is silence. */
  music(where: 'menu' | 'select' | '') { this.over = false; if (where) { this.mix.veilTo(20000); this.score.want(where === 'menu' ? 'theme' : 'select') } else this.score.stop(1.5) }
  /** An interface sound: `hover press back tab slide start ready ult note count go relic denied hit ko victory defeat`, or any name from the ui list in docs/AUDIO.md. */
  ui(name: string) { const now = this.ctx.currentTime; if (OWN.has(name) && now - this.heard < 0.6) return; const n = UI[name] ?? name, was = this.held.get(n) ?? -9; if (now - was < (name === 'hit' ? 0.04 : 0.07)) return; this.held.set(n, now); this.mix.play(n, { bus: 'ui' }) }
  /** A hero speaks away from the field (hero select: `pick`; results: `win`). */
  voice(who: string, line = 'pick') { void this.bank.load('say_' + who).then(() => { const n = this.mix.play(`${who}.${line}`, { send: 0.05 }); if (n) this.mix.speak(n, 3) }) }
  /** The herald, out of turn. */
  herald(line: string, prio = 5) { this.say(line, prio) }
  /** Leaves the field: the world falls silent. */
  leave() { this.mix.hush(); this.lines.length = 0; this.heat = 0; this.tick = -1; this.seed = -1; this.mix.pace = 1; this.mix.veilTo(20000) }

  /** Hears one tick's events. `hear` does this itself; call it after each tick only when several ticks run in one frame. */
  listen(m: Match) { if (m.tick === this.tick && m.seed === this.seed) return; if (m.seed !== this.seed || m.tick < this.tick) this.begin(m); this.tick = m.tick; for (const e of m.events) this.event(m, e) }
  /** Once a frame. */
  hear(m: Match, eye: Eye, dt: number) {
    if (!this.ready) return; this.heard = this.ctx.currentTime; const you = m.f[m.you] as Fighter | undefined; this.mix.hearFrom(eye, you && you.stance !== 'dead' ? you.p : null); this.mix.pace = m.pace; this.listen(m); this.bodies(m, you, dt); this.things(m); this.air(m, you, dt); this.mend(m, you, dt); this.frame(dt)
  }
  /** Once a frame when there is no match (menus). */
  frame(dt: number) {
    if (this.speakT > 0) this.speakT -= dt; if (this.barkT > 0) this.barkT -= dt
    if (this.lines.length && this.speakT <= 0) { const l = this.lines.shift()!; if (this.ctx.currentTime - l.t < 4.5) { const n = this.mix.play('herald.' + l.n); if (n) { this.speakT = n + 0.35; this.mix.speak(n, 7) } } }
    this.score.frame(); this.mix.frame(dt)
  }

  private begin(m: Match) { this.seed = m.seed; this.heat = this.playT = this.peakT = 0; this.habit = 0.3; this.mood = 'calm'; this.over = false; this.lines.length = 0; this.weather = m.act > 1 ? 1 : 0; this.said.clear(); if (this.map !== m.map) { this.map = m.map; this.mix.place(m.map) } void this.prepare(m.map, m.f.map((f) => f.kind)); if (m.mode === 'war' && m.phase === 'count' && INTRO[m.map][0]) this.say(INTRO[m.map][0], 4) }
  private say(line: string, prio: number) { const now = this.ctx.currentTime, was = this.said.get(line) ?? -99; if (now - was < (prio > 6 ? 4 : 25)) return; this.said.set(line, now); this.lines.push({ n: line, prio, t: now }); this.lines.sort((a, b) => b.prio - a.prio || a.t - b.t); if (this.lines.length > 3) this.lines.length = 3 }
  /** A hero calls out, now and then, never over another. */
  private bark(m: Match, f: Fighter | undefined, line: string, chance: number, wait = 2.5, prio = 0) {
    if (!f || BODY[f.kind].h > 3) return; const mine = f.id === m.you, now = this.ctx.currentTime, k = f.id + line; if (Math.random() > chance * (mine ? 0.8 : 0.3) || now - (this.said.get(k) ?? -99) < wait) return
    const small = line === 'hurt' || line === 'effort' || line === 'flung'; if (!small && (this.barkT > 0 || (this.speakT > 0 && prio < 2))) return; const n = this.mix.play(`${f.kind}.${line}`, { p: mine ? null : f.p, gain: db((mine ? 0 : -2) + (line === 'effort' ? -8 : line === 'hurt' ? -5 : 0)), prio: prio + (mine ? 1 : 0) - (small ? 3 : 0) }); if (!n) return; this.said.set(k, now); if (!small) { this.barkT = n + 0.3; if (mine || prio > 1) this.mix.speak(n, 3) }
  }
  /** A sound of someone's doing: yours comes forward, strangers' step back. */
  private at(m: Match, name: string, p: V3, who: number, gain = 0, rate = 1, delay = 0) { const mine = who === m.you; return this.mix.play(name, { p, gain: db(gain + (mine ? 1 : -2.5)), rate, delay, prio: mine ? 1.5 : 0 }) }
  private dist(m: Match, p: V3) { const y = m.f[m.you]; return y ? Math.hypot(y.p.x - p.x, y.p.y - p.y, y.p.z - p.z) : 0 }

  private event(m: Match, e: Ev) {
    switch (e.k) {
      case 'hit': return this.blow(m, e)
      case 'ko': return this.fall(m, e.who, e.other, e.p, e.how)
      case 'cast': { const f = m.f[e.who]; if (!f) return; const h = SHORT[f.kind] ?? f.kind, n = CAST[`${h}_${e.what}`]; if (n && !(h === 'bast' && e.what === 'basic' && e.who !== m.you)) this.at(m, n, e.p, e.who); if (e.what === 'r') this.bark(m, f, 'ult', 1, 6, 3); return }
      case 'fire': { const f = m.f[e.who]; if (!f) return; const h = SHORT[f.kind] ?? f.kind, w = e.what, k = `${h}_${w}`; if (h === 'vane' && w === 'basic') { this.at(m, (e.power ?? 1) > 2 ? 'vane_last' : 'vane_shot', e.p, e.who, e.who === m.you ? -1 : -3, 1 + Math.min((e.power ?? 1) - 1, 2) * 0.03); return }
        if (h === 'bast' && w === 'alt' && e.power === 3) { this.at(m, 'bast_slam', e.p, e.who); return } if (h === 'kael' && w === 'r' && !e.seq) return; if (h === 'wren' && w === 'r' && e.seq) { this.at(m, 'wren_hurl', e.p, e.who); this.press(m, e.p, 4, 0.5); return }
        const n = FIRE[`${k}+${e.seq}`] ?? FIRE[k]; if (n) this.at(m, n, e.p, e.who); if (h === 'bast' && w === 'basic' && e.seq === 2) this.at(m, 'bast_slam', e.p, e.who); if (w === 'r') this.press(m, e.p, 6, 0.9); else if (w === 'q' || w === 'alt' || w === 'e' || (w === 'basic' && e.seq === 2)) this.bark(m, f, 'effort', 0.4, 2); return }
      case 'wall': if (e.mag > 9) { this.at(m, 'wall_hit', e.p, e.who, Math.min(e.mag / 8 - 3, 1)); this.heat += 0.04 } else this.at(m, 'bounce', e.p, e.who); return
      case 'shatter': this.at(m, 'shatter', e.p, e.who, 0); this.mix.play('boom', { p: e.p }); this.press(m, e.p, 6, 0.6); this.heat += 0.15; return
      case 'bounce': this.at(m, m.f[e.who] && e.mag > 6 ? 'bounce' : 'stone_s', e.p, e.who, -2); return
      case 'tech': this.at(m, 'tech', e.p, e.who); return
      case 'clash': this.at(m, 'parry', e.p, e.who); this.press(m, e.p, 4, 0.35); return
      case 'slip': if (e.who === m.you) this.at(m, 'deflect', e.p, e.who); return
      case 'parry': this.at(m, 'parry', e.p, e.who, 1); this.press(m, e.p, 6, 0.45); this.bark(m, m.f[e.who], 'effort', 0.5); return
      case 'deflect': this.at(m, e.other === NOBODY && m.f[e.who]?.kind === 'wren' ? 'wren_throw' : 'deflect', e.p, e.who, Math.min(e.mag, 3) - 1, 1 + Math.min(e.mag, 4) * 0.04); return
      case 'freeze': this.at(m, 'freeze', e.p, e.who); return
      case 'catch': { const f = m.f[e.who]; if (f?.kind === 'wren') this.at(m, 'wren_seize', e.p, e.who); else if (f?.kind === 'bastion') this.at(m, 'bast_catch', e.p, e.who); else if (f?.kind === 'vane') this.at(m, 'vane_snare', e.p, e.who); return }
      case 'rescue': this.at(m, 'rescue', e.p, e.who, 1); if (e.who !== e.other) { this.bark(m, m.f[e.who], 'rescue', 0.8, 4, 1); if (e.other === m.you) this.bark(m, m.f[m.you], 'thanks', 0.25, 20) } return
      case 'brink': if (e.who === m.you || e.other === m.you) { this.mix.duck('music', 9, 0.25, 0.5); this.mix.duck('amb', 9, 0.25, 0.5); this.mix.veilTo(900, 0.02); this.slow = 0.35 } return
      case 'spike': this.at(m, 'boom', e.p, e.who, -2); return
      case 'break': if (e.mag >= 1) { this.at(m, 'broken', e.p, e.who === m.you ? m.you : e.other ?? -1); this.bark(m, m.f[e.who], 'hurt', 1, 1) } return
      case 'jump': this.at(m, 'jump', e.p, e.who); return
      case 'airjump': this.at(m, 'airjump', e.p, e.who); return
      case 'walljump': this.at(m, 'walljump', e.p, e.who); return
      case 'dodge': this.at(m, 'dodge', e.p, e.who); return
      case 'mantle': this.at(m, 'mantle', e.p, e.who); return
      case 'land': { const big = (m.f[e.who] && BODY[m.f[e.who].kind].mass > 1.3) || e.mag > 17; if (m.f[e.who]?.kind === 'titan') this.at(m, 'titan_step', e.p, e.who); else if (big) this.at(m, 'land_hard', e.p, e.who, Math.min(e.mag / 3 - 9, 0)); if (e.mag > 2) this.at(m, 'land_' + this.surf(m, e.who), e.p, e.who, Math.min(e.mag / 2 - 6, 2)); return }
      case 'step': { const f = m.f[e.who]; if (!f) return; if (f.kind === 'golem' || f.kind === 'titan') { this.at(m, f.kind + '_step', e.p, e.who); return } const g = Math.min(e.mag / 3 - 3, 0) + (e.who === m.you ? -1 : 0); this.at(m, 'step_' + this.surf(m, e.who), e.p, e.who, g); if (f.kind === 'bastion') this.at(m, 'step_metal', e.p, e.who, g); return }
      case 'spawn': this.at(m, 'spawn', e.p, e.who); if (m.t > 3) this.bark(m, m.f[e.who], 'spawn', 0.5, 20); return
      case 'heal': if (e.mag > 3) this.at(m, 'heal', e.p, e.who); return
      case 'mend': if (e.mag > 3) this.at(m, 'heal', e.p, e.who); return
      case 'geyser': this.at(m, 'geyser', e.p, e.who, 0, 0.9 + e.mag / 160); return
      case 'hook': if (e.mag === 1) this.at(m, 'hook', e.p, e.who); else if (e.mag === 2) this.at(m, 'kael_reel', e.p, e.who); return
      case 'gem': if (e.who === m.you) this.mix.play('shard', { rate: 1 }); else this.at(m, 'shard', e.p, e.who, -4); return
      case 'level': if (e.who === m.you) this.mix.play('level'); return
      case 'relic': if (e.who === m.you) this.mix.play('relic'); return
      case 'dry': if (e.who === m.you) this.mix.play('dry'); return
      case 'zone': { const n = ZONE[e.kind]; if (n) this.at(m, n, e.p, e.who); return }
      case 'zoneEnd': { const n = ZONE_END[e.kind]; if (n) this.at(m, n, e.p, e.who, e.kind === 'pillar' || e.kind === 'hand' ? -3 : 0); return }
      case 'projEnd': { const n = SHOT_END[e.kind]; if (n) this.at(m, n, e.p, e.who, e.kind === 'boulder' ? 0 : -6); return }
      case 'match': return this.news(m, e)
    }
  }
  /** What is underfoot. The simulation keeps the ground's kind on its fighters: 0 grass, 1 stone, 2 wood, 3 crystal, 4 shallow water. */
  private surf(m: Match, who: number) { const s = (m.f[who] as (Fighter & { surf?: number }) | undefined)?.surf ?? 0; return s === 4 ? 'water' : s ? 'stone' : 'grass' }

  /** A blow is built of three layers: the body struck, the element, and for hard ones the air and the ground. */
  private blow(m: Match, e: Hit) {
    const you = e.who === m.you || e.other === m.you, who = you ? m.you : e.who, by = m.f[e.who], el = e.el ?? (by ? NATURAL[by.kind] : 'stone'), g = e.mag, beast = by && BODY[by.kind].mass > 2, tier = beast && e.what === 'slam' ? 3 : g < 9 ? 0 : g < 15 ? 1 : g < 23 ? 2 : 3
    this.at(m, ['hit_light', 'hit_medium', 'hit_heavy', 'hit_finish'][tier], e.p, who, el === 'bolt' && tier === 0 ? -5 : 0, 1.03 - tier * 0.02 + (tier < 2 ? Math.min(m.f[e.who]?.combo ?? 0, 8) * 0.012 : 0)); this.at(m, `${el}_${tier < 2 ? 's' : 'l'}`, e.p, who, tier === 1 ? 2 : tier === 3 ? 1 : tier === 2 ? -1.5 : 0)
    if (tier > 1) { this.at(m, 'launch', e.p, who, tier === 3 ? 1 : -2, 1, 0.05); this.bark(m, m.f[e.other], tier === 3 ? 'flung' : 'hurt', tier === 3 ? 0.7 : 0.6, 1.5) } else if (you && tier === 1) this.bark(m, m.f[e.other], 'hurt', 0.3, 2)
    if (tier === 3) this.mix.play('boom', { p: e.p, gain: db(you ? 0 : -4) }); if (tier > 1) this.press(m, e.p, tier === 3 ? 6 : 3, tier === 3 ? 0.35 : 0.14)
    const f = m.f[e.other]; if (f && BODY[f.kind].mass > 2 && g > 5) this.at(m, f.kind + '_hurt', e.p, e.who, -2); this.heat += you ? 0.03 + g * 0.003 : this.dist(m, e.p) < 30 ? 0.006 + g * 0.0006 : 0
  }
  private fall(m: Match, who: number, other: number, p: V3, how: string) {
    const o = m.f[other], you = who === m.you || other === m.you; if (o?.kind === 'golem') { this.at(m, 'golem_fall', p, who); this.heat += 0.1; return } if (o?.kind === 'titan') { this.at(m, 'titan_fall', p, who); this.press(m, p, 9, 2); return }
    this.at(m, 'ko', p, you ? m.you : who, you ? 1 : -2); if (how === 'sky') this.at(m, 'ko_sky', p, who, 0, 1, 0.12); else if (how === 'abyss' || how === 'ring') this.at(m, 'ko_abyss', p, who, -1, 1, 0.1); if (you) { this.mix.duck('music', 8, 0.5, 0.8); this.mix.duck('amb', 8, 0.5, 0.8); this.mix.play(who === m.you ? 'gain' : 'loss', { delay: 0.25 }) }
    this.heat += you ? 0.3 : 0.06; if (who !== other) this.bark(m, m.f[who], 'ko', 0.55, 5, 1)
  }
  /** Big moments push the score down, by how near they are. */
  private press(m: Match, p: V3, depth: number, hold: number) { const k = Math.max(0, 1 - this.dist(m, p) / 45); if (k > 0.1) { this.mix.duck('music', depth * k, hold, 0.4); this.mix.duck('amb', depth * k, hold, 0.4) } }

  private news(m: Match, e: Extract<Ev, { k: 'match' }>) {
    const us = m.f[m.you]?.team ?? 0, ours = e.team === us, key = INTRO[m.map][1], g = e.p ? m.goals.find((q) => Math.abs(q.p.x - e.p!.x) < 2 && Math.abs(q.p.z - e.p!.z) < 2) : undefined, kind = g?.kind ?? ''
    switch (e.what) {
      case 'count': if (e.x > 0 && e.x < 4) { this.mix.play('count', { rate: 1 }); this.say(['', 'one', 'two', 'three'][e.x], 9) } return
      case 'go': this.lines.length = 0; this.speakT = 0; this.mix.play('begin'); this.say('go', 10); return
      case 'act': if (e.x > 1) { this.score.cue(key + 'Act'); this.mix.play('thunder', { gain: 1 }) } this.say('act' + e.x, 9); this.heat *= 0.3; return
      case 'goalOpen': if (kind === 'crown') { this.score.cue(key + 'Crown'); this.say('crownOpen', 7) } else if (kind === 'shrine' || kind === 'anvil') { this.mix.play('offer', { gain: 0.8 }); this.say(kind + 'Open', 5) } return
      case 'goalTaken': { const c = kind === 'crown' ? 'crown' : kind === 'shrine' || kind === 'anvil' ? 'shrine' : kind === 'titan' ? 'titan' : 'well'; this.mix.play(ours ? 'taken' : 'lost', { gain: c === 'well' ? 0.7 : 1 }); this.say(c + (ours ? 'Ours' : 'Theirs'), c === 'well' ? 3 : 7); this.heat += 0.1; return }
      case 'goalContested': if (g && this.dist(m, g.p) < 30 && this.ctx.currentTime - (this.said.get('contest') ?? -99) > 9) { this.said.set('contest', this.ctx.currentTime); this.mix.play('contest'); this.heat += 0.1 } return
      case 'campDown': if (e.p) this.mix.play('camp_down', { p: e.p }); this.say(ours ? 'campOurs' : 'campTheirs', 3); return
      case 'titanWakes': this.score.cue(key + 'Titan'); this.mix.play('titan_wake', e.p ? { p: e.p } : {}); this.mix.duck('music', 6, 3, 1); this.say('titanWakes', 9); this.heat = 1; return
      case 'titanFalls': this.say('titanFalls', 8); if (e.team === 0 || e.team === 1) this.say(ours ? 'titanOurs' : 'titanTheirs', 7); return
      case 'cliffBreaks': this.mix.play(e.x === 1 ? 'cliff_crack' : 'cliff_fall', e.p ? { p: e.p } : {}); if (e.x !== 1) this.mix.play('cliff_crack', e.p ? { p: e.p } : {}); this.mix.duck('music', 6, 1.5, 1); this.say('cliff', 7); return
      case 'kindle': case 'boon': this.mix.play('offer', { gain: 0.7 }); return
      case 'elder': this.mix.play('titan_wake', { ...(e.p ? { p: e.p } : {}), gain: 0.5 }); return
      case 'weather': if (e.x >= 0) this.mix.play('thunder', { gain: 0.9 }); return
      case 'titanLeaves': this.mix.play('cliff_fall', e.p ? { p: e.p } : {}); return
      case 'surge': this.mix.play('bell', { gain: 1.2 }); this.score.cue(key + 'Act'); this.say('surge', 10); return
      case 'lead': this.mix.play(ours ? 'gain' : 'loss'); this.say(e.team < 0 ? 'tie' : ours ? 'lead' : 'behind', 2); return
      case 'minute': if (e.x === 10 || e.x === 5 || e.x === 1) { if (e.x !== 10) this.mix.play('bell'); this.say(e.x === 1 ? 'minute' : e.x === 5 ? 'five' : 'ten', e.x === 1 ? 9 : 4) } return
      case 'overtime': this.mix.play('bell'); this.say('overtime', 10); return
      case 'end': { this.over = true; this.lines.length = 0; const won = e.team === us; this.score.cue(key + (won ? 'Win' : 'Lose'), true); this.say(e.team < 0 ? 'draw' : won ? 'win' : 'lose', 10); if (won) setTimeout(() => this.over && this.bark(m, m.f[m.you], 'win', 1, 5, 3), 4200); return }
      case 'multiKo': this.say(e.x === 2 ? 'double' : e.x >= m.size && m.size > 2 ? 'wipe' : 'triple', 6); return
      case 'shutdown': this.say(ours ? 'shutdown' : 'shutdownUs', 5); return
      case 'firstKo': this.say('first', 5); return
    }
  }

  /** Sounds that last as long as a stance does. */
  private bodies(m: Match, you: Fighter | undefined, dt: number) {
    for (const f of m.f) {
      if (f.stance === 'dead' || this.dist(m, f.p) > 60) continue; const s = Math.hypot(f.v.x, f.v.y, f.v.z), mine = f.id === m.you, k = f.id * 8 + 1e6, lift = mine ? 1 : 0.7
      if (f.stance === 'slide' && s > 3) this.mix.hold(k, f.kind === 'wren' && f.act === 'shift' ? 'wren_iceloop' : this.surf(m, f.id) === 'grass' ? 'slide_grass' : 'slide_stone', f.p, lift * Math.min(s / 10, 1.2), 0.85 + Math.min(s, 20) * 0.015, 0.06)
      else if (f.stance === 'glide') this.mix.hold(k + 1, 'sera_glide', f.p, lift); else if (f.stance === 'rail') this.mix.hold(k + 2, 'rail', f.p, lift, 0.8 + Math.min(s, 30) * 0.015)
      if (f.act === 'beam' && (f.kind === 'titan' || f.kind === 'golem') && f.actT > 36) this.mix.hold(k + 3, 'titan_beam', f.p, f.kind === 'titan' ? 1 : 0.5); if (f.kind === 'kael' && f.act === 'r' && f.v.y < -8) this.mix.hold(k + 4, 'kael_comet', f.p, 1)
    }
    const s = you && you.stance !== 'dead' ? Math.hypot(you.v.x, you.v.y, you.v.z) : 0, want = s < 12 ? 0 : Math.min((s - 12) / 22, 1); this.rush += (want - this.rush) * Math.min(dt * (want > this.rush ? 9 : 3), 1); if (this.rush > 0.03) this.mix.hold(1, 'wind_rush', null, this.rush, 0.85 + this.rush * 0.35)
    if (you && you.stance !== 'dead' && (you.broken || you.hp < you.hpMax * 0.25)) { this.beat = Math.min(this.beat + dt, 1); this.mix.hold(2, 'heart', null, 0.5 + 0.5 * this.beat, you.broken ? 1.25 : 1) } else this.beat = 0
  }
  private things(m: Match) {
    for (const q of m.proj) { const n = SHOT_LOOP[q.kind]; if (n && !q.dead) this.mix.hold(2e6 + q.id, n, q.p, 0.9, 1, 0.05) }
    for (const z of m.zones) { const n = ZONE_LOOP[z.kind]; if (n) this.mix.hold(3e6 + z.id, n, z.p, Math.min(1, (z.life - z.t) * 2 + 0.05)) }
    for (let i = 0; i < m.goals.length; i++) { const g = m.goals[i]; if (g.open && (g.kind === 'well' || g.kind === 'crown')) this.mix.hold(4e6 + i, g.kind + '_loop', g.p, 1, g.kind === 'well' && g.team >= 0 && Math.abs(g.hold) >= 1 ? 1 : g.t ? 1.06 : 0.94, 0.3) }
  }
  /** Wind, birds, water, night; and the weather that comes with the second act. */
  private air(m: Match, you: Fighter | undefined, dt: number) {
    const to = m.act > 1 ? (m.act > 2 ? 1 : 0.6) : 0; this.weather += (to - this.weather) * Math.min(dt / 12, 1); const w = this.weather, h = this.mix.hold.bind(this.mix)
    if (m.map === 'hollow') { h(11, 'amb_night', null, 1 - w * 0.5, 1, 1); h(12, 'amb_ravine', null, 0.55 + w * 0.6, 1, 1); h(13, 'amb_stream', null, 0.6, 1, 1); h(14, 'amb_crystal', null, 0.35 + w * 0.3, 1, 1) }
    else { h(11, 'amb_wind', null, 1, 1, 1); h(12, 'amb_birds', null, Math.max(1 - w * 1.5, 0), 1, 1); h(13, 'amb_firs', null, 0.8, 1, 1); h(14, 'amb_storm', null, w, 1, 1) }
    if ((this.far -= dt) < 0) { this.far = 9 + Math.random() * 16; const l = m.map === 'hollow' ? ['far_owl', 'far_rocks', 'gust', 'far_owl', w > 0.4 ? 'far_rocks' : 'far_wolf', 'far_raven'] : w > 0.5 ? ['gust', 'gust', 'far_raven', 'far_rocks'] : ['far_eagle', 'gust', 'far_raven', 'gust'], a = Math.random() * 6.28, p = you?.p; this.mix.play(l[Math.floor(Math.random() * l.length)], { p: p ? { x: p.x + Math.cos(a) * 55, y: p.y + 20, z: p.z + Math.sin(a) * 55 } : null }) }
    if (w > 0.45 && (this.bolt -= dt) < 0) { this.bolt = 22 + Math.random() * 34; this.mix.play('thunder', { gain: 0.35 + Math.random() * 0.45, rate: 0.85 + Math.random() * 0.2 }) }
  }
  /** Chooses how hard the score plays, and mutes the world a little when you hang by a thread. */
  private mend(m: Match, you: Fighter | undefined, dt: number) {
    if (this.slow > 0) this.slow -= dt; this.mix.veilTo(this.slow > 0 ? 900 : m.pace < 0.6 ? 1400 : you?.stance === 'dead' ? 2600 : you?.broken ? 7000 : 20000, this.slow > 0 || m.pace < 0.6 ? 0.03 : 0.25)
    this.heat = Math.min(this.heat * Math.exp(-dt / 11), 1.3); let floor = 0; if (you) for (const f of m.f) { if (f.stance === 'dead' || f.team === you.team) continue; const d = this.dist(m, f.p); if (f.kind === 'titan' && d < 60) floor = Math.max(floor, 0.85); else if (d < (f.kind === 'golem' ? 9 : 13)) floor = Math.max(floor, 0.3) } for (const g of m.goals) if (g.kind === 'crown' && g.open && this.dist(m, g.p) < 20) floor = Math.max(floor, 0.5)
    // Judged against how hot the last minute or two have been, so a long brawl does not pin the score at its loudest.
    this.habit += (this.heat - this.habit) * Math.min(dt / 80, 1); const h = Math.max(this.heat / (0.6 + this.habit), floor), was = this.mood; this.playT = was === 'calm' ? Math.min((this.playT > 0 ? -25 : this.playT) + dt, 0) : Math.max(this.playT, 0) + dt; this.cool = h < (was === 'peak' ? 0.5 : this.playT > 110 ? 0.5 : 0.26) ? this.cool + dt : 0
    // The peak is rationed: after a minute or so of it the score draws breath for half a minute, or it would stop meaning anything.
    this.peakT = was === 'peak' ? this.peakT + dt : this.peakT < 0 ? Math.min(this.peakT + dt, 0) : 0
    if (m.phase === 'overtime') this.mood = 'overtime'; else if (m.mode === 'war' && m.clock <= 180 && m.phase === 'play') this.mood = 'surge'; else if (was === 'surge' || was === 'overtime') this.mood = 'calm'; else if (was === 'peak' && this.peakT > 60) { this.mood = 'battle'; this.peakT = -50; this.heat = Math.min(this.heat, 0.5) } else if (h > 0.86 && was !== 'peak' && this.peakT >= 0) this.mood = 'peak'; else if (h > (this.playT < -0.1 ? 0.75 : 0.4) && was === 'calm') this.mood = 'battle'; else if (this.cool > 7) { this.mood = was === 'peak' ? 'battle' : 'calm'; this.cool = 0 }
    if (m.phase === 'over' || this.over) return; const key = INTRO[m.map][1]; this.score.want(this.mood === 'surge' || this.mood === 'overtime' ? key + 'End' : key + m.act, this.mood)
  }
  /** For the debug scene and the meters. */
  get status() { return `${this.score.state} · heat ${this.heat.toFixed(2)} ${this.mood} · ${this.mix.voices} voices` }
}
export type { Act, Mood }
