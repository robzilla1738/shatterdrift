// Bots against bots, whole matches unseen, and what came of them.
// usage: node tools/bots.cjs <prism|breach> [matches=8] [tiers=11,02,21,..] [first seed=1]     e.g. node tools/bots.cjs prism 12 11,22,02
// TRACE=seat,from,to prints one fighter's thoughts between two seconds. WATCH=1 lists every fall nobody caused. Needs release/shatterdrift.wasm (sh build.sh).
const fs = require('fs'), path = require('path'), { performance: P } = require('perf_hooks');
const mod = new WebAssembly.Module(fs.readFileSync(process.env.WASM || path.join(__dirname, '../release/shatterdrift.wasm')));
const HERO = ['VANE', 'BASTION', 'SERA', 'KAEL'], TIER = ['Initiate', 'Challenger', 'Grandmaster'], HOW = ['ring', 'abyss', 'shatter', 'sky', 'broken'];
const open = (args) => {
  const e = new WebAssembly.Instance(mod, {}).exports; if (e.__wasm_call_ctors) e.__wasm_call_ctors();
  const N = 65536, q = e.blood_alloc(N * 4, 16) >>> 0, mem = () => new Float32Array(e.memory.buffer, q, N); mem().set(args);
  const t = P.now(), h = e.vm_bots_open(q, args.length), born = P.now() - t;
  return { e, born, run: (n, think = 1) => { const t = e.vm_bots_run(h, n, think, q, N), m = mem(), a = []; for (let k = 0; k < m[0]; k++) a.push([...m.slice(1 + k * 7, 8 + k * 7)]); return [t, a]; }, ray: (...a) => { mem().set(a); return e.vm_bots_ray(h, q, 6); }, peek: (i) => { e.vm_bots_peek(h, i, q, 28); return [...mem().slice(0, 28)]; } };
};
module.exports = { open };
if (require.main !== module) return;
const [what = 'prism', count = 8, tiers = '11', first = 1] = process.argv.slice(2), mode = what === 'breach' ? 2 : 1, sets = tiers.split(',');
const sum = { kos: 0, self: 0, how: {}, by: {}, len: [], over: 0, hero: HERO.map(() => ({ seats: 0, wins: 0, ko: 0, fall: 0, dealt: 0, ticks: 0, out: 0, back: 0 })), pair: {}, tier: TIER.map(() => [0, 0, 0, 0, 0, 0, 0]), ev: {}, us: 0, ticks: 0, worst: 0, idle: 0, alive: 0, still: 0, turns: 0, lone: 0, jerk: 0 };
const trace = (process.env.TRACE || '').split(',').map(Number), fmt = (x) => x.toFixed(1);
for (let n = 0; n < +count; n++) {
  const seed = +first + n, t = sets[n % sets.length], g = open([mode, seed, +t[0], +t[1], ...Array(18).fill(9)]), N = g.peek(100)[8] > 6 ? 18 : 6; let ticks = 0; if (!n) console.log('survey: nodes, links, rim', g.peek(100).slice(5, 8), 'opened in', g.born.toFixed(0), 'ms');
  const step = trace.length > 2 ? 5 : 60; let last = {};
  for (;;) {
    const a = P.now(), [k, ev] = g.run(step), us = (P.now() - a) * 1000 / Math.max(k, 1); ticks += k; sum.us += us * k; sum.ticks += k; sum.worst = Math.max(sum.worst, us);
    for (const [kind, who, other, x, at, act, mag] of ev) {
      if (kind === 3 && other < N) { sum.kos++; sum.how[HOW[x]] = (sum.how[HOW[x]] || 0) + 1; if (who > 999) { sum.self++; if (process.env.WATCH) { const w = last[other]; console.log(`  seed ${seed} ${fmt(at)} s: ${HERO[g.peek(other)[9]]} seat ${other} fell unaided ${HOW[x]}, a second before at ${w && w.map(fmt)}`); } } else { const k = (who < N ? HERO[g.peek(who)[9]] : 'BEAST') + ' ' + ['-', 'basic', 'Q', 'W', 'E', 'R', 'dodge', '', 'riposte', 'knee', '', 'slam', 'sweep', 'roar', 'beam'][act]; sum.by[k] = (sum.by[k] || 0) + 1; } }
      else { const nm = { 11: 'tech', 30: 'rescue', 24: 'deflect', 15: 'parry', 29: 'spike', 16: 'rail', 18: 'geyser', 1: 'wall', 7: 'slide', 0: 'hit' }[kind] || (kind === 12 && who < N ? HERO[g.peek(who)[9]][0] + ['', 'basic', 'Q', 'W', 'E', 'R'][act] : kind === 28 && mode === 2 && x > 2 && x < 14 ? 'match' + x : 0); if (nm) sum.ev[nm] = (sum.ev[nm] || 0) + 1; }
    }
    for (let i = 0; i < N; i++) last[i] = g.peek(i).slice(0, 8);
    if (trace.length > 2 && ticks / 60 >= trace[1] && ticks / 60 <= trace[2]) { const f = g.peek(trace[0]), b = g.peek(200 + trace[0]); console.log(`${fmt(ticks / 60)} ${HERO[f[9]]} p ${f.slice(0, 3).map(fmt)} v ${f.slice(3, 6).map(fmt)} ${f[6].toFixed(0)}% st ${f[7]} act ${f[8]} gr ${f[26]} stun ${f[27]} | foe ${b[0]} far ${fmt(b[1])} spot ${b.slice(2, 5).map(fmt)} walk ${b[5]} path ${b[7]}/${b[6]} link_t ${b[8]} age ${b[22]} off ${b[9]} sure ${b[10]} to ${b.slice(11, 14).map(fmt)} plan ${b.slice(14, 17)} cast ${b[17]} go ${b.slice(18, 20).map(fmt)} held ${b[20]} catch ${b[24]} free ${b[25]} link ${b[27]}`); }
    if (trace.length > 2 && ticks / 60 > trace[2]) return;
    if (g.peek(100)[1] || k === 0 || ticks > 60 * 60 * 32) break;
  }
  const m = g.peek(100); sum.turns += m[10]; sum.lone += m[11]; sum.jerk += m[12]; const F = [...Array(N)].map((_, i) => g.peek(i)); if (m[1]) { sum.over++; sum.len.push(m[0] / 60); }
  for (const f of F) { const h = sum.hero[f[9]], w = m[2] === f[10]; h.seats++; if (w) h.wins++; h.ko += f[12]; h.fall += f[13]; h.dealt += f[15]; h.ticks += f[20]; h.out += f[16]; h.back += f[17]; const T = sum.tier[f[11]]; T[0]++; if (w) T[1]++; T[2] += f[16]; T[3] += f[17]; T[4] += f[18]; T[5] += f[19]; sum.alive += f[20]; sum.idle += f[21]; if (f[23] > sum.still) { sum.still = f[23]; sum.at = `seed ${seed} seat ${F.indexOf(f)} until ${fmt(f[22])} s`; } if (F.some((v) => v.some((x) => !Number.isFinite(x)))) console.log('NOT A NUMBER'); }
  if (mode === 1) { const k = t; sum.pair[k] = sum.pair[k] || [0, 0]; sum.pair[k][m[2] === 0 ? 0 : 1]++; }
  console.log(`seed ${seed} tiers ${t}: ${fmt(m[0] / 60)} min, ${mode === 1 ? m[3] + ':' + m[4] : 'squad ' + m[2] + ' act ' + m[9]} | ${F.slice(0, 6).map((f) => HERO[f[9]][0] + ' ' + f[12] + '/' + f[13] + '/' + f[14]).join('  ')}`);
}
const pc = (a, b) => b ? (100 * a / b).toFixed(0) + '%' : '-';
console.log(`\n${sum.over}/${count} finished; minutes ${sum.len.map(fmt).join(' ')}; mean ${fmt(sum.len.reduce((a, b) => a + b, 0) / Math.max(1, sum.len.length))}`);
console.log(`falls ${sum.kos}: ${Object.entries(sum.how).map(([k, v]) => k + ' ' + v).join(', ')}; unaided ${sum.self} (${pc(sum.self, sum.kos)})`);
console.log('by', Object.entries(sum.by).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + v).join(', '));
for (const [k, h] of sum.hero.entries()) console.log(HERO[k].padEnd(8), `won ${pc(h.wins, h.seats)} of ${h.seats} | KO ${(h.ko / h.seats).toFixed(1)} fell ${(h.fall / h.seats).toFixed(1)} dealt/min ${(h.dealt / h.ticks * 3600).toFixed(0)} | thrown out ${h.out}, back ${pc(h.back, h.out)}`);
for (const [k, h] of sum.tier.entries()) if (h[0]) console.log(TIER[k].padEnd(12), `won ${pc(h[1], h[0])} of ${h[0]} | thrown out ${h[2]} back ${pc(h[3], h[2])}; out alone ${h[4]} back ${pc(h[5], h[4])}`);
if (mode === 1) console.log('first squad : second squad by tiers', JSON.stringify(sum.pair));
console.log(Object.entries(sum.ev).sort((a, b) => b[1] - a[1]).map(([k, v]) => k + ' ' + (v / sum.ticks * 3600).toFixed(1)).join(', '), '(a minute)');
console.log(`sharp reversals ${(sum.turns / sum.alive * 60).toFixed(2)} a second each (${(sum.jerk / sum.alive * 60).toFixed(2)} within one tick), further than 28 m from any foe ${pc(sum.lone, sum.alive)}`);
console.log(`idle ${pc(sum.idle, sum.alive)} of time alive, longest stand ${fmt(sum.still / 60)} s (${sum.at}); ${(sum.us / sum.ticks).toFixed(0)} us a tick with sim and rules, worst second ${(sum.worst / 1000).toFixed(2)} ms`);
