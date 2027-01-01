// Listens without ears: renders the mixer to WAV, draws what it did and measures it.
// usage: node tools/hear.cjs <wasm> <scene> [out.wav]      scenes: menu fight finale endings medley each record replay notes cost
//   env RATE=48000  SECS=60 (menu, fight, finale, game)  PNG=path (spectrogram)  HEAT=0..1  MOOD=n  ONLY=names of cues, comma separated (each, medley)  GAP=seconds (medley)  DESK=0..6 one desk of the orchestra alone
// `each` renders every cue alone and prints a line for it; `record` keeps what a real bot match says (MODE HERO SEED TIER SKIP=seconds), `replay` mixes it (LOG=path, QUICK=1 without the two stems); `notes` checks tuning.
const fs = require('fs'), zlib = require('zlib');
if (process.argv[2] === 'page') return page();
const [wasm, scene, outPath] = process.argv.slice(2), RATE = +(process.env.RATE || 48000), SECS = +(process.env.SECS || 60), B = 128;
const mod = new WebAssembly.Module(fs.readFileSync(wasm));
function mixer(rate = RATE) {
  const e = new WebAssembly.Instance(mod, {}).exports; if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const h = e.vm_audio_open(rate), p = e.blood_alloc(1024, 16) >>> 0, o = e.blood_alloc(B * 8, 16) >>> 0; let all = [];
  return {
    e, listen(m) { new Float32Array(e.memory.buffer, p, 256).set(m); e.vm_listen(h, p, 256); },
    // Renders seconds `s` into left and right, calling say(t) sixty times a second for a message.
    run(s, say) {
      const n = Math.round(s * rate / B), L = new Float32Array(n * B), R = new Float32Array(n * B); let next = 0;
      for (let b = 0; b < n; b++) {
        const t = b * B / rate; if (say && t >= next) { const m = say(t); if (m) this.listen(m); next += 1 / 60; }
        const a = performance.now(); e.vm_audio(h, o, B * 2); const d = performance.now() - a; all.push(d);
        const x = new Float32Array(e.memory.buffer, o, B * 2); for (let k = 0; k < B; k++) { L[b * B + k] = x[k * 2]; R[b * B + k] = x[k * 2 + 1]; }
      }
      return [L, R];
    },
    // The machine may be busy with other things, so the median block is the honest figure; the 99th shows the peaks.
    cost: (from = 0) => { const q = all.slice(from).sort((a, b) => a - b), pc = (v) => 100 * v / (B / rate * 1000); return { text: `cost ${pc(q[q.length >> 1]).toFixed(2)} % of a core at the median block, ${pc(q[Math.floor(q.length * 0.99)]).toFixed(1)} % at the 99th of 100`, n: all.length }; }, bytes: () => e.memory.buffer.byteLength,
  };
}
const msg = (o = {}) => { const m = new Float32Array(256); m[0] = o.vol ?? 1; m[1] = o.music ?? 1; m[2] = o.fx ?? 1; m[3] = process.env.DESK ? 100 + +process.env.DESK : 1; m[4] = o.heat ?? 0.5; m[5] = o.mood ?? 5; m[6] = o.stop ?? 0; m[7] = o.muffle ?? 0; for (const k in o.bed || {}) m[8 + +k] = o.bed[k]; (o.cues || []).forEach((c, i) => m.set([c.id, c.g ?? 0.95, c.pan ?? 0, c.far ?? 0, c.pitch ?? 1, c.mag ?? 20, c.pct ?? 0, c.p ?? 0], 56 + i * 8)); m[55] = (o.cues || []).length; return m; };

// ── measuring ──
const db = (x) => 20 * Math.log10(Math.max(x, 1e-9));
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let s = 2; s <= n; s <<= 1) { const w = -2 * Math.PI / s; for (let i = 0; i < n; i += s) for (let k = 0; k < s / 2; k++) { const c = Math.cos(w * k), d = Math.sin(w * k), a = i + k, b = a + s / 2, x = re[b] * c - im[b] * d, y = re[b] * d + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
function spectrum(x, at, n) { const re = new Float64Array(n), im = new Float64Array(n); for (let k = 0; k < n; k++) re[k] = (x[at + k] || 0) * (0.5 - 0.5 * Math.cos(2 * Math.PI * k / n)); fft(re, im); return Float64Array.from({ length: n / 2 }, (_, k) => Math.hypot(re[k], im[k]) * 4 / n); }
// Loudness after BS.1770: K weighting, 400 ms blocks, gated.
function lufs(L, R) {
  const f = (b, a) => (x) => { const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < x.length; i++) { const v = b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; } return y; };
  const K = Math.tan(Math.PI * 1681.97 / RATE), Q = 0.7072, V = Math.pow(10, 4 / 20), Vb = Math.pow(V, 0.4997), a0 = 1 + K / Q + K * K, K2 = Math.tan(Math.PI * 38.1355 / RATE), Q2 = 0.5003, d = 1 + K2 / Q2 + K2 * K2;
  const s1 = f([(V + Vb * K / Q + K * K) / a0, 2 * (K * K - V) / a0, (V - Vb * K / Q + K * K) / a0], [1, 2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0]), s2 = f([1, -2, 1], [1, 2 * (K2 * K2 - 1) / d, (1 - K2 / Q2 + K2 * K2) / d]);
  const l = s2(s1(L)), r = s2(s1(R)), W = Math.round(0.4 * RATE), H = W >> 2, z = [], sq = new Float64Array(l.length + 1); for (let i = 0; i < l.length; i++) sq[i + 1] = sq[i] + l[i] * l[i] + r[i] * r[i];
  for (let i = 0; i + W <= l.length; i += H) z.push((sq[i + W] - sq[i]) / W); const lk = (v) => -0.691 + 10 * Math.log10(v + 1e-12), mean = (a) => a.reduce((p, q) => p + q, 0) / Math.max(1, a.length);
  let g = z.filter((v) => lk(v) > -70); const th = lk(mean(g)) - 10; g = g.filter((v) => lk(v) > th); return { all: lk(mean(g)), most: lk(Math.max(...z, 1e-12)) };
}
function stats(L, R) {
  let pk = 0, sum = 0, dc = 0, jump = 0, bad = 0, low = 0, side = 0, mid = 0; for (let i = 0; i < L.length; i++) { const a = L[i], b = R[i]; if (!(Number.isFinite(a) && Number.isFinite(b))) bad++; pk = Math.max(pk, Math.abs(a), Math.abs(b)); sum += a * a + b * b; dc += a + b; if (i > 1) jump = Math.max(jump, Math.abs(a - 2 * L[i - 1] + L[i - 2])); mid += (a + b) ** 2; side += (a - b) ** 2; }
  const rms = Math.sqrt(sum / 2 / L.length); return { peak: +db(pk).toFixed(1), rms: +db(rms).toFixed(1), crest: +(db(pk) - db(rms)).toFixed(1), dc: +(dc / 2 / L.length).toExponential(1), jump: +jump.toFixed(3), side: +(10 * Math.log10((side + 1e-12) / (mid + 1e-12))).toFixed(1), bad };
}
function bands(L) { const n = 8192, e = new Float64Array(7), c = [60, 150, 400, 1000, 2500, 6000, 24000]; for (let a = 0; a + n < L.length; a += n) spectrum(L, a, n).forEach((v, k) => { const f = k * RATE / n; e[c.findIndex((q) => f < q)] += v * v; }); const t = e.reduce((p, q) => p + q, 0); return [...e].map((v, i) => `<${c[i]}:${(10 * Math.log10(v / t + 1e-9)).toFixed(0)}`).join(' '); }
function centroid(x, from, n = 8192) { const s = spectrum(x, from, n); let a = 0, b = 0; s.forEach((v, k) => { a += v * v * k; b += v * v; }); return Math.round(a / b * RATE / n); }

// ── writing ──
function wav(p, L, R) { const n = L.length, b = Buffer.alloc(44 + n * 4); b.write('RIFF', 0); b.writeUInt32LE(36 + n * 4, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(n * 4, 40); for (let i = 0; i < n; i++) { b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, L[i])) * 32767), 44 + i * 4); b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, R[i])) * 32767), 46 + i * 4); } fs.writeFileSync(p, b); console.log('wrote', p, (n / RATE).toFixed(1) + ' s'); }
function png(p, L) { // time across, 30 Hz to 20 kHz up in octaves, a faint line at each; the wave below
  const W = 1500, H = 620, w = 110, n = 4096, px = Buffer.alloc((W * 3 + 1) * (H + w)), hop = (L.length - n) / W; const put = (x, y, r, g, b) => { const o = y * (W * 3 + 1) + 1 + x * 3; px[o] = r; px[o + 1] = g; px[o + 2] = b; };
  for (let x = 0; x < W; x++) {
    const s = spectrum(L, Math.round(x * hop), n); for (let y = 0; y < H; y++) { const f = 30 * Math.pow(667, 1 - y / H), f2 = 30 * Math.pow(667, 1 - (y - 1) / H), a = f * n / RATE, z = Math.max(a + 1, f2 * n / RATE); let v = 0; for (let k = Math.floor(a); k < z; k++) v = Math.max(v, s[k] || 0); const u = Math.max(0, Math.min(1, (db(v) + 84) / 74)); put(x, y, 255 * Math.min(1, u * 1.9), 255 * Math.max(0, u * 1.7 - 0.6), 255 * Math.max(0, Math.min(1, u < 0.4 ? u * 1.6 : 1.1 - u))); }
    let lo = 1, hi = -1; for (let k = Math.round(x * L.length / W); k < (x + 1) * L.length / W; k++) { lo = Math.min(lo, L[k]); hi = Math.max(hi, L[k]); } for (let y = 0; y < w; y++) { const v = 1 - y * 2 / w; if (v <= hi && v >= lo) put(x, H + y, 120, 220, 255); }
  }
  const t = new Int32Array(256).map((_, i) => { for (let k = 0; k < 8; k++) i = i & 1 ? 0xedb88320 ^ (i >>> 1) : i >>> 1; return i; }), crc = (b) => { let c = -1; for (const v of b) c = t[(c ^ v) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; }, ch = (k, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(k, 4); d.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, 8 + d.length)), 8 + d.length); return b; }, h = Buffer.alloc(13); h.writeUInt32BE(W, 0); h.writeUInt32BE(H + w, 4); h[8] = 8; h[9] = 2;
  fs.writeFileSync(p, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch('IHDR', h), ch('IDAT', zlib.deflateSync(px)), ch('IEND', Buffer.alloc(0))])); console.log('wrote', p);
}

// ── scenes ──
const V = 0, BA = 16, S = 32, K = 48, G = 64, T = 80, HIT = 1;
const CUES = [
  ['hit 20% light', { id: HIT, far: -1, mag: 12, pct: 20, p: V + 1 }], ['hit 20% mid', { id: HIT, far: -1, mag: 24, pct: 30, p: K + 1 }], ['hit 90%', { id: HIT, far: -1, mag: 38, pct: 90, p: BA + 1 }], ['hit 120%', { id: HIT, far: -1, mag: 48, pct: 120, p: K + 2 }], ['hit 160%', { id: HIT, far: -1, mag: 62, pct: 160, p: K + 5 }], ['hit 160% sera', { id: HIT, far: -1, mag: 60, pct: 165, p: S + 5 }], ['hit vane R', { id: HIT, far: -1, mag: 60, pct: 110, p: V + 5 }], ['hit golem', { id: HIT, far: -1, mag: 30, pct: 60, p: G + 11 }],
  ['wall', { id: 2, mag: 30 }], ['shatter', { id: 3, mag: 60 }], ['KO ring', { id: 4, p: 0 }], ['KO abyss', { id: 4, p: 1 }], ['jump', { id: 5, g: 0.42 }], ['air jump', { id: 6, g: 0.5 }], ['land marble', { id: 7, g: 0.62, mag: 10 }], ['land grass hard', { id: 7, g: 0.62, mag: 24, p: 1 }], ['land bastion', { id: 7, g: 0.62, mag: 20, p: BA }], ['slide', { id: 8, g: 0.5 }], ['dodge', { id: 9, g: 0.6 }], ['mantle', { id: 10, g: 0.5 }], ['wall jump', { id: 11, g: 0.6 }], ['tech', { id: 12, g: 0.75 }],
  ...['marble', 'grass', 'metal', 'water', 'rock', 'crystal', 'wood'].map((n, i) => ['step ' + n, { id: 21, g: 0.3, p: i }]), ['step bastion', { id: 21, g: 0.3, p: BA }], ['step golem', { id: 21, g: 0.8, p: G }], ['step titan', { id: 21, g: 0.8, p: T }],
  ...['vane', 'bastion', 'sera', 'kael'].flatMap((n, h) => ['basic', 'Q', 'W', 'E', 'R'].flatMap((a, k) => [[`${n} ${a} cast`, { id: 13, g: 0.5, p: h * 16 + k + 1 }], [`${n} ${a}`, { id: 14, g: k === 4 ? 1 : k ? 0.78 : 0.56, mag: k === 4 ? 4 : 0, p: h * 16 + k + 1 }]])),
  ['golem slam', { id: 14, g: 0.78, p: G + 11 }], ['golem growl', { id: 58, g: 0.55, p: 4 }], ['titan roar', { id: 59, p: 5 }], ['bounce', { id: 15, g: 0.5 }], ['parry', { id: 16 }], ['rail on', { id: 17, g: 0.6 }], ['rail off', { id: 18, g: 0.6 }], ['geyser', { id: 19, g: 0.8 }], ['spawn', { id: 20, g: 0.6 }], ['wall falls', { id: 23, g: 0.6, p: 1 }], ['dome ends', { id: 23, g: 0.6, p: 2 }], ['tempest bursts', { id: 23, p: 5 }], ['hook', { id: 24, g: 0.7, mag: 1 }], ['deflect', { id: 25, g: 0.75 }], ['relic', { id: 26, g: 0.62 }], ['level', { id: 27, g: 0.62 }], ['shard', { id: 28, g: 0.62 }], ['spike', { id: 29 }], ['rescue', { id: 30, g: 0.8 }],
  ['warn circle', { id: 60, g: 0.85, far: -1, p: 0, mag: 1.2 }], ...['vane', 'bastion', 'sera', 'kael'].map((n, h) => ['warn ult ' + n, { id: 60, g: 0.85, far: -1, p: 1, pct: h }]), ['warn missile', { id: 60, g: 0.55, far: -1, p: 2 }], ['warn isle', { id: 60, g: 0.6, far: -1, p: 3, mag: 0.5 }], ['warn taken', { id: 60, g: 0.5, far: -1, p: 4 }], ...[1, 4, 7].map((n) => ['claim ' + n, { id: 61, g: 0.6, far: -1, mag: n }]), ['collapse', { id: 46, g: 0.85, far: -1 }], ['count', { id: 32, g: 0.7 }], ['GO', { id: 33, g: 0.9 }], ['tier up', { id: 34, g: 0.9 }], ['anchor wakes', { id: 35, g: 0.9 }], ['anchor claimed', { id: 36, g: 0.9 }], ['isle severed', { id: 37, g: 0.9 }], ['titan falls', { id: 39, g: 0.9 }], ['match point', { id: 44, g: 0.9 }], ['squad out', { id: 45, g: 0.9 }], ['menu move', { id: 51, g: 0.8 }], ['menu confirm', { id: 52, g: 0.8 }], ['menu back', { id: 53, g: 0.8 }], ['menu begin', { id: 54, g: 0.8 }], ['over 120', { id: 56, g: 0.6, pct: 120 }], ['R ready', { id: 57, g: 0.6, p: 3 }],
];
const BEDS = ['wind 32 m/s:0=32', 'slide 8:1=1,2=8', 'slide 24:1=1,2=24', 'rail:3=1', 'dome:4=1', 'orb:5=1', 'tempest:6=1', 'geyser:7=.6', 'water:8=.55', 'anchor:9=.8', 'anchor claimed:9=.8,10=1', 'titan:11=1', 'laser:12=1', 'fire:13=.7', 'tumble:14=1', 'overcharge:15=1', 'high air:16=1', 'reel:17=1'].map((s) => { const [n, b] = s.split(':'); return [n, Object.fromEntries(b.split(',').map((q) => q.split('=').map(Number)))]; });
// What a loudspeaker the size of a coin leaves: nothing below 250 Hz or so.
function small(x) { const y = Float32Array.from(x), a = Math.exp(-2 * Math.PI * 250 / RATE); for (let p = 0; p < 3; p++) { let l = 0, o = 0; for (let i = 0; i < y.length; i++) { const v = y[i]; o = a * (o + v - l); l = v; y[i] = o; } } return y; }
const report = (name, L, R) => { const q = lufs(L, R); console.log(name.padEnd(18), JSON.stringify({ lufs: +q.all.toFixed(1), most: +q.most.toFixed(1), ...stats(L, R) })); };
const WORD = { 1: 'hit', 2: 'wall', 3: 'shatter', 4: 'KO', 5: 'jump', 6: 'airjump', 7: 'land', 8: 'slide', 9: 'dodge', 10: 'mantle', 11: 'walljump', 12: 'tech', 13: 'cast', 14: 'fire', 15: 'bounce', 16: 'parry', 17: 'rail on', 18: 'rail off', 19: 'geyser', 20: 'spawn', 21: 'step', 22: 'zone', 23: 'zone end', 24: 'hook', 25: 'deflect', 26: 'relic', 27: 'level', 28: 'shard', 29: 'spike', 30: 'rescue', 31: 'heal', 56: 'over', 57: 'ready', 58: 'growl', 59: 'roar', 61: 'claim' };
const NAME = (id, p) => id >= 32 && id < 50 ? 'match ' + ['count', 'go', 'tier', 'wakes', 'claimed', 'severed', 'titan', 'titan falls', 'heart', 'vault', 'won', 'lost', 'match point', 'squad out', 'collapse'][id - 32] : (id === 13 || id === 14) && p >= 64 ? 'beast ' + WORD[id] : id === 60 ? 'WARN ' + ['circle', 'ultimate', 'missile', 'isle', 'taken'][p] : id === 22 && p === 7 ? 'tell' : WORD[id] || 'cue ' + id;
const once = (c) => { let first = true; return () => { const m = msg({ cues: first ? [c] : [] }); first = false; return m; }; };
// A pretend brawl: what a busy match says, when there is no match to ask.
function brawl(heat = 0.7) { let r = 5; const f = () => (r = (r * 16807) % 2147483647) / 2147483647, pick = (a) => a[Math.floor(f() * a.length)]; let hot = 0; return (t) => { const cues = [], h = typeof heat === 'function' ? heat(t) : heat; if (t > 1 && f() < 0.03 + 0.05 * h) { const big = f() < 0.25, p = pick([0, 16, 32, 48]) + (big ? 2 + Math.floor(f() * 4) : 1); cues.push({ id: 14, g: 0.55, pan: f() * 1.4 - 0.7, far: f() * 20, p }); if (f() < 0.6) { cues.push({ id: 1, g: 0.8, pan: f() - 0.5, far: f() * 15, mag: big ? 40 + f() * 30 : 10 + f() * 14, pct: f() * 180, p }); if (big) hot = t + 0.15; } if (f() < 0.07) cues.push({ id: pick([3, 4]), g: 0.9 }); } if (f() < 0.09) cues.push({ id: 21, g: 0.3, p: Math.floor(f() * 3) }); const v = 14 + 9 * Math.sin(t * 0.7), sl = Math.sin(t * 0.7) > 0.5 ? 1 : 0; return msg({ mood: 1, heat: h, stop: t < hot ? 1 : 0, cues, bed: { 0: v, 1: sl, 2: v, 16: 1 } }); }; }
function finish(L, R, name) { report(name, L, R); console.log(bands(L)); if (outPath) wav(outPath, L, R); if (process.env.PNG) png(process.env.PNG, L); }

if (scene === 'menu' || scene === 'fight' || scene === 'finale' || scene === 'music') {
  const m = mixer(), heat = +(process.env.HEAT ?? (scene === 'menu' ? 0.3 : 0.7)), mood = +(process.env.MOOD ?? { menu: 0, fight: 1, finale: 2, music: 1 }[scene]);
  const say = scene === 'fight' ? brawl((t) => heat * (0.45 + 0.55 * Math.min(1, t / (SECS * 0.5)))) : () => msg({ mood, heat, bed: { 16: scene === 'menu' ? 0.55 : 0 } });
  const [L, R] = m.run(SECS, say); finish(L, R, scene); console.log(m.cost().text);
  let q = ''; for (let t = 0; t + 4 <= SECS; t += 4) q += lufs(L.subarray(t * RATE, (t + 4) * RATE), R.subarray(t * RATE, (t + 4) * RATE)).all.toFixed(0) + ' '; console.log('each 4 s:', q);
} else if (scene === 'endings') {
  const m = mixer(), [L, R] = m.run(44, (t) => msg({ mood: t < 4 ? 1 : t < 18 ? 3 : t < 22 ? 1 : t < 42 ? 4 : 4, heat: 0.7 })); finish(L, R, 'endings');
} else if (scene === 'each') {
  const only = process.env.ONLY && process.env.ONLY.split(','); CUES.forEach(([n, c], i) => {
    if (only && !only.some((q) => n.includes(q))) return; const m = mixer(); m.run(0.3, () => msg()); const [L, R] = m.run(4.5, once(c)), at = L.findIndex((v) => Math.abs(v) > 0.003), pk = L.reduce((p, v, k) => Math.abs(v) > Math.abs(L[p]) ? k : p, 0); let end = L.length - 1; while (end > 0 && Math.abs(L[end]) < 0.0018) end--;
    const s = stats(L, R); let low = 0, all = 0; spectrum(L, Math.max(0, at), 16384).forEach((v, k) => { all += v * v; if (k * RATE / 16384 < 90) low += v * v; }); console.log(n.padEnd(18), `peak ${s.peak}`.padEnd(12), `loud ${lufs(L, R).most.toFixed(1)}`.padEnd(12), `small ${lufs(small(L), small(R)).most.toFixed(1)}`.padEnd(13), `starts ${(at / RATE * 1000).toFixed(0)} top ${(pk / RATE * 1000).toFixed(0)} ms`.padEnd(24), `lasts ${((end - at) / RATE).toFixed(2)}`.padEnd(12), `centre ${centroid(L, Math.max(0, at), 2048)}>${centroid(L, Math.max(0, at) + 9600, 4096)}`.padEnd(20), `sub ${(100 * low / all).toFixed(0)}%`, s.bad ? 'NOT A NUMBER' : ''); });
  BEDS.forEach(([n, bed]) => { if (only && !only.some((q) => n.includes(q))) return; const m = mixer(), [L, R] = m.run(4, () => msg({ bed })); const [l, r] = m.run(3, () => msg()), s = stats(L, R); console.log(('~ ' + n).padEnd(18), `peak ${s.peak}`.padEnd(12), `loud ${lufs(L, R).all.toFixed(1)}`.padEnd(12), `centre ${centroid(L, 96000, 16384)}`.padEnd(14), `after ${stats(l.subarray(2.6 * RATE), r.subarray(2.6 * RATE)).peak} dB`, s.bad ? 'NOT A NUMBER' : ''); });
} else if (scene === 'medley') {
  const gap = +(process.env.GAP || 1.5), m = mixer(), pick = process.env.ONLY ? process.env.ONLY.split(',') : ['hit 20% light', 'hit 20% mid', 'hit 90%', 'hit 160%', 'hit 160% sera', 'wall', 'shatter', 'KO ring', 'vane basic', 'vane Q', 'vane E', 'vane R', 'bastion basic', 'bastion Q', 'bastion W', 'bastion E', 'bastion R', 'sera basic', 'sera Q', 'sera W', 'sera E', 'sera R', 'tempest bursts', 'kael basic', 'kael Q', 'kael E', 'kael R', 'parry', 'tech', 'jump', 'air jump', 'dodge', 'geyser', 'step golem', 'golem growl', 'titan roar', 'count', 'count', 'GO', 'anchor claimed', 'relic', 'level', 'menu confirm']; let i = 0, next = 0.3;
  const [L, R] = m.run(pick.length * gap + 2, (t) => { const cues = []; if (t >= next && i < pick.length) { cues.push(CUES.find((c) => c[0] === pick[i])[1]); i++; next += gap; } return msg({ cues }); }); finish(L, R, 'medley');
} else if (scene === 'record') {
  // Plays a real match with a bot in your seat, through your own camera, and keeps every message it sent.
  const e = new WebAssembly.Instance(mod, {}).exports; if (e.__wasm_call_ctors) e.__wasm_call_ctors(); const g = e.vm_open(7, 0), a = e.blood_alloc(4096, 16) >>> 0, room = e.blood_alloc(1 << 24, 16) >>> 0, call = (q) => { const f = new Float32Array(e.memory.buffer, a, 16); f.fill(0); f.set(q); e.vm_debug(g, a, 16); };
  // Pretend the first body is in place, or the game will wait for it.
  const jobs = e.vm_jobs(); for (let k = 0; k < jobs; k++) { new Uint32Array(e.memory.buffer, a, 6).set([0, 3, 0, 3, 0, 3]); e.vm_accept(g, k, a, 6); }
  const step = () => { const q = new Float32Array(e.memory.buffer, a, 128); q.fill(0); q[0] = 1 / 60; q[1] = 320; q[2] = 180; e.vm_step(g, a, 128); e.vm_pull(g, room, 1 << 22); }; step(); step();
  call([9, 1]); call([2, +(process.env.MODE || 1), +(process.env.HERO || 0), +(process.env.TIER || 2), 0, +(process.env.SEED || 11)]); if (process.env.SKIP) call([3, +process.env.SKIP]);
  const n = Math.round(SECS * 60), log = new Float32Array(n * 256); for (let i = 0; i < n; i++) { step(); e.vm_sound(g, a, 256); log.set(new Float32Array(e.memory.buffer, a, 256), i * 256); }
  fs.writeFileSync(outPath, Buffer.from(log.buffer)); console.log('wrote', outPath, SECS + ' s');
} else if (scene === 'replay') {
  // Mixes a recorded match, then once more with your own blows alone and once without them, and says how far yours stand out.
  const log = new Float32Array(fs.readFileSync(process.env.LOG).buffer.slice(0)), n = Math.min(log.length / 256, SECS * 60), LAND = [1, 2, 3, 4, 14, 16, 29], own = [], seen = {}, heat = [];
  const play = (stem) => { const m = mixer(); let i = 0; const w = m.run(n / 60, () => { if (i >= n) return null; const q = log.slice(i * 256, i * 256 + 256); i++; if (stem) q[3] = stem; return q; }); return [w, m]; };
  for (let i = 0; i < n; i++) { const q = log.subarray(i * 256); heat.push(q[4]); for (let k = 0; k < q[55]; k++) { const o = 56 + k * 8, id = NAME(q[o], q[o + 7]), s = seen[id] || (seen[id] = { n: 0, own: 0, g: 0 }); s.n++; s.g = Math.max(s.g, q[o + 1]); if (q[o + 3] < 0) { s.own++; if (q[o] === 1) own.push([i / 60, q[o + 5], q[o + 6]]); } } }
  const [[L, R], m] = play(0); finish(L, R, 'replay'); console.log(m.cost().text);
  let q = ''; for (let t = 0; t + 6 <= n / 60; t += 6) q += lufs(L.subarray(t * RATE, (t + 6) * RATE), R.subarray(t * RATE, (t + 6) * RATE)).all.toFixed(0) + '/' + Math.round(100 * heat.slice(t * 60, t * 60 + 360).reduce((a, b) => a + b) / 360) + ' '; console.log('each 6 s, loudness/heat:', q);
  console.log('cues: ' + Object.entries(seen).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `${k} ${v.n}${v.own ? '(' + v.own + ' yours)' : ''}`).join(', '));
  if (own.length && !process.env.QUICK) {
    const [[A]] = play(210), [[B]] = play(211), band = (x, t, lo, hi) => { let e = 0; spectrum(x, Math.round(t * RATE) - 900, 4096).forEach((v, k) => { const f = k * RATE / 4096; if (f >= lo && f < hi) e += v * v; }); return 10 * Math.log10(e + 1e-12); };
    for (const [lo, hi] of [[40, 150], [150, 400], [400, 1500], [1500, 7000]]) { const d = own.map(([t]) => band(A, t, lo, hi) - band(B, t, lo, hi)).sort((a, b) => a - b), at = (u) => d[Math.floor(u * (d.length - 1))].toFixed(1); console.log(`your ${d.length} hits over everything else, ${lo}-${hi} Hz: median ${at(0.5)} dB, worst tenth ${at(0.1)}, drowned ${d.filter((v) => v < 0).length}`); }
  }
} else if (scene === 'notes') {
  // The menu opens on harp alone with held strings in D; every strong partial should sit on a note of the scale.
  const m = mixer(), [L] = m.run(40, () => msg({ mood: 0, heat: 0.3 })), n = 32768, off = []; for (let a = RATE * 2; a + n < L.length; a += n) { const s = spectrum(L, a, n), top = Math.max(...s); for (let k = 40; k < 900; k++) if (s[k] > top * 0.12 && s[k] > s[k - 1] && s[k] >= s[k + 1]) { const la = Math.log(s[k - 1]), lb = Math.log(s[k]), lc = Math.log(s[k + 1]), f = (k + 0.5 * (la - lc) / (la - 2 * lb + lc)) * RATE / n, note = 69 + 12 * Math.log2(f / 440); off.push([(note - Math.round(note)) * 100, 'C C# D D# E F F# G G# A A# B'.split(' ')[((Math.round(note) % 12) + 12) % 12]]); } }
  const c = {}; off.forEach(([, q]) => c[q] = (c[q] || 0) + 1); const d = off.map((q) => q[0]).sort((a, b) => a - b); console.log('partials', d.length, 'median', d[d.length >> 1].toFixed(1), 'cents; 10..90 %', d[Math.floor(d.length * 0.1)].toFixed(1), d[Math.floor(d.length * 0.9)].toFixed(1), JSON.stringify(c));
} else if (scene === 'cost') {
  // Everything at once: the finale, a cue list that is always full, every bed.
  const m = mixer(), bed = {}; for (let k = 0; k < 19; k++) bed[k] = k === 0 || k === 2 ? 30 : 1; let i = 0; const ids = [1, 3, 4, 14, 14, 16, 29]; const mem = m.bytes(), [L, R] = m.run(20, () => msg({ mood: 2, heat: 1, bed, cues: Array.from({ length: 4 }, () => ({ id: ids[i++ % 7], mag: 60, pct: 170, p: (i * 7) % 80 })) })); console.log('all at once:', m.cost().text + '; memory grew', m.bytes() - mem); report('storm', L, R);
  const q = mixer(); q.run(30, (t) => msg({ mood: t < 2 ? 1 : 5, cues: t < 1 ? [{ id: 4 }] : [] })); const a = q.cost().n, z = q.run(10, () => msg()); console.log('silence after:', stats(...z).peak, 'dB,', q.cost(a).text);
}

// ── the page ──
// Hears the built page in a real browser: does the audio thread really play, does it keep up, and what happens when a
// browser will not take the worklet? usage: node tools/hear.cjs page <dist> [offline|idle|live|refused|broken ...]     LOG=message log from `hear.cjs record` (offline)
function page() {
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const [root, ...want] = process.argv.slice(3), todo = want.length ? want : ['offline', 'idle', 'live', 'refused', 'broken']; let csp = null;
const srv = http.createServer((q, s) => { const u = q.url.split('?')[0]; if (u === '/blank') { s.writeHead(200, { 'content-type': 'text/html' }); return s.end('<!doctype html><title>.</title>'); } const f = path.join(root, u === '/' ? 'index.html' : u); fs.readFile(f, (e, d) => { if (e) { s.writeHead(404); return s.end(); } const h = { 'content-type': f.endsWith('html') ? 'text/html' : f.endsWith('wasm') ? 'application/wasm' : 'application/octet-stream' }; if (csp) h['content-security-policy'] = csp; s.writeHead(200, h); s.end(d); }); }).listen(0);
const db = (x) => (20 * Math.log10(Math.max(x, 1e-9))).toFixed(1); let bad = 0;
const say = (ok, name, text) => { if (!ok) bad = 1; console.log((ok ? 'ok   ' : 'FAIL ') + name.padEnd(9) + text); };
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=user-gesture-required'] }), at = `http://localhost:${srv.address().port}/`;
  if (todo.includes('offline')) {
    // The same worklet, bytes and messages as the game, drawn into memory as fast as the machine allows.
    const p = await b.newPage(); await p.goto(at + 'blank'); const log = process.env.LOG && fs.readFileSync(process.env.LOG), secs = log ? Math.min(12, log.length / 1024 / 60) : 12;
    const r = await p.evaluate(async ({ mixer, log, secs }) => {
      const bytes = await (await fetch('shatterdrift.wasm')).arrayBuffer(), ctx = new OfflineAudioContext(2, 48000 * secs, 48000), all = log && new Float32Array(Uint8Array.from(atob(log), (c) => c.charCodeAt(0)).buffer);
      await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([mixer], { type: 'text/javascript' }))); let err = null;
      const node = new AudioWorkletNode(ctx, 'blood', { outputChannelCount: [2], numberOfInputs: 0, processorOptions: { bytes } }); node.onprocessorerror = () => { err = 'processor error'; }; node.connect(ctx.destination);
      const tell = (i) => { const m = all ? all.slice(i * 256, i * 256 + 256) : new Float32Array(256); if (!all) { m[0] = m[1] = m[2] = 1; m[4] = 0.6; m[5] = 1; if (i % 30 === 0) { m[55] = 1; m.set([1, 0.95, 0, -1, 1, 50, 150, 48], 56); } } node.port.postMessage(m); };
      tell(0); for (let i = 1; i < secs * 60; i++) ctx.suspend(i / 60).then(() => { tell(i); ctx.resume(); });
      const t = performance.now(), out = await ctx.startRendering(), ms = performance.now() - t, L = out.getChannelData(0), R = out.getChannelData(1); let pk = 0, e = 0, first = -1, bad = 0; for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (!Number.isFinite(v)) bad++; pk = Math.max(pk, v); e += L[i] * L[i]; if (first < 0 && v > 0.001) first = i; } return { err, pk, rms: Math.sqrt(e / L.length), first, bad, ms, secs };
    }, { mixer: fs.readFileSync(path.join(__dirname, '../web/mixer.js'), 'utf8'), log: log && log.subarray(0, secs * 60 * 1024).toString('base64'), secs });
    say(!r.err && !r.bad && r.pk > 0.05 && r.pk < 0.9, 'offline', `peak ${db(r.pk)} dB, rms ${db(r.rms)} dB, first sound at ${(r.first / 48).toFixed(1)} ms, ${r.secs} s drawn in ${(r.ms / 1000).toFixed(2)} s with the messages (${(r.ms / r.secs / 10).toFixed(1)} % of real time)${r.err || ''}`); await p.close();
  }
  if (todo.includes('idle')) {
    // Eight seconds with nothing to play, and eight of the browser's own silence: on a busy machine both run dry, and only the difference is ours.
    const p = await b.newPage(); await p.goto(at + 'blank'); await p.mouse.click(5, 5); const r = await p.evaluate(async (mixer) => {
      const bytes = await (await fetch('shatterdrift.wasm')).arrayBuffer(), out = {};
      for (const k of ['ours', 'theirs', 'ours2', 'theirs2']) {
        const c = new AudioContext({ latencyHint: 'interactive' }); await c.resume(); let n;
        if (k[0] === 'o') { await c.audioWorklet.addModule(URL.createObjectURL(new Blob([mixer], { type: 'text/javascript' }))); n = new AudioWorkletNode(c, 'blood', { outputChannelCount: [2], numberOfInputs: 0, processorOptions: { bytes } }); } else n = new ConstantSourceNode(c, { offset: 0 }), n.start();
        n.connect(c.destination); await new Promise((q) => setTimeout(q, 1000)); const s = c.playbackStats, a = s && { n: s.underrunEvents, u: s.underrunDuration }; await new Promise((q) => setTimeout(q, 4000)); out[k] = s ? [s.underrunEvents - a.n, +(1000 * (s.underrunDuration - a.u)).toFixed(1)] : null; await c.close();
      } return out;
    }, fs.readFileSync(path.join(__dirname, '../web/mixer.js'), 'utf8')); console.log('note idle     underruns and ms lost in 2 x 4 s: mixer', JSON.stringify([r.ours, r.ours2]), ' plain silence', JSON.stringify([r.theirs, r.theirs2])); await p.close();
  }
  for (const how of ['live', 'refused', 'broken']) {
    if (!todo.includes(how)) continue; csp = how === 'refused' ? "script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; worker-src 'self'" : null;
    const p = await b.newPage({ viewport: { width: 320, height: 180 } }), notes = []; p.on('console', (m) => { if (/worklet|sound|mixer/i.test(m.text())) notes.push(m.text().slice(0, 140)); }); p.on('pageerror', (e) => notes.push('ERR ' + e.message));
    await p.addInitScript((how) => {
      window.VM_KEEP = 1;
      // A listening post on whatever reaches the loudspeaker.
      const go = AudioNode.prototype.connect; AudioNode.prototype.connect = function (to, ...a) { if (to instanceof AudioDestinationNode && !window.ear) { const ear = window.ear = new AnalyserNode(this.context, { fftSize: 32768 }); go.call(this, ear); window.earCtx = this.context; } return go.call(this, to, ...a); };
      // The first mixer on the audio thread dies as it is made.
      if (how === 'broken') { const real = Blob; window.Blob = function (parts, o) { return new real(/registerProcessor/.test(parts[0]) ? ["{ const I = WebAssembly.Instance; let n = 0; WebAssembly.Instance = function (...a) { if (n++ === 0) throw new Error('no memory'); return new I(...a); }; }\n", ...parts] : parts, o); }; }
    }, how);
    await p.goto(at); await p.waitForFunction(() => window.vmReady, null, { timeout: 240000 });
    const before = await p.evaluate(() => !!vm.audio()); await p.mouse.click(160, 90); await p.waitForFunction(() => vm.audio() && vm.audio().state !== 'starting', null, { timeout: 30000 });
    const r = await p.evaluate(async () => {
      for (const k of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) vm.gl[k] = () => {};
      const c = earCtx, t0 = performance.now(), a0 = c.currentTime, s0 = c.playbackStats ? { u: c.playbackStats.underrunDuration ?? c.playbackStats.fallbackFramesDuration, n: c.playbackStats.underrunEvents ?? c.playbackStats.fallbackFramesEvents } : null; let pk = 0, e = 0, n = 0; const x = new Float32Array(32768);
      while (performance.now() - t0 < 9000) { vm.frame(1 / 60); await new Promise((q) => setTimeout(q, 16)); ear.getFloatTimeDomainData(x); for (let i = 0; i < x.length; i += 7) { pk = Math.max(pk, Math.abs(x[i])); e += x[i] * x[i]; n++; } }
      const s1 = c.playbackStats ? { u: c.playbackStats.underrunDuration ?? c.playbackStats.fallbackFramesDuration, n: c.playbackStats.underrunEvents ?? c.playbackStats.fallbackFramesEvents } : null;
      return { path: vm.audio().path, state: vm.audio().state, ctx: c.state, rate: c.sampleRate, ran: (c.currentTime - a0) / ((performance.now() - t0) / 1000), pk, rms: Math.sqrt(e / n), stats: s0 && s1 ? { n: s1.n - s0.n, u: s1.u - s0.u } : null };
    });
    const ok = !before && r.pk > 0.01 && r.ctx === 'running' && (how === 'refused' ? r.path === 'page' : r.path === 'worklet');
    say(ok, how, `path ${r.path}, ${r.state}, context ${r.ctx} at ${r.rate} Hz, clock ran at ${(100 * r.ran).toFixed(1)} % of real time, peak ${db(r.pk)} dB, rms ${db(r.rms)} dB, silent before the first press: ${!before}; underruns ${r.stats ? `${r.stats.n}, ${(1000 * r.stats.u).toFixed(1)} ms` : 'not told by this browser'}${notes.length ? '; ' + notes.join(' | ') : ''}`); await p.close();
  }
  await b.close(); srv.close(); process.exit(bad);
})().catch((e) => { console.log(String(e).slice(0, 2000)); process.exit(1); });
}
