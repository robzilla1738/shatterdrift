// Prints how the game moves and hits: speeds, jump heights, slides, recoveries, launch distances. usage: node tools/feel.cjs
const { lab, B, HERO } = require('./simkit.cjs'); const f = (x, n = 1) => (+x).toFixed(n).padStart(7);
const out = (name, ...v) => console.log(name.padEnd(34), v.map((x) => (typeof x === 'number' ? f(x) : x)).join(' '));
for (let k = 0; k < 4; k++) {
  console.log('\n' + HERO[k]);
  let g = lab(), t = 0, s; g.put(0, k, [0, 0, -30]); g.put(1, 1, [30, 0, 0]); g.run(2);
  const top = [9.2, 7.4, 8.2, 8.8][k];
  g.pad(0, { go: [0, 1] }); g.run(40, (s, i) => { if (!t && s.h > top * 0.95) t = i + 1; }); s = g.see(0); out('run m/s, ticks to 95%', s.h, t);
  let z = s.p[2]; g.pad(0, {}); g.run(40); out('stops in m', g.see(0).p[2] - z);
  for (const [n, hold] of [['tap', 2], ['held', 60]]) { g.put(0, k, [0, 0, -20]); g.run(3); let y = 0, a = 0; g.run(90, (s, i) => { g.pad(0, { go: [0, 1], held: i < hold ? B.JUMP : 0 }); y = Math.max(y, s.p[1]); if (!s.ground) a++; if (i > 10 && s.ground) return false; }); out('jump ' + n + ' height m, ticks', y, a); }
  { g.put(0, k, [0, 0, -20]); g.pad(0, {}); g.run(3); let y = 0; g.run(150, (s, i) => { g.pad(0, { held: i < 26 || (i > 27) ? B.JUMP : 0 }); y = Math.max(y, s.p[1]); if (i > 10 && s.ground) return false; }); out('double jump height m', y); }
  { g.put(0, k, [0, 0, -35]); g.pad(0, { go: [0, 1] }); g.run(20); g.pad(0, { go: [0, 1], held: B.CROUCH }); const a = []; g.run(150, (s, i) => { if (i % 15 === 1) a.push(s.h.toFixed(1)); if (s.p[2] > 15) return false; }); out('flat slide by 1/4 s', a.join(' ')); }
  { g.put(0, k, [-31, 9.9, 8]); g.pad(0, { go: [1, 0] }); g.run(12); g.pad(0, { go: [1, 0], held: B.CROUCH }); let m = 0, air = 0; g.run(150, (s) => { m = Math.max(m, s.h); if (!s.ground) air++; if (s.p[0] > 5) return false; }); out('20 deg hill slide top, air ticks', m, air);
    g.pad(0, { go: [1, 0], held: B.CROUCH | B.JUMP }); g.run(2); g.pad(0, { go: [1, 0], held: B.JUMP }); g.run(40, (s) => s.ground ? false : undefined); out('  slide-jump keeps m/s', g.see(0).h); }
  { g.put(0, k, [-10, 0, -20]); g.pad(0, { go: [0, 1] }); g.run(14); let a = 0; g.pad(0, { go: [0, 1], held: B.JUMP }); g.run(3); const h0 = g.see(0).h; g.run(40, (s) => { a = Math.atan2(s.v[0], s.v[2]) + 1.3; g.pad(0, { go: [Math.sin(a), Math.cos(a)], held: B.JUMP }); }); s = g.see(0); out('air-strafe: m/s before, after, deg', h0, s.h, Math.atan2(s.v[0], s.v[2]) * 57.3); }
  { g.put(0, k, [8, 0, 8]); g.pad(0, { go: [0, 1] }); g.run(8); g.pad(0, { go: [0, 1], held: B.JUMP }); let y = 0, n = 0; g.log.length = 0; g.run(120, (s, i) => { const near = s.p[2] > 17.3; y = Math.max(y, s.p[1]); g.pad(0, { go: [0, near || n ? -1 : 1], held: near && !n ? B.JUMP : n ? B.JUMP : 0 }); if (s.ev.some((e) => e.kind === 'WALLJUMP')) n++; if (i > 8 && s.ground) return false; }); s = g.see(0); out('wall jump: apex m, hops', y, n); }
}
