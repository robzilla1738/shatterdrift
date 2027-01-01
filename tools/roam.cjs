// Runs, slides and jumps about a real map at random and reports anything odd. usage: node tools/roam.cjs <map 0|1> [seconds per start]
const { lab, B } = require('./simkit.cjs'); const map = +process.argv[2] || 0, secs = +process.argv[3] || 30;
const g = lab(); g.map(map); const marks = g.marks(), count = {}; let seed = 1; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
console.log('marks', marks.length, 'rails', g.rails().length, 'geysers', g.geysers().length);
let stuck = 0, falls = 0, top = 0, ticks = 0, low = 0, airless = 0, odd = [];
for (const [n, s] of marks.entries()) {
  g.put(0, n % 4, [s[1], s[2] + 0.2, s[3]]); g.put(1, 1, [s[1], s[2] + 60, s[3]]); let go = rnd() * 6.28, held = 0, jam = 0, last = g.see(0).p;
  for (let t = 0; t < secs * 60; t++) {
    if (rnd() < 0.02) go += (rnd() - 0.5) * 3; if (rnd() < 0.03) held ^= B.CROUCH; if (rnd() < 0.05) held ^= B.JUMP;
    g.pad(0, { go: [Math.sin(go), Math.cos(go)], aim: [Math.sin(go), 0, Math.cos(go)], held, hit: rnd() < 0.03 ? B.JUMP : rnd() < 0.01 ? B.DODGE : 0 }); g.steps(1); const q = g.see(0); ticks++;
    for (const e of q.ev) count[e.kind] = (count[e.kind] || 0) + 1;
    if (q.state === 9) { falls++; break; } if (!(Math.abs(q.p[0]) < 2000)) { odd.push('NaN at ' + last); break; }
    top = Math.max(top, q.h); const moved = Math.hypot(q.p[0] - last[0], q.p[1] - last[1], q.p[2] - last[2]); if (moved > 1.1 + Math.hypot(...q.v) / 60) odd.push('leap ' + moved.toFixed(1) + ' at ' + last.map((x) => x.toFixed(1)) + ' to ' + q.p.map((x) => x.toFixed(1)) + ' state ' + q.state + ' act ' + q.act + ' ' + q.ev.map((e) => e.kind) + ' v ' + q.v.map((x) => x.toFixed(1)));
    jam = moved < 0.02 && q.state !== 3 ? jam + 1 : 0; if (jam === 50) { stuck++; go += 2.5; } if (jam > 240) { odd.push('wedged at ' + q.p.map((x) => x.toFixed(1)) + ' state ' + q.state); break; } last = q.p;
  }
}
console.log('ticks', ticks, 'falls', falls, 'bumped to a stop', stuck, 'top m/s', top.toFixed(1)); console.log(count); console.log(odd.slice(0, 12).join('\n'));
for (const r of g.rails()) { g.put(0, 0, [r[0], r[1] + 0.3, r[2]]); g.pad(0, { hit: B.USE, aim: [r[3] - r[0], r[4] - r[1], r[5] - r[2]] }); g.run(1); g.pad(0, {}); let n = 0; g.run(1200, (s, i) => { if (s.state !== 6) { n = i; return false; } }); const s = g.see(0); console.log('rail', r[6].toFixed(0) + ' m', 'ticks', n, 'ends', Math.hypot(s.p[0] - r[3], s.p[2] - r[5]).toFixed(1), 'm from its end at', s.h.toFixed(1), 'm/s;', 'then', (g.run(200, (q) => q.ground ? false : undefined), g.see(0).state === 9 ? 'lost' : g.see(0).ground ? 'landed' : 'airborne')); }
for (const [n, c] of marks.entries()) if (c[0] === 4) { g.put(0, 0, [c[1], c[2] + 0.1, c[3]]); g.pad(0, {}); g.log.length = 0; let a = 0; g.run(500, (s, i) => { if (i > 30 && s.ground) { a = i; return false; } if (s.state === 9) return false; }); const s = g.see(0), to = marks.find((m) => m[6] === c[5]); console.log('cannon', n, '-> isle', c[5], s.state === 9 ? 'LOST' : 'down after ' + a + ' ticks', 'at', s.p.map((x) => x.toFixed(0)).join(' ')); }
