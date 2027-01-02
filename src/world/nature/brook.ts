import { noise2, pathDist, sstep } from './chance'
type P2 = { x: number; z: number }
/** A stream bed along a path. Use `carve` inside your height function, `paint` inside your paint function and `level` for the water. */
export function brook(path: readonly P2[], o: { width?: number; depth?: number; /** Height of the water along the path, 0..1. */ level: (t: number) => number; /** How far wet stones and pebbles reach past the edge. */ bank?: number }) {
  const W = (o.width ?? 4) / 2, D = o.depth ?? 0.34, bank = o.bank ?? 1.6, edge = (x: number, z: number) => { const p = pathDist(x, z, path), w = W * (0.72 + noise2(x * 0.22 + 3, z * 0.22) * 0.72); return { d: p.d - w, t: p.t, w } }
  return {
    edge, where: (x: number, z: number) => (edge(x, z).d < 1 ? 1 : 0), level: (x: number, z: number) => o.level(pathDist(x, z, path).t),
    carve(x: number, z: number, h: number) { const e = edge(x, z); if (e.d > bank * 2.4) return h; const y = o.level(e.t), lump = (noise2(x * 1.1, z * 1.1) - 0.5) * 0.16, bed = y - D * sstep(0.1, -e.w * 0.9, e.d) + 0.04 + lump * (e.d < 0 ? 0.7 : 1) + Math.max(0, e.d) * 0.07; return bed + (h - bed) * sstep(0, bank * 2.4, e.d) },
    paint(x: number, z: number, p: { grass: number; wet: number; pebble: number; dirt: number; moss: number }) { const e = edge(x, z), r = noise2(x * 0.9 + 5, z * 0.9) * 0.9; p.wet = Math.max(p.wet, sstep(bank * 0.9 + r, 0, e.d)); p.pebble = Math.max(p.pebble, sstep(0.55 + r * 0.9, -0.2, e.d)); p.dirt = Math.max(p.dirt, sstep(bank + r, 0.2, e.d) * 0.45); p.moss = Math.max(p.moss, sstep(bank * 2, 0.3, e.d) * 0.7); p.grass = Math.min(p.grass, sstep(0.25, bank * 0.8 + r, e.d)) },
  }
}
