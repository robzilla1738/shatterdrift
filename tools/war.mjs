// Plays whole matches without a picture and counts what happened.
//   node tools/war.mjs [n=8] [seed=1] [jobs=2] [tier=2] [size=3] [map=war] [mirror=1] [out=file.json] [csv of overrides, e.g. len=600]
// Every match is a random three against three out of five; the table gives win rate, points a hero is worth, and how fights end.
import { fork } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
const arg = Object.fromEntries(process.argv.slice(2).map((a) => a.split('='))), num = (k, d) => (k in arg ? +arg[k] : d)
const HEROES = ['wren', 'vane', 'bastion', 'sera', 'kael']
if (!process.send) {
  const n = num('n', 8), jobs = Math.min(num('jobs', 2), n), dir = join(tmpdir(), 'shatterdrift-war'), file = join(dir, `sim-${process.pid}.mjs`); mkdirSync(dir, { recursive: true })
  const { rolldown } = await import('rolldown'), b = await rolldown({ input: arg.entry ?? new URL('./war.entry.ts', import.meta.url).pathname, resolve: { modules: [new URL('../node_modules', import.meta.url).pathname] }, platform: 'node', logLevel: 'silent' }); await b.write({ file, format: 'esm', codeSplitting: false })
  let next = 0; const all = [], t0 = Date.now()
  await Promise.all(Array.from({ length: jobs }, () => new Promise((done) => { const c = fork(process.argv[1], process.argv.slice(2).concat('file=' + file)); const give = () => { if (next < n) c.send(num('seed', 1) + next++); else { c.kill(); done() } }; c.on('message', (r) => { if (r.ready) return give(); all.push(r); process.stderr.write(`${all.length}/${n} ${r.score.join(':')} ${r.ms}ms\n`); give() }); c.on('exit', (x) => { if (x) { console.error('a job died'); done() } }) })))
  if (arg.out) writeFileSync(arg.out, JSON.stringify(all)); report(all, (Date.now() - t0) / 1000)
} else {
  const S = await import(pathToFileURL(arg.file).href)
  process.on('message', (seed) => process.send(S.play({ seed, tier: num('tier', 2), size: num('size', 3), map: arg.map ?? 'war', len: num('len', 1800), low: num('low', -1) }))); process.send({ ready: 1 })
}
function report(all, took) {
  const med = (a, q = 0.5) => { const b = [...a].sort((x, y) => x - y); return b.length ? b[Math.min(Math.floor(b.length * q), b.length - 1)] : 0 }, avg = (a) => a.reduce((x, y) => x + y, 0) / Math.max(a.length, 1), pc = (x) => (100 * x).toFixed(0) + '%', f1 = (x) => x.toFixed(1)
  const mins = all.reduce((a, r) => a + r.t / 60, 0), how = {}, src = {}, ev = {}, kit = {}; let kos = 0
  for (const r of all) { kos += r.kos; for (const k in r.how) how[k] = (how[k] ?? 0) + r.how[k]; for (const k in r.src) { const s = (src[k] ??= [0, 0]); s[0] += r.src[k][0]; s[1] += r.src[k][1] } for (const k in r.ev) ev[k] = (ev[k] ?? 0) + r.ev[k]; for (const k in r.kit) { const a = (kit[k] ??= { n: 0, hit: 0, dmg: 0, ko: 0 }), b = r.kit[k]; for (const q in a) a[q] += b[q] } }
  console.log(`\n${all.length} matches, ${took.toFixed(0)} s. ${f1(all.reduce((a, r) => a + r.t, 0) / all.length / 60)} min long. Score ${f1(avg(all.map((r) => Math.max(...r.score))))} to ${f1(avg(all.map((r) => Math.min(...r.score))))}; gap median ${pc(med(all.map(gap)))}, within a fifth ${pc(all.filter((r) => gap(r) <= 0.2).length / all.length)}. Lead changed ${f1(avg(all.map((r) => r.leads)))} times. Behind at 20:00 and won ${pc(avg(all.filter((r) => r.half >= 0).map((r) => +(r.half !== r.win))))}. Side 0 won ${pc(avg(all.map((r) => +(r.win === 0))))}`)
  console.log(`Knock-outs ${(kos / mins).toFixed(2)} a minute: ` + Object.entries(how).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${pc(v / kos)}`).join(', '))
  const c = all.flatMap((r) => r.contact), d = all.flatMap((r) => r.dull); console.log(`Contact before a fall: median ${f1(med(c))} s (a quarter under ${f1(med(c, 0.25))}, a quarter over ${f1(med(c, 0.75))}). Share of life spent fighting ${pc(avg(all.map((r) => r.busy)))}. Longest stretch with no blow in the match: median ${f1(med(d))} s, worst ${f1(Math.max(...d))} s. Time out ${pc(avg(all.map((r) => r.out)))}`)
  console.log('Points from (each side): ' + Object.entries(src).map(([k, v]) => `${k} ${f1((v[0] + v[1]) / all.length / 2)}`).join(', '))
  console.log('Events a match: ' + Object.entries(ev).map(([k, v]) => `${k} ${f1(v / all.length)}`).join(', '))
  const rows = HEROES.map((h) => { const s = all.flatMap((r) => r.f.filter((q) => q.kind === h).map((q) => ({ ...q, won: +(r.win === q.team) }))); return { hero: h, n: s.length, win: pc(avg(s.map((q) => q.won))), worth: f1(worth(all, h)), kos: f1(avg(s.map((q) => q.kos))), falls: f1(avg(s.map((q) => q.falls))), assists: f1(avg(s.map((q) => q.assists))), rescues: f1(avg(s.map((q) => q.rescues))), dealt: Math.round(avg(s.map((q) => q.dealt))), level: f1(avg(s.map((q) => q.level))) } }); console.table(rows)
  for (const h of HEROES) console.log(h.padEnd(8) + Object.entries(kit).filter(([k]) => k.startsWith(h + '.')).sort((a, b) => b[1].dmg - a[1].dmg).map(([k, v]) => `${k.slice(h.length + 1)} ${f1(v.n / all.length)}x ${pc(v.hit / Math.max(v.n, 1))} d${Math.round(v.dmg / all.length)} ko${f1(v.ko / all.length)}`).join(' | '))
}
function gap(r) { return Math.abs(r.score[0] - r.score[1]) / Math.max(...r.score, 1) }
/** Percent of a side's score that having this hero, rather than the average one, is worth: a fit over all matches, steadier than counting wins. */
function worth(all, h) {
  const X = all.map((r) => HEROES.map((q) => r.f.filter((f) => f.kind === q).reduce((a, f) => a + (f.team ? -1 : 1), 0))), y = all.map((r) => 100 * (r.score[0] - r.score[1]) / ((r.score[0] + r.score[1]) / 2)), n = 5, A = Array.from({ length: n }, (_, i) => Array.from({ length: n + 1 }, (_, j) => (j < n ? X.reduce((a, x) => a + x[i] * x[j], 0) + (i === j ? 2 : 0) : X.reduce((a, x, k) => a + x[i] * y[k], 0))))
  for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) if (k !== i) { const q = A[k][i] / A[i][i]; for (let j = i; j <= n; j++) A[k][j] -= q * A[i][j] }
  const b = A.map((r, i) => r[n] / r[i]), m = b.reduce((a, v) => a + v, 0) / n; return b[HEROES.indexOf(h)] - m
}
