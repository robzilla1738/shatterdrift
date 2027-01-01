// From what percent does each blow end someone on the real Coliseum? The victim steers, recovers and is struck from several places about mid-stage,
// each in four directions. usage: node tools/ends.cjs [victim hero 0..3 = 3] [radius = 16]      prints the lower quartile, median and upper quartile
const { lab, B, HERO } = require('./simkit.cjs'); const vic = +(process.argv[2] || 3), R = +(process.argv[3] || 16);
const MOVES = { 'VANE R stand': [0, B.R, { d: 6 }], 'VANE R at 20 m/s': [0, B.R, { d: 9, v: 20 }], 'VANE charged shot': [0, B.ATTACK, { d: 8, charge: 1, min: 10 }], 'BASTION string': [1, B.ATTACK, { hold: 1, min: 20 }], 'BASTION E': [1, B.E, { d: 4, go: 1 }], 'SERA string': [2, B.ATTACK, { hold: 1, d: 7, min: 14 }], 'SERA R': [2, B.R, { d: 6, min: 20 }], 'KAEL string': [3, B.ATTACK, { hold: 1, min: 18 }], 'KAEL R beside': [3, B.R, { d: 3, down: 1 }], 'KAEL Q': [3, B.Q, { d: 5 }] };
const g = lab(); g.map(0); const spots = [];
for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6 + 0.3; g.put(0, 3, [Math.sin(a) * R, 12, Math.cos(a) * R]); g.put(1, 0, [0, 30, 0]); g.pad(0, {}); g.pad(1, {}); g.run(90); const s = g.see(0); if (s.ground && !s.falls) spots.push(s.p); }
const ends = (k, b, o, at, yaw, pct) => {
  const f = [Math.sin(yaw), 0, Math.cos(yaw)], d = o.d || 2.2; for (let i = 0; i < 2; i++) { g.pad(i, {}); g.run(1); }
  g.put(0, k, at, { yaw }); g.put(1, vic, [at[0] + f[0] * d, at[1] + 1.2, at[2] + f[2] * d], { pct }); g.run(36); const q = g.see(1).p; if (!g.see(1).ground || Math.abs(q[1] - at[1]) > 1.6 || Math.hypot(q[0] - at[0], q[2] - at[2]) < d * 0.7) return -1;
  if (o.charge) { /* a full slide's worth, won on the spot */ g.push(0, [f[0] * 17, 0, f[2] * 17]); g.put(0, k, [at[0] - f[0] * 12, at[1] + 0.3, at[2] - f[2] * 12], { yaw }); g.pad(0, { go: [f[0], f[2]], aim: f, held: B.CROUCH }); g.push(0, [f[0] * 17, -1, f[2] * 17]); g.run(50); if (g.see(0).charge < 0.25) return -1; }
  if (o.v) g.push(0, [f[0] * o.v, 1, f[2] * o.v]);
  const aim = () => { const a = g.see(0).p, v = g.see(1).p, e = [v[0] - a[0], v[1] + 1 - a[1] - 1.5, v[2] - a[2]]; return o.down ? [f[0], -1.6, f[2]] : e; }; let hit = 0, used = 0;
  for (let i = 0; i < 420; i++) {
    const v = g.see(1); if (v.falls || v.state === 9) return 1; hit = hit || v.mag > (o.min || 10) ? 1 : 0; if (!hit && i > 130) return -1;
    g.pad(0, { aim: aim(), go: o.go ? [f[0], f[2]] : [0, 0], held: o.hold && !hit ? B.ATTACK : i < 3 ? b : 0, hit: i === 0 ? b : 0 });
    const l = Math.hypot(v.p[0], v.p[2]) || 1, inn = [-v.p[0] / l, -v.p[2] / l]; // steers for the middle, then jumps, dodges and uses what it has
    if (hit) g.pad(1, { go: inn, aim: [inn[0], 0.9, inn[1]], held: v.stop > 0 && v.v[1] > 20 ? B.CROUCH : B.JUMP, hit: !v.stun && v.v[1] < 0 && l > 30 ? (i % 16 === 0 ? B.JUMP : i % 16 === 8 ? B.DODGE : i % 48 === 20 ? B.E : 0) : 0 });
    g.run(1); if (v.ground && !v.stun && !v.stop && hit && i > 60) return 0;
  } return 0;
};
console.log(`${HERO[vic]} struck from ${spots.length} places ${R} m out, percent before the blow that ends it (quartiles; "-" is never by 300)`);
for (const [n, [k, b, o]] of Object.entries(MOVES)) { const a = []; for (const at of spots) for (let y = 0; y < 4; y++) { let r = 301, miss = 0; for (let p = 40; p <= 300; p += 20) { const e = ends(k, b, o, at, y * Math.PI / 2 + 0.2, p); if (e < 0) { miss++; if (miss > 2) break; continue; } if (e) { r = p; break; } } if (miss < 3) a.push(r); } a.sort((x, y) => x - y); const q = (f) => { const v = a[Math.floor(f * a.length)]; return v > 300 ? '-' : v; }; console.log(n.padEnd(20), String(q(0.25)).padStart(5), String(q(0.5)).padStart(5), String(q(0.75)).padStart(5), ` of ${a.length}`); }
