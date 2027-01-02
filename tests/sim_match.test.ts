import { describe, expect, test } from 'vitest'
import { HEROES } from '../src/core/types'
import { chooseRelic, createMatch, snapshot, surrender, tickMatch, viewOf, type Sim } from '../src/sim'
import { B, MAP, hurt, lab, run, sound } from './lab'
const war = (seed = 5, o: object = {}) => createMatch({ mode: 'war', map: MAP, size: 3, hero: 'wren', tier: 2, seed, auto: true, ...o }) as Sim
const rng = (s: number) => () => { s = (s * 1664525 + 1013904223) | 0; return (s >>> 0) / 4294967296 }
const ALL = [B.JUMP, B.ATTACK, B.ALT, B.Q, B.E, B.R, B.SHIFT, B.CROUCH, B.RELIC, B.DODGE, B.USE]
function mash(m: Sim, r: () => number) { for (const p of m.pads) { if (r() < 0.1) p.held = ALL.reduce((a, b) => a | (r() < 0.3 ? b : 0), 0); if (r() < 0.25) p.hit = ALL[Math.floor(r() * ALL.length)]; if (r() < 0.05) p.go = { x: r() * 2 - 1, y: 0, z: r() * 2 - 1 }; if (r() < 0.1) { const a = { x: r() * 2 - 1, y: r() * 1.6 - 0.8, z: r() * 2 - 1 }, l = Math.hypot(a.x, a.y, a.z) || 1; p.aim = { x: a.x / l, y: a.y / l, z: a.z / l }; p.at = { x: a.x * 30, y: a.y * 30, z: a.z * 30 } } } }

describe('a whole match', () => {
  test('the same seed and presses give the same match, another seed another', () => {
    const go = (seed: number) => { const m = war(seed); for (let k = 0; k < 60 * 60; k++) tickMatch(m); return snapshot(m) }, a = go(5); expect(go(5) === a).toBe(true); expect(go(6) === a).toBe(false)
  }, 60000)
  test('thirty minutes of mashing: nothing breaks, the clock runs out, one side wins', () => {
    const m = war(11, { auto: false }), r = rng(9); for (const f of m.f) f.bot = false; let kos = 0, most = 0; const acts: number[] = []
    for (let k = 0; k < 60 * 2100 && m.phase !== 'over'; k++) { mash(m, r); tickMatch(m); for (const e of m.events) { if (e.k === 'ko') kos++; if (e.k === 'match' && e.what === 'act') acts.push(e.x) } for (const f of m.f) { if (!sound(f)) throw new Error(`${f.kind} ${f.act} ${f.stance} ${JSON.stringify(f.p)} ${JSON.stringify(f.v)}`) } for (const q of m.proj) if (!Number.isFinite(q.p.x + q.p.y + q.v.z)) throw new Error(q.kind); most = Math.max(most, m.proj.length + m.zones.length) }
    expect(m.phase).toBe('over'); expect(m.t).toBeGreaterThan(1800); expect([0, 1]).toContain(m.winner); expect(acts).toEqual([1, 2, 3]); expect(kos).toBeGreaterThan(20); expect(most).toBeLessThan(160)
  }, 240000)
  test('a tick of three against three is well under a millisecond', () => { const m = war(3); for (let k = 0; k < 1800; k++) tickMatch(m); const t = performance.now(); for (let k = 0; k < 3600; k++) tickMatch(m); const ms = (performance.now() - t) / 3600; console.log('tick', ms.toFixed(3), 'ms'); expect(ms).toBeLessThan(0.8) }, 60000)
})
describe('the rules', () => {
  test('nobody moves during the count; then it begins', () => { const m = war(2); const at = m.f.slice(0, 6).map((f) => ({ ...f.p })); const e = run(m, 290); m.f.slice(0, 6).forEach((f, i) => expect(Math.hypot(f.p.x - at[i].x, f.p.z - at[i].z)).toBeLessThan(0.4)); expect(m.clock).toBe(1800); expect(e.filter((x) => x.k === 'match' && x.what === 'count').length).toBe(4); expect(run(m, 20).some((x) => x.k === 'match' && x.what === 'go')).toBe(true) })
  test('a well is taken by standing in it, pays, and mends its owners', () => { const m = war(2, { auto: false }); for (const f of m.f) { f.bot = false; if (f.idx > 0 && f.idx < 6) { f.stance = 'dead'; f.backT = 1e9 } } run(m, 310); m.f[0].p = { x: 0, y: 0, z: 0 }; const e = run(m, 60 * 9); expect(e.some((x) => x.k === 'match' && x.what === 'goalTaken' && x.team === 0)).toBe(true); const s = m.score[0]; hurt(m.f[0], 90); const h = m.f[0].hp; run(m, 60 * 11); expect(m.score[0]).toBeGreaterThan(s); expect(m.f[0].hp).toBeGreaterThan(h + 20) })
  test('a fallen hero is back in four to seven seconds, whole and for a moment safe', () => { const m = war(4); for (const f of m.f) f.bot = false; run(m, 310); m.f[1].p.y = -40; m.f[1].grounded = false; run(m, 2); expect(m.f[1].stance).toBe('dead'); expect(m.f[1].backT).toBeGreaterThan(3.8); expect(m.score[1]).toBeGreaterThan(0); run(m, 60 * 4 - 10); expect(m.f[1].stance).toBe('dead'); run(m, 190); expect(m.f[1].stance).not.toBe('dead'); expect(m.f[1].hp).toBe(m.f[1].hpMax) })
  test('a tie goes on until somebody scores', () => { const m = war(4); for (const f of m.f) f.bot = false; run(m, 310); m.clock = 0.05; run(m, 10); expect(m.phase).toBe('overtime'); m.f[1].p.y = -40; m.f[1].grounded = false; run(m, 3); expect(m.phase).toBe('over'); expect(m.winner).toBe(1) })
  test('a relic is offered to a person and taken, or falls to them in the end', () => { const m = war(4, { auto: false }); run(m, 310); m.clock = 1680.01; run(m, 3); const o = m.f[0].offer!; expect(o.ids.length).toBe(3); expect(m.f[1].relics.length).toBe(1); chooseRelic(m, 0, 2); expect(m.f[0].relics).toEqual([o.ids[2]]); expect(m.f[0].offer).toBe(null); m.clock = 1170.01; run(m, 60 * 26); expect(m.f[0].relics.length).toBe(2) })
  test('giving up ends it', () => { const m = war(4); surrender(m); expect(m.phase).toBe('over'); expect(m.winner).toBe(1) })
  test('the view slides between ticks and runs at the same pace at any frame rate', () => { const a = viewOf(lab()), b = viewOf(lab()); let n = 0, k = 0; for (let i = 0; i < 144; i++) n += a.step(1 / 144); for (let i = 0; i < 30; i++) k += b.step(1 / 30); expect(Math.abs(n - 60)).toBeLessThanOrEqual(1); expect(Math.abs(k - 60)).toBeLessThanOrEqual(1); a.m.pads[0].go = { x: 1, y: 0, z: 0 }; let x = a.f[0].p.x; for (let i = 0; i < 60; i++) { a.step(1 / 144); expect(a.f[0].p.x).toBeGreaterThanOrEqual(x - 1e-9); expect(a.f[0].p.x - x).toBeLessThan(0.1); x = a.f[0].p.x } })
  test('every hero can stand on either side', () => { for (const h of HEROES) { const m = war(7, { hero: h, squad: [[h, h], [h, h, h]] }); run(m, 900); for (const f of m.f) expect(sound(f)).toBe(true) } })
})
