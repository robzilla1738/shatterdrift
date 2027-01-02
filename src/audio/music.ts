import type { Bank } from './bank'
import type { Mixer } from './mix'
export type Mood = 'calm' | 'battle' | 'peak' | 'surge' | 'overtime'
type Line = { src: AudioBufferSourceNode; g: GainNode; song: string; part: number; from: number; to: number; bar: number }
const RANK: Record<string, number> = { calm: 0, battle: 1, peak: 2, surge: 3, overtime: 4 }

/** Walks the score. Parts of a mood follow one another for ever; a change of mood or song waits for the bar line, so nothing is ever cut in mid-breath. */
export class Director {
  private song = ''; private mood = ''; private line: Line | null = null; private next: Line | null = null; private bufs = new Map<string, AudioBuffer | 'coming'>(); private turn = new Map<string, number>(); private old: Line[] = []; private near = new Set<string>(); private cueUntil = 0; private deck: GainNode; /** The score may fall silent for a while in quiet times; `hush` is when it speaks again, `bar` the line on which it may. */ private hush = 0; private bar = 0; private quiet = false
  constructor(private ctx: BaseAudioContext, private bank: Bank, private mix: Mixer) { this.deck = ctx.createGain(); this.deck.connect(mix.bus.music) }
  /** What is playing, for the debug scene. */
  get state() { const l = this.line; return l ? `${l.song}:${this.parts(l.song)[l.part][0]}${l.part} bar ${Math.floor((this.ctx.currentTime - l.from) / l.bar) + 1}` : '-' }
  get now() { return this.mood }
  private parts(s: string) { return this.bank.man.songs[s].parts }
  /** Asks for a song; for a match also a mood. Cheap to call every frame. */
  want(song: string, mood = '') { if (!this.bank.man) return; if (song) song = this.bank.song(song)[0]; if (song === this.song && mood === this.mood) return; if (song !== this.song) this.bank.drop(song); this.song = song; this.mood = mood }
  /** A short written cue (act turns, Crown, Titan, the end) laid over the score on the next bar; the score bows to it. */
  cue(name: string, over = false) { const t = this.ctx.currentTime, l = this.line, at = l && !over ? l.from + Math.ceil((t + 0.05 - l.from) / (l.bar / 4)) * (l.bar / 4) : t + 0.03, n = this.mix.play(name, { delay: at - t - this.bank.man.pre > 0 ? at - t - this.bank.man.pre : 0 }); if (n) { this.cueUntil = at + n; if (over) this.stop(0.5); else { const g = this.deck.gain; g.cancelScheduledValues(t); g.setTargetAtTime(0.3, Math.max(at - 0.05, t), 0.04); g.setTargetAtTime(1, at + n * 0.55, 0.5) } } return n }
  stop(fade = 1) { const t = this.ctx.currentTime; for (const l of [this.line, this.next, ...this.old]) if (l) this.fade(l, t, fade); this.line = this.next = null; this.song = ''; this.hush = this.bar = 0 }
  private fade(l: Line, t: number, len: number) { const g = l.g.gain; g.cancelScheduledValues(0); g.setValueAtTime(1, Math.max(t, this.ctx.currentTime)); g.setTargetAtTime(0, Math.max(t, this.ctx.currentTime), len / 4); try { l.src.stop(t + len * 1.5 + 0.05) } catch { /* over */ } }
  private fetch(song: string, i: number) {
    const k = song + i, b = this.bufs.get(k); if (b) return b === 'coming' ? null : b
    this.bufs.set(k, 'coming'); this.bank.part(song, i).then((a) => { this.bufs.set(k, a); if (this.bufs.size > 5) for (const q of this.bufs.keys()) { if (this.bufs.size <= 5) break; if (q !== k && this.bufs.get(q) !== 'coming' && q !== this.line?.song + '' + this.line?.part && !this.near.has(q)) this.bufs.delete(q) } }, () => this.bufs.delete(k)); return null
  }
  /** The part of a mood that comes after `i`; entering it afresh goes on from where that mood was last left. */
  private after(song: string, mood: string, i: number): number { const p = this.parts(song), all: number[] = []; for (let k = 0; k < p.length; k++) if ((!mood || p[k][0] === mood) && this.bank.has(p[k])) all.push(k); if (!all.length) return 0; if (i >= 0) return all[(all.indexOf(i) + 1) % all.length]; const t = this.turn.get(song + mood) ?? 0; return all[t % all.length] }
  private start(song: string, i: number, at: number, soft: number): Line | null {
    const b = this.fetch(song, i); if (!b) return null; const s = this.bank.man.songs[song], bar = 240 / s.bpm, g = this.ctx.createGain(), src = this.ctx.createBufferSource(), pre = this.bank.man.pre; src.buffer = b; src.connect(g); g.connect(this.deck)
    if (soft > 0) { g.gain.setValueAtTime(0, at - pre); g.gain.linearRampToValueAtTime(1, at - pre + soft) } src.start(at - pre); const l: Line = { src, g, song, part: i, from: at, to: at + s.parts[i][1] * bar, bar }; src.onended = () => { g.disconnect(); this.old = this.old.filter((x) => x !== l) }; return l
  }
  frame() {
    const t = this.ctx.currentTime; if (!this.bank.man || !this.song || !this.bank.man.songs[this.song]) return;
    const l = this.line
    if (l && t >= l.from && this.next && t >= this.next.from - 0.07) { const o = this.line!; this.old.push(o); this.line = this.next; this.next = null; this.mark(this.line); return }
    if (!l) { if (t < this.cueUntil - 1.5 || (this.mood === 'calm' && t < this.hush)) return; const i = this.after(this.song, this.mood, -1); this.line = this.start(this.song, i, Math.max(t + 0.15, this.bar), !this.mood ? 1.2 : this.mood === 'calm' ? 2.5 : 0); if (this.line) this.mark(this.line); return }
    const right = l.song === this.song && (!this.mood || this.parts(l.song)[l.part][0] === this.mood), go = right ? this.after(l.song, this.mood, l.part) : this.after(this.song, this.mood, -1); this.near.clear(); this.near.add(this.song + go)
    if (this.next) { const n = this.next, m = this.parts(n.song)[n.part][0]; if (right || (n.song === this.song && (!this.mood || m === this.mood))) return; if (n.from - t > 0.4) { n.src.stop(); n.g.disconnect(); this.next = null; l.g.gain.cancelScheduledValues(t); l.g.gain.setValueAtTime(1, t) } else return }
    // After a quiet section, every other time, the land is left to speak for itself.
    if (right && this.mood === 'calm' && this.quiet && l.to - t < 1.4) { const g = l.g.gain; g.setValueAtTime(1, l.to); g.setTargetAtTime(0, l.to, l.bar / 3); this.old.push(l); this.line = null; this.bar = l.to; this.hush = l.to + 16 + Math.random() * 12; this.quiet = false; return }
    if (right) { if (l.to - t > 6) return; if (!this.fetch(this.song, go) || l.to - t > 1.2) return
      if (l.to - t < 0.1) { this.hop(l, this.song, go, 1, false); return } const n = this.start(this.song, go, l.to, 0); if (n) { this.next = n; const g = l.g.gain; if (go === l.part + 1 && !this.parts(l.song)[go][6]) { g.setValueAtTime(1, l.to - 0.06); g.linearRampToValueAtTime(0, l.to - 0.03) } else { g.setValueAtTime(1, l.to); g.setTargetAtTime(0, l.to, l.bar / 7) } } return }
    if (!this.fetch(this.song, go)) return; const up = l.song === this.song && RANK[this.mood] > RANK[this.parts(l.song)[l.part][0]]; this.hop(l, this.song, go, up ? 1 : l.song === this.song ? 4 : 2, up)
  }
  /** This part has had its turn: next time the mood goes on with the one after it. */
  private mark(l: Line) { const p = this.parts(l.song), m = this.mood ? p[l.part][0] : '', all = p.filter((q) => (!m || q[0] === m) && this.bank.has(q)).length; this.turn.set(l.song + m, (p.slice(0, l.part).filter((q) => (!m || q[0] === m) && this.bank.has(q)).length + 1) % all); if (m === 'calm') this.quiet = !this.quiet }
  /** Changes over at the next line of `bars` bars: a rise lands on the beat at full strength, a fall melts over two bars. */
  private hop(l: Line, song: string, i: number, bars: number, up: boolean) {
    const t = this.ctx.currentTime, step = l.bar * bars, at = Math.min(l.from + Math.ceil((t + 0.18 - l.from) / step) * step, Math.max(l.to, t + 0.18)); if (at - t > 2.5) return
    const n = this.start(song, i, at, up ? 0 : l.bar); if (!n) return; this.next = n; const g = l.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(1, t); g.setValueAtTime(1, at - 0.05); g.setTargetAtTime(0, at - 0.05, up ? l.bar / 6 : l.bar / 2.2); l.src.stop(at + l.bar * 2.5)
  }
}
