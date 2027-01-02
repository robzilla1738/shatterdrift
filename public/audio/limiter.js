// Look-ahead limiter on the true peak: every sample is also read at three points between its neighbours, the gain falls before the peak arrives and never lets it past the ceiling.
const TAPS = 12, FIR = [1, 2, 3].map((k) => { const h = []; let s = 0; for (let i = 0; i < TAPS; i++) { const x = i - TAPS / 2 + 1 - k / 4, w = 0.5 + 0.5 * Math.cos(Math.PI * x / (TAPS / 2 + 0.5)), v = (Math.abs(x) < 1e-9 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x)) * w; h.push(v); s += v } return h.map((v) => v / s) })
registerProcessor('limiter', class extends AudioWorkletProcessor {
  constructor(o) { super(); const p = o.processorOptions ?? {}; this.top = 10 ** ((p.top ?? -1.3) / 20); this.n = Math.round(sampleRate * 0.002); this.size = 1024; this.buf = [new Float32Array(1024), new Float32Array(1024)]; this.need = new Float32Array(1024).fill(1); this.at = 0; this.g = 1; this.rel = 1 - Math.exp(-1 / (sampleRate * 0.09)); this.sum = this.n; this.box = new Float32Array(this.n).fill(1); this.bi = 0 }
  process([i], [o]) {
    const L = i[0], R = i[1] ?? i[0], len = o[0].length, M = this.size - 1, A = this.buf[0], B = this.buf[1]; if (!L) { o[0].fill(0); o[1]?.fill(0); return true }
    for (let k = 0; k < len; k++) {
      const a = this.at; A[a & M] = L[k]; B[a & M] = R[k]; const c = a - TAPS / 2
      let pk = Math.max(Math.abs(A[c & M]), Math.abs(B[c & M]))
      if (pk > this.top * 0.5) for (const h of FIR) { let x = 0, y = 0; for (let t = 0; t < TAPS; t++) { const q = (c - TAPS / 2 + 1 + t) & M; x += A[q] * h[t]; y += B[q] * h[t] } pk = Math.max(pk, Math.abs(x), Math.abs(y)) }
      this.need[a & M] = pk > this.top ? this.top / pk : 1
      // The smallest gain anyone in the window asks for, released slowly, then averaged over the window so it never jumps.
      let m = 1; for (let t = 0; t <= this.n; t++) { const v = this.need[(a - t) & M]; if (v < m) m = v }
      this.g = m < this.g ? m : this.g + (m - this.g) * this.rel; this.sum += this.g - this.box[this.bi]; this.box[this.bi] = this.g; this.bi = (this.bi + 1) % this.n
      const d = (a - this.n - TAPS / 2) & M, v = Math.min(this.sum / this.n, 1); o[0][k] = A[d] * v; if (o[1]) o[1][k] = B[d] * v; this.at = a + 1
    }
    if (this.at > 1e9) this.at &= M
    return true
  }
})
