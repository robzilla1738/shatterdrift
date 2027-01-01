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
  { g.put(0, k, [12, 0, 12]); g.pad(0, { go: [0, 1] }); g.run(8); g.pad(0, { go: [0, 1], held: B.JUMP }); let y = 0, n = 0; g.log.length = 0; g.run(120, (s, i) => { const near = s.p[2] > 17.3; y = Math.max(y, s.p[1]); g.pad(0, { go: [0, near || n ? -1 : 1], held: n ? B.JUMP : 0, hit: near && !n ? B.JUMP : 0 }); if (s.ev.some((e) => e.kind === "WALLJUMP")) n++; if (i > 8 && s.ground) return false; }); s = g.see(0); out("wall jump: apex m, hops", y, n); }
}

// ── blows: launch speed and how far they carry from the middle of a flat isle of radius 40 (blast ring at 90) ──
const act = (g, b, n = 1, aim = [0, 0, 1], go = [0, 0]) => { g.pad(0, { aim, go, hit: b, held: b }); g.run(n); };
const shot = (k, b, pct, { wait = 70, d = 2.2, pre, aim, again = 0, vic = 3, go, o_hold } = {}) => {
  const g = lab(); g.put(0, k, [0, 0, 0]); g.put(1, vic, [0, 0, d], { pct }); g.run(3); if (pre) pre(g);
  let m = 0, r = 0, y = 0, n = 0, ko = 0, stun = 0; const see = (s, i) => { const v = g.see(1); m = Math.max(m, v.mag); if (!ko) { r = Math.max(r, Math.hypot(v.p[0], v.p[2])); y = Math.max(y, v.p[1]); } for (const e of g.see(0).ev) if (e.kind === 'KO') ko = ko || i + 1; if (v.ground && v.mag && !v.stun && !v.stop && i > 30) return false; };
  for (let c = 0; c <= again; c++) { g.pad(0, { aim: aim || [0, 0, 1], go: go || [0, 0], hit: b, held: b }); if (!o_hold) { g.run(3, see); g.pad(0, { aim: aim || [0, 0, 1], go: go || [0, 0] }); } g.run(c < again ? wait : 300, see); }
  return { m, r, y, ko, pct: g.see(1).pct };
};
const P = [0, 30, 60, 90, 110, 130, 150, 180];
const line = (name, k, b, o = {}) => console.log(name.padEnd(26), P.map((p) => { const q = shot(k, b, p, o); return (q.ko ? 'KO ' : '   ') + q.m.toFixed(0).padStart(3) + '/' + q.r.toFixed(0).padEnd(3); }).join(' '));
console.log('\nlaunch m/s / metres carried, no steering by the victim. percent before:'); console.log(' '.repeat(26), P.map((p) => String(p).padStart(10)).join(''));
line('VANE Q', 0, B.Q); line('VANE R from a stand', 0, B.R, { d: 6 });
line('VANE R at 20 m/s', 0, B.R, { d: 12, pre: (g) => g.push(0, [0, 2, 20]) });
line('BASTION blow 1', 1, B.ATTACK, {}); line('BASTION string', 1, B.ATTACK, { o_hold: 1 }); line('BASTION Q', 1, B.Q, { d: 11 }); line('BASTION E', 1, B.E, { d: 5, go: [0, 1] }); line('SERA Q', 2, B.Q, { d: 8, aim: [0, -0.06, 1] });
line('SERA R', 2, B.R, { d: 6 }); line('KAEL blow 1', 3, B.ATTACK); line('KAEL string', 3, B.ATTACK, { o_hold: 1 }); line('KAEL Q', 3, B.Q, { d: 6 }); line('KAEL R landing', 3, B.R, { d: 3, aim: [0, -1, 0.5] });
console.log('\nstrings with the button held, from 0 / 60 / 120 %: percent and launch of the best blow, ticks');
for (let k = 0; k < 4; k++) for (const p of [0, 60, 120]) { const g = lab(); g.put(0, k, [0, 0, 0]); g.put(1, 3, [0, 0, k & 1 ? 2.2 : 8], { pct: p }); g.run(3); let m = 0; const hits = []; for (let t = 0; t < 110; t++) { const v = g.see(1), d = [v.p[0] - g.see(0).p[0], v.p[1] + 1 - g.see(0).p[1] - 1.5, v.p[2] - g.see(0).p[2]]; g.pad(0, { aim: d, held: B.ATTACK, hit: t ? 0 : B.ATTACK, go: [0, 1] }); g.run(1); for (const e of g.see(0).ev) if (e.kind === 'HIT') hits.push(t + ':' + e.mag.toFixed(0)); } console.log(HERO[k].padEnd(9), String(p).padEnd(4), '->', g.see(1).pct.toFixed(0).padStart(4), '%  ', hits.join(' ')); }
