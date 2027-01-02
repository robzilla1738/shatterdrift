// Whole matches through the real sound engine, for tools/audio/measure.mjs: on the true maps, with the true head-up view, either rendered offline or only listened in on.
import type { Ev, Hero, MapId, Match } from '../core/types'
import { createMatch, flatMap, tickMatch, type Sim } from '../sim'
import { MAPS } from '../world/maps'
import { UI } from '../ui/ui'
import { chooseRelic } from '../sim'
import { Sound } from './index'
export type Ask = { map: MapId; hero: Hero; seed: number; size?: 2 | 3; tier?: 0 | 1 | 2; /** seconds passed over before listening, and how long to listen (0: to the end) */ skip?: number; secs?: number; /** set the clock */ clock?: number; format?: 'webm' | 'mp3'; /** only listen in: no sound is made, a match takes a minute */ dry?: boolean; flat?: boolean; /** hand over each stretch of seven channels (master left and right, music, effects, voice, air, interface) as 16-bit */ post?: string }
/** What happened: [second, what, name, number, number]. `play` carries level and delay, `hold` level; `gap full quiet none` are sounds that were asked for and not heard. */
export type Entry = [number, string, string, number, number]
/** The camera the fight is heard from: behind the player, looking the way they look. */
export const eyeOf = (m: Match) => { const f = m.f[m.you], x = -Math.sin(f.yaw), z = -Math.cos(f.yaw); return { p: { x: f.p.x - x * 7, y: f.p.y + 3.4, z: f.p.z - z * 7 }, d: { x, y: -0.2, z } } }
const R = 48000, TAP = `registerProcessor('tap', class extends AudioWorkletProcessor { constructor() { super(); this.b = new Int16Array(7 * 24000); this.n = 0; this.port.onmessage = () => { this.port.postMessage(this.b.slice(0, this.n)); this.n = 0; this.port.postMessage('end') } }
process(I) { for (let i = 0; i < 128; i++) { const at = (k, c) => I[k][c] ? I[k][c][i] : I[k][0] ? I[k][0][i] : 0, w = (x) => { this.b[this.n++] = Math.max(-32768, Math.min(32767, Math.round(x * 32767))) }; w(at(0, 0)); w(at(0, 1)); for (let k = 1; k < 6; k++) w((at(k, 0) + at(k, 1)) / 2) } if (this.n >= this.b.length - 1000) { this.port.postMessage(this.b.slice(0, this.n)); this.n = 0 } return true } })`
/** A context that makes no sound: nodes that only remember they were made, and a clock set by hand. */
function ghost() {
  const real = new OfflineAudioContext(2, 128, R), param = () => { const p: any = { value: 0 }; for (const k of ['setTargetAtTime', 'setValueAtTime', 'linearRampToValueAtTime', 'cancelScheduledValues']) p[k] = () => p; return p }
  const c: any = { currentTime: 0, sampleRate: R, destination: {}, audioWorklet: { addModule: () => Promise.reject(Error('none')) }, decodeAudioData: (b: ArrayBuffer) => real.decodeAudioData(b), createBuffer: (a: number, b: number, d: number) => real.createBuffer(a, b, d), ends: [] as { at: number; f: () => void }[] }
  const node = () => { const n: any = { connect: (x: unknown) => x, disconnect() {} }; for (const k of ['gain', 'pan', 'frequency', 'Q', 'threshold', 'ratio', 'knee', 'attack', 'release', 'playbackRate']) n[k] = param(); n.start = (at = c.currentTime) => { if (!n.loop) c.ends.push(n.end = { at: at + (n.buffer?.duration ?? 0), f: () => n.onended?.() }) }; n.stop = (at = c.currentTime) => { if (n.end) n.end.at = Math.min(n.end.at, at); else c.ends.push(n.end = { at, f: () => n.onended?.() }) }; return n }
  for (const k of ['Gain', 'DynamicsCompressor', 'BiquadFilter', 'Convolver', 'WaveShaper', 'BufferSource', 'StereoPanner']) c['create' + k] = node
  c.go = (t: number) => { c.currentTime = t; const due = c.ends.filter((e: any) => e.at <= t); if (due.length) { c.ends = c.ends.filter((e: any) => e.at > t); for (const e of due) e.f() } }; return c as BaseAudioContext & { go(t: number): void }
}
export async function meter(host: HTMLElement, o: Ask) {
  let die = (o.seed * 7919) | 0; const luck = Math.random; Math.random = () => { die = (die + 0x6d2b79f5) | 0; let t = Math.imul(die ^ (die >>> 15), die | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  const map = o.flat ? { ...flatMap(), id: o.map } : await MAPS[o.map].data(), m = createMatch({ mode: 'war', map, size: o.size ?? (o.map === 'hollow' ? 2 : 3), seed: o.seed, hero: o.hero, tier: o.tier ?? 2, auto: true }) as Sim
  for (let i = 0; i < (o.skip ?? 0) * 60; i++) tickMatch(m); if (o.clock) m.clock = o.clock
  const secs = o.secs || Math.max(60, 1800 - (o.skip ?? 0) + 110), G = o.dry ? ghost() : null, c = G ?? new OfflineAudioContext(1, Math.round(secs * R), R), log: Entry[] = [], e = new Sound({ ctx: c, format: o.format }); let n = 0, most = 0, t = 0, said = 0
  const write = (what: string, name: string, a = 0, b = 0) => { log.push([+t.toFixed(3), what, name, +a.toFixed(4), +b.toFixed(4)]) }; e.mix.spy = (what, name, a, b, mine) => { said++; write(what, mine ? name + '*' : name, a, b) }
  // Which events made no sound at all.
  const mute: Record<string, [number, number]> = {}, inner = (e as any).event.bind(e); (e as any).event = (m: Match, x: Ev) => { const was = said; inner(m, x); const k = x.k + ('what' in x && x.k === 'match' ? '.' + x.what : 'kind' in x ? '.' + x.kind : x.k === 'cast' || x.k === 'fire' ? `.${m.f[x.who]?.kind}.${x.what}` : x.k === 'hit' ? '.' + x.el : ''), q = (mute[k] ??= [0, 0]); q[0]++; if (said === was) q[1]++; if (x.k === 'match') write('event', x.what, x.x, x.team); else if (x.k === 'ko') write('ko', x.how, x.who, x.other); else if (x.k === 'hit' && (x.who === m.you || x.other === m.you)) write('blow', x.el, x.mag, x.who === m.you ? 1 : 0) }
  let end: Promise<void> = Promise.resolve(), sent = 0, tap: AudioWorkletNode | null = null; const posts: Promise<unknown>[] = []
  if (!G) {
    await (c as OfflineAudioContext).audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' }))); tap = new AudioWorkletNode(c, 'tap', { numberOfInputs: 6, outputChannelCount: [1] }); tap.connect(c.destination)
    end = new Promise((ok) => { let q = Promise.resolve(); tap!.port.onmessage = (x) => { if (x.data === 'end') { void q.then(ok); return } const b = x.data as Int16Array<ArrayBuffer>; sent += b.length / 7; q = q.then(async () => { await fetch(o.post!, { method: 'POST', body: b }) }) } })
    const g = c.createGain(); g.connect(tap, 0, 0); await e.load(g); e.mix.ducks.music.node.connect(tap, 0, 1); e.mix.ducks.fx.node.connect(tap, 0, 2); e.mix.ducks.own.node.connect(tap, 0, 2); e.mix.bus.voice.connect(tap, 0, 3); e.mix.ducks.amb.node.connect(tap, 0, 4); e.mix.bus.ui.connect(tap, 0, 5)
  } else await e.load()
  await e.prepare(o.map, m.f.map((f) => f.kind)); const ui = new UI(host), seen = { project: () => ({ x: 400, y: 300, front: true }), yaw: 0, fov: 58, sees: () => true, cost: () => 0, spread: 0, fps: 60 }; ui.map(map); ui.begin(); ui.show('hud', { match: m }); ui.on('cue', (q) => { write('cue', q.cue); e.ui(q.cue, q.x) }); ui.on('relic', (r) => chooseRelic(m, m.you, r.i))
  const idle = async () => { for (let k = 0; k < 2 || (e.bank.busy && k < 4000); k++) await new Promise((r) => setTimeout(r, k < 2 ? 0 : 5)) }
  let was = '', mood = ''; const tick = async () => {
    t = c.currentTime; tickMatch(m); ui.hear(m); e.hear(m, eyeOf(m), 1 / 60); ui.hud(m, seen as never, 1 / 60); const s = e.score.state.replace(/ bar.*/, ''); if (s !== was) { write('part', s); was = s } const q = (e as any).mood; if (q !== mood) { write('mood', q, (e as any).heat); mood = q } const v = e.mix.voices; if (n % 6 === 0) write('voices', '', v); most = Math.max(most, v); for (const k in e.mix.ducks) { const d = e.mix.ducks[k as 'music']; if (n % 6 === 0 && d.now > 0.5) write('duck', k, d.now) } n++; if (e.bank.busy || (G && n % 60 === 0)) await idle()
  }
  if (G) { for (; n / 60 < secs;) { G.go(n / 60); await tick(); if (m.phase === 'over' && (m.rules as any).over > 16) break } }
  else { const O = c as OfflineAudioContext, go = () => { const at = Math.ceil((n + 1) / 60 * R / 128) * 128 / R; if (at < secs - 0.01) void O.suspend(at).then(async () => { await tick(); go(); void O.resume() }) }; await tick(); await idle(); go(); await O.startRendering(); tap!.port.postMessage(0); await end; await Promise.all(posts) }
  Math.random = luck; ui.dispose(); return { frames: sent, most, secs: n / 60, score: m.score, phase: m.phase, mute, log }
}
