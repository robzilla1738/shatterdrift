import { readFileSync, readdirSync, statSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Manifest } from '../src/audio/bank'

const DIR = new URL('../public/audio/', import.meta.url).pathname, man: Manifest = JSON.parse(readFileSync(DIR + 'manifest.json', 'utf8')), size = (f: string) => statSync(DIR + f).size
const packs = Object.entries(man.packs), names = new Set(packs.flatMap(([p, k]) => Object.keys(k.clips).map((n) => (p.startsWith('say_') ? `${p.slice(4)}.${n}` : n))))

describe('sound files', () => {
  it('have names and types that any host serves, and stay within 44.4 MB', () => {
    const all = readdirSync(DIR); for (const f of all) expect(f).toMatch(/\.(webm|mp3|json|js)$/)
    expect(all.reduce((s, f) => s + size(f), 0)).toBeLessThan(44.4e6)
  })
  it('hold every clip the manifest speaks of, each a stream of its own kind', () => {
    for (const [p, k] of packs) {
      const a = readFileSync(`${DIR}${p}.webm`), b = readFileSync(`${DIR}${p}.mp3`); expect([a.length, b.length]).toEqual(k.size)
      for (const [n, cs] of Object.entries(k.clips)) for (const c of cs) { expect(a.readUInt32BE(c[0]), n).toBe(0x1a45dfa3); expect(c[0] + c[1]).toBeLessThanOrEqual(a.length); expect(b[c[2]] === 0xff || b.toString('latin1', c[2], c[2] + 3) === 'ID3', n).toBe(true); expect(c[2] + c[3]).toBeLessThanOrEqual(b.length); expect(c[4], n).toBeGreaterThan(0.01) }
    }
  })
  it('hold every part of every song, and the fallback has each mood', () => {
    for (const [n, s] of Object.entries(man.songs)) {
      const a = readFileSync(`${DIR}${n}.webm`), f = s.alias ? man.songs[s.alias] : s, mp3 = size(`${s.alias ?? n}.mp3`)
      for (const p of s.parts) { expect(a.readUInt32BE(p[2]), n).toBe(0x1a45dfa3); expect(p[2] + p[3]).toBeLessThanOrEqual(a.length); expect(p[4] + p[5]).toBeLessThanOrEqual(size(`${n}.webm`) + mp3) }
      if (!n.startsWith('select')) for (const mood of new Set(s.parts.map((p) => p[0]))) expect(f.parts.some((p) => p[0] === mood && p[5] > 0), `${n} ${mood}`).toBe(true)
    }
  })
})
describe('cues', () => {
  const src = readFileSync(new URL('../src/audio/index.ts', import.meta.url).pathname, 'utf8'), pick = (r: RegExp) => [...new Set([...src.matchAll(r)].map((m) => m[1]))]
  it('name only sounds that exist', () => {
    const asked = [...pick(/\.(?:play|hold)\((?:[\w ]+, )?'(\w+)'/g), ...pick(/\.at\(m, '(\w+)'/g), ...[...src.matchAll(/^const (?:CAST|FIRE|ZONE|ZONE_END|ZONE_LOOP|SHOT_END|SHOT_LOOP|UI)[:\s][^=]*= \{([^}]*)\}/gm)].flatMap((m) => [...m[1].matchAll(/: '(\w+)'/g)].map((x) => x[1]))]
    expect(asked.length).toBeGreaterThan(90); expect(asked.filter((n) => !n.endsWith('_') && !names.has(n))).toEqual([])
  })
  it('give the announcer only lines he can speak', () => { const asked = pick(/this\.say\('([a-zA-Z]\w*)'[,)]/g); expect(asked.length).toBeGreaterThan(14); expect(asked.filter((n) => !names.has('herald.' + n))).toEqual([]) })
})

it('a crowd of announcer lines is trimmed, and never holds the game up', async () => {
  const { Sound } = (await import('../src/audio/index')) as any, s = Object.create(Sound.prototype)
  Object.assign(s, { ctx: { currentTime: 100 }, said: new Map(), lines: [], mix: {} }); let n = 0;
  for (const l of ['a', 'b', 'c', 'd', 'e', 'f']) { s.say(l, n++); expect(s.lines.length).toBeLessThanOrEqual(3) } expect(s.lines.map((l: any) => l.n)).toEqual(['f', 'e', 'd'])
})
