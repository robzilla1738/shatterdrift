// What may be said in the middle of a fight, and when. One thing at a time; the weightier goes first; old news is let go unsaid.
/** 4 turns of the match, 3 your own deeds, 2 goals, 1 the rest. */
export type Rank = 1 | 2 | 3 | 4
export type Word = { /** Words of one group replace each other. */ key: string; rank: Rank; life: number; html: string; cls: string; hue: string; /** Set by the queue. */ at?: number }
/** Seconds a word may wait for its turn before it is no longer news. */
const STALE = [0, 2.5, 5, 3.5, 14]
export class Herald {
  now: Word | null = null; /** Seconds the present word has been up. */ t = 0; private clock = 0; readonly wait: Word[] = []
  put(w: Word) {
    w.at = this.clock; const same = this.wait.findIndex((q) => q.key === w.key); if (same >= 0) this.wait.splice(same, 1)
    if (this.now && this.now.key === w.key) { this.now = null }
    // A greater thing does not wait for a lesser one, once that has been read.
    if (!this.now || (w.rank > this.now.rank && this.t > 0.5)) { this.now = w; this.t = 0; return }
    this.wait.push(w); this.wait.sort((a, b) => b.rank - a.rank || a.at! - b.at!); if (this.wait.length > 4) this.wait.length = 4
  }
  /** How long the present word stays: less when others stand behind it. */
  get due() { return this.now ? this.wait.length ? Math.max(1.1, this.now.life * 0.66) : this.now.life : 0 }
  step(dt: number) {
    this.clock += dt; this.t += dt; for (let i = this.wait.length - 1; i >= 0; i--) if (this.clock - this.wait[i].at! > STALE[this.wait[i].rank]) this.wait.splice(i, 1)
    const up = this.wait[0]; if (this.now && (this.t >= this.due || (up && up.rank > this.now.rank && this.t > 0.5))) this.now = null
    if (!this.now && up) { this.now = this.wait.shift()!; this.t = 0 }
  }
  clear() { this.now = null; this.wait.length = 0; this.t = 0 }
}
