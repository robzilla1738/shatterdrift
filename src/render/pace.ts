// How large the 3D picture may be: looks at real frame times and finds the size this machine can carry. It jumps straight to the right place, asks for more only now and then, and waits twice as long after every refusal, so it cannot swing to and fro.
const WIN = 0.55
export class Pace {
  /** Size of the picture against the canvas. */ scale = 1
  /** Typical frame of late, ms. */ ms = 16
  /** Seconds spent too slow although a smaller picture does not help or is not allowed: time for a lower level. */ stuck = 0
  private t: number[] = []; private sum = 0; private wait = 0; private good = 0; private hold = 5; private from: { ms: number; scale: number } | null = null; private tried = 0; private vain = false; /** What the screen itself seems to allow, ms: a 30 Hz screen is not a slow machine. */ private goal = 16.7
  constructor(private top = 1, private floor = 0.5) { this.scale = top }
  /** New limits, as when the level changes. */
  limits(top: number, floor: number) { this.top = top; this.floor = floor; this.scale = top; this.forget(); this.hold = 5; this.vain = false; this.tried = 0 }
  /** What was measured so far counts no more (loading, a menu, a hidden tab). */
  forget() { this.t.length = 0; this.sum = 0; this.wait = 0.5; this.good = 0; this.stuck = 0; this.from = null }
  /** The screen or the browser holds the rate down, not the picture: take this rate as the best there is. */
  accept() { this.goal = Math.max(this.goal, this.ms); this.stuck = 0; this.vain = false }
  /** One frame of `dt` seconds. True when the size changed. */
  frame(dt: number): boolean {
    if (dt > 0.3) { this.t.length = 0; this.sum = 0; return false } // a hitch or a hidden tab says nothing of the picture
    if (this.wait > 0) { this.wait -= dt; return false }
    this.t.push(dt * 1000); this.sum += dt; if (this.sum < WIN || this.t.length < 8) return false
    // neither one long frame nor a few short ones may decide: the middle half
    const a = this.t.sort((x, y) => x - y), n = a.length; let s = 0, k = 0; for (let i = n >> 2; i < n - (n >> 2); i++) { s += a[i]; k++ } const ms = s / k, span = this.sum; this.ms = ms; this.t = []; this.sum = 0
    const slow = ms > this.goal * 1.17, was = this.from, old = this.scale; this.from = null; this.tried += span
    if (was && was.scale > old) { // the picture was just made smaller: did it help?
      if (ms > was.ms * 0.955) { this.scale = Math.min(was.scale, this.top); this.vain = true; this.stuck += span; this.wait = 0.3; return true }
    } else if (was && slow) { this.scale = was.scale; this.hold = Math.min(600, this.hold * 2); this.tried = 0; this.wait = 0.3; return true } // it was made larger and cannot be carried
    if (slow) {
      this.good = 0; if (this.vain || old <= this.floor + 1e-3) { this.stuck += span; return false }
      this.from = { ms, scale: old }; this.scale = Math.max(this.floor, Math.min(old - 0.06, old * Math.max(0.6, Math.sqrt((this.goal * 0.97) / ms)))); this.wait = 0.2; return true
    }
    this.stuck = Math.max(0, this.stuck - span * 2); if (ms < this.goal * 1.06) this.good += span; else this.good = 0
    if (this.good > this.hold && this.tried > this.hold && old < this.top) { this.from = { ms, scale: old }; this.scale = Math.min(this.top, old + 0.07); this.good = 0; this.wait = 0.2; return true }
    return false
  }
}
