import { describe, expect, it } from 'vitest'
import { Herald, type Rank, type Word } from '../src/ui/herald'
import { spread, type Spot } from '../src/ui/spread'
const w = (key: string, rank: Rank, life = 2): Word => ({ key, rank, life, html: key, cls: '', hue: '' })
describe('one word at a time', () => {
  it('shows one, and the weightier first', () => { const h = new Herald(); h.put(w('well', 2)); h.put(w('camp', 1)); h.put(w('act', 4)); expect(h.now!.key).toBe('well'); h.step(0.6); expect(h.now!.key).toBe('act'); for (let t = 0; t < 1.5; t += 0.1) h.step(0.1); expect(h.now!.key).toBe('camp') })
  it('lets old news go', () => { const h = new Herald(); h.put(w('act', 4, 4)); h.put(w('small', 1)); for (let t = 0; t < 4.2; t += 0.1) h.step(0.1); expect(h.now).toBe(null); expect(h.wait.length).toBe(0) })
  it('a second word of the same group takes the place of the first', () => { const h = new Herald(); h.put(w('ko', 3)); h.step(0.2); const b = w('ko', 3); b.html = 'double'; h.put(b); expect(h.now!.html).toBe('double'); expect(h.wait.length).toBe(0) })
  it('never holds more than four', () => { const h = new Herald(); for (let i = 0; i < 9; i++) h.put(w('n' + i, 2)); expect(h.wait.length).toBe(4) })
})
describe('signs keep apart', () => {
  const R = { cx: 480, cy: 270, rx: 400, ry: 190, down: 150 }, gap = (s: Spot[]) => { let m = 1e9; for (const a of s) for (const b of s) if (a !== b) m = Math.min(m, Math.hypot(a.x - b.x, a.y - b.y)); return m }
  it('six on the rim in one direction do not overlap and stay on the rim', () => { const s = Array.from({ length: 6 }, (_, i): Spot => ({ x: 900 + i, y: 270 + i * 0.3, off: true, r: 16, w: 1 })); spread(s, 6, R); expect(gap(s)).toBeGreaterThan(28); for (const q of s) expect(Math.abs(Math.hypot((q.x - R.cx) / R.rx, (q.y - R.cy) / (q.y > R.cy ? R.down : R.ry)) - 1)).toBeLessThan(0.03) })
  it('the greater one holds its ground and boxes are left free', () => { const s: Spot[] = [{ x: 480, y: 200, off: false, r: 16, w: 50 }, { x: 482, y: 200, off: false, r: 16, w: 1 }, { x: 500, y: 20, off: false, r: 16, w: 1 }]; spread(s, 3, R, [{ x0: 300, y0: 0, x1: 660, y1: 60 }]); expect(Math.hypot(s[0].x - 480, s[0].y - 200)).toBeLessThan(2); expect(s[2].y).toBeGreaterThanOrEqual(75); expect(gap(s)).toBeGreaterThan(30) })
})
