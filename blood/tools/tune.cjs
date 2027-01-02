// Is percent danger? Whole bot matches watched blow by blow: percent at each KO, what ended it, how long strings run, how long a life lasts.
// usage: node tools/tune.cjs <prism|breach> [matches=6] [tiers=11,22,..] [first seed=1]      prints one table; WHY=1 lists every KO under 45%, LONG=1 every string over 8 blows
// SAVE=file writes the raw counts, JOIN=a,b,.. prints the table of several saved runs together.
const fs = require('fs'), HERO = ['VANE', 'BASTION', 'SERA', 'KAEL'], HOW = ['ring', 'abyss', 'shatter', 'sky', 'broken'], ACT = ['-', 'basic', 'Q', 'W', 'E', 'R', 'dodge', '', 'riposte', 'knee', '', 'slam', 'sweep', 'roar', 'beam'];
const q = (a, p) => { if (!a.length) return 0; const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; }, f0 = (x) => x.toFixed(0), f1 = (x) => x.toFixed(1);
let T = { games: 0, over: 0, min: [], ticks: 0, kos: [], strings: [], life: [], win: [0, 0, 0, 0], seat: [0, 0, 0, 0], dmg: {}, ev: {}, stands: [], tierwin: {}, alive: 0, idle: 0, slide: 0, rail: 0, made: [0, 0, 0, 0], lost: [0, 0, 0, 0] };
const add = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
function play(what, count, tiers, first) {
  const { open } = require('./bots.cjs'), mode = what === 'breach' ? 2 : 1, sets = String(tiers).split(',');
  for (let n = 0; n < count; n++) {
    const seed = first + n, t = sets[n % sets.length], g = open([mode, seed, +t[0], +t[1], ...Array(18).fill(9)]), N = g.peek(100)[8] > 6 ? 18 : 6, kind = [...Array(N)].map((_, i) => g.peek(i)[9]), S = [...Array(N)].map(() => ({ pct: 0, n: 0, at: -9, born: -1, first: -1, moves: '', last: null }));
    const close = (s) => { if (s.n) { T.strings.push(s.n); if (s.n > 8 && process.env.LONG) console.log(`  seed ${seed} ${f1(s.at)} s: ${s.n} blows ${s.moves}`); } s.n = 0; s.moves = ''; };
    let ticks = 0;
    for (;;) {
      const [k, ev] = g.run(20); ticks += k;
      for (const [kd, who, other, x, at, a, mag] of ev) { const act = a % 16, link = a >> 4; // blows carry the length of their string above the move
        if (kd === 0 && other < N) {
          const s = S[other], d = x - s.pct, m = who < N ? HERO[kind[who]] + ' ' + ACT[act] : 'BEAST'; s.pct = x; if (d > 0) { add(T.dmg, m, d); }
          if (s.first < 0) s.first = at;
          if (at - s.at > 1.2 || link === 1) close(s); s.n = Math.max(s.n, link, 1); s.at = at; s.moves += (who < N ? HERO[kind[who]][0] : 'X') + (ACT[act] || '-')[0]; s.last = [m, mag, at];
        } else if (kd === 29 && S[other]) S[other].spike = at;
        else if (kd === 3 && other < N) {
          const s = S[other], p = g.peek(other)[6]; close(s);
          T.kos.push({ k: kind[other], pct: p, how: x, by: who < N ? HERO[kind[who]] + ' ' + ACT[act] : who > 999 ? 'nobody' : 'BEAST', spike: at - (s.spike || -99) < 4, mag: s.last ? s.last[1] : 0, lag: s.last ? at - s.last[2] : 99 });
          if (s.first >= 0) T.life.push(at - s.first);
          if (p < 45 && process.env.WHY) console.log(`  seed ${seed} ${f1(at)} s: ${HERO[kind[other]]} at ${f0(p)}% ${HOW[x]} by ${who > 99 ? 'nobody' : HERO[kind[who]]} ${ACT[act]}, last blow ${s.last && s.last[0]} ${s.last && f0(s.last[1])} m/s ${s.last && f1(at - s.last[2])} s before, spiked ${at - (s.spike || -99) < 4}`);
          Object.assign(s, { pct: 0, first: -1, last: null, spike: -99 });
        } else { const nm = { 11: 'tech', 30: 'rescue', 24: 'deflect', 15: 'parry', 29: 'spike', 16: 'rail', 18: 'geyser', 1: 'wall', 7: 'slide', 10: 'walljump' }[kd]; if (nm) add(T.ev, nm); }
      }
      if (ticks % 60 === 0 || k < 20) for (let i = 0; i < N; i++) S[i].pct = g.peek(i)[6];
      if (g.peek(100)[1] || k === 0 || ticks > 60 * 60 * 32) break;
    }
    const m = g.peek(100); T.games++; T.ticks += ticks; if (m[1]) { T.over++; T.min.push(m[0] / 60); }
    for (let i = 0; i < N; i++) { const f = g.peek(i), w = m[2] === f[10]; T.seat[kind[i]]++; T.made[kind[i]] += f[12]; T.lost[kind[i]] += f[13]; if (w) T.win[kind[i]]++; T.stands.push(f[23] / 60); T.alive += f[20]; T.idle += f[21]; }
    if (mode === 1) { T.tierwin[t] = T.tierwin[t] || [0, 0]; T.tierwin[t][m[2] === 0 ? 0 : 1]++; }
  }
}
function table() {
  const K = T.kos, p = K.map((x) => x.pct), share = (a) => `${f0(100 * a / Math.max(1, K.length))}%`, by = {}, how = {};
  for (const k of K) { add(by, k.by); add(how, HOW[k.how]); }
  console.log(`${T.over}/${T.games} over, minutes ${T.min.map(f1).join(' ')}; ${K.length} KOs, one every ${f1(T.ticks / 60 / Math.max(1, K.length))} s`);
  console.log(`percent at KO: median ${f0(q(p, 0.5))}, 10th ${f0(q(p, 0.1))}, 90th ${f0(q(p, 0.9))}, most ${f0(q(p, 1))} | ` + HERO.map((h, i) => { const a = K.filter((x) => x.k === i).map((x) => x.pct); return `${h} ${f0(q(a, 0.5))}/${f0(q(a, 0.9))}`; }).join('  '));
  const low = K.filter((x) => x.pct < 40); console.log(`KOs under 40%: ${low.length}, of them spiked ${low.filter((x) => x.spike).length}, unaided ${low.filter((x) => x.by === 'nobody').length}; unaided in all ${share(by.nobody || 0)}`);
  console.log('causes: ' + Object.entries(how).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${share(v)}`).join(', ') + ' | by ' + Object.entries(by).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  const s = T.strings; console.log(`strings: ${s.length}, 90th ${q(s, 0.9)}, 99th ${q(s, 0.99)}, longest ${q(s, 1)}, over eight ${(100 * s.filter((x) => x > 8).length / Math.max(1, s.length)).toFixed(1)}%`);
  console.log(`first blow to KO: median ${f0(q(T.life, 0.5))} s, 10th ${f0(q(T.life, 0.1))}, 90th ${f0(q(T.life, 0.9))}`);
  console.log('won: ' + HERO.map((h, i) => `${h} ${f0(100 * T.win[i] / Math.max(1, T.seat[i]))}% of ${T.seat[i]}`).join(', ') + ' | made/lost ' + HERO.map((h, i) => `${h} ${(T.made[i] / Math.max(1, T.lost[i])).toFixed(2)}`).join(' ') + ' | squads by tiers ' + JSON.stringify(T.tierwin));
  const all = Object.values(T.dmg).reduce((a, b) => a + b, 0); console.log('percent dealt by: ' + Object.entries(T.dmg).sort((a, b) => b[1] - a[1]).slice(0, 18).map(([k, v]) => `${k} ${f0(100 * v / all)}`).join(', '));
  console.log('a minute: ' + Object.entries(T.ev).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${f1(v / T.ticks * 3600)}`).join(', ') + `; idle ${f1(100 * T.idle / T.alive)}%, longest stand ${f1(q(T.stands, 1))} s, seats standing 10 s+ ${T.stands.filter((x) => x > 10).length}/${T.stands.length}`);
}
if (process.env.JOIN) { const A = process.env.JOIN.split(',').map((f) => JSON.parse(fs.readFileSync(f))); T = A[0]; for (const b of A.slice(1)) for (const k in T) { if (typeof T[k] === 'number') T[k] += b[k]; else if (['win', 'seat', 'made', 'lost'].includes(k)) T[k] = T[k].map((v, i) => v + b[k][i]); else if (Array.isArray(T[k])) T[k] = T[k].concat(b[k]); else for (const j in b[k]) { if (Array.isArray(b[k][j])) T[k][j] = (T[k][j] || [0, 0]).map((v, i) => v + b[k][j][i]); else add(T[k], j, b[k][j]); } } table(); } else { const a = process.argv; play(a[2] || 'prism', +(a[3] || 6), a[4] || '11', +(a[5] || 1)); if (process.env.SAVE) fs.writeFileSync(process.env.SAVE, JSON.stringify(T)); else table(); }
