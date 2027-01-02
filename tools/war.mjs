// Plays whole matches without a picture and counts what happened.
//   node tools/war.mjs [person=novice|middling|skilled] [hero=wren] [n=8] [seed=1] [jobs=2] [tier=2] [size=3] [map=war] [mirror=1] [out=file.json] [csv of overrides, e.g. len=600]
// `out=` is written after every match; `read=a.json,b.json` prints the account of what is there so far.
// A move's line: how often it was used with a foe within fifteen metres (+ for travel), how often that struck, harm and knock-outs a match.
// Every match is a random three against three out of five; the table gives win rate, points a hero is worth, and how fights end.
import { fork } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), num = (k, d) => (k in arg ? +arg[k] : d)
const HEROES = ['wren', 'vane', 'bastion', 'sera', 'kael']
if (arg.read) report(arg.read.split(',').flatMap((f) => JSON.parse(readFileSync(f, 'utf8'))), 0)
else if (!process.send) {
  const n = num('n', 8), jobs = Math.min(num('jobs', 2), n), dir = join(tmpdir(), 'shatterdrift-war'), file = join(dir, `sim-${process.pid}.mjs`); mkdirSync(dir, { recursive: true })
  const { rolldown } = await import('rolldown'), b = await rolldown({ input: arg.entry ?? new URL('./war.entry.ts', import.meta.url).pathname, resolve: { modules: [new URL('../node_modules', import.meta.url).pathname] }, platform: 'node', logLevel: 'silent' }); await b.write({ file, format: 'esm', codeSplitting: false })
  let next = 0; const all = [], t0 = Date.now()
  await Promise.all(Array.from({ length: jobs }, () => new Promise((done) => { const c = fork(process.argv[1], process.argv.slice(2).concat('file=' + file)); const give = () => { if (next < n) c.send(num('seed', 1) + next++); else { c.kill(); done() } }; c.on('message', (r) => { if (r.ready) return give(); all.push(r); if (arg.out) writeFileSync(arg.out, JSON.stringify(all)); process.stderr.write(`${all.length}/${n} ${r.score.join(':')} ${r.ms}ms\n`); give() }); c.on('exit', (x) => { if (x) { console.error('a job died'); done() } }) })))
  report(all, (Date.now() - t0) / 1000)
} else {
  const S = await import(pathToFileURL(arg.file).href)
  process.on('message', (seed) => process.send(S.play({ seed, tier: num('tier', 2), size: num('size', 3), map: arg.map ?? 'war', len: num('len', 1800), low: num('low', -1), person: arg.person, hero: arg.hero }))); process.send({ ready: 1 })
}
function report(all, took) {
  const med = (a, q = 0.5) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(Math.floor(b.length * q), b.length - 1)] : 0 }, avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(a.length, 1), pc = (x) => (100 * x).toFixed(0) + '%', f1 = (x) => x.toFixed(1)
  const mins = all.reduce((a, r) => a + r.t / 60, 0), how = {}, src = {}, ev = {}, kit = {}; let kos = 0
  for (const r of all) { kos += r.kos; for (const k in r.how) how[k] = (how[k] ?? 0) + r.how[k]; for (const k in r.src) { const s = (src[k] ??= [0, 0]); s[0] += r.src[k][0]; s[1] += r.src[k][1] } for (const k in r.ev) ev[k] = (ev[k] ?? 0) + r.ev[k]; for (const k in r.kit) { const a = (kit[k] ??= { n: 0, hit: 0, dmg: 0, ko: 0 }), b = r.kit[k]; for (const q in b) a[q] = (a[q] ?? 0) + b[q] } }
  console.log(`\n${all.length} matches, ${took.toFixed(0)} s. ${f1(all.reduce((a, r) => a + r.t, 0) / all.length / 60)} min long. Score ${f1(avg(all.map((r) => Math.max(...r.score))))} to ${f1(avg(all.map((r) => Math.min(...r.score))))}; gap median ${pc(med(all.map(gap)))}, within a fifth ${pc(all.filter((r) => gap(r) <= 0.2).length / all.length)}. Lead changed ${f1(avg(all.map((r) => r.leads)))} times. Behind at 20:00 and won ${pc(avg(all.filter((r) => r.half >= 0).map((r) => +(r.half !== r.win))))}. First squad won ${pc(avg(all.map((r) => +(r.win === 0))))}, the one that began at the land's first end ${pc(avg(all.map((r) => +((r.win === 0) !== !!r.swap))))}`)
  console.log(`Knock-outs ${(kos / mins).toFixed(2)} a minute: ` + Object.entries(how).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v / kos)}`).join(', '))
  const c = all.flatMap((r) => r.contact), d = all.flatMap((r) => r.dull); console.log(`Contact before a fall: median ${f1(med(c))} s (a quarter under ${f1(med(c, 0.25))}, a quarter over ${f1(med(c, 0.75))}). Share of life spent fighting ${pc(avg(all.map((r) => r.busy)))}. Longest stretch with no blow in the match: median ${f1(med(d))} s, worst ${f1(Math.max(...d))} s. Time out ${pc(avg(all.map((r) => r.out)))}`)
  const q3 = (a) => `${f1(med(a, 0.1))} / ${f1(med(a, 0.5))} / ${f1(med(a, 0.9))}`, F = all.flatMap((r) => r.falls), L = all.flatMap((r) => r.life), P3 = all.flatMap((r) => r.burst)
  console.log(`From three quarters to a tenth (tenth, half, nine tenths of falls): ${q3(F)} s; under 4 s ${pc(F.filter((x) => x < 4).length / F.length)}, under 6 s ${pc(F.filter((x) => x < 6).length / F.length)}. Most vitality lost in three seconds before a fall: ${pc(med(P3, 0.1))} / ${pc(med(P3))} / ${pc(med(P3, 0.9))}. A life lasts ${q3(L)} s`)
  const gaps = all.map((r) => { const t = [...new Set(r.beats.map((b) => b[0]))].concat(1800).sort((a, b) => a - b); let g = 0, at = 0; for (let i = 1; i < t.length; i++) if (t[i] - t[i - 1] > g) { g = t[i] - t[i - 1]; at = t[i - 1] } return [g, at] })
  console.log(`Beats: longest gap median ${med(gaps.map((g) => g[0]))} s, worst ${Math.max(...gaps.map((g) => g[0]))} s (from ${gaps.sort((a, b) => b[0] - a[0]).slice(0, 4).map((g) => `${g[1]}:+${g[0]}`).join(' ')}). Nothing at stake for over 20 s: ${f1(avg(all.map((r) => r.calm.filter((c) => c[1] > 20).length)))} times a match, longest ${Math.max(0, ...all.flatMap((r) => r.calm.map((c) => c[1])))} s; most often at ${Object.entries(all.flatMap((r) => r.calm.filter((c) => c[1] > 20).map((c) => Math.floor(c[0] / 120) * 2)).reduce((a, k) => (a[k] = (a[k] ?? 0) + 1, a), {})).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `min ${k} (${v})`).join(', ')}`)
  const lead = (r, t) => { const s = r.late[Math.floor(t / 10) - 1]; return s ? Math.sign(s[0] - s[1]) : 0 }, turn = (t) => pc(avg(all.filter((r) => lead(r, t)).map((r) => +(lead(r, t) > 0 !== (r.win === 0)))))
  console.log(`Turned round after 20:00 left ${turn(605)}, after 10:00 ${turn(1205)}, after 3:00 ${turn(1625)}, after 1:00 ${turn(1745)}. Gap at 3:00 ${pc(med(all.map((r) => { const s = r.late[162] ?? r.score; return Math.abs(s[0] - s[1]) / Math.max(...s, 1) })))}`)
  const me = all.map((r) => r.me), lone = all.flatMap((r) => r.lonely)
  console.log(`The first fighter${arg.person ? ` (a ${arg.person})` : ''}: won ${pc(avg(all.map((r) => +(r.win === 0))))}, ${f1(avg(me.map((q) => q.ko)))} knock-outs and ${f1(avg(me.map((q) => q.aid)))} helped (friends ${f1(avg(me.map((q) => q.ally)))}), ${f1(avg(me.map((q) => q.falls)))} falls, saved ${f1(avg(me.map((q) => q.resc)))} times. Out of everything for over 20 s ${f1(lone.length / all.length)} times, longest ${f1(Math.max(0, ...lone))} s`)
  console.log('Points from (each side): ' + Object.entries(src).map(([k, v]) => `${k} ${f1((v[0] + v[1]) / all.length / 2)}`).join(', '))
  { const len = [[], []]; for (const r of all) { let n = -1, at = 0; for (const [t, what] of r.beats) if (what === 'titanWakes') { n++; at = t } else if (what === 'titanFalls' && n >= 0 && n < 2) len[n].push(t - at) } console.log(`The Titan: first fight ${q3(len[0])} s, second ${q3(len[1])} s; ${pc(avg(all.map((r) => { const s = r.src.titan ?? [0, 0]; return Math.max(...s) / Math.max(...r.score, 1) })))} of the better score came from it`) }
  console.log('Events a match: ' + Object.entries(ev).map(([k, v]) => `${k} ${f1(v / all.length)}`).join(', '))
  const rows = HEROES.map((h) => { const s = all.flatMap((r) => r.f.filter((q) => q.kind === h).map((q) => ({ ...q, won: +(r.win === q.team) }))); return { hero: h, n: s.length, win: pc(avg(s.map((q) => q.won))), worth: f1(worth(all, h)), kos: f1(avg(s.map((q) => q.kos))), falls: f1(avg(s.map((q) => q.falls))), assists: f1(avg(s.map((q) => q.assists))), rescues: f1(avg(s.map((q) => q.rescues))), dealt: Math.round(avg(s.map((q) => q.dealt))), level: f1(avg(s.map((q) => q.level))) } }); console.table(rows)
  for (const h of HEROES) console.log(h.padEnd(8) + Object.entries(kit).filter(([k]) => k.startsWith(h + '.')).sort((a, b) => b[1].dmg - a[1].dmg).map(([k, v]) => `${k.slice(h.length + 1)} ${f1(v.n / all.length)}x${v.away ? `+${f1(v.away / all.length)}` : ''} ${pc(v.hit / Math.max(v.n, 1))} d${Math.round(v.dmg / all.length)} ko${f1(v.ko / all.length)}`).join(' | '))
}
function gap(r) { return Math.abs(r.score[0] - r.score[1]) / Math.max(...r.score, 1) }
/** Percent of a side's score that having this hero, rather than the average one, is worth: a fit over all matches, steadier than counting wins. */
function worth(all, h) {
  const X = all.map((r) => HEROES.map((q) => r.f.filter((f) => f.kind === q).reduce((a, f) => a + (f.team ? -1 : 1), 0))), y = all.map((r) => 100 * (r.score[0] - r.score[1]) / ((r.score[0] + r.score[1]) / 2)), n = 5, A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (j < n ? X.reduce((a, x) => a + x[i] * x[j], 0) + (i === j ? 2 : 0) : X.reduce((a, x, k) => a + x[i] * y[k], 0))))
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) if (k !== i) { const q = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= q * A[i][j] }
  const b = A.map((r, i) => r[n] / r[i]), m = b.reduce((a, v) => a + v, 0) / n; return b[HEROES.indexOf(h)] - m
}
