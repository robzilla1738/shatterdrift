import type { V3 } from '../core/types'
import type { Bank } from './bank'
import { CUES, type Cue } from './cues'
/** `own` is the player's own share of the effects: it stands clear of the presses that push the others back. */
export type Bus = 'music' | 'fx' | 'own' | 'voice' | 'amb' | 'ui'
export type Volumes = { master: number; music: number; sfx: number; voice: number; ambient: number; ui: number; mute?: boolean }
/** Where the camera is and which way it looks. */
export type Eye = { p: V3; d: V3 }
export type Play = { p?: V3 | null; gain?: number; rate?: number; delay?: number; prio?: number; bus?: Bus; send?: number; /** the player's own doing */ mine?: boolean }
export const db = (x: number) => 10 ** (x / 20)
const clamp = (x: number, a: number, b: number) => x < a ? a : x > b ? b : x
/** Levels of the buses at the standard volume settings, in dB. Tuned by tools/audio/measure.mjs. */
export const LEVEL: Record<Bus, number> = { music: -1, fx: -7, own: -5.5, voice: -1.5, amb: -1, ui: -2 }, MASTER = 0
/** What the glue compressor adds on its own account is taken off again here. */
const AFTER = -2.4
const STANDARD: Volumes = { master: 0.9, music: 0.7, sfx: 0.9, voice: 0.9, ambient: 0.8, ui: 0.7 }
const MOST = 34, /** No sound starts again within this many seconds: two at once only comb each other. */ TWIN = 0.041
type Voice = { src: AudioBufferSourceNode; g: GainNode; lp: BiquadFilterNode | null; pan: StereoPannerNode | null; wet: GainNode | null; name: string; cue: Cue; score: number; at: number; end: number; level: number; key: number; seen: number }
type Duck = { node: GainNode; depth: number; hold: number; rel: number; now: number; sent: number }

/** The desk: buses, room, glue and limiter, and everyone speaking through them. */
export class Mixer {
  readonly bus = {} as Record<Bus, GainNode>; readonly out: GainNode; readonly tap: GainNode
  /** Filters the score: closes in slow motion and when you are nearly broken. */
  readonly veil: BiquadFilterNode; private talk: BiquadFilterNode; private room: ConvolverNode; private wet: GainNode; readonly ducks: Record<'music' | 'fx' | 'own' | 'amb', Duck>
  private live: Voice[] = []; private loops = new Map<number, Voice>(); private last = new Map<string, number>(); private frameNo = 0; private ear = { x: 0, y: 0, z: 0 }; private rx = 1; private rz = 0; private fx = 0; private fz = 1; private at = { g: 1, pan: 0, hz: 20000, d: 0, up: 0 }; private veilHz = 20000
  /** Told of every sound asked for and what became of it; for the meters. */
  spy: ((what: 'play' | 'hold' | 'gap' | 'twin' | 'full' | 'quiet' | 'none' | 'drop', name: string, level: number, more: number, mine?: boolean) => void) | null = null
  /** Pitch of the world: below 1 while time runs slow. */
  pace = 1
  constructor(readonly ctx: BaseAudioContext, private bank: Bank) {
    const c = ctx, gain = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g }
    this.out = gain(); this.tap = gain(db(AFTER)); const glue = c.createDynamicsCompressor(); glue.threshold.value = -20; glue.ratio.value = 2; glue.knee.value = 12; glue.attack.value = 0.02; glue.release.value = 0.22
    const shade = (type: BiquadFilterType, hz: number, by: number) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = hz; f.gain.value = by; return f }
    // The master's tilt, set against a reference balance: a little more floor, a little less glare.
    const floor = shade('lowshelf', 140, 1.5), glare = shade('highshelf', 6500, -3); this.out.connect(floor); floor.connect(glare); glare.connect(glue); glue.connect(this.tap)
    const duck = (to: AudioNode): Duck => { const node = gain(); node.connect(to); return { node, depth: 0, hold: 0, rel: 0.3, now: 0, sent: 0 } }
    this.ducks = { music: duck(this.out), fx: duck(this.out), own: duck(this.out), amb: duck(this.out) }
    this.veil = c.createBiquadFilter(); this.veil.type = 'lowpass'; this.veil.frequency.value = 20000; this.veil.Q.value = 0.5; this.talk = c.createBiquadFilter(); this.talk.type = 'peaking'; this.talk.frequency.value = 2200; this.talk.Q.value = 0.7; this.veil.connect(this.talk); this.talk.connect(this.ducks.music.node)
    for (const b of ['music', 'fx', 'own', 'voice', 'amb', 'ui'] as Bus[]) this.bus[b] = gain()
    this.bus.music.connect(this.veil); 
    // The crowd: thirty strangers' blows are held together and a little darker, so yours are the ones that bite. (7.6 dB is what the compressor adds of itself.)
    const air = shade('highshelf', 5500, -5), mine = shade('highshelf', 6500, -2.5), crowd = c.createDynamicsCompressor(), even = gain(db(-7.6)); crowd.threshold.value = -26; crowd.ratio.value = 2.5; crowd.knee.value = 10; crowd.attack.value = 0.03; crowd.release.value = 0.25; this.bus.fx.connect(air); air.connect(crowd); crowd.connect(even); even.connect(this.ducks.fx.node)
    this.bus.own.connect(mine); mine.connect(this.ducks.own.node); this.bus.amb.connect(this.ducks.amb.node); this.bus.voice.connect(this.out); this.bus.ui.connect(this.out)
    this.room = c.createConvolver(); this.room.normalize = false; this.wet = gain(0.5); this.wet.connect(this.room); const dusk = shade('highshelf', 5000, -5); this.room.connect(dusk); dusk.connect(this.ducks.fx.node); this.setVolumes(STANDARD)
  }
  /** Puts the limiter on the end; without worklets a soft clipper stands in. */
  async finish(base: string, to: AudioNode = this.ctx.destination) {
    const c = this.ctx; try { await c.audioWorklet.addModule(base + 'limiter.js'); const l = new AudioWorkletNode(c, 'limiter', { outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit', processorOptions: { top: -1.3 } }); this.tap.connect(l); l.connect(to) }
    catch { const l = c.createDynamicsCompressor(), s = c.createWaveShaper(); l.threshold.value = -4; l.ratio.value = 20; l.knee.value = 2; l.attack.value = 0.001; l.release.value = 0.1; s.curve = Float32Array.from({ length: 1025 }, (_, i) => 0.84 * Math.tanh((i / 512 - 1) / 0.84)); s.oversample = '4x'; this.tap.connect(l); l.connect(s); s.connect(to) }
  }
  setVolumes(v: Partial<Volumes>) {
    const t = this.ctx.currentTime, k = (x: number | undefined, s: number, d: number) => (x === undefined ? 1 : (x / s) ** 1.6) * db(d), set = (g: GainNode, x: number) => g.gain.setTargetAtTime(x, t, 0.04)
    if (v.master !== undefined || v.mute !== undefined) set(this.out, v.mute ? 0 : k(v.master ?? STANDARD.master, STANDARD.master, MASTER))
    for (const [b, n] of [['music', 'music'], ['fx', 'sfx'], ['own', 'sfx'], ['voice', 'voice'], ['amb', 'ambient'], ['ui', 'ui']] as const) if (v[n] !== undefined) set(this.bus[b], k(v[n], STANDARD[n], LEVEL[b]))
  }
  /** The sound of a place, made from noise: first echoes off its walls, then a tail that darkens as it dies. */
  place(kind: 'crest' | 'hollow' | 'range') {
    const c = this.ctx, sr = c.sampleRate, [len, t60, echo, bright, lvl] = kind === 'hollow' ? [3.2, 2.9, [[0.043, 0.5], [0.081, 0.38], [0.127, 0.42], [0.196, 0.3], [0.31, 0.26], [0.47, 0.16]], 0.34, 0.95] as const : [2, 1.5, [[0.031, 0.3], [0.074, 0.22], [0.16, 0.2], [0.29, 0.13]], 0.5, 0.7] as const
    const n = Math.round(len * sr), b = c.createBuffer(2, n, sr)
    for (let ch = 0; ch < 2; ch++) {
      const x = b.getChannelData(ch); let s = (ch ? 0x9e3779b9 : 0x7f4a7c15) | 0, y = 0, z = 0, e = 0
      for (let i = 0; i < n; i++) { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; const t = i / sr, k = bright * Math.exp(-t * 1.5) + 0.03; y += (s / 2147483648 - y) * k; z += (y - z) * 0.01; const v = (y - z) * Math.exp(-6.9 * t / t60) * Math.min(1, t / 0.05) * 0.11; x[i] = v; e += v * v }
      for (const [t, g] of echo) { const at = Math.round((t * (ch ? 1.07 : 1)) * sr); for (let i = 0; i < 60; i++) x[at + i] += g * 0.35 * Math.exp(-i / 14) * (i % 2 ? -0.3 : 1) * (ch === (Math.round(t * 1000) & 1) ? 1 : 0.6); e += g * g * 0.5 }
      const k = lvl / Math.sqrt(e); for (let i = 0; i < n; i++) x[i] *= k
    }
    this.room.buffer = b
  }
  /** Moves the ears: most of the way from the camera to you, facing with the camera. */
  hearFrom(eye: Eye, you: V3 | null) {
    const k = you ? 0.55 : 0, e = this.ear; e.x = eye.p.x + ((you?.x ?? 0) - eye.p.x) * k; e.y = eye.p.y + ((you ? you.y + 1.4 : 0) - eye.p.y) * k; e.z = eye.p.z + ((you?.z ?? 0) - eye.p.z) * k
    const l = Math.hypot(eye.d.x, eye.d.z) || 1; this.fx = eye.d.x / l; this.fz = eye.d.z / l; this.rx = -this.fz; this.rz = this.fx
  }
  /** How a thing at `p` sounds from here: level, side, and how much of its brightness the air has eaten. What lies below is duller still; what is overhead rings more in the room (`up`). */
  private locate(p: V3, near: number, far: number) {
    const x = p.x - this.ear.x, y = p.y - this.ear.y, z = p.z - this.ear.z, d = Math.sqrt(x * x + y * y + z * z), a = this.at, front = d > 0.01 ? (x * this.fx + z * this.fz) / d : 1, back = front < 0 ? -front : 0
    a.d = d; a.g = d <= near ? 1 : d >= far ? 0 : (near / (near + 0.9 * (d - near))) * (1 - ((d - near) / (far - near)) ** 2); a.g *= 1 - 0.18 * back
    a.pan = d > 0.01 ? clamp((x * this.rx + z * this.rz) / d, -1, 1) * 0.82 * Math.min(1, d / 5) : 0; a.hz = clamp(21000 * Math.exp(-Math.max(d - near, 0) / 38) * (1 - 0.35 * back), 700, 20000); if (y < -5) a.hz *= 0.72; a.up = clamp(y / 20, 0, 1); return a
  }
  play(name: string, o: Play = {}): number {
    const cue = CUES(name), c = this.ctx, now = c.currentTime, at = now + (o.delay ?? 0), was = this.last.get(name)
    let level = (o.gain ?? 1) * db(cue.gain), pan = 0, hz = 20000, d = 0, up = 0; if (o.p) { const a = this.locate(o.p, cue.near, cue.far); level *= a.g; pan = a.pan; hz = a.hz; d = a.d; up = a.up } if (level < 0.008) { this.spy?.('quiet', name, level, d); return 0 }
    // The same sound twice at once is one sound: the nearer of the two sets its level and place.
    if (was !== undefined && Math.abs(at - was) < Math.max(cue.gap, TWIN)) { if (Math.abs(at - was) < TWIN) for (const v of this.live) if (v.name === name && v.at === was && level > v.level) { v.g.gain.setTargetAtTime(level, now, 0.003); v.pan?.pan.setTargetAtTime(pan, now, 0.003); v.lp?.frequency.setTargetAtTime(hz, now, 0.003); v.level = level; this.spy?.('twin', name, level, 0, o.mine) } this.spy?.('gap', name, level, 0, o.mine); return 0 }
    const buf = this.bank.take(name); if (!buf) { this.spy?.('none', name, level, d, o.mine); return 0 }
    const score = (o.prio ?? 0) + cue.prio + 2 * Math.log10(level + 1e-3); let same = 0, oldest: Voice | null = null, least: Voice | null = null
    for (const v of this.live) { if (v.end < now) continue; if (v.name === name) { same++; if (!oldest || v.end < oldest.end) oldest = v } if (!least || v.score < least.score) least = v }
    if (same >= cue.most) this.cut(oldest!); else if (this.live.length >= MOST) { if (!least || least.score > score) { this.spy?.('full', name, level, d); return 0 } this.cut(least) }
    this.last.set(name, at); this.spy?.('play', name, level, o.delay ?? 0, o.mine); const v = this.wire(buf, name, cue, o.bus ?? (o.mine && cue.bus === 'fx' ? 'own' : cue.bus), level * (1 + (Math.random() - 0.5) * cue.sway * 2), pan, hz, o.p ? (o.send ?? cue.send) * (0.6 + Math.min(d / 40, 1) + up * 0.5) : o.send ?? cue.send, !!o.p)
    v.src.playbackRate.value = (o.rate ?? 1) * (1 + (Math.random() - 0.5) * cue.sway) * (cue.bus === 'fx' ? 0.7 + 0.3 * this.pace : 1); v.score = score; v.at = at; v.end = at + buf.duration / v.src.playbackRate.value; v.src.start(at); this.live.push(v); v.src.onended = () => this.free(v); return buf.duration
  }
  private wire(buf: AudioBuffer, name: string, cue: Cue, bus: Bus, level: number, pan: number, hz: number, send: number, placed: boolean): Voice {
    const c = this.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; g.gain.value = level; let end: AudioNode = src, lp: BiquadFilterNode | null = null, sp: StereoPannerNode | null = null, wet: GainNode | null = null
    if (placed) { lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.4; lp.frequency.value = hz; end.connect(lp); end = lp } end.connect(g); end = g
    if (placed) { sp = c.createStereoPanner(); sp.pan.value = pan; g.connect(sp); end = sp } end.connect(this.bus[bus]); if (send > 0.01) { wet = c.createGain(); wet.gain.value = send; end.connect(wet); wet.connect(this.wet) }
    return { src, g, lp, pan: sp, wet, name, cue, score: 0, at: 0, end: Infinity, level, key: 0, seen: 0 }
  }
  private free(v: Voice) { const i = this.live.indexOf(v); if (i >= 0) { this.live[i] = this.live[this.live.length - 1]; this.live.pop() } v.src.disconnect(); v.lp?.disconnect(); v.g.disconnect(); v.pan?.disconnect(); v.wet?.disconnect() }
  private cut(v: Voice) { const t = this.ctx.currentTime; v.g.gain.setTargetAtTime(0, t, 0.006); v.end = 0; try { v.src.stop(t + 0.04) } catch { /* already over */ } }
  /** A sound that goes on for as long as this is called every frame; when the calls stop it fades. */
  hold(key: number, name: string, p: V3 | null, gain = 1, rate = 1, fade = 0.12) {
    let v = this.loops.get(key); const cue = CUES(name), t = this.ctx.currentTime, a = p ? this.locate(p, cue.near, cue.far) : null, level = gain * db(cue.gain) * (a ? a.g : 1)
    if (!v || v.name !== name) { if (level < 0.01 || this.loops.size > 22) return; if (v) this.loosen(v, key); const buf = this.bank.take(name); if (!buf) { this.spy?.('none', name, level, 0); return } this.spy?.('hold', name, level, 0); v = this.wire(buf, name, cue, cue.bus, 0, a?.pan ?? 0, a?.hz ?? 20000, cue.send, !!a); const e = this.bank.man.loop; v.src.loop = true; v.src.loopStart = e; v.src.loopEnd = e + (this.bank.round(name) || buf.duration - 2 * e); v.src.start(t, e + Math.random() * (v.src.loopEnd - e)); v.level = -1; this.loops.set(key, v) }
    v.seen = this.frameNo; if (Math.abs(level - v.level) > 0.01) { v.level = level; v.g.gain.setTargetAtTime(level, t, fade) }
    if (a) { v.pan!.pan.setTargetAtTime(a.pan, t, 0.05); v.lp!.frequency.setTargetAtTime(a.hz, t, 0.08) } if (Math.abs(v.src.playbackRate.value - rate) > 0.01) v.src.playbackRate.setTargetAtTime(rate, t, 0.08)
  }
  private loosen(v: Voice, key: number) { const t = this.ctx.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, 0.14); v.src.stop(t + 0.8); v.src.onended = () => this.free(v); this.loops.delete(key) }
  /** Presses a bus down by `depth` dB for `hold` seconds, then lets it rise. The deepest press wins. */
  duck(b: 'music' | 'fx' | 'own' | 'amb', depth: number, hold: number, rel = 0.35) { const d = this.ducks[b]; if (depth >= d.depth - 0.5) { d.depth = Math.max(depth, d.hold > 0 ? d.depth : depth); d.hold = Math.max(hold, d.hold); d.rel = rel } }
  /** Someone is speaking: the score steps back where words live. */
  speak(seconds: number, depth = 5) { this.duck('music', depth, seconds, 0.5); this.duck('fx', depth * 0.8, seconds, 0.3); this.duck('own', depth * 0.4, seconds, 0.3); this.duck('amb', 4, seconds, 0.5); const t = this.ctx.currentTime, q = this.talk.gain; q.cancelScheduledValues(t); q.setTargetAtTime(-4.5, t, 0.06); q.setTargetAtTime(0, t + seconds, 0.25) }
  veilTo(hz: number, tau = 0.08) { if (Math.abs(Math.log(hz / this.veilHz)) < 0.05) return; this.veilHz = hz; this.veil.frequency.setTargetAtTime(hz, this.ctx.currentTime, tau) }
  frame(dt: number) {
    const t = this.ctx.currentTime
    for (const k in this.ducks) { const d = this.ducks[k as 'music']; if (d.hold > 0) { d.hold -= dt; d.now = d.depth } else { d.now *= Math.exp(-dt / d.rel); d.depth = d.now; if (d.now < 0.05) d.now = d.depth = 0 } if (Math.abs(d.now - d.sent) > 0.2 || (d.now === 0 && d.sent !== 0)) { d.node.gain.setTargetAtTime(db(-d.now), t, d.now > d.sent ? 0.012 : 0.05); d.sent = d.now } }
    for (const [k, v] of this.loops) if (v.seen < this.frameNo) this.loosen(v, k); this.frameNo++
  }
  /** Ends every sound of the world (leaving a match). */
  hush() { for (const v of this.live) if (v.cue.bus !== 'ui') this.cut(v); for (const [k, v] of this.loops) this.loosen(v, k) }
  get voices() { return this.live.length + this.loops.size }
}
