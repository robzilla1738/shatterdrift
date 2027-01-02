// Runs the Blood mixer on the audio thread. Also loaded by the page, for browsers without worklets.
class BloodMixer {
  constructor(bytes, rate) {
    const e = this.e = new WebAssembly.Instance(new WebAssembly.Module(bytes), {}).exports;
    if (e.__wasm_call_ctors) e.__wasm_call_ctors();
    this.h = e.vm_audio_open(rate); this.p = e.blood_alloc(1024, 16) >>> 0; this.o = e.blood_alloc(32768, 16) >>> 0; this.s = new Float32Array(0);
    // The browser builds a faster way into a function on its thousandth call, which takes a tenth of a block: get that over with in silence.
    for (let k = 0; k < 1100; k++) e.vm_audio(this.h, this.o, 0);
  }
  take(m) {
    const e = this.e; new Float32Array(e.memory.buffer, this.p, 256).set(m); e.vm_listen(this.h, this.p, 256);
  }
  render(l, r) {
    const n = l.length; this.e.vm_audio(this.h, this.o, n * 2);
    // One view serves every block, so the audio thread makes no garbage; it empties itself if the memory ever grows.
    if (this.s.length !== n * 2) this.s = new Float32Array(this.e.memory.buffer, this.o, n * 2);
    const s = this.s; for (let k = 0; k < n; k++) { l[k] = s[k * 2]; r[k] = s[k * 2 + 1]; }
  }
}
if (globalThis.registerProcessor) registerProcessor('blood', class extends AudioWorkletProcessor {
  constructor(o) { super(); this.bytes = o.processorOptions.bytes; this.rest = 0; this.make(); this.port.onmessage = (q) => this.safe(() => this.m.take(q.data)); }
  make() { this.m = null; try { this.m = new BloodMixer(this.bytes, sampleRate); } catch { this.rest = 750; } }
  // A processor that throws is silent for good, so a mixer that fails is set aside and a new one tried two seconds later.
  safe(f) { if (this.m) try { f(); } catch { this.m = null; this.rest = 750; } }
  process(_, out) { const o = out[0]; if (!this.m && --this.rest <= 0) this.make(); this.safe(() => this.m.render(o[0], o[1] || o[0])); return true; }
});
globalThis.BloodMixer = BloodMixer;
