// Runs the built game without a browser: every start-up job, then frames on a phone or a desk. Finds traps fast.
// usage: node tools/boot.cjs [mobile 0|1] [width height]
const fs = require('fs'), path = require('path');
const [mobile = 1, W = 1688, H = 780] = process.argv.slice(2).map(Number);
(async () => {
  const e = (await WebAssembly.instantiate(fs.readFileSync(path.join(__dirname, '../release/shatterdrift.wasm')), {})).instance.exports;
  if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const h = e.vm_open(7, mobile), room = 48 << 20, p = e.blood_alloc(room, 16) >>> 0, inp = e.blood_alloc(512, 16) >>> 0;
  let bad = 0;
  for (let k = 0; k <= e.vm_jobs(); k++) {
    try {
      const n = e.vm_job(k, mobile, p, room >> 2) >>> 0, w = new Uint32Array(e.memory.buffer, p, n).slice(), c = w[0];
      if (!n) { bad++; console.log('job', k, 'too big'); }
      if (c) { const q = e.blood_alloc(c * 4, 16) >>> 0; new Uint32Array(e.memory.buffer, q, c).set(w.subarray(1, 1 + c)); e.vm_accept(h, k, q, c); e.blood_free(q, c * 4); }
    } catch (err) { console.log('job', k, err.message); process.exit(1); }
  }
  const step = (set) => { const a = new Float32Array(e.memory.buffer, inp, 128); a.fill(0); a[0] = 1 / 60; a[1] = W; a[2] = H; a[7] = mobile; if (set) set(a); e.vm_step(h, inp, 128); return e.vm_pull(h, p, room >> 2) >>> 0; };
  const go = (name, n, set) => {
    const t = Date.now(); let w = 0;
    try { for (let i = 0; i < n; i++) w = step(i === 0 ? set : null); console.log(name, 'ok', w, 'words', ((Date.now() - t) / n).toFixed(2), 'ms a frame', e.memory.buffer.byteLength >> 20, 'MB'); } catch (err) { console.log(name, err.stack.split('\n').slice(0, 9).join('\n')); process.exit(1); }
  };
  go('title', 90);
  const call = (x) => { const f = new Float32Array(e.memory.buffer, inp, 16); f.fill(0); f.set(x); e.vm_debug(h, inp, 16); };
  for (const mode of [1, 2, 0]) for (const auto of [0, 1]) { call([2, mode, mode, 1, auto, 9]); go('mode ' + mode + (auto ? ' watched' : ''), 400); }
  process.exit(bad ? 1 : 0);
})();
