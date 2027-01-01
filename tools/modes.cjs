// Plays whole matches unseen and reports what the rules did. usage: node tools/modes.cjs <range|prism|breach|idle|alone> [seeds=3] [minutes=32] [first seed=1]
// "idle" plays Breach with nobody at the player's seat, "alone" Prism. Needs release/shatterdrift.wasm (sh build.sh).
const fs = require('fs'), path = require('path');
const mod = new WebAssembly.Module(fs.readFileSync(process.env.WASM || path.join(__dirname, '../release/shatterdrift.wasm')));
const [what = 'prism', seeds = 3, minutes = 32, first = 1] = process.argv.slice(2), MODE = { range: 0, prism: 1, breach: 2, idle: 12, alone: 11 }[what];
const HERO = ['VANE', 'BASTION', 'SERA', 'KAEL', 'GOLEM', 'TITAN'], HOW = ['ring', 'abyss', 'shatter', 'sky', 'broken'], WORD = ['count', 'go', 'tier', 'anchor wakes', 'anchor claimed', 'isle severed', 'TITAN WAKES', 'TITAN FALLS', 'heart taken', 'vault cracks', 'WON', 'LOST', 'match point', 'squad out', 'COLLAPSE'];
const min = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
exports.open = (mode, hero, tier, seed) => {
  const e = new WebAssembly.Instance(mod, {}).exports; if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const h = e.vm_rules_open(mode, hero, tier, seed), N = 4096, q = e.blood_alloc(N * 4, 16) >>> 0, mem = () => new Float32Array(e.memory.buffer, q, N);
  const g = {
    e, run: (n) => { const t = e.vm_rules_run(h, n, q, N), m = mem(), a = []; for (let k = 0; k < m[0]; k++) a.push([...m.slice(1 + k * 5, 6 + k * 5)]); return [t, a]; },
    peek: (i) => { const n = e.vm_rules_peek(h, i, q, 64); return [n, [...mem().slice(0, 26)]]; },
    text: () => { const n = e.vm_rules_text(h, q, 200); return Buffer.from(new Uint8Array(e.memory.buffer, q, n)).toString(); },
    pad: (...a) => { mem().fill(0, 0, 8); mem().set(a); e.vm_rules_pad(h, q, 8); },
    bytes: () => e.memory.buffer.byteLength,
  };
  return g;
};
if (require.main !== module) return;
let bad = 0;
for (let s = +first; s < +first + +seeds; s++) {
  const g = exports.open(MODE, s % 4, 1, s), n = g.peek(0)[0], log = [], how = {}, t0 = Date.now(), still = {}; let ticks = 0, self = 0, kos = 0, warm = 0, say = '', nan = 0, stuck = 0, slow = 0;
  for (;;) {
    const a = Date.now(), [t, ev] = g.run(60); ticks += t; slow = Math.max(slow, (Date.now() - a) / 60);
    if (ticks === 3600) warm = g.bytes();
    for (const [k, who, other, x, at] of ev) {
      if (k === 3 && g.peek(other)[1][5] < 4) { kos++; how[HOW[x]] = (how[HOW[x]] || 0) + 1; if (who > 999) self++; else if (g.peek(who)[1][5] > 3) how.beast = (how.beast || 0) + 1; }
      if (k === 28 && x > 1 && x !== 9) log.push(`${min(at)} ${WORD[x]}${x === 3 || x === 4 || x === 5 ? ' isle ' + other : ''}${who < 99 ? ' by squad ' + g.peek(who)[1][6] : ''}`);
    }
    for (let i = 0; i < Math.min(n, 18); i++) {
      const f = g.peek(i)[1]; if (f.slice(0, 12).some((v) => !Number.isFinite(v))) nan++;
      // Standing dead still for a whole minute, or dead for longer than any respawn.
      const w = still[i] || (still[i] = { p: f, t: 0, d: 0 }); if (Math.hypot(f[0] - w.p[0], f[2] - w.p[2]) > 1.5 || f[4] === 9 || f[24]) { w.p = f; w.t = 0; } else if (++w.t === 60) { stuck++; log.push(`${min(ticks / 60)} STILL fighter ${i} ${HERO[f[5]]} at ${f.slice(0, 3).map((v) => v.toFixed(1))} isle ${f[19]} state ${f[4]} ground ${f[18]}`); }
      w.d = f[4] === 9 && !f[15] ? w.d + 1 : 0; if (w.d === 20) { stuck++; log.push(`${min(ticks / 60)} DEAD TOO LONG ${i}`); }
    }
    const m = g.peek(1000)[1], line = g.text(); if (line !== say) { say = line; if (process.env.SAY) log.push(`${min(m[0])} "${say}"`); }
    if (process.env.EACH && ticks % (3600 * 2) === 0) { const L = []; for (let i = 0; i < Math.min(n, 18); i++) L.push(g.peek(i)[1]); const ave = (k) => (L.reduce((a, f) => a + f[k], 0) / L.length).toFixed(1); log.push(`${min(m[0])} -- level ${ave(7)} shards ${ave(12)} relics ${ave(13)} charges ${[0, 1, 2, 3, 4, 5].map((k) => g.peek(1100 + k)[1][1])} proj ${m[12]}`); }
    if (m[4] || ticks >= minutes * 3600 || t === 0) break;
  }
  const m = g.peek(1000)[1]; if (!m[4] && MODE) bad++; bad += nan + stuck;
  console.log(`\nseed ${s}: ${m[4] ? 'over' : 'NOT OVER'} at ${min(m[0])}, act ${m[1]}, winner squad ${m[5]}, mvp ${m[6]}; falls ${kos} (${Object.entries(how).map((a) => a.join(' ')).join(', ')}; ${self} unaided); nan ${nan}, stuck ${stuck}; ${(1000 * (Date.now() - t0) / ticks).toFixed(0)} us a tick, worst second ${slow.toFixed(2)} ms; memory ${warm === g.bytes() || !warm ? 'steady' : 'GREW after a minute'}`);
  for (const l of log) console.log('  ' + l);
  const row = (i) => { const f = g.peek(i)[1]; return `${HERO[f[5]]} L${f[7]} ${f[8]}/${f[9]}/${f[10]} dealt ${f[11].toFixed(0)} relics ${f.slice(21, 24)}`; };
  for (let q = 0; q < (MODE % 10 === 2 ? 6 : 2); q++) { const z = g.peek(1100 + q)[1]; console.log(`  squad ${q}: score ${z[0]} charges ${z[1]} anchors ${z[2]} place ${z[4]} | ${[0, 1, 2].map((k) => q * 3 + k).filter((i) => i < n).map(row).join(' | ')}`); }
}
process.exitCode = bad ? 1 : 0;
